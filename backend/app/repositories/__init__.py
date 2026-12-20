from functools import lru_cache
from .base import DataRepository, DuplicateRecordError, NotFoundError, RepositoryError
from .local_repo import LocalJsonRepository
from .dynamodb_repo import DynamoDBRepository
from ..config import get_settings


@lru_cache
def get_repository() -> DataRepository:
    settings = get_settings()
    if settings.data_backend.lower() == "dynamodb":
        return DynamoDBRepository(
            table_name=settings.dynamodb_table_name,
            region_name=settings.aws_region,
        )
    return LocalJsonRepository(store_path=settings.resolved_local_store)


__all__ = [
    "DataRepository",
    "DuplicateRecordError",
    "DynamoDBRepository",
    "LocalJsonRepository",
    "NotFoundError",
    "RepositoryError",
    "get_repository",
]
