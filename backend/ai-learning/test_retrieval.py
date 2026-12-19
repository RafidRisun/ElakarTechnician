"""Offline checks for grounded generation and worker recovery."""
import unittest
from unittest.mock import Mock, patch

import retrieval
import service
import store


class RetrievalTests(unittest.TestCase):
    def test_long_blocks_keep_their_identity_and_bilingual_sources(self):
        block = {"textBn": "ক" * 2400, "text": "Purpose",
                 "sources": [{"documentId": "sample", "page": 41}]}
        lesson = {"id": "shared", "title": "Tools", "titleBn": "সরঞ্জাম", "blocks": [block]}
        rows = list(retrieval.passages([lesson]))
        self.assertEqual([(row[2], row[3]) for row in rows],
                         [("bn", 0), ("bn", 1), ("bn", 2), ("en", 0)])
        for row in rows:
            self.assertEqual(row[0:2], ("shared", 0))
            self.assertEqual(row[4].obj, block["sources"])
            self.assertEqual(row[5], retrieval.fingerprint(block))
        self.assertIn("সরঞ্জাম", rows[0][-1])
        self.assertIn("Tools", rows[-1][-1])

    def test_reject_bad_batches_before_writing(self):
        for response in ([], [[0.0] * 768], [[1.0] * 769], [[float("inf")] * 768]):
            with self.subTest(size=len(response)):
                model = Mock()
                model.embeddings.return_value = response
                with self.assertRaisesRegex(ValueError, "invalid_embedding"):
                    retrieval.checked_embeddings(model, ["evidence"])

    def test_index_wait_never_generates_or_debits_quota(self):
        job = {"kind": "generate", "payload": {}, "attempts": 1}
        with patch.object(service.assessment, "Gemini") as model, \
                patch.object(retrieval, "retrieve", side_effect=retrieval.IndexPending), \
                patch.object(store, "reserve_call") as reserve, patch.object(store, "defer") as defer:
            service.process(job)
            reserve.assert_not_called()
            model.return_value.structured.assert_not_called()
            defer.assert_called_once_with(job, delay=5)

    def test_transient_failure_is_bounded_and_bad_data_is_terminal(self):
        for failure, attempt, retry in ((TimeoutError(), 1, True), (TimeoutError(), 3, False),
                                        (ValueError("malformed"), 1, False)):
            job = {"kind": "index", "attempts": attempt}
            with patch.object(service.assessment, "Gemini"), patch.object(retrieval, "index", side_effect=failure), \
                    patch.object(store, "defer") as defer, patch.object(store, "finish") as finish:
                service.process(job)
                if retry:
                    defer.assert_called_once_with(job, delay=10, counted=True)
                    finish.assert_not_called()
                else:
                    finish.assert_called_once_with(job, "failed", {"code": "operation_failed"})
                    defer.assert_not_called()
