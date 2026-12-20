"""Bilingual RAG over evidence from one approved lesson revision."""

import json
import math
from collections.abc import Iterator
from dataclasses import dataclass
from hashlib import sha256

from ..domain.operations import DIMENSIONS, IndexKey, IndexPending, Job, Passage, Payload
from .ports import Model, Operations, Vectors

MAX_BLOCKS = 24
CHUNK_SIZE = 1200
BATCH_SIZE = 32


def fingerprint(block):
    return sha256(
        json.dumps(block, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    ).hexdigest()


def checked_embeddings(model: Model, texts: list[str]) -> list[list[float]]:
    vectors = model.embeddings(texts)
    if len(vectors) != len(texts) or any(
        len(row) != DIMENSIONS or not all(math.isfinite(v) for v in row) or not any(row) for row in vectors
    ):
        raise ValueError("invalid_embedding")
    return vectors


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for entry in value:
            yield from strings(entry)


def passages(lessons: list[Payload]) -> Iterator[Passage]:
    for lesson in lessons:
        for position, block in enumerate(lesson["blocks"]):
            digest = fingerprint(block)
            for language, suffix in (("bn", "Bn"), ("en", "")):
                title = lesson.get("title" + suffix) or "none"
                text = " ".join(
                    value
                    for key in ("text", "items", "headers", "rows", "alt")
                    for value in strings(block.get(key + suffix))
                ).strip()
                # Keep block IDs and PDF provenance intact across overlapping chunks.
                for part, offset in enumerate(range(0, len(text), CHUNK_SIZE - 100)):
                    chunk = text[offset : offset + CHUNK_SIZE]
                    yield Passage(
                        lesson["id"],
                        position,
                        language,
                        part,
                        block["sources"],
                        digest,
                        f"title: {title} | text: {chunk}",
                    )
                    if offset + CHUNK_SIZE >= len(text):
                        break


@dataclass(slots=True)
class LessonRetrieval:
    model: Model
    vectors: Vectors
    operations: Operations
    enabled: bool

    def key(self, payload: Payload) -> IndexKey:
        return IndexKey(payload["badge"], payload["revision"], self.model.embed_name)

    def index(self, job: Job) -> Payload:
        if not self.enabled:
            return {"status": "full_lesson"}
        lessons = job["payload"]["lessons"]
        rows = list(passages(lessons))
        if not rows or {row.lesson for row in rows} != {lesson["id"] for lesson in lessons}:
            raise ValueError("empty_lesson")

        records: list[tuple[Passage, list[float]]] = []
        for start in range(0, len(rows), BATCH_SIZE):
            self.operations.renew(job)
            batch = rows[start : start + BATCH_SIZE]
            vectors = checked_embeddings(self.model, [row.text for row in batch])
            records.extend(zip(batch, vectors, strict=True))
        # Write once, after every provider batch has passed validation.
        self.vectors.replace(job, self.key(job["payload"]), records)
        return {
            "status": "indexed",
            "chunks": len(records),
            "dimension": DIMENSIONS,
            "model": self.model.embed_name,
        }

    def retrieve(self, payload: Payload) -> list[Payload]:
        evidence = payload["evidence"]
        if not self.enabled:
            return evidence
        key = self.key(payload)
        lesson = payload["lesson"]
        if not self.vectors.exists(key, lesson):
            raise IndexPending

        # A quiz uses the assigned lesson. Learner replies never become queries.
        query = (
            f"task: question answering | query: {payload['titleBn']} / {payload['title']}. "
            "What concepts, purposes and practical distinctions should a beginner understand?"
        )
        (vector,) = checked_embeddings(self.model, [query])
        hits = self.vectors.nearest(key, lesson, vector, MAX_BLOCKS)
        by_index = {item["index"]: item for item in evidence}
        if not hits or any(
            hit["block"] not in by_index
            or hit["content_hash"] != fingerprint(by_index[hit["block"]]["block"])
            for hit in hits
        ):
            raise IndexPending
        return [by_index[hit["block"]] for hit in hits]
