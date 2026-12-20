"""Enforce package boundaries without a separate architecture-test dependency."""

import ast
import sys
import unittest
from importlib.util import resolve_name
from pathlib import Path

import elakar_learning


def dependencies(file, package):
    for node in ast.walk(ast.parse(file.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            yield from (alias.name for alias in node.names)
        if isinstance(node, ast.ImportFrom):
            base = resolve_name("." * node.level + (node.module or ""), package)
            yield from (f"{base}.{alias.name}" for alias in node.names)


class BoundaryTests(unittest.TestCase):
    def test_only_bootstrap_wires_infrastructure_to_the_workflows(self):
        package = Path(elakar_learning.__file__).parent
        allowed = {
            "domain": {"domain"},
            "application": {"application", "domain"},
            "infrastructure": {"infrastructure", "domain", "application.ports"},
            "api": {"api", "application", "domain"},
            "worker": {"application", "domain"},
        }
        for file in package.rglob("*.py"):
            relative = file.relative_to(package).with_suffix("")
            layer = relative.parts[0]
            if layer not in allowed:
                continue
            parent = ".".join(["elakar_learning", *relative.parts[:-1]])
            for name in dependencies(file, parent):
                with self.subTest(file=str(relative), dependency=name):
                    if name.startswith("elakar_learning."):
                        target = name.removeprefix("elakar_learning.")
                        self.assertTrue(
                            any(
                                target == prefix or target.startswith(prefix + ".")
                                for prefix in allowed[layer]
                            ),
                            name,
                        )
                    elif layer in {"domain", "application", "worker"}:
                        self.assertIn(name.split(".")[0], sys.stdlib_module_names | {"pydantic"})
                    elif layer == "api":
                        self.assertIn(name.split(".")[0], sys.stdlib_module_names | {"fastapi"})

    def test_environment_is_read_only_by_configuration(self):
        root = Path(elakar_learning.__file__).parent
        for file in root.rglob("*.py"):
            if file.name != "config.py":
                with self.subTest(file=file.name):
                    self.assertNotRegex(file.read_text(encoding="utf-8"), r"\b(?:environ|getenv)\b")
