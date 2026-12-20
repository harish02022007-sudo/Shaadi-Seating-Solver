from fastapi import APIRouter, Depends, Response, status

from ..repositories import DataRepository, get_repository
from ..schemas import TableCreate, TableOut, TableUpdate

router = APIRouter(prefix="/api/events/{event_id}/tables", tags=["Tables"])


@router.get("", response_model=list[TableOut])
def list_tables(event_id: str, repo: DataRepository = Depends(get_repository)):
    return repo.list_tables(event_id)


@router.post("", response_model=TableOut, status_code=status.HTTP_201_CREATED)
def create_table(event_id: str, payload: TableCreate, repo: DataRepository = Depends(get_repository)):
    return repo.create_table(event_id, payload.model_dump())


@router.patch("/{table_id}", response_model=TableOut)
def update_table(
    event_id: str,
    table_id: str,
    patch: TableUpdate,
    repo: DataRepository = Depends(get_repository),
):
    return repo.update_table(event_id, table_id, patch.model_dump(exclude_unset=True))


@router.delete("/{table_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_table(event_id: str, table_id: str, repo: DataRepository = Depends(get_repository)):
    repo.delete_table(event_id, table_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
