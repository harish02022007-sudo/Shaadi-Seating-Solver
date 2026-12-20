"""End-to-end verification of the complete 12-step Shaadi Seating Solver hackathon workflow."""

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402
from app.repositories import LocalJsonRepository, get_repository  # noqa: E402


def test_complete_12_step_wedding_workflow(tmp_path):
    store = tmp_path / "e2e_store.json"
    repo = LocalJsonRepository(store)
    app.dependency_overrides[get_repository] = lambda: repo
    try:
        with TestClient(app) as tc:
            # 1. Create wedding event
            evt_res = tc.post(
                "/api/events",
                json={
                    "name": "Neha & Arjun Udaipur Gala",
                    "couple": "Neha Kapoor & Arjun Mehta",
                    "date": "2027-11-22",
                    "venue": "Jagmandir Island Palace, Udaipur",
                    "hallCapacity": 120,
                },
            )
            assert evt_res.status_code == 201
            eid = evt_res.json()["id"]

            # 2. Add family groups
            f1 = tc.post(f"/api/events/{eid}/families", json={"name": "Kapoor Family", "side": "bride", "mustSitTogether": True, "preferWarmArea": True, "color": "#7657E8"}).json()["id"]
            f2 = tc.post(f"/api/events/{eid}/families", json={"name": "Mehta Family", "side": "groom", "mustSitTogether": False, "preferWarmArea": False, "color": "#D6B56D"}).json()["id"]

            # 3. Add guests (including wheelchair, elderly, standard)
            g_ids = []
            specs = [
                ("Dadaji Kapoor", "dadaji@example.com", f1, True, True, True),
                ("Dadiji Kapoor", "dadiji@example.com", f1, False, True, True),
                ("Rakesh Kapoor", "rakesh@example.com", f1, False, False, True),
                ("Aryan Mehta", "aryan@example.com", f2, False, False, False),
                ("Sonia Mehta", "sonia@example.com", f2, False, False, False),
                ("Kunal Verma", "kunal@example.com", "", False, False, False),
            ]
            for name, email, fid, wc, elderly, warm in specs:
                r = tc.post(
                    f"/api/events/{eid}/guests",
                    json={
                        "name": name,
                        "email": email,
                        "familyId": fid,
                        "rsvpStatus": "confirmed",
                        "wheelchairRequired": wc,
                        "isElderly": elderly,
                        "preferWarmArea": warm,
                    },
                )
                assert r.status_code == 201
                g_ids.append(r.json()["id"])

            # 4. Create tables (warm+accessible head table + standard table)
            t1 = tc.post(
                f"/api/events/{eid}/tables",
                json={"name": "Table 1 · Lotus", "number": 1, "capacity": 4, "zone": "mandap_front", "isWarmArea": True, "isWheelchairAccessible": True, "position": {"x": 30, "y": 30}},
            ).json()["id"]
            t2 = tc.post(
                f"/api/events/{eid}/tables",
                json={"name": "Table 2 · Emerald", "number": 2, "capacity": 4, "zone": "dance_floor", "isWarmArea": False, "isWheelchairAccessible": False, "position": {"x": 70, "y": 30}},
            ).json()["id"]

            # 5. Add seating preference restriction
            pref = tc.post(
                f"/api/events/{eid}/restrictions",
                json={"type": "prefer_sit_together", "guestIds": [g_ids[3], g_ids[4]], "isHard": False, "weight": 80},
            )
            assert pref.status_code == 201

            # 6. Add guest conflict restriction (Dadaji vs Kunal)
            conf = tc.post(
                f"/api/events/{eid}/restrictions",
                json={"type": "cannot_sit_together", "guestIds": [g_ids[0], g_ids[5]], "isHard": True, "weight": 100},
            )
            assert conf.status_code == 201

            # 7. Generate optimal seating plan
            opt = tc.post(f"/api/events/{eid}/optimize", json={"includePending": True, "applyResult": True})
            assert opt.status_code == 200
            opt_body = opt.json()
            assert opt_body["status"] == "OPTIMAL"
            assert opt_body["applied"] is True
            assert len(opt_body["assignments"]) == 6

            # 8. Validate arrangement independently
            val = tc.post(f"/api/events/{eid}/validate", json={"includePending": True})
            assert val.status_code == 200
            assert val.json()["valid"] is True

            # Verify Kapoor family on warm accessible table t1 and Kunal separated from Dadaji
            amap = {a["guestId"]: a["tableId"] for a in opt_body["assignments"]}
            assert amap[g_ids[0]] == t1
            assert amap[g_ids[1]] == t1
            assert amap[g_ids[2]] == t1
            assert amap[g_ids[5]] == t2

            # 9. Manually move a guest (Aryan -> t1 if room, then verify still valid)
            manual = tc.patch(f"/api/events/{eid}/guests/{g_ids[3]}", json={"assignedTableId": t1})
            assert manual.status_code == 200
            assert tc.post(f"/api/events/{eid}/validate", json={"includePending": True}).json()["valid"] is True

            # 10. Register a last-minute RSVP guest
            late = tc.post(
                f"/api/events/{eid}/rsvp/late-register",
                json={"name": "Last Minute VIP", "email": "vip.late@example.com", "rsvpStatus": "confirmed", "familyId": f2},
            )
            assert late.status_code == 201
            late_id = late.json()["id"]

            # 11. Re-optimize preserving existing assignments
            reopt = tc.post(f"/api/events/{eid}/reoptimize", json={"includePending": True, "applyResult": True})
            assert reopt.status_code == 200
            re_body = reopt.json()
            assert re_body["status"] in ("OPTIMAL", "FEASIBLE")
            assert re_body["hardConstraintValidation"]["valid"] is True
            assert re_body["preservedCount"] >= 5

            # 12. Verify final exportable event state contains all 7 seated guests + RSVP history
            final_evt = tc.get(f"/api/events/{eid}").json()
            assert final_evt["stats"]["assignedConfirmed"] == 7
            assert final_evt["stats"]["totalCapacity"] == 8
            assert any(g["id"] == late_id and g["assignedTableId"] in (t1, t2) for g in final_evt["guests"])
            assert len(final_evt["rsvpHistory"]) >= 1
    finally:
        app.dependency_overrides.clear()
