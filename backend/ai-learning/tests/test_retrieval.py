"""Offline checks for grounded generation and worker recovery."""

import unittest
from unittest.mock import Mock

from elakar_learning.application import retrieval


class RetrievalTests(unittest.TestCase):
    def test_long_blocks_keep_their_identity_and_bilingual_sources(self):
        block = {"textBn": "ক" * 2400, "text": "Purpose", "sources": [{"documentId": "sample", "page": 41}]}
        lesson = {"id": "shared", "title": "Tools", "titleBn": "সরঞ্জাম", "blocks": [block]}
        rows = list(retrieval.passages([lesson]))
        self.assertEqual(
            [(row.language, row.part) for row in rows], [("bn", 0), ("bn", 1), ("bn", 2), ("en", 0)]
        )
        for row in rows:
            self.assertEqual((row.lesson, row.block), ("shared", 0))
            self.assertEqual(row.sources, block["sources"])
            self.assertEqual(row.digest, retrieval.fingerprint(block))
        self.assertIn("সরঞ্জাম", rows[0].text)
        self.assertIn("Tools", rows[-1].text)

    def test_reject_bad_batches_before_writing(self):
        for response in ([], [[0.0] * 768], [[1.0] * 769], [[float("inf")] * 768]):
            with self.subTest(size=len(response)):
                model = Mock()
                model.embeddings.return_value = response
                with self.assertRaisesRegex(ValueError, "invalid_embedding"):
                    retrieval.checked_embeddings(model, ["evidence"])
