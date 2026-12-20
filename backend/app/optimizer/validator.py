from collections import defaultdict
from typing import Optional

from .diagnostics import extract_constraints, requires_wheelchair


def validate_seating_plan(
    event_data: dict,
    assignments: Optional[dict[str, Optional[str]]] = None,
    include_pending: bool = True,
) -> dict:
    """Independently verify all hard constraints against any proposed seating assignment."""
    (
        active_guests,
        tables,
        conflict_pairs,
        _must_pairs,
        mandatory_groups,
        _,
        _,
        extra_wc_ids,
    ) = extract_constraints(event_data, include_pending=include_pending)
    table_map = {t["id"]: t for t in tables}
    guest_map = {g["id"]: g for g in active_guests}

    if assignments is None:
        assignments = {g["id"]: g.get("assignedTableId") for g in active_guests}

    # 1. Every active guest assigned to exactly one existing table
    missing_or_invalid: list[str] = []
    nonexistent_tables: list[str] = []
    for g in active_guests:
        gid = g["id"]
        tid = assignments.get(gid)
        if not tid:
            missing_or_invalid.append(f"{g['name']} is unassigned.")
        elif tid not in table_map:
            nonexistent_tables.append(f"{g['name']} assigned to nonexistent table '{tid}'.")

    # 2. Check for stray assignments targeting unknown/inactive tables
    for gid, tid in assignments.items():
        if gid not in guest_map and tid and tid not in table_map:
            nonexistent_tables.append(f"Unknown guest '{gid}' assigned to nonexistent table '{tid}'.")

    # 3. Capacity check (only active guests occupy seats)
    occupants_by_table: dict[str, list[dict]] = defaultdict(list)
    for g in active_guests:
        tid = assignments.get(g["id"])
        if tid in table_map:
            occupants_by_table[tid].append(g)

    cap_violations: list[str] = []
    for tid, occ in occupants_by_table.items():
        tbl = table_map[tid]
        cap = max(0, int(tbl.get("capacity", 0)))
        if len(occ) > cap:
            cap_violations.append(f"{tbl['name']} has {len(occ)} guests (capacity {cap}).")

    # 4. Conflict check (both guest.conflictsWith AND cannot_sit_together restrictions)
    conflict_violations: list[str] = []
    for a, b in sorted(conflict_pairs):
        ta = assignments.get(a)
        tb = assignments.get(b)
        if ta and tb and ta == tb:
            tname = table_map.get(ta, {}).get("name", ta)
            conflict_violations.append(
                f"{guest_map[a]['name']} and {guest_map[b]['name']} share {tname}."
            )

    # 5. Wheelchair accessibility check (includes accessibility_requirement restrictions)
    wc_violations: list[str] = []
    for g in active_guests:
        if requires_wheelchair(g, extra_wc_ids):
            tid = assignments.get(g["id"])
            if tid in table_map and not table_map[tid].get("isWheelchairAccessible"):
                wc_violations.append(
                    f"{g['name']} requires wheelchair access but is at {table_map[tid]['name']}."
                )

    # 6. Mandatory family/pair proximity check
    grouping_violations: list[str] = []
    for grp in mandatory_groups:
        assigned_tables = {assignments.get(gid) for gid in grp if assignments.get(gid)}
        if len(assigned_tables) > 1:
            names = ", ".join(guest_map[gid]["name"] for gid in grp[:4])
            grouping_violations.append(
                f"Mandatory group ({names}) is split across {len(assigned_tables)} tables."
            )

    checks = [
        {
            "name": "Every guest assigned exactly once",
            "passed": len(missing_or_invalid) == 0,
            "detail": (
                f"All {len(active_guests)} active guests assigned."
                if not missing_or_invalid
                else f"{len(missing_or_invalid)} guest(s) missing assignment."
            ),
            "violations": missing_or_invalid[:20],
        },
        {
            "name": "No assignment to nonexistent table",
            "passed": len(nonexistent_tables) == 0,
            "detail": (
                "All assignments reference valid venue tables."
                if not nonexistent_tables
                else f"{len(nonexistent_tables)} invalid table reference(s)."
            ),
            "violations": nonexistent_tables[:20],
        },
        {
            "name": "Table capacity respected",
            "passed": len(cap_violations) == 0,
            "detail": (
                "No table exceeds its maximum seat capacity."
                if not cap_violations
                else f"{len(cap_violations)} table(s) over capacity."
            ),
            "violations": cap_violations[:20],
        },
        {
            "name": "Conflicting guests separated",
            "passed": len(conflict_violations) == 0,
            "detail": (
                f"All {len(conflict_pairs)} conflict pair(s) seated at separate tables."
                if not conflict_violations
                else f"{len(conflict_violations)} conflict violation(s)."
            ),
            "violations": conflict_violations[:20],
        },
        {
            "name": "Wheelchair accessibility satisfied",
            "passed": len(wc_violations) == 0,
            "detail": (
                "All wheelchair & accessibility-restricted guests on accessible tables."
                if not wc_violations
                else f"{len(wc_violations)} accessibility violation(s)."
            ),
            "violations": wc_violations[:20],
        },
        {
            "name": "Mandatory family grouping satisfied",
            "passed": len(grouping_violations) == 0,
            "detail": (
                f"All {len(mandatory_groups)} mandatory group(s) seated together."
                if not grouping_violations
                else f"{len(grouping_violations)} group split violation(s)."
            ),
            "violations": grouping_violations[:20],
        },
    ]

    total_violations = sum(len(c["violations"]) for c in checks)
    return {
        "valid": total_violations == 0,
        "checks": checks,
        "totalViolations": total_violations,
    }
