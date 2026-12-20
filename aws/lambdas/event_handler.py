"""AWS Lambda handler for Health, Events, Families, Restrictions, Weights & Diagnostics."""

from common import get_lambda_repository, handle_error, json_response, parse_body
from app.optimizer import analyze_infeasibility  # noqa: E402


def handler(event: dict, _context=None, repo=None) -> dict:
    try:
        db = get_lambda_repository(repo)
        method = (event.get("requestContext", {}).get("http", {}).get("method") or event.get("httpMethod") or "GET").upper()
        raw_path = event.get("rawPath") or event.get("path") or ""
        path_params = event.get("pathParameters") or {}
        query = event.get("queryStringParameters") or {}
        event_id = path_params.get("eventId")
        family_id = path_params.get("familyId")
        restriction_id = path_params.get("restrictionId")

        if raw_path.endswith("/api/health"):
            return json_response(200, {"status": "ok", "service": "Shaadi Seating Solver Lambda", "dataBackend": "dynamodb"})

        if raw_path.endswith("/api/events") and method == "GET":
            return json_response(200, db.list_events())
        if raw_path.endswith("/api/events") and method == "POST":
            return json_response(201, db.create_event(parse_body(event)))

        if not event_id:
            return json_response(400, {"detail": "eventId path parameter is required."})

        # Weights
        if raw_path.endswith("/weights") and method == "PUT":
            return json_response(200, db.update_weights(event_id, parse_body(event)))

        # Diagnostics
        if raw_path.endswith("/diagnostics") and method == "GET":
            include_pending = str(query.get("includePending", "true")).lower() != "false"
            return json_response(200, analyze_infeasibility(db.get_event(event_id), include_pending=include_pending))

        # Families
        if "/families/membership" in raw_path and method == "PUT":
            body = parse_body(event)
            return json_response(200, db.update_family_membership(event_id, body["guestId"], body.get("familyId", "")))
        if "/families" in raw_path:
            if method == "GET":
                return json_response(200, db.list_families(event_id))
            if method == "POST":
                return json_response(201, db.create_family(event_id, parse_body(event)))
            if method == "PATCH" and family_id:
                return json_response(200, db.update_family(event_id, family_id, parse_body(event)))
            if method == "DELETE" and family_id:
                db.delete_family(event_id, family_id)
                return {"statusCode": 204, "headers": {}, "body": ""}

        # Restrictions
        if "/restrictions" in raw_path:
            if method == "GET":
                return json_response(200, db.list_restrictions(event_id))
            if method == "POST":
                return json_response(201, db.create_restriction(event_id, parse_body(event)))
            if method == "PATCH" and restriction_id:
                return json_response(200, db.update_restriction(event_id, restriction_id, parse_body(event)))
            if method == "DELETE" and restriction_id:
                db.delete_restriction(event_id, restriction_id)
                return {"statusCode": 204, "headers": {}, "body": ""}

        # Event detail / update
        if method == "GET":
            return json_response(200, db.get_event(event_id))
        if method == "PATCH":
            return json_response(200, db.update_event(event_id, parse_body(event)))

        return json_response(405, {"detail": f"Unsupported route {method} {raw_path}."})
    except Exception as exc:
        return handle_error(exc)
