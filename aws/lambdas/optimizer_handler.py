"""AWS Lambda handler for OR-Tools CP-SAT Optimization & Step Functions workflow stages.

Supports both:
1. Direct API Gateway HTTP invocation (action omitted)
2. Step Functions orchestrated stage invocation:
   - validate_input
   - load_event_data
   - execute_optimization
   - verify_seating_plan
   - save_results
   - format_response
"""

from common import get_lambda_repository, handle_error, json_response, parse_body
from app.optimizer import solve_seating_plan, validate_seating_plan  # noqa: E402


def validate_input(payload: dict) -> dict:
    event_id = payload.get("eventId")
    if not event_id or not isinstance(event_id, str):
        raise ValueError("Valid 'eventId' string is required.")
    time_limit = float(payload.get("timeLimitSeconds", 15.0))
    if time_limit < 1.0 or time_limit > 55.0:
        raise ValueError("'timeLimitSeconds' must be between 1 and 55 seconds.")
    return {
        **payload,
        "eventId": event_id,
        "includePending": bool(payload.get("includePending", True)),
        "preserveExisting": bool(payload.get("preserveExisting", False)),
        "applyResult": bool(payload.get("applyResult", True)),
        "timeLimitSeconds": time_limit,
    }


def load_event_data(payload: dict, repo=None) -> dict:
    db = get_lambda_repository(repo)
    event_data = db.get_event(payload["eventId"])
    return {**payload, "eventData": event_data}


def execute_optimization(payload: dict) -> dict:
    result = solve_seating_plan(
        event_data=payload["eventData"],
        weights=payload.get("weights"),
        include_pending=payload.get("includePending", True),
        preserve_existing=payload.get("preserveExisting", False),
        time_limit_seconds=payload.get("timeLimitSeconds", 15.0),
    )
    return {**payload, "optimization": result}


def verify_seating_plan(payload: dict) -> dict:
    opt = payload["optimization"]
    if opt["status"] not in ("OPTIMAL", "FEASIBLE"):
        return {**payload, "validation": opt["hardConstraintValidation"]}
    assignment_map = {a["guestId"]: a["tableId"] for a in opt["assignments"]}
    report = validate_seating_plan(
        event_data=payload["eventData"],
        assignments=assignment_map,
        include_pending=payload.get("includePending", True),
    )
    return {**payload, "validation": report}


def save_results(payload: dict, repo=None) -> dict:
    opt = payload["optimization"]
    val = payload["validation"]
    if not payload.get("applyResult", True) or not val.get("valid"):
        return {**payload, "saved": False, "planId": None}

    db = get_lambda_repository(repo)
    assignment_map = {a["guestId"]: a["tableId"] for a in opt["assignments"]}
    plan_id = db.apply_seating_plan(
        payload["eventId"],
        assignment_map,
        {
            "status": opt["status"],
            "totalScore": opt["totalScore"],
            "maxPossibleScore": opt["maxPossibleScore"],
            "satisfactionPct": opt["satisfactionPct"],
            "executionTimeMs": opt["executionTimeMs"],
            "movedCount": opt["movedCount"],
            "preservedCount": opt["preservedCount"],
            "guestCount": len(assignment_map),
        },
    )
    opt["applied"] = True
    opt["planId"] = plan_id
    return {**payload, "saved": True, "planId": plan_id, "optimization": opt}


def format_response(payload: dict) -> dict:
    opt = payload["optimization"]
    return {
        "eventId": payload["eventId"],
        "status": opt["status"],
        "applied": bool(payload.get("saved", False)),
        "planId": payload.get("planId"),
        "satisfactionPct": opt["satisfactionPct"],
        "totalScore": opt["totalScore"],
        "maxPossibleScore": opt["maxPossibleScore"],
        "executionTimeMs": opt["executionTimeMs"],
        "hardConstraintValidation": payload.get("validation", opt["hardConstraintValidation"]),
        "diagnostics": opt.get("diagnostics", []),
        "movedCount": opt.get("movedCount", 0),
        "preservedCount": opt.get("preservedCount", 0),
        "message": opt.get("message", ""),
    }


def handler(event: dict, _context=None, repo=None):
    # Step Functions stage dispatch
    stage = event.get("stage")
    if stage:
        if stage == "validate_input":
            return validate_input(event)
        if stage == "load_event_data":
            return load_event_data(event, repo=repo)
        if stage == "execute_optimization":
            return execute_optimization(event)
        if stage == "verify_seating_plan":
            return verify_seating_plan(event)
        if stage == "save_results":
            return save_results(event, repo=repo)
        if stage == "format_response":
            return format_response(event)
        raise ValueError(f"Unknown Step Functions stage: {stage}")

    # Direct API Gateway invocation
    try:
        path_params = event.get("pathParameters") or {}
        raw_path = event.get("rawPath") or event.get("path") or ""
        body = parse_body(event)
        is_reopt = raw_path.endswith("/reoptimize")
        payload = {
            **body,
            "eventId": path_params.get("eventId") or body.get("eventId"),
            "preserveExisting": True if is_reopt else bool(body.get("preserveExisting", False)),
        }
        state = validate_input(payload)
        state = load_event_data(state, repo=repo)
        state = execute_optimization(state)
        state = verify_seating_plan(state)
        state = save_results(state, repo=repo)
        return json_response(200, state["optimization"])
    except Exception as exc:
        return handle_error(exc)
