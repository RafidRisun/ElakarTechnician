"""Quiz contracts on synthetic bilingual evidence."""

import unittest

from elakar_learning.application import assessments


class FakeModel:
    def __init__(self, result):
        self.result = result
        self.calls = []

    def structured(self, schema, instructions, payload):
        self.calls.append((schema, instructions, payload))
        return self.result


class AssessmentChecks(unittest.TestCase):
    def setUp(self):
        self.evidence = [{"index": 3, "block": {"text": "A fully synthetic lesson for testing."}}]
        self.questions = [
            {
                "text": {"en": f"Question {i}", "bn": f"প্রশ্ন {i}"},
                "objective": f"Objective {i}",
                "rubric": "Fixture rubric",
                "evidence": [3],
            }
            for i in range(5)
        ]
        self.payload = {"title": "Fixture", "titleBn": "পরীক্ষা"}

    def test_one_model_call_and_frozen_valid_evidence(self):
        model = FakeModel({"questions": self.questions})
        self.assertEqual(assessments.generate(model, self.payload, self.evidence), self.questions)
        self.assertEqual(len(model.calls), 1)
        self.assertEqual(model.calls[0][2]["evidence"], self.evidence)

    def test_duplicate_or_out_of_scope_question_is_rejected(self):
        self.questions[4]["text"] = self.questions[0]["text"]
        with self.assertRaisesRegex(ValueError, "duplicate_questions"):
            assessments.generate(FakeModel({"questions": self.questions}), self.payload, self.evidence)
        self.questions[4]["text"] = {"en": "Unique question", "bn": "আলাদা প্রশ্ন"}
        self.questions[4]["evidence"] = [4]
        with self.assertRaisesRegex(ValueError, "invalid_citations"):
            assessments.generate(FakeModel({"questions": self.questions}), self.payload, self.evidence)

    def test_grade_is_one_call_and_rejects_invalid_references_and_private_replies(self):
        grades = [
            {"credit": i != 4, "reason": {"en": "Fixture", "bn": "পরীক্ষা"}, "block": 3} for i in range(5)
        ]
        model = FakeModel({"grades": grades})
        payload = {
            "questions": self.questions,
            "replies": ["Relevant", "আংশিক", "Thanda", "Close", "Contradiction"],
            "evidence": self.evidence,
        }
        self.assertEqual(assessments.grade(model, payload), grades)
        self.assertEqual(len(model.calls), 1)
        grades[-1]["block"] = 4
        with self.assertRaisesRegex(ValueError, "invalid_citations"):
            assessments.grade(model, payload)
        payload["replies"][-1] = "০১৭০০০০০০১২"
        with self.assertRaisesRegex(ValueError, "private_or_invalid_reply"):
            assessments.grade(model, payload)

    def test_questions_rubrics_and_feedback_reject_math(self):
        for field in ("objective", "rubric"):
            copy = [dict(question) for question in self.questions]
            copy[0][field] = "V = I × R"
            with self.assertRaisesRegex(ValueError, "mathematical_content"):
                assessments.generate(FakeModel({"questions": copy}), self.payload, self.evidence)
        self.questions[0]["text"] = {"en": "What does the meter identify?", "bn": "কত মান হবে: ২ + ৩"}
        with self.assertRaisesRegex(ValueError, "mathematical_content"):
            assessments.generate(FakeModel({"questions": self.questions}), self.payload, self.evidence)
        grades = [{"credit": True, "reason": {"en": "Work out the reading", "bn": "পরীক্ষা"}, "block": 3}] * 5
        with self.assertRaisesRegex(ValueError, "mathematical_content"):
            assessments.grade(
                FakeModel({"grades": grades}),
                {
                    "questions": self.questions,
                    "replies": ["A conceptual reply"] * 5,
                    "evidence": self.evidence,
                },
            )
