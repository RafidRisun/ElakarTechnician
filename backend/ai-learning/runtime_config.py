"""Validate the private environment shared by the learning service and worker."""
import os
from pathlib import Path
import shutil
import subprocess


def validate():
    if len(os.environ.get("AI_SERVICE_TOKEN", "")) < 24:
        raise SystemExit("AI_SERVICE_TOKEN must contain at least 24 characters.")
    if not os.environ.get("AI_DATABASE_URL"):
        raise SystemExit("Missing AI_DATABASE_URL.")
    directory = Path(os.environ.get("AI_SOURCE_DIRECTORY", ""))
    if not directory.is_absolute() or not directory.is_dir():
        raise SystemExit("AI_SOURCE_DIRECTORY must be an existing absolute directory.")
    for key, minimum in (("AI_MINUTE_CALL_LIMIT", 1), ("AI_DAILY_CALL_LIMIT", 3)):
        value = os.environ.get(key, "")
        if not value.isdecimal() or int(value) < minimum:
            raise SystemExit(f"{key} must be at least {minimum}.")
    if os.environ.get("AI_VECTOR_SEARCH", "1") not in {"0", "1"}:
        raise SystemExit("AI_VECTOR_SEARCH must be 0 or 1.")
    if trained := os.environ.get("AI_TESSDATA"):
        from tesserocr import PyTessBaseAPI
        with PyTessBaseAPI(path=trained, lang="ben+eng", psm=3):
            pass
    else:
        engine = shutil.which(os.environ.get("AI_TESSERACT", "tesseract"))
        if not engine or not {"ben", "eng"}.issubset(
                subprocess.check_output([engine, "--list-langs"], text=True, timeout=15).split()):
            raise SystemExit("Install Tesseract and the ben and eng language packs.")
    return bool(os.environ.get("GEMINI_API_KEY", "").strip())
