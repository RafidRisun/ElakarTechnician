"""Read process configuration at startup, never at import time."""

import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path


@dataclass(frozen=True, slots=True)
class Settings:
    database_url: str = field(repr=False)
    service_token: str = field(repr=False)
    source_directory: Path
    daily_limit: int
    minute_limit: int
    gemini_key: str = field(default="", repr=False)
    chat_model: str = "gemini-3.1-flash-lite"
    embedding_model: str = "gemini-embedding-2"
    vector_search: bool = True
    assessments: bool = False
    listen_host: str = "127.0.0.1"
    tesseract: str = "tesseract"
    tessdata: str | None = None

    @classmethod
    def from_env(cls, environ: Mapping[str, str] | None = None) -> "Settings":
        env = os.environ if environ is None else environ

        def limit(key: str, minimum: int) -> int:
            value = env.get(key, "")
            if not value.isdecimal() or int(value) < minimum:
                raise ValueError(f"{key} must be at least {minimum}.")
            return int(value)

        if len(env.get("AI_SERVICE_TOKEN", "")) < 24:
            raise ValueError("AI_SERVICE_TOKEN must contain at least 24 characters.")
        if not env.get("AI_DATABASE_URL"):
            raise ValueError("Missing AI_DATABASE_URL.")
        directory = Path(env.get("AI_SOURCE_DIRECTORY", ""))
        if not directory.is_absolute() or not directory.is_dir():
            raise ValueError("AI_SOURCE_DIRECTORY must be an existing absolute directory.")
        vector_search = env.get("AI_VECTOR_SEARCH", "1")
        if vector_search not in {"0", "1"}:
            raise ValueError("AI_VECTOR_SEARCH must be 0 or 1.")
        return cls(
            database_url=env["AI_DATABASE_URL"],
            service_token=env["AI_SERVICE_TOKEN"],
            source_directory=directory,
            daily_limit=limit("AI_DAILY_CALL_LIMIT", 3),
            minute_limit=limit("AI_MINUTE_CALL_LIMIT", 1),
            gemini_key=env.get("GEMINI_API_KEY", "").strip(),
            chat_model=env.get("AI_GEMINI_MODEL", "gemini-3.1-flash-lite"),
            embedding_model=env.get("AI_EMBEDDING_MODEL", "gemini-embedding-2"),
            vector_search=vector_search == "1",
            assessments=env.get("AI_ALLOW_ASSESSMENTS") == "1",
            listen_host=env.get("AI_LISTEN_HOST", "127.0.0.1"),
            tesseract=env.get("AI_TESSERACT", "tesseract"),
            tessdata=env.get("AI_TESSDATA") or None,
        )
