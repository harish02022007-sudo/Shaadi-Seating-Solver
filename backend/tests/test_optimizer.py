import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402
from app.optimizer import solve_seating_plan, validate_seating_plan  # noqa: E402
from app.repositories import LocalJsonRepository, get_repository  # noqa: E402
from app.repositories.seed import build_seed_events  # noqa: E402


def _make_guest(gid, name, family_id="", wc=False, elderly=False, warm=False, rsvp="confirmed", conflicts=None, table_id=None, zone=""):
    return {
        "id": gid,
        "name": name,
        "email": "",
        "phone": "",
        "familyId": family_id,
        "side": "bride",
        "rsvpStatus": rsvp,
        "isElderly": elderly,
        "wheelchairRequired": wc,
        "preferWarmArea": warm,
        "preferredZone": zone,
        "assignedTableId": table_id,
        "conflictsWith": conflicts or [],
    }


def _make_table(tid, num, cap=4, zone="main_stage", warm=False, wc=False, x=50, y=50):
    return {
        "id": tid,
        "name": f"Table {num}",
        "number": num,
        "shape": "round",
        "capacity": cap,
        "zone": zone,
        "isWarmArea": warm,
        "isWheelchairAccessible": wc,
        "position": {"x": x, "y": y},
    }


def test_normal_seed_event_optimization():
    evt = build_seed_events()[0]
    res = solve_seating_plan(evt, include_pending=True, time_limit_seconds=10)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert res["hardConstraintValidation"]["valid"] is True
    assert res["hardConstraintValidation"]["totalViolations"] == 0
    assert len(res["assignments"]) == 23  # 24 total - 1 declined


def test_conflicting_guests_separated():
    evt = {
        "families": [],
        "tables": [_make_table("t1", 1, cap=4), _make_table("t2", 2, cap=4)],
        "guests": [
            _make_guest("a", "Alice", conflicts=["b"]),
            _make_guest("b", "Bob", conflicts=["a"]),
            _make_guest("c", "Carol"),
            _make_guest("d", "Dave"),
        ],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    amap = {a["guestId"]: a["tableId"] for a in res["assignments"]}
    assert amap["a"] != amap["b"]


def test_wheelchair_and_warm_area_preferences():
    evt = {
        "families": [],
        "tables": [
            _make_table("t_std", 1, cap=4, warm=False, wc=False),
            _make_table("t_acc", 2, cap=4, warm=False, wc=True),
            _make_table("t_warm", 3, cap=4, warm=True, wc=False),
        ],
        "guests": [
            _make_guest("wc1", "Wheelchair Guest", wc=True),
            _make_guest("el1", "Grandma", elderly=True, warm=True),
            _make_guest("st1", "Young Friend"),
        ],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] == "OPTIMAL"
    amap = {a["guestId"]: a["tableId"] for a in res["assignments"]}
    assert amap["wc1"] == "t_acc"
    assert amap["el1"] == "t_warm"


def test_mandatory_family_grouping():
    evt = {
        "families": [{"id": "f1", "name": "Sharma", "side": "bride", "mustSitTogether": True}],
        "tables": [_make_table("t1", 1, cap=3), _make_table("t2", 2, cap=5)],
        "guests": [
            _make_guest("g1", "A", family_id="f1"),
            _make_guest("g2", "B", family_id="f1"),
            _make_guest("g3", "C", family_id="f1"),
            _make_guest("g4", "D", family_id="f1"),
            _make_guest("g5", "Other"),
        ],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    amap = {a["guestId"]: a["tableId"] for a in res["assignments"]}
    # All 4 Sharma members MUST be on t2 (since t1 only holds 3)
    assert {amap["g1"], amap["g2"], amap["g3"], amap["g4"]} == {"t2"}


def test_exact_full_tables():
    evt = {
        "families": [],
        "tables": [_make_table("t1", 1, cap=4), _make_table("t2", 2, cap=4)],
        "guests": [_make_guest(f"g{i}", f"Guest {i}") for i in range(8)],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert all(tc["remaining"] == 0 for tc in res["tablesRemainingCapacity"])


def test_infeasible_insufficient_capacity():
    evt = {
        "families": [],
        "tables": [_make_table("t1", 1, cap=3)],
        "guests": [_make_guest(f"g{i}", f"Guest {i}") for i in range(5)],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] == "INFEASIBLE"
    assert res["assignments"] == []
    assert any(d["code"] == "INSUFFICIENT_CAPACITY" for d in res["diagnostics"])


def test_infeasible_insufficient_accessible_seats():
    evt = {
        "families": [],
        "tables": [_make_table("t1", 1, cap=4, wc=False), _make_table("t2", 2, cap=1, wc=True)],
        "guests": [_make_guest("w1", "W1", wc=True), _make_guest("w2", "W2", wc=True)],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] == "INFEASIBLE"
    assert any(d["code"] == "INSUFFICIENT_ACCESSIBLE_SEATS" for d in res["diagnostics"])


def test_infeasible_contradictory_rules():
    evt = {
        "families": [{"id": "f1", "name": "ConflictFam", "side": "bride", "mustSitTogether": True}],
        "tables": [_make_table("t1", 1, cap=4), _make_table("t2", 2, cap=4)],
        "guests": [
            _make_guest("g1", "A", family_id="f1", conflicts=["g2"]),
            _make_guest("g2", "B", family_id="f1", conflicts=["g1"]),
        ],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] == "INFEASIBLE"
    assert any(d["code"] == "CONTRADICTORY_CONSTRAINTS" for d in res["diagnostics"])


def test_infeasible_conflict_clique():
    evt = {
        "families": [],
        "tables": [_make_table("t1", 1, cap=5), _make_table("t2", 2, cap=5)],
        "guests": [
            _make_guest("g1", "A", conflicts=["g2", "g3"]),
            _make_guest("g2", "B", conflicts=["g1", "g3"]),
            _make_guest("g3", "C", conflicts=["g1", "g2"]),
        ],
        "restrictions": [],
    }
    res = solve_seating_plan(evt)
    assert res["status"] == "INFEASIBLE"
    assert any(d["code"] == "CONFLICT_CLIQUE_EXCEEDS_TABLES" for d in res["diagnostics"])


def test_reoptimize_preserves_existing_assignments_after_late_rsvp():
    evt = {
        "families": [],
        "tables": [_make_table("t1", 1, cap=3), _make_table("t2", 2, cap=3)],
        "guests": [
            _make_guest("g1", "A", table_id="t1"),
            _make_guest("g2", "B", table_id="t1"),
            _make_guest("g3", "C", table_id="t2"),
            _make_guest("g4", "D", table_id="t2"),
            _make_guest("g_late", "Late Guest", table_id=None),
        ],
        "restrictions": [],
        "defaultWeights": {"familyTogether": 0, "grandparentsWarm": 0, "friendsTogether": 0, "preferredZone": 0, "stabilityPenalty": 100},
    }
    res = solve_seating_plan(evt, preserve_existing=True)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert res["preservedCount"] == 4
    assert res["movedCount"] == 0


def test_scale_400_guests_40_tables():
    """Verify real CP-SAT performance and validity at full hackathon scale (400 guests, 40 tables)."""
    families = [
        {"id": f"f{i}", "name": f"Family {i}", "side": "mutual" if i % 5 == 0 else "bride", "mustSitTogether": False, "preferWarmArea": i < 8}
        for i in range(40)
    ]
    tables = [
        _make_table(
            f"t{i}",
            i + 1,
            cap=10,
            zone="warm_indoor" if i < 10 else "main_stage",
            warm=i < 10,
            wc=i < 8,
            x=(i % 8) * 12 + 8,
            y=(i // 8) * 18 + 14,
        )
        for i in range(40)
    ]
    guests = []
    for i in range(400):
        fam_idx = i // 10
        guests.append(
            _make_guest(
                f"g{i}",
                f"Guest {i}",
                family_id=f"f{fam_idx}",
                wc=(i < 15),
                elderly=(15 <= i < 45),
                warm=(i < 60),
                conflicts=([f"g{i + 10}"] if i in (0, 20, 40, 60) else []),
            )
        )
    evt = {"families": families, "tables": tables, "guests": guests, "restrictions": []}
    res = solve_seating_plan(evt, time_limit_seconds=12.0)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert res["hardConstraintValidation"]["valid"] is True
    assert len(res["assignments"]) == 400


def test_api_optimize_validate_reoptimize_endpoints(tmp_path):
    store = tmp_path / "opt_store.json"
    repo = LocalJsonRepository(store)
    app.dependency_overrides[get_repository] = lambda: repo
    try:
        with TestClient(app) as tc:
            eid = "evt-sharma-kapoor"
            opt = tc.post(f"/api/events/{eid}/optimize", json={"includePending": True, "applyResult": True})
            assert opt.status_code == 200
            body = opt.json()
            assert body["status"] in ("OPTIMAL", "FEASIBLE")
            assert body["applied"] is True
            assert body["hardConstraintValidation"]["valid"] is True

            val = tc.post(f"/api/events/{eid}/validate", json={"includePending": True})
            assert val.status_code == 200
            assert val.json()["valid"] is True

            # Add late RSVP guest and re-optimize preserving existing seats
            tc.post(f"/api/events/{eid}/rsvp/late-register", json={"name": "Late VIP", "email": "latevip@example.com", "rsvpStatus": "confirmed"})
            reopt = tc.post(f"/api/events/{eid}/reoptimize", json={"includePending": True, "applyResult": True})
            assert reopt.status_code == 200
            assert reopt.json()["status"] in ("OPTIMAL", "FEASIBLE")
            assert reopt.json()["preservedCount"] >= 18

            # Diagnostics endpoint works
            diag = tc.get(f"/api/events/{eid}/diagnostics")
            assert diag.status_code == 200
    finally:
        app.dependency_overrides.clear()
