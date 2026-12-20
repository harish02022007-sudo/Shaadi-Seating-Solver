from typing import Literal, Optional
from pydantic import BaseModel, Field


class TablePosition(BaseModel):
    x: float = Field(default=50, ge=0, le=100)
    y: float = Field(default=50, ge=0, le=100)


class TableBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    number: int = Field(..., ge=1, le=200)
    shape: Literal["round", "rectangular"] = "round"
    capacity: int = Field(..., ge=2, le=24)
    zone: str = Field(default="main_stage", max_length=60)
    isWarmArea: bool = False
    isWheelchairAccessible: bool = False
    position: TablePosition = Field(default_factory=TablePosition)
    notes: str = Field(default="", max_length=300)


class TableCreate(TableBase):
    pass


class TableUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    number: Optional[int] = Field(default=None, ge=1, le=200)
    shape: Optional[Literal["round", "rectangular"]] = None
    capacity: Optional[int] = Field(default=None, ge=2, le=24)
    zone: Optional[str] = Field(default=None, max_length=60)
    isWarmArea: Optional[bool] = None
    isWheelchairAccessible: Optional[bool] = None
    position: Optional[TablePosition] = None
    notes: Optional[str] = Field(default=None, max_length=300)


class TableOut(TableBase):
    id: str
    seatedCount: int = 0
