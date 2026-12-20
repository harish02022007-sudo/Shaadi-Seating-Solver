from typing import Literal, Optional
from pydantic import BaseModel, Field

RestrictionType = Literal[
    "cannot_sit_together",
    "must_sit_together",
    "prefer_sit_together",
    "prefer_nearby_tables",
    "accessibility_requirement",
]


class RestrictionBase(BaseModel):
    type: RestrictionType
    guestIds: list[str] = Field(..., min_length=1, max_length=20)
    isHard: bool = True
    weight: int = Field(default=100, ge=0, le=100)
    targetZone: Optional[str] = Field(default=None, max_length=60)
    notes: str = Field(default="", max_length=400)


class RestrictionCreate(RestrictionBase):
    pass


class RestrictionUpdate(BaseModel):
    type: Optional[RestrictionType] = None
    guestIds: Optional[list[str]] = Field(default=None, min_length=1, max_length=20)
    isHard: Optional[bool] = None
    weight: Optional[int] = Field(default=None, ge=0, le=100)
    targetZone: Optional[str] = Field(default=None, max_length=60)
    notes: Optional[str] = Field(default=None, max_length=400)


class RestrictionOut(RestrictionBase):
    id: str
    createdAt: str
