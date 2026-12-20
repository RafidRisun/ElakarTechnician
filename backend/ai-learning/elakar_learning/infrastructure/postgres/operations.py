"""Idempotent operation registration, leases, retry times and worker liveness."""

import hashlib
import json
import uuid
from contextlib import contextmanager
from dataclasses import dataclass

from psycopg.types.json import Jsonb

from ...domain.operations import Conflict, Job, Kind, LeaseLost, Payload
from .database import Database

WORKER_LOCK = 122120265


def digest(payload):
    return hashlib.sha256(
        json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


@dataclass(slots=True)
class OperationRepository:
    database: Database
    vector_search: bool

    def worker_online(self) -> bool:
        with self.database.connection() as db:
            db.execute("SELECT 1 FROM ai.operations LIMIT 1")
            if self.vector_search:
                db.execute("SELECT embedding <=> embedding FROM ai.lesson_vectors LIMIT 1")
            return db.execute(
                """
                SELECT EXISTS(SELECT 1 FROM pg_locks WHERE locktype='advisory'
                  AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
                  AND classid=0 AND objid=%s AND objsubid=1 AND granted) AS active
            """,
                (WORKER_LOCK,),
            ).fetchone()["active"]

    @contextmanager
    def worker_session(self):
        # A dropped session releases the single-worker advisory lock.
        with self.database.connect() as session:
            session.autocommit = True
            if not session.execute("SELECT pg_try_advisory_lock(%s) AS active", (WORKER_LOCK,)).fetchone()[
                "active"
            ]:
                raise SystemExit("Another learning worker already serves this database.")

            def heartbeat():
                session.execute("SELECT 1")

            yield heartbeat

    def register(self, id: uuid.UUID, kind: Kind, payload: Payload) -> None:
        fingerprint = digest(payload)
        with self.database.connection() as db:
            db.execute(
                """
                INSERT INTO ai.operations(id,kind,payload,payload_hash) VALUES(%s,%s,%s,%s)
                ON CONFLICT(id) DO NOTHING
                """,
                (id, kind, Jsonb(payload), fingerprint),
            )
            row = db.execute("SELECT kind,payload_hash FROM ai.operations WHERE id=%s", (id,)).fetchone()
            if row["kind"] != kind or row["payload_hash"] != fingerprint:
                raise Conflict

    def status(self, id: uuid.UUID, kind: Kind) -> Payload | None:
        with self.database.connection() as db:
            return db.execute(
                "SELECT state,result FROM ai.operations WHERE id=%s AND kind=%s", (id, kind)
            ).fetchone()

    def claim(self, id: uuid.UUID | None = None) -> Job | None:
        lease = uuid.uuid4()
        with self.database.connection() as db:
            if id is None:
                # Serialize PDF/index jobs across worker instances. No lock survives a model call.
                db.execute("SELECT pg_advisory_xact_lock(122120263)")
                row = db.execute(
                    """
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
                    """,
                    (lease,),
                ).fetchone()
                db.execute("""
                    UPDATE ai.operations SET state='failed',lease=NULL,lease_until=NULL,
                        result='{"code":"worker_interrupted"}'::jsonb
                    WHERE kind='index' AND state='working' AND lease_until<=now() AND attempts>=3
                    """)
                return row
            return db.execute(
                """
                UPDATE ai.operations SET state='working',lease=%s,
                    lease_until=now()+interval '90 seconds',
                    attempts=CASE WHEN attempts>=3 THEN 1 ELSE attempts+1 END
                WHERE id=%s AND kind IN ('generate','grade')
                AND (state IN ('queued','failed') AND COALESCE(lease_until,now())<=now()
                    OR state='working' AND lease_until<=now())
                RETURNING id,kind,payload,attempts,lease,created_at
                """,
                (lease, id),
            ).fetchone()

    def finish(self, job, state, result):
        with self.database.connection() as db:
            db.execute(
                """
                UPDATE ai.operations SET state=%s,result=%s,lease=NULL,
                    lease_until=CASE WHEN kind IN ('generate','grade') AND %s='failed' AND attempts>=3
                        THEN now()+interval '10 minutes' ELSE NULL END,
                    payload=CASE WHEN %s='ready' THEN '{}'::jsonb ELSE payload END
                WHERE id=%s AND lease=%s AND lease_until>now()
                """,
                (state, Jsonb(result), state, state, job["id"], job["lease"]),
            )

    def progress(self, job, result):
        with self.database.connection() as db:
            db.execute(
                "UPDATE ai.operations SET result=%s WHERE id=%s AND lease=%s AND lease_until>now()",
                (Jsonb(result), job["id"], job["lease"]),
            )

    def defer(self, job, delay=10, counted=False, quota=False):
        with self.database.connection() as db:
            db.execute(
                """
                UPDATE ai.operations SET state='queued',lease=NULL,
                    lease_until=now()+(%s*interval '1 second'),attempts=attempts-%s,
                    result=CASE WHEN %s AND kind='import' THEN COALESCE(result,'{}'::jsonb)
                        || jsonb_build_object('stage','quota_wait','retryAt',now()+(%s*interval '1 second')) ELSE result END
                WHERE id=%s AND lease=%s
                """,
                (delay, 0 if counted else 1, quota, delay, job["id"], job["lease"]),
            )

    def renew(self, job):
        with self.database.connection() as db:
            updated = db.execute(
                """
                UPDATE ai.operations SET lease_until=now()+interval '20 minutes'
                WHERE id=%s AND lease=%s AND lease_until>now()
                """,
                (job["id"], job["lease"]),
            ).rowcount
            if not updated:
                raise LeaseLost
