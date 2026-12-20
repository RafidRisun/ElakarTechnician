"""Exercise startup guards and entry points without sockets or external services."""

import unittest
from dataclasses import replace
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from elakar_learning.cli import main
from elakar_learning.config import Settings


class StartupTests(unittest.TestCase):
    def setUp(self):
        self.settings = Settings(
            database_url="postgresql://fixture.invalid/test",
            service_token="fixture-" * 4,
            source_directory=Path.cwd(),
            daily_limit=10,
            minute_limit=2,
            gemini_key="fixture",
        )
        self.load = self.enterContext(patch.object(Settings, "from_env", return_value=self.settings))
        self.build = self.enterContext(patch("elakar_learning.cli.build_service"))
        self.service = self.build.return_value

    def test_bad_configuration_stops_before_connecting(self):
        self.load.side_effect = ValueError("Missing AI_DATABASE_URL.")
        with self.assertRaisesRegex(SystemExit, "AI_DATABASE_URL"):
            main(["worker"])
        self.build.assert_not_called()

    def test_check_runs_the_local_probes_without_starting_a_process(self):
        with patch("sys.stdout", new_callable=StringIO) as output:
            main(["check"])
        self.build.assert_called_once_with(self.settings, check_ocr=True)
        self.service.health.assert_called_once_with()
        self.assertEqual(output.getvalue().strip(), "configured")

    def test_check_reports_missing_key_but_servers_cannot_start(self):
        self.load.return_value = replace(self.settings, gemini_key="")
        with patch("sys.stdout", new_callable=StringIO) as output:
            main(["check"])
        self.assertEqual(output.getvalue().strip(), "missing-key")
        for mode in ("serve", "worker"):
            with self.subTest(mode=mode), self.assertRaisesRegex(SystemExit, "GEMINI_API_KEY"):
                main([mode])

    def test_serve_uses_private_app_and_explicit_port(self):
        with patch("elakar_learning.api.app.create_app") as create, patch("uvicorn.run") as run:
            main(["serve", "--port", "8123"])
        create.assert_called_once_with(self.service, self.settings.service_token)
        run.assert_called_once_with(
            create.return_value, host="127.0.0.1", port=8123, access_log=False, proxy_headers=False
        )

    def test_worker_uses_the_shared_service(self):
        with patch("elakar_learning.worker.run_worker") as worker:
            main(["worker"])
        worker.assert_called_once_with(self.service)
