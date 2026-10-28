# Current plan: Elakar Technician

## Active roadmap: controlled pilot readiness (2026-10-29)

The owner selected a controlled pilot with real users, SMS verification/recovery without email, and hosting on their VPS. VPS details will be supplied later. The repository review and prioritized [pilot roadmap](pilot-roadmap.md) are complete; implementation of its workstreams has not started. The roadmap records current safeguards, missing features, affected modules, acceptance criteria, launch gates and the later scaling path. Its priorities and proposed thresholds remain recommendations; vendors, real payment price/terms, distribution, budget and date are open.

- [x] Inspect representative frontend/backend/data/security/test/deployment paths and record the current state.
- [x] Record owner decisions and distinguish them from proposed implementation choices.
- [x] Collect a current read-only npm audit: 9 flagged dependency entries (4 high, 5 low), including transitive propagation through Expo tooling. No automatic fixes or suggested SDK downgrade applied.
- [ ] Agree on SMS/recovery policy, provider evaluation and pilot budget; obtain VPS details when available.
- [ ] Write and implement the focused identity/SMS/recovery plan, with demo-account migration and abuse tests.
- [ ] Prepare VPS deployment/security, backups/monitoring, operations/privacy and CI/device validation.
- [ ] Resolve bKash merchant/store classification and implement real payment reconciliation before charging.
- [ ] Benchmark pilot capacity; centralize limits/media/jobs before adding API instances.

Planning verification: source/configuration/document review, npm audit/dependency-path inspection, official-source checks, documentation link existence and whitespace. No application tests, penetration/load/device tests, real SMS/payment calls or VPS inspection/deployment were performed in this review. Earlier completion evidence below is historical. The new roadmap governs next-milestone priorities; older scope/checklist sections are retained as implementation history.

## Completed: form and profile information icons (2026-10-29)

Added a shared semantic icon map with React Icons Feather SVGs on web and matching native Feather glyphs loaded dynamically through expo-font for Expo Go. Optional shared field/button icons cover login, registration, private details, profile editing, map search/area confirmation and photo selection. All nine Full Profile information rows have icons, and existing contact icons use the same renderer. The two dependencies provide browser SVGs and native font rendering without putting DOM elements in native bundles.

Verification passes: 180 browser checks in Bengali/English at 320, 390 and 1280 px, including decorative accessible SVGs, unchanged input heights/password masking, birthdate controls, saved values and no account/profile writes; frontend unit contracts; lint; TypeScript; touched-source formatting; and web/Android/iOS Hermes exports. Both native exports include the exact Feather font asset. Representative bilingual form/profile screenshots were inspected; evidence is under `.local/info-icons` and `.local/info-icons-export`. Initial restricted-sandbox transport/Hermes checks were rerun successfully outside the sandbox. The owned temporary preview was stopped. Physical Expo Go rendering remains unverified.

## Completed: provider Back navigation after login (2026-10-28)

The reported Profile/loading/Profile bounce was reproduced: login replaced only the auth entry, leaving the three guest introductions in history. Back focused `/work/badges`, whose signed-in guard redirected to Profile. The shared `provider-entry-redirect.tsx` now dismisses the guest/auth stack to Choose, then opens Profile. Sign-in, completed signup and signed-in introduction links use this boundary; the provider session stays active and unfinished photo recovery retains its existing behavior.

The new `npm run test:auth-back` regression failed on the original bounce and passes 32 Bengali/English checks covering app/browser Back through onboarding and direct sign-in links. All 157 signup checks, 142 onboarding checks and frontend unit contracts pass, along with prescribed `npm run lint`, TypeScript, source formatting, web export and Android/iOS Hermes exports. The live SDK58 iOS bundle returns HTTP200 and includes the fix at `exp://192.168.68.107:8081`. Physical-device gestures remain unverified. The onboarding recovery fixture now allows the configured automatic read retry to fail, checks one explicit pending recovery, and waits for the visible profile rather than assuming the total request count excludes profile-focus refreshes.

Verification note: an initial direct `eslint .` invocation scanned Node test fixtures outside Expo's configured app lint scope and reported existing Node-global/hook-rule errors. The prescribed `npm run lint` subsequently passed; lint configuration was preserved. Existing README dependency-recovery guidance is retained. No backend/account/database changes, commit or deployment.

## Completed: explanatory source comments (2026-10-28)

The owner requested comments throughout the codebase to understand the application. Added module-purpose and workflow comments across 236 first-party source files: frontend features/shared code/routes, backend endpoint/query/transaction layers, map integration, scripts and Windows launcher tooling. The comments explain state ownership, request/response flow, platform differences, validation and race/transaction guards. The [architecture reading guide](architecture.md#reading-the-commented-source) gives an entry point and explains the migration/configuration boundaries. Applied migrations, configuration/data, vendored/generated code and published curriculum assets were preserved along with the approved refactor and unrelated owner changes.

Verification against a pre-comment working-source snapshot passed for 172 JavaScript/TypeScript syntax trees, 6 Python syntax trees (including docstrings/type comments), 5 PowerShell executable token streams and 51 C# token streams/compiler directives. Project XML and map HTML/CSS/script content match with comments removed, and hashes of 10 protected configuration/content/migration files match exactly. Lint, TypeScript, source formatting and all frontend unit contracts pass; a separate representative accuracy review found no material misleading comments. Evidence is under `.local/comments`. This comment-only pass did not rerun application builds, database/API journeys or physical-device checks.

## Completed: readable architecture and React Query (2026-10-28)

The owner approved and both refactors are implemented on the existing `refactore` branch. See the [design](superpowers/specs/2026-10-27-readable-architecture-react-query-design.md), [frontend plan](superpowers/plans/2026-10-28-frontend-react-query.md), [backend plan](superpowers/plans/2026-10-28-backend-feature-refactor.md) and [current architecture](architecture.md). Expo route adapters now lead to feature-owned screens/API functions/queries; shared UI, stable types, transport, token and cache policies have separate responsibilities. TanStack Query v5 owns account-isolated saved data; drafts and synchronous write locks remain workflow-owned. Native AppState/NetInfo integrates focus/connectivity. Caches stay in memory with no automatic write replay. Existing owner formatting/logic inputs were preserved while their lib modules moved into features.

The API remains one .NET project with feature endpoints/contracts, concrete queries and transaction-owning workflows. Infrastructure owns persistence/migrations, maps, images, auth/origin/error middleware and private-data-safe request correlation. Existing SQL migrations, serialized course content/revision hashes, service keys, HTTP contracts and public/private boundaries are unchanged. Separate frontend/backend reviews found no unresolved material issue after fixes for older GETs overwriting confirmed writes, post-await session changes and dirty-admin session expiry. Expired admin content stays hidden; the same owner can recover their draft and another owner gets fresh content.

Verification passed: 12 frontend unit contract scripts (including 19 module-progress cases); lint; TypeScript; Prettier source check; web export; Android/iOS Hermes exports; backend build with 0 warnings/errors; 123 API, 32 modular-learning and 46 admin/PostGIS checks; 46 Windows launcher contracts. Browser verification passed 153 auth, 61 module, 54 map/location, 22 photo-retry/expiry, 14 profile-location and 18 real persisted-account/discovery checks, plus both admin editor/recovery suites. Representative Bengali module and English provider-result screenshots were inspected. Older browser fixtures were aligned with the existing Full Profile navigation and published catalog; a mismatched localhost/127.0.0.1 cookie setup was corrected for the real journey. The final build was rerun successfully after stopping the owned test API that locked its DLL.

Evidence is under `.local/refactor`, with `backend-report.md`, `frontend-review.md`, `backend-review.md`, `admin-report.md`, `learning-report.md` and command logs. Backend verification used disposable databases on a separate cluster at 55433 because the original 55432 listener could not answer SQL during baseline setup; demo records were not reset or used for fixtures. Owned test services/database are cleaned up after verification, with cleanup evidence in the report. Physical Android/iOS interactions and the normal demo launcher/database startup remain unverified. Package installation reported 9 dependency advisories (5 low, 4 high); dependency upgrades/security triage were not mixed into this structural refactor. OpenAPI code generation, new form libraries, offline persistence and deployment remain separate follow-ups. No commit, push or deployment was performed.

Runtime cleanup: isolated API 5080 and static web server 8082 stopped, the disposable browser database was dropped, and test PostgreSQL 55433 shut down gracefully. The original database was stopped before baseline setup; its baseline-started process on 55432 remained unresponsive and could not be stopped through pg_ctl in either context despite ownership verification. It was left intact rather than force-killed or having its PID/data files changed. Details are in `.local/refactor/runtime-cleanup-evidence.json`; this runtime issue is not presented as a healthy normal demo startup.

## Completed: database course catalog and admin dashboard (2026-10-26)

The owner requested database-backed lessons/quizzes with a dashboard for adding/editing without JSON, and chose a separate admin login. Course Studio now provides isolated admin accounts/sessions, bilingual lesson/block/quiz/image forms, ordered/combined groups, draft save/preview/validated publication and version conflicts. PostgreSQL stores normalized drafts and immutable published snapshots; an atomic once-only import preserves the five source revisions and all learner/account data. See [design](superpowers/specs/2026-10-26-database-course-admin-design.md), [implementation plan](superpowers/plans/2026-10-26-database-course-admin.md) and [dashboard guide](admin-dashboard.md).

Verification passes: 44 real upgrade/admin API checks, 22 integrated bilingual editor browser checks, 31 backend validation checks, model tests and five focused recovery regressions. Existing 117 account/discovery API and 31 modular-learning API checks pass; all five actual published courses pass 453 learner checks in both languages. TypeScript, lint, backend build and web/Android/iOS exports pass. Reviews found and resolved missing draft-array validation, initial-load expiry, unlocated field issues and mandatory-password expiry recovery. Source/editor corners remain sharp; screenshots were inspected. Evidence is under `.local/course-admin`.

Actual local rollout is complete after a private pg_dump backup: migration004/import created 5 courses, 22 lessons, 17 groups, 140 questions and 5 publications. Provider/session/progress/attempt/pass/award record hashes remain identical. The separate `admin` account was created with random credentials only in ignored `.local/admin-first-login.txt`; first login requires changing the password. Live web sign-in/logout and the forced-password screen pass without changing that initial password. The launcher manages the restarted API/Expo at `exp://192.168.68.105:8081`, SDK58.0.0; live iOS bundle uses the LAN API. Open Course Studio at `http://192.168.68.105:8081/admin` using the LAN hostname for cookie compatibility. Existing provider-card/owner work is preserved; no account reset, commit/push or deployment. Physical-device rendering and external dialer operation remain unverified.

## Completed: provider list card reference (2026-10-26)

Owner refinement: fixed card heights (196 px phones/240 px wider screens), two-line location ellipsis with full accessible area text, Urmi Call button and a service-style 4 px Urmi bottom border only. Reserved location space and a single-row badge/Call footer keep the button visible with long content. TypeScript, lint, web export and 96 bilingual browser checks pass, including identical heights for short/long content, two-line truncation, border/button colour, footer bounds and the existing call/pagination/photo behavior. Updated screenshots/logs are under `.local/provider-card/refinement-*` and `.local/provider-card/card-*.png`; physical-phone rendering remains unverified. This supersedes the dark-button/outer-border styling below.

The owner supplied a horizontal provider-card reference. `ProviderCard` now presents the actual provider photo/name/public area/phone, two existing badge artworks and a dark Call action, with colour/grey earned states and initial fallback for missing/failed photos. The list's search, ranking, pagination and dial/error behavior stay connected to the existing API. Bengali-first/English support and private-address boundaries remain.

TypeScript, lint and web export pass. All 56 browser checks pass at 320, 390, 686 and 1280 px in both languages, covering reference layout, long text, badges, photo fallback, pagination and the exact `tel:` navigation request. Phone-size and reference-width screenshots were inspected. The live Expo58 iOS bundle includes the new card and LAN API, excluding the temporary test API. Logs/screenshots are under `.local/provider-card`. Physical-phone rendering and external dialer launch remain unverified.

## Module control refinement (2026-10-26)

The owner removed the app logo from the module top bar and requested a named next step instead of Continue. The module now uses Start Lesson N / Start Quiz N from the existing server-progress boundary, with Bengali text/digits and combined quiz numbering preserved. At 100% it uses Unlock your badge, or Done for an earned badge. The shared header's unused logo option is removed; Back/language controls and the badge artwork remain.

Verification: the initial next-lesson assertion failed against Continue; the updated bilingual lesson/quiz/payment/recovery journey passes 79 browser checks, including explicit next lesson/combined-quiz labels and no top-bar logo. TypeScript, lint and web export pass. The action is slightly wider to fit Bengali labels; phone/narrow/desktop screenshots were inspected. The live SDK58 iOS bundle serves the update with the LAN API. Evidence is under `.local/module-progress/action-label-*`; physical phone rendering remains unverified.

## Completed: module progress and quiz navigation (2026-10-25)

The owner requested a module progress screen following their supplied image, Done after a quiz pass, and Back returning to the module. `/badge-intro` now derives equal-weight lesson/quiz completion from the current course revision, preserving combined groups, bilingual content and the existing final badge-payment simulation. Lesson completion returns to the hub; Continue opens the next required lesson/quiz or eligible payment. Earned profile cards can reopen their module. See [design](superpowers/specs/2026-10-25-module-progress-design.md) and [implementation plan](superpowers/plans/2026-10-25-module-progress.md).

Verification passes under `.local/module-progress`: 19 progress cases, bilingual module/assessment browser journeys, additional Safety/narrow/desktop/revision/auth/pending/legacy states and all five actual published courses in both languages against disposable APIs/databases. The four trade runs total 384 checks and Common Safety adds 69. The real schema1 journey confirms a successful quiz still displays 100% despite its legacy endpoint resetting the review counter. Independent review identified that compatibility regression, verified the fix and found no remaining actionable issue. The expiry regression removed an unnecessary focus refresh; an accessibility check fixed the web progress value. Representative English/Bengali phone and desktop screenshots were inspected.

Lint, TypeScript, web export, Android/iOS Hermes exports and current backend build pass. The live iOS bundle serves the module flow with the LAN API and excludes test localhost:5101; API5/SDK58.0.0 remain online at `exp://192.168.68.105:8081`. No phone was connected to receive the reload broadcast, so reopen/reload Expo Go for device confirmation. All disposable test databases/APIs are cleaned up. Existing launcher/account data and unrelated owner work are preserved; no reset, commit/push, branch switch or deployment. Physical-device gestures/rendering remain unverified.

## Completed: one-click Windows launcher (2026-10-25)

The owner requested an executable to start the backend and Expo. A small Windows Forms launcher now builds from `tools/Launcher` to ignored root `Start Elakar Technician.exe`, using the Windows Framework compiler and existing project dependencies. It detects LAN IPv4, starts/reuses the persistent database and matching servers, builds the current backend, verifies phone bundling and displays a local Expo Go QR. Stop/close affects only launcher-started API/Expo trees; data and reused servers remain. See [design](superpowers/specs/2026-10-25-windows-launcher-design.md) and [plan](superpowers/plans/2026-10-25-windows-launcher.md).

The root executable is built and usable; final GUI startup from stopped database/API/Expo passed. All 46 launcher contracts pass, including owned worker-tree cleanup, preservation of unrelated processes, quoted paths, exact API configuration/SDK 58 virtual-env resolution, QR pixel fidelity and HTTP cancellation. Real warm adoption, occupied unrelated 5080/8081 rejection without stopping their servers, duplicate invocation, GUI Ready/address state and closing-owned-servers while keeping PostgreSQL were verified. Independent review found one Important API-prefix readiness bug; reproducing tests failed before the exact initializer/environment comparison and passed afterward. Cold startup exposed a slow Metro crawl of generated archives; excluding `.local` resolved it with normal watching enabled. Lint, TypeScript, 23-route web/Android export, live iOS bundling and backend build passed. Windows screenshot capture was unavailable; actual controls/status were checked through accessibility and the QR bitmap was checked module-for-module. Physical phone interaction remains unverified by this task.

Existing provider/session/lesson/group-pass/migration record hashes stayed unchanged across restarts, and all four attempts remained. While the app was available, the account completed a badge payment: one award was added and an attempt marked paid. That legitimate concurrent learning activity was preserved; a strict all-table hash comparison was therefore replaced with the scoped comparison above, without restoring or deleting anything. Final launcher PID 37124 owns the current API/Expo, SDK 58.0.0/account `rafidrisun`, and API courseCount 5. Runtime logs/results are under `.local/launcher` and `.local/launcher-development`. No new application dependency, account reset, commit/push or deployment. Unrelated owner source/handoff/PDF changes remain untouched.

## Completed: supplied PDF/image trade curriculum (2026-10-25)

The owner supplied 35 PDF exports at `D:/Kaaj/pdf` and 21 original diagrams at `D:/Kaaj/Pics`, resolving the Figma quota blocker. All four fundamental courses are published: Electrician (4 lessons/3 groups/25 questions), Fridge (5/3/30), AC (5/4/30) and TV (5/4/40). Together with unchanged Common Safety the catalog has 22 bilingual lessons, 17 groups, 140 questions and 21 diagrams. Electrician lesson1 retains three source parts inside one lesson; all source combined groups and numeric answer positions are preserved with corrected bilingual question meanings. TV4/5 repeated source text is explicitly reconciled from supplied diagrams/quiz facts. No dependency, admin UI or database schema change was added. See [publication plan](superpowers/plans/2026-10-25-trade-course-publication.md), [source coverage](course-sources.md), [manifest](course-publication-manifest.json) and [editorial audit](course-trade-audit.md).

Independent content review read all 19 trade lessons/all 125 bilingual question choices and all 21 diagrams. Five wording/diagram findings were corrected and rechecked; no remaining material finding. Original PNG bytes remain unchanged; two JPEGs were encoded as PNG with identical decoded pixels. Misleading original drawing details have explicit nearby bilingual corrections. The 318 isolated real API/browser checks pass across every trade in both languages, including original image geometry/loading, combined boundaries, correct source scoring, failed-group reread/reload/resume, preservation of earlier passes, final-only eligibility and one badge award. The 69 existing modular browser regressions pass. A long combined-group lesson transition first failed because the mounted ScrollView retained its offset; keying the lesson screen by the derived lesson index fixes it, and the same regression now passes. Lint, TypeScript, 23-route web export, backend build (zero warnings/errors), Node publication checks and backend content validation pass. Representative phone-size English/Bengali screenshots were inspected. Physical Android/iOS operation remains unverified.

Restarted online Expo Go at `exp://192.168.68.105:8081`, SDK 58.0.0, logged-in CLI account `rafidrisun`. The current iOS bundle returnsHTTP 200, includes the LAN API and excludes temporary localhost:5101. LAN API 5080 is healthy with courseCount 5; all 21 live diagram hashes match the reviewed originals. Main record hashes are identical before/after (one provider, one session, no progress/attempts/awards, migration003 applied once). Publication tests use disposable databases/APIs per trade to respect existing request limits; no account reset, commit, push, branch switch or deployment occurred. Temporary API5101/preview8082 and all disposable publication databases are stopped/removed. Historical 2026-10-24 source blockers/runtime counts below are superseded by this publication.

## Completed: modular learning engine and Common Safety (2026-10-24)

The owner supplied Figma course materials and authorized implementation: quizzes after each lesson or explicit combined group (including Electrician2–3), Bengali translations, Common Safety derived from safety sections, corrected unsafe instructions and preparation for a future admin content publisher. This supersedes the empty catalog and single final10-question assessment. See [design/API contract](superpowers/specs/2026-10-24-modular-courses-design.md) and [implementation plan](superpowers/plans/2026-10-24-modular-courses.md).

Implementation defaults preserve80% passing for5/10-question quizzes, enforce each group before advancing and require all groups before existing simulated badge payment. Stable content IDs, revision checks, bilingual rich blocks and a catalog boundary keep course content out of screen code; an actual admin dashboard is future scope. Additive schema changes preserve existing accounts/awards.

Figma extraction reached the connected Starter/View seat's monthly MCP limit partway through. Fourteen high-fidelity node responses and11assets are saved locally, plus the full page inventory. Some course/quiz nodes remain unexported. A local.fig or ordered PDF export is needed to verify the remaining text and diagrams; do not invent or publish incomplete trade courses. A complete derived Common Safety course can use the exported safety sections. Evidence/progress is under `.local/course-implementation`; the full curriculum is not complete.

Backend schema2/API work and additive migration003 are implemented and independently reviewed. The isolated build has zero warnings/errors;31 modular PostGIS checks and117 existing API checks pass, including legacy sessions/awards/pending-attempt preservation. No prior users have been erased again.

Complete Common Safety is published for all services:three bilingual lessons,three quizzes and15questions. Independent safety/translation/content review passed. Expo readers support bilingual rich blocks, actual quiz lengths, explicit combined groups, server progress/revisions and final-only payment eligibility. Independent frontend review found rapid repeated Next/Back could skip questions or produce a negative index; captured bounded targets fix it,12 focused checks pass and scoped re-review approved.

Final integration passes69modular browser checks,46existing profile-editor checks and32actual published-content checks against an isolated real API/PostGIS database. Both languages complete all three safety groups and award exactly one safety badge, while earlier passes cannot pay. Current-source Android/iOS Hermes exports and23-route web export pass; lint/types passed after the navigation fix. Actual bilingual phone-size screenshots and local document links were checked. Broad final review found no Critical/Important issue. Its one Minor finding—contradictory old product rules—was corrected in a documentation-only wave and scoped re-review approved with no new issues. Physical-device behavior is not claimed. Evidence is retained under `.local/course-implementation` because owner changes remain uncommitted.

Runtime verified after restart: online Expo Go at `exp://192.168.68.105:8081`, manifest SDK 58.0.0 and Expo account `rafidrisun`. The live iOS bundle returns HTTP 200, includes the LAN API and grouped learning flow, and excludes temporary localhost:5101. MainLAN API 5080 reports healthy with courseCount1. Database55432 retains the existing provider/session (one each), migration003 is recorded once and no disposable test databases remain. Temporary8082preview and5101testAPI are stopped; mainAPI/Expo/database remain running. No data reset, commit, push, branch switch or deployment occurred. The four fundamental courses still require the missing Figma exports.

## Completed: profile refinements and course-material handoff guidance (2026-10-24)

The owner requested the illustrated Hire service card in profile, red Sign Out, Change Location opening signup's full-screen map, photos uploaded only on Save, and removal of the separate badges page. These are implemented. Unsaved photo/location/text drafts stay in memory through navigation; location is tentative until confirmation, and explicit Cancel discards remaining unsaved changes. Existing profile/photo endpoints remain separate, with partial-success disclosure and photo retry if upload fails. Profile badge cards and pending-payment controls retain the learning entry/recovery. See [implementation plan](superpowers/plans/2026-10-24-profile-refinements.md).

Course materials are prepared in Figma but have not been supplied. A Figma link/frame links with lesson order, service/badge mapping and explicit quiz answers are the convenient next input; an ordered PDF and original illustrations can supplement it. The Figma integration is now installed. The published course catalog remains empty until actual materials arrive.

Fresh verification: **577 app browser checks** pass (153 auth, 136 onboarding, 75 profile, 46 editor/photo/map/payment-entry, 65 terminology, 54 location, 22 typography, 18 real account/discovery, 8 safe-area). **117 PostgreSQL/PostGIS API checks** and four learning-browser checkpoints also pass, including persisted payment recovery directly from profile. Lint has zero errors/warnings; TypeScript, 23-route web export, Android/iOS Hermes exports and whitespace checks pass. Screenshots of the shared Hire card, red Sign Out, selected photo and real full-screen map were inspected in both languages.

The new location/photo/payment cases failed against the old export. Independent review found that transient error clearing could discard a failed photo draft after verification or picker cancellation; an explicit draft-ownership flag fixes it. The verification regression failed before the fix, and the final full browser/learning suites pass afterward, including picker cancellation. Initial test-harness failures were corrected at their boundaries: waiting for actual upload handling/pending data, supplying the new owned pending endpoint fixture, and using the explicit Back to profile after a hard reload. No production behavior was changed to satisfy an ambiguous test selector. Evidence is under `.local/profile-refinements` and `.local/ui-checks`.

Temporary API/preview processes were stopped, and fixtures removed only their own records/photos or disposable database. Main API5080 and database55432 remain running. Online Expo8081 reports SDK 58.0.0/account `rafidrisun`; the fresh live iOS bundle is HTTP 200, includes the new profile location route and LAN API, and excludes the temporary API URL. Physical-device gestures, picker/photo permissions and native appearance remain unverified. No dependency, backend/schema change, data reset, commit, push or branch change was performed.

## Completed: profile navigation, returning-provider entry and technician wording (2026-10-24)

The owner requested dedicated Full Profile/Edit Profile screens, a clearer overview, skipping onboarding for signed-in users, and replacing mechanic wording with technician. `/profile` now has direct Full Profile/Edit Profile actions, visible verification and account controls, plus the existing summary/service/badges. `/profile/details` is read-only; `/profile/edit` keeps private details, DOB, photo and confirmed map editing. Save returns to details; failure retains the draft, and Cancel discards unsaved text/location changes. Existing immediate photo uploads are explicitly labelled. The profile stack shares request locking and focused feedback, including browser Back during writes. See [design](superpowers/specs/2026-10-24-profile-navigation-design.md) and [implementation plan](superpowers/plans/2026-10-24-profile-navigation.md).

Every Work step now waits for account restoration without introduction content, retries account errors, and redirects signed-in providers only from the focused route. Known providers also enter profile directly from Choose. Guests keep the three introductions. Visible English/Bengali copy uses technician/টেকনিশিয়ান, including stored service displays through shared category labels. Canonical service/API/URL values remain stable. No dependency, backend/schema change or repeated data reset was needed.

Fresh verification: **531 app browser checks** pass (153 auth, 136 onboarding, 76 profile, 65 terminology, 54 location, 22 typography, 17 real account/discovery and 8 safe-area). The learning run also passes **117 PostgreSQL/PostGIS API checks** and three browser checkpoints. Two targeted map probes confirm that a changed/confirmed pin resets after Cancel or browser Back and reopening Edit, in both displayed and submitted coordinates. Lint, TypeScript, the 23-route web export, Android/iOS Hermes exports and whitespace checks pass. The new behavior failed against the prior export before implementation. Initial auth selectors still expected old category labels; updating those visible labels resolved the harness failure. Bilingual narrow/desktop screenshots were inspected. Two scoped task reviews and a final broad integration review found no remaining material issues. Reports/logs/exports are in `.local/profile-navigation`, screenshots also in `.local/ui-checks`.

During route additions the installed Expo Windows watcher included files outside the app root in generated router types because its path check expects forward slashes. The main development server was paused and the official generator rebuilt declarations from `src/app`; no dependency patch or type casts were added. Temporary APIs/previews were stopped. The real account journey removed only its fixture row/photo. Main API health passes on LAN port 5080; online Expo Go on 8081 reports SDK 58.0.0 and CLI account `rafidrisun`. The live iOS bundle returns HTTP 200 with the LAN API address and both new profile routes, without the temporary API address. Physical Android/iPhone navigation, gestures, picker/photo permissions and accessibility remain unverified. No commit, push, branch change or deployment was performed.

## Completed: input alignment and DOB picker (2026-10-24)

The owner requested steady text alignment when typing and a date picker for DOB. Shared native inputs now use natural font line metrics with explicit vertical alignment, retaining existing field dimensions/fonts/multiline padding and web styling. The DOB control is shared by signup/profile editing: native iPhone wheel picker with Cancel/Confirm, Android date dialog, and browser calendar input. Opening/cancelling does not commit a DOB; disabling resets an unfinished selection. Existing private fields, UTC-today limit, no age gate, DD/MM/YYYY draft/display and ISO API contract remain. The existing Expo UI package supplies the native controls; no dependency, backend/schema or data reset was needed. See [implementation design/plan](superpowers/plans/2026-10-24-input-date-picker.md).

Fresh verification: **242 browser checks** pass (153 auth, 50 profile, 22 typography, 17 persisted-account/discovery), as do date conversion checks in Dhaka/Los Angeles/Kiritimati, lint with no warnings, TypeScript, 21-route web export and Android/iOS Hermes exports. The date-control regression failed against the previous text input before implementation. Independent review caught the installed Android wrapper's early-year Date.UTC conversion; an existing Jetpack dialog adapter with explicit ISO-day conversion fixes it, and scoped re-review found no remaining issues. Native-only modal/reset/Android refinements received fresh lint/type/native export checks; the already-passing web/browser source was unaffected. Bilingual calendar screenshots were inspected. Logs/exports are in `.local/date-inputs`, screenshots in `.local/ui-checks/auth-*-date-picker-*`. Temporary API/previews were stopped; the real account test removed only its fixture.

Online LAN Expo Go still reports SDK 58.0.0 and CLI account `rafidrisun`; API health passes on 5080. Physical iPhone/Android baseline alignment, date-picker presentation/cancel gestures and accessibility remain to be confirmed on device. No commit, push, branch change or deployment was performed.

## Completed: private provider details (2026-10-24)

The owner requested present address, permanent address, optional workshop address, gender and DOB, and removal of previous local users. They selected a new signup step plus private profile editing. The implementation default is four required fields plus optional workshop; the question about requiredness remains open to steering. All five fields remain private; public discovery retains its existing allowlist. See [design](superpowers/specs/2026-10-24-provider-details-design.md) and [implementation plan](superpowers/plans/2026-10-24-provider-details.md).

- [x] Inspect current signup/profile/API/schema and confirm the new signup-step approach.
- [x] Reset only the local `elakar` database's provider records on port 55432: removed 3 providers, associated records and 2 photos; verified zero remaining provider-data rows.
- [x] Add migration, API validation/private persistence and integration regressions.
- [x] Add the bilingual fifth signup step, private profile read/edit and browser regressions.
- [x] Run appropriate verification/review, update documentation and restart the LAN API/Expo Go setup.

The five-screen flow is credentials → personal information → service → location → optional photo. Required present/permanent addresses are trimmed to 2–500 characters; workshop is optional and blank becomes null. Gender is male/female/other. DOB accepts DD/MM/YYYY and Bengali digits, validates actual non-future dates against UTC today, and persists as an ISO calendar date without timezone shifting or an age gate. Nullable additive migration 002 preserves legacy records. Private profile display/edit shares the same form and validation; public discovery retains its exact allowlist. No dependency was added.

Fresh verification: **117 PostgreSQL/PostGIS API checks** and **376 browser checks** pass (136 auth, 49 profile, 54 location, 8 safe-area, 22 typography, 90 onboarding, 17 real account/discovery). Lint, TypeScript, the 21-route web export, Android/iOS Hermes exports, backend build (zero warnings/errors), and whitespace checks pass. Red evidence includes missing required details on the old API/UI and a finite-date storage regression for 0001-01-01; the latter exposed Npgsql infinity conversion and was fixed with a parameterized ISO-to-date cast. The real journey also exposed test timing assumptions: it now waits for Leaflet initialization before clicking and completed sign-out navigation before reloading. Initial tests started before the integration export existed; reruns used the completed export. Independent backend/frontend task reviews and a final broad review found no actionable issues. Bilingual narrow details/edit screenshots were inspected. Logs/reports/exports remain under `.local/provider-details` and screenshots under `.local/ui-checks`.

The one-time reset removed 3 old users, their related data and 2 uploaded photos. After the real browser fixtures cleaned up, all five provider-data tables were verified empty and migration 002 recorded exactly once. Main API serves the LAN on port 5080; Expo Go remains SDK 58 on port 8081 using `http://192.168.68.105:5080`. The live iOS bundle includes the new details route/private fields and LAN URL, without the temporary API address. Temporary integration API/preview processes were stopped. Physical iPhone/Android rendering, keyboards, permissions and secure-session behavior remain unverified. Existing square-icon and narrow service-card limitations from earlier work remain. No commit, push, branch change or deployment was performed.

The first restart used `EXPO_OFFLINE=1` and `--max-workers 2` after slow Windows scanning/watcher setup. The owner then reported Expo Go's physical-iPhone sign-in check: CLI and phone must use the same Expo account (`rafidrisun`). Inspection confirmed offline mode also suppresses CLI account resolution, so the server was restarted successfully in online mode with two workers. Only repeated dependency validation is skipped on startup; account lookup remains online. Browser sign-in completed: `expo whoami` and the fresh SDK 58 manifest's `extra.expoGo.username` both confirm `rafidrisun`; LAN API health passes. No credentials were requested in chat. A successful manifest/bundle alone does not establish full device acceptance. See the README's sign-in setup and [Expo's troubleshooting](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/). No Metro configuration or app source change was needed.

## Completed: Expo SDK 58 compatibility (2026-10-24)

The owner requested upgrading the SDK 57 application for installed SDK 58 Expo Go. The checkout now uses Expo 58.0.19, React Native 0.88.0 and React 19.3.0, with the supported Expo/native dependency set. Existing bilingual behavior and API/database state are preserved. See [upgrade plan](superpowers/plans/2026-10-24-expo-sdk-58.md). Historical results below remain historical.

- [x] Read SDK 57/58 documentation and SDK 58 release/upgrade notes; inspect dependency/source compatibility.
- [x] Align dependencies and resolve required compatibility changes.
- [x] Verify dependency health, lint, types, web/native exports and affected bilingual journeys.
- [x] Update current setup/version references; restart Expo Go and verify SDK 58 manifest/API connectivity.

Compatibility changes: use public Router guard hooks, explicitly keep the custom root header opaque, and apply CSS safe-area insets to shared web containers and map overlays. Native inset handling still uses the existing library. The new browser notch regression failed before the fix and now passes. SDK 58 retains the signup draft on browser Forward; the regression now verifies retained name/phone/password and still verifies that refresh clears credentials. The onboarding test now waits for the intermediate route/visible heading before its second Next click, because retained outgoing screens remain attached during Router 58 transitions.

Fresh verification: dependency compatibility check and the complete npm dependency tree pass; lint and TypeScript pass; web export produces 20 routes; Android/iOS Hermes exports pass. All **337 browser checks** pass: 109 auth, 54 location, 8 safe-area, 22 typography, 90 onboarding, 39 profile and 15 persisted-account/discovery checks. Bengali/English safe-area screenshots were inspected. Independent read-only review found no actionable migration defects. Logs/exports are in `.local/sdk58-upgrade`; screenshots are in `.local/ui-checks`. Temporary test API/preview processes were stopped after the suites; the real account journey cleaned up its own fixture.

Expo Doctor passes **19/20 checks**. The remaining schema check rejects the unchanged 1688×593 `assets/images/logo.png` used by the three app-icon fields, because icons must be square. This pre-existing artwork/configuration issue was left outside the compatibility migration; provide appropriate square app icons before native distribution. No dependency peer checks were bypassed. npm's old SDK 57 lock/peer tree required regenerating the lockfile; unrelated direct library/tool versions, including Playwright 1.63.0, were retained. Original dependency metadata and the generated dependency backup remain under the ignored `.local/sdk58-upgrade` directory.

Final runtime verification: Expo Go serves SDK **58.0.0** at `exp://192.168.68.105:8081`; the LAN API health check passes on port 5080. The live iOS bundle returns HTTP 200 and contains the LAN API address, with no temporary test API URL. The database/API/Expo server remain running. Physical iPhone/Android rendering, gestures, GPS/photo permissions and secure-session behavior still require device testing. No .NET endpoint/schema changes, commit, push or deployment were performed; original README/API edits and handoff files were preserved. The local handoff addenda distinguish this uncommitted upgrade from the original SDK 57 remote/ZIP baseline.

## Earlier milestone record

Updated 2026-10-24. Status: multi-step provider sign-up implemented, verified and reviewed; one minor inherited narrow-card layout issue is recorded below. Three-screen Work onboarding is complete. Previous profile/location/typography updates remain in place. Native device validation and distribution remain separate follow-up work.

## Outcome and scope

Extend the existing Expo app into a working provider-registration and guest-discovery demo with .NET 10 and PostGIS. Preserve Bengali/English UI and the current design.

Confirmed behavior: four services, saved provider location, OSM/Nominatim, exactly 500 m, badge-count then nearest ordering, guest browsing/direct calling, provider phone/password accounts, simulated verification, 8/10 quiz pass after lesson review, and simulated BDT 200 bKash per badge.

The owner explicitly requested that course and quiz data stay empty now. Implement the workflow and authoring instructions without inventing content. Hosting, deadline and public access remain undecided.

## Active follow-up: multi-step provider sign-up (2026-10-24)

### Automatic signup area follow-up (2026-10-24)

The owner requested removing the approximate-area input and deriving the name from the selected location. The location screen now shows read-only detected text after GPS, a selected search result, or pin adjustment, through the existing Nominatim reverse endpoint. This supersedes the original manual-area decision recorded below. Original selected coordinates are preserved; old results cannot enable Continue for a newer pin. Empty/failed lookups require Retry or another pin. No backend contract, dependency, shared `app-ui.tsx`, customer map, or profile-editor change is needed.

Verification: the new regression first failed against the old input. After implementation, all 200 affected browser checks passed: 109 auth, 54 customer-location, 22 typography, and 15 real account/discovery checks. These cover both languages, automatic lookup, failure/empty/retry, changed pins, late responses, language changes, long names, and original-coordinate preservation. Lint, TypeScript, the 20-route web export, Android/iOS JavaScript exports and whitespace checks passed. A live Bengali reverse lookup through the existing API returned an area name successfully. Narrow/desktop screenshots were checked, and focused read-only review found no actionable issue. Browser suites fixture reverse lookup to avoid repeatedly calling the public service. Temporary preview/API processes were stopped; the owner's running Expo/API sessions were preserved. Physical-device GPS remains unverified.

### Original four-screen implementation record

Confirmed outcome: blue active Sign up/Sign in toggle; four sign-up steps for (1) name, phone, password and confirmation, (2) vertical service cards like `/hire`, (3) location like `/location`, and (4) an optional profile photo with Skip. Retain Bengali-first/English support, existing typography, sharp corners, fixed navigation, and ordinary phone/password sign-in.

Inspected constraints: registration currently submits all required fields together through the existing API. That API requires an approximate area and coordinates; the proposed location step retains the area field. Photos use a separate authenticated `/me/photo` request, so a photo failure after account creation must be retryable without registering again. Passwords and pending photo data should remain in memory, never in route parameters or persistent browser storage. No dependency, backend contract, discovery rule, simulated-verification change, or auth-specific modification to shared `app-ui.tsx` is proposed.

The owner selected separate screens and explicitly requested direct implementation in the current workspace. `/auth`, `/auth/service`, `/auth/location`, and `/auth/photo` now share a flow-scoped in-memory draft and normal back navigation. The internally stepped-page alternative was not chosen. See the [implementation plan](superpowers/plans/2026-10-24-auth-steps.md).

Likely affected modules: auth routes and draft state, service-card reuse, full-screen location-picker extension for the area field, existing photo-picking logic, translations, account journey/font regressions, and product/architecture notes. Preserve the current hire/customer location/profile behavior.

- [x] Inspect current registration, service cards, map picker, photo endpoint, and existing tests.
- [x] Confirm that the final photo step is optional and allows Skip.
- [x] Select navigation approach, document the design and implementation plan.
- [x] Implement localized steps, validation, back/draft behavior, and safe final submission/photo retry.
- [x] Verify both languages, active-tab colors, password mismatch, service/location validation, back navigation, optional photo/Skip, sign-in, and duplicate-submission/error recovery.
- [x] Run lint, TypeScript, web export and affected browser regressions; inspect narrow/desktop layouts. Report physical-device picker/GPS/back behavior as unverified unless actually tested.
- [x] Update architecture/operation notes and record actual results.

Verification: the initial regression failed on the old active-tab color. An added expired-photo-session regression then reproduced a recovery loop; clearing the completed draft before opening sign-in fixed it. Independent review found browser Back could bypass a screen-local submission lock and allow a second registration request. A delayed-request regression reproduced the editable-draft bug before the fix. Moving submission ownership, immutable input, saving/error/completion state and the lock into the shared signup provider fixed registration-pending and upload-pending navigation. All 295 final browser checks passed: 75 auth, 22 typography, 90 onboarding, 39 profile, 54 location and 15 real account/discovery checks. Lint, regenerated Expo route types/TypeScript, the 20-route web export and Android/iOS JavaScript exports passed. Screenshots were inspected in Bengali/English at narrow and desktop sizes. No physical-device check, deployment, commit or backend change has been performed. Shared `app-ui.tsx` remains unchanged by this feature.

Deferred minor review finding: at 320 px, the inherited service-card illustrations overlap parts of the Bengali descriptions. Category titles and actions remain usable. The existing owner-edited `/hire` card layout was preserved; a signup-only layout option can be a focused follow-up. Review otherwise found no remaining significant issue after the submission-race regression/fix. Working files and verification logs remain in this workspace; temporary preview/API processes were stopped without interrupting the owner's sessions.

Observed browser-history limitation: Expo 57 browser Forward rebuilds the route tree and clears its in-memory contexts. Guards restart signup safely instead of persisting passwords to restore that discarded draft; normal app/browser Back preserves entered details. Refresh also restarts unfinished signup. This tradeoff is documented rather than hidden by storing credentials.

## Completed follow-up: three-screen Work onboarding (2026-10-24)

Latest owner refinement: reverted every onboarding-specific change in `app-ui.tsx` (pattern import/rendering, custom header sizing/back fallback, body-font export and explicit-font override), preserving the earlier shared typography and language-button changes. The root layout again uses the standard header for all routes. Removed the unused patterned section from the onboarding component while preserving the owner's centered layout; the blue English description font is now local to that component. Standard back behavior uses existing history or `/choose` for fresh direct links. Plain-background regression failed before the revert, then all 90 onboarding checks and 22 typography checks passed, along with lint, TypeScript, and the 17-route web export. Screenshots were inspected in both languages. Native/device checks were not repeated for this refinement. Earlier records below describe the superseded header design.

Subsequent owner refinement: removed the Work/কাজ top-bar title on all three onboarding screens, retaining back navigation, language switching, background and spacing. Removed the unused title translations and updated the browser regression. The new absence check failed before removal; all 78 onboarding checks then passed in Bengali/English, along with lint, TypeScript and the 17-route web export. Screenshots were inspected in both languages. Native exports/device checks were not repeated for this text-only removal. Earlier verification below records the original three-screen implementation.

The owner approved direct implementation in the current workspace. `/work`, `/work/nearby`, and `/work/badges` now replace the single overview using the supplied `register.png`, `nearby calls.png`, and `badge.png` under `assets/images/onboarding`. The shared presentation preserves Bengali/English support, fixed navigation, current heading fonts, and existing guest/account destinations. It uses meaningful existing descriptions rather than lorem ipsum. The final action waits for account loading. Only the reference's next arrows are circular; the final action remains rectangular. No new dependency, API/database change, or persistent onboarding flag was added.

See the [implementation plan](superpowers/plans/2026-10-24-work-onboarding.md). The onboarding test failed against the former overview, then passed against the implementation. Independent review found a Work-header/language-button overlap at 200% text on narrow screens; a new regression reproduced it, and a flexible, growing header fixed it in both languages. The final 72 onboarding checks cover images, fonts, translations, app/browser/direct-link back navigation, guest/provider destinations, account loading, and 320/390/1280 px layouts with enlarged-text checks. Screenshots for every step/language are under `.local/ui-checks/onboarding-*`. All 202 browser checks passed (72 onboarding, 22 typography, 39 profile, 54 location, 15 real account/discovery journey), along with lint, TypeScript, the 17-route web export, and Android/iOS JavaScript exports. The native exports include all three owner-supplied PNGs and the decorative SVG. No review findings remain deferred. Physical-device rendering, native gestures and screen readers remain unverified. Earlier work below is preserved.

Work remains uncommitted in the requested current workspace. Review covered the scoped working files rather than a commit-range package to preserve existing unrelated changes. Temporary preview/API processes were used without stopping the owner's Expo Go/API sessions. No deployment or backend behavior change was performed.

## Follow-up: reference-inspired profile (2026-09-26)

The approved profile redesign uses a square photo/name/earned-badge summary, an expandable View Full Profile section for existing account details/actions, a read-only Selected Service card, and bordered safety/fundamental badge cards. Original badge PNGs appear in colour when earned; grey SVG variants preserve the supplied shapes and interior details when locked. Unlock enters the existing course flow. Bengali-first/English support, urmi colours, Li Subha headings, real API state and the empty published course catalog remain intact. Ratings, completed-job counts and service changes were explicitly excluded. No dependency, backend contract or database change was needed.

Verification: the overview test failed before implementation. A visual check then caught flat tinting hiding the badge's interior tools; a pixel regression failed against that version and passed with the detail-preserving SVGs. Lint, TypeScript, the 15-route web export and Android/iOS JavaScript exports passed. All 39 profile checks passed at 320, 390 and 1280 px in Bengali/English, as did the 15-check account/discovery journey and the learning suite (38 disposable PostGIS checks plus 3 browser lesson/quiz/payment checks). Read-only review found no actionable issues. Preview screenshots are in `.local/ui-checks/profile-*.png`. Physical Android/iOS rendering and interactions remain unverified. User-owned asset moves and language-button styling were preserved.

## Follow-up: explicit location search (2026-09-26)

The owner replaced debounced typing search with an urmi-colored Search button at the right end of the input. Only that button or keyboard Search sends a request; typing clears/cancels old results without starting another request. Same-query retries are supported. The existing Photon endpoint, GPS/pin selection, bottom Search Technician action, sharp corners and provider forms are unchanged. This supersedes the debounce behavior in the historical update below.

Verification: the no-request-while-typing regression failed against the previous build, then passed after the change. Lint, TypeScript and the 15-route web export passed. The updated 38-check location suite and existing 15-check browser journey passed against an isolated local preview, including Bengali/English layouts, inline button placement, keyboard submission, retries and stale-response cancellation. Physical-device keyboard checks remain outstanding. No backend behavior or dependency changed.

## Previous update: location screen and sharp edges (2026-09-26)

Requested outcome: an edge-to-edge customer map with a floating white location/search/GPS panel, debounced place suggestions, and one bottom Search Technician action opening results. Remove rounded corners throughout the application. Preserve Bengali-first/English support and the existing fixed navigation.

- [x] Reuse the location picker and map bridge in a dedicated customer location route; retain provider form confirmation.
- [x] Add cancelable, debounced suggestions and protect against stale results; select a point before enabling technician search.
- [x] Proxy autocomplete through configurable Photon with cache/request coordination (public Nominatim forbids autocomplete). Keep explicit Nominatim lookup for provider forms.
- [x] Make iframe/WebView fill their containers and keep OSM attribution/controls visible around overlays.
- [x] Remove app-owned corner radii, including embedded map controls.
- [x] Verify frontend/backend builds, API behavior, and browser journeys in both languages, including GPS denial, debounce, selection, next-page/back navigation and small viewport layout.
- [x] Update product, architecture and operation notes with actual verification and remaining device checks.

No new package or paid service is needed. Photon is used to satisfy typing-based suggestions; its host remains server-configurable. Native keyboard, safe-area and GPS behavior still need physical-device verification.

Verification for this update: lint and TypeScript passed; web export produced 15 routes; Android/iOS JavaScript exports passed. The backend built to an isolated `.local` output with zero warnings/errors, and all 38 API checks passed, including the new Photon adapter fixtures. The 15-check account/discovery browser journey and 33 location checks passed in Bengali and English at 390×844 and 320×568. Screenshots are under `.local/ui-checks`. Static-web testing caught and fixed a query-parameter hydration mismatch; screenshot review caught and fixed a pin hidden by the panel on short screens. Read-only code review found no additional issues. A live public Photon Dhaka lookup succeeded outside the network sandbox.

Environment notes: the normal backend build was blocked by the existing running API's locked executable, so no user process was stopped. The existing Expo development server stalled on page responses; final browser journeys used an isolated exported preview on localhost:8082 with a temporary API on localhost:5101. Restart the normal API/Expo sessions to use the new endpoint/routes. No hosting or deployment was performed. Browser viewport checks and JavaScript exports do not establish real iPhone/Android behavior.

## Previous setup record

The previous planning phase inspected the prototype, created the product/architecture documents and elakar-plan skill, preserved the versioned Expo instruction, and recorded the product interview. This implementation read that skill and continued under the owner's explicit request to complete the project.

## Implementation checklist

- [x] Reuse existing routes, shared UI, styling, illustrations, and language context.
- [x] Add .NET 10 API under backend without moving Expo source.
- [x] Add PostGIS schema/migrations and isolated repeatable Windows setup.
- [x] Replace in-memory demo accounts with password hashes and persistent revocable sessions.
- [x] Add simulated verification and server-enforced discovery eligibility.
- [x] Implement GPS, OSM pin selection/confirmation, manual fallback, and explicit Nominatim place search.
- [x] Save/edit provider profiles and locations; add bounded profile-photo upload.
- [x] Query only eligible providers inside 500 m, ordered by distinct badge count then distance.
- [x] Remove sample listings, ratings, job counts and inappropriate public fields.
- [x] Implement server-side lesson progress, score validation and owned attempts.
- [x] Require lesson review before retries and at least 8/10 before simulated payment.
- [x] Award badges transactionally and idempotently; allow unfinished payments to resume.
- [x] Remove sample lesson/question data; publish an empty course catalog and empty UI state.
- [x] Add a blank draft generator, validator and course-authoring guide.
- [x] Document startup, API contracts, native connection configuration and local persistence.

## Acceptance evidence

| Check | Actual result |
| --- | --- |
| .NET 10 build | Passed, zero warnings/errors |
| NuGet vulnerability check | No vulnerable backend packages reported |
| Empty content validator | Passed: 0 courses |
| Expo 57 dependency compatibility | Passed after compatible patch updates |
| npm run lint | Passed |
| TypeScript --noEmit | Passed |
| Expo web export | Passed: 14 static routes |
| PostGIS integration suite | 31 behavioral checks passed |
| Chrome browser journey | 15 checks passed in Bengali and English, including phone-width viewports |
| Native Android/iOS JavaScript export | Passed: both Hermes bundles |
| Browser lessons/quiz/payment against disposable content | Passed: 3 additional checks, including Bengali retry and award |
| Documentation links and dependency lockfile | Passed |
| Explicit live Nominatim lookup | Passed: Dhaka search returned places |
| Git diff whitespace | Passed |

The integration suite creates an isolated database and temporary fixture catalog, then deletes them. It checks the 499.9 m / 500.1 m boundary, exact service/verification filters, private-field exclusions, password/session behavior, unauthorized edits, forged scores, review prerequisites, 8/10 eligibility, payment ownership, distinct awards, sorting, and persistence across API restarts.

Browser checks cover real account creation, explicit pin confirmation, simulated verification, photo upload, editing, reload/session restoration, incorrect password feedback, sign-out, guest discovery with denied GPS and a manual map point, bilingual empty states, and no browser runtime errors. Testing found and fixed a payload collision where the saved-location object overwrote edited profile fields.

The map layout now stays steady when choosing a pin after GPS denial. Automated selection uses the map's visible center after focusing/scrolling the iframe.

## Remaining validation and decisions

- [ ] Test on physical Android and iOS devices: allow/deny GPS, map gestures, photo picker, secure session restoration, direct phone action and network interruptions.
- [ ] Build/sign native distributables on the appropriate platform/toolchain.
- [ ] Owner supplies course material when ready; follow [course-content.md](course-content.md).
- [ ] Owner chooses hosting, budget, deadline, public access and map/geocoding hosts.
- [ ] Address/reevaluate upstream dependency advisories before public distribution.

The native bundles and mobile browser viewport checks do not claim device testing. No public deployment or purchase was performed. The Docker alternative has not been run on this machine.

npm audit reports 14 moderate findings through the existing Expo dependency tree, rooted in [decode-uri-component](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr) and [uuid](https://github.com/advisories/GHSA-w5hq-g745-h8pq). The suggested automatic fixes include incompatible Expo downgrades; those were not applied. The newer decoder is ESM while the current query-string dependency uses CommonJS, so an untested transitive override was not added.

## Local operation and recovery

Use [README.md](../README.md) to start the API/database and app. The current Windows setup keeps its database on port 55432, API on 5080 and Expo web on 8081. It leaves the existing PostgreSQL service unchanged.

Back up the database and uploaded photos. Preserve .local/pgdata and its password file when restarting. Add new migration files for schema changes; do not rewrite already-applied migrations. Keep database credentials out of Expo's public environment variables.

## Continuing with the skill

Ask: “Use elakar-plan to plan and implement the next feature.” Read [product.md](product.md) and [architecture.md](architecture.md) first. The skill does not add a permission gate to an authorized implementation request.
