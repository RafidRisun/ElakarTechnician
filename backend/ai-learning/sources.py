"""Disk-backed PDF extraction and independent, size-checked Vision parts."""
import base64
import difflib
import hashlib
import os
import re
import subprocess
import tempfile
from contextlib import contextmanager
from pathlib import Path
from uuid import UUID

import pypdfium2 as pdfium
from pypdf import PdfReader

from conceptual import conceptual_text, has_math


EXTRACTION_VERSION = "book-2026-12-14.1"
# One page and a smaller inline budget leave space for base64 and structured output.
PART_BYTES = 8_000_000
PROVIDER_PDF_BYTES = 50_000_000


class SourceError(Exception):
    pass


def normalize(text):
    return " ".join(text.split()).casefold()


def usable(text):
    return sum(ch.isalpha() for ch in text) >= 30 and "\ufffd" not in text and "(cid:" not in text


def has_images(page):
    resources = page.get("/Resources")
    objects = resources.get_object().get("/XObject") if resources else None
    return bool(objects and any(obj.get_object().get("/Subtype") in {"/Image", "/Form"}
                                for obj in objects.get_object().values()))


def combine(native, scanned):
    native_lines = [normalize(line) for line in native.splitlines() if line.strip()]
    additions = []
    for line in scanned.splitlines():
        value = normalize(line)
        if value and not any(value in other or difflib.SequenceMatcher(None, value, other).ratio() > 0.82
                             for other in native_lines):
            additions.append(line.strip())
    return "\n".join([native.strip(), *additions]).strip()


def ocr_page(document, index, executable):
    page = document[index]
    try:
        width, height = page.get_size()
        bitmap = page.render(scale=min(3, 2600 / max(width, height)))
        try:
            if trained := os.environ.get("AI_TESSDATA"):
                from tesserocr import PyTessBaseAPI

                with PyTessBaseAPI(path=trained, lang="ben+eng", psm=3) as engine:
                    engine.SetImage(bitmap.to_pil())
                    return engine.GetUTF8Text(), engine.MeanTextConf()
            with tempfile.TemporaryDirectory(prefix="elakar-ocr-") as temporary:
                image = Path(temporary) / "page.png"
                bitmap.to_pil().save(image)
                result = subprocess.run(
                    [executable, str(image), "stdout", "-l", "ben+eng", "--psm", "3", "tsv"],
                    check=True, capture_output=True, timeout=35, encoding="utf-8",
                )
        finally:
            bitmap.close()
    finally:
        page.close()
    lines, confidence = {}, []
    for row in result.stdout.splitlines()[1:]:
        cells = row.split("\t", 11)
        if len(cells) != 12 or not cells[11].strip():
            continue
        confidence.append(float(cells[10]))
        lines.setdefault(tuple(cells[1:5]), []).append(cells[11].strip())
    return "\n".join(" ".join(words) for words in lines.values()), (
        round(sum(confidence) / len(confidence)) if confidence else None
    )


def document_path(file):
    root = Path(os.environ["AI_SOURCE_DIRECTORY"])
    path = root / (str(UUID(file["id"])) + ".pdf")
    # Already queued December 12 jobs can still be executed after an upgrade.
    if "content" in file and not path.exists():
        root.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=root, delete=False) as output:
            temporary = Path(output.name)
            try:
                content = file["content"]
                for offset in range(0, len(content), 256 * 1024):
                    output.write(base64.b64decode(content[offset:offset + 256 * 1024], validate=True))
            except Exception:
                output.close()
                temporary.unlink(missing_ok=True)
                raise
        temporary.replace(path)
    return path


def verify_file(path, file):
    with path.open("rb") as stream:
        if not stream.read(5) == b"%PDF-" or ("size" in file and path.stat().st_size != file["size"]):
            raise SourceError("invalid_pdf")
        stream.seek(0)
        if hashlib.file_digest(stream, "sha256").hexdigest().upper() != file["checksum"]:
            raise SourceError("pdf_checksum_mismatch")


@contextmanager
def open_book(path):
    with path.open("rb") as stream:
        try:
            reader = PdfReader(stream)
            if reader.is_encrypted or not len(reader.pages):
                raise SourceError("encrypted_or_empty_pdf")
        except SourceError:
            raise
        except Exception:
            raise SourceError("unreadable_pdf") from None
        yield reader


def read_page(reader, render, index, executable):
    try:
        page = reader.pages[index]
        native = (page.extract_text(extraction_mode="layout") or "").strip()
        images = has_images(page)
    except Exception:
        native, images = "", True
    if native and not images and has_math(native) and not conceptual_text(native):
        return {"page": index + 1, "method": "text", "confidence": None, "text": native, "concept": "",
                "warning": "mathematical_content", "visionNeeded": False, "state": "excluded"}
    reliable = usable(native)
    mixed = reliable and images
    method, text, confidence, warning = "text", native, None, None
    if mixed or not reliable:
        try:
            scanned, confidence = ocr_page(render(), index, executable)
            method = "mixed" if mixed else "ocr"
            text = combine(native, scanned) if mixed else scanned.strip()
            if confidence is None or confidence < 75:
                warning = "review_ocr"
        except (OSError, subprocess.SubprocessError, RuntimeError, ValueError, ZeroDivisionError, pdfium.PdfiumError):
            warning = "ocr_unavailable"
    concept = conceptual_text(text)
    excluded = bool(text.strip() and not concept and has_math(text))
    visual = bool(re.search(r"\b(?:fig(?:ure)?\.?|diagram|schematic|table)\b|চিত্র|সারণি|ছক", concept, re.I))
    needs_vision = not excluded and (bool(warning) or not usable(text) or visual or (images and reliable))
    return {"page": index + 1, "method": method, "confidence": confidence, "text": text,
            "concept": concept, "warning": warning, "visionNeeded": needs_vision,
            "state": "excluded" if excluded else "review" if needs_vision else "extracted",
            **({"warning": "mathematical_content"} if excluded else {})}


def valid_part(path, budget):
    if not 0 < path.stat().st_size < min(budget, PROVIDER_PDF_BYTES):
        return False
    with path.open("rb") as stream:
        part = PdfReader(stream, strict=True)
        return len(part.pages) == 1


def vision_parts(render, index, folder, budget=PART_BYTES):
    """Measure what Gemini will receive. Shared book resources can dwarf the visible scan."""
    # Render visible page content only, so unreferenced resources and metadata
    # from the source cannot travel in the provider-bound document.
    page = render()[index]
    try:
        width, height = page.get_size()
        full_page = (0, 0, 1, 1)
        regions = ((0, 0, .54, .54), (.46, 0, 1, .54), (0, .46, .54, 1), (.46, .46, 1, 1))
        for number, (left, bottom, right, top) in enumerate((full_page, *regions), 1):
            crop = (left * width, bottom * height, (1 - right) * width, (1 - top) * height)
            bitmap = page.render(scale=min(3, 4400 / max(width, height)), crop=crop)
            path = Path(folder) / f"region-{number}.pdf"
            try:
                bitmap.to_pil().convert("RGB").save(path, "PDF", quality=90)
                whole = (left, bottom, right, top) == full_page
                if not valid_part(path, budget):
                    if whole:
                        continue
                    raise SourceError("vision_part_unreadable")
                yield path, None if whole else [left, bottom, right, top]
                if whole:
                    return
            finally:
                bitmap.close()
                path.unlink(missing_ok=True)
    finally:
        page.close()
