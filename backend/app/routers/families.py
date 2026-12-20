from fastapi import APIRouter, Depends, Response, status

from ..repositories import DataRepository, get_repository
from ..schemas import FamilyCreate, FamilyMembershipUpdate, FamilyOut, FamilyUpdate, GuestOut

router = APIRouter(prefix="/api/events/{event_id}/families", tags=["Families"])


@router.get("", response_model=list[FamilyOut])
def list_families(event_id: str, repo: DataRepository = Depends(get_repository)):
    return repo.list_families(event_id)


@router.post("", response_model=FamilyOut, status_code=status.HTTP_201_CREATED)
def create_family(event_id: str, payload: FamilyCreate, repo: DataRepository = Depends(get_repository)):
    return repo.create_family(event_id, payload.model_dump())


@router.patch("/{family_id}", response_model=FamilyOut)
def update_family(
    event_id: str,
    family_id: str,
    patch: FamilyUpdate,
    repo: DataRepository = Depends(get_repository),
):
    return repo.update_family(event_id, family_id, patch.model_dump(exclude_unset=True))


@router.delete("/{family_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_family(event_id: str, family_id: str, repo: DataRepository = Depends(get_repository)):
    repo.delete_family(event_id, family_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/membership", response_model=GuestOut)
def update_family_membership(
    event_id: str,
    payload: FamilyMembershipUpdate,
    repo: DataRepository = Depends(get_repository),
):
    return repo.update_family_membership(event_id, payload.guestId, payload.familyId)
