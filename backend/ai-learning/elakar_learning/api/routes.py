"""Translate the existing .NET operation contract into application calls."""

from uuid import UUID

from fastapi import APIRouter, HTTPException

from ..application.service import LearningService
from ..domain.operations import AssessmentDisabled, Busy, Conflict, Kind, Payload


def operation_routes(service: LearningService) -> APIRouter:
    router = APIRouter()

    @router.get("/ready")
    def ready():
        return {"ready": service.ready()}

    @router.put("/operations/{kind}/{id}")
    def submit(kind: Kind, id: UUID, payload: Payload):
        try:
            return service.submit(kind, id, payload)
        except AssessmentDisabled as error:
            raise HTTPException(503, "assessment_disabled") from error
        except Conflict as error:
            raise HTTPException(409, "operation_conflict") from error
        except Busy as error:
            raise HTTPException(429, "ai_busy") from error

    @router.get("/operations/{kind}/{id}")
    def status(kind: Kind, id: UUID):
        result = service.status(kind, id)
        if result is None:
            raise HTTPException(404, "unknown_operation")
        return result

    @router.get("/operations/import/{id}/documents/{document}/pages")
    def pages(id: UUID, document: UUID, after: int = 0):
        return service.review_pages(id, document, after)

    return router
