from abc import ABC, abstractmethod
from typing import Optional


class RepositoryError(Exception):
    """Base error for repository operations."""


class NotFoundError(RepositoryError):
    """Raised when a requested entity does not exist."""


class DuplicateRecordError(RepositoryError):
    """Raised when a duplicate guest/record is detected."""


class DataRepository(ABC):
    # Events
    @abstractmethod
    def list_events(self) -> list[dict]: ...

    @abstractmethod
    def get_event(self, event_id: str) -> dict: ...

    @abstractmethod
    def create_event(self, payload: dict) -> dict: ...

    @abstractmethod
    def update_event(self, event_id: str, patch: dict) -> dict: ...

    @abstractmethod
    def update_weights(self, event_id: str, weights: dict) -> dict: ...

    # Guests
    @abstractmethod
    def list_guests(
        self,
        event_id: str,
        search: Optional[str] = None,
        family_id: Optional[str] = None,
        rsvp_status: Optional[str] = None,
    ) -> list[dict]: ...

    @abstractmethod
    def get_guest(self, event_id: str, guest_id: str) -> dict: ...

    @abstractmethod
    def create_guest(self, event_id: str, payload: dict) -> dict: ...

    @abstractmethod
    def update_guest(self, event_id: str, guest_id: str, patch: dict) -> dict: ...

    @abstractmethod
    def delete_guest(self, event_id: str, guest_id: str) -> None: ...

    @abstractmethod
    def bulk_import_guests(self, event_id: str, rows: list[dict]) -> dict: ...

    # Families
    @abstractmethod
    def list_families(self, event_id: str) -> list[dict]: ...

    @abstractmethod
    def create_family(self, event_id: str, payload: dict) -> dict: ...

    @abstractmethod
    def update_family(self, event_id: str, family_id: str, patch: dict) -> dict: ...

    @abstractmethod
    def delete_family(self, event_id: str, family_id: str) -> None: ...

    @abstractmethod
    def update_family_membership(self, event_id: str, guest_id: str, family_id: str) -> dict: ...

    # Tables
    @abstractmethod
    def list_tables(self, event_id: str) -> list[dict]: ...

    @abstractmethod
    def create_table(self, event_id: str, payload: dict) -> dict: ...

    @abstractmethod
    def update_table(self, event_id: str, table_id: str, patch: dict) -> dict: ...

    @abstractmethod
    def delete_table(self, event_id: str, table_id: str) -> None: ...

    # Restrictions
    @abstractmethod
    def list_restrictions(self, event_id: str) -> list[dict]: ...

    @abstractmethod
    def create_restriction(self, event_id: str, payload: dict) -> dict: ...

    @abstractmethod
    def update_restriction(self, event_id: str, restriction_id: str, patch: dict) -> dict: ...

    @abstractmethod
    def delete_restriction(self, event_id: str, restriction_id: str) -> None: ...

    # RSVP
    @abstractmethod
    def update_rsvp(self, event_id: str, guest_id: str, rsvp_status: str, reason: str = "", notes: Optional[str] = None) -> dict: ...

    @abstractmethod
    def register_late_guest(self, event_id: str, payload: dict) -> dict: ...

    @abstractmethod
    def list_rsvp_history(self, event_id: str) -> list[dict]: ...

    @abstractmethod
    def apply_seating_plan(self, event_id: str, assignments: dict[str, str], plan_summary: dict) -> str: ...

    @abstractmethod
    def reset_seed_data(self) -> list[dict]: ...
