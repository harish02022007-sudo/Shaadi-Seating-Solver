import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure backend/ is importable when pytest runs from repo root or backend/
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402
from app.repositories import LocalJsonRepository, get_repository  # noqa: E402


@pytest.fixture()
def client(tmp_path):
    store = tmp_path / "test_store.json"
    repo = LocalJsonRepository(store)
    app.dependency_overrides[get_repository] = lambda: repo
    with TestClient(app) as tc:
        yield tc, store
    app.dependency_overrides.clear()


def test_health_endpoint(client):
    tc, _ = client
    res = tc.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["dataBackend"] == "local"


def test_events_crud_and_weights(client):
    tc, _ = client
    listed = tc.get("/api/events")
    assert listed.status_code == 200
    assert len(listed.json()) >= 2

    created = tc.post(
        "/api/events",
        json={
            "name": "Diya & Kabir Gala",
            "couple": "Diya Mehta & Kabir Sen",
            "date": "2027-05-10",
            "venue": "Jaipur Palace",
            "hallCapacity": 300,
        },
    )
    assert created.status_code == 201
    eid = created.json()["id"]

    updated = tc.patch(f"/api/events/{eid}", json={"venue": "Amber Fort Courtyard"})
    assert updated.status_code == 200
    assert updated.json()["venue"] == "Amber Fort Courtyard"

    weights = tc.put(
        f"/api/events/{eid}/weights",
        json={
            "familyTogether": 90,
            "grandparentsWarm": 95,
            "friendsTogether": 55,
            "preferredZone": 40,
            "stabilityPenalty": 70,
        },
    )
    assert weights.status_code == 200
    assert weights.json()["defaultWeights"]["grandparentsWarm"] == 95


def test_guest_crud_duplicate_prevention_and_search(client):
    tc, store = client
    eid = "evt-sharma-kapoor"

    # Create
    res = tc.post(
        f"/api/events/{eid}/guests",
        json={
            "name": "Vivaan Joshi",
            "email": "Vivaan@Example.com",
            "side": "bride",
            "rsvpStatus": "confirmed",
            "wheelchairRequired": True,
            "isElderly": False,
        },
    )
    assert res.status_code == 201
    gid = res.json()["id"]
    assert res.json()["email"] == "vivaan@example.com"

    # Duplicate email should fail with 409
    dup = tc.post(
        f"/api/events/{eid}/guests",
        json={"name": "Vivaan Duplicate", "email": "vivaan@example.com"},
    )
    assert dup.status_code == 409

    # Search
    found = tc.get(f"/api/events/{eid}/guests", params={"search": "vivaan"})
    assert found.status_code == 200
    assert len(found.json()) == 1

    # Update + verify persistence via fresh repository reading disk
    upd = tc.patch(f"/api/events/{eid}/guests/{gid}", json={"notes": "VIP wheelchair guest"})
    assert upd.status_code == 200
    fresh_repo = LocalJsonRepository(store)
    assert fresh_repo.get_guest(eid, gid)["notes"] == "VIP wheelchair guest"

    # Delete
    dele = tc.delete(f"/api/events/{eid}/guests/{gid}")
    assert dele.status_code == 204
    missing = tc.get(f"/api/events/{eid}/guests/{gid}")
    assert missing.status_code == 404


def test_bulk_import_skips_duplicates_and_creates_family(client):
    tc, _ = client
    eid = "evt-sharma-kapoor"

    res = tc.post(
        f"/api/events/{eid}/guests/bulk-import",
        json={
            "guests": [
                {"name": "Anika Verma", "email": "anika.v@example.com", "familyName": "Verma Clan", "rsvpStatus": "confirmed"},
                {"name": "Anika Verma", "email": "anika.v@example.com", "familyName": "Verma Clan", "rsvpStatus": "confirmed"},
                {"name": "Rajesh Sharma", "email": "rajesh.sharma@example.com", "familyName": "Sharma Family"},
            ]
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["addedCount"] == 1
    assert data["skippedDuplicates"] == 2
    assert data["createdFamilies"] == 1


def test_family_table_membership_and_cascade_cleanup(client):
    tc, _ = client
    eid = "evt-meera-aditya"

    fam = tc.post(
        f"/api/events/{eid}/families",
        json={"name": "Desai Family", "side": "bride", "mustSitTogether": True, "color": "#10B981"},
    )
    assert fam.status_code == 201
    fid = fam.json()["id"]

    tbl = tc.post(
        f"/api/events/{eid}/tables",
        json={"name": "Table 3 · Tulip", "number": 3, "capacity": 8, "zone": "warm_indoor", "isWarmArea": True, "isWheelchairAccessible": True},
    )
    assert tbl.status_code == 201
    tid = tbl.json()["id"]

    mem = tc.put(f"/api/events/{eid}/families/membership", json={"guestId": "gm-3", "familyId": fid})
    assert mem.status_code == 200
    assert mem.json()["familyId"] == fid

    # Assign gm-3 to tbl, then delete tbl -> gm-3 unassigned
    tc.patch(f"/api/events/{eid}/guests/gm-3", json={"assignedTableId": tid})
    assert tc.delete(f"/api/events/{eid}/tables/{tid}").status_code == 204
    assert tc.get(f"/api/events/{eid}/guests/gm-3").json()["assignedTableId"] is None

    # Delete family -> gm-3 familyId cleared
    assert tc.delete(f"/api/events/{eid}/families/{fid}").status_code == 204
    assert tc.get(f"/api/events/{eid}/guests/gm-3").json()["familyId"] == ""


def test_restrictions_and_rsvp_workflow(client):
    tc, _ = client
    eid = "evt-sharma-kapoor"

    # Add restriction -> syncs conflictsWith
    r = tc.post(
        f"/api/events/{eid}/restrictions",
        json={
            "type": "cannot_sit_together",
            "guestIds": ["g-14", "g-19"],
            "isHard": True,
            "weight": 100,
            "notes": "Test separation",
        },
    )
    assert r.status_code == 201
    rid = r.json()["id"]
    assert "g-19" in tc.get(f"/api/events/{eid}/guests/g-14").json()["conflictsWith"]
    assert tc.delete(f"/api/events/{eid}/restrictions/{rid}").status_code == 204

    # Decline seated guest -> frees table seat & logs RSVP history
    upd = tc.patch(
        f"/api/events/{eid}/rsvp/guests/g-14",
        json={"rsvpStatus": "declined", "reason": "Emergency work travel"},
    )
    assert upd.status_code == 200
    assert upd.json()["assignedTableId"] is None

    late = tc.post(
        f"/api/events/{eid}/rsvp/late-register",
        json={"name": "Late Entry Guest", "email": "late@example.com", "rsvpStatus": "confirmed"},
    )
    assert late.status_code == 201

    hist = tc.get(f"/api/events/{eid}/rsvp/history")
    assert hist.status_code == 200
    assert any(h["guestId"] == "g-14" and h["newStatus"] == "declined" for h in hist.json())
    assert any(h["changeType"] == "late_registration" for h in hist.json())
