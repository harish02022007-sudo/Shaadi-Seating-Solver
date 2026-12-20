def compute_event_stats(event_data: dict) -> dict:
    guests = event_data.get("guests", [])
    tables = event_data.get("tables", [])
    families = event_data.get("families", [])
    restrictions = event_data.get("restrictions", [])

    table_ids = {t["id"] for t in tables}

    total_guests = len(guests)
    confirmed_guests = sum(1 for g in guests if g.get("rsvpStatus") == "confirmed")
    pending_guests = sum(1 for g in guests if g.get("rsvpStatus") == "pending")
    declined_guests = sum(1 for g in guests if g.get("rsvpStatus") == "declined")

    active_guests = [g for g in guests if g.get("rsvpStatus") != "declined"]
    assigned_guests = sum(1 for g in active_guests if g.get("assignedTableId") in table_ids)
    assigned_confirmed = sum(
        1
        for g in guests
        if g.get("rsvpStatus") == "confirmed" and g.get("assignedTableId") in table_ids
    )
    unassigned_confirmed = confirmed_guests - assigned_confirmed

    total_tables = len(tables)
    total_capacity = sum(int(t.get("capacity", 0)) for t in tables)
    available_seats = max(0, total_capacity - assigned_guests)

    wheelchair_guests = sum(1 for g in active_guests if g.get("wheelchairRequired"))
    elderly_guests = sum(1 for g in active_guests if g.get("isElderly"))
    warm_area_tables = sum(1 for t in tables if t.get("isWarmArea"))
    accessible_tables = sum(1 for t in tables if t.get("isWheelchairAccessible"))
    accessible_seats = sum(
        int(t.get("capacity", 0)) for t in tables if t.get("isWheelchairAccessible")
    )

    conflict_pairs: set[tuple[str, str]] = set()
    for g in guests:
        gid = g["id"]
        for other_id in g.get("conflictsWith", []):
            pair = (gid, other_id) if gid < other_id else (other_id, gid)
            conflict_pairs.add(pair)
    for r in restrictions:
        if r.get("type") == "cannot_sit_together" and len(r.get("guestIds", [])) >= 2:
            gids = sorted(r["guestIds"])
            conflict_pairs.add((gids[0], gids[1]))

    completion_pct = round((assigned_confirmed / confirmed_guests) * 100) if confirmed_guests > 0 else 0

    return {
        "totalGuests": total_guests,
        "confirmedGuests": confirmed_guests,
        "pendingGuests": pending_guests,
        "declinedGuests": declined_guests,
        "activeGuests": len(active_guests),
        "assignedGuests": assigned_guests,
        "assignedConfirmed": assigned_confirmed,
        "unassignedConfirmed": max(0, unassigned_confirmed),
        "totalTables": total_tables,
        "totalCapacity": total_capacity,
        "availableSeats": available_seats,
        "wheelchairGuests": wheelchair_guests,
        "elderlyGuests": elderly_guests,
        "warmAreaTables": warm_area_tables,
        "accessibleTables": accessible_tables,
        "accessibleSeats": accessible_seats,
        "conflictCount": len(conflict_pairs),
        "familyCount": len(families),
        "completionPct": completion_pct,
    }
