"""Synthetic PDF parsing and OCR contracts."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageDraw
from pypdf import PdfWriter

from elakar_learning.domain.concepts import conceptual_text, has_math
from elakar_learning.domain.operations import SourceError
from elakar_learning.domain.text import combine
from elakar_learning.infrastructure import pdf


class SourceChecks(unittest.TestCase):
    def test_image_only_scanned_page_uses_bengali_ocr(self):
        image = Image.new("RGB", (450, 250), "white")
        ImageDraw.Draw(image).rectangle((15, 15, 200, 75), outline="black")
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "scan.pdf"
            image.save(path, "PDF")
            fake = "বাংলা পরীক্ষার পাঠ। সংখ্যা ১২৩। এখানে যন্ত্রের পরিচয় ও কাজ নিয়ে আলোচনা আছে।"
            with (
                pdf.open_book(path) as document,
                patch.object(pdf, "ocr_page", return_value=(fake, 82)) as ocr,
            ):
                result = pdf.read_page(document, lambda: object(), 0, pdf.PdfSources(Path(temporary)))
            ocr.assert_called_once()
        self.assertEqual(result["text"], fake)
        self.assertEqual(result["method"], "ocr")
        self.assertEqual(result["state"], "extracted")
        self.assertFalse(result["visionNeeded"])

    def test_ocr_failure_remains_visible_for_visual_review(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "scan.pdf"
            Image.new("RGB", (200, 100), "white").save(path, "PDF")
            with pdf.open_book(path) as document, patch.object(pdf, "ocr_page", side_effect=OSError):
                result = pdf.read_page(document, lambda: object(), 0, pdf.PdfSources(Path(temporary)))
        self.assertEqual(result["page"], 1)
        self.assertEqual(result["state"], "review")
        self.assertEqual(result["warning"], "ocr_unavailable")
        self.assertTrue(result["visionNeeded"])

    def test_corrupt_and_encrypted_sources_fail(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "source.pdf"
            path.write_bytes(b"%PDF-1.7\ninvalid")
            with self.assertRaisesRegex(SourceError, "unreadable_pdf"):
                with pdf.open_book(path):
                    pass
            writer = PdfWriter()
            writer.add_blank_page(100, 100)
            writer.encrypt("synthetic")
            writer.write(path)
            with self.assertRaisesRegex(SourceError, "encrypted_or_empty_pdf"):
                with pdf.open_book(path):
                    pass

    def test_math_is_excluded_without_banning_citations_or_codes(self):
        self.assertTrue(has_math("V = I × R"))
        self.assertTrue(has_math("২ + ৩"))
        self.assertTrue(has_math("একক রূপান্তর করুন"))
        self.assertTrue(has_math("Compute the current"))
        self.assertFalse(has_math("Page 301. Model TV-42 and lesson ৫."))
        self.assertFalse(has_math("Model 12-34"))
        self.assertEqual(
            conceptual_text("It identifies the temperature. V = I × R"), "It identifies the temperature."
        )

    def test_mixed_content_retains_new_rows_without_duplicate_text(self):
        native = "Existing PDF text about the equipment\nTemperature | Purpose"
        ocr = "Existing PDF text about the equipment\nTemperature | Purpose\nচিত্র ৪ · সংখ্যা ১২৩"
        self.assertEqual(combine(native, ocr), native + "\nচিত্র ৪ · সংখ্যা ১২৩")
