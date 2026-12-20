"""Disk-backed PDF extraction and independent, size-checked Vision parts."""

import base64
import hashlib
import re
import shutil
import subprocess
import tempfile
from collections.abc import Callable
from contextlib import ExitStack, contextmanager
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

import pypdfium2 as pdfium
from pypdf import PdfReader

from ..domain.concepts import conceptual_text, has_math
from ..domain.operations import Payload, SourceError
from ..domain.text import combine

EXTRACTION_VERSION = "book-2026-12-14.1"
# One page and a smaller inline budget leave space for base64 and structured output.
PART_BYTES = 8_000_000
PROVIDER_PDF_BYTES = 50_000_000


@dataclass(slots=True)
class PdfSources:
    directory: Path
    executable: str = "tesseract"
    tessdata: str | None = None
    version = EXTRACTION_VERSION

    def check_ocr(self):
        if self.tessdata:
            from tesserocr import PyTessBaseAPI

            with PyTessBaseAPI(path=self.tessdata, lang="ben+eng", psm=3):
                return
        engine = shutil.which(self.executable)
        if not engine or not {"ben", "eng"}.issubset(
            subprocess.check_output([engine, "--list-langs"], text=True, timeout=15).split()
        ):
            raise SystemExit("Install Tesseract and the ben and eng language packs.")

    @contextmanager
    def open(self, file: Payload, verify: bool):
        path = document_path(self.directory, file)
        if verify:
            verify_file(path, file)
        with open_book(path) as reader, ExitStack() as cleanup:
            opened = None

            def render():
                nonlocal opened
                if opened is None:
                    opened = pdfium.PdfDocument(path)
                    cleanup.callback(opened.close)
                return opened

            yield PdfBook(reader, render, self)


@dataclass(slots=True)
class PdfBook:
    reader: PdfReader
    render: Callable[[], pdfium.PdfDocument]
    sources: PdfSources

    @property
    def page_count(self) -> int:
        return len(self.reader.pages)

    def read_page(self, index: int) -> Payload:
        return read_page(self.reader, self.render, index, self.sources)

    def vision_parts(self, index: int):
        with tempfile.TemporaryDirectory(prefix="elakar-vision-") as folder:
            try:
                yield from vision_parts(self.render, index, folder)
            except pdfium.PdfiumError as error:
                raise SourceError("vision_part_unreadable") from error


def usable(text):
    return sum(ch.isalpha() for ch in text) >= 30 and "\ufffd" not in text and "(cid:" not in text


def has_images(page):
    resources = page.get("/Resources")
    objects = resources.get_object().get("/XObject") if resources else None
    return bool(
        objects
        and any(
            obj.get_object().get("/Subtype") in {"/Image", "/Form"} for obj in objects.get_object().values()
        )
    )


def ocr_page(document, index, sources: PdfSources):
    page = document[index]
    try:
        width, height = page.get_size()
        bitmap = page.render(scale=min(3, 2600 / max(width, height)))
        try:
            if trained := sources.tessdata:
                from tesserocr import PyTessBaseAPI

                with PyTessBaseAPI(path=trained, lang="ben+eng", psm=3) as engine:
                    engine.SetImage(bitmap.to_pil())
                    return engine.GetUTF8Text(), engine.MeanTextConf()
            with tempfile.TemporaryDirectory(prefix="elakar-ocr-") as temporary:
                image = Path(temporary) / "page.png"
                bitmap.to_pil().save(image)
                result = subprocess.run(
                    [sources.executable, str(image), "stdout", "-l", "ben+eng", "--psm", "3", "tsv"],
                    check=True,
                    capture_output=True,
                    timeout=35,
                    encoding="utf-8",
                )
        finally:
            bitmap.close()
    finally:
        page.close()
    lines: dict[tuple[str, ...], list[str]] = {}
    confidence: list[float] = []
    for row in result.stdout.splitlines()[1:]:
        cells = row.split("\t", 11)
        if len(cells) != 12 or not cells[11].strip():
            continue
        confidence.append(float(cells[10]))
        lines.setdefault(tuple(cells[1:5]), []).append(cells[11].strip())
    return "\n".join(" ".join(words) for words in lines.values()), (
        round(sum(confidence) / len(confidence)) if confidence else None
    )


def document_path(root: Path, file: Payload) -> Path:
    path = root / (str(UUID(file["id"])) + ".pdf")
    # Already queued December 12 jobs can still be executed after an upgrade.
    if "content" in file and not path.exists():
        root.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=root, delete=False) as output:
            temporary = Path(output.name)
            try:
                content = file["content"]
                for offset in range(0, len(content), 256 * 1024):
                    output.write(base64.b64decode(content[offset : offset + 256 * 1024], validate=True))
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


def read_page(reader, render, index, sources: PdfSources):
    try:
        page = reader.pages[index]
        native = (page.extract_text(extraction_mode="layout") or "").strip()
        images = has_images(page)
    except Exception:
        native, images = "", True
    if native and not images and has_math(native) and not conceptual_text(native):
        return {
            "page": index + 1,
            "method": "text",
            "confidence": None,
            "text": native,
            "concept": "",
            "warning": "mathematical_content",
            "visionNeeded": False,
            "state": "excluded",
        }
    reliable = usable(native)
    mixed = reliable and images
    method, text, confidence, warning = "text", native, None, None
    if mixed or not reliable:
        try:
            scanned, confidence = ocr_page(render(), index, sources)
            method = "mixed" if mixed else "ocr"
            text = combine(native, scanned) if mixed else scanned.strip()
            if confidence is None or confidence < 75:
                warning = "review_ocr"
        except (
            OSError,
            subprocess.SubprocessError,
            RuntimeError,
            ValueError,
            ZeroDivisionError,
            pdfium.PdfiumError,
        ):
            warning = "ocr_unavailable"
    concept = conceptual_text(text)
    excluded = bool(text.strip() and not concept and has_math(text))
    visual = bool(re.search(r"\b(?:fig(?:ure)?\.?|diagram|schematic|table)\b|চিত্র|সারণি|ছক", concept, re.I))
    needs_vision = not excluded and (bool(warning) or not usable(text) or visual or (images and reliable))
    return {
        "page": index + 1,
        "method": method,
        "confidence": confidence,
        "text": text,
        "concept": concept,
        "warning": warning,
        "visionNeeded": needs_vision,
        "state": "excluded" if excluded else "review" if needs_vision else "extracted",
        **({"warning": "mathematical_content"} if excluded else {}),
    }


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
        regions = ((0, 0, 0.54, 0.54), (0.46, 0, 1, 0.54), (0, 0.46, 0.54, 1), (0.46, 0.46, 1, 1))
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
