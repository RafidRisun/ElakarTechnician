# PDF lessons and Gemini assessment

**December 14 handoff.** The owner selected full qualification without a pilot. Use [release configuration](release.md) in place of the earlier staging sequence or pilot conditions below. All five quizzes and admin payment approval still apply. The [Docker learning configuration](docker-desktop.md#pdf-learning-and-quizzes) and deployment templates enable assessments with the configured services. Synthetic checks cannot establish live Gemini accuracy or available quota.

Planning review, 13 December 2026. [PRD](prd.md#5-badge-learning-and-administration) · [Service boundaries](architecture.md#ai-learning-service) · [PDF shortlist](learning-pdf-sources.md) · [Decisions P47–P57](product.md#decision-queue)

## Implementation status

Schema 3, catalog retirement, Course Studio's private PDF import, FastAPI with LangChain, and the resumable bilingual quiz are in the repository. See the [local setup](../README.md#run-pdf-learning-locally) and [current verification](current-plan.md#pdf-lessons-and-gemini-assessment-2026-12-12). The production and local learning Compose configurations enable assessments and pgvector retrieval. The base local Compose setup omits the AI containers. The large-book path below is implemented locally. The December 13 [checkpoint](current-plan.md#large-scanned-books-and-conceptual-lessons-2026-12-13) records verification and the remaining checks on cleared scans.

## Large scanned books

**Approved scope, 13 December 2026.** Follow [P55–P57](product.md#decision-queue). Accept whole books, including PDFs larger than 50 MB. Use local OCR plus selective Gemini Vision and allow slow, sequential processing. The implementation details below are recommendations for the existing worker. Do not impose a replacement whole-book ceiling such as 100 MB.

### Replaced limits and implemented behavior

| Current component | Previous behavior | Implemented change |
| --- | --- | --- |
| `src/features/admin/components/pdf-sources.web.tsx`, `admin-api.ts`, `src/i18n/ai-learning.ts` | Five files, 8 MB each, 24 MB combined, one multipart request | Remove selection caps and obsolete copy in both languages. Show byte progress, document and page progress, quota waits and recoverable failures. Keep edition and permissions per file. |
| `CourseStudioController.cs` and `AiCourseImports.cs` | Same checks, 25 MB request/form limits, full file contents in work payloads | Use an authenticated upload session with resumable byte ranges, checksums and explicit completion. Configure the proxy, ASP.NET and client for each transfer request. Store private file references in the job. |
| [PDF processing](../backend/ai-learning/elakar_learning/infrastructure/pdf.py), [book imports](../backend/ai-learning/elakar_learning/application/imports.py) | 300 pages per PDF, 500 extracted pages per import, 20,000 characters per page, 500,000 combined characters, 600-second extraction deadline | Stream or paginate processing, split long text without loss, persist completed pages and remove the overall time cutoff. Retain recoverable per-operation timeouts. |
| `CourseValidation.cs` | Citation page capped at 300 | Validate against the actual source document and its original physical page count, also on publication and later edits. |
| [Document storage](../backend/ai-learning/elakar_learning/infrastructure/postgres/documents.py), `AiWorkDispatcher.cs`, [authoring](../backend/ai-learning/elakar_learning/application/authoring.py) | Whole-document extraction cache, 20-minute worker lease, bounded HTTP response buffer and one all-pages draft request | Store progress by stage and range, renew or release leases between batches, paginate excerpts and assemble drafts from bounded evidence. |

### Import sequence

1. **Receive.** Stream into private disk-backed storage outside public uploads. Verify type, completeness, checksum and admin ownership before dispatch. Keep operation, draft version, document ID, edition and permission together. A network transfer chunk is arbitrary bytes and cannot serve as a PDF. Check available storage and provide actionable recovery if capacity runs out. Keep access checks, parser isolation, cleanup and resource controls scoped to individual operations.
2. **Extract.** Prefer reliable native text. Run local Tesseract with Bengali and English data on scans, broken text and image-only regions. Preserve layout references and remove duplicated text. Track every original page as extracted, excluded with reason, pending review or failed. Keep low-confidence text out of unattended publication.
3. **Select visual evidence.** Send only cleared pages or regions needing visual interpretation to Gemini’s multimodal model. Examples include uncertain Bengali terms, diagrams with labels and non-mathematical tables. OCR confidence alone cannot establish accuracy. Compare visual results with local extraction and flag conflicts. Skip math-only material. Retain conceptual content on mixed pages. Do not ask Vision to reconstruct formulas.
4. **Split locally before upload.** Create independently readable PDFs containing the selected pages and only their required resources. Measure the final serialized bytes. Target **under 50,000,000 bytes** and at most **1,000 pages** per PDF, with smaller batches whenever context, tokens, output size or quota require it. Re-split if the actual file is too large. For a single oversized page, render legible regions and retain their coordinates. Route unresolved material to review. Google applies [document limits](https://ai.google.dev/gemini-api/docs/document-processing#limits-and-scaling) to the entire uploaded file even with a page selection. Recheck provider limits at implementation time.
5. **Process one part at a time.** Keep a manifest mapping each part and local page to its source checksum, document ID and original one-based page number. Persist extracted concepts, citations and unresolved items before advancing. Reuse results for identical source, range and processing versions. On HTTP 429 or exhausted project budget, checkpoint and defer work until capacity returns. Respect retry guidance and [project limits](https://ai.google.dev/gemini-api/docs/rate-limits), reserve grading capacity and keep paid fallback off. Release the worker during long waits. A restart resumes the pending part.
6. **Synthesize once per badge.** Aggregate page-grounded notes in bounded batches, merge overlap and reconcile conflicts. Build a single outline across every PDF, then draft the five lessons from the relevant evidence. Preserve original references through summarization. Never concatenate the full book into a single prompt. Never create five lessons per part. Report missing coverage and allow corrections before applying the draft. Index only approved content. The additional import calls occur during authoring. Quizzes never resend the scans.

### Keep mathematics out of learning

Apply this rule to source selection, generation prompts, validation, manual edits, media review, publication, question sets, private grading criteria and feedback. Exclude equations, arithmetic, numerical exercises, calculations, formula diagrams and conversions. Use qualitative tables and illustrations. For example, ask what a meter measures, never how to compute a reading. Allow ordinary identifiers, page numbers, progress and scores. A blanket ban on digits would break citations.

Check both languages. If an illustration contains a worked example, use a permitted conceptual excerpt or omit it. Flag uncertain drafts for editing. Reject a mathematical question before showing it and recover without penalizing the learner. If only mathematical material remains, request more sources rather than inventing five lessons.

## Recommendation

Keep one public .NET API and add a private Python service for learning. Use FastAPI for the private contract and a worker from the same codebase for slow PDF jobs. Start with one PostgreSQL database containing ordinary tables, PostGIS for discovery and pgvector for semantic search. FastAPI can also use a separate vector store later. The [Python pgvector driver](https://github.com/pgvector/pgvector-python) supports relational queries and vector search over the same connection.

The Python service earns its place through document extraction, multilingual retrieval and independent model testing. It adds a runtime, deployment, service authentication and failure handling. A stand-alone vector server adds another backup and synchronization problem. On the reported shared 2 vCPU / 4 GB VPS, start with one import at a time, bound database connections, and measure memory and API latency under load before expanding. No Redis, separate vector server or local model is needed for the first trial.

### Proposed LangChain integration

Use LangChain inside FastAPI to connect lesson retrieval, prompt templates and structured model outputs. Keep PDF parsing, OCR, job recovery and database migrations in their existing proposed components. No additional hosted service is required.

1. **Prepare evidence.** Represent reviewed lesson blocks as LangChain documents with badge, revision, lesson and source-page metadata. Use [Gemini embeddings](https://docs.langchain.com/oss/python/integrations/embeddings/google_generative_ai) for indexing. Implement a retriever over the EF-managed pgvector tables that enforces these filters before ranking.
2. **Generate.** Use [two-step RAG](https://docs.langchain.com/oss/python/langchain/retrieval) to retrieve the assigned evidence first, then pass it to [ChatGoogleGenerativeAI](https://docs.langchain.com/oss/python/integrations/chat/google_generative_ai) via `langchain-google-genai`. Validate structured lesson drafts and five-question sets with Pydantic. Reject unknown citations and duplicate questions.
3. **Grade.** Use a separate structured grading chain with the frozen questions, rubric, evidence and five answers. No additional retrieval or agent loop. Keep the normal quiz budget at one generation call and one grading call, with .NET responsible for scores and eligibility.

For the pilot, compare complete-lesson context with filtered retrieval on the same test questions. Record evidence coverage, out-of-scope passages, reviewer agreement, latency and token counts. Verify call counts with a fake model and keep external tracing of learner replies disabled.

## Confirmed experience

The [decision queue](product.md#decision-queue) and [PRD](prd.md#5-badge-learning-and-administration) govern this plan. The service boundaries and implementation details below are proposals. The replacement has no intermediate module level.

| Badge | Audience | Lessons | Quizzes |
| --- | --- | ---: | ---: |
| Common Safety | All four services, one shared publication | 5 | 5 |
| Electrical Fundamentals | Electricians | 5 | 5 |
| Fridge Fundamentals | Fridge technicians | 5 | 5 |
| AC Fundamentals | AC technicians | 5 | 5 |
| TV Fundamentals | TV technicians | 5 | 5 |

Each technician sees two applicable badges. For each badge the sequence is lesson 1 → quiz 1 → lesson 2 → quiz 2 and so on through quiz 5. Each lesson takes about ten minutes to read. This is a content target, with no enforced timer. Five quizzes require 25 responses on a first-pass journey. All five must pass independently. Payment and activation remain separate.

## 1. From supplied PDFs to five lessons

1. **Upload by badge.** In Course Studio attach one or more owner-supplied PDFs to the same draft. Let the admin add, remove and preview files before generation. Record document ID, checksum, edition and permission scope. Store sources privately. Verify the file signature and completeness through the [large-book workflow](#large-scanned-books). Reject encrypted or unreadable files with an explanation. Treat document content as data.
2. **Extract page by page.** Return a durable job ID. Prefer native text. Automatically run optical character recognition (OCR) with Bengali and English support on scanned pages, image-only text regions or garbled extraction. Avoid duplicating text in mixed PDFs. Preserve page order, numerals, tables and figure labels. Use Gemini Vision selectively and flag remaining uncertainty for correction. Show progress by file and retry only failed work. Bound worker memory and time.
3. **Combine sources.** Map fundamentals across all files, merge overlapping coverage and flag conflicts. Produce one coherent five-lesson outline per badge, regardless of file count. If coverage is inadequate, ask for clearer or additional material. Never pad the lessons with outside knowledge, retired content or web searches. The [PDF shortlist](learning-pdf-sources.md) is for reference only.
4. **Draft and edit.** Generate Bengali-first lessons with equivalent English versions. Use short sections, simple vocabulary and examples from the sources. Support images, figures and tables where helpful, with bilingual captions or descriptions and source document/page references. Verify that each language takes roughly ten minutes to read with representative readers. Permit editing or regenerating one lesson without overwriting the others.
5. **Review and publish.** Preview all five lessons in both languages with their evidence. Review uncertain OCR, factual accuracy and safety. Resolve conflicts before publication. Use version checks to prevent stale edits. Incomplete drafts stay private. Validate exactly five lessons, each mapped to its own quiz. Reject combined groups, missing quizzes and extra lessons. An admin publishes an immutable revision.
6. **Index.** Build embeddings from the approved publication, including reviewed descriptions of visuals. Track badge, revision, lesson, block, language, source document/page, model, dimension and content hash. Rebuild on changes. Never query draft or raw source vectors for grading.

## 2. One easy quiz per lesson

- **Retrieve.** .NET checks identity, badge access, publication and lesson order. Limit retrieval to that exact badge revision and lesson. Include the complete lesson when feasible. For longer material rank passages by learning objective using [pgvector](https://github.com/pgvector/pgvector#querying). Assess only what the learner saw.
- **Generate once at start.** For each genuine attempt, Gemini generates five easy open-ended questions together, with equivalent Bengali and English wording, lesson block references and private criteria. Test basic recognition, purpose or understanding. Exclude all mathematical tasks, advanced troubleshooting and trick questions. Reject duplicates including trivial paraphrases within the set. Questions from earlier attempts may recur. No cross-attempt exclusion list is necessary.
- **Present individually.** Freeze the set, order, rubric, evidence and versions. Reveal only the current and past questions. Save each accepted reply before advancing. Preserve the exact state across disconnects and language changes. Use a request ID and unique session/turn position for retries. Never generate another question on resume.
- **Grade once after reply five.** Evaluate all five together in the second generation request using the frozen evidence. Accept Bengali, Banglish, English and mixed answers. Check meaning over spelling, grammar or exact phrasing. Return a binary credit, short reason and lesson reference per reply. Validate evidence and session version in .NET. Keep rubric and future questions private.
- **Recover.** Reject empty submissions before grading. Timeouts, quota exhaustion, ungrounded questions and invalid grading results leave a recoverable state without academic penalty. Use bounded retries and a lease. Reject stale results, including after a publication change. Restart on changed content without recording a failure.

### Confirmed scoring examples

For the illustrative question “What does a refrigerator thermostat control?” use the lesson’s explanation as the reference.

| Reply | Points | Reason |
| --- | ---: | --- |
| “The temperature inside the fridge.” | 1 | Correct. |
| “It helps keep things cold.” | 1 | Close enough to show partial understanding. |
| “Thanda kom beshi kore.” | 1 | Relevant Banglish phrasing. |
| “It has nothing to do with temperature or cooling.” | 0 | Directly contradicts the lesson, despite matching keywords. |
| “I have worked for five years.” | 0 | Irrelevant to this question. |

A mostly relevant answer earns full credit even if incomplete. A direct contradiction takes precedence over keyword overlap. Provide corrective feedback on mistakes. There is no separate veto for a single missed question, including on Common Safety. A result of 4/5 passes. A result of 3/5 requires rereading just that lesson and starting a new attempt. Preserve earlier passes. Never pool points across quizzes.

## 3. Data, interfaces and transition

| Owner | Proposed changes |
| --- | --- |
| .NET administration | Extend `CourseStudioController`, `CourseValidation` and `CoursePublication`. Add authenticated import, status and apply-to-draft operations. Link multiple documents to a badge draft. Validate the expected draft version. Separate AI quiz definitions from legacy schema 2 bank validation. |
| .NET learning | Bind start/resume, read and answer operations to the technician, badge revision and lesson. Store ordered turns and a unique final attempt link. See [AiQuizzes.cs](../backend/ElakarTechnician.Infrastructure/Learning/AiQuizzes.cs) for leases and replay handling. Finalize scores and progress once in a locked transaction. Keep AI away from invoice and activation writes. |
| FastAPI | Authenticate private import, status, index, generate and grade requests. Deduplicate operation IDs. Keep extraction jobs and derived vectors in the restricted `ai` schema. .NET delivers approved blocks through a durable publication event. Keep EF as the migration authority. |
| Course Studio UI | Extend `src/features/admin` with multi-file selection, OCR status, source review, five lesson slots, media editing and bilingual preview. Remove bank-size controls and combined lesson ranges for the replacement. |
| Technician UI | Reuse [the quiz route](../src/app/quiz.tsx), [lesson renderer](../src/components/lesson-blocks.tsx), chat, provider-scoped cache and language context. Show five ordered pairs and the next action on the badge screen. Replace module wording in both languages, including navigation, admin progress and payment copy. Preserve existing routes where useful. |

**Catalog removal.** The owner has saved the old courses elsewhere. Remove all existing courses and banks from the active catalog in the implementation. Disable bundled import and automatic bank upgrades on clean installs and restarts. Retire old publications, indexes and start routes on upgraded installations. Do not republish the old catalog as fallback. Disable or repoint the old Safe Isolation practice entry when its source is retired. Never turn practice into qualification. Show an unavailable state for badges awaiting new PDFs or approval.

**Preserve earned outcomes.** Check data dependencies before cleanup. Retain stable references needed for prior qualifications, invoices and awards. Keep old partial progress separate from new passes. Avoid resetting user or billing tables. After all five new quizzes pass, allow the existing BDT 200 invoice. Payment review and activation stay with the administrator. During recovery, pause new AI starts and preserve saved outcomes.

## What to keep and why

Retention specifies when records can be discarded. These are proposed defaults. The owner has not selected a time period for raw replies or source files.

| Data | Purpose | Proposed handling |
| --- | --- | --- |
| Questions and raw replies in progress | Resume after interruption and avoid paying for duplicate inference | Keep until grading succeeds or the abandoned attempt expires under an agreed policy. |
| Completed replies and grading evidence | Resolve a disputed judgment | Delete raw text once grading and any agreed review window are over, including answer quotes. Keep it out of analytics, routine logs and embeddings. |
| Progress and final records | Recognize passes, avoid duplicate awards and reopen non-expiring invoices | Retain the minimal revision, lesson results, qualification and invoice/entitlement references needed for those features. Full conversations are unnecessary. |
| Supplied PDFs and source mappings | Check citations, correct extraction and regenerate lessons | Keep private while needed for authoring and review, subject to permission. Decide whether to require re-upload for future regeneration. |
| OCR scratch images, temporary text and vectors | Process or search the current content | Clear scratch files after processing. Remove obsolete vectors and rebuild from approved content as needed. |

Local cleanup controls Elakar’s copies. Check Gemini’s handling separately before sending any real replies.

## 4. Gemini free-tier feasibility

- **Model trial.** Google lists free standard text generation for [Gemini 3.1 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) and free text input for [Gemini Embedding 2](https://ai.google.dev/gemini-api/docs/pricing#gemini-embedding-2). Treat them as candidates. Check access in the actual project and repeat quality checks whenever a model or prompt changes. [Bangladesh is listed](https://ai.google.dev/gemini-api/docs/available-regions) as an available region.
- **Capacity.** A completed chat normally costs two generation requests, plus any retrieval embedding calls. One badge completed on the first try uses ten generation requests before imports, abandoned starts or retries. If the model has R daily requests left after reserving other work, at most floor(R / 2) new complete quizzes fit that budget. Minute and token limits can lower capacity. Check [AI Studio](https://aistudio.google.com/rate-limit) and [project rate limits](https://ai.google.dev/gemini-api/docs/rate-limits). Reserve grading capacity before accepting starts, throttle per provider and project, pause imports first and never enable automatic paid fallback.
- **Data.** Under [Google’s unpaid service terms](https://ai.google.dev/gemini-api/terms), submitted content and responses can be used for improvement and seen by reviewers. Exclude personal, confidential and sensitive data. Begin with cleared materials and synthetic answers. Before real use, check rights for third-party processing, the audience restriction on clients likely to be accessed by under-18s, and how to prevent identifying details in free text. A signed-in account alone does not establish age. Keep identifying or uncertain inputs local for revision or review. If these conditions cannot be met, pause live AI assessments and limit Gemini to permitted internal work.
- **Oversight.** Badges influence visibility in search. Assess [Google’s restrictions on consequential automated decisions](https://policies.google.com/terms/generative-ai/use-policy) for this use. Provide a documented grade appeal and human intervention path. Payment confirmation alone does not evaluate a disputed grade. Decide who reviews exceptions and how long to retain replies and evidence.

## 5. Delivery and acceptance

**Acceptance for P55–P57.** The [December 13 checkpoint](current-plan.md#large-scanned-books-and-conceptual-lessons-2026-12-13) records the synthetic verification and remaining live checks.

- Use a cleared 48.6 MB, 298-page image-only book or a synthetic equivalent. Also test a PDF over 50 MB with more than 300 pages, a single oversized page, more than five files, over 500 pages combined and text exceeding both old character limits. Confirm no page disappears, even when explicitly excluded from the curriculum.
- Capture the actual provider-bound parts with a fake client. Check independent readability, measured size, page count, sequential processing and original citations beyond page 300. Verify ordinary reliable text skips Vision. Test a failed OCR page, diagram and conflicting visual interpretation.
- Interrupt an upload, restart the worker mid-book, cross the old deadline and lease, and simulate 429, low disk space and duplicate delivery. Verify resumption, no duplicate drafts or repeated completed work, preserved review state and responsive quizzes.
- Verify bilingual Course Studio progress, citations and review. Include a formula-only page, a mixed diagram and a qualitative table. Test editor validation and generated lessons, questions, rubrics and feedback in both languages. Confirm exactly five lessons across all parts and unchanged quiz scoring.
- Run the [offline Python suite](../backend/ai-learning/README.md#develop-and-test), `npm run test:ai-learning` and `npm run test:ai-learning:web` alongside the applicable checks below. Record real Bengali OCR and permitted Gemini Vision results separately from mocked responses.

1. **Common Safety pilot.** Use cleared source PDFs and synthetic replies. Test one text PDF, several overlapping PDFs, scanned Bengali and mixed pages. Confirm five lessons per badge for every successful import. Check citations, images, tables, extraction failures and recovery. Measure VPS memory, time and model usage.
2. **Assessment tests.** Verify no duplicate questions in one attempt, allowed repetition across attempts, one generation and one grading request in the normal path, and no cross-lesson material. Test close, mixed-language, contradictory and unrelated replies. Confirm 4/5 passes even with one contradiction, 3/5 retries and no qualification until quiz five passes.
3. **Calibration.** Compare held-out Bengali, English and Banglish transcripts against a bilingual trade reviewer. Inspect false passes and failures, especially negation and unsafe misconceptions. The proposed model evaluation target of 90% reviewer agreement per language is separate from the technician’s fixed 4/5 rule. Confirm required quality before turning on live AI qualification.
4. **Transition.** Verify clean install, upgrade, restart, retries, simultaneous devices, final-answer replay and outages. Confirm no retired course resurfaces. Check preserved eligibility, invoicing, admin activation and the two applicable badges for each service. Validate the complete 25-lesson catalog once the owner supplies sufficient sources.

**Planned verification.** Add Python parsing, retrieval and contract tests with fake Gemini responses. Run `npm run backend:build`, `npm run test:architecture`, `npm run test:migrations`, `npm run test:api`, `npm run test:admin:web`, `npm run test:learning` and `npm run test:badges`. Run lint, TypeScript, unit tests and Expo web export. Test Bengali and English on signed Android and iOS devices, including keyboard, reconnect, resume and the reviewed invoice flow. Current results are recorded in the [implementation checkpoint](current-plan.md#pdf-lessons-and-gemini-assessment-2026-12-12).
