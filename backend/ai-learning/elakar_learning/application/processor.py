"""Dispatch leased work and apply the same retry policy for HTTP and worker jobs."""

import logging
from dataclasses import dataclass

from ..domain.operations import PROMPT_VERSION, SUPPORTED_PROMPTS, Busy, IndexPending, Job, LeaseLost, Payload
from . import assessments
from .imports import BookImporter
from .ports import Model, Operations, Quota
from .retrieval import LessonRetrieval

LOG = logging.getLogger("elakar.ai")


@dataclass(slots=True)
class JobProcessor:
    operations: Operations
    quota: Quota
    model: Model
    importer: BookImporter
    retrieval: LessonRetrieval

    def execute(self, job: Job) -> tuple[str, Payload]:
        kind = job["kind"]
        payload = job["payload"]
        if kind == "import":
            return self.importer.ingest(job)
        if kind == "index":
            return "ready", self.retrieval.index(job)
        if kind == "generate":
            evidence = self.retrieval.retrieve(payload)
            self.quota.reserve_call(job)
            questions = assessments.generate(self.model, payload, evidence)
            version = {"model": self.model.chat_name, "promptVersion": PROMPT_VERSION}
            return "ready", {"questions": questions, "version": version}
        if kind == "grade":
            frozen = payload.get("version")
            if (
                not frozen
                or frozen["model"] != self.model.chat_name
                or frozen["promptVersion"] not in SUPPORTED_PROMPTS
            ):
                raise ValueError("assessment_version_unavailable")
            self.quota.reserve_call(job)
            return "ready", {"grades": assessments.grade(self.model, payload), "version": frozen}
        raise ValueError("unknown_operation")

    def process(self, job: Job) -> None:
        kind = job["kind"]
        try:
            state, result = self.execute(job)
            self.operations.finish(job, state, result)
            if kind == "grade" and state == "ready":
                self.quota.release_reservation(job["id"])
        except Busy as error:
            self.operations.defer(job, delay=error.delay, quota=True)
            raise
        except IndexPending:
            # Keep the original operation ID and replies until the index is ready.
            self.operations.defer(job, delay=5)
        except LeaseLost:
            return
        except Exception as error:
            LOG.warning("AI operation %s failed (%s)", kind, type(error).__name__)
            if kind in ("import", "index") and job["attempts"] < 3 and not isinstance(error, ValueError):
                self.operations.defer(job, delay=10 * 2 ** (job["attempts"] - 1), counted=True)
            else:
                self.operations.finish(job, "failed", {"code": "operation_failed"})
