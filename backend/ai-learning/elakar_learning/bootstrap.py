"""Build the runtime once per process. Tests can supply a deterministic model."""

from .application.imports import BookImporter
from .application.ports import Model
from .application.processor import JobProcessor
from .application.retrieval import LessonRetrieval
from .application.service import LearningService
from .config import Settings
from .infrastructure.gemini import Gemini
from .infrastructure.pdf import PdfSources
from .infrastructure.postgres.database import Database
from .infrastructure.postgres.documents import DocumentRepository
from .infrastructure.postgres.operations import OperationRepository
from .infrastructure.postgres.quota import QuotaRepository
from .infrastructure.postgres.vectors import VectorRepository


def build_service(
    settings: Settings, *, model: Model | None = None, check_ocr: bool = False
) -> LearningService:
    database = Database(settings.database_url)
    operations = OperationRepository(database, settings.vector_search)
    documents = DocumentRepository(database, operations)
    quota = QuotaRepository(database, settings.daily_limit, settings.minute_limit)
    sources = PdfSources(settings.source_directory, settings.tesseract, settings.tessdata)
    if check_ocr:
        sources.check_ocr()
    if model is None:
        model = Gemini(settings.gemini_key, settings.chat_model, settings.embedding_model)
    retrieval = LessonRetrieval(model, VectorRepository(database), operations, settings.vector_search)
    importer = BookImporter(sources, model, documents, operations, quota)
    processor = JobProcessor(operations, quota, model, importer, retrieval)
    return LearningService(operations, documents, processor, settings.source_directory, settings.assessments)
