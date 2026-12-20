"""AWS Lambda handler for RSVP Processing operations."""

from common import get_lambda_repository, handle_error, json_response, parse_body


def handler(event: dict, _context=None, repo=None) -> dict:
    try:
        db = get_lambda_repository(repo)
        method = (event.get("requestContext", {}).get("http", {}).get("method") or event.get("httpMethod") or "GET").upper()
        path_params = event.get("pathParameters") or {}
        event_id = path_params.get("eventId")
        guest_id = path_params.get("guestId")
        raw_path = event.get("rawPath") or event.get("path") or ""

        if not event_id:
            return json_response(400, {"detail": "eventId path parameter is required."})

        if method == "GET" and raw_path.endswith("/history"):
            return json_response(200, db.list_rsvp_history(event_id))
        if method == "PATCH" and guest_id:
            body = parse_body(event)
            return json_response(
                200,
                db.update_rsvp(
                    event_id=event_id,
                    guest_id=guest_id,
                    rsvp_status=body["rsvpStatus"],
                    reason=body.get("reason", ""),
                    notes=body.get("notes"),
                ),
            )
        if method == "POST" and raw_path.endswith("/late-register"):
            return json_response(201, db.register_late_guest(event_id, parse_body(event)))

        return json_response(405, {"detail": f"Unsupported method {method}."})
    except Exception as exc:
        return handle_error(exc)
