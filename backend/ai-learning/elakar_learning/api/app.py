"""Private ASGI application factory. Only the container health probe is anonymous."""

import hmac

from fastapi import Depends, FastAPI, Header, HTTPException

from ..application.service import LearningService
from .routes import operation_routes


def create_app(service: LearningService, service_token: str) -> FastAPI:
    if len(service_token) < 24:
        raise ValueError("AI_SERVICE_TOKEN must contain at least 24 characters.")
    expected = f"Bearer {service_token}".encode()

    def authorize(authorization: str | None = Header(default=None)):
        if not hmac.compare_digest((authorization or "").encode(), expected):
            raise HTTPException(401, "unauthorized")

    app = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
    app.add_api_route("/health", service.health, methods=["GET"])
    app.include_router(operation_routes(service), prefix="/v1", dependencies=[Depends(authorize)])
    return app
