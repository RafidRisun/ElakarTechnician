# Modular course implementation plan

> Execute with superpowers:subagent-driven-development, one implementer/task and task reviews, then final integration review. Preserve existing checkout and owner edits. No commit/push/reset.

**Goal:** Publish translated Figma courses with sequential grouped quizzes and a shared safety course, through reusable content contracts suitable for later admin publishing.

**Architecture:** Version2 backend catalog behind ICourseCatalog; rich bilingual blocks with local images; revision-scoped lesson/group pass state and explicit award eligibility; existing Expo routes adapted to group flow. Spec is [design and exact shared contracts](../specs/2026-10-24-modular-courses-design.md).

## Global constraints

Expo58/native+web, existing .NET10/PostGIS, Bengali-first/English, canonical service keys stable; no new dependency unless requirement proves it necessary. Correct answers stay backend-only. Existing accounts/awards/photos preserved. Admin dashboard not implemented; stable IDs/revisions/repository boundary enable it later. Group coverage and80% pass rule as specified. No network Figma asset URLs in app.

## Review focus

Combined-group boundary bypass; stale admin revision submissions; concurrent quiz/pass/payment; rich blocks and answer-key leakage; missing/unsafe/translational content; failure/retry/session restoration and direct links on grouped quizzes.

## Task1 — Backend contract and learning state

Own backend CS, Sql migration, scripts/test-api.py and new focused API regression; do not edit published Content/courses.json, frontend or docs. Read .local/course-implementation/task-1-brief.md for exact required DTO/schema/behavior. Parent owns Figma extraction in parallel with this task's implementation, without editing task1 files.

- [x] Meaningful failing grouped/revision/eligibility tests first.
- [x] Implement catalog validation/boundary/DTOs, additive progress migration and atomic group endpoints; retain legacy fixtures.
- [x] Backend build + old and new PostGIS/API tests; report evidence/self-review.
- [x] Independent scoped review and resolve material findings.

## Task2 — Figma content, translation and assets

Own backend Content/courses.json and wwwroot/course-assets, content provenance/correction docs and content validation script. Parent supplies durable high-fidelity source files/asset downloads and schema from task1.19source lessons +14explicit quiz blocks; preserve combined2–3 and all other groups. Derive Common Safety from actual supplied sections. Full task brief prepared after extraction.

External source limitation: Starter/View Figma MCP quota was exhausted during extraction. Four trade courses remain unpublished until remaining frames/text/diagrams can be checked from an export. Adjusted task2 will publish a complete three-lesson Common Safety course from verified exported safety sections, with three five-question quizzes, translations and correction audit. Task3 runs before task2 because its generic UI depends only on the frozen backend contract; this does not mark missing curriculum complete.

- [x] Inventory19lesson/14quiz-group source IDs and exact missing-export status; validation RED against the old empty catalog.
- [x] Publish complete bilingual Common Safety with corrected advice, provenance and schema-compatible content validation; no unrelated diagrams required.
- [x] Validate released Common Safety coverage,15questions/answers and translations; report evidence/self-review.
- [x] Independent safety/translation/content review for Common Safety, no material findings.
- [ ] Publish the four complete fundamental trade courses after the remaining verified source exports arrive. Full original curriculum is not complete.

## Task3 — Expo readers and quiz flow

Own src learning routes/components/hooks/types/i18n and learning-related browser scripts (no profile refactor). Consume exact task1 APIs and task2 data. Preserve native input/date/profile changes. Parent supplies scoped brief after task1 interfaces freeze.

- [x] Browser RED for grouped lesson quiz/gates/variable scores/blocks/Bengali.
- [x] Implement reader, group quiz selection/progress/retry and result/qualifying payment flow through existing routes.
- [x] Focused bilingual browser tests, lint/types/export, screenshots and self-review.
- [x] Independent scoped review and resolve material findings; rapid Next/Back fix approved with12 focused checks.

## Task4 — Integration and runtime

- [x] Parent combined available published-content API/browser journeys, relevant regressions, web/native/backend checks, screenshot/content safety audit and final independent review. Final Minor product-document contradiction fixed and scoped re-review approved.
- [x] Update product/architecture/API/authoring/current-plan; stop temp fixtures; leave new LANAPI/onlineExpoSDK58 and rafidrisun running. No external publish/commit/push or data reset. Fundamental curriculum remains pending the source export above.
