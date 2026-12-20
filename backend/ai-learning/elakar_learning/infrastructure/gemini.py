"""Google SDK and LangChain adapter. Translate provider quota signals at the boundary."""

import base64
import json
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime

from ..domain.operations import DIMENSIONS, PROMPT_VERSION, Busy
from ..domain.schemas import Draft


def upstream_quota(error):
    while error is not None:
        response = getattr(error, "response", None)
        if (
            getattr(error, "code", None) == 429
            or getattr(error, "status_code", None) == 429
            or (response is not None and response.status_code == 429)
        ):
            value = response.headers.get("retry-after", "60") if response is not None else "60"
            try:
                seconds = (
                    int(value)
                    if value.isdigit()
                    else (parsedate_to_datetime(value) - datetime.now(UTC)).total_seconds()
                )
                return max(1, min(86400, seconds))
            except (TypeError, ValueError, OverflowError):
                return 60
        error = error.__cause__
    return None


@contextmanager
def translate_quota():
    try:
        yield
    except Exception as error:
        if (delay := upstream_quota(error)) is not None:
            raise Busy(delay) from error
        raise


@dataclass(slots=True)
class Gemini:
    api_key: str = field(repr=False)
    chat_name: str
    embed_name: str

    def structured(self, schema, instructions, data):
        return self._invoke(schema, instructions, json.dumps(data, ensure_ascii=False))

    def visual(self, schema, instructions, path, data):
        return self._invoke(
            schema,
            instructions,
            [
                {"type": "text", "text": json.dumps(data, ensure_ascii=False)},
                {
                    "type": "file",
                    "base64": base64.b64encode(path.read_bytes()).decode("ascii"),
                    "mime_type": "application/pdf",
                },
            ],
        )

    @translate_quota()
    def _invoke(self, schema, instructions, content):
        import langsmith
        from langchain_core.messages import HumanMessage, SystemMessage
        from langchain_google_genai import ChatGoogleGenerativeAI

        model = ChatGoogleGenerativeAI(
            model=self.chat_name,
            api_key=self.api_key,
            vertexai=False,
            temperature=0.2,
            timeout=420 if schema is Draft else 55,
            max_retries=0,
        )
        with langsmith.tracing_context(enabled=False):
            return model.with_structured_output(schema, method="json_schema").invoke(
                [
                    SystemMessage(content=f"Elakar prompt {PROMPT_VERSION}. {instructions}"),
                    HumanMessage(content=content),
                ]
            )

    @translate_quota()
    def embeddings(self, texts):
        from google import genai
        from google.genai import types

        # Embedding 2 requires the retrieval instruction in the input. The
        # LangChain embedding wrapper adds an unsupported task_type by default.
        # One Content per passage prevents a whole batch becoming one vector.
        contents = [types.Content(parts=[types.Part.from_text(text=text)]) for text in texts]
        options = types.HttpOptions(timeout=15000, retry_options=types.HttpRetryOptions(attempts=1))
        with genai.Client(api_key=self.api_key, vertexai=False, http_options=options) as client:
            response = client.models.embed_content(
                model=self.embed_name,
                contents=contents,
                config=types.EmbedContentConfig(output_dimensionality=DIMENSIONS),
            )
        return [item.values for item in response.embeddings or []]
