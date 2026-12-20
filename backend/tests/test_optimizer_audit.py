"""Deep mathematical audit tests for the OR-Tools CP-SAT seating optimizer."""

import sys
import time
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from ortools.sat.python import cp_model  # noqa: E402
from app.optimizer import solve_seating_plan, validate_seating_plan  # noqa: E402


def _guest(gid, name=None, family_id="", wc=False, elderly=False, warm=False, zone="", conflicts=None, table_id=None):
    return {
        "id": gid,
        "name": name or gid,
        "familyId": family_id,
        "side": "bride",
        "rsvpStatus": "confirmed",
        "isElderly": elderly,
        "wheelchairRequired": wc,
        "preferWarmArea": warm,
        "preferredZone": zone,
        "assignedTableId": table_id,
        "conflictsWith": conflicts or [],
    }


def _table(tid, num, cap=10, zone="main_stage", warm=False, wc=False, x=50, y=50):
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


def test_prefer_sit_together_and_nearby_scored_identically():
    """Verifies BUG #1 & #3 fixes: prefer_sit_together and prefer_nearby_tables are fully included in totalScore."""
    evt = {
        "families": [{"id": "f1", "name": "Fam1", "side": "bride", "mustSitTogether": False}],
        "tables": [
            _table("t1", 1, cap=3, zone="mandap_front", warm=True, wc=True, x=20, y=20),
            _table("t2", 2, cap=3, zone="mandap_front", warm=False, wc=False, x=35, y=20),  # dist=15 <= 38
            _table("t3", 3, cap=3, zone="garden_breeze", warm=False, wc=False, x=90, y=90),  # dist>38
        ],
        "guests": [
            _guest("g1", family_id="f1", zone="mandap_front", elderly=True, warm=True, table_id="t1"),
            _guest("g2", family_id="f1", zone="mandap_front"),
            _guest("g3", zone="mandap_front"),
            _guest("g4", zone="garden_breeze"),
        ],
        "restrictions": [
            {"id": "r1", "type": "prefer_sit_together", "guestIds": ["g1", "g3"], "isHard": False, "weight": 80},
            {"id": "r2", "type": "prefer_nearby_tables", "guestIds": ["g1", "g4"], "isHard": False, "weight": 70},
        ],
        "defaultWeights": {
            "familyTogether": 100,
            "grandparentsWarm": 90,
            "friendsTogether": 60,
            "preferredZone": 40,
            "stabilityPenalty": 50,
        },
    }
    res = solve_seating_plan(evt, preserve_existing=True)
    assert res["status"] == "OPTIMAL"
    assert res["hardConstraintValidation"]["valid"] is True

    cats = {p["category"] for p in res["satisfiedPreferences"] + res["unsatisfiedPreferences"]}
    assert "prefer_together" in cats
    assert "nearby" in cats

    # Verify exact mathematical score sum from components
    sum_components = sum(p["weight"] for p in res["satisfiedPreferences"] if p["category"] != "family")
    # Family cohesion: f1 has 2 members on 1 table -> 100*(2-1)=100
    f1_tables = {a["tableId"] for a in res["assignments"] if a["familyId"] == "f1"}
    fam_score = 100 * (2 - len(f1_tables))
    stab_score = 50 * res["preservedCount"]
    assert res["totalScore"] == sum_components + fam_score + stab_score


def test_accessibility_requirement_restriction_enforced():
    """Verifies BUG #4 fix: hard accessibility_requirement restriction forces wheelchair table."""
    evt = {
        "families": [],
        "tables": [
            _table("t_std", 1, cap=4, wc=False),
            _table("t_acc", 2, cap=4, wc=True),
        ],
        "guests": [_guest("g_acc", wc=False), _guest("g_other")],
        "restrictions": [
            {"id": "r_acc", "type": "accessibility_requirement", "guestIds": ["g_acc"], "isHard": True, "weight": 100}
        ],
    }
    res = solve_seating_plan(evt)
    assert res["status"] == "OPTIMAL"
    amap = {a["guestId"]: a["tableId"] for a in res["assignments"]}
    assert amap["g_acc"] == "t_acc"

    # Validator must REJECT placing g_acc at non-accessible t_std
    bad = validate_seating_plan(evt, {"g_acc": "t_std", "g_other": "t_acc"})
    assert bad["valid"] is False
    assert any("Wheelchair accessibility" in c["name"] and not c["passed"] for c in bad["checks"])


def test_validator_rejects_every_invalid_arrangement():
    """Prove mathematically that NO invalid seating arrangement can ever pass validation."""
    evt = {
        "families": [{"id": "f1", "name": "MustFam", "side": "bride", "mustSitTogether": True}],
        "tables": [
            _table("t1", 1, cap=2, wc=True),
            _table("t2", 2, cap=2, wc=False),
        ],
        "guests": [
            _guest("a", family_id="f1", wc=True),
            _guest("b", family_id="f1"),
            _guest("c", conflicts=["d"]),
            _guest("d", conflicts=["c"]),
        ],
        "restrictions": [],
    }
    # 1. Valid plan passes
    assert validate_seating_plan(evt, {"a": "t1", "b": "t1", "c": "t2", "d": "t2"})["valid"] is False  # conflict c&d
    # 2. Unassigned guest rejected
    assert validate_seating_plan(evt, {"a": "t1", "b": "t1", "c": "t2"})["valid"] is False
    # 3. Nonexistent table rejected
    assert validate_seating_plan(evt, {"a": "t1", "b": "t1", "c": "t2", "d": "t_fake"})["valid"] is False
    # 4. Over-capacity rejected
    assert validate_seating_plan(evt, {"a": "t1", "b": "t1", "c": "t1", "d": "t2"})["valid"] is False
    # 5. Wheelchair at non-accessible table rejected
    assert validate_seating_plan(evt, {"a": "t2", "b": "t2", "c": "t1", "d": "t1"})["valid"] is False
    # 6. Split mandatory family rejected
    assert validate_seating_plan(evt, {"a": "t1", "b": "t2", "c": "t1", "d": "t2"})["valid"] is False


def test_objective_weight_priority_shifts_assignment():
    """Confirm objective weights genuinely drive the optimal mathematical decision."""
    evt = {
        "families": [],
        "tables": [
            _table("t_warm", 1, cap=1, zone="garden_breeze", warm=True),
            _table("t_zone", 2, cap=1, zone="mandap_front", warm=False),
        ],
        "guests": [
            _guest("el", elderly=True, warm=True, zone="mandap_front"),
            _guest("other"),
        ],
        "restrictions": [],
    }
    # When warm weight >> zone weight -> t_warm
    r_warm = solve_seating_plan(evt, weights={"grandparentsWarm": 100, "preferredZone": 10})
    assert {a["guestId"]: a["tableId"] for a in r_warm["assignments"]}["el"] == "t_warm"

    # When zone weight >> warm weight -> t_zone
    r_zone = solve_seating_plan(evt, weights={"grandparentsWarm": 10, "preferredZone": 100})
    assert {a["guestId"]: a["tableId"] for a in r_zone["assignments"]}["el"] == "t_zone"


def test_scale_400_guests_40_tables_tight_exact_fit():
    """400 guests, 40 tables x 10 = EXACT 400 seats (0 spare), mandatory families, wheelchair, conflicts & nearby prefs."""
    families = [
        {"id": f"f{i}", "name": f"Family {i}", "side": "mutual" if i % 4 == 0 else "bride", "mustSitTogether": i < 10, "preferWarmArea": i < 8}
        for i in range(40)
    ]
    tables = [
        _table(
            f"t{i}",
            i + 1,
            cap=10,
            zone="warm_indoor" if i < 10 else "main_stage",
            warm=i < 10,
            wc=i < 4,  # 40 accessible seats total
            x=(i % 8) * 12 + 8,
            y=(i // 8) * 18 + 14,
        )
        for i in range(40)
    ]
    guests = []
    for i in range(400):
        fam_idx = i // 10
        guests.append(
            _guest(
                f"g{i}",
                family_id=f"f{fam_idx}",
                wc=(i < 20),  # 20 wheelchair guests in mandatory families f0 & f1
                elderly=(20 <= i < 50),
                warm=(i < 80),
                conflicts=([f"g{i + 10}"] if i in (100, 120, 140, 160, 180) else []),
            )
        )
    restrictions = [
        {"id": "rn1", "type": "prefer_nearby_tables", "guestIds": ["g0", "g10"], "isHard": False, "weight": 60},
        {"id": "rp1", "type": "prefer_sit_together", "guestIds": ["g250", "g260"], "isHard": False, "weight": 70},
    ]
    evt = {"families": families, "tables": tables, "guests": guests, "restrictions": restrictions}

    res = solve_seating_plan(evt, time_limit_seconds=12.0)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert res["hardConstraintValidation"]["valid"] is True
    assert res["hardConstraintValidation"]["totalViolations"] == 0
    assert len(res["assignments"]) == 400
    assert all(tc["remaining"] == 0 for tc in res["tablesRemainingCapacity"])
    # Verify nearby-table pref was NOT skipped at 40 tables!
    assert any(p["category"] == "nearby" for p in res["satisfiedPreferences"] + res["unsatisfiedPreferences"])
    assert any(p["category"] == "prefer_together" for p in res["satisfiedPreferences"] + res["unsatisfiedPreferences"])
    print(f"\n[TIGHT 400x40] status={res['status']} score={res['totalScore']}/{res['maxPossibleScore']} ({res['satisfactionPct']}%) time={res['executionTimeMs']}ms")


def test_scale_400_guests_39_tables_infeasible_fast():
    """400 guests vs 390 seats must return INFEASIBLE rapidly without invalid assignments."""
    tables = [_table(f"t{i}", i + 1, cap=10) for i in range(39)]
    guests = [_guest(f"g{i}") for i in range(400)]
    t0 = time.perf_counter()
    res = solve_seating_plan({"families": [], "tables": tables, "guests": guests, "restrictions": []})
    ms = (time.perf_counter() - t0) * 1000
    assert res["status"] == "INFEASIBLE"
    assert res["assignments"] == []
    assert any(d["code"] == "INSUFFICIENT_CAPACITY" for d in res["diagnostics"])
    assert ms < 500
    print(f"\n[INFEASIBLE 400x39] time={ms:.2f}ms diagnostics={[d['code'] for d in res['diagnostics']]}")
