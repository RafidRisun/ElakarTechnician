"""Atomic Gemini call budgets, including the reserved grading slot."""

from dataclasses import dataclass

from ...domain.operations import Busy
from .database import Database


@dataclass(slots=True)
class QuotaRepository:
    database: Database
    daily_limit: int
    minute_limit: int

    def reserve_call(self, job, imports=False):
        with self.database.connection() as db:
            db.execute("SELECT pg_advisory_xact_lock(122120264)")
            count = db.execute("""
                SELECT count(*) FILTER (WHERE called_at >= date_trunc('day',now(),'UTC')) AS today,
                       count(*) FILTER (WHERE called_at > now()-interval '1 minute') AS minute
                FROM ai.model_calls WHERE called_at >= date_trunc('day',now(),'UTC')
                    OR called_at > now()-interval '1 minute'
                """).fetchone()
            reserved = db.execute(
                """
                SELECT count(*) AS value FROM ai.grade_reservations WHERE created_at>now()-interval '24 hours'
                AND id<>%s
                """,
                (job["id"],),
            ).fetchone()["value"]
            pending = job["payload"].get("gradeOperation")
            if (
                pending
                and db.execute(
                    "SELECT 1 FROM ai.grade_reservations WHERE id=%s AND created_at>now()-interval '24 hours'",
                    (pending,),
                ).fetchone()
            ):
                pending = None
            daily = self.daily_limit
            minute = self.minute_limit
            import_cushion = 2 if imports else 0
            if (
                count["today"] + reserved + 1 + bool(pending) + import_cushion > daily
                or count["minute"] >= minute
            ):
                raise Busy
            if pending:
                db.execute(
                    """
                    INSERT INTO ai.grade_reservations(id) VALUES(%s)
                    ON CONFLICT(id) DO UPDATE SET created_at=now()
                    """,
                    (pending,),
                )
            db.execute("INSERT INTO ai.model_calls(operation) VALUES(%s)", (job["id"],))

    def release_reservation(self, id):
        with self.database.connection() as db:
            db.execute("DELETE FROM ai.grade_reservations WHERE id=%s", (id,))
