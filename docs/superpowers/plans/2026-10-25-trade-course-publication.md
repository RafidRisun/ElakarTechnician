# Trade course publication implementation plan

> Authorized continuation of the existing modular course design. Use the dispatching-parallel-agents workflow for disjoint per-trade draft files; one parent publisher integrates the catalog and runs verification. Preserve the current checkout and owner edits; no commit, push, reset or branch change.

**Goal:** Publish all supplied trade lessons, quizzes and diagrams in English and Bengali through the existing course reader.

**Architecture:** Existing validated schema2 backend catalog and native rich-block reader. Separate ignored authoring drafts avoid shared mutations; publication appends four complete course objects beside unchanged Common Safety. Original PNGs are copied verbatim; two JPEG diagrams are losslessly encoded as PNG to use the existing asset contract. No application dependency or service is added.

**Tech stack:** Expo58/React Native/TypeScript, .NET10/PostGIS, backend JSON, Node validation, bundled Python/Poppler for source inspection.

**Spec:** [Accepted modular course contract](../specs/2026-10-24-modular-courses-design.md). The owner supplied the previously missing source on2026-10-25 at `D:/Kaaj/pdf` and `D:/Kaaj/Pics`; these local exports now replace the Figma access blocker.

## Global constraints

- Preserve complete Bengali/English material, explicit combined quiz groups,80% perquiz, sequential review, group-only retry and server-controlled final payment qualification.
-19 logical trade lessons,14 trade quiz groups,125 supplied questions,21 original diagrams. Electrician lesson1 contains three PDF/image parts, not three separate quiz lessons.
- Common Safety remains unchanged; preserve existing profiles/sessions/awards/progress/pending attempts.
- Correct unsafe source statements and answers, document each correction and keep correct choice meaning aligned in both languages.
- Backend-only answers; diagram assets contain no quiz keys. Stable IDs/versioned blocks remain suitable for later admin publishing; no admin UI now.

## Review focus

PDF/font extraction errors and omitted source sections; wrong PDF/image pairing; accidental splitting of combined quizzes; English/Bengali option/index drift; unsafe literal wiring/refrigerant instructions; duplicate TV4/5 text; source-only English diagram labels without translated legends; image geometry/loading and progress preservation after publication.

## Tasks

1. [x] Extract all 35 PDFs/35 pages and render for visual comparison; inventory/hash21 images. Inspect original diagrams and identify source hazards.
2. [x] Import21 diagram assets with exact decoded-pixel preservation, keeping originals untouched. Create source coverage manifest and meaningful RED release check against missing trade courses.
3. [x] Author disjoint full Electrician,Fridge,AC,TV schema2 drafts with translations, source grouping and safety/answer audits. Parallel authoring owns only separate ignored files.
4. [x] Integrate all four courses in one catalog mutation, preserve Common Safety exactly, run release and runtime validation. Review actual source/content/translation/answers independently before runtime publication.
5. [x] Run isolated real API/browser journeys for each service and both languages: complete lessons/groups, image loading/geometry, fail/review/resume, final-only qualification. Reuse existing UI behavior; app builds only if app code changes.
6. [x] Update product/source/authoring/current-plan/README with actual coverage and corrections; restart LAN API and verify online Expo58/account/bundle, preserve main records, stop test fixtures.

Primary artifacts: `backend/ElakarTechnician.Api/Content/courses.json`, `wwwroot/course-assets/*.png`, `docs/course-publication-manifest.json`, `scripts/validate-trade-curriculum.cjs`, source/correction docs. Source extraction and task evidence remain under ignored `.local/course-implementation/publication`.

## Completion evidence

Published coverage and reviewed asset hashes pass both Node validators and the backend runtime validator:5 courses/22 lessons/17 groups/140 questions/21 diagrams. Common Safety deep-equals the pre-publication object. Independent source/translation/key review passed after five localized fixes; reviewed trade drafts exactly equal the final catalog. Evidence: `.local/course-implementation/publication/review.md` and `docs/course-trade-audit.md`.

Real isolated journeys pass318 checks (76 Electrician,80 Fridge,81 AC,81 TV), plus 69 existing modular UI regressions. All four trades complete in both languages, with an additional English failed second group and reload/review/resume. The first long-lesson transition failed before the minimal screen key fix; it passes afterward. The initial combined test fixture exceeded the unchanged180/minute API limiter (HTTP429 empty body was reproduced); per-trade disposable fixtures solve test contention. Harness corrections also respect Bengali-on-refresh and exclude hidden retained route headings. No production behavior was changed for either harness assumption.

Lint, TypeScript,23-route web export and backend build pass (zero backend warnings/errors). Current-source iOS bundleHTTP 200 includesLAN API 5080 with no test localhost:5101. API/onlineExpoGo restarted;SDK 58.0.0/account rafidrisun; API courseCount 5 and all 21 live asset hashes verified. Main provider/session/progress/attempt/award/migration record hashes remain identical. Physical Android/iOS behavior still requires real-device checks. No data reset, commit, push or branch change.
