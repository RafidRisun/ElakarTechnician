"""Use one transaction per checkpoint. Reuse the connection for one import only."""

from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field

import psycopg
from psycopg.rows import dict_row


@dataclass(slots=True)
class Database:
    url: str = field(repr=False)
    _batch: ContextVar = field(
        default_factory=lambda: ContextVar("batch", default=None), init=False, repr=False
    )

    def connect(self):
        return psycopg.connect(self.url, row_factory=dict_row, connect_timeout=5)

    @contextmanager
    def batch_connection(self):
        with self.connect() as db:
            token = self._batch.set(db)
            try:
                yield
            finally:
                self._batch.reset(token)

    @contextmanager
    def connection(self):
        db = self._batch.get()
        if db is None:
            with self.connect() as dedicated:
                yield dedicated
        else:
            with db.transaction():
                yield db
