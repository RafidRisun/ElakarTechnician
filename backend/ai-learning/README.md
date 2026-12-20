# Elakar Learning

This private Python service runs as two processes. FastAPI receives authenticated requests from the .NET API. A worker imports PDFs and builds the search index. Both processes use the same application code and PostgreSQL operation records. Only .NET manages user access, publishing, attempts, invoices and badges.

## Where to change the code

```text
elakar_learning/
├── api/                 FastAPI factory, authentication and /v1 routes
├── application/         Learning workflows and the interfaces they need
│   ├── service.py       Submission, status, readiness and worker polling
│   ├── processor.py     Job dispatch, retries and completion
│   ├── imports.py       Resumable extraction and draft assembly
│   ├── authoring.py     Page review, summaries and lesson prompts
│   ├── retrieval.py     Bilingual chunking and approved lesson selection
│   ├── assessments.py   Question generation and grading
│   ├── model_output.py  Model response validation
│   └── ports.py         Model, document, operation, quota and vector interfaces
├── domain/              Operation types, model schemas and bilingual content rules
├── infrastructure/
│   ├── gemini.py        LangChain and Google SDK calls, provider quota handling
│   ├── pdf.py           Source verification, rendering and Bengali/English OCR
│   └── postgres/        Operation leases, checkpoints, call budgets and pgvector SQL
├── config.py            Immutable settings read at startup
├── bootstrap.py         Connects the concrete adapters to each workflow
├── cli.py               serve, worker and check commands
└── worker.py            Single-worker lock, heartbeat and polling loop
tests/                   Offline contracts and dependency checks
```

Keep FastAPI and HTTP errors in [api](elakar_learning/api). Workflows depend on the [interfaces](elakar_learning/application/ports.py) and [domain types](elakar_learning/domain/operations.py). Add provider or storage implementations under [infrastructure](elakar_learning/infrastructure) and wire them in [bootstrap.py](elakar_learning/bootstrap.py). The [architecture tests](tests/test_architecture.py) check the import boundaries.

## How a request runs

1. .NET submits an operation with a stable UUID to `PUT /v1/operations/{kind}/{id}`. The [service](elakar_learning/application/service.py) records the payload. Retries with the same ID and content reuse the operation. Reusing an ID for different input returns HTTP 409.
2. The [worker](elakar_learning/worker.py) claims an `import` or `index` job. PDF imports checkpoint pages and draft steps. Indexing replaces vectors only after all embedding batches pass validation. Both use the [job processor](elakar_learning/application/processor.py).
3. The HTTP process can claim `generate` and `grade` immediately. [Retrieval](elakar_learning/application/retrieval.py) scopes the pgvector query to the approved badge, revision, lesson and model. A missing index or mismatched block hash delays generation. Grading uses the question version and evidence saved for that attempt.
4. .NET reads operation status and review pages through the same private API. Only `GET /health` is anonymous. Authenticated `GET /v1/ready` also checks worker presence and the source directory.

See the [system architecture](../../docs/architecture.md#ai-learning-service) for data ownership and deployment boundaries.

## Develop and test

Use Python 3.12 to match the containers. From `backend/ai-learning`, create and activate a virtual environment, then run the following commands. The offline tests require no API key, database or OCR installation.

```sh
python -m venv .venv
. .venv/bin/activate  # In PowerShell use .\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
python -m elakar_learning --help
ruff check .
ruff format --check .
python -m mypy elakar_learning
python -m unittest discover -s tests
```

The installed `elakar-learning` command and `python -m elakar_learning` support the same modes. `check` probes configuration, OCR and database access and reports whether a key is present. It makes no model request. Run `serve` and `worker` as separate processes. The top-level `service.py` forwards older launch commands to this CLI.

For a running stack, follow the [local Docker setup](../../docs/docker-desktop.md#pdf-learning-and-quizzes) or [Ubuntu deployment guide](../../docs/ubuntu-docker.md). Set `GEMINI_API_KEY` in the private `.local/ai-learning.env` locally or `/etc/elakar/production.env` on the VPS. Keep it out of the web build.

From the repository root, the following integration checks use .NET, a disposable database in PostgreSQL with PostGIS and pgvector, and a deterministic model. See [the Linux workflow](../../.github/workflows/verify.yml) for database variables and browser setup.

```sh
npm run test:ai-learning
npm run test:ai-learning:web
node scripts/run-python.cjs scripts/test-ai-learning.py --large-books
```
