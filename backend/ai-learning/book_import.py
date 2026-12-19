"""Resume extraction, selective Vision and bounded synthesis from durable book checkpoints."""
import json
import os
import tempfile

import pypdfium2

import assessment
import sources
import store


TEXT_BUDGET = 28_000
TEXT_SEGMENT = 6_000


def update(job, stage, **info):
    store.progress(job, {"stage": stage, "documents": store.documents(job), **info})


def model_call(job, operation):
    store.renew(job)
    store.reserve_call(job, imports=True)
    return operation()


def inspect_page(job, model, reader, render, file, version, index, page):
    if not page["visionNeeded"]:
        return page
    parts = page.get("parts", [])
    with tempfile.TemporaryDirectory(prefix="elakar-vision-") as folder:
        try:
            for ordinal, (path, region) in enumerate(sources.vision_parts(render, index, folder), 1):
                if ordinal <= len(parts):
                    continue
                reference = {"checksum": file["checksum"], "originalPage": index + 1, "localPage": 1,
                             "region": region, "bytes": path.stat().st_size}
                try:
                    reading = model_call(job, lambda: assessment.visual(model, path, {
                        "originalPage": index + 1, "region": region, "localTextExcerpt": page["concept"][:1500],
                    }))
                except ValueError:
                    reading = {"concepts": "", "uncertain": True, "conflict": False, "mathematicalOnly": False}
                parts.append({"part": ordinal, **reference, **reading})
                store.save_page(job, file["checksum"], version, {**page, "parts": parts})
        except (sources.SourceError, pypdfium2.PdfiumError):
            return {**page, "parts": parts, "visionNeeded": False, "state": "review", "warning": "vision_part_unreadable"}

    conflict = any(part["conflict"] for part in parts)
    uncertain = not parts or any(part["uncertain"] for part in parts)
    excluded = bool(parts and all(part["mathematicalOnly"] for part in parts) and not page["concept"])
    supported = [part["concepts"] for part in parts if not part["conflict"] and not part["uncertain"]]
    concept = sources.combine(page["concept"], "\n".join(supported))
    warning = ("mathematical_content" if excluded else "vision_conflict" if conflict else "review_ocr" if
               uncertain or page["warning"] else None)
    # Failed or conflicting automatic readings are suspended from synthesis until the editor can inspect them.
    if conflict or (page["warning"] and not supported):
        concept = ""
    return {**page, "concept": concept, "parts": parts, "visionNeeded": False, "warning": warning,
            "state": "excluded" if excluded else "review" if warning else "extracted"}


def extract_book(job, model, file, ordinal):
    version = f"{sources.EXTRACTION_VERSION}/{assessment.PROMPT_VERSION}/{model.chat_name}"
    previous = store.saved_document(job, file["id"])
    if previous and previous["version"] != version:
        previous = None
    if previous and previous["state"] in ("ready", "review", "failed"):
        return previous
    info = {**{key: file[key] for key in ("id", "name", "edition", "permission", "checksum")},
            "version": version, "pageCount": 0, "processed": 0, "review": 0, "excluded": 0, "state": "working"}
    info = previous or info
    try:
        path = sources.document_path(file)
        if previous is None:
            sources.verify_file(path, file)
        with sources.open_book(path) as reader:
            info["pageCount"] = len(reader.pages)
            store.document(job, ordinal, info)
            update(job, "extracting")
            opened = None

            def render():
                nonlocal opened
                if opened is None:
                    opened = pypdfium2.PdfDocument(path)
                return opened

            try:
                for index in range(info["processed"], info["pageCount"]):
                    store.renew(job)
                    page = store.saved_page(file["checksum"], info["version"], index + 1)
                    if page is None:
                        page = sources.read_page(reader, render, index, os.environ.get("AI_TESSERACT", "tesseract"))
                        store.save_page(job, file["checksum"], info["version"], page)
                    if page["visionNeeded"]:
                        page = inspect_page(job, model, reader, render, file, info["version"], index, page)
                        store.save_page(job, file["checksum"], info["version"], page)
                    info["processed"] = index + 1
                    info["review"] += int(page["state"] == "review")
                    info["excluded"] += int(page["state"] == "excluded")
                    store.document(job, ordinal, info)
                    if index % 5 == 0:
                        update(job, "extracting")
            finally:
                if opened is not None:
                    opened.close()
        info["state"] = "review" if info["review"] else "ready"
    except sources.SourceError as error:
        info.update(state="failed", code=str(error))
    store.document(job, ordinal, info)
    return info


def evidence(documents):
    for document in documents:
        after = 0
        while rows := store.page_batch(document["checksum"], document["version"], after, size=5):
            for page in rows:
                text = page["concept"]
                for start in range(0, len(text), TEXT_SEGMENT):
                    yield {"documentId": document["id"], "page": page["page"],
                           "text": text[start:start + TEXT_SEGMENT]}
            after = rows[-1]["page"]


def batches(pieces):
    current, length = [], 0
    for item in pieces:
        size = len(json.dumps(item, ensure_ascii=False))
        if current and length + size > TEXT_BUDGET:
            yield current
            current, length = [], 0
        current.append(item)
        length += size
    if current:
        yield current


def synthesize(job, model, documents):
    update(job, "synthesizing")
    pieces = evidence(documents)
    tier = 0
    scope = f"{assessment.PROMPT_VERSION}/{model.chat_name}"
    while True:
        ranges = iter(batches(pieces))
        first = next(ranges, None)
        if first is None:
            raise ValueError("pdf_coverage")
        second = next(ranges, None)
        if second is None:
            valid = {(source["documentId"], source["page"])
                     for item in first for source in item.get("sources", [item])}
            return model_call(job, lambda: assessment.draft(
                model, job["payload"]["badge"], job["payload"]["trade"], first, approved_sources=valid))
        from itertools import chain

        count = 0
        for batch in chain((first, second), ranges):
            key = f"{scope}:summary:{tier}:{count}"
            store.checkpoint(job, key, lambda: model_call(job, lambda: assessment.notes(model, batch)))
            count += 1
        pieces = saved_notes(job, scope, tier, count)
        tier += 1


def saved_notes(job, scope, tier, count):
    for number in range(count):
        yield from store.load_step(job, f"{scope}:summary:{tier}:{number}")


def ingest(job, model):
    documents = [extract_book(job, model, file, ordinal) for ordinal, file in enumerate(job["payload"]["files"])]
    if any(doc["state"] == "failed" for doc in documents):
        return "failed", {"documents": documents, "code": "invalid_pdf"}
    try:
        lessons, notes = store.checkpoint(job, f"{assessment.PROMPT_VERSION}/{model.chat_name}:draft", lambda: synthesize(job, model, documents))
    except ValueError as error:
        code = str(error) if str(error) in ("pdf_coverage", "invalid_citations", "mathematical_content") else "invalid_draft"
        return "failed", {"documents": documents, "code": code}
    return "ready", {"stage": "ready", "documents": documents, "lessons": lessons, "notes": notes}
