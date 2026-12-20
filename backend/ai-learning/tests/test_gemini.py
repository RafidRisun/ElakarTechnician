"""Exercise real LangChain/Google serialization without a key or a network call."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from google.genai import types
from google.genai.models import Models
from pypdf import PdfWriter

from elakar_learning.domain.operations import Busy
from elakar_learning.domain.schemas import VisionReading
from elakar_learning.infrastructure.gemini import Gemini, translate_quota


class ProviderContracts(unittest.TestCase):
    def test_vision_and_structured_generation(self):
        model = Gemini("offline-test", "gemini-3.1-flash-lite", "gemini-embedding-2")
        response = types.GenerateContentResponse(
            candidates=[
                types.Candidate(
                    content=types.Content(
                        role="model",
                        parts=[
                            types.Part.from_text(
                                text='{"concepts":"A diagram","uncertain":false,"conflict":false,"mathematicalOnly":false}'
                            )
                        ],
                    ),
                    finish_reason=types.FinishReason.STOP,
                )
            ]
        )
        with (
            tempfile.TemporaryDirectory() as folder,
            patch.object(Models, "generate_content", return_value=response) as request,
        ):
            path = Path(folder) / "source.pdf"
            writer = PdfWriter()
            writer.add_blank_page(144, 144)
            writer.write(path)
            result = model.visual(VisionReading, "Read this scan.", path, {"originalPage": 4})
            self.assertEqual(result.concepts, "A diagram")
            request.assert_called_once()
            kwargs = request.call_args.kwargs
            data = kwargs["contents"][0].parts[-1].inline_data
            self.assertEqual(data.mime_type, "application/pdf")
            self.assertEqual(data.data, path.read_bytes())
            self.assertEqual(kwargs["config"].response_mime_type, "application/json")

    def test_embeddings(self):
        response = types.EmbedContentResponse(
            embeddings=[types.ContentEmbedding(values=[value] * 768) for value in (1.0, 2.0)]
        )
        with patch.object(Models, "embed_content", return_value=response) as request:
            texts = ["প্রথম অংশ", "Second passage"]
            result = Gemini("offline-test", "gemini-3.1-flash-lite", "gemini-embedding-2").embeddings(texts)
            request.assert_called_once()
            self.assertEqual([row[0] for row in result], [1.0, 2.0])
            args = request.call_args.kwargs
            self.assertEqual([entry.parts[0].text for entry in args["contents"]], texts)
            self.assertEqual(args["config"].output_dimensionality, 768)
            self.assertIsNone(args["config"].task_type)

    def test_quota_wait_survives_provider_exception_wrapping(self):
        class ProviderError(Exception):
            code = 429

        with self.assertRaises(Busy) as quota, translate_quota():
            raise RuntimeError("sdk failure") from ProviderError()
        self.assertEqual(quota.exception.delay, 60)

    def test_retry_after_is_bounded(self):
        from types import SimpleNamespace

        for header, expected in (("0", 1), ("2", 2), ("100000", 86400), ("bad", 60)):
            error = RuntimeError()
            error.response = SimpleNamespace(status_code=429, headers={"retry-after": header})
            with self.assertRaises(Busy) as quota, translate_quota():
                raise error
            self.assertEqual(quota.exception.delay, expected)
