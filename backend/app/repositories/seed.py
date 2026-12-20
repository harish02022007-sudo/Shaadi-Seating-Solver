from datetime import datetime, timedelta, timezone


def _iso_ago(minutes: int = 0, hours: int = 0) -> str:
    dt = datetime.now(timezone.utc) - timedelta(minutes=minutes, hours=hours)
    return dt.isoformat().replace("+00:00", "Z")


def build_seed_events() -> list[dict]:
    return [
        {
            "id": "evt-sharma-kapoor",
            "name": "Ananya & Rohan Royal Reception",
            "couple": "Ananya Sharma & Rohan Kapoor",
            "date": "2027-02-14",
            "venue": "The Grand Taj Ballroom, Udaipur",
            "hallCapacity": 240,
            "theme": "Royal Lavender & Champagne Gold",
            "ceremonyType": "Reception & Sangeet Gala",
            "optimizationStatus": "ready",
            "defaultWeights": {
                "familyTogether": 100,
                "grandparentsWarm": 85,
                "friendsTogether": 60,
                "preferredZone": 45,
                "stabilityPenalty": 50,
            },
            "families": [
                {"id": "fam-sharma", "name": "Sharma Family", "side": "bride", "preferredZone": "mandap_front", "mustSitTogether": True, "preferWarmArea": True, "color": "#7657E8", "notes": "Bride's immediate parents, grandparents, and uncles."},
                {"id": "fam-kapoor", "name": "Kapoor Family", "side": "groom", "preferredZone": "mandap_front", "mustSitTogether": True, "preferWarmArea": True, "color": "#D6B56D", "notes": "Groom's immediate family and senior relatives."},
                {"id": "fam-malhotra", "name": "Malhotra Relatives", "side": "bride", "preferredZone": "warm_indoor", "mustSitTogether": False, "preferWarmArea": True, "color": "#0EA5E9", "notes": "Extended maternal relatives visiting from Chandigarh."},
                {"id": "fam-bhatia", "name": "Bhatia Family", "side": "groom", "preferredZone": "quiet_lounge", "mustSitTogether": False, "preferWarmArea": True, "color": "#10B981", "notes": "Prefer lower music volume and step-free access."},
                {"id": "fam-college", "name": "IIT Delhi Squad", "side": "mutual", "preferredZone": "dance_floor", "mustSitTogether": False, "preferWarmArea": False, "color": "#EC4899", "notes": "Close college friends celebrating both Ananya & Rohan."},
                {"id": "fam-colleagues", "name": "Design & Tech Crew", "side": "mutual", "preferredZone": "main_stage", "mustSitTogether": False, "preferWarmArea": False, "color": "#6366F1", "notes": "Bengaluru office friends and mentors."},
            ],
            "tables": [
                {"id": "tbl-1", "name": "Table 1 · Lotus", "number": 1, "shape": "round", "capacity": 8, "zone": "mandap_front", "isWarmArea": True, "isWheelchairAccessible": True, "position": {"x": 24, "y": 24}, "notes": "VIP head table near mandap & ramp entrance."},
                {"id": "tbl-2", "name": "Table 2 · Marigold", "number": 2, "shape": "round", "capacity": 8, "zone": "mandap_front", "isWarmArea": True, "isWheelchairAccessible": True, "position": {"x": 50, "y": 24}, "notes": "Closest to groom family stage entrance."},
                {"id": "tbl-3", "name": "Table 3 · Saffron", "number": 3, "shape": "round", "capacity": 8, "zone": "warm_indoor", "isWarmArea": True, "isWheelchairAccessible": False, "position": {"x": 76, "y": 24}, "notes": "Near heated chandelier conservatory."},
                {"id": "tbl-4", "name": "Table 4 · Jasmine", "number": 4, "shape": "round", "capacity": 6, "zone": "quiet_lounge", "isWarmArea": True, "isWheelchairAccessible": True, "position": {"x": 20, "y": 54}, "notes": "Quiet alcove with wide wheelchair turning radius."},
                {"id": "tbl-5", "name": "Table 5 · Royal Arch", "number": 5, "shape": "rectangular", "capacity": 10, "zone": "main_stage", "isWarmArea": False, "isWheelchairAccessible": True, "position": {"x": 50, "y": 54}, "notes": "Panoramic view of main Sangeet stage."},
                {"id": "tbl-6", "name": "Table 6 · Emerald", "number": 6, "shape": "round", "capacity": 8, "zone": "dance_floor", "isWarmArea": False, "isWheelchairAccessible": False, "position": {"x": 80, "y": 54}, "notes": "Right beside the DJ console and dance floor."},
                {"id": "tbl-7", "name": "Table 7 · Pearl", "number": 7, "shape": "round", "capacity": 8, "zone": "garden_breeze", "isWarmArea": False, "isWheelchairAccessible": False, "position": {"x": 32, "y": 80}, "notes": "Open courtyard terrace overlooking Lake Pichola."},
                {"id": "tbl-8", "name": "Table 8 · Rose Quartz", "number": 8, "shape": "round", "capacity": 8, "zone": "main_stage", "isWarmArea": False, "isWheelchairAccessible": True, "position": {"x": 68, "y": 80}, "notes": "Step-free aisle with direct banquet access."},
            ],
            "guests": [
                {"id": "g-1", "name": "Rajesh Sharma", "email": "rajesh.sharma@example.com", "phone": "+91 98101 11201", "familyId": "fam-sharma", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Vegetarian", "assignedTableId": "tbl-1", "conflictsWith": [], "notes": "Father of the bride."},
                {"id": "g-2", "name": "Sunita Sharma", "email": "sunita.sharma@example.com", "phone": "+91 98101 11202", "familyId": "fam-sharma", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Vegetarian", "assignedTableId": "tbl-1", "conflictsWith": [], "notes": "Mother of the bride."},
                {"id": "g-3", "name": "Kamla Devi Sharma", "email": "kamla.sharma@example.com", "phone": "+91 98101 11203", "familyId": "fam-sharma", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "elderly", "isElderly": True, "wheelchairRequired": True, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Jain", "assignedTableId": "tbl-1", "conflictsWith": [], "notes": "Grandmother — needs warm seating and wheelchair ramp."},
                {"id": "g-4", "name": "Harishchandra Sharma", "email": "hc.sharma@example.com", "phone": "+91 98101 11204", "familyId": "fam-sharma", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "elderly", "isElderly": True, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Jain", "assignedTableId": "tbl-1", "conflictsWith": ["g-12"], "notes": "Grandfather — keep away from loud DJ speakers."},
                {"id": "g-5", "name": "Vikram Kapoor", "email": "vikram.kapoor@example.com", "phone": "+91 98201 22301", "familyId": "fam-kapoor", "side": "groom", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Non-Veg", "assignedTableId": "tbl-2", "conflictsWith": [], "notes": "Father of the groom."},
                {"id": "g-6", "name": "Meenakshi Kapoor", "email": "meenakshi.kapoor@example.com", "phone": "+91 98201 22302", "familyId": "fam-kapoor", "side": "groom", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Vegetarian", "assignedTableId": "tbl-2", "conflictsWith": [], "notes": "Mother of the groom."},
                {"id": "g-7", "name": "Brijmohan Kapoor", "email": "brij.kapoor@example.com", "phone": "+91 98201 22303", "familyId": "fam-kapoor", "side": "groom", "rsvpStatus": "confirmed", "ageGroup": "elderly", "isElderly": True, "wheelchairRequired": True, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Vegetarian", "assignedTableId": "tbl-2", "conflictsWith": [], "notes": "Dada ji — wheelchair space & warm indoor heater needed."},
                {"id": "g-8", "name": "Savitri Kapoor", "email": "savitri.kapoor@example.com", "phone": "+91 98201 22304", "familyId": "fam-kapoor", "side": "groom", "rsvpStatus": "confirmed", "ageGroup": "elderly", "isElderly": True, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Vegetarian", "assignedTableId": "tbl-2", "conflictsWith": [], "notes": "Dadi ji — sits beside Brijmohan Kapoor."},
                {"id": "g-9", "name": "Priya Malhotra", "email": "priya.malhotra@example.com", "phone": "+91 98150 33401", "familyId": "fam-malhotra", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "warm_indoor", "dietary": "Vegetarian", "assignedTableId": "tbl-3", "conflictsWith": [], "notes": "Maternal aunt."},
                {"id": "g-10", "name": "Sanjay Malhotra", "email": "sanjay.malhotra@example.com", "phone": "+91 98150 33402", "familyId": "fam-malhotra", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "warm_indoor", "dietary": "Non-Veg", "assignedTableId": "tbl-3", "conflictsWith": [], "notes": "Prefers warm indoor wing."},
                {"id": "g-11", "name": "Riya Malhotra", "email": "riya.malhotra@example.com", "phone": "+91 98150 33403", "familyId": "fam-malhotra", "side": "bride", "rsvpStatus": "pending", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "dance_floor", "dietary": "Vegan", "assignedTableId": None, "conflictsWith": [], "notes": "Confirming flight from Mumbai."},
                {"id": "g-12", "name": "Devendra Bhatia", "email": "dev.bhatia@example.com", "phone": "+91 98301 44501", "familyId": "fam-bhatia", "side": "groom", "rsvpStatus": "confirmed", "ageGroup": "elderly", "isElderly": True, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "quiet_lounge", "dietary": "Vegetarian", "assignedTableId": "tbl-4", "conflictsWith": ["g-4"], "notes": "Separate table from Harishchandra Sharma."},
                {"id": "g-13", "name": "Nirmala Bhatia", "email": "nirmala.bhatia@example.com", "phone": "+91 98301 44502", "familyId": "fam-bhatia", "side": "groom", "rsvpStatus": "confirmed", "ageGroup": "elderly", "isElderly": True, "wheelchairRequired": True, "preferWarmArea": True, "preferredZone": "quiet_lounge", "dietary": "Jain", "assignedTableId": "tbl-4", "conflictsWith": [], "notes": "Needs wheelchair-accessible quiet table."},
                {"id": "g-14", "name": "Kabir Mehta", "email": "kabir.mehta@example.com", "phone": "+91 99100 55601", "familyId": "fam-college", "side": "mutual", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "dance_floor", "dietary": "Non-Veg", "assignedTableId": "tbl-6", "conflictsWith": [], "notes": "Best man — leading the Sangeet dance."},
                {"id": "g-15", "name": "Ishita Rao", "email": "ishita.rao@example.com", "phone": "+91 99100 55602", "familyId": "fam-college", "side": "mutual", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "dance_floor", "dietary": "Vegan", "assignedTableId": "tbl-6", "conflictsWith": [], "notes": "Bridesmaid — sits with IIT Delhi Squad."},
                {"id": "g-16", "name": "Arjun Nair", "email": "arjun.nair@example.com", "phone": "+91 99100 55603", "familyId": "fam-college", "side": "mutual", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "dance_floor", "dietary": "Non-Veg", "assignedTableId": "tbl-6", "conflictsWith": ["g-18"], "notes": "Requested to be seated apart from Siddharth."},
                {"id": "g-17", "name": "Neha Verma", "email": "neha.verma@example.com", "phone": "+91 99100 55604", "familyId": "fam-college", "side": "mutual", "rsvpStatus": "pending", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "dance_floor", "dietary": "Vegetarian", "assignedTableId": None, "conflictsWith": [], "notes": "Awaiting plus-one confirmation."},
                {"id": "g-18", "name": "Siddharth Joshi", "email": "sid.joshi@example.com", "phone": "+91 98450 66701", "familyId": "fam-colleagues", "side": "mutual", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "main_stage", "dietary": "Vegetarian", "assignedTableId": "tbl-5", "conflictsWith": ["g-16"], "notes": "Product lead from Bengaluru."},
                {"id": "g-19", "name": "Tanya Deshmukh", "email": "tanya.d@example.com", "phone": "+91 98450 66702", "familyId": "fam-colleagues", "side": "mutual", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "main_stage", "dietary": "Vegetarian", "assignedTableId": "tbl-5", "conflictsWith": [], "notes": "Prefers main stage view."},
                {"id": "g-20", "name": "Raghav Iyer", "email": "raghav.iyer@example.com", "phone": "+91 98450 66703", "familyId": "fam-colleagues", "side": "mutual", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": True, "preferWarmArea": False, "preferredZone": "main_stage", "dietary": "Vegetarian", "assignedTableId": "tbl-5", "conflictsWith": [], "notes": "Wheelchair access required at stage table."},
                {"id": "g-21", "name": "Aarti Kulkarni", "email": "aarti.k@example.com", "phone": "+91 98450 66704", "familyId": "fam-colleagues", "side": "mutual", "rsvpStatus": "pending", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "garden_breeze", "dietary": "Vegan", "assignedTableId": None, "conflictsWith": [], "notes": "RSVP reminder sent."},
                {"id": "g-22", "name": "Karan Gill", "email": "karan.gill@example.com", "phone": "+91 98765 77801", "familyId": "fam-college", "side": "mutual", "rsvpStatus": "declined", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "dance_floor", "dietary": "Non-Veg", "assignedTableId": None, "conflictsWith": [], "notes": "Traveling internationally on wedding date."},
                {"id": "g-23", "name": "Shreya Bansal", "email": "shreya.bansal@example.com", "phone": "+91 98111 88901", "familyId": "fam-sharma", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "mandap_front", "dietary": "Vegetarian", "assignedTableId": None, "conflictsWith": [], "notes": "Late RSVP confirmation — needs assignment."},
                {"id": "g-24", "name": "Aditi Sen", "email": "aditi.sen@example.com", "phone": "+91 98111 88902", "familyId": "fam-colleagues", "side": "mutual", "rsvpStatus": "pending", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "main_stage", "dietary": "Vegetarian", "assignedTableId": None, "conflictsWith": [], "notes": "Pending travel itinerary."},
            ],
            "restrictions": [
                {"id": "res-1", "type": "cannot_sit_together", "guestIds": ["g-4", "g-12"], "isHard": True, "weight": 100, "targetZone": None, "notes": "Keep Harishchandra Sharma and Devendra Bhatia on separate tables.", "createdAt": _iso_ago(hours=3)},
                {"id": "res-2", "type": "cannot_sit_together", "guestIds": ["g-16", "g-18"], "isHard": True, "weight": 100, "targetZone": None, "notes": "Requested separate seating.", "createdAt": _iso_ago(hours=4)},
                {"id": "res-3", "type": "must_sit_together", "guestIds": ["g-7", "g-8"], "isHard": True, "weight": 100, "targetZone": "mandap_front", "notes": "Dada ji & Dadi ji must share a table.", "createdAt": _iso_ago(hours=6)},
                {"id": "res-4", "type": "prefer_nearby_tables", "guestIds": ["g-1", "g-5"], "isHard": False, "weight": 75, "targetZone": "mandap_front", "notes": "Parents of bride & groom prefer adjacent head tables.", "createdAt": _iso_ago(hours=7)},
            ],
            "rsvpHistory": [
                {"id": "rsvp-1", "guestId": "g-23", "guestName": "Shreya Bansal", "previousStatus": "pending", "newStatus": "confirmed", "changeType": "status_change", "reason": "Confirmed flight arrival", "timestamp": _iso_ago(minutes=18)},
                {"id": "rsvp-2", "guestId": "g-22", "guestName": "Karan Gill", "previousStatus": "pending", "newStatus": "declined", "changeType": "status_change", "reason": "International travel conflict", "timestamp": _iso_ago(hours=14)},
            ],
            "activities": [
                {"id": "act-1", "type": "rsvp", "message": "Shreya Bansal confirmed RSVP (late arrival)", "timestamp": _iso_ago(minutes=18)},
                {"id": "act-2", "type": "table", "message": "Table 4 · Jasmine marked wheelchair accessible & quiet", "timestamp": _iso_ago(minutes=52)},
                {"id": "act-3", "type": "conflict", "message": "Conflict rule logged between Harishchandra Sharma & Devendra Bhatia", "timestamp": _iso_ago(hours=3)},
                {"id": "act-4", "type": "family", "message": "Sharma Family set to mandatory seating proximity", "timestamp": _iso_ago(hours=6)},
                {"id": "act-5", "type": "rsvp", "message": "Karan Gill declined invitation (travel conflict)", "timestamp": _iso_ago(hours=14)},
            ],
        },
        {
            "id": "evt-meera-aditya",
            "name": "Meera & Aditya Garden Sangeet",
            "couple": "Meera Patel & Aditya Rao",
            "date": "2027-03-08",
            "venue": "Leela Palace Lawn, Bengaluru",
            "hallCapacity": 180,
            "theme": "Ivory & Starlight Gold",
            "ceremonyType": "Sangeet & Cocktail Evening",
            "optimizationStatus": "draft",
            "defaultWeights": {
                "familyTogether": 95,
                "grandparentsWarm": 80,
                "friendsTogether": 70,
                "preferredZone": 50,
                "stabilityPenalty": 40,
            },
            "families": [
                {"id": "fam-patel", "name": "Patel Family", "side": "bride", "preferredZone": "main_stage", "mustSitTogether": True, "preferWarmArea": True, "color": "#7657E8", "notes": "Immediate family from Ahmedabad."},
                {"id": "fam-rao", "name": "Rao Family", "side": "groom", "preferredZone": "quiet_lounge", "mustSitTogether": True, "preferWarmArea": True, "color": "#D6B56D", "notes": "Elders prefer heated canopy seating."},
            ],
            "tables": [
                {"id": "tbl-m1", "name": "Table 1 · Orchid", "number": 1, "shape": "round", "capacity": 10, "zone": "main_stage", "isWarmArea": True, "isWheelchairAccessible": True, "position": {"x": 35, "y": 40}, "notes": "Center stage spotlight table."},
                {"id": "tbl-m2", "name": "Table 2 · Camellia", "number": 2, "shape": "round", "capacity": 10, "zone": "quiet_lounge", "isWarmArea": True, "isWheelchairAccessible": True, "position": {"x": 65, "y": 40}, "notes": "Near patio heaters and garden ramp."},
            ],
            "guests": [
                {"id": "gm-1", "name": "Nitin Patel", "email": "nitin.patel@example.com", "phone": "+91 98250 10001", "familyId": "fam-patel", "side": "bride", "rsvpStatus": "confirmed", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": True, "preferredZone": "main_stage", "dietary": "Jain", "assignedTableId": "tbl-m1", "conflictsWith": [], "notes": "Host family."},
                {"id": "gm-2", "name": "Lakshmi Rao", "email": "lakshmi.rao@example.com", "phone": "+91 98450 20001", "familyId": "fam-rao", "side": "groom", "rsvpStatus": "confirmed", "ageGroup": "elderly", "isElderly": True, "wheelchairRequired": True, "preferWarmArea": True, "preferredZone": "quiet_lounge", "dietary": "Vegetarian", "assignedTableId": "tbl-m2", "conflictsWith": [], "notes": "Requires warm canopy & wheelchair access."},
                {"id": "gm-3", "name": "Rohan Patel", "email": "rohan.patel@example.com", "phone": "+91 98250 10002", "familyId": "fam-patel", "side": "bride", "rsvpStatus": "pending", "ageGroup": "adult", "isElderly": False, "wheelchairRequired": False, "preferWarmArea": False, "preferredZone": "main_stage", "dietary": "Vegetarian", "assignedTableId": None, "conflictsWith": [], "notes": "Travel confirmation pending."},
            ],
            "restrictions": [],
            "rsvpHistory": [],
            "activities": [
                {"id": "act-m1", "type": "family", "message": "Created Patel & Rao family groups for Garden Sangeet", "timestamp": _iso_ago(hours=8)},
            ],
        },
    ]
