"""Interactive and background jobs share one exception and retry policy."""

import unittest
from unittest.mock import Mock

from elakar_learning.application.processor import JobProcessor
from elakar_learning.domain.operations import Busy, IndexPending, LeaseLost


class JobTests(unittest.TestCase):
    def setUp(self):
        self.jobs = Mock()
        self.quota = Mock()
        self.model = Mock()
        self.retrieval = Mock()
        self.processor = JobProcessor(self.jobs, self.quota, self.model, Mock(), self.retrieval)

    def test_index_wait_never_generates_or_debits_quota(self):
        job = {"kind": "generate", "payload": {}, "attempts": 1}
        self.retrieval.retrieve.side_effect = IndexPending
        self.processor.process(job)
        self.quota.reserve_call.assert_not_called()
        self.model.structured.assert_not_called()
        self.jobs.defer.assert_called_once_with(job, delay=5)

    def test_transient_failure_is_bounded_and_bad_data_is_terminal(self):
        for failure, attempt, retry in (
            (TimeoutError(), 1, True),
            (TimeoutError(), 3, False),
            (ValueError("malformed"), 1, False),
        ):
            with self.subTest(error=failure, attempt=attempt):
                self.jobs.reset_mock()
                job = {"kind": "index", "payload": {}, "attempts": attempt}
                self.retrieval.index.side_effect = failure
                self.processor.process(job)
                if retry:
                    self.jobs.defer.assert_called_once_with(job, delay=10, counted=True)
                    self.jobs.finish.assert_not_called()
                else:
                    self.jobs.finish.assert_called_once_with(job, "failed", {"code": "operation_failed"})
                    self.jobs.defer.assert_not_called()

    def test_expired_lease_does_not_write_or_reschedule(self):
        self.retrieval.index.side_effect = LeaseLost
        self.processor.process({"kind": "index", "payload": {}})
        self.jobs.finish.assert_not_called()
        self.jobs.defer.assert_not_called()

    def test_quota_wait_keeps_original_operation(self):
        job = {"kind": "index", "payload": {}}
        self.retrieval.index.side_effect = Busy(42)
        with self.assertRaises(Busy):
            self.processor.process(job)
        self.jobs.defer.assert_called_once_with(job, delay=42, quota=True)
        self.jobs.finish.assert_not_called()

    def test_incompatible_attempt_does_not_call_new_model(self):
        job = {"kind": "grade", "payload": {"version": {"model": "previous", "promptVersion": "old"}}}
        self.processor.process(job)
        self.quota.reserve_call.assert_not_called()
        self.model.structured.assert_not_called()
        self.jobs.finish.assert_called_once_with(job, "failed", {"code": "operation_failed"})
