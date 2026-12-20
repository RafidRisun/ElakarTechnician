# Elakar Technician architecture

## AI learning service

### Python package boundaries

The [learning package](../backend/ai-learning/README.md) exposes two processes. The [FastAPI factory](../backend/ai-learning/elakar_learning/api/app.py) protects the private routes and the [worker](../backend/ai-learning/elakar_learning/worker.py) polls PostgreSQL for import and indexing jobs. Both use the same [application service](../backend/ai-learning/elakar_learning/application/service.py) and [processor](../backend/ai-learning/elakar_learning/application/processor.py). The HTTP process handles interactive generation and grading.

[Startup](../backend/ai-learning/elakar_learning/bootstrap.py) connects the application interfaces to the Gemini, PDF and PostgreSQL adapters. The domain defines the operation types, validated model responses and bilingual content rules. The application owns retries, checkpoints and evidence selection. Tests can supply a deterministic model without changing global state or replacing the database.

### Release configuration (2026-12-19)

The [Ubuntu deployment](ubuntu-docker.md) supersedes earlier pilot and service-startup guidance. Local services use [Docker Compose](docker-desktop.md). The optional learning configuration supplies the same private service token to the API and Python. Only the Python processes load the Gemini key from the private settings file. They connect through an AI-only PostgreSQL login. A database session advisory lock admits a single worker and exposes its presence to the authenticated readiness check. Course Studio checks private storage, the worker, the API and database before enabling uploads. Readiness makes no Gemini call.

The Docker image includes Tesseract with the Bengali and English language packs. Vision measures the rendered page without source metadata before considering overlapping regions. The final bilingual draft has a longer model timeout than interactive assessments. Publishing a course queues indexing of that immutable revision. The worker splits Bengali and English blocks into overlapping passages, including table cells and captions. Each vector carries the model, revision, lesson, block, language, chunk number, citations and a hash of the approved block. An atomic replacement keeps the prior complete index available during a rebuild.

The web-first release serves the static Expo site and Course Studio from Vercel. The browser uses the current `.vercel.app` origin. [Middleware](../middleware.ts) sends API, Leaflet, vendor and media requests to a fixed HTTPS origin on the VPS. Provider and admin cookies remain first-party, HttpOnly and path-scoped. Only the production origin can write. A shared edge token authenticates client IP forwarding before rate limiting. Host nginx terminates upstream TLS and proxies to the .NET container on loopback. The private database, FastAPI and worker have no published ports. Source PDFs stay outside all public roots. The local demo independently serves the frontend from nginx.

### Large scanned books and Gemini Vision (2026-12-13)

**Implemented locally.** [LR-11 through LR-13](prd.md#5-badge-learning-and-administration) extend the December 12 implementation below. See [limits, component changes and acceptance](ai-learning-plan.md#large-scanned-books).

- Course Studio uploads whole books through resumable requests to .NET. Replace fixed source size, count, page and text ceilings with private streamed storage, checksum verification and durable job references. Keep each request small enough for the proxy and server. Progress and excerpts must remain readable without returning every page at once.
- The Python worker uses local Bengali/English OCR and selective Gemini Vision. Create valid independent PDF parts locally for visual processing, each below the provider size ceiling and within its page and token budgets. Process sequentially and record the mapping back to the original file and page. Keep completed parts through restarts and quota waits.
- Synthesize one five-lesson draft across all sources. Exclude mathematics from all lesson and assessment content, including visuals and feedback. Preserve document citations and score metadata. The quiz continues to retrieve only the approved lesson. Its two normal generation calls are independent of import volume.

### Existing service boundaries

**Replacement implementation, 2026-12-12.** [PRD LR-01 through LR-10](prd.md#5-badge-learning-and-administration) define the replacement. The structure is **badge → five ordered lessons → one quiz per lesson**. One shared Common Safety curriculum and four trade curricula yield 25 lessons and 25 quizzes. The local implementation uses the following service boundaries.

```mermaid
flowchart LR
    Admin[Course Studio] --> Vercel[Vercel]
    App[Public website] --> Vercel
    Vercel -->|Authenticated HTTPS| Proxy[Ubuntu nginx]
    Proxy --> API[".NET 10 API"]
    API -->|Private requests| AI[FastAPI and worker]
    AI -->|Permitted content| Gemini[Gemini API]
    API --> Core
    AI --> Index
    subgraph PostgreSQL
        Core["Courses, attempts, invoices, badges and PostGIS"]
        Index["AI jobs, sections and pgvector"]
    end
```

| Boundary | Responsibility and access |
| --- | --- |
| Expo and Course Studio | Use the existing authenticated .NET endpoints for content, sessions, progress, invoices and administration. No model credentials or direct database access. |
| Public .NET 10 API | Authorize uploads, validate drafts, publish immutable revisions, assign allowed lesson IDs, store conversations and enforce eligibility. Validate grading evidence, compute scores and commit progress. Keep all invoice, entitlement and ranking writes here. |
| Private FastAPI service | Extract PDF text, OCR low-quality pages, combine sources by badge, build bilingual drafts, embed approved blocks, retrieve passages, ask Gemini for questions and evaluate answers. Run long imports in a resumable worker using the same Python package. Only the private service and worker hold model credentials. |
| PostgreSQL with PostGIS and pgvector | Retain the existing relational catalog and PostGIS discovery data. Use an isolated `ai` schema for extraction, job state and derived vectors. Restrict Python to that schema. .NET supplies approved content through a versioned private contract. Keep EF as the migration authority and provision extensions separately. |

Use authenticated service requests over a private interface. .NET records durable work in the same transaction as the import or publication event. A dispatcher retries by operation ID. Python records the job once and returns status or structured results. Accept results only for the expected operation, draft version or publication hash. No database transaction spans an inference call. Source files stay in private storage outside public uploads.

**Source and publication model.** A badge revision references one or more private PDFs by checksum and document ID. Track extraction method, confidence and page number per page, including figure and table references. Retain document and page provenance per lesson block. Validate exactly five ordered lessons with a one-to-one quiz definition. A quiz definition identifies the lesson and generation rules. Questions are created per attempt. The old course key may remain an internal identifier. No intermediate hierarchy is required.

**Retrieval and scoring.** Index the approved publication separately from raw PDF extraction. Restrict evidence to one badge, revision and lesson before ranking. Freeze five easy, distinct questions and their rubric in one generation request. Enforce uniqueness only within the attempt. Grade together in a second request. A close answer showing partial understanding earns one point. A direct contradiction or unrelated reply earns zero. .NET applies 4/5 per quiz and requires five separate passes before invoice eligibility. Admins control live activation.

**Replacement and record lifetime.** Remove the old catalog from active discovery, seeding, retrieval and assessment. Keep prior qualifications and financial records independent of deleted content. Separate resumable replies and transient OCR files from durable progress. See [record lifetime](ai-learning-plan.md#what-to-keep-and-why) for proposed cleanup rules.

Migration 20261212140000 adds schema 3, resumable quiz sessions, a .NET dispatch queue and the private `ai` schema. Migration 20261219140000 converts the previous array column to pgvector `vector(768)` and queues a backfill from the latest approved publications. The Python worker uses Google’s SDK for embeddings and LangChain structured output for generation and grading. The .NET API owns session state, grading commits, invoices and entitlements.

For each new quiz, [retrieval](../backend/ai-learning/elakar_learning/application/retrieval.py) embeds the lesson titles and a learning objective. PostgreSQL scopes the search to the exact badge, revision, lesson and model, then ranks up to 24 distinct blocks by minimum cosine distance. Exact ranking avoids dropping candidates from these small filtered sets. The generation workflow verifies block hashes and sends only matching approved evidence to the question generator. Missing or stale evidence delays generation. Private rubrics and cited evidence stay bound to the attempt for grading. Learner replies never become search queries. Use [reindexing](ubuntu-docker.md#5-acceptance-and-ai-recovery) after a model change.

The dispatcher reuses operation IDs and bounds transport retries. Python persists leases, quota delays and checkpoints in the private schema. A technical failure leaves submitted answers available for retry. Each quiz normally uses one generation call and one grading call in addition to embeddings.

Migration 20261213140000 adds admin-owned upload offsets and private document, page and synthesis checkpoints. New imports send file references through the database work records. The PDF content lives in a shared private directory outside the .NET web root. Course Studio uses incremental SHA-256 from `@noble/hashes` so the browser can match the same bytes after reselecting a book, including on the local Docker site. Each upload request carries up to 1 MiB. Python caches extraction by checksum and processing version and serves bounded page excerpts through the .NET Studio API. Older queued work can materialize its previous inline files on first processing. Publication validates PDF citations against completed imports for the same badge. The public API serves uploaded figures only when referenced by an active publication. Admin-authenticated preview can serve draft figures. See the [implementation sequence, data contract and recovery plan](ai-learning-plan.md).

## Existing implementation

**Password recovery (2026-11-24).** Migration 010 extends the shared SMS challenge store to cover password reset. Only the account’s permanent, SMS-verified number can receive a recovery code. The public send response does not disclose eligibility. Confirmation consumes the provider-bound code, updates the password hash and revokes that provider’s web and native sessions in one PostgreSQL transaction. The app then returns to sign-in. Recovery uses the same send caps and cooldown as signup and account verification.

The API records a reservation before queuing a single gateway attempt. The HTTP response returns independently of gateway latency. Requests for unknown or unverified numbers receive the same response and cooldown, without spending the app-wide SMS allowance. If an API process stops during dispatch, the reservation still counts and the server does not automatically resend.

**Phone verification (2026-11-24).** Migration 009 records real verification on the provider and stores purpose-bound challenges in PostgreSQL. Live signup verifies the code in the transaction that creates the account. Existing providers sign in and verify their registered phone on Profile. Live discovery selects providers with a real verification timestamp. The local demo uses its separate simulated flag. All API instances share the send ledger for the rolling five-per-phone and five-app-wide limits.

Updated 2026-11-23 (requirements note; implementation remains unchanged). The Expo SDK 58 / React Native 0.88 / React 19.3 application is connected to a .NET 10 API and PostgreSQL/PostGIS. The owner selected a VPS for backend hosting. The December Docker plan above covers deployment. The approved readability refactor groups behavior by feature and uses TanStack React Query v5 for server state.

**Manual bKash invoices and quizzes (2026-11-24).** Migration 005 stores one non-expiring invoice per provider and badge. `BadgeInvoices` checks the stored qualifying attempt and can reopen the original invoice after a course update. The provider screen and PDF use the same invoice values. Migration 006 ties per-badge entitlements and admin history to the reviewed invoice. Profile and discovery select their badge source from the server payment mode. Migration 007 stores the ordered question positions for a provider's quiz draw against an immutable course revision. Course Studio supports both fixed quizzes and expanded banks. The versioned bundled catalog upgrade publishes new banks only when the existing publication and draft match the original. See the [current plan](current-plan.md).

Migration 008 allows variable draw lengths and scores. Each randomized group stores an admin-selected `attemptSize`. Publication checks that it fits the bank. The quiz service shuffles the full bank and records the first `attemptSize` positions. Grading and badge eligibility use the recorded attempt total, including for attempts earned before migration.

**Retired Common Safety AI practice.** The former Workers AI integration used the published Safe Isolation lesson, saved one practice conversation per provider and kept practice scores separate from qualification. The [current setup](../README.md#run-pdf-learning-locally) covers the replacement.

Mobile-only release boundary (owner-confirmed 2026-10-31): Android/iOS store apps only; no public Expo web-app deployment. Retain web source for development verification. Deploy the HTTPS API, media and backend-served map HTML/JS needed by the native WebView, plus any required privacy/support/account-deletion URL resources. These supporting endpoints do not imply publishing the full web application. The owner has no Elakar-specific domain yet; API hostname choice remains open. The existing website/domain is client-owned; previously reported DNS access does not establish ownership or permission to reuse it for Elakar. Preserve it separately. The earlier three-platform release and blanket badge/payment deferral references below are historical; the 2026-11-23 update above governs manual payment scope.

Historical planning update 2026-10-30 (public-web scope superseded 2026-10-31; badge/payment deferral superseded 2026-11-23): the owner prioritized real SMS verification and a live web/Google Play/Apple App Store release, with badges showing "Coming soon". Badge functionality and bKash payments moved together to the final post-launch workstream; the earlier merchant/payment invitation gate was superseded. Phone/password accounts, SMS recovery and no email remain the identity direction. Hosting remains the owner's Ubuntu 24.04 Linux VPS (2 vCPU cores, 4 GB RAM, 300 GB storage); workload, available resources, CPU architecture, domain/access and deployment design remain open. The earlier [roadmap](pilot-roadmap.md) proposed disabling live badge/learning/payment entry points while retaining their source. That blanket isolation proposal is superseded by the manual first-release requirement; demonstration awards still must not confer live privileges. The sections below describe the existing local application, not an implemented manual-payment flow.

## Structure

    Expo Router screens (Android / iOS / web)
        +-- shared UI and twrnc styling
        +-- Bengali / English language context
        +-- feature API functions and account-scoped React Query cache
        +-- workflow contexts for unsaved signup/profile/admin drafts
        +-- Expo Location and ImagePicker
        +-- iframe / WebView --> backend-served Leaflet + OSM
        +-- .NET 10 API
              +-- EF Core + Npgsql --> PostgreSQL 18 + PostGIS 3.6
              +-- cached, coordinated Nominatim proxy
              +-- cached Photon place suggestions
              +-- backend-only course catalog
              +-- uploaded profile photos

Frontend source stays in src. The API is alongside it under backend/ElakarTechnician.Api. Opening this repository gives Codex access to both; a separate task/directory is unnecessary.

| Concern | Implementation |
| --- | --- |
| Screens/navigation | src/app and Expo Router |
| Shared UI | src/components/app-ui.tsx; shared AppText/AppTextInput, HeadingText, colors and illustrations |
| Fonts | src/constants/fonts.ts; local Li Subha Letterpress and Averia Serif Libre assets, loaded by the root layout |
| Translations | src/i18n/translations.ts and features.ts |
| API/session transport | src/lib/api.ts |
| Provider account state | src/features/auth/provider-session.tsx; profile is read from Query cache |
| Signup/profile routes and drafts | src/app/auth and src/app/profile route adapters; src/features/auth/signup-flow.tsx and src/features/profile/profile-flow.tsx |
| Server loading/cache | src/lib/query; feature-specific query hooks and API functions |
| Map selection | src/features/location; shared src/components/map-frame.tsx and map-frame.web.tsx |
| API startup | backend/ElakarTechnician.Api/Program.cs |
| Auth/profile | Features/Auth and Features/Providers |
| Storage/search | Infrastructure/Persistence; Features/Providers/ProviderQueries.cs; unchanged versioned Sql migrations |
| Lessons/quiz/awards | Features/Learning endpoints, queries and transaction-owning workflows; Shared/Courses |
| Nominatim | Infrastructure/Maps/Geocoder.cs |
| Submitted place search | src/features/location/use-place-suggestions.ts and Infrastructure/Maps/PlaceSuggestions.cs |
| Shared map | wwwroot/map.html, map.js, vendored Leaflet 1.9.4 |
| Course input and administration | PostgreSQL drafts/publications behind async ICourseCatalog; one-time archive import and separate `/admin` Course Studio |

## Following a feature

Start from its route in `src/app`, which adapts the URL to a feature screen. Each feature under `src/features` owns its screens, API functions, query hooks and local workflow components. Shared visual primitives remain in `src/components`. `src/domain` defines stable service/badge keys, coordinates and rich lesson blocks without importing image metadata. HTTP/error/token mechanics live in `src/lib/http`; the API base initializer remains in `src/lib/api.ts` and selects the current web origin for the Docker build.

For discovery, follow `src/app/mechanics.tsx` through `discovery-api.ts` to `ProvidersController`, `FindNearbyProviders`, and `EfNearbyProviderSearch`. PostGIS applies the radius and ordering. The app uses `useInfiniteQuery` with exact coordinate keys and 30-second freshness. Changing the service or pin changes the query, and appended pages deduplicate provider IDs.

The API follows the [Clean Architecture rebuild](backend-rebuild-plan.md). Controllers handle the HTTP contract. Application owns use cases and the interfaces their data operations require. Domain holds shared rules such as Profile validation and quiz scoring. Infrastructure owns EF Core, PostgreSQL commands, and external integrations. `Program.cs` connects the layers through registration. `npm run test:architecture` checks the inner assemblies and controller dependency boundaries.

For learning, follow the feature screens and hooks through `learning-api.ts` to `LearningController` or `BadgeInvoicesController`. Application use cases invoke Infrastructure operations that keep EF and PostgreSQL commands on the same transaction for coordinated writes.

For admin authoring, follow `/admin/courses/[id]` -> `features/admin/components/course-editor.tsx` -> named admin API functions -> `Features/CourseAdmin` endpoints/editor/draft store/publication. Confirmed server snapshots are cached; unsaved content stays local. A background session expiry clears the admin cache and hides the mounted editor behind reauthentication. The same administrator can recover their working draft; another administrator receives a fresh editor. Old-generation writes cannot apply afterward.

## Reading the commented source

First-party source modules now explain their role and the non-obvious steps inside their workflows. Start with `src/app/_layout.tsx` and backend `Program.cs`, then follow one route into its feature API function and backend workflow/query. Comments distinguish saved Query data from temporary drafts, explain why asynchronous results need session guards, and identify which database operations must share a transaction. Supporting scripts explain their fixture, process and cleanup ownership rather than requiring a reader to infer it from commands.

Applied SQL migrations are kept unchanged. Read their table definitions alongside the query/workflow comments:

| Migration | Responsibility |
| --- | --- |
| [001_initial.sql](../backend/ElakarTechnician.Api/Sql/001_initial.sql) | PostGIS, providers and their spatial indexes, sessions, lesson progress, quiz attempts and earned badges. |
| [002_provider_details.sql](../backend/ElakarTechnician.Api/Sql/002_provider_details.sql) | Private addresses, gender and calendar DOB; legacy accounts may have missing values. |
| [003_modular_courses.sql](../backend/ElakarTechnician.Api/Sql/003_modular_courses.sql) | Group-level quiz passes, attempt question totals and final badge qualification. |
| [004_course_admin.sql](../backend/ElakarTechnician.Api/Sql/004_course_admin.sql) | Editable course tables, immutable publications, the import-once marker and separate admin accounts/sessions. |

JSON files remain valid data/configuration without inline comments: `app.json` configures Expo, `tsconfig.json` sets TypeScript/aliases, `package.json` defines dependencies/commands, and backend `appsettings.json` supplies server defaults. The source `Content/courses.json` is an initial bootstrap/archive; the running course editor and learner catalog use PostgreSQL. Vendored libraries, generated output and published curriculum assets are not annotated as application code.

## State, cache and refresh rules

One QueryClient is created per application instance. Query keys separate `public`, `provider` and `admin` data; private keys include an authentication generation and owned resource keys include the account ID. Login/logout/expiry cancels and removes only that realm's cache. Provider session restoration waits for native SecureStore within the session query; storage/network failures stay distinguishable from a known guest. Earlier SecureStore reads cannot replace a newer token. Web retains HttpOnly cookies and native retains opaque-token storage.

Saved profiles, current course/progress, attempts, pending badges and admin server snapshots belong to Query. Signup/profile/admin drafts, selected photos, question choices, navigation guards and synchronous write locks belong to their workflows. Background reads cannot adopt over dirty forms. Confirmed writes cancel older competing reads before updating the affected cache, and recheck their session generation after awaits. Detail/photo writes remain separate with explicit partial-save recovery.

Current course/session data revalidates on relevant route/app focus and reconnect; transient failures retain readable cached content. Discovery uses 30-second freshness. Submitted place lookup disables focus/reconnect refetches and automatic retries, so typing/language changes alone cannot submit a lookup. Area lookup preserves coalescing and matching pin/language guards. Native focus/connectivity uses AppState/NetInfo with subscription cleanup. Unknown Internet reachability does not disable a local LAN API.

Reads retry eligible transient failures at most once. Writes do not retry automatically, queue offline or persist. Caches remain in memory; passwords, tokens and base64 images are not Query data or persisted mutation payloads. The separate admin transport never expires provider sessions.

The API is still one deployable .NET project. `Program.cs` assembles services/middleware and feature mappings; feature contracts name the existing camelCase responses. `Infrastructure/Http` owns origin/session/error handling and server-generated request correlation. Logs use request IDs, route/status/code or exception type rather than credentials, payloads or exception messages/stacks. SQL migrations, static URLs, course serialization and revision hashes are unchanged.

Use `npm run test:unit` for deterministic transport/cache/learning/admin contracts, `npm run format:check` for TypeScript formatting and `npm run lint` for import boundaries. The native exports check compilation, not physical-device behavior. OpenAPI generation, form-library adoption, persistent offline caches and deployment capacity changes remain separate follow-ups.

Npgsql is the added backend package. Parameterized SQL makes spatial semantics and transactions explicit; no ORM or Redis is needed. Expo dependencies provide GPS, SecureStore, photo selection, and the native WebView. Leaflet is served locally with its license instead of fetching JavaScript from a CDN.

## Typography

The root layout loads the local font assets with `useFonts`, including in Expo Go, before rendering the app. Bengali remains the default language. `HeadingText` retains Li Subha Letterpress for Bengali headings. In English, `AppText` uses Averia Serif Libre when the resolved text color is `colors.urmi`, choosing the bundled bold face for weights 600 and above (or `bold`), otherwise regular. The face itself carries its weight, so the style is normalized to `normal` to avoid native font substitution. Other English text and `AppTextInput` use Arial on iOS and an Arial-first web font stack; Android uses system `sans-serif` until a licensed Arial asset is supplied. Bengali body text keeps its existing system fallback. The language toggle specifies its label's language rather than the active page language.

Use the shared text/input components for new app UI; React Native does not inherit font styles from a parent View. Averia files and their SIL Open Font License are stored in `assets/fonts/AveriaSerifLibre`. The embedded map sets its document language and applies an Arial-first stack to its own English hint/error text. External place/tile labels and browser/OS-owned controls retain their own typography.

`InfoIcon` uses semantic field names shared by both platforms: `info-icon.web.tsx` imports Feather SVGs from `react-icons/fi`, while the native renderer uses `@react-native-vector-icons/feather` with dynamic `expo-font` loading for Expo Go. This keeps browser SVG elements out of native bundles. `FieldLabel`, optional button icons, Full Profile rows and existing contact-icon adapters use this renderer. Icons are decorative; translated input and action labels remain accessible.

`AppTextInput` normalizes native vertical padding/alignment and removes forced line height, so the font's natural metrics position placeholders and typed text. Field height and explicit multiline padding still provide spacing; web styling and font selection are unchanged. The owner's reported iPhone baseline shift matches React Native's native line-height behavior; physical device confirmation remains required.

## Work onboarding

`/work`, `/work/nearby`, and `/work/badges` render steps 0–2 of `src/features/auth/work-onboarding.tsx` for guests. Every step shows neutral loading while the account restores, offers retry on account errors, and redirects signed-in providers to `/profile` without showing introduction content. Only the focused step redirects, including direct links. `/choose` also sends a known provider's Work action directly to `/profile`. No API contract or persisted onboarding flag is added.

Successful sign-in, completed signup and signed-in introduction redirects use `src/features/auth/provider-entry-redirect.tsx`. It dismisses the guest/auth stack to `/choose` (or replaces the current entry with that fallback), then pushes `/profile`. Back from the overview therefore returns to Choose with the session intact, instead of reopening a retained introduction that redirects back to Profile. Incomplete registration/photo recovery keeps its existing auth stack until completion.

Each guest introduction has its own stack entry for app/browser/device back. They use the same fixed `TopNavigation` as other screens: back button and language toggle, with no title, pattern, or onboarding-specific sizing. With navigation history, back returns to the preceding screen; fresh direct links use the standard `/choose` fallback. The shared screen scrolls on short/enlarged-text layouts. The final guest action opens `/auth`.

The supplied PNGs in `assets/images/onboarding` are unchanged; photo banners use cover sizing and the badge illustration uses contain. No patterned background is rendered. Titles/descriptions and accessible next labels live in `src/i18n/translations.ts`. Onboarding descriptions use a local native text style for Arial/system sans-serif in English. Shared `app-ui.tsx` has no onboarding-specific exports, font overrides, navigation props, or styling; the earlier shared typography rules remain intact.

## Accounts and public data

Phone/password sign-in uses normalized Bangladesh mobile numbers. ASP.NET Core Identity hashes passwords. Sessions use random opaque tokens, stored as SHA-256 hashes, with 30-day expiry. Web uses an HttpOnly SameSite=Lax cookie; native uses Expo SecureStore.

### Provider registration screens

`/auth`, `/auth/details`, `/auth/service`, `/auth/location`, and `/auth/photo` form a five-step nested stack under `src/app/auth/_layout.tsx`. `SignupProvider` owns only the in-memory draft; credentials, private details and photo data never enter URLs or persistent storage. The standard root header stays fixed, with no auth-specific changes to `app-ui.tsx`. The active signup/sign-in tab uses urmi with white text. Sign-in remains one phone/password form.

The private details step reuses `src/components/private-details.tsx` with the profile editor. `src/lib/private-details.ts` validates required present/permanent addresses, gender and DOB plus an optional workshop address, converts Bengali digits, and maps UI DD/MM/YYYY dates to ISO calendar dates without timezone conversion. The API independently validates and normalizes every write. Nullable columns in `Sql/002_provider_details.sql` preserve legacy accounts without fabricated personal data; new registrations and profile updates require the four required fields. The owner-authorized local reset was performed once outside migrations; startup does not erase accounts.

`birth-date-field.tsx` now provides a native date-picker trigger: iOS uses the installed Expo UI community picker in a scrollable modal with Cancel/Confirm; Android uses the existing Jetpack Compose dialog through `birth-date-picker.android.tsx`. The Android adapter avoids the community wrapper's `Date.UTC(year, …)` conversion, which changes years 0001–0099 into 1901–1999. `birth-date-field.web.tsx` uses a labelled browser date input. The date-only helpers preserve local calendar days, early years and the existing DD/MM/YYYY draft/ISO API contract, with the latest selectable day tied to UTC today. Disabling the form discards unfinished picker state. No dependency, schema or endpoint was added.

Credentials are validated before advancing, including confirmation equality and existing API name/phone/password bounds. The service screen reuses `Card` with an optional press callback/selection state. The full-screen `LocationPicker` accepts optional panel content, a disabled-continuation flag and selection hint. Signup shows a read-only detected area using `useLocationArea`: GPS/search-result/pin selection calls the existing `/geocode?latitude=…&longitude=…&language=…` reverse endpoint. Pin changes are coalesced for 350 ms, old requests are aborted, and results are tied to the current coordinates/language/retry identity. Continue stays disabled while unresolved; failures and empty results offer Retry. Area text is bounded to the API's 160-character limit. Only the name is used from reverse results, never the nearby feature's coordinates; Continue saves the original selected pin and its matching area together. Language changes refresh the area name. The hook mounts only inside the focused signup guard. Customer location and profile editing retain their existing defaults, including the editable area on profile. Explicit submitted place search uses the same Photon endpoint as the customer map; there is no typing-triggered request.

The final photo screen registers on Create profile or Skip. `profile-photo.ts` shares ImagePicker selection, decoded-size/JPEG/PNG validation and `/me/photo` upload with profile editing. Upload occurs only after registration; a remembered created-account state prevents duplicate registration on upload retry. Users can skip after upload failure. Credentials are cleared after registration, all draft state is cleared on completion, and expired photo-upload sessions offer a fresh sign-in. Re-entry/deep links without a valid draft return to the first required step; reloads discard unfinished drafts. Only the focused stack screen may redirect. Submission locks block repeated requests and back navigation while saving.

The final request coordinator, immutable submitted draft, synchronous request lock, saving/error/completion state, and created-account flag all belong to `SignupProvider`, not a screen. Native removal prevention supplements guards: browser Back can bypass it, so earlier steps redirect to the locked photo screen during saving and cannot edit the draft. Returning to photo reuses the same in-flight request. After account creation, unfinished photo upload remains retryable/skippable instead of returning to registration fields.

With Expo SDK 58, browser Back and Forward retain the mounted signup flow and its in-memory draft. A browser regression verifies name, phone and password retention after Forward, while a full refresh still discards credentials and redirects later steps to the first screen. The previously recorded SDK 57 Forward reset is superseded; no password persistence was added.

The private-details addition extends the API and schema without adding a dependency. The two existing HTTP writes are not transactional: if the registration response itself is lost after the server commits, a retry can report an existing phone number, and the user must sign in. No automatic retry or claim of server-side registration idempotency is made.

The API scopes profile, progress, attempt, and payment operations to the authenticated provider. Client IDs cannot choose an account to edit. CORS, a custom client header and rate limits protect browser/auth operations.

Simulated verification is a separate persisted flag. It does not send SMS or prove phone ownership. Recovery is outside this milestone.

**sms.bd transport increment (2026-11-07):** `Features/Auth/Sms` now provides `ISmsSender`, `SmsBdSender` and feature-owned service registration through `ApiServices`. The singleton sender creates a short-lived named factory HTTP client for each call. `Sms:Enabled` defaults false; enabling requires a nonblank server-only `Sms:ApiKey`. Fixed HTTPS form POST, no redirects/cookies/client logging/application retry, a 30-second timeout and 16 KiB response bound protect the transport. Results distinguish Disabled/Accepted/Rejected/Unknown and expose only validated numeric request IDs/known rejection codes, never upstream text or message/key/recipient data. JSON is parsed from bounded UTF-8 bytes, independently of provider-controlled charset text. Accepted is gateway submission, not handset delivery. No HTTP send route, OTP challenge/session/schema change or discovery migration is included yet; durable OTP/abuse/spending controls remain prerequisites for that next increment. The owner reports one separate PuTTY trial delivery on Circle (Airtel). See the [design](superpowers/specs/2026-11-07-smsbd-backend-design.md) and `npm run test:sms`.

Public search returns ID, name, service, phone, photo URL, approximate area, and earned badges. Backend SQL/DTOs and the frontend `PublicProvider` type use explicit public allowlists. Present/permanent/workshop addresses, birth date, gender and exact coordinates are private to the account owner. Sample ratings and job counts are not collected/displayed.

The private profile uses a headerless nested stack under the fixed root navigation. `/profile` keeps the photo/name/earned-badge summary, read-only shared Hire service card, badge cards, direct View Full Profile/Edit Profile actions, simulated verification and red Sign Out. `/profile/details` is a labelled read-only Full Profile, including all five private fields and translated missing values for legacy accounts. `/profile/edit` contains name/area/private details, DOB picker, photo preview and Change Location. `/profile/location` reuses `ProviderLocationPicker` with signup's full-screen map and matching reverse-geocoded area: local selection is tentative until confirmation returns area/pin to Edit. All four routes are session-gated; personal addresses, gender and DOB stay off the overview and public results.

`ProfileFlowProvider` owns the in-memory draft, pending photo, synchronous request lock and feedback across the stack. Browser Back during a save/upload cannot expose another enabled profile write; failed edits remain retryable. Photo selection only previews the image. Save updates `/me` then uploads the pending photo through `/me/photo`, under the same lock; only completion of both returns to Full Profile with success. These existing writes are not transactional. If details succeed but the photo fails, context reflects saved details, the UI discloses partial success and retains the selected photo/draft for retry. Cancel discards remaining unsaved text/location/photo changes. Feedback announces only on the focused screen.

Edit Profile places its actions and feedback in the shared `Screen` footer, outside the scrolling fields and inside the keyboard and safe-area layout. The profile flow identifies a pending save so choosing a photo or verifying a phone cannot display a saving message. Full Profile uses the same footer for the result, which remains visible even when the details screen restores an earlier scroll position.

The redundant `/badges` route is removed. Profile badge Unlock actions still open `/badge-intro`; `PendingBadgePayments` loads owned pending attempts on focused profile entry, offers error retry and opens `/badge-complete`. Maybe later returns to `/profile`, retaining recovery of unfinished simulated payments. Award updates invalidate the pending-data scope.

Award state still comes from the authenticated API profile; Unlock routes to `/badge-intro` without awarding anything locally. `badge-artwork.tsx` uses the supplied PNGs when earned and colour-only `*-locked.svg` variants when locked, preserving the interior details that a flat image tint would hide. Keep these variants in sync if the source badge artwork changes.

Visible service names come from `categories[].labelEn`/`nameBn` through `categoryLabel(service, language)`: Fridge/TV/AC Technician in English and টেকনিশিয়ান in Bengali. Electrician stays unchanged. Canonical `ServiceCategory` values such as `TV Mechanic`, API/database keys, URL parameters, `/mechanics` and the app scheme stay stable; display changes do not migrate stored records.

## Location and discovery

Locations use geography(Point,4326) with a GiST index. Provider forms retain GPS/explicit place search and a confirmed, adjustable saved pin. Customers go from `/hire` to `/location`, with a map filling the viewport beneath fixed navigation, a floating white search/GPS panel, and one bottom Search [Category] action. The route passes a localized `continueLabel` to `LocationPicker` using the `findCategory` translation and existing category names. Choosing a suggestion, GPS point, or map pin immediately selects the customer point; no separate confirmation is needed. The action opens `/mechanics` with validated coordinates. Back/change-location retains the pin. Merely opening the default map viewport does not select a location.

ST_DWithin enforces exactly 500 metres. Service and simulated verification filter the query. Ordering is distinct earned badges descending, geographic distance ascending, then ID. Pages contain 20 records. Longitude is the first ST_MakePoint argument. No online-presence condition is used.

`ProviderCard` renders each `/mechanics` result using only `PublicProvider` fields. Its reference-based horizontal layout has a cover photo/initial fallback, provider name, public area/phone icon rows, existing colour/grey `BadgeArtwork` and an Urmi Call button. Cards have a fixed height of 196 px on phones and 240 px at widths of 600 px or more. A reserved two-line area slot uses native `numberOfLines`/tail ellipsis while retaining the full area as its accessible label. Single-line name/phone and a non-wrapping footer keep Call visible within that height. Only the 4 px Urmi bottom divider remains, matching the service-card border. The visible Call label is localized; its accessible label includes the provider's name. The screen retains `Linking.openURL("tel:" + provider.phone)` and the existing error notice, request/loading/retry and pagination behavior. The card's navy name uses the existing local heading fonts without changing shared typography. No API, search, private-address rule or dependency changed.

Nominatim searches addresses, not the provider database. Explicit profile-form place searches and signup's selected-coordinate reverse lookups issue requests; typing alone does not. Reverse lookups use neighborhood-level zoom 14 and may return the nearest mapped area rather than an exact address. Results are cached for 24 hours; one singleton serializes request starts at least 1.1 seconds apart. Coordination is per API instance; hosting multiple instances requires shared coordination or a different service.

Customer place search uses the existing Photon proxy. The inline Search button or keyboard Search submits at least three characters; typing alone never starts a request. Editing, GPS and pin selection cancel pending requests and clear stale results. Each submission can retry the same query. The submitted language is retained for that request; toggling the UI language does not start another search. Photon requests are cached for 24 hours and coordinated at least 1.1 seconds apart per API instance. English requests use `lang=en`; Bengali uses Photon's default/local place names because the public instance does not support `lang=bn`. Place names may still appear in English where no local name is available. Network failures leave GPS/manual pin selection available; customer place search never falls back to Nominatim.

OSM tiles have attribution and ordinary browser caching. Tile, geocoding and suggestion hosts are configurable on the server. The public Photon demo permits moderate use but has no uptime guarantee; select an appropriate/self-hosted service before scaling. No offline tile download, prefetch, or Google Maps is implemented. Full-screen overlays leave zoom controls and attribution above the bottom action. App-owned controls, cards, photos, badges, progress bars and Leaflet UI use sharp corners, except for the language button (6 px radius) and circular map marker. The marker's scoped CSS overrides the map's blanket sharp-corner rule; the geographic 500 m circle also remains a circle.

## Learning, invoices and demo payment

The owner supplied Figma material, followed by complete PDF/image exports on 2026-10-25, and authorized bilingual courses with quizzes after each lesson or explicit combined group, plus Common Safety derived from corrected safety sections. Five courses contain 22 lessons, 17 groups, 140 original questions plus 140 variants and 21 original diagrams. [Course authoring](course-content.md) records publication and [source coverage](course-sources.md) links the export manifest and editorial corrections. Unavailable badge/service combinations retain the coming-soon fallback. Correct answer keys stay in the backend catalog.

Schema2 courses have stable course/lesson/quiz IDs, badge/service keys, bilingual rich blocks and explicit ordered quiz.lessonIds. Blocks support headings, paragraphs, lists, tables and local images. `ICourseCatalog` is asynchronous and backed by `DatabaseCourseCatalog`: normalized editable `courses`, `course_lessons`, `course_quiz_groups` and `course_quiz_questions` plus immutable serialized `course_publications`. A transactional/advisory-locked `course_catalog_imports` marker imports the bootstrap file once, including empty catalogs, preserving exact existing `Course.Key` hashes. Later restarts never reread/overwrite database edits from JSON. Published snapshots preserve original serialization; draft save and publication lock/version checks reject stale edits. Publication enforces contiguous complete group coverage and bilingual content. Changed published hashes use separate progress; unchanged import/republish keeps the revision.

`/admin` is the web-focused bilingual Course Studio. Separate `admin_users`/`admin_sessions` use hashed passwords/opaque hashed session tokens and a distinct HttpOnly cookie scoped to `/api/admin`. Provider sessions cannot administer courses; administrator sessions cannot act as providers. Bootstrap is a local CLI creating a random initial password only in a new ignored credentials file, and initial password change is required before content writes. Password rotation locks the account, revokes old sessions and rechecks active requests; cookie writes retain the existing origin/custom-header protection. There is no public admin registration.

The dashboard provides form-based course/lesson/rich-block/quiz editing, stable generated IDs, explicit combined lesson ranges, paired English/Bengali fields, image upload and shared-renderer preview. Admin-only responses contain answer keys; learner projections still exclude them. Incomplete drafts remain private until validated Publish, which changes learner responses without restarting the API. The independent admin transport does not expire provider sessions on an admin401. Editor guards protect unsaved data; errors retain it, initial/working-session expiry supports inline login, and409 requires explicit reload/discard. PNG uploads are bounded/validated and saved as new immutable `admin-<guid>.png` assets; browser JPEG conversion preserves the renderer's PNG contract. See [dashboard operations](admin-dashboard.md).

Lessons must be reviewed in order and each group must pass before the next group. The API calculates scores without sending answers:80% means4/5 or8/10. Failure resets only the current group's review. Revision-scoped quiz passes and attempts share a locked progress transaction, making repeated successful submissions idempotent. Schema1 fixtures retain the old ten-question final quiz behavior.

The lesson screen's scroll container is keyed by account, course/revision and derived lesson index. Advancing within a combined group mounts the next long lesson at its beginning; changing only the current lesson to quiz-ready does not reset its scroll. No shared screen component, new dependency or backend behavior is needed.

Only the pass that completes every quiz group records `qualifiesBadge: true`. In manual mode, it permits a BDT 200 invoice and the separate admin review described above. In demo mode, the labelled simulation collects no financial credentials and makes no bKash API call. A transaction locks the account and attempt and inserts one unique demo award per provider and badge. Pending qualifying attempts resume from Profile and remain eligible across content revisions.

`/badge-intro` is the authenticated module progress hub. `moduleProgress` derives a rounded percentage from the actual lessons plus quiz groups, with each step weighted equally; pending/earned legacy evidence restores the full schema1 module because its quiz endpoint resets review even after success. Schema2 always uses current revision review/pass data, even when a badge was earned on older material. Combined quiz coverage is shown beneath its checklist row. No curriculum, answer keys, database schema or endpoint was added.

Lesson completion dismisses to the hub; Continue opens the next required lesson or due quiz. Quiz submission replaces the quiz with `/badge-complete`; every ordinary pass has Done returning to the module. This leaves the module beneath results in normal browser/native history. Course headers and focused Android hardware Back use `useModuleNavigation`/Router58 `dismissTo`, including direct results whose badge resolves from the owned API attempt. Module Back returns to profile; earned badge cards add View module. Previous-question Back inside a quiz remains local to the assessment.

At 100%, the hub loads `/me/pending-badges` and opens the qualifying attempt with `payment=1`. Profile recovery uses the same explicit mode. Payment errors/retry, legacy eligibility fallback and existing synchronous request/abort guards remain. Done after payment and Maybe later return to the module. A missing/unavailable pending status exposes retry without fabricating eligibility; retry can refresh the owned profile. The default header supports an opt-in `onBack` callback; the module top bar contains only Back and the language toggle. The module retains the original colour badge art, translated state labels, accessible progress value and green double ticks/grey hourglasses. Its bottom action uses the same `courseProgress` boundary as navigation to name Start Lesson N or Start Quiz N, including combined groups and legacy quiz 1, with Bengali digits/translations. Completed modules use Unlock your badge or Done when earned.

## Runtime and operations

[Docker Compose](../compose.yaml) is the only local runtime. nginx serves the static Expo export on loopback port 8082 by default. It forwards API, map, vendor and media requests to .NET on the project network. Browser sessions stay on one origin. The API waits for PostGIS over TCP, applies migrations and becomes healthy before nginx starts. The Docker build excludes local settings, host databases and user files. [Docker Desktop setup](docker-desktop.md) covers the optional Expo Go service and the private learning service, worker and restricted database grants.

`metro.config.js` extends `expo/metro-config` and excludes the generated `.local` tree from Metro's file map/watch. Local database files, archived dependency trees and exports are not app modules; excluding them avoids slow normal-mode startup while keeping source live reload enabled.

The current frontend uses Expo SDK 58, React Native 0.88 and React 19.3. Use the matching Expo Go runtime and a supported Node version from `package.json`. The custom root header explicitly remains opaque under Router 58. Native safe areas still use `react-native-safe-area-context`; Router 58 no longer measures web insets, so shared web containers and full-screen map overlays use CSS `env(safe-area-inset-*)` values. Map controls retain both the native bottom-inset parameter and CSS browser insets.

Named volumes preserve PostgreSQL data, photos, course images and optional source books separately. Python mounts books read-only. Only nginx publishes a port by default. The Expo Go configuration additionally binds the development server and web address to the selected LAN IP.

EF Core migrations own the schema and record changes in `__EFMigrationsHistory`. The migration command serializes changes with the original advisory lock. It applies remaining legacy scripts, compares the schema with the verified EF baseline, and records adoption in one transaction. The legacy `schema_migrations` table remains as upgrade history. Review the generated SQL for subsequent migrations. See the [README](../README.md#apply-database-migrations).

Back up the database, profile photos, course images, source books and private settings. Generated runtime data, secrets, photos, bin/obj and exports are Git-ignored. The backend-only course catalog is intentionally source-controlled.

Deployment needs HTTPS, cookie-compatible frontend/API origins, matching CORS, selected map/geocoding hosts, backups and device validation. Budget, date and public access remain owner decisions.

## Verification and decisions

[Current-plan.md](current-plan.md) records actual results. Real PostGIS tests cover boundaries, ranking, ownership, authentication, score manipulation, review prerequisites, idempotent awards and persistence. Temporary test courses/database are separate from the demo.

Playwright checks both languages and the browser journey. A mobile browser viewport and native JavaScript export do not establish physical Android/iOS behavior.

All owner answers remain in [product.md](product.md): saved locations, PostGIS, fixed 500 m, badge/nearest ordering, guest access, provider phone/password accounts, simulated verification and simulated BDT 200 badge award after 8/10.

## References

- [Expo 58](https://docs.expo.dev/versions/v58.0.0/)
- [Npgsql](https://www.npgsql.org/doc/basic-usage.html)
- [PostGIS ST_DWithin](https://postgis.net/docs/ST_DWithin.html)
- [Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html)
- [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)
- [Photon search-as-you-type service and public demo policy](https://github.com/komoot/photon)
- [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/)
- [Docker Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/)
