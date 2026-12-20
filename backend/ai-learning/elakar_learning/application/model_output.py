"""Validate structured results even when a provider returns an ordinary mapping."""

from typing import Any, TypeVar

from pydantic import BaseModel

from .ports import Model

Output = TypeVar("Output", bound=BaseModel)


def safe_result(model: Model, schema: type[Output], instructions: str, payload: Any) -> Output:
    result = model.structured(schema, instructions, payload)
    return result if isinstance(result, schema) else schema.model_validate(result)
