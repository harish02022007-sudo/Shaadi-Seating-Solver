from typing import Literal, Optional
from pydantic import BaseModel, Field

SideType = Literal["bride", "groom", "mutual"]


class FamilyBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    side: SideType = "bride"
    preferredZone: str = Field(default="main_stage", max_length=60)
    mustSitTogether: bool = False
    preferWarmArea: bool = False
    color: str = Field(default="#7657E8", pattern=r"^#[0-9A-Fa-f]{6}$")
    notes: str = Field(default="", max_length=400)


class FamilyCreate(FamilyBase):
    pass


class FamilyUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    side: Optional[SideType] = None
    preferredZone: Optional[str] = Field(default=None, max_length=60)
    mustSitTogether: Optional[bool] = None
    preferWarmArea: Optional[bool] = None
    color: Optional[str] = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    notes: Optional[str] = Field(default=None, max_length=400)


class FamilyMembershipUpdate(BaseModel):
    guestId: str
    familyId: str = ""  # empty string unassigns from family


class FamilyOut(FamilyBase):
    id: str
    memberCount: int = 0
