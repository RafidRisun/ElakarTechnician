"""Structured model results. These field names are part of the stored quiz and draft formats."""

from typing import Literal

from pydantic import BaseModel, Field


class Text(BaseModel):
    en: str = Field(min_length=1, max_length=800)
    bn: str = Field(min_length=1, max_length=800)


class Question(BaseModel):
    text: Text
    objective: str = Field(min_length=1, max_length=240)
    rubric: str = Field(min_length=1, max_length=1600)
    evidence: list[int] = Field(min_length=1, max_length=12)


class Questions(BaseModel):
    questions: list[Question] = Field(min_length=5, max_length=5)


class Grade(BaseModel):
    credit: bool
    reason: Text
    block: int


class Grades(BaseModel):
    grades: list[Grade] = Field(min_length=5, max_length=5)


class Citation(BaseModel):
    documentId: str
    page: int


class Block(BaseModel):
    type: Literal["heading", "paragraph", "list", "table"]
    level: Literal[2, 3] | None = None
    text: str | None = None
    textBn: str | None = None
    items: list[str] | None = None
    itemsBn: list[str] | None = None
    headers: list[str] | None = None
    headersBn: list[str] | None = None
    rows: list[list[str]] | None = None
    rowsBn: list[list[str]] | None = None
    sources: list[Citation] = Field(min_length=1, max_length=30)


class DraftLesson(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    titleBn: str = Field(min_length=1, max_length=500)
    blocks: list[Block] = Field(min_length=1, max_length=200)


class Draft(BaseModel):
    sufficient: bool
    notes: Text
    lessons: list[DraftLesson] = Field(max_length=5)


class VisionReading(BaseModel):
    concepts: str = Field(max_length=3000)
    uncertain: bool
    conflict: bool
    mathematicalOnly: bool


class EvidenceNote(BaseModel):
    text: str = Field(min_length=1, max_length=600)
    sources: list[Citation] = Field(min_length=1, max_length=8)


class EvidenceNotes(BaseModel):
    notes: list[EvidenceNote] = Field(max_length=8)
