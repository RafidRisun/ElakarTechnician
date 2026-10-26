# Database courses and content administration

The owner requested moving lessons/quizzes into PostgreSQL and maintaining them through a dashboard, without JSON editing. They explicitly chose a **separate admin login**, independent of provider accounts. Implement the useful complete flow now; preserve existing curriculum, provider data, earned badges and learner progress.

## Accepted outcome and implementation defaults

- Protected bilingual web dashboard at `/admin`; separate username/password accounts and sessions. Default initial username `admin`, random generated initial password saved only to ignored local credentials; require changing it on first login. No public admin signup, provider elevation or password reuse.
- Import the existing five published courses once, including stable IDs, bilingual rich blocks, question/answer ordering and combined groups. The import must preserve all existing `Course.Key` values, so it does not start new progress. Keep source JSON as an archival/bootstrap input; normal runtime and authoring use PostgreSQL thereafter.
- Normalize editable courses, ordered lessons, quiz groups and questions into tables. Rich blocks can use PostgreSQL JSON; published immutable snapshots preserve exact serialization/revision hashes. Never expose answers through learner APIs.
- Editors manage both languages, ordered lessons, heading/paragraph/list/table/image blocks, local image upload, quiz lesson ranges, four bilingual options and the correct answer. No JSON textarea. Existing publication rules remain: 1–50 lessons, contiguous complete group coverage, 5 or 10 questions/group, 80% pass.
- Incomplete drafts can be saved. Publish validates the complete course and atomically updates its published revision; learners see only published snapshots. Draft save/publish use version checks to reject stale edits. Publishing changed content uses the existing separate revision-progress behavior; unchanged import/republish preserves the revision.
- Keep the existing one-course-per-badge/service mapping and fallback to `all`. Course ID is stable; new courses select a valid badge/service pair. Duplicate pairs produce a readable conflict. New drafts are invisible to learners until published.
- Images remain immutable files in `wwwroot/course-assets` referenced by DB content; upload returns a unique PNG path/dimensions. Browser can convert JPEG to PNG before upload. Keep images referenced by old published versions.
- Use existing Expo58/React Native/twrnc, language/fonts, .NET10/Npgsql and password hashing. Add no service/dependency without a concrete need. Dashboard is web-focused; native routes should clearly direct administrators to the browser.

## Shared HTTP contract (camelCase)

Admin prefix `/api/admin`; all content/security endpoints require an admin session. Web sends credentials and `X-Elakar-Client: web`, using the existing origin protection. Admin fetch must not expire the provider session on its own 401. Admin cookies/tokens are distinct from provider cookies/tokens.

- `POST /login {username,password}` -> `{id,username,mustChangePassword}` (native/test clients may additionally receive `token`).
- `GET /session` -> same user; `POST /logout` -> 204.
- `POST /password {currentPassword,newPassword}` -> user; revoke old sessions, create current replacement. Content writes unavailable until initial password is changed.
- `GET /courses` -> summary array `{id,badge,service,title,titleBn,lessonCount,quizCount,version,publishedRevision,dirty}`.
- `GET /courses/{id}` -> `{course,version,publishedRevision,dirty}`.
- `POST /courses {course}` -> same detail, 201. Schema2 course document fields match the current catalog (including admin-only `questions[].answer`). IDs are lowercase/hyphen stable identifiers. New blank lesson/block/question fields are permitted in drafts; bounded collections/types and identity/mapping must still be valid.
- `PUT /courses/{id} {course,version}` -> updated detail. Version conflict -> 409 `edit_conflict`.
- `POST /courses/{id}/publish {version}` -> updated detail; invalid publication -> 400 `{code:"invalid_course",issues:[{path,message,messageBn}]}`. Human-readable issues locate the lesson/group/question/block; do not expose raw implementation errors.
- `POST /images {base64}` -> `{src,width,height}`. PNG bytes up to 3 MiB, safe positive bounded dimensions, unique filename. Original bytes/paths are never overwritten.

Admin editor course document: `schemaVersion:2,id,badge,service,title,titleBn,lessons:[{id,title,titleBn,blocks}],quizzes:[{id,title,titleBn,lessonIds,questions:[{questionText,questionBn,options,optionsBn,answer}]}]`. Legacy fixtures can still be imported/published for existing learner tests; the shipped five courses use schema2. Admin creation uses schema2.

## Rollout and verification

Back up the local database and record published revision keys/learner record hashes before the additive migration. Import is transactional/idempotent and marked complete, including empty fixture catalogs. Existing file validators remain available for bootstrap/archive checking. New changes publish immediately through the database without restarting the API. Restart the main API only after disposable tests and review; create the separate initial admin and provide its local credentials location.

Meaningful checks: real disposable API/DB migration/hash preservation, import retry, separate auth/CSRF and no-answer leaks, incomplete draft save/publish failure, edit conflicts, complete publish/edit/reload, combined groups, image upload, password rotation/logout, provider isolation and unchanged learner scoring/progress. Browser checks cover complete bilingual editor/preview/publication and stale/error/retry states. Run lint/types/web export, backend build, existing API tests and published-course journeys. Device rendering remains a separate check.
