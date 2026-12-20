from collections import defaultdict
from typing import Iterable


def _union_find_components(nodes: Iterable[str], pairs: list[tuple[str, str]]) -> list[list[str]]:
    parent = {n: n for n in nodes}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: str, b: str) -> None:
        if a not in parent or b not in parent:
            return
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb

    for a, b in pairs:
        union(a, b)

    groups: dict[str, list[str]] = defaultdict(list)
    for n in parent:
        groups[find(n)].append(n)
    return [sorted(members) for members in groups.values() if len(members) > 1]


def requires_wheelchair(guest: dict, extra_wc_ids: set[str]) -> bool:
    return bool(guest.get("wheelchairRequired")) or guest["id"] in extra_wc_ids


def extract_constraints(
    event_data: dict,
    include_pending: bool = True,
) -> tuple[
    list[dict],
    list[dict],
    set[tuple[str, str]],
    list[tuple[str, str]],
    list[list[str]],
    list[dict],
    list[dict],
    set[str],
]:
    """Extract active guests, tables, hard conflicts, must-sit pairs, mandatory groups, soft prefer pairs, nearby pairs, and accessibility-required guest IDs."""
    all_guests = event_data.get("guests", [])
    tables = event_data.get("tables", [])
    families = {f["id"]: f for f in event_data.get("families", [])}
    restrictions = event_data.get("restrictions", [])

    allowed_statuses = {"confirmed", "pending"} if include_pending else {"confirmed"}
    active_guests = [g for g in all_guests if g.get("rsvpStatus") in allowed_statuses]
    active_ids = {g["id"] for g in active_guests}

    conflict_pairs: set[tuple[str, str]] = set()
    for g in active_guests:
        gid = g["id"]
        for other_id in g.get("conflictsWith", []):
            if other_id in active_ids and other_id != gid:
                pair = (gid, other_id) if gid < other_id else (other_id, gid)
                conflict_pairs.add(pair)

    must_pairs: list[tuple[str, str]] = []
    prefer_together_pairs: list[dict] = []
    prefer_nearby_pairs: list[dict] = []
    extra_wc_ids: set[str] = set()

    for r in restrictions:
        rtype = r.get("type")
        gids = [gid for gid in r.get("guestIds", []) if gid in active_ids]
        if not gids:
            continue
        is_hard = bool(r.get("isHard", True))
        weight = int(r.get("weight", 50))

        # Single-guest or multi-guest accessibility restrictions
        if rtype == "accessibility_requirement":
            if is_hard:
                extra_wc_ids.update(gids)
            continue

        if len(gids) < 2:
            continue

        if rtype == "cannot_sit_together" and is_hard:
            for i in range(len(gids)):
                for j in range(i + 1, len(gids)):
                    a, b = gids[i], gids[j]
                    conflict_pairs.add((a, b) if a < b else (b, a))
        elif rtype == "must_sit_together" and is_hard:
            for i in range(len(gids) - 1):
                must_pairs.append((gids[i], gids[i + 1]))
        elif rtype == "prefer_sit_together" or (rtype == "must_sit_together" and not is_hard):
            for i in range(len(gids)):
                for j in range(i + 1, len(gids)):
                    a, b = gids[i], gids[j]
                    prefer_together_pairs.append(
                        {"pair": (a, b) if a < b else (b, a), "weight": weight, "notes": r.get("notes", "")}
                    )
        elif rtype == "prefer_nearby_tables":
            for i in range(len(gids)):
                for j in range(i + 1, len(gids)):
                    a, b = gids[i], gids[j]
                    prefer_nearby_pairs.append(
                        {"pair": (a, b) if a < b else (b, a), "weight": weight, "notes": r.get("notes", "")}
                    )

    # Mandatory family grouping rules
    by_family: dict[str, list[str]] = defaultdict(list)
    for g in active_guests:
        fid = g.get("familyId")
        if fid and fid in families:
            by_family[fid].append(g["id"])

    for fid, member_ids in by_family.items():
        if families[fid].get("mustSitTogether") and len(member_ids) > 1:
            for i in range(len(member_ids) - 1):
                must_pairs.append((member_ids[i], member_ids[i + 1]))

    mandatory_groups = _union_find_components(active_ids, must_pairs)
    return (
        active_guests,
        tables,
        conflict_pairs,
        must_pairs,
        mandatory_groups,
        prefer_together_pairs,
        prefer_nearby_pairs,
        extra_wc_ids,
    )


def analyze_infeasibility(event_data: dict, include_pending: bool = True) -> list[dict]:
    """Identify specific mathematical reasons a seating instance is infeasible, with actionable suggestions."""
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
    guest_map = {g["id"]: g for g in active_guests}
    diagnostics: list[dict] = []

    if not tables and active_guests:
        diagnostics.append({
            "code": "NO_TABLES",
            "severity": "error",
            "title": "No banquet tables configured",
            "detail": f"There are {len(active_guests)} active guests to seat, but 0 tables exist.",
            "suggestion": "Add enough tables in Table Management to cover all active guests.",
        })
        return diagnostics

    total_capacity = sum(max(0, int(t.get("capacity", 0))) for t in tables)
    if len(active_guests) > total_capacity:
        deficit = len(active_guests) - total_capacity
        diagnostics.append({
            "code": "INSUFFICIENT_CAPACITY",
            "severity": "error",
            "title": "Insufficient total seating capacity",
            "detail": f"{len(active_guests)} active guests require seating, but total capacity is only {total_capacity} ({deficit} seat(s) short).",
            "suggestion": f"Add at least {deficit} more seat(s) by creating a new table or increasing existing table capacities.",
        })

    wheelchair_guests = [g for g in active_guests if requires_wheelchair(g, extra_wc_ids)]
    accessible_tables = [t for t in tables if t.get("isWheelchairAccessible")]
    accessible_seats = sum(max(0, int(t.get("capacity", 0))) for t in accessible_tables)
    if len(wheelchair_guests) > accessible_seats:
        deficit = len(wheelchair_guests) - accessible_seats
        diagnostics.append({
            "code": "INSUFFICIENT_ACCESSIBLE_SEATS",
            "severity": "error",
            "title": "Insufficient wheelchair-accessible seating",
            "detail": f"{len(wheelchair_guests)} guest(s) require wheelchair access, but only {accessible_seats} accessible seat(s) exist ({deficit} short).",
            "suggestion": "Mark one or more additional tables as wheelchair accessible or add accessible tables.",
        })

    for grp in mandatory_groups:
        grp_set = set(grp)
        for a, b in sorted(conflict_pairs):
            if a in grp_set and b in grp_set:
                na = guest_map[a]["name"]
                nb = guest_map[b]["name"]
                diagnostics.append({
                    "code": "CONTRADICTORY_CONSTRAINTS",
                    "severity": "error",
                    "title": f"Contradictory rules for {na} & {nb}",
                    "detail": f"{na} and {nb} are forced to sit together by a mandatory grouping rule, yet also have a hard conflict preventing them from sharing a table.",
                    "suggestion": "Remove either the conflict restriction or the mandatory 'Must Sit Together' rule for this family/pair.",
                })

        needs_wheelchair = any(requires_wheelchair(guest_map[gid], extra_wc_ids) for gid in grp)
        eligible_tables = accessible_tables if needs_wheelchair else tables
        max_cap = max((max(0, int(t.get("capacity", 0))) for t in eligible_tables), default=0)
        if len(grp) > max_cap:
            names = ", ".join(guest_map[gid]["name"] for gid in grp[:4])
            if len(grp) > 4:
                names += f" (+{len(grp) - 4} more)"
            kind = "wheelchair-accessible table" if needs_wheelchair else "single table"
            diagnostics.append({
                "code": "MANDATORY_GROUP_TOO_LARGE",
                "severity": "error",
                "title": f"Mandatory group exceeds largest {kind}",
                "detail": f"A group of {len(grp)} guest(s) ({names}) must sit together, but the largest eligible {kind} holds {max_cap}.",
                "suggestion": f"Increase a {'wheelchair-accessible ' if needs_wheelchair else ''}table's capacity to at least {len(grp)}, or disable 'Must Sit Together' for this family.",
            })

    if active_guests and tables and conflict_pairs:
        adj: dict[str, set[str]] = defaultdict(set)
        for a, b in conflict_pairs:
            adj[a].add(b)
            adj[b].add(a)

        wc_ids = [g["id"] for g in wheelchair_guests]
        wc_clique = _greedy_clique(wc_ids, adj)
        if len(wc_clique) > len(accessible_tables):
            names = ", ".join(guest_map[gid]["name"] for gid in wc_clique)
            diagnostics.append({
                "code": "ACCESSIBLE_CONFLICT_CLIQUE",
                "severity": "error",
                "title": "Too many conflicting wheelchair guests for accessible tables",
                "detail": f"{len(wc_clique)} mutually conflicting wheelchair guest(s) ({names}) cannot fit across only {len(accessible_tables)} accessible table(s).",
                "suggestion": f"Mark at least {len(wc_clique) - len(accessible_tables)} more table(s) as wheelchair accessible or resolve a conflict rule.",
            })

        overall_clique = _greedy_clique([g["id"] for g in active_guests], adj)
        if len(overall_clique) > len(tables):
            names = ", ".join(guest_map[gid]["name"] for gid in overall_clique)
            diagnostics.append({
                "code": "CONFLICT_CLIQUE_EXCEEDS_TABLES",
                "severity": "error",
                "title": "Conflicting guests exceed available table count",
                "detail": f"{len(overall_clique)} guests ({names}) all conflict with each other, requiring at least {len(overall_clique)} separate tables, but only {len(tables)} exist.",
                "suggestion": f"Add at least {len(overall_clique) - len(tables)} more table(s) or relax one of the conflicting restrictions.",
            })

    warm_guests = sum(1 for g in active_guests if g.get("isElderly") or g.get("preferWarmArea"))
    warm_seats = sum(max(0, int(t.get("capacity", 0))) for t in tables if t.get("isWarmArea"))
    if warm_guests > warm_seats:
        diagnostics.append({
            "code": "WARM_AREA_WARNING",
            "severity": "warning",
            "title": "Warm-area seats below preferred count",
            "detail": f"{warm_guests} guest(s) prefer warm seating, but only {warm_seats} warm-area seat(s) are available.",
            "suggestion": "Soft preference only — the solver will still find a valid plan, prioritizing elderly guests.",
        })

    if not diagnostics:
        diagnostics.append({
            "code": "COMBINATORIAL_INFEASIBILITY",
            "severity": "error",
            "title": "No valid assignment satisfies all combined hard constraints",
            "detail": "Individual counts appear sufficient, but combining table capacities, wheelchair restrictions, mandatory groupings, and conflict pairs leaves no valid packing.",
            "suggestion": "Try adding 1 extra table, loosening one 'Must Sit Together' family rule, or resolving a conflicting guest pair.",
        })

    return diagnostics


def _greedy_clique(nodes: list[str], adj: dict[str, set[str]]) -> list[str]:
    ordered = sorted(nodes, key=lambda n: len(adj.get(n, ())), reverse=True)
    best: list[str] = []
    node_set = set(nodes)
    for start in ordered:
        clique = [start]
        candidates = sorted(adj.get(start, set()) & node_set, key=lambda n: len(adj.get(n, ())), reverse=True)
        for cand in candidates:
            if all(cand in adj.get(member, set()) for member in clique):
                clique.append(cand)
        if len(clique) > len(best):
            best = clique
    return best
