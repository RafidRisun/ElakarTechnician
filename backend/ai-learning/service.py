"""Private contract and single PDF/index worker."""
import argparse
from contextlib import contextmanager
import hmac
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import logging
import os
import time
from typing import Literal
from uuid import UUID

from fastapi import FastAPI, Header, HTTPException

import assessment
import book_import
import retrieval
import store


app = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
LOG = logging.getLogger("elakar.ai")
Kind = Literal["import", "index", "generate", "grade"]


def authorize(authorization):
    expected = os.environ["AI_SERVICE_TOKEN"]
    if len(expected) < 24 or not hmac.compare_digest((authorization or "").encode(), f"Bearer {expected}".encode()):
        raise HTTPException(401, "unauthorized")


@app.get("/health")
def health():
    with store.connection() as db:
        db.execute("SELECT 1 FROM ai.operations LIMIT 1")
        if retrieval.enabled():
            # Also verify the restricted role can read the installed vector type.
            db.execute("SELECT embedding <=> embedding FROM ai.lesson_vectors LIMIT 1")
        worker_up = db.execute("""
            SELECT EXISTS(SELECT 1 FROM pg_locks WHERE locktype='advisory'
              AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
              AND classid=0 AND objid=122120265 AND objsubid=1 AND granted) AS active
        """).fetchone()["active"]
    return {"status": "ok", "service": "elakar-learning", "worker": worker_up}


@app.get("/v1/ready")
def ready(authorization: str | None = Header(default=None)):
    authorize(authorization)
    return {"ready": health()["worker"] and os.path.isdir(os.environ["AI_SOURCE_DIRECTORY"])}


@app.put("/v1/operations/{kind}/{id}")
def put(kind: Kind, id: UUID, payload: dict, authorization: str | None = Header(default=None)):
    authorize(authorization)
    if kind in ("generate", "grade") and os.environ.get("AI_ALLOW_ASSESSMENTS") != "1":
        raise HTTPException(503, "assessment_disabled")
    try:
        store.register(id, kind, payload)
    except store.Conflict as error:
        raise HTTPException(409, "operation_conflict") from error
    if kind in ("generate", "grade") and (job := store.claim(id)):
        try:
            process(job)
        except store.Busy as error:
            raise HTTPException(429, "ai_busy") from error
    return store.status(id, kind)


@app.get("/v1/operations/{kind}/{id}")
def get(kind: Kind, id: UUID, authorization: str | None = Header(default=None)):
    authorize(authorization)
    result = store.status(id, kind)
    if result is None:
        raise HTTPException(404, "unknown_operation")
    return result


@app.get("/v1/operations/import/{id}/documents/{document}/pages")
def pages(id: UUID, document: UUID, after: int = 0, authorization: str | None = Header(default=None)):
    authorize(authorization)
    return store.review_pages(id, document, max(0, after))


def upstream_quota(error):
    while error is not None:
        response = getattr(error, "response", None)
        if getattr(error, "code", None) == 429 or getattr(error, "status_code", None) == 429 or (
            response is not None and response.status_code == 429
        ):
            value = response.headers.get("retry-after", "60") if response is not None else "60"
            try:
                seconds = int(value) if value.isdigit() else (
                    parsedate_to_datetime(value) - datetime.now(timezone.utc)
                ).total_seconds()
                return max(1, min(86400, seconds))
            except (TypeError, ValueError, OverflowError):
                return 60
        error = error.__cause__
    return None


def process(job):
    kind = job["kind"]
    try:
        model = assessment.Gemini()
        if kind == "import":
            with store.batch_connection():
                state, result = book_import.ingest(job, model)
        elif kind == "index":
            state, result = "ready", retrieval.index(job, model)
        else:
            evidence = retrieval.retrieve(job["payload"], model) if kind == "generate" else None
            store.reserve_call(job)
            version = {"model": model.chat_name, "promptVersion": assessment.PROMPT_VERSION}
            if kind == "generate":
                questions = assessment.generate(model, job["payload"], evidence)
                result = {"questions": questions, "version": version}
            else:
                frozen = job["payload"].get("version")
                if (not frozen or frozen["model"] != version["model"]
                        or frozen["promptVersion"] not in assessment.SUPPORTED_PROMPTS):
                    raise ValueError("assessment_version_unavailable")
                result = {"grades": assessment.grade(model, job["payload"]), "version": frozen}
            state = "ready"
        store.finish(job, state, result)
        if kind == "grade" and state == "ready":
            store.release_reservation(job["id"])
    except store.Busy as error:
        store.defer(job, delay=error.delay, quota=True)
        raise
    except retrieval.IndexPending:
        # Leave replies and the original operation ID resumable. No generation was billed.
        store.defer(job, delay=5)
    except store.LeaseLost:
        return
    except Exception as error:
        if (delay := upstream_quota(error)) is not None:
            store.defer(job, delay=delay, quota=True)
            raise store.Busy(delay) from error
        LOG.warning("AI operation %s failed (%s)", kind, type(error).__name__)
        # Invalid/failed inference is a technical outcome. Completed replies retain their .NET session.
        if kind in ("import", "index") and job["attempts"] < 3 and not isinstance(error, ValueError):
            store.defer(job, delay=10 * 2 ** (job["attempts"] - 1), counted=True)
        else:
            store.finish(job, "failed", {"code": "operation_failed"})


@contextmanager
def worker_session():
    # Only one PDF worker per database. A dropped session releases the lock
    # automatically, including when the worker container stops.
    with store.connect() as session:
        session.autocommit = True
        if not session.execute("SELECT pg_try_advisory_lock(122120265) AS active").fetchone()["active"]:
            raise SystemExit("Another learning worker already serves this database.")
        yield session


def worker():
    while True:
        try:
            with worker_session() as session:
                while True:
                    session.execute("SELECT 1")
                    try:
                        if job := store.claim():
                            process(job)
                            continue
                    except store.Busy:
                        pass
                    time.sleep(3)
        except Exception as error:
            LOG.warning("AI worker will retry (%s)", type(error).__name__)
        time.sleep(3)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("serve", "worker", "check"))
    parser.add_argument("--port", type=int, default=8910)
    args = parser.parse_args()
    import runtime_config
    keyed = runtime_config.validate()
    health()
    if args.mode == "check":
        print("configured" if keyed else "missing-key")
    elif not keyed:
        raise SystemExit("Set GEMINI_API_KEY before starting AI services.")
    elif args.mode == "worker":
        worker()
    else:
        import uvicorn

        uvicorn.run(app, host=os.environ.get("AI_LISTEN_HOST", "127.0.0.1"),
                    port=args.port, access_log=False, proxy_headers=False)
