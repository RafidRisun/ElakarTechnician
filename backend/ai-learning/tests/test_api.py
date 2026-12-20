"""The private HTTP contract is independent of a database, a model key and OCR."""

import unittest
from pathlib import Path
from unittest.mock import Mock
from uuid import uuid4

from fastapi.testclient import TestClient

from elakar_learning.api.app import create_app
from elakar_learning.application.service import LearningService
from elakar_learning.domain.operations import Busy, Conflict


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.token = uuid4().hex
        self.auth = {"Authorization": "Bearer " + self.token}
        self.id = uuid4()
        self.document = uuid4()
        self.path = f"/v1/operations/generate/{self.id}"
        self.pages = f"/v1/operations/import/{self.id}/documents/{self.document}/pages"
        self.jobs, self.documents, self.processor = Mock(), Mock(), Mock()
        self.service = LearningService(self.jobs, self.documents, self.processor, Path.cwd(), True)
        self.client = TestClient(create_app(self.service, self.token))
        self.addCleanup(self.client.close)

    def test_health_is_the_only_public_route(self):
        self.jobs.worker_online.return_value = False
        self.assertEqual(
            self.client.get("/health").json(), {"status": "ok", "service": "elakar-learning", "worker": False}
        )
        for path in ("/docs", "/redoc", "/openapi.json"):
            self.assertEqual(self.client.get(path).status_code, 404)
        for path in ("/v1/ready", self.path, self.pages):
            self.assertEqual(self.client.get(path).status_code, 401)
        response = self.client.put(self.path, json={}, headers={"Authorization": "Bearer other"})
        self.assertEqual(response.status_code, 401)
        self.jobs.register.assert_not_called()
        self.jobs.worker_online.return_value = True
        self.assertEqual(self.client.get("/v1/ready", headers=self.auth).json(), {"ready": True})

    def test_background_submission_never_runs_a_model_in_the_request(self):
        self.jobs.status.return_value = {"state": "queued", "result": None}
        for kind in ("import", "index"):
            path = f"/v1/operations/{kind}/{self.id}"
            response = self.client.put(path, headers=self.auth, json={"badge": "safety"})
            self.assertEqual(response.json(), self.jobs.status.return_value)
            self.jobs.register.assert_called_with(self.id, kind, {"badge": "safety"})
        self.jobs.claim.assert_not_called()
        self.processor.process.assert_not_called()

    def test_disabled_assessment_is_rejected_before_registering(self):
        self.service.assessments_enabled = False
        response = self.client.put(self.path, headers=self.auth, json={})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "assessment_disabled"})
        self.jobs.register.assert_not_called()

    def test_error_codes_are_stable(self):
        self.jobs.status.return_value = None
        missing = self.client.get(self.path, headers=self.auth)
        self.assertEqual((missing.status_code, missing.json()["detail"]), (404, "unknown_operation"))
        self.jobs.register.side_effect = Conflict
        conflict = self.client.put(self.path, headers=self.auth, json={})
        self.assertEqual((conflict.status_code, conflict.json()["detail"]), (409, "operation_conflict"))
        self.jobs.register.side_effect = None
        self.jobs.claim.return_value = {"id": self.id}
        self.processor.process.side_effect = Busy
        busy = self.client.put(self.path, headers=self.auth, json={})
        self.assertEqual((busy.status_code, busy.json()["detail"]), (429, "ai_busy"))
        self.assertEqual(
            self.client.get(f"/v1/operations/other/{self.id}", headers=self.auth).status_code, 422
        )

    def test_import_review_keeps_the_existing_pagination_contract(self):
        result = {"pages": [], "nextAfter": None}
        self.documents.review_pages.return_value = result
        self.assertEqual(self.client.get(self.pages + "?after=-1", headers=self.auth).json(), result)
        self.documents.review_pages.assert_called_once_with(self.id, self.document, 0)

    def test_replay_returns_frozen_result_without_second_execution(self):
        job = {"id": self.id}
        self.jobs.claim.side_effect = [job, None]
        self.jobs.status.return_value = {"state": "ready", "result": {"questions": []}}
        for _ in range(2):
            result = self.client.put(self.path, headers=self.auth, json={"lesson": "a"})
            self.assertEqual(result.json(), self.jobs.status.return_value)
        self.processor.process.assert_called_once_with(job)
