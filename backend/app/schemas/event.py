from typing import Optional
from pydantic import BaseModel, Field


class OptimizationWeights(BaseModel):
    familyTogether: int = Field(default=100, ge=0, le=100)
    grandparentsWarm: int = Field(default=85, ge=0, le=100)
    friendsTogether: int = Field(default=60, ge=0, le=100)
    preferredZone: int = Field(default=45, ge=0, le=100)
    stabilityPenalty: int = Field(default=50, ge=0, le=100)


class ActivityItem(BaseModel):
    id: str
    type: str
    message: str
    timestamp: str


class EventStats(BaseModel):
    totalGuests: int = 0
    confirmedGuests: int = 0
    pendingGuests: int = 0
    declinedGuests: int = 0
    activeGuests: int = 0
    assignedGuests: int = 0
    assignedConfirmed: int = 0
    unassignedConfirmed: int = 0
    totalTables: int = 0
    totalCapacity: int = 0
    availableSeats: int = 0
    wheelchairGuests: int = 0
    elderlyGuests: int = 0
    warmAreaTables: int = 0
    accessibleTables: int = 0
    accessibleSeats: int = 0
    conflictCount: int = 0
    familyCount: int = 0
    completionPct: int = 0


class EventCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    couple: str = Field(default="", max_length=160)
    date: str = Field(default="2027-04-18", min_length=4, max_length=32)
    venue: str = Field(default="TBD Venue", max_length=200)
    hallCapacity: int = Field(default=200, ge=10, le=1000)
    theme: str = Field(default="Royal Lavender & Champagne Gold", max_length=120)
    ceremonyType: str = Field(default="Wedding Reception", max_length=120)


class EventUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    couple: Optional[str] = Field(default=None, max_length=160)
    date: Optional[str] = Field(default=None, max_length=32)
    venue: Optional[str] = Field(default=None, max_length=200)
    hallCapacity: Optional[int] = Field(default=None, ge=10, le=1000)
    theme: Optional[str] = Field(default=None, max_length=120)
    ceremonyType: Optional[str] = Field(default=None, max_length=120)
    optimizationStatus: Optional[str] = Field(default=None, max_length=40)


class EventSummary(BaseModel):
    id: str
    name: str
    couple: str
    date: str
    venue: str
    hallCapacity: int
    theme: str
    ceremonyType: str
    optimizationStatus: str
    defaultWeights: OptimizationWeights
    guestCount: int = 0
    tableCount: int = 0


class EventDetail(BaseModel):
    id: str
    name: str
    couple: str
    date: str
    venue: str
    hallCapacity: int
    theme: str
    ceremonyType: str
    optimizationStatus: str
    defaultWeights: OptimizationWeights
    families: list[dict] = Field(default_factory=list)
    tables: list[dict] = Field(default_factory=list)
    guests: list[dict] = Field(default_factory=list)
    restrictions: list[dict] = Field(default_factory=list)
    rsvpHistory: list[dict] = Field(default_factory=list)
    activities: list[ActivityItem] = Field(default_factory=list)
    stats: EventStats = Field(default_factory=EventStats)
