from typing import Literal, Optional
from pydantic import BaseModel, Field

from .event import OptimizationWeights


class OptimizeRequest(BaseModel):
    includePending: bool = True
    preserveExisting: bool = False
    applyResult: bool = True
    timeLimitSeconds: float = Field(default=10.0, ge=1.0, le=60.0)
    weights: Optional[OptimizationWeights] = None


class AssignmentItem(BaseModel):
    guestId: str
    guestName: str
    tableId: str
    tableName: str
    tableNumber: int
    familyId: str = ""
    previousTableId: Optional[str] = None
    moved: bool = False


class ConstraintCheckItem(BaseModel):
    name: str
    passed: bool
    detail: str
    violations: list[str] = Field(default_factory=list)


class ValidationReport(BaseModel):
    valid: bool
    checks: list[ConstraintCheckItem] = Field(default_factory=list)
    totalViolations: int = 0


class PreferenceOutcome(BaseModel):
    category: str
    label: str
    satisfied: bool
    weight: int = 0
    detail: str = ""


class TableRemainingCapacity(BaseModel):
    tableId: str
    tableName: str
    tableNumber: int
    capacity: int
    assigned: int
    remaining: int
    isWarmArea: bool = False
    isWheelchairAccessible: bool = False


class InfeasibilityDiagnostic(BaseModel):
    code: str
    severity: Literal["error", "warning"] = "error"
    title: str
    detail: str
    suggestion: str


class OptimizeResponse(BaseModel):
    status: Literal["OPTIMAL", "FEASIBLE", "INFEASIBLE", "INVALID_INPUT"]
    applied: bool = False
    planId: Optional[str] = None
    totalScore: int = 0
    maxPossibleScore: int = 0
    satisfactionPct: int = 0
    executionTimeMs: float = 0.0
    assignments: list[AssignmentItem] = Field(default_factory=list)
    unassignedGuests: list[str] = Field(default_factory=list)
    satisfiedPreferences: list[PreferenceOutcome] = Field(default_factory=list)
    unsatisfiedPreferences: list[PreferenceOutcome] = Field(default_factory=list)
    hardConstraintValidation: ValidationReport
    tablesRemainingCapacity: list[TableRemainingCapacity] = Field(default_factory=list)
    diagnostics: list[InfeasibilityDiagnostic] = Field(default_factory=list)
    movedCount: int = 0
    preservedCount: int = 0
    message: str = ""


class ValidatePlanRequest(BaseModel):
    assignments: Optional[dict[str, Optional[str]]] = None  # guestId -> tableId (or None)
    includePending: bool = True
