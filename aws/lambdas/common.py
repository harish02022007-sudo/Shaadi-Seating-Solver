"""Shared helpers for Shaadi Seating Solver AWS Lambda functions."""

import json
import os
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any

# Ensure backend/app is importable both in Lambda container and local pytest
REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if BACKEND_DIR.exists() and str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.repositories import (  # noqa: E402
    DataRepository,
    DuplicateRecordError,
    DynamoDBRepository,
    LocalJsonRepository,
    NotFoundError,
)


def get_lambda_repository(repo_override: DataRepository | None = None) -> DataRepository:
    if repo_override is not None:
        return repo_override
    backend = os.environ.get("DATA_BACKEND", "dynamodb").lower()
    if backend == "dynamodb":
        return DynamoDBRepository(
            table_name=os.environ["DYNAMODB_TABLE_NAME"],
            region_name=os.environ.get("AWS_REGION", "ap-south-1"),
        )
    store_path = Path(os.environ.get("LOCAL_STORE_PATH", str(BACKEND_DIR / "data" / "local_store.json")))
    return LocalJsonRepository(store_path)


def cors_headers() -> dict[str, str]:
    origin = os.environ.get("ALLOWED_ORIGIN", "*")
    return {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
        "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    }


def _json_default(obj: Any):
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    return str(obj)


def json_response(status_code: int, body: Any) -> dict:
    return {
        "statusCode": status_code,
        "headers": cors_headers(),
        "body": json.dumps(body, default=_json_default),
    }


def parse_body(event: dict) -> dict:
    raw = event.get("body")
    if not raw:
        return {}
    if isinstance(raw, dict):
        return raw
    return json.loads(raw)


def handle_error(exc: Exception) -> dict:
    if isinstance(exc, NotFoundError):
        return json_response(404, {"detail": str(exc)})
    if isinstance(exc, DuplicateRecordError):
        return json_response(409, {"detail": str(exc)})
    if isinstance(exc, (ValueError, KeyError, json.JSONDecodeError)):
        return json_response(400, {"detail": str(exc)})
    return json_response(500, {"detail": "Internal server error."})
