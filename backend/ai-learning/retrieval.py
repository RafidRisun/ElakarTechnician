"""Bilingual retrieval over immutable, editor-approved lesson blocks."""
from hashlib import sha256
import json
import math
import os

from psycopg.types.json import Jsonb

import store


DIMENSIONS = 768
MAX_BLOCKS = 24
CHUNK_SIZE = 1200
BATCH_SIZE = 32


class IndexPending(Exception):
    """The published revision has no complete index for this embedding model yet."""


def enabled():
    # Full-context mode is an explicit offline/development option.
    return os.environ.get("AI_VECTOR_SEARCH", "1") == "1"


def fingerprint(block):
    return sha256(json.dumps(block, sort_keys=True, ensure_ascii=False,
                             separators=(",", ":")).encode()).hexdigest()


def checked_embeddings(model, texts):
    vectors = model.embeddings(texts)
    if len(vectors) != len(texts) or any(
        len(row) != DIMENSIONS or not all(math.isfinite(v) for v in row) or not any(row)
        for row in vectors
    ):
        raise ValueError("invalid_embedding")
    return vectors


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for entry in value:
            yield from strings(entry)


def passages(lessons):
    for lesson in lessons:
        for position, block in enumerate(lesson["blocks"]):
            digest = fingerprint(block)
            for language, suffix in (("bn", "Bn"), ("en", "")):
                title = lesson.get("title" + suffix) or "none"
                text = " ".join(
                    value for key in ("text", "items", "headers", "rows", "alt")
                    for value in strings(block.get(key + suffix))
                ).strip()
                # Keep block IDs and PDF provenance intact across overlapping chunks.
                for part, offset in enumerate(range(0, len(text), CHUNK_SIZE - 100)):
                    chunk = text[offset:offset + CHUNK_SIZE]
                    yield (lesson["id"], position, language, part, Jsonb(block["sources"]),
                           digest, f"title: {title} | text: {chunk}")
                    if offset + CHUNK_SIZE >= len(text):
                        break


def index(job, model):
    if not enabled():
        return {"status": "full_lesson"}
    payload = job["payload"]
    rows = list(passages(payload["lessons"]))
    if {row[0] for row in rows} != {lesson["id"] for lesson in payload["lessons"]} or not rows:
        raise ValueError("empty_lesson")
    scope = (payload["badge"], payload["revision"], model.embed_name)
    records = []
    for start in range(0, len(rows), BATCH_SIZE):
        if "lease" in job:
            store.renew(job)
        batch = rows[start:start + BATCH_SIZE]
        vectors = checked_embeddings(model, [row[-1] for row in batch])
        records.extend((*scope, *row[:-1], vector) for row, vector in zip(batch, vectors))

    # No transaction spans a Gemini request. Readers see the last complete set
    # or the replacement, never a partly embedded book.
    with store.connection() as db:
        if "lease" in job and not db.execute("""
            SELECT 1 FROM ai.operations WHERE id=%s AND lease=%s AND lease_until>now() FOR UPDATE
            """, (job["id"], job["lease"])).fetchone():
            raise store.LeaseLost
        db.execute("DELETE FROM ai.lesson_vectors WHERE badge=%s AND revision=%s AND model=%s", scope)
        with db.cursor() as cursor:
            cursor.executemany("""
                INSERT INTO ai.lesson_vectors
                    (badge,revision,model,lesson,block,language,part,sources,content_hash,embedding)
                VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::real[]::vector(768))
                """, records)
    return {"status": "indexed", "chunks": len(records), "dimension": DIMENSIONS, "model": model.embed_name}


def retrieve(payload, model):
    evidence = payload["evidence"]
    if not enabled():
        return evidence
    scope = (payload["badge"], payload["revision"], payload["lesson"], model.embed_name)
    with store.connection() as db:
        if not db.execute("""
            SELECT 1 FROM ai.lesson_vectors WHERE badge=%s AND revision=%s AND lesson=%s AND model=%s LIMIT 1
            """, scope).fetchone():
            raise IndexPending

    # The task is to quiz the technician on the assigned lesson, never on
    # arbitrary text they provide. Keep learner replies out of retrieval.
    query = (f"task: question answering | query: {payload['titleBn']} / {payload['title']}. "
             "What concepts, purposes and practical distinctions should a beginner understand?")
    vector, = checked_embeddings(model, [query])
    with store.connection() as db:
        hits = db.execute("""
            SELECT block,content_hash,min(embedding <=> %s::real[]::vector(768)) AS distance
            FROM ai.lesson_vectors
            WHERE badge=%s AND revision=%s AND lesson=%s AND model=%s
            GROUP BY block,content_hash ORDER BY distance,block LIMIT %s
            """, (vector, *scope, MAX_BLOCKS)).fetchall()
    # Use only the current approved text provided by .NET. Stored vectors are
    # ranking hints, never a second source of lesson text.
    by_index = {item["index"]: item for item in evidence}
    if not hits or any(hit["block"] not in by_index or
                       hit["content_hash"] != fingerprint(by_index[hit["block"]]["block"])
                       for hit in hits):
        raise IndexPending
    return [by_index[hit["block"]] for hit in hits]
