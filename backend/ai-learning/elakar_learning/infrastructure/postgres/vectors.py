"""Native pgvector persistence. No transaction spans an embedding request."""

from collections.abc import Sequence
from dataclasses import dataclass

from psycopg.types.json import Jsonb

from ...domain.operations import IndexKey, Job, LeaseLost, Passage, Payload
from .database import Database


@dataclass(slots=True)
class VectorRepository:
    database: Database

    def replace(self, job: Job, key: IndexKey, rows: Sequence[tuple[Passage, list[float]]]) -> None:
        with self.database.connection() as db:
            if not db.execute(
                """
                SELECT 1 FROM ai.operations WHERE id=%s AND lease=%s AND lease_until>now() FOR UPDATE
                """,
                (job["id"], job["lease"]),
            ).fetchone():
                raise LeaseLost
            db.execute("DELETE FROM ai.lesson_vectors WHERE badge=%s AND revision=%s AND model=%s", key)
            with db.cursor() as cursor:
                cursor.executemany(
                    """
                    INSERT INTO ai.lesson_vectors
                        (badge,revision,model,lesson,block,language,part,sources,content_hash,embedding)
                    VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::real[]::vector(768))
                    """,
                    (
                        (
                            *key,
                            row.lesson,
                            row.block,
                            row.language,
                            row.part,
                            Jsonb(row.sources),
                            row.digest,
                            vector,
                        )
                        for row, vector in rows
                    ),
                )

    def exists(self, key: IndexKey, lesson: str) -> bool:
        with self.database.connection() as db:
            return (
                db.execute(
                    """
                SELECT 1 FROM ai.lesson_vectors WHERE badge=%s AND revision=%s AND model=%s AND lesson=%s LIMIT 1
                """,
                    (*key, lesson),
                ).fetchone()
                is not None
            )

    def nearest(self, key: IndexKey, lesson: str, vector: list[float], limit: int) -> list[Payload]:
        with self.database.connection() as db:
            return db.execute(
                """
                SELECT block,content_hash,min(embedding <=> %s::real[]::vector(768)) AS distance
                FROM ai.lesson_vectors
                WHERE badge=%s AND revision=%s AND model=%s AND lesson=%s
                GROUP BY block,content_hash ORDER BY distance,block LIMIT %s
                """,
                (vector, *key, lesson, limit),
            ).fetchall()
