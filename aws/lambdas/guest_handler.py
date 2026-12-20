"""AWS Lambda handler for Guest Management API operations."""

from common import get_lambda_repository, handle_error, json_response, parse_body


def handler(event: dict, _context=None, repo=None) -> dict:
    try:
        db = get_lambda_repository(repo)
        method = (event.get("requestContext", {}).get("http", {}).get("method") or event.get("httpMethod") or "GET").upper()
        path_params = event.get("pathParameters") or {}
        query = event.get("queryStringParameters") or {}
        event_id = path_params.get("eventId")
        guest_id = path_params.get("guestId")
        raw_path = event.get("rawPath") or event.get("path") or ""

        if not event_id:
            return json_response(400, {"detail": "eventId path parameter is required."})

        if method == "GET" and guest_id:
            return json_response(200, db.get_guest(event_id, guest_id))
        if method == "GET":
            return json_response(
                200,
                db.list_guests(
                    event_id,
                    search=query.get("search"),
                    family_id=query.get("familyId"),
                    rsvp_status=query.get("rsvpStatus"),
                ),
            )
        if method == "POST" and raw_path.endswith("/bulk-import"):
            body = parse_body(event)
            return json_response(200, db.bulk_import_guests(event_id, body.get("guests", [])))
        if method == "POST":
            return json_response(201, db.create_guest(event_id, parse_body(event)))
        if method == "PATCH" and guest_id:
            return json_response(200, db.update_guest(event_id, guest_id, parse_body(event)))
        if method == "DELETE" and guest_id:
            db.delete_guest(event_id, guest_id)
            return {"statusCode": 204, "headers": {}, "body": ""}

        return json_response(405, {"detail": f"Unsupported method {method}."})
    except Exception as exc:
        return handle_error(exc)
