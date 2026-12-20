from fastapi import APIRouter, Depends

from ..optimizer import analyze_infeasibility, solve_seating_plan, validate_seating_plan
from ..repositories import DataRepository, get_repository
from ..schemas import (
    InfeasibilityDiagnostic,
    OptimizeRequest,
    OptimizeResponse,
    ValidatePlanRequest,
    ValidationReport,
)

router = APIRouter(prefix="/api/events/{event_id}", tags=["Optimization"])


def _run_and_optionally_apply(
    event_id: str,
    payload: OptimizeRequest,
    repo: DataRepository,
    force_preserve: bool = False,
) -> dict:
    event_data = repo.get_event(event_id)
    result = solve_seating_plan(
        event_data=event_data,
        weights=payload.weights.model_dump() if payload.weights else None,
        include_pending=payload.includePending,
        preserve_existing=True if force_preserve else payload.preserveExisting,
        time_limit_seconds=payload.timeLimitSeconds,
    )

    if (
        payload.applyResult
        and result["status"] in ("OPTIMAL", "FEASIBLE")
        and result["hardConstraintValidation"]["valid"]
    ):
        assignment_map = {a["guestId"]: a["tableId"] for a in result["assignments"]}
        plan_id = repo.apply_seating_plan(
            event_id,
            assignment_map,
            {
                "status": result["status"],
                "totalScore": result["totalScore"],
                "maxPossibleScore": result["maxPossibleScore"],
                "satisfactionPct": result["satisfactionPct"],
                "executionTimeMs": result["executionTimeMs"],
                "movedCount": result["movedCount"],
                "preservedCount": result["preservedCount"],
                "guestCount": len(assignment_map),
            },
        )
        result["applied"] = True
        result["planId"] = plan_id

    return result


@router.post("/optimize", response_model=OptimizeResponse)
def optimize_seating(
    event_id: str,
    payload: OptimizeRequest,
    repo: DataRepository = Depends(get_repository),
):
    return _run_and_optionally_apply(event_id, payload, repo, force_preserve=False)


@router.post("/reoptimize", response_model=OptimizeResponse)
def reoptimize_seating(
    event_id: str,
    payload: OptimizeRequest,
    repo: DataRepository = Depends(get_repository),
):
    return _run_and_optionally_apply(event_id, payload, repo, force_preserve=True)


@router.post("/validate", response_model=ValidationReport)
def validate_plan(
    event_id: str,
    payload: ValidatePlanRequest,
    repo: DataRepository = Depends(get_repository),
):
    event_data = repo.get_event(event_id)
    return validate_seating_plan(
        event_data=event_data,
        assignments=payload.assignments,
        include_pending=payload.includePending,
    )


@router.get("/diagnostics", response_model=list[InfeasibilityDiagnostic])
def get_diagnostics(
    event_id: str,
    includePending: bool = True,
    repo: DataRepository = Depends(get_repository),
):
    event_data = repo.get_event(event_id)
    return analyze_infeasibility(event_data, include_pending=includePending)
