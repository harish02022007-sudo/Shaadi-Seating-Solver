import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
LAMBDAS_DIR = REPO_ROOT / "aws" / "lambdas"
BACKEND_DIR = REPO_ROOT / "backend"
for p in (str(LAMBDAS_DIR), str(BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

import event_handler  # noqa: E402
import guest_handler  # noqa: E402
import optimizer_handler  # noqa: E402
import rsvp_handler  # noqa: E402
import table_handler  # noqa: E402
import validator_handler  # noqa: E402
from app.repositories import LocalJsonRepository  # noqa: E402


def test_step_functions_asl_structure_valid():
    asl_path = REPO_ROOT / "aws" / "step-functions" / "seating-optimization.asl.json"
    asl = json.loads(asl_path.read_text(encoding="utf-8"))
    states = asl["States"]
    assert asl["StartAt"] in states
    for name, cfg in states.items():
        if "Next" in cfg:
            assert cfg["Next"] in states, f"{name}.Next points to missing state {cfg['Next']}"
        if "Default" in cfg:
            assert cfg["Default"] in states
        for ch in cfg.get("Choices", []):
            assert ch["Next"] in states
        for ca in cfg.get("Catch", []):
            assert ca["Next"] in states


def test_crud_lambda_handlers(tmp_path):
    repo = LocalJsonRepository(tmp_path / "lambda_store.json")
    eid = "evt-sharma-kapoor"

    # Guest Lambda create & get
    res = guest_handler.handler(
        {
            "requestContext": {"http": {"method": "POST"}},
            "pathParameters": {"eventId": eid},
            "body": json.dumps({"name": "Lambda Guest", "email": "lg@example.com", "rsvpStatus": "confirmed"}),
        },
        repo=repo,
    )
    assert res["statusCode"] == 201
    gid = json.loads(res["body"])["id"]

    # Table Lambda list
    tres = table_handler.handler(
        {"requestContext": {"http": {"method": "GET"}}, "pathParameters": {"eventId": eid}},
        repo=repo,
    )
    assert tres["statusCode"] == 200
    assert len(json.loads(tres["body"])) == 8

    # RSVP Lambda decline
    rres = rsvp_handler.handler(
        {
            "requestContext": {"http": {"method": "PATCH"}},
            "pathParameters": {"eventId": eid, "guestId": gid},
            "body": json.dumps({"rsvpStatus": "declined", "reason": "Flight canceled"}),
        },
        repo=repo,
    )
    assert rres["statusCode"] == 200
    assert json.loads(rres["body"])["rsvpStatus"] == "declined"

    # Validator Lambda
    vres = validator_handler.handler(
        {"pathParameters": {"eventId": eid}, "body": json.dumps({"includePending": True})},
        repo=repo,
    )
    assert vres["statusCode"] == 200
    assert "checks" in json.loads(vres["body"])


def test_step_functions_six_stage_workflow(tmp_path):
    repo = LocalJsonRepository(tmp_path / "sfn_store.json")
    state = {
        "eventId": "evt-sharma-kapoor",
        "includePending": True,
        "preserveExisting": False,
        "applyResult": True,
        "timeLimitSeconds": 10.0,
    }
    state = optimizer_handler.handler({**state, "stage": "validate_input"}, repo=repo)
    state = optimizer_handler.handler({**state, "stage": "load_event_data"}, repo=repo)
    state = optimizer_handler.handler({**state, "stage": "execute_optimization"}, repo=repo)
    state = optimizer_handler.handler({**state, "stage": "verify_seating_plan"}, repo=repo)
    assert state["optimization"]["status"] in ("OPTIMAL", "FEASIBLE")
    assert state["validation"]["valid"] is True

    state = optimizer_handler.handler({**state, "stage": "save_results"}, repo=repo)
    assert state["saved"] is True
    assert state["planId"] is not None

    output = optimizer_handler.handler({**state, "stage": "format_response"}, repo=repo)
    assert output["applied"] is True
    assert output["hardConstraintValidation"]["valid"] is True


def test_event_handler_and_restriction_delete_sync(tmp_path):
    repo = LocalJsonRepository(tmp_path / "qa_store.json")
    eid = "evt-sharma-kapoor"

    # Health & events list via Lambda
    h = event_handler.handler({"rawPath": "/api/health", "requestContext": {"http": {"method": "GET"}}}, repo=repo)
    assert h["statusCode"] == 200
    evts = event_handler.handler({"rawPath": "/api/events", "requestContext": {"http": {"method": "GET"}}}, repo=repo)
    assert evts["statusCode"] == 200
    assert len(json.loads(evts["body"])) >= 2

    # Create cannot_sit_together restriction -> verify synced conflictsWith -> delete -> verify cleared!
    cr = event_handler.handler(
        {
            "rawPath": f"/api/events/{eid}/restrictions",
            "requestContext": {"http": {"method": "POST"}},
            "pathParameters": {"eventId": eid},
            "body": json.dumps({"type": "cannot_sit_together", "guestIds": ["g-14", "g-19"], "isHard": True, "weight": 100}),
        },
        repo=repo,
    )
    assert cr["statusCode"] == 201
    rid = json.loads(cr["body"])["id"]
    assert "g-19" in repo.get_guest(eid, "g-14")["conflictsWith"]

    dr = event_handler.handler(
        {
            "rawPath": f"/api/events/{eid}/restrictions/{rid}",
            "requestContext": {"http": {"method": "DELETE"}},
            "pathParameters": {"eventId": eid, "restrictionId": rid},
        },
        repo=repo,
    )
    assert dr["statusCode"] == 204
    assert "g-19" not in repo.get_guest(eid, "g-14")["conflictsWith"]
    assert "g-14" not in repo.get_guest(eid, "g-19")["conflictsWith"]

    # Reoptimize route via Optimizer Lambda
    ro = optimizer_handler.handler(
        {
            "rawPath": f"/api/events/{eid}/reoptimize",
            "pathParameters": {"eventId": eid},
            "body": json.dumps({"includePending": True, "applyResult": True}),
        },
        repo=repo,
    )
    assert ro["statusCode"] == 200
    assert json.loads(ro["body"])["status"] in ("OPTIMAL", "FEASIBLE")
