import json
import threading
import uuid
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from .base import DataRepository, DuplicateRecordError, NotFoundError
from .seed import build_seed_events
from ..services.stats import compute_event_stats

FAMILY_COLORS = [
    "#7657E8",
    "#D6B56D",
    "#0EA5E9",
    "#10B981",
    "#EC4899",
    "#F59E0B",
    "#6366F1",
    "#14B8A6",
]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


class LocalJsonRepository(DataRepository):
    """Thread-safe local JSON-file repository for development & testing."""

    def __init__(self, store_path: Path):
        self.store_path = Path(store_path)
        self._lock = threading.RLock()
        self.store_path.parent.mkdir(parents=True, exist_ok=True)
        if not self.store_path.exists():
            self._write_all(build_seed_events())

    def _read_all(self) -> list[dict]:
        with self.store_path.open("r", encoding="utf-8") as fh:
            return json.load(fh)

    def _write_all(self, events: list[dict]) -> None:
        tmp = self.store_path.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8") as fh:
            json.dump(events, fh, indent=2)
        tmp.replace(self.store_path)

    def _find_event(self, events: list[dict], event_id: str) -> dict:
        for evt in events:
            if evt["id"] == event_id:
                return evt
        raise NotFoundError(f"Event '{event_id}' not found.")

    def _append_activity(self, evt: dict, act_type: str, message: str) -> None:
        evt.setdefault("activities", []).insert(
            0,
            {"id": _new_id("act"), "type": act_type, "message": message, "timestamp": _now_iso()},
        )
        evt["activities"] = evt["activities"][:40]

    def _enrich_event(self, evt: dict) -> dict:
        out = deepcopy(evt)
        out["stats"] = compute_event_stats(out)
        return out

    # ---------------- Events ----------------
    def list_events(self) -> list[dict]:
        with self._lock:
            events = self._read_all()
            return [
                {
                    "id": e["id"],
                    "name": e["name"],
                    "couple": e.get("couple", e["name"]),
                    "date": e.get("date", ""),
                    "venue": e.get("venue", ""),
                    "hallCapacity": e.get("hallCapacity", 200),
                    "theme": e.get("theme", "Royal Lavender & Champagne Gold"),
                    "ceremonyType": e.get("ceremonyType", "Wedding Reception"),
                    "optimizationStatus": e.get("optimizationStatus", "draft"),
                    "defaultWeights": e.get("defaultWeights", {}),
                    "guestCount": len(e.get("guests", [])),
                    "tableCount": len(e.get("tables", [])),
                }
                for e in events
            ]

    def get_event(self, event_id: str) -> dict:
        with self._lock:
            return self._enrich_event(self._find_event(self._read_all(), event_id))

    def create_event(self, payload: dict) -> dict:
        with self._lock:
            events = self._read_all()
            new_evt = {
                "id": _new_id("evt"),
                "name": payload["name"].strip(),
                "couple": payload.get("couple") or payload["name"].strip(),
                "date": payload.get("date", "2027-04-18"),
                "venue": payload.get("venue", "TBD Venue"),
                "hallCapacity": int(payload.get("hallCapacity", 200)),
                "theme": payload.get("theme", "Royal Lavender & Champagne Gold"),
                "ceremonyType": payload.get("ceremonyType", "Wedding Reception"),
                "optimizationStatus": "draft",
                "defaultWeights": {
                    "familyTogether": 100,
                    "grandparentsWarm": 85,
                    "friendsTogether": 60,
                    "preferredZone": 45,
                    "stabilityPenalty": 50,
                },
                "families": [],
                "tables": [],
                "guests": [],
                "restrictions": [],
                "rsvpHistory": [],
                "activities": [],
            }
            self._append_activity(new_evt, "event", f"Created wedding event \"{new_evt['name']}\"")
            events.append(new_evt)
            self._write_all(events)
            return self._enrich_event(new_evt)

    def update_event(self, event_id: str, patch: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            for k, v in patch.items():
                if v is not None:
                    evt[k] = v
            self._append_activity(evt, "settings", f"Updated event details for \"{evt['name']}\"")
            self._write_all(events)
            return self._enrich_event(evt)

    def update_weights(self, event_id: str, weights: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            evt["defaultWeights"] = {**evt.get("defaultWeights", {}), **weights}
            self._append_activity(evt, "optimizer", "Updated soft-constraint preference weights")
            self._write_all(events)
            return self._enrich_event(evt)

    # ---------------- Guests ----------------
    def list_guests(
        self,
        event_id: str,
        search: Optional[str] = None,
        family_id: Optional[str] = None,
        rsvp_status: Optional[str] = None,
    ) -> list[dict]:
        with self._lock:
            evt = self._find_event(self._read_all(), event_id)
            guests = evt.get("guests", [])
            if search:
                q = search.strip().lower()
                guests = [
                    g for g in guests
                    if q in g.get("name", "").lower()
                    or q in g.get("email", "").lower()
                    or q in g.get("notes", "").lower()
                ]
            if family_id:
                if family_id == "none":
                    guests = [g for g in guests if not g.get("familyId")]
                else:
                    guests = [g for g in guests if g.get("familyId") == family_id]
            if rsvp_status:
                guests = [g for g in guests if g.get("rsvpStatus") == rsvp_status]
            return deepcopy(guests)

    def get_guest(self, event_id: str, guest_id: str) -> dict:
        with self._lock:
            evt = self._find_event(self._read_all(), event_id)
            for g in evt.get("guests", []):
                if g["id"] == guest_id:
                    return deepcopy(g)
            raise NotFoundError(f"Guest '{guest_id}' not found.")

    def _check_duplicate_guest(self, evt: dict, name: str, email: str, exclude_id: Optional[str] = None) -> None:
        norm_name = name.strip().lower()
        norm_email = (email or "").strip().lower()
        for existing in evt.get("guests", []):
            if exclude_id and existing["id"] == exclude_id:
                continue
            if norm_email and existing.get("email", "").strip().lower() == norm_email:
                raise DuplicateRecordError(f"A guest with email '{norm_email}' already exists in this event.")
            if not norm_email and existing.get("name", "").strip().lower() == norm_name and not existing.get("email"):
                raise DuplicateRecordError(f"A guest named '{name.strip()}' already exists in this event.")

    def create_guest(self, event_id: str, payload: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            self._check_duplicate_guest(evt, payload["name"], payload.get("email", ""))

            guest = {
                "id": _new_id("g"),
                **deepcopy(payload),
                "name": payload["name"].strip(),
                "email": payload.get("email", "").strip().lower(),
                "ageGroup": "elderly" if payload.get("isElderly") else payload.get("ageGroup", "adult"),
                "assignedTableId": None if payload.get("rsvpStatus") == "declined" else payload.get("assignedTableId"),
                "conflictsWith": list(dict.fromkeys(payload.get("conflictsWith", []))),
            }
            evt.setdefault("guests", []).insert(0, guest)
            # Symmetric conflict links
            for other in evt["guests"]:
                if other["id"] in guest["conflictsWith"] and guest["id"] not in other.get("conflictsWith", []):
                    other.setdefault("conflictsWith", []).append(guest["id"])

            self._append_activity(evt, "guest", f"Added guest {guest['name']} ({guest['rsvpStatus']})")
            self._write_all(events)
            return deepcopy(guest)

    def update_guest(self, event_id: str, guest_id: str, patch: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            target = next((g for g in evt.get("guests", []) if g["id"] == guest_id), None)
            if not target:
                raise NotFoundError(f"Guest '{guest_id}' not found.")

            next_name = patch.get("name", target["name"])
            next_email = patch.get("email", target.get("email", ""))
            if "name" in patch or "email" in patch:
                self._check_duplicate_guest(evt, next_name, next_email, exclude_id=guest_id)

            prev_rsvp = target.get("rsvpStatus")
            for k, v in patch.items():
                if k == "assignedTableId":
                    target["assignedTableId"] = v
                elif v is not None:
                    target[k] = v

            if target.get("isElderly"):
                target["ageGroup"] = "elderly"
            if target.get("rsvpStatus") == "declined":
                target["assignedTableId"] = None

            if "conflictsWith" in patch and patch["conflictsWith"] is not None:
                next_conflicts = set(patch["conflictsWith"]) - {guest_id}
                target["conflictsWith"] = sorted(next_conflicts)
                for other in evt["guests"]:
                    if other["id"] == guest_id:
                        continue
                    c_set = set(other.get("conflictsWith", []))
                    if other["id"] in next_conflicts:
                        c_set.add(guest_id)
                    else:
                        c_set.discard(guest_id)
                    other["conflictsWith"] = sorted(c_set)

            if "rsvpStatus" in patch and patch["rsvpStatus"] != prev_rsvp:
                evt.setdefault("rsvpHistory", []).insert(
                    0,
                    {
                        "id": _new_id("rsvp"),
                        "guestId": guest_id,
                        "guestName": target["name"],
                        "previousStatus": prev_rsvp,
                        "newStatus": target["rsvpStatus"],
                        "changeType": "status_change",
                        "reason": "Updated via guest profile",
                        "timestamp": _now_iso(),
                    },
                )
                self._append_activity(evt, "rsvp", f"Updated RSVP for {target['name']} to {target['rsvpStatus']}")
            else:
                self._append_activity(evt, "guest", f"Updated guest profile for {target['name']}")

            self._write_all(events)
            return deepcopy(target)

    def delete_guest(self, event_id: str, guest_id: str) -> None:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            target = next((g for g in evt.get("guests", []) if g["id"] == guest_id), None)
            if not target:
                raise NotFoundError(f"Guest '{guest_id}' not found.")

            evt["guests"] = [g for g in evt["guests"] if g["id"] != guest_id]
            for g in evt["guests"]:
                g["conflictsWith"] = [cid for cid in g.get("conflictsWith", []) if cid != guest_id]
            evt["restrictions"] = [
                r for r in evt.get("restrictions", []) if guest_id not in r.get("guestIds", [])
            ]
            self._append_activity(evt, "guest", f"Removed guest {target['name']} from event")
            self._write_all(events)

    def bulk_import_guests(self, event_id: str, rows: list[dict]) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            existing_keys = {
                f"{g['name'].strip().lower()}|{g.get('email', '').strip().lower()}"
                for g in evt.get("guests", [])
            }
            existing_emails = {
                g.get("email", "").strip().lower()
                for g in evt.get("guests", [])
                if g.get("email", "").strip()
            }
            families = evt.setdefault("families", [])
            fam_by_name = {f["name"].strip().lower(): f for f in families}

            added_guests: list[dict] = []
            skipped = 0
            created_families = 0

            for row in rows:
                name = row["name"].strip()
                email = row.get("email", "").strip().lower()
                key = f"{name.lower()}|{email}"
                if key in existing_keys or (email and email in existing_emails):
                    skipped += 1
                    continue
                existing_keys.add(key)
                if email:
                    existing_emails.add(email)

                family_id = ""
                fam_name = row.get("familyName", "").strip()
                if fam_name:
                    fam_key = fam_name.lower()
                    fam = fam_by_name.get(fam_key)
                    if not fam:
                        fam = {
                            "id": _new_id("fam"),
                            "name": fam_name,
                            "side": row.get("side", "bride"),
                            "preferredZone": row.get("preferredZone", "main_stage"),
                            "mustSitTogether": False,
                            "preferWarmArea": bool(row.get("preferWarmArea", False)),
                            "color": FAMILY_COLORS[len(families) % len(FAMILY_COLORS)],
                            "notes": "Created automatically during CSV import.",
                        }
                        families.append(fam)
                        fam_by_name[fam_key] = fam
                        created_families += 1
                    family_id = fam["id"]

                guest = {
                    "id": _new_id("g"),
                    "name": name,
                    "email": email,
                    "phone": row.get("phone", ""),
                    "familyId": family_id,
                    "side": row.get("side", "bride"),
                    "rsvpStatus": row.get("rsvpStatus", "pending"),
                    "ageGroup": "elderly" if row.get("isElderly") else row.get("ageGroup", "adult"),
                    "isElderly": bool(row.get("isElderly", False)),
                    "wheelchairRequired": bool(row.get("wheelchairRequired", False)),
                    "preferWarmArea": bool(row.get("preferWarmArea", False)),
                    "preferredZone": row.get("preferredZone", "main_stage"),
                    "dietary": row.get("dietary", "Vegetarian"),
                    "assignedTableId": None,
                    "conflictsWith": [],
                    "notes": row.get("notes", ""),
                }
                added_guests.append(guest)

            evt["guests"] = added_guests + evt.get("guests", [])
            self._append_activity(
                evt,
                "guest",
                f"Bulk imported {len(added_guests)} guest(s) ({skipped} duplicate(s) skipped)",
            )
            self._write_all(events)
            return {
                "addedCount": len(added_guests),
                "skippedDuplicates": skipped,
                "createdFamilies": created_families,
                "guests": added_guests,
            }

    # ---------------- Families ----------------
    def list_families(self, event_id: str) -> list[dict]:
        with self._lock:
            evt = self._find_event(self._read_all(), event_id)
            counts: dict[str, int] = {}
            for g in evt.get("guests", []):
                fid = g.get("familyId")
                if fid:
                    counts[fid] = counts.get(fid, 0) + 1
            return [{**deepcopy(f), "memberCount": counts.get(f["id"], 0)} for f in evt.get("families", [])]

    def create_family(self, event_id: str, payload: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            fam = {"id": _new_id("fam"), **deepcopy(payload), "name": payload["name"].strip()}
            evt.setdefault("families", []).append(fam)
            self._append_activity(evt, "family", f"Created family group \"{fam['name']}\"")
            self._write_all(events)
            return {**deepcopy(fam), "memberCount": 0}

    def update_family(self, event_id: str, family_id: str, patch: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            fam = next((f for f in evt.get("families", []) if f["id"] == family_id), None)
            if not fam:
                raise NotFoundError(f"Family '{family_id}' not found.")
            for k, v in patch.items():
                if v is not None:
                    fam[k] = v
            self._append_activity(evt, "family", f"Updated family group \"{fam['name']}\"")
            self._write_all(events)
            member_count = sum(1 for g in evt.get("guests", []) if g.get("familyId") == family_id)
            return {**deepcopy(fam), "memberCount": member_count}

    def delete_family(self, event_id: str, family_id: str) -> None:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            fam = next((f for f in evt.get("families", []) if f["id"] == family_id), None)
            if not fam:
                raise NotFoundError(f"Family '{family_id}' not found.")
            evt["families"] = [f for f in evt["families"] if f["id"] != family_id]
            for g in evt.get("guests", []):
                if g.get("familyId") == family_id:
                    g["familyId"] = ""
            self._append_activity(evt, "family", f"Deleted family group \"{fam['name']}\"")
            self._write_all(events)

    def update_family_membership(self, event_id: str, guest_id: str, family_id: str) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            guest = next((g for g in evt.get("guests", []) if g["id"] == guest_id), None)
            if not guest:
                raise NotFoundError(f"Guest '{guest_id}' not found.")
            if family_id and not any(f["id"] == family_id for f in evt.get("families", [])):
                raise NotFoundError(f"Family '{family_id}' not found.")
            guest["familyId"] = family_id
            self._append_activity(evt, "family", f"Updated family membership for {guest['name']}")
            self._write_all(events)
            return deepcopy(guest)

    # ---------------- Tables ----------------
    def list_tables(self, event_id: str) -> list[dict]:
        with self._lock:
            evt = self._find_event(self._read_all(), event_id)
            counts: dict[str, int] = {}
            for g in evt.get("guests", []):
                tid = g.get("assignedTableId")
                if tid and g.get("rsvpStatus") != "declined":
                    counts[tid] = counts.get(tid, 0) + 1
            return [{**deepcopy(t), "seatedCount": counts.get(t["id"], 0)} for t in evt.get("tables", [])]

    def create_table(self, event_id: str, payload: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            tbl = {"id": _new_id("tbl"), **deepcopy(payload), "name": payload["name"].strip()}
            evt.setdefault("tables", []).append(tbl)
            self._append_activity(evt, "table", f"Added {tbl['name']} ({tbl['capacity']} seats)")
            self._write_all(events)
            return {**deepcopy(tbl), "seatedCount": 0}

    def update_table(self, event_id: str, table_id: str, patch: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            tbl = next((t for t in evt.get("tables", []) if t["id"] == table_id), None)
            if not tbl:
                raise NotFoundError(f"Table '{table_id}' not found.")
            for k, v in patch.items():
                if v is not None:
                    tbl[k] = v
            self._append_activity(evt, "table", f"Updated {tbl['name']}")
            self._write_all(events)
            seated = sum(
                1 for g in evt.get("guests", [])
                if g.get("assignedTableId") == table_id and g.get("rsvpStatus") != "declined"
            )
            return {**deepcopy(tbl), "seatedCount": seated}

    def delete_table(self, event_id: str, table_id: str) -> None:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            tbl = next((t for t in evt.get("tables", []) if t["id"] == table_id), None)
            if not tbl:
                raise NotFoundError(f"Table '{table_id}' not found.")
            evt["tables"] = [t for t in evt["tables"] if t["id"] != table_id]
            for g in evt.get("guests", []):
                if g.get("assignedTableId") == table_id:
                    g["assignedTableId"] = None
            self._append_activity(evt, "table", f"Removed {tbl['name']} (guests returned to unassigned pool)")
            self._write_all(events)

    # ---------------- Restrictions ----------------
    def list_restrictions(self, event_id: str) -> list[dict]:
        with self._lock:
            evt = self._find_event(self._read_all(), event_id)
            return deepcopy(evt.get("restrictions", []))

    def create_restriction(self, event_id: str, payload: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            valid_gids = {g["id"] for g in evt.get("guests", [])}
            for gid in payload["guestIds"]:
                if gid not in valid_gids:
                    raise NotFoundError(f"Guest '{gid}' not found in event '{event_id}'.")

            rec = {
                "id": _new_id("res"),
                **deepcopy(payload),
                "guestIds": list(dict.fromkeys(payload["guestIds"])),
                "createdAt": _now_iso(),
            }
            evt.setdefault("restrictions", []).insert(0, rec)

            # Sync conflict links for cannot_sit_together
            if rec["type"] == "cannot_sit_together" and len(rec["guestIds"]) >= 2:
                ids = rec["guestIds"]
                for g in evt.get("guests", []):
                    if g["id"] in ids:
                        cset = set(g.get("conflictsWith", []))
                        cset.update(x for x in ids if x != g["id"])
                        g["conflictsWith"] = sorted(cset)

            self._append_activity(evt, "conflict", f"Added seating restriction ({rec['type']})")
            self._write_all(events)
            return deepcopy(rec)

    def update_restriction(self, event_id: str, restriction_id: str, patch: dict) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            rec = next((r for r in evt.get("restrictions", []) if r["id"] == restriction_id), None)
            if not rec:
                raise NotFoundError(f"Restriction '{restriction_id}' not found.")
            for k, v in patch.items():
                if v is not None:
                    rec[k] = v
            self._append_activity(evt, "conflict", f"Updated restriction ({rec['type']})")
            self._write_all(events)
            return deepcopy(rec)

    def delete_restriction(self, event_id: str, restriction_id: str) -> None:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            rec = next((r for r in evt.get("restrictions", []) if r["id"] == restriction_id), None)
            if not rec:
                raise NotFoundError(f"Restriction '{restriction_id}' not found.")
            evt["restrictions"] = [r for r in evt["restrictions"] if r["id"] != restriction_id]

            # Remove synced conflictsWith links unless covered by another active cannot_sit_together rule
            if rec.get("type") == "cannot_sit_together" and len(rec.get("guestIds", [])) >= 2:
                removed_ids = set(rec["guestIds"])
                still_blocked: set[tuple[str, str]] = set()
                for other_r in evt["restrictions"]:
                    if other_r.get("type") == "cannot_sit_together" and other_r.get("isHard", True):
                        gids = other_r.get("guestIds", [])
                        for i in range(len(gids)):
                            for j in range(i + 1, len(gids)):
                                a, b = gids[i], gids[j]
                                still_blocked.add((a, b) if a < b else (b, a))
                for g in evt.get("guests", []):
                    if g["id"] in removed_ids:
                        g["conflictsWith"] = [
                            cid for cid in g.get("conflictsWith", [])
                            if cid not in removed_ids
                            or ((g["id"], cid) if g["id"] < cid else (cid, g["id"])) in still_blocked
                        ]

            self._append_activity(evt, "conflict", f"Removed restriction ({rec['type']})")
            self._write_all(events)

    # ---------------- RSVP ----------------
    def update_rsvp(
        self,
        event_id: str,
        guest_id: str,
        rsvp_status: str,
        reason: str = "",
        notes: Optional[str] = None,
    ) -> dict:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            guest = next((g for g in evt.get("guests", []) if g["id"] == guest_id), None)
            if not guest:
                raise NotFoundError(f"Guest '{guest_id}' not found.")
            prev_status = guest.get("rsvpStatus", "pending")
            guest["rsvpStatus"] = rsvp_status
            if notes is not None:
                guest["notes"] = notes
            if rsvp_status == "declined":
                guest["assignedTableId"] = None

            evt.setdefault("rsvpHistory", []).insert(
                0,
                {
                    "id": _new_id("rsvp"),
                    "guestId": guest_id,
                    "guestName": guest["name"],
                    "previousStatus": prev_status,
                    "newStatus": rsvp_status,
                    "changeType": "status_change",
                    "reason": reason,
                    "timestamp": _now_iso(),
                },
            )
            self._append_activity(evt, "rsvp", f"RSVP changed for {guest['name']}: {prev_status} -> {rsvp_status}")
            self._write_all(events)
            return deepcopy(guest)

    def register_late_guest(self, event_id: str, payload: dict) -> dict:
        guest = self.create_guest(event_id, payload)
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            evt.setdefault("rsvpHistory", []).insert(
                0,
                {
                    "id": _new_id("rsvp"),
                    "guestId": guest["id"],
                    "guestName": guest["name"],
                    "previousStatus": "none",
                    "newStatus": guest["rsvpStatus"],
                    "changeType": "late_registration",
                    "reason": payload.get("notes", "Late RSVP registration"),
                    "timestamp": _now_iso(),
                },
            )
            self._append_activity(evt, "rsvp", f"Late RSVP guest registered: {guest['name']} ({guest['rsvpStatus']})")
            self._write_all(events)
        return guest

    def list_rsvp_history(self, event_id: str) -> list[dict]:
        with self._lock:
            evt = self._find_event(self._read_all(), event_id)
            return deepcopy(evt.get("rsvpHistory", []))

    def apply_seating_plan(self, event_id: str, assignments: dict[str, str], plan_summary: dict) -> str:
        with self._lock:
            events = self._read_all()
            evt = self._find_event(events, event_id)
            plan_id = _new_id("plan")
            for g in evt.get("guests", []):
                if g["id"] in assignments:
                    g["assignedTableId"] = assignments[g["id"]]
            evt["optimizationStatus"] = plan_summary.get("status", "optimal").lower()
            evt["lastOptimization"] = {
                "planId": plan_id,
                "createdAt": _now_iso(),
                **plan_summary,
            }
            evt.setdefault("seatingPlans", []).insert(0, evt["lastOptimization"])
            evt["seatingPlans"] = evt["seatingPlans"][:10]
            self._append_activity(
                evt,
                "optimizer",
                f"Applied {plan_summary.get('status')} seating plan ({plan_summary.get('satisfactionPct', 0)}% satisfaction, {len(assignments)} guests)",
            )
            self._write_all(events)
            return plan_id

    def reset_seed_data(self) -> list[dict]:
        with self._lock:
            seed = build_seed_events()
            self._write_all(seed)
            return [self._enrich_event(e) for e in seed]
