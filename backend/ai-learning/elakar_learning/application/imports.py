"""Resumable bilingual extraction, visual review and bounded draft synthesis."""

import json
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from functools import partial
from itertools import chain

from ..domain.operations import PROMPT_VERSION, Job, Payload, SourceError
from ..domain.text import combine
from . import authoring
from .ports import Book, Documents, Model, Operations, Quota, Sources

TEXT_BUDGET = 28_000
TEXT_SEGMENT = 6_000


def batches(pieces: Iterable[Payload]) -> Iterator[list[Payload]]:
    current: list[Payload] = []
    length = 0
    for item in pieces:
        size = len(json.dumps(item, ensure_ascii=False))
        if current and length + size > TEXT_BUDGET:
            yield current
            current, length = [], 0
        current.append(item)
        length += size
    if current:
        yield current


@dataclass(slots=True)
class BookImporter:
    sources: Sources
    model: Model
    documents: Documents
    operations: Operations
    quota: Quota

    def update(self, job: Job, stage: str):
        self.operations.progress(job, {"stage": stage, "documents": self.documents.documents(job)})

    def model_call(self, job: Job, operation):
        self.operations.renew(job)
        self.quota.reserve_call(job, imports=True)
        return operation()

    def inspect_page(
        self, job: Job, book: Book, file: Payload, version: str, index: int, page: Payload
    ) -> Payload:
        if not page["visionNeeded"]:
            return page
        parts = page.get("parts", [])
        try:
            for ordinal, (path, region) in enumerate(book.vision_parts(index), 1):
                if ordinal <= len(parts):
                    continue
                reference = {
                    "checksum": file["checksum"],
                    "originalPage": index + 1,
                    "localPage": 1,
                    "region": region,
                    "bytes": path.stat().st_size,
                }
                try:
                    reading = self.model_call(
                        job,
                        partial(
                            authoring.visual,
                            self.model,
                            path,
                            {
                                "originalPage": index + 1,
                                "region": region,
                                "localTextExcerpt": page["concept"][:1500],
                            },
                        ),
                    )
                except ValueError:
                    reading = {
                        "concepts": "",
                        "uncertain": True,
                        "conflict": False,
                        "mathematicalOnly": False,
                    }
                parts.append({"part": ordinal, **reference, **reading})
                self.documents.save_page(job, file["checksum"], version, {**page, "parts": parts})
        except SourceError:
            return {
                **page,
                "parts": parts,
                "visionNeeded": False,
                "state": "review",
                "warning": "vision_part_unreadable",
            }

        conflict = any(part["conflict"] for part in parts)
        uncertain = not parts or any(part["uncertain"] for part in parts)
        excluded = bool(parts and all(part["mathematicalOnly"] for part in parts) and not page["concept"])
        supported = [part["concepts"] for part in parts if not part["conflict"] and not part["uncertain"]]
        concept = combine(page["concept"], "\n".join(supported))
        warning = (
            "mathematical_content"
            if excluded
            else "vision_conflict"
            if conflict
            else "review_ocr"
            if uncertain or page["warning"]
            else None
        )
        # Failed or conflicting automatic readings are suspended from synthesis until the editor can inspect them.
        if conflict or (page["warning"] and not supported):
            concept = ""
        return {
            **page,
            "concept": concept,
            "parts": parts,
            "visionNeeded": False,
            "warning": warning,
            "state": "excluded" if excluded else "review" if warning else "extracted",
        }

    def extract_book(self, job: Job, file: Payload, ordinal: int) -> Payload:
        version = f"{self.sources.version}/{PROMPT_VERSION}/{self.model.chat_name}"
        previous = self.documents.saved_document(job, file["id"])
        if previous and previous["version"] != version:
            previous = None
        if previous and previous["state"] in ("ready", "review", "failed"):
            return previous
        info = {
            **{key: file[key] for key in ("id", "name", "edition", "permission", "checksum")},
            "version": version,
            "pageCount": 0,
            "processed": 0,
            "review": 0,
            "excluded": 0,
            "state": "working",
        }
        info = previous or info
        try:
            with self.sources.open(file, verify=previous is None) as book:
                info["pageCount"] = book.page_count
                self.documents.document(job, ordinal, info)
                self.update(job, "extracting")
                for index in range(info["processed"], info["pageCount"]):
                    self.operations.renew(job)
                    page = self.documents.saved_page(file["checksum"], info["version"], index + 1)
                    if page is None:
                        page = book.read_page(index)
                        self.documents.save_page(job, file["checksum"], info["version"], page)
                    if page["visionNeeded"]:
                        page = self.inspect_page(job, book, file, info["version"], index, page)
                        self.documents.save_page(job, file["checksum"], info["version"], page)
                    info["processed"] = index + 1
                    info["review"] += int(page["state"] == "review")
                    info["excluded"] += int(page["state"] == "excluded")
                    self.documents.document(job, ordinal, info)
                    if index % 5 == 0:
                        self.update(job, "extracting")
            info["state"] = "review" if info["review"] else "ready"
        except SourceError as error:
            info.update(state="failed", code=str(error))
        self.documents.document(job, ordinal, info)
        return info

    def evidence(self, documents: list[Payload]):
        for document in documents:
            after = 0
            while rows := self.documents.page_batch(document["checksum"], document["version"], after, size=5):
                for page in rows:
                    text = page["concept"]
                    for start in range(0, len(text), TEXT_SEGMENT):
                        yield {
                            "documentId": document["id"],
                            "page": page["page"],
                            "text": text[start : start + TEXT_SEGMENT],
                        }
                after = rows[-1]["page"]

    def synthesize(self, job: Job, documents: list[Payload]):
        self.update(job, "synthesizing")
        pieces = self.evidence(documents)
        tier = 0
        scope = f"{PROMPT_VERSION}/{self.model.chat_name}"
        while True:
            ranges = iter(batches(pieces))
            first = next(ranges, None)
            if first is None:
                raise ValueError("pdf_coverage")
            second = next(ranges, None)
            if second is None:
                valid = {
                    (source["documentId"], source["page"])
                    for item in first
                    for source in item.get("sources", [item])
                }
                return self.model_call(
                    job,
                    partial(
                        authoring.draft,
                        self.model,
                        job["payload"]["badge"],
                        job["payload"]["trade"],
                        first,
                        approved_sources=valid,
                    ),
                )

            count = 0
            for batch in chain((first, second), ranges):
                key = f"{scope}:summary:{tier}:{count}"
                self.documents.checkpoint(
                    job, key, partial(self.model_call, job, partial(authoring.notes, self.model, batch))
                )
                count += 1
            pieces = self.saved_notes(job, scope, tier, count)
            tier += 1

    def saved_notes(self, job, scope, tier, count):
        for number in range(count):
            yield from self.documents.load_step(job, f"{scope}:summary:{tier}:{number}")

    def ingest(self, job: Job) -> tuple[str, Payload]:
        with self.documents.batch():
            return self._ingest(job)

    def _ingest(self, job: Job) -> tuple[str, Payload]:
        documents = [
            self.extract_book(job, file, ordinal) for ordinal, file in enumerate(job["payload"]["files"])
        ]
        if any(doc["state"] == "failed" for doc in documents):
            return "failed", {"documents": documents, "code": "invalid_pdf"}
        try:
            lessons, notes = self.documents.checkpoint(
                job,
                f"{PROMPT_VERSION}/{self.model.chat_name}:draft",
                partial(self.synthesize, job, documents),
            )
        except ValueError as error:
            code = (
                str(error)
                if str(error) in ("pdf_coverage", "invalid_citations", "mathematical_content")
                else "invalid_draft"
            )
            return "failed", {"documents": documents, "code": code}
        return "ready", {"stage": "ready", "documents": documents, "lessons": lessons, "notes": notes}
