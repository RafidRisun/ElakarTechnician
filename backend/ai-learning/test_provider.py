"""Exercise real LangChain/Google serialization without a key or a network call."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from google.genai import types
from google.genai.models import Models
from pypdf import PdfWriter

import assessment


class ProviderContracts(unittest.TestCase):
    @patch.dict(os.environ, {"GEMINI_API_KEY": "offline-test", "LANGSMITH_TRACING": "false"})
    def test_vision_and_structured_generation(self):
        model = assessment.Gemini()
        response = types.GenerateContentResponse(candidates=[types.Candidate(
            content=types.Content(role="model", parts=[types.Part.from_text(
                text='{"concepts":"A diagram","uncertain":false,"conflict":false,"mathematicalOnly":false}'
            )]), finish_reason=types.FinishReason.STOP)])
        with tempfile.TemporaryDirectory() as folder, patch.object(
                Models, "generate_content", return_value=response) as request:
            path = Path(folder) / "source.pdf"
            writer = PdfWriter()
            writer.add_blank_page(144, 144)
            writer.write(path)
            result = model.visual(assessment.VisionReading, "Read this scan.", path, {"originalPage": 4})
            self.assertEqual(result.concepts, "A diagram")
            request.assert_called_once()
            kwargs = request.call_args.kwargs
            data = kwargs["contents"][0].parts[-1].inline_data
            self.assertEqual(data.mime_type, "application/pdf")
            self.assertEqual(data.data, path.read_bytes())
            self.assertEqual(kwargs["config"].response_mime_type, "application/json")

    @patch.dict(os.environ, {"GEMINI_API_KEY": "offline-test", "LANGSMITH_TRACING": "false"})
    def test_embeddings(self):
        response = types.EmbedContentResponse(embeddings=[
            types.ContentEmbedding(values=[value] * 768) for value in (1.0, 2.0)])
        with patch.object(Models, "embed_content", return_value=response) as request:
            texts = ["প্রথম অংশ", "Second passage"]
            result = assessment.Gemini().embeddings(texts)
            request.assert_called_once()
            self.assertEqual([row[0] for row in result], [1.0, 2.0])
            args = request.call_args.kwargs
            self.assertEqual([entry.parts[0].text for entry in args["contents"]], texts)
            self.assertEqual(args["config"].output_dimensionality, 768)
            self.assertIsNone(args["config"].task_type)
