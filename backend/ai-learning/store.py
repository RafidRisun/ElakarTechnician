"""Durable private operations backed by the EF-managed ai schema."""
import hashlib
from contextlib import contextmanager
from contextvars import ContextVar
import json
import os
import uuid

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb


class Busy(Exception):
    def __init__(self, delay=60):
        self.delay = delay


class Conflict(Exception):
    pass


_worker_connection = ContextVar("worker_connection", default=None)


def connect():
    return psycopg.connect(os.environ["AI_DATABASE_URL"], row_factory=dict_row, connect_timeout=5)


@contextmanager
def batch_connection():
    # Reuse one connection across page checkpoints. Each call still commits
    # its own transaction before OCR, Vision, or model synthesis starts.
    with connect() as db:
        context = _worker_connection.set(db)
        try:
            yield
        finally:
            _worker_connection.reset(context)


@contextmanager
def connection():
    db = _worker_connection.get()
    if db is None:
        with connect() as dedicated:
            yield dedicated
    else:
        with db.transaction():
            yield db


def digest(payload):
    return hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True,
                                     separators=(",", ":")).encode()).hexdigest()


def register(id, kind, payload):
    fingerprint = digest(payload)
    with connection() as db:
        db.execute("""
            INSERT INTO ai.operations(id,kind,payload,payload_hash) VALUES(%s,%s,%s,%s)
            ON CONFLICT(id) DO NOTHING
            """, (id, kind, Jsonb(payload), fingerprint))
        row = db.execute("SELECT kind,payload_hash FROM ai.operations WHERE id=%s", (id,)).fetchone()
        if row["kind"] != kind or row["payload_hash"] != fingerprint:
            raise Conflict


def status(id, kind):
    with connection() as db:
        return db.execute(
            "SELECT state,result FROM ai.operations WHERE id=%s AND kind=%s", (id, kind)).fetchone()


def claim(id=None):
    lease = uuid.uuid4()
    with connection() as db:
        if id is None:
            # Serialize PDF/index jobs across worker instances. No lock survives a model call.
            db.execute("SELECT pg_advisory_xact_lock(122120263)")
            row = db.execute("""
                UPDATE ai.operations SET state='working',lease=%s,
                    lease_until=now()+interval '20 minutes',
                    attempts=CASE WHEN kind='import' AND state='working' THEN attempts ELSE attempts+1 END
                WHERE id=(
                    SELECT id FROM ai.operations
                    WHERE (kind='import' AND state='working' OR kind IN ('import','index') AND attempts<3)
                    AND (state='queued' AND COALESCE(lease_until,now())<=now() OR state='working' AND lease_until<=now())
                    AND NOT EXISTS(
                        SELECT FROM ai.operations WHERE kind IN ('import','index')
                        AND state='working' AND lease_until>now()
                    )
                    ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED
                ) RETURNING id,kind,payload,attempts,lease,created_at
                """, (lease,)).fetchone()
            db.execute("""
                UPDATE ai.operations SET state='failed',lease=NULL,lease_until=NULL,
                    result='{"code":"worker_interrupted"}'::jsonb
                WHERE kind='index' AND state='working' AND lease_until<=now() AND attempts>=3
                """)
            return row
        return db.execute("""
            UPDATE ai.operations SET state='working',lease=%s,
                lease_until=now()+interval '90 seconds',
                attempts=CASE WHEN attempts>=3 THEN 1 ELSE attempts+1 END
            WHERE id=%s AND kind IN ('generate','grade')
            AND (state IN ('queued','failed') AND COALESCE(lease_until,now())<=now()
                OR state='working' AND lease_until<=now())
            RETURNING id,kind,payload,attempts,lease,created_at
            """, (lease, id)).fetchone()


def finish(job, state, result):
    with connection() as db:
        db.execute("""
            UPDATE ai.operations SET state=%s,result=%s,lease=NULL,
                lease_until=CASE WHEN kind IN ('generate','grade') AND %s='failed' AND attempts>=3
                    THEN now()+interval '10 minutes' ELSE NULL END,
                payload=CASE WHEN %s='ready' THEN '{}'::jsonb ELSE payload END
            WHERE id=%s AND lease=%s AND lease_until>now()
            """, (state, Jsonb(result), state, state, job["id"], job["lease"]))


def progress(job, result):
    with connection() as db:
        db.execute("UPDATE ai.operations SET result=%s WHERE id=%s AND lease=%s AND lease_until>now()",
                   (Jsonb(result), job["id"], job["lease"]))


def reserve_call(job, imports=False):
    with connection() as db:
        db.execute("SELECT pg_advisory_xact_lock(122120264)")
        count = db.execute("""
            SELECT count(*) FILTER (WHERE called_at >= date_trunc('day',now(),'UTC')) AS today,
                   count(*) FILTER (WHERE called_at > now()-interval '1 minute') AS minute
            FROM ai.model_calls WHERE called_at >= date_trunc('day',now(),'UTC')
                OR called_at > now()-interval '1 minute'
            """).fetchone()
        reserved = db.execute("""
            SELECT count(*) AS value FROM ai.grade_reservations WHERE created_at>now()-interval '24 hours'
            AND id<>%s
            """, (job["id"],)).fetchone()["value"]
        pending = job["payload"].get("gradeOperation")
        if pending and db.execute("SELECT 1 FROM ai.grade_reservations WHERE id=%s AND created_at>now()-interval '24 hours'",
                                  (pending,)).fetchone():
            pending = None
        daily = int(os.environ["AI_DAILY_CALL_LIMIT"])
        minute = int(os.environ["AI_MINUTE_CALL_LIMIT"])
        import_cushion = 2 if imports else 0
        if count["today"] + reserved + 1 + bool(pending) + import_cushion > daily or count["minute"] >= minute:
            raise Busy
        if pending:
            db.execute("""
                INSERT INTO ai.grade_reservations(id) VALUES(%s)
                ON CONFLICT(id) DO UPDATE SET created_at=now()
                """, (pending,))
        db.execute("INSERT INTO ai.model_calls(operation) VALUES(%s)", (job["id"],))


def release_reservation(id):
    with connection() as db:
        db.execute("DELETE FROM ai.grade_reservations WHERE id=%s", (id,))


def defer(job, delay=10, counted=False, quota=False):
    with connection() as db:
        db.execute("""
            UPDATE ai.operations SET state='queued',lease=NULL,
                lease_until=now()+(%s*interval '1 second'),attempts=attempts-%s,
                result=CASE WHEN %s AND kind='import' THEN COALESCE(result,'{}'::jsonb)
                    || jsonb_build_object('stage','quota_wait','retryAt',now()+(%s*interval '1 second')) ELSE result END
            WHERE id=%s AND lease=%s
            """, (delay, 0 if counted else 1, quota, delay, job["id"], job["lease"]))

def renew(job):
    with connection() as db:
        updated = db.execute("""
            UPDATE ai.operations SET lease_until=now()+interval '20 minutes'
            WHERE id=%s AND lease=%s AND lease_until>now()
            """, (job["id"], job["lease"])).rowcount
        if not updated:
            raise LeaseLost


class LeaseLost(Exception):
    pass


def document(job, ordinal, metadata):
    with connection() as db:
        db.execute("""
            INSERT INTO ai.import_documents(operation,document,ordinal,metadata) VALUES(%s,%s,%s,%s)
            ON CONFLICT(operation,document) DO UPDATE SET metadata=excluded.metadata
            WHERE EXISTS(SELECT 1 FROM ai.operations WHERE id=%s AND lease=%s AND lease_until>now())
            """, (job["id"], metadata["id"], ordinal, Jsonb(metadata), job["id"], job["lease"]))


def saved_document(job, document_id):
    with connection() as db:
        row = db.execute("SELECT metadata FROM ai.import_documents WHERE operation=%s AND document=%s",
                         (job["id"], document_id)).fetchone()
    return row["metadata"] if row else None


def documents(job):
    with connection() as db:
        return [row["metadata"] for row in db.execute(
            "SELECT metadata FROM ai.import_documents WHERE operation=%s ORDER BY ordinal", (job["id"],)
        )]


def saved_page(checksum, version, page):
    with connection() as db:
        row = db.execute("SELECT data FROM ai.book_pages WHERE checksum=%s AND version=%s AND page=%s",
                         (checksum, version, page)).fetchone()
    return row["data"] if row else None


def save_page(job, checksum, version, page):
    renew(job)
    with connection() as db:
        db.execute("""
            INSERT INTO ai.book_pages(checksum,version,page,data) VALUES(%s,%s,%s,%s)
            ON CONFLICT(checksum,version,page) DO UPDATE SET data=excluded.data
            """, (checksum, version, page["page"], Jsonb(page)))


def page_batch(checksum, version, after, size=20, excerpts=False):
    projection = """data - 'concept' - 'text' || jsonb_build_object(
                       'text',left(data->>'text',650),'concept',left(data->>'concept',650))""" if excerpts else "data"
    with connection() as db:
        return [row["data"] for row in db.execute(f"""
            SELECT {projection} AS data FROM ai.book_pages
            WHERE checksum=%s AND version=%s AND page>%s ORDER BY page LIMIT %s
            """, (checksum, version, after, size))]


def review_pages(operation, document_id, after):
    with connection() as db:
        row = db.execute("SELECT metadata FROM ai.import_documents WHERE operation=%s AND document=%s",
                         (operation, document_id)).fetchone()
    if row is None:
        return {"pages": [], "nextAfter": None}
    info = row["metadata"]
    pages = page_batch(info["checksum"], info["version"], after, 21, excerpts=True)
    return {"pages": pages[:20], "nextAfter": pages[19]["page"] if len(pages) > 20 else None}


def checkpoint(job, key, operation):
    with connection() as db:
        row = db.execute("SELECT data FROM ai.import_steps WHERE operation=%s AND step=%s",
                         (job["id"], key)).fetchone()
    if row:
        return row["data"]
    value = operation()
    renew(job)
    with connection() as db:
        db.execute("INSERT INTO ai.import_steps(operation,step,data) VALUES(%s,%s,%s) ON CONFLICT DO NOTHING",
                   (job["id"], key, Jsonb(value)))
    return value


def load_step(job, key):
    with connection() as db:
        return db.execute("SELECT data FROM ai.import_steps WHERE operation=%s AND step=%s",
                          (job["id"], key)).fetchone()["data"]
