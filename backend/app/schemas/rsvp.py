from typing import Literal, Optional
from pydantic import BaseModel, Field

RsvpStatus = Literal["confirmed", "pending", "declined"]


class RsvpUpdateRequest(BaseModel):
    rsvpStatus: RsvpStatus
    reason: str = Field(default="", max_length=240)
    notes: Optional[str] = Field(default=None, max_length=500)


class LateGuestRegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=140)
    email: str = Field(default="", max_length=180)
    phone: str = Field(default="", max_length=40)
    familyId: str = Field(default="", max_length=80)
    side: Literal["bride", "groom", "mutual"] = "bride"
    rsvpStatus: RsvpStatus = "confirmed"
    isElderly: bool = False
    wheelchairRequired: bool = False
    preferWarmArea: bool = False
    dietary: str = Field(default="Vegetarian", max_length=40)
    notes: str = Field(default="Added via late RSVP registration", max_length=400)


class RsvpChangeEntry(BaseModel):
    id: str
    guestId: str
    guestName: str
    previousStatus: str
    newStatus: str
    changeType: Literal["status_change", "late_registration"]
    reason: str = ""
    timestamp: str
