from fastapi import APIRouter, Depends, status

from ..repositories import DataRepository, get_repository
from ..schemas import EventCreate, EventDetail, EventSummary, EventUpdate, OptimizationWeights

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.get("", response_model=list[EventSummary])
def list_events(repo: DataRepository = Depends(get_repository)):
    return repo.list_events()


@router.post("", response_model=EventDetail, status_code=status.HTTP_201_CREATED)
def create_event(payload: EventCreate, repo: DataRepository = Depends(get_repository)):
    return repo.create_event(payload.model_dump())


@router.post("/reset-seed", response_model=list[EventDetail])
def reset_seed_data(repo: DataRepository = Depends(get_repository)):
    return repo.reset_seed_data()


@router.get("/{event_id}", response_model=EventDetail)
def get_event(event_id: str, repo: DataRepository = Depends(get_repository)):
    return repo.get_event(event_id)


@router.patch("/{event_id}", response_model=EventDetail)
def update_event(event_id: str, patch: EventUpdate, repo: DataRepository = Depends(get_repository)):
    return repo.update_event(event_id, patch.model_dump(exclude_unset=True))


@router.put("/{event_id}/weights", response_model=EventDetail)
def update_weights(event_id: str, weights: OptimizationWeights, repo: DataRepository = Depends(get_repository)):
    return repo.update_weights(event_id, weights.model_dump())
