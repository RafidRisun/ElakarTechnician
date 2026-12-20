"""Durable PDF metadata, page review and synthesis checkpoints."""

from dataclasses import dataclass

from psycopg.types.json import Jsonb

from ...application.ports import Operations
from .database import Database


@dataclass(slots=True)
class DocumentRepository:
    database: Database
    operations: Operations

    def batch(self):
        return self.database.batch_connection()

    def document(self, job, ordinal, metadata):
        with self.database.connection() as db:
            db.execute(
                """
                INSERT INTO ai.import_documents(operation,document,ordinal,metadata) VALUES(%s,%s,%s,%s)
                ON CONFLICT(operation,document) DO UPDATE SET metadata=excluded.metadata
                WHERE EXISTS(SELECT 1 FROM ai.operations WHERE id=%s AND lease=%s AND lease_until>now())
                """,
                (job["id"], metadata["id"], ordinal, Jsonb(metadata), job["id"], job["lease"]),
            )

    def saved_document(self, job, document_id):
        with self.database.connection() as db:
            row = db.execute(
                "SELECT metadata FROM ai.import_documents WHERE operation=%s AND document=%s",
                (job["id"], document_id),
            ).fetchone()
        return row["metadata"] if row else None

    def documents(self, job):
        with self.database.connection() as db:
            return [
                row["metadata"]
                for row in db.execute(
                    "SELECT metadata FROM ai.import_documents WHERE operation=%s ORDER BY ordinal",
                    (job["id"],),
                )
            ]

    def saved_page(self, checksum, version, page):
        with self.database.connection() as db:
            row = db.execute(
                "SELECT data FROM ai.book_pages WHERE checksum=%s AND version=%s AND page=%s",
                (checksum, version, page),
            ).fetchone()
        return row["data"] if row else None

    def save_page(self, job, checksum, version, page):
        self.operations.renew(job)
        with self.database.connection() as db:
            db.execute(
                """
                INSERT INTO ai.book_pages(checksum,version,page,data) VALUES(%s,%s,%s,%s)
                ON CONFLICT(checksum,version,page) DO UPDATE SET data=excluded.data
                """,
                (checksum, version, page["page"], Jsonb(page)),
            )

    def page_batch(self, checksum, version, after, size=20, excerpts=False):
        projection = (
            """data - 'concept' - 'text' || jsonb_build_object(
                           'text',left(data->>'text',650),'concept',left(data->>'concept',650))"""
            if excerpts
            else "data"
        )
        with self.database.connection() as db:
            return [
                row["data"]
                for row in db.execute(
                    f"""
                SELECT {projection} AS data FROM ai.book_pages
                WHERE checksum=%s AND version=%s AND page>%s ORDER BY page LIMIT %s
                """,
                    (checksum, version, after, size),
                )
            ]

    def review_pages(self, operation, document_id, after):
        with self.database.connection() as db:
            row = db.execute(
                "SELECT metadata FROM ai.import_documents WHERE operation=%s AND document=%s",
                (operation, document_id),
            ).fetchone()
        if row is None:
            return {"pages": [], "nextAfter": None}
        info = row["metadata"]
        pages = self.page_batch(info["checksum"], info["version"], after, 21, excerpts=True)
        return {"pages": pages[:20], "nextAfter": pages[19]["page"] if len(pages) > 20 else None}

    def checkpoint(self, job, key, operation):
        with self.database.connection() as db:
            row = db.execute(
                "SELECT data FROM ai.import_steps WHERE operation=%s AND step=%s", (job["id"], key)
            ).fetchone()
        if row:
            return row["data"]
        value = operation()
        self.operations.renew(job)
        with self.database.connection() as db:
            db.execute(
                "INSERT INTO ai.import_steps(operation,step,data) VALUES(%s,%s,%s) ON CONFLICT DO NOTHING",
                (job["id"], key, Jsonb(value)),
            )
        return value

    def load_step(self, job, key):
        with self.database.connection() as db:
            return db.execute(
                "SELECT data FROM ai.import_steps WHERE operation=%s AND step=%s", (job["id"], key)
            ).fetchone()["data"]
