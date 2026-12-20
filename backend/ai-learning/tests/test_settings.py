import unittest
from pathlib import Path

from elakar_learning.config import Settings


class SettingsTests(unittest.TestCase):
    def setUp(self):
        self.env = {
            "AI_DATABASE_URL": "postgresql://fixture.invalid/database",
            "AI_SERVICE_TOKEN": "test-service-secret-" * 2,
            "AI_SOURCE_DIRECTORY": str(Path.cwd()),
            "AI_MINUTE_CALL_LIMIT": "5",
            "AI_DAILY_CALL_LIMIT": "50",
            "GEMINI_API_KEY": "test-gemini-secret",
        }

    def test_secrets_do_not_appear_in_repr(self):
        settings = Settings.from_env(self.env)
        self.assertFalse(settings.assessments)
        self.assertTrue(settings.vector_search)
        for key in ("AI_DATABASE_URL", "AI_SERVICE_TOKEN", "GEMINI_API_KEY"):
            self.assertNotIn(self.env[key], repr(settings))

    def test_invalid_configuration_fails_before_io(self):
        for key, value in (
            ("AI_SERVICE_TOKEN", "short"),
            ("AI_DATABASE_URL", ""),
            ("AI_SOURCE_DIRECTORY", "relative"),
            ("AI_VECTOR_SEARCH", "yes"),
            ("AI_DAILY_CALL_LIMIT", "2"),
            ("AI_MINUTE_CALL_LIMIT", "bad"),
        ):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                Settings.from_env({**self.env, key: value})

    def test_runtime_options_are_independent_across_instances(self):
        first = Settings.from_env(self.env)
        second = Settings.from_env({**self.env, "AI_ALLOW_ASSESSMENTS": "1", "AI_VECTOR_SEARCH": "0"})
        self.assertTrue(second.assessments)
        self.assertFalse(second.vector_search)
        self.assertFalse(first.assessments)
        self.assertTrue(first.vector_search)
