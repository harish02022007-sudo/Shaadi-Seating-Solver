from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator

RsvpStatus = Literal["confirmed", "pending", "declined"]
SideType = Literal["bride", "groom", "mutual"]


class GuestBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=140)
    email: str = Field(default="", max_length=180)
    phone: str = Field(default="", max_length=40)
    familyId: str = Field(default="", max_length=80)
    side: SideType = "bride"
    rsvpStatus: RsvpStatus = "pending"
    ageGroup: str = Field(default="adult", max_length=30)
    isElderly: bool = False
    wheelchairRequired: bool = False
    preferWarmArea: bool = False
    preferredZone: str = Field(default="main_stage", max_length=60)
    dietary: str = Field(default="Vegetarian", max_length=40)
    assignedTableId: Optional[str] = None
    conflictsWith: list[str] = Field(default_factory=list)
    notes: str = Field(default="", max_length=500)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Guest name cannot be empty.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class GuestCreate(GuestBase):
    pass


class GuestUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=140)
    email: Optional[str] = Field(default=None, max_length=180)
    phone: Optional[str] = Field(default=None, max_length=40)
    familyId: Optional[str] = Field(default=None, max_length=80)
    side: Optional[SideType] = None
    rsvpStatus: Optional[RsvpStatus] = None
    ageGroup: Optional[str] = Field(default=None, max_length=30)
    isElderly: Optional[bool] = None
    wheelchairRequired: Optional[bool] = None
    preferWarmArea: Optional[bool] = None
    preferredZone: Optional[str] = Field(default=None, max_length=60)
    dietary: Optional[str] = Field(default=None, max_length=40)
    assignedTableId: Optional[str] = None
    conflictsWith: Optional[list[str]] = None
    notes: Optional[str] = Field(default=None, max_length=500)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: Optional[str]) -> Optional[str]:
        return v.strip().lower() if v is not None else v


class GuestOut(GuestBase):
    id: str


class BulkGuestImportItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=140)
    email: str = Field(default="", max_length=180)
    phone: str = Field(default="", max_length=40)
    familyName: str = Field(default="", max_length=120)
    side: SideType = "bride"
    rsvpStatus: RsvpStatus = "pending"
    ageGroup: str = Field(default="adult", max_length=30)
    isElderly: bool = False
    wheelchairRequired: bool = False
    preferWarmArea: bool = False
    preferredZone: str = Field(default="main_stage", max_length=60)
    dietary: str = Field(default="Vegetarian", max_length=40)
    notes: str = Field(default="", max_length=500)


class BulkGuestImportRequest(BaseModel):
    guests: list[BulkGuestImportItem] = Field(..., min_length=1, max_length=500)


class BulkGuestImportResponse(BaseModel):
    addedCount: int
    skippedDuplicates: int
    createdFamilies: int
    guests: list[GuestOut]
