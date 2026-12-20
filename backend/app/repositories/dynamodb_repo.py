"""Production Amazon DynamoDB single-table repository adapter.

Uses IAM role / standard AWS SDK credential chain — NEVER hardcode credentials.
See backend/docs/dynamodb-schema.md for complete PK/SK/GSI1 design.
"""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional
import uuid

from .base import DataRepository, DuplicateRecordError, NotFoundError
from ..services.stats import compute_event_stats


def _from_ddb(val):
    if isinstance(val, Decimal):
        return int(val) if val % 1 == 0 else float(val)
    if isinstance(val, dict):
        return {k: _from_ddb(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_from_ddb(v) for v in val]
    return val


def _to_ddb(val):
    if isinstance(val, float):
        return Decimal(str(val))
    if isinstance(val, dict):
        return {k: _to_ddb(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_to_ddb(v) for v in val]
    return val


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


class DynamoDBRepository(DataRepository):
    """Single-table DynamoDB repository implementing the same contract as LocalJsonRepository."""

    def __init__(self, table_name: str, region_name: str):
        import boto3  # Lazy import so local dev works without AWS dependencies configured
        from boto3.dynamodb.conditions import Key

        self._Key = Key
        self.dynamodb = boto3.resource("dynamodb", region_name=region_name)
        self.table = self.dynamodb.Table(table_name)
        self.client = boto3.client("dynamodb", region_name=region_name)
        self.table_name = table_name

    def _event_pk(self, event_id: str) -> str:
        return f"EVENT#{event_id}"

    def _put(self, item: dict, **kwargs) -> None:
        self.table.put_item(Item=_to_ddb(item), **kwargs)

    def _strip(self, item: dict) -> dict:
        return _from_ddb({k: v for k, v in item.items() if k not in ("PK", "SK", "GSI1PK", "GSI1SK", "entityType")})

    def _load_event_bundle(self, event_id: str) -> dict:
        resp = self.table.query(
            KeyConditionExpression=self._Key("PK").eq(self._event_pk(event_id))
        )
        items = resp.get("Items", [])
        if not items:
            raise NotFoundError(f"Event '{event_id}' not found.")

        meta = None
        families, tables, guests, restrictions, rsvp_history, activities = [], [], [], [], [], []
        for item in items:
            sk = item["SK"]
            data = _from_ddb({k: v for k, v in item.items() if k not in ("PK", "SK", "GSI1PK", "GSI1SK", "entityType")})
            if sk == "METADATA":
                meta = data
            elif sk.startswith("FAMILY#"):
                families.append(data)
            elif sk.startswith("TABLE#"):
                tables.append(data)
            elif sk.startswith("GUEST#"):
                guests.append(data)
            elif sk.startswith("RESTRICTION#"):
                restrictions.append(data)
            elif sk.startswith("RSVP#"):
                rsvp_history.append(data)
            elif sk.startswith("ACTIVITY#"):
                activities.append(data)

        if not meta:
            raise NotFoundError(f"Event metadata for '{event_id}' not found.")

        rsvp_history.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
        activities.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
        bundle = {
            **meta,
            "families": families,
            "tables": sorted(tables, key=lambda t: int(t.get("number", 0))),
            "guests": guests,
            "restrictions": restrictions,
            "rsvpHistory": rsvp_history,
            "activities": activities[:40],
        }
        bundle["stats"] = compute_event_stats(bundle)
        return bundle

    def list_events(self) -> list[dict]:
        resp = self.table.query(KeyConditionExpression=self._Key("PK").eq("EVENTS"))
        return [self._strip(i) for i in resp.get("Items", [])]

    def get_event(self, event_id: str) -> dict:
        return self._load_event_bundle(event_id)

    def create_event(self, payload: dict) -> dict:
        event_id = _new_id("evt")
        evt = {
            "id": event_id,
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
        }
        self.table.put_item(
            Item={"PK": "EVENTS", "SK": f"EVENT#{event_id}", "GSI1PK": "EVENTS", "GSI1SK": f"DATE#{evt['date']}#{event_id}", "entityType": "EVENT", **evt}
        )
        self.table.put_item(
            Item={"PK": self._event_pk(event_id), "SK": "METADATA", "entityType": "METADATA", **evt}
        )
        return self._load_event_bundle(event_id)

    def update_event(self, event_id: str, patch: dict) -> dict:
        current = self._load_event_bundle(event_id)
        meta_keys = ("id", "name", "couple", "date", "venue", "hallCapacity", "theme", "ceremonyType", "optimizationStatus", "defaultWeights")
        updated = {k: patch.get(k, current.get(k)) if patch.get(k) is not None else current.get(k) for k in meta_keys}
        self.table.put_item(Item={"PK": self._event_pk(event_id), "SK": "METADATA", "entityType": "METADATA", **updated})
        self.table.put_item(Item={"PK": "EVENTS", "SK": f"EVENT#{event_id}", "GSI1PK": "EVENTS", "GSI1SK": f"DATE#{updated['date']}#{event_id}", "entityType": "EVENT", **updated})
        return self._load_event_bundle(event_id)

    def update_weights(self, event_id: str, weights: dict) -> dict:
        current = self._load_event_bundle(event_id)
        return self.update_event(event_id, {"defaultWeights": {**current.get("defaultWeights", {}), **weights}})

    def list_guests(self, event_id: str, search: Optional[str] = None, family_id: Optional[str] = None, rsvp_status: Optional[str] = None) -> list[dict]:
        guests = self._load_event_bundle(event_id)["guests"]
        if search:
            q = search.strip().lower()
            guests = [g for g in guests if q in g.get("name", "").lower() or q in g.get("email", "").lower()]
        if family_id:
            guests = [g for g in guests if (not g.get("familyId") if family_id == "none" else g.get("familyId") == family_id)]
        if rsvp_status:
            guests = [g for g in guests if g.get("rsvpStatus") == rsvp_status]
        return guests

    def get_guest(self, event_id: str, guest_id: str) -> dict:
        resp = self.table.get_item(Key={"PK": self._event_pk(event_id), "SK": f"GUEST#{guest_id}"})
        item = resp.get("Item")
        if not item:
            raise NotFoundError(f"Guest '{guest_id}' not found.")
        return self._strip(item)

    def create_guest(self, event_id: str, payload: dict) -> dict:
        gid = _new_id("g")
        email = payload.get("email", "").strip().lower()
        guest = {"id": gid, **payload, "email": email}
        pk = self._event_pk(event_id)
        if email:
            # Atomic uniqueness guard via DynamoDB conditional write
            try:
                self.table.put_item(
                    Item={"PK": pk, "SK": f"UNIQUE#EMAIL#{email}", "guestId": gid},
                    ConditionExpression="attribute_not_exists(PK)",
                )
            except Exception as exc:
                if "ConditionalCheckFailed" in str(exc):
                    raise DuplicateRecordError(f"Guest with email '{email}' already exists.") from exc
                raise
        self.table.put_item(
            Item={
                "PK": pk,
                "SK": f"GUEST#{gid}",
                "GSI1PK": f"{pk}#RSVP",
                "GSI1SK": f"{guest.get('rsvpStatus', 'pending')}#{gid}",
                "entityType": "GUEST",
                **guest,
            }
        )
        return guest

    def update_guest(self, event_id: str, guest_id: str, patch: dict) -> dict:
        current = self.get_guest(event_id, guest_id)
        updated = {**current, **{k: v for k, v in patch.items() if v is not None or k == "assignedTableId"}}
        if updated.get("rsvpStatus") == "declined":
            updated["assignedTableId"] = None
        pk = self._event_pk(event_id)
        self.table.put_item(
            Item={
                "PK": pk,
                "SK": f"GUEST#{guest_id}",
                "GSI1PK": f"{pk}#RSVP",
                "GSI1SK": f"{updated.get('rsvpStatus', 'pending')}#{guest_id}",
                "entityType": "GUEST",
                **updated,
            }
        )
        return updated

    def delete_guest(self, event_id: str, guest_id: str) -> None:
        guest = self.get_guest(event_id, guest_id)
        pk = self._event_pk(event_id)
        self.table.delete_item(Key={"PK": pk, "SK": f"GUEST#{guest_id}"})
        if guest.get("email"):
            self.table.delete_item(Key={"PK": pk, "SK": f"UNIQUE#EMAIL#{guest['email'].lower()}"})

    def bulk_import_guests(self, event_id: str, rows: list[dict]) -> dict:
        added, skipped = [], 0
        for row in rows:
            try:
                added.append(self.create_guest(event_id, row))
            except DuplicateRecordError:
                skipped += 1
        return {"addedCount": len(added), "skippedDuplicates": skipped, "createdFamilies": 0, "guests": added}

    def list_families(self, event_id: str) -> list[dict]:
        return self._load_event_bundle(event_id)["families"]

    def create_family(self, event_id: str, payload: dict) -> dict:
        fid = _new_id("fam")
        fam = {"id": fid, **payload}
        pk = self._event_pk(event_id)
        self.table.put_item(Item={"PK": pk, "SK": f"FAMILY#{fid}", "GSI1PK": f"{pk}#SIDE", "GSI1SK": f"{fam.get('side', 'bride')}#{fid}", "entityType": "FAMILY", **fam})
        return {**fam, "memberCount": 0}

    def update_family(self, event_id: str, family_id: str, patch: dict) -> dict:
        resp = self.table.get_item(Key={"PK": self._event_pk(event_id), "SK": f"FAMILY#{family_id}"})
        item = resp.get("Item")
        if not item:
            raise NotFoundError(f"Family '{family_id}' not found.")
        updated = self._strip(item)
        updated.update({k: v for k, v in patch.items() if v is not None})
        pk = self._event_pk(event_id)
        self._put({"PK": pk, "SK": f"FAMILY#{family_id}", "GSI1PK": f"{pk}#SIDE", "GSI1SK": f"{updated.get('side', 'bride')}#{family_id}", "entityType": "FAMILY", **updated})
        return {**updated, "memberCount": 0}

    def delete_family(self, event_id: str, family_id: str) -> None:
        self.table.delete_item(Key={"PK": self._event_pk(event_id), "SK": f"FAMILY#{family_id}"})

    def update_family_membership(self, event_id: str, guest_id: str, family_id: str) -> dict:
        return self.update_guest(event_id, guest_id, {"familyId": family_id})

    def list_tables(self, event_id: str) -> list[dict]:
        return self._load_event_bundle(event_id)["tables"]

    def create_table(self, event_id: str, payload: dict) -> dict:
        tid = _new_id("tbl")
        tbl = {"id": tid, **payload}
        pk = self._event_pk(event_id)
        self._put(
            {"PK": pk, "SK": f"TABLE#{tid}", "GSI1PK": f"{pk}#ZONE", "GSI1SK": f"{tbl.get('zone', 'main_stage')}#{tbl.get('number', 1)}", "entityType": "TABLE", **tbl}
        )
        return {**tbl, "seatedCount": 0}

    def update_table(self, event_id: str, table_id: str, patch: dict) -> dict:
        resp = self.table.get_item(Key={"PK": self._event_pk(event_id), "SK": f"TABLE#{table_id}"})
        item = resp.get("Item")
        if not item:
            raise NotFoundError(f"Table '{table_id}' not found.")
        updated = self._strip(item)
        updated.update({k: v for k, v in patch.items() if v is not None})
        pk = self._event_pk(event_id)
        self._put({"PK": pk, "SK": f"TABLE#{table_id}", "GSI1PK": f"{pk}#ZONE", "GSI1SK": f"{updated.get('zone', 'main_stage')}#{updated.get('number', 1)}", "entityType": "TABLE", **updated})
        return {**updated, "seatedCount": 0}

    def delete_table(self, event_id: str, table_id: str) -> None:
        self.table.delete_item(Key={"PK": self._event_pk(event_id), "SK": f"TABLE#{table_id}"})

    def list_restrictions(self, event_id: str) -> list[dict]:
        return self._load_event_bundle(event_id)["restrictions"]

    def create_restriction(self, event_id: str, payload: dict) -> dict:
        rid = _new_id("res")
        rec = {"id": rid, **payload, "createdAt": _now_iso()}
        pk = self._event_pk(event_id)
        self.table.put_item(Item={"PK": pk, "SK": f"RESTRICTION#{rid}", "GSI1PK": f"{pk}#TYPE", "GSI1SK": f"{rec['type']}#{rid}", "entityType": "RESTRICTION", **rec})
        return rec

    def update_restriction(self, event_id: str, restriction_id: str, patch: dict) -> dict:
        resp = self.table.get_item(Key={"PK": self._event_pk(event_id), "SK": f"RESTRICTION#{restriction_id}"})
        item = resp.get("Item")
        if not item:
            raise NotFoundError(f"Restriction '{restriction_id}' not found.")
        updated = self._strip(item)
        updated.update({k: v for k, v in patch.items() if v is not None})
        pk = self._event_pk(event_id)
        self._put({"PK": pk, "SK": f"RESTRICTION#{restriction_id}", "GSI1PK": f"{pk}#TYPE", "GSI1SK": f"{updated['type']}#{restriction_id}", "entityType": "RESTRICTION", **updated})
        return updated

    def delete_restriction(self, event_id: str, restriction_id: str) -> None:
        self.table.delete_item(Key={"PK": self._event_pk(event_id), "SK": f"RESTRICTION#{restriction_id}"})

    def update_rsvp(self, event_id: str, guest_id: str, rsvp_status: str, reason: str = "", notes: Optional[str] = None) -> dict:
        prev = self.get_guest(event_id, guest_id)
        updated = self.update_guest(event_id, guest_id, {"rsvpStatus": rsvp_status, **({"notes": notes} if notes is not None else {})})
        ts = _now_iso()
        cid = _new_id("rsvp")
        pk = self._event_pk(event_id)
        self.table.put_item(Item={
            "PK": pk, "SK": f"RSVP#{ts}#{cid}", "GSI1PK": f"{pk}#RSVP_LOG", "GSI1SK": f"TS#{ts}",
            "entityType": "RSVP", "id": cid, "guestId": guest_id, "guestName": updated["name"],
            "previousStatus": prev.get("rsvpStatus", "pending"), "newStatus": rsvp_status,
            "changeType": "status_change", "reason": reason, "timestamp": ts,
        })
        return updated

    def register_late_guest(self, event_id: str, payload: dict) -> dict:
        return self.create_guest(event_id, payload)

    def list_rsvp_history(self, event_id: str) -> list[dict]:
        return self._load_event_bundle(event_id)["rsvpHistory"]

    def apply_seating_plan(self, event_id: str, assignments: dict[str, str], plan_summary: dict) -> str:
        plan_id = _new_id("plan")
        ts = _now_iso()
        pk = self._event_pk(event_id)
        for gid, tid in assignments.items():
            self.update_guest(event_id, gid, {"assignedTableId": tid})
            self.table.put_item(
                Item={
                    "PK": pk,
                    "SK": f"ASSIGN#{plan_id}#GUEST#{gid}",
                    "GSI1PK": f"{pk}#TABLE#{tid}",
                    "GSI1SK": f"GUEST#{gid}",
                    "entityType": "ASSIGNMENT",
                    "planId": plan_id,
                    "guestId": gid,
                    "tableId": tid,
                }
            )
        self._put(
            {
                "PK": pk,
                "SK": f"PLAN#{plan_id}",
                "GSI1PK": f"{pk}#PLANS",
                "GSI1SK": f"TS#{ts}#{plan_id}",
                "entityType": "PLAN",
                "id": plan_id,
                "createdAt": ts,
                **plan_summary,
            }
        )
        self.update_event(event_id, {"optimizationStatus": plan_summary.get("status", "optimal").lower()})
        return plan_id

    def reset_seed_data(self) -> list[dict]:
        raise NotFoundError("Seed reset is disabled on DynamoDB backend for data safety.")
