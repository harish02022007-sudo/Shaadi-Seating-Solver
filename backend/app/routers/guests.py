from typing import Optional
from fastapi import APIRouter, Depends, Query, Response, status

from ..repositories import DataRepository, get_repository
from ..schemas import (
    BulkGuestImportRequest,
    BulkGuestImportResponse,
    GuestCreate,
    GuestOut,
    GuestUpdate,
)

router = APIRouter(prefix="/api/events/{event_id}/guests", tags=["Guests"])


@router.get("", response_model=list[GuestOut])
def list_guests(
    event_id: str,
    search: Optional[str] = Query(default=None),
    familyId: Optional[str] = Query(default=None),
    rsvpStatus: Optional[str] = Query(default=None),
    repo: DataRepository = Depends(get_repository),
):
    return repo.list_guests(event_id, search=search, family_id=familyId, rsvp_status=rsvpStatus)


@router.get("/{guest_id}", response_model=GuestOut)
def get_guest(event_id: str, guest_id: str, repo: DataRepository = Depends(get_repository)):
    return repo.get_guest(event_id, guest_id)


@router.post("", response_model=GuestOut, status_code=status.HTTP_201_CREATED)
def create_guest(event_id: str, payload: GuestCreate, repo: DataRepository = Depends(get_repository)):
    return repo.create_guest(event_id, payload.model_dump())


@router.patch("/{guest_id}", response_model=GuestOut)
def update_guest(
    event_id: str,
    guest_id: str,
    patch: GuestUpdate,
    repo: DataRepository = Depends(get_repository),
):
    return repo.update_guest(event_id, guest_id, patch.model_dump(exclude_unset=True))


@router.delete("/{guest_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_guest(event_id: str, guest_id: str, repo: DataRepository = Depends(get_repository)):
    repo.delete_guest(event_id, guest_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/bulk-import", response_model=BulkGuestImportResponse)
def bulk_import_guests(
    event_id: str,
    payload: BulkGuestImportRequest,
    repo: DataRepository = Depends(get_repository),
):
    return repo.bulk_import_guests(event_id, [g.model_dump() for g in payload.guests])
