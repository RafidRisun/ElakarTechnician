"""Operation types and errors shared across adapters and application workflows."""

from dataclasses import dataclass
from typing import Any, Literal, NamedTuple, TypedDict
from uuid import UUID

Kind = Literal["import", "index", "generate", "grade"]
Payload = dict[str, Any]
PROMPT_VERSION = "2026-12-19.1"
SUPPORTED_PROMPTS = frozenset({PROMPT_VERSION, "2026-12-13.1", "2026-12-12.1"})
DIMENSIONS = 768


class Job(TypedDict):
    id: UUID
    kind: Kind
    payload: Payload
    attempts: int
    lease: UUID


class IndexKey(NamedTuple):
    badge: str
    revision: str
    model: str


@dataclass(frozen=True, slots=True)
class Passage:
    lesson: str
    block: int
    language: str
    part: int
    sources: list[Payload]
    digest: str
    text: str


class Busy(Exception):
    """A local call budget or an upstream quota delayed this operation."""

    def __init__(self, delay: float = 60):
        self.delay = delay
        super().__init__("ai_busy")


class Conflict(Exception):
    """An operation ID was reused with a different kind or payload."""


class LeaseLost(Exception):
    """A worker may no longer update this operation."""


class IndexPending(Exception):
    """The lesson index is missing or its evidence no longer matches."""


class AssessmentDisabled(Exception):
    """Assessment processing is disabled in this deployment."""


class SourceError(Exception):
    """The requested document or one of its rendered pages could not be read."""
