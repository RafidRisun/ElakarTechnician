"""Application entry points shared by the .NET-facing API and worker."""

from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from ..domain.operations import AssessmentDisabled, Kind, Payload
from .ports import Documents, Operations
from .processor import JobProcessor


@dataclass(slots=True)
class LearningService:
    operations: Operations
    documents: Documents
    processor: JobProcessor
    source_directory: Path
    assessments_enabled: bool

    def health(self) -> Payload:
        active = self.operations.worker_online()
        return {"status": "ok", "service": "elakar-learning", "worker": active}

    def ready(self) -> bool:
        return self.health()["worker"] and self.source_directory.is_dir()

    def submit(self, kind: Kind, id: UUID, payload: Payload) -> Payload | None:
        interactive = kind in ("generate", "grade")
        if interactive and not self.assessments_enabled:
            raise AssessmentDisabled
        self.operations.register(id, kind, payload)
        if interactive and (job := self.operations.claim(id)):
            self.processor.process(job)
        return self.status(kind, id)

    def status(self, kind: Kind, id: UUID) -> Payload | None:
        return self.operations.status(id, kind)

    def review_pages(self, id: UUID, document: UUID, after: int) -> Payload:
        return self.documents.review_pages(id, document, max(0, after))

    def process_next(self) -> bool:
        job = self.operations.claim()
        if job is None:
            return False
        self.processor.process(job)
        return True
