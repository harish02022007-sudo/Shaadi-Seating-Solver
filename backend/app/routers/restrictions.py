from fastapi import APIRouter, Depends, Response, status

from ..repositories import DataRepository, get_repository
from ..schemas import RestrictionCreate, RestrictionOut, RestrictionUpdate

router = APIRouter(prefix="/api/events/{event_id}/restrictions", tags=["Restrictions"])


@router.get("", response_model=list[RestrictionOut])
def list_restrictions(event_id: str, repo: DataRepository = Depends(get_repository)):
    return repo.list_restrictions(event_id)


@router.post("", response_model=RestrictionOut, status_code=status.HTTP_201_CREATED)
def create_restriction(
    event_id: str,
    payload: RestrictionCreate,
    repo: DataRepository = Depends(get_repository),
):
    return repo.create_restriction(event_id, payload.model_dump())


@router.patch("/{restriction_id}", response_model=RestrictionOut)
def update_restriction(
    event_id: str,
    restriction_id: str,
    patch: RestrictionUpdate,
    repo: DataRepository = Depends(get_repository),
):
    return repo.update_restriction(event_id, restriction_id, patch.model_dump(exclude_unset=True))


@router.delete("/{restriction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_restriction(
    event_id: str,
    restriction_id: str,
    repo: DataRepository = Depends(get_repository),
):
    repo.delete_restriction(event_id, restriction_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
