# Readable architecture and React Query refactor

Date: 2026-10-27. Approved by the owner on 2026-10-28 for both frontend and backend refactors. Implementation is tracked in the [frontend plan](../plans/2026-10-28-frontend-react-query.md) and [backend plan](../plans/2026-10-28-backend-feature-refactor.md).

Review: a fresh builder check reported no material unanswered planning questions. Local Markdown links and diff whitespace were checked. Application builds/tests were not run for this documentation-only design review.

## Intent and confirmed direction

The owner requested a cleaner, more human-readable frontend and backend after reviewing the current architecture, and explicitly selected React Query for API integration and caching. The earlier recommendation was a gradual feature-based refactor. This document develops that direction; detailed boundaries and defaults below are engineering recommendations, not additional owner decisions.

Success means that a developer can follow a user action from its route through its feature, HTTP function, backend handler, and SQL without searching unrelated folders. Existing behavior and stored data remain the compatibility baseline. Scalability includes maintainability first; deployment capacity changes are a later, measured concern.

## Approaches

1. **Recommended: feature modules with shared infrastructure, migrated one journey at a time.** Routes stay in Expo Router, features own their behavior, React Query owns server state, and the API remains one deployable application. This requires deliberate boundaries and cache rules but addresses scattered responsibilities directly.
2. **Formatting and extraction within the existing folders.** Smaller initial diff, but auth, discovery, learning and administration remain distributed across general folders.
3. **Separate backend projects with comprehensive domain/application/repository layers.** Makes dependency boundaries more formal, but adds indirection and migration effort for the current application. No requirement currently justifies that structure.

The owner approved option 1 and this design on 2026-10-28 for both frontend and backend refactors.

## Scope and compatibility

- Refactor customer discovery, provider auth/profile, learning and course administration across frontend and backend. Add TanStack React Query v5 and native network-state integration. Retain Expo 58, React Native, TypeScript, twrnc, .NET 10, Npgsql and PostgreSQL/PostGIS.
- Preserve URLs, JSON field names, service keys, session cookies/native token storage, public/private data separation, bilingual text/fonts, fixed 500 m search/ranking/pagination, signup/profile partial-save recovery, quiz rules, course revisions and unique badge awards.
- Keep persisted course serialization and revision hashes identical for unchanged content. Existing migrations remain immutable; a structural refactor does not require a data reset or schema change.
- Keep phone verification and badge payment simulated. Keep published course material and old-revision attempts/awards intact, including legacy schema1 compatibility.
- Preserve current uncommitted owner changes in the five src/lib files. No deployment, provider reset, service-key rename or automatic course reimport.

## Frontend boundaries

Keep shared UI in src/components and current translation/data patterns as required by AGENTS.md. Do not relocate all shared code merely to match a generic directory template.

    src/app/                         Expo Router layouts and thin route adapters
    src/features/
      auth/                          Provider session and registration workflow
      profile/                       Profile views, edit draft and save workflow
      discovery/                     Nearby provider results and pagination
      learning/                      Module, lessons, assessment and badge workflow
      admin/                         Admin session, catalog and course editor
    src/components/                  Shared UI, feedback and platform adapters
    src/lib/http/                    Request transport, API errors and configuration
    src/lib/query/                   Query client, cache policy and native lifecycle
    src/domain/                      Stable service/badge/point definitions
    src/i18n/                        Existing bilingual translation system
    src/data/                        Presentation metadata, images and labels

A feature contains the files it needs: screens, focused hooks, plain API functions, models, calculations and local components. Do not create empty folders, generic services or barrel exports by default. Prefer descriptive exports such as useNearbyProviders, getCurrentProvider, completeLesson and submitQuizGroup.

Dependency direction: route -> feature screen/hook -> feature API function -> HTTP transport. Shared transport/domain modules cannot import visual components or presentation metadata. Features may consume narrowly exported models/hooks from another feature when necessary; private implementation cross-imports are disallowed. Shared UI must not depend on feature internals; session guards belong to auth or route adapters.

Split src/lib/api.ts into transport/errors, session storage and appropriate domain/feature models. Move errorCode out of components/feedback.tsx. Extract stable service and badge definitions from the image-bearing app-data module. Use discriminated course models or a narrow compatibility adapter so legacy/current schema differences are explicit.

## State ownership

| State | Owner |
| --- | --- |
| Saved provider/admin session response, profile, course/progress, attempts and lists | React Query cache |
| Native token access, authentication readiness and session generation | Small realm-specific session coordinator |
| Signup, profile and admin editor working drafts | Existing workflow contexts or focused reducers |
| Language | Existing I18n context |
| Selected map pin, submitted search, active question/tab and confirmation UI | Feature-local state |

There must be one authoritative cached profile, not separate profile copies in React Query and AppContext. A compatibility hook may expose the current useApp shape temporarily, deriving server state from queries. Remove that bridge after callers migrate. Do not copy every query result into useState.

Background query results never silently replace a dirty profile/course draft. Drafts initialize on intentional edit entry; adoption after save or explicit reload/discard is deliberate. Keep draft lifetime and synchronous write locks at stack/workflow scope so browser Back cannot enable duplicate writes or lose partial-save recovery.

## Query and session design

Use one stable QueryClient per frontend application instance; static web rendering must not share a process-global client across requests. Separate public, provider and admin key namespaces. Private query keys include an authentication generation, and resource queries include the owning account ID. Session generations are ordinary counters, never credentials.

Example key families:

- public/providers/{service,latitude,longitude}: infinite-query pages using pageParam. Exact selected coordinates remain meaningful; do not round or widen the search radius.
- provider/{generation}/session: current /me response, initially fetched before account identity is known.
- provider/{generation}/{providerId}/course/{badge}: current published course plus that provider's progress. The returned revision is sent on lesson/quiz mutations. Do not depend on an unknown returned revision to construct the initial query key.
- provider/{generation}/{providerId}/pending-badges and attempts/{attemptId}.
- admin/{generation}/session; admin/{generation}/{adminId}/courses and courses/{courseId}.
- public/place-search/{submittedQuery,language} and area/{latitude,longitude,language}.

Course responses already include both languages, so switching UI language does not duplicate those caches. Geocoding keys include language because the server response varies by it.

Native SecureStore restoration completes before protected requests. Auth transitions cancel and remove only the affected realm's private queries, advance its generation, and seed/refetch the new session. Late reads and mutation completions must check their captured generation before updating state. Provider expiry cannot clear admin state, and admin expiry cannot clear provider state. Public discovery may remain cached across sign-out. Provider and admin cookie/transport behavior remains distinct.

Treat 401 during initial session restoration as a known guest. Distinguish it from a network failure; an existing session with a failed refresh must not be declared signed out. Protected screens must not display previously cached private data once the current generation is unauthenticated.

Keep caches in memory initially. Do not persist private profiles, admin answers, mutation queues or registration drafts. Tokens/passwords/base64 photos must not enter query keys, query data or logs. Sensitive writes may remain workflow-owned transport calls rather than retaining secrets as React Query mutation variables. No production query devtools exposure of private content.

## Freshness, cancellation and writes

Starting policies, adjustable only with documented behavior evidence:

- Discovery: 30-second staleTime, bounded inactive retention, useInfiniteQuery, reset pages when service/location changes, preserve duplicate-ID filtering. No placeholder results from a different search location.
- Provider/admin session, current course/progress and pending attempts: stale immediately; revalidate on relevant screen/app focus and reconnect without clearing successful data to show a full-page spinner. Use one focus mechanism per query to avoid duplicate refetch loops.
- Admin editing: query owns the last confirmed server snapshot; local reducer/context owns working content. Refocus can refresh a snapshot but cannot adopt over unsaved edits. Keep explicit 409 reload/discard behavior.
- Map search: only explicit submission enables lookup. Disable automatic focus/reconnect refetches and retries for submitted place searches. Typing and language toggles alone do not start a submitted search. Pin-area lookup retains the existing coalescing/cancellation and matching-pin/language guard.
- Read retries: at most one retry for eligible network/transient server failures; none for authentication, validation, not-found, content/edit conflicts or rate limiting. Geocoding/suggestion calls do not retry automatically.
- Writes: no automatic retry, persistence or offline replay. Sensitive writes execute immediately and report network failure rather than waiting to resume under another account. Keep synchronous duplicate-submission locks; a mutation hook is not itself a write lock.
- Pass query AbortSignal through to fetch. Distinguish intentional cancellation from timeouts/network failures. Cancelling a read prevents stale updates; aborting a write does not prove the server rolled it back. Confirm uncertain results through authoritative reads and existing recovery flows.
- Use native AppState with focusManager and Expo-compatible NetInfo with onlineManager. Retain browser lifecycle integration. Connectivity signals assist scheduling; successful API responses determine service availability, especially for the local LAN API.

Mutation effects are explicit and scoped:

| Confirmed operation | Cache effects |
| --- | --- |
| Login/register | Establish new realm generation and seed session/profile |
| Profile details/photo save or demo verification | Update own profile from confirmed response; invalidate relevant public discovery results |
| Complete lesson | Refresh/update matching course progress |
| Submit quiz group, success or failure | Refresh course progress and pending badges; cache confirmed attempt |
| Simulated badge payment | Update own profile; refresh owned attempt, pending badges and discovery |
| Admin draft save | Update confirmed detail and invalidate admin list; preserve unrelated drafts |
| Admin publish | Update admin detail/list and invalidate matching learner course queries in this client |

Other running clients discover publications through focus/mount/reconnect revalidation and existing content_changed handling. No realtime publication push is implied. Do not optimistically award a badge, grade a quiz, publish a course or claim a profile/photo pair saved atomically.

## Backend boundaries

Keep one API project and deployable process. Organize features with explicit handlers, request/response contracts and concrete queries/workflows where they improve readability:

    Features/Auth/                   Login, registration and provider sessions
    Features/Providers/              Private profile, photo, verification and public search
    Features/Learning/               Progress, scoring, attempts and badge award
    Features/CourseAdmin/            Admin access, editable drafts and publication
    Infrastructure/Persistence/      Connections, command helpers and migration runner
    Infrastructure/Maps/             Nominatim and Photon adapters
    Infrastructure/Files/            Profile/course asset storage
    Shared/                          Small stable errors and value definitions

Program.cs assembles configuration/services/middleware and maps feature endpoints. HTTP handlers translate requests and responses; workflow classes enforce business sequences; query classes hold domain-specific SQL. A simple provider search needs a concrete query rather than a generic repository. Existing session authorization may remain explicit while being named and centralized clearly.

Preserve transaction ownership: lesson review and group submission share the progress lock; badge payment keeps account/attempt locks and unique constraints; save/publication keep version checks and snapshot/hash semantics. Extraction must not replace one transaction with unrelated connection-per-method calls.

Keep the Sql migration directory and static asset URLs compatible during moves. Course content records that contribute to serialized revision hashes require particular care: moving files must not change serialization, property order or options.

## Other engineering improvements and priorities

Include now: consistent TypeScript/C# formatting, descriptive naming, feature dependency rules, explicit API error types, centralized environment/configuration validation, focused boundary tests, current architecture/workflow documentation and a documented verification entry point. Preserve current {code,issues?} errors and translate codes through existing i18n.

API contracts: named request/response models and contract tests belong in this refactor. Recommend OpenAPI plus generated TypeScript contracts as a subsequent bounded task after responses are explicit. Generated types do not provide runtime validation. Current backend startup migrates/imports a real database, so build-time document generation must first be made side-effect-free. Do not add code generation that silently starts/imports the demo DB during builds.

Forms: first extract existing validation and model workflow states explicitly with discriminated unions/reducers. React Hook Form/Zod may be evaluated later for complex editor fields if it reduces real repetition; adding them is not required for React Query. Server validation remains authoritative.

Reliability: add request correlation and focused structured logs around failed workflows without logging private payloads. Make configuration fail clearly. Preserve the existing health behavior and rate limits. Establish formatter/lint/type/build/test commands; hosted CI is a follow-up because the current integration suite depends on local Windows PostGIS provisioning.

Capacity follow-ups require evidence and a deployment choice: query plans/index performance, object storage for uploaded assets, backup/restore checks, shared geocoding coordination across API replicas and production monitoring. Client caching does not solve multi-instance geocoder limits. Redis, microservices, realtime messaging, an ORM migration and a second general state library are outside this refactor.

## Migration and verification boundaries

After design approval, produce an implementation plan with reversible slices: infrastructure/domain separation and Query setup; discovery; provider session/signup/profile; learning; admin; backend responsibility extraction; removal of transitional wrappers and documentation updates. Maintain a runnable application after each slice. The exact order of independent backend extraction may be adjusted by the implementer.

Capture baseline failures separately from introduced regressions. Run lint, TypeScript, web export, backend build and appropriate API/browser journeys. Add meaningful checks for cache reuse/invalidation, exact-location pagination, sign-out/account-switch races, admin/provider isolation, native focus/connectivity cleanup, dirty-draft protection, partial saves and publication/content_changed recovery. Use isolated QueryClients and deterministic server/network fixtures in cache tests. Preserve existing real PostGIS boundary/ranking/ownership/idempotency tests and bilingual journey coverage.

Compare unchanged course revision hashes and database records across structural changes; test both schema versions. Do not treat mobile browser/native export success as physical-device validation. Android/iOS lifecycle, GPS, WebView, picker and external dialer checks remain explicit device work.

Implementation may choose file names, small helper extractions and test harness details within these boundaries. The approved scope adds no offline persistence, UI redesign or production deployment; broadening any of those remains a separate owner decision.

## Sources checked

- [Expo 58 reference](https://docs.expo.dev/versions/v58.0.0/)
- [Expo 58 NetInfo](https://docs.expo.dev/versions/v58.0.0/sdk/netinfo/)
- [TanStack React Native integration](https://tanstack.com/query/latest/docs/framework/react/react-native)
- [Query defaults](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)
- [Query keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [Query cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)
- [Mutation behavior](https://tanstack.com/query/latest/docs/framework/react/guides/mutations)
- [ASP.NET Core OpenAPI](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/openapi/overview?view=aspnetcore-10.0)
- Existing product/architecture/API documents, account/draft contexts, API clients, loading hooks, admin editor, endpoint handlers and SQL migrations.
