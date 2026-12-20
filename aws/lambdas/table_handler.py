"""AWS Lambda handler for Table Management API operations."""

from common import get_lambda_repository, handle_error, json_response, parse_body


def handler(event: dict, _context=None, repo=None) -> dict:
    try:
        db = get_lambda_repository(repo)
        method = (event.get("requestContext", {}).get("http", {}).get("method") or event.get("httpMethod") or "GET").upper()
        path_params = event.get("pathParameters") or {}
        event_id = path_params.get("eventId")
        table_id = path_params.get("tableId")

        if not event_id:
            return json_response(400, {"detail": "eventId path parameter is required."})

        if method == "GET":
            return json_response(200, db.list_tables(event_id))
        if method == "POST":
            return json_response(201, db.create_table(event_id, parse_body(event)))
        if method == "PATCH" and table_id:
            return json_response(200, db.update_table(event_id, table_id, parse_body(event)))
        if method == "DELETE" and table_id:
            db.delete_table(event_id, table_id)
            return {"statusCode": 204, "headers": {}, "body": ""}

        return json_response(405, {"detail": f"Unsupported method {method}."})
    except Exception as exc:
        return handle_error(exc)
