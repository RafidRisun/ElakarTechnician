"""Entry point for the service, worker and offline configuration probe."""

import argparse
from collections.abc import Sequence

from .bootstrap import build_service
from .config import Settings


def main(argv: Sequence[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="elakar-learning")
    parser.add_argument("mode", choices=("serve", "worker", "check"))
    parser.add_argument("--port", type=int, default=8910)
    args = parser.parse_args(argv)
    try:
        settings = Settings.from_env()
    except ValueError as error:
        raise SystemExit(str(error)) from error
    service = build_service(settings, check_ocr=True)
    service.health()
    if args.mode == "check":
        print("configured" if settings.gemini_key else "missing-key")
        return
    if not settings.gemini_key:
        raise SystemExit("Set GEMINI_API_KEY before starting AI services.")
    if args.mode == "worker":
        from .worker import run_worker

        run_worker(service)
    else:
        import uvicorn

        from .api.app import create_app

        uvicorn.run(
            create_app(service, settings.service_token),
            host=settings.listen_host,
            port=args.port,
            access_log=False,
            proxy_headers=False,
        )
