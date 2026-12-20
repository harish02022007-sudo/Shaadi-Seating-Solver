"""AWS Lambda handler for Seating Plan Validation."""

from common import get_lambda_repository, handle_error, json_response, parse_body
from app.optimizer import validate_seating_plan  # noqa: E402


def handler(event: dict, _context=None, repo=None) -> dict:
    try:
        db = get_lambda_repository(repo)
        path_params = event.get("pathParameters") or {}
        event_id = path_params.get("eventId")
        if not event_id:
            return json_response(400, {"detail": "eventId path parameter is required."})

        body = parse_body(event)
        event_data = db.get_event(event_id)
        report = validate_seating_plan(
            event_data=event_data,
            assignments=body.get("assignments"),
            include_pending=bool(body.get("includePending", True)),
        )
        return json_response(200, report)
    except Exception as exc:
        return handle_error(exc)
