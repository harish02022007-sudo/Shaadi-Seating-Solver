from fastapi import APIRouter, Depends, status

from ..repositories import DataRepository, get_repository
from ..schemas import GuestOut, LateGuestRegisterRequest, RsvpChangeEntry, RsvpUpdateRequest

router = APIRouter(prefix="/api/events/{event_id}/rsvp", tags=["RSVP"])


@router.get("/history", response_model=list[RsvpChangeEntry])
def list_rsvp_history(event_id: str, repo: DataRepository = Depends(get_repository)):
    return repo.list_rsvp_history(event_id)


@router.patch("/guests/{guest_id}", response_model=GuestOut)
def update_rsvp(
    event_id: str,
    guest_id: str,
    payload: RsvpUpdateRequest,
    repo: DataRepository = Depends(get_repository),
):
    return repo.update_rsvp(
        event_id=event_id,
        guest_id=guest_id,
        rsvp_status=payload.rsvpStatus,
        reason=payload.reason,
        notes=payload.notes,
    )


@router.post("/late-register", response_model=GuestOut, status_code=status.HTTP_201_CREATED)
def register_late_guest(
    event_id: str,
    payload: LateGuestRegisterRequest,
    repo: DataRepository = Depends(get_repository),
):
    return repo.register_late_guest(event_id, payload.model_dump())
