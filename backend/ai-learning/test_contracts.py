"""Offline PDF parser and structured model contract checks."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageDraw
from pypdf import PdfWriter

import assessment
import sources
from conceptual import conceptual_text, has_math


class FakeModel:
    def __init__(self, result):
        self.result = result
        self.calls = []

    def structured(self, schema, instructions, payload):
        self.calls.append((schema, instructions, payload))
        return self.result


class SourceChecks(unittest.TestCase):
    def test_image_only_scanned_page_uses_bengali_ocr(self):
        image = Image.new("RGB", (450, 250), "white")
        ImageDraw.Draw(image).rectangle((15, 15, 200, 75), outline="black")
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "scan.pdf"
            image.save(path, "PDF")
            fake = "বাংলা পরীক্ষার পাঠ। সংখ্যা ১২৩। এখানে যন্ত্রের পরিচয় ও কাজ নিয়ে আলোচনা আছে।"
            with sources.open_book(path) as document, patch.object(sources, "ocr_page", return_value=(fake, 82)) as ocr:
                result = sources.read_page(document, lambda: object(), 0, "tesseract")
            ocr.assert_called_once()
        self.assertEqual(result["text"], fake)
        self.assertEqual(result["method"], "ocr")
        self.assertEqual(result["state"], "extracted")
        self.assertFalse(result["visionNeeded"])

    def test_ocr_failure_remains_visible_for_visual_review(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "scan.pdf"
            Image.new("RGB", (200, 100), "white").save(path, "PDF")
            with sources.open_book(path) as document, patch.object(sources, "ocr_page", side_effect=OSError):
                result = sources.read_page(document, lambda: object(), 0, "tesseract")
        self.assertEqual(result["page"], 1)
        self.assertEqual(result["state"], "review")
        self.assertEqual(result["warning"], "ocr_unavailable")
        self.assertTrue(result["visionNeeded"])

    def test_corrupt_and_encrypted_sources_fail(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "source.pdf"
            path.write_bytes(b"%PDF-1.7\ninvalid")
            with self.assertRaisesRegex(sources.SourceError, "unreadable_pdf"):
                with sources.open_book(path): pass
            writer = PdfWriter()
            writer.add_blank_page(100, 100)
            writer.encrypt("synthetic")
            writer.write(path)
            with self.assertRaisesRegex(sources.SourceError, "encrypted_or_empty_pdf"):
                with sources.open_book(path): pass

    def test_math_is_excluded_without_banning_citations_or_codes(self):
        self.assertTrue(has_math("V = I × R"))
        self.assertTrue(has_math("২ + ৩"))
        self.assertTrue(has_math("একক রূপান্তর করুন"))
        self.assertTrue(has_math("Compute the current"))
        self.assertFalse(has_math("Page 301. Model TV-42 and lesson ৫."))
        self.assertFalse(has_math("Model 12-34"))
        self.assertEqual(conceptual_text("It identifies the temperature. V = I × R"), "It identifies the temperature.")

    def test_mixed_content_retains_new_rows_without_duplicate_text(self):
        native = "Existing PDF text about the equipment\nTemperature | Purpose"
        ocr = "Existing PDF text about the equipment\nTemperature | Purpose\nচিত্র ৪ · সংখ্যা ১২৩"
        self.assertEqual(sources.combine(native, ocr), native + "\nচিত্র ৪ · সংখ্যা ১২৩")


class AssessmentChecks(unittest.TestCase):
    def setUp(self):
        self.evidence = [{"index": 3, "block": {"text": "A fully synthetic lesson for testing."}}]
        self.questions = [{"text": {"en": f"Question {i}", "bn": f"প্রশ্ন {i}"},
                           "objective": f"Objective {i}", "rubric": "Fixture rubric", "evidence": [3]}
                          for i in range(5)]
        self.payload = {"title": "Fixture", "titleBn": "পরীক্ষা"}

    def test_one_model_call_and_frozen_valid_evidence(self):
        model = FakeModel({"questions": self.questions})
        self.assertEqual(assessment.generate(model, self.payload, self.evidence), self.questions)
        self.assertEqual(len(model.calls), 1)
        self.assertEqual(model.calls[0][2]["evidence"], self.evidence)

    def test_duplicate_or_out_of_scope_question_is_rejected(self):
        self.questions[4]["text"] = self.questions[0]["text"]
        with self.assertRaisesRegex(ValueError, "duplicate_questions"):
            assessment.generate(FakeModel({"questions": self.questions}), self.payload, self.evidence)
        self.questions[4]["text"] = {"en": "Unique question", "bn": "আলাদা প্রশ্ন"}
        self.questions[4]["evidence"] = [4]
        with self.assertRaisesRegex(ValueError, "invalid_citations"):
            assessment.generate(FakeModel({"questions": self.questions}), self.payload, self.evidence)

    def test_grade_is_one_call_and_rejects_invalid_references_and_private_replies(self):
        grades = [{"credit": i != 4, "reason": {"en": "Fixture", "bn": "পরীক্ষা"}, "block": 3}
                  for i in range(5)]
        model = FakeModel({"grades": grades})
        payload = {"questions": self.questions, "replies": ["Relevant", "আংশিক", "Thanda", "Close", "Contradiction"],
                   "evidence": self.evidence}
        self.assertEqual(assessment.grade(model, payload), grades)
        self.assertEqual(len(model.calls), 1)
        grades[-1]["block"] = 4
        with self.assertRaisesRegex(ValueError, "invalid_citations"):
            assessment.grade(model, payload)
        payload["replies"][-1] = "০১৭০০০০০০১২"
        with self.assertRaisesRegex(ValueError, "private_or_invalid_reply"):
            assessment.grade(model, payload)


    def test_questions_rubrics_and_feedback_reject_math(self):
        for field in ("objective", "rubric"):
            copy = [dict(question) for question in self.questions]
            copy[0][field] = "V = I × R"
            with self.assertRaisesRegex(ValueError, "mathematical_content"):
                assessment.generate(FakeModel({"questions": copy}), self.payload, self.evidence)
        self.questions[0]["text"] = {"en": "What does the meter identify?", "bn": "কত মান হবে: ২ + ৩"}
        with self.assertRaisesRegex(ValueError, "mathematical_content"):
            assessment.generate(FakeModel({"questions": self.questions}), self.payload, self.evidence)
        grades = [{"credit": True, "reason": {"en": "Work out the reading", "bn": "পরীক্ষা"}, "block": 3}] * 5
        with self.assertRaisesRegex(ValueError, "mathematical_content"):
            assessment.grade(FakeModel({"grades": grades}), {
                "questions": self.questions, "replies": ["A conceptual reply"] * 5, "evidence": self.evidence,
            })


if __name__ == "__main__":
    unittest.main()
