# DynamoDB Single-Table Design

Table Name: `${DYNAMODB_TABLE_NAME}` (default: `shaadi-seating-solver`)
Billing Mode: `PAY_PER_REQUEST` (On-Demand — ideal for hackathon & bursty wedding RSVP traffic)

## Primary Key & Global Secondary Index

| Key | Attribute | Type | Purpose |
|-----|-----------|------|---------|
| Partition Key | `PK` | String | Event-scoped partition (`EVENT#<eventId>`) or catalog (`EVENTS`) |
| Sort Key | `SK` | String | Entity type + ID (`METADATA`, `GUEST#<id>`, `FAMILY#<id>`, ...) |
| GSI1 PK | `GSI1PK` | String | Cross-entity lookups (e.g., `EVENT#<eventId>#RSVP`, `EVENT#<eventId>#EMAIL#<email>`) |
| GSI1 SK | `GSI1SK` | String | Sort attribute (e.g., `STATUS#confirmed#<guestId>`, `TIMESTAMP#<iso>`) |

## Entity Key Patterns

| Entity | `PK` | `SK` | `GSI1PK` | `GSI1SK` |
|--------|------|------|----------|----------|
| Event | `EVENTS` | `EVENT#<eventId>` | `EVENTS` | `DATE#<isoDate>#<eventId>` |
| Event Metadata | `EVENT#<eventId>` | `METADATA` | — | — |
| Guest | `EVENT#<eventId>` | `GUEST#<guestId>` | `EVENT#<eventId>#RSVP` | `<status>#<guestId>` |
| Guest Email Uniqueness Guard | `EVENT#<eventId>` | `UNIQUE#EMAIL#<lowerEmail>` | — | — |
| Family Group | `EVENT#<eventId>` | `FAMILY#<familyId>` | `EVENT#<eventId>#SIDE` | `<side>#<familyId>` |
| Table | `EVENT#<eventId>` | `TABLE#<tableId>` | `EVENT#<eventId>#ZONE` | `<zone>#<tableNum>` |
| Restriction | `EVENT#<eventId>` | `RESTRICTION#<restrictionId>` | `EVENT#<eventId>#TYPE` | `<type>#<restrictionId>` |
| Seating Plan | `EVENT#<eventId>` | `PLAN#<planId>` | `EVENT#<eventId>#PLANS` | `TS#<createdAt>#<planId>` |
| Seating Assignment | `EVENT#<eventId>` | `ASSIGN#<planId>#GUEST#<guestId>` | `EVENT#<eventId>#TABLE#<tableId>` | `GUEST#<guestId>` |
| RSVP Change Event | `EVENT#<eventId>` | `RSVP#<isoTimestamp>#<changeId>` | `EVENT#<eventId>#RSVP_LOG` | `TS#<isoTimestamp>` |
| Activity Entry | `EVENT#<eventId>` | `ACTIVITY#<isoTimestamp>#<id>` | — | — |

## Core Access Patterns

1. **List all events:** `Query PK = "EVENTS"` (sorted via `GSI1` by date).
2. **Load full event bundle (for optimizer / dashboard):** `Query PK = "EVENT#<eventId>"` — fetches metadata, guests, families, tables, restrictions, and latest plan in a single low-latency DynamoDB query!
3. **List guests by RSVP status:** `Query GSI1 WHERE GSI1PK = "EVENT#<eventId>#RSVP" AND begins_with(GSI1SK, "confirmed#")`.
4. **Prevent duplicate guest email:** Atomic `TransactWriteItems` inserting both `GUEST#<id>` and `UNIQUE#EMAIL#<lowerEmail>` with `ConditionExpression: attribute_not_exists(PK)`.
5. **List tables in a seating zone:** `Query GSI1 WHERE GSI1PK = "EVENT#<eventId>#ZONE" AND begins_with(GSI1SK, "warm_indoor#")`.
6. **Fetch recent RSVP history:** `Query PK = "EVENT#<eventId>" AND begins_with(SK, "RSVP#")` with `ScanIndexForward = false`.
7. **Fetch seating assignments for a table:** `Query GSI1 WHERE GSI1PK = "EVENT#<eventId>#TABLE#<tableId>"`.
