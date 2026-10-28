# Frontend React Query Refactor Implementation Plan

> **For agentic workers:** Use the approved design and execute task-by-task, keeping behavioral checks with each change. Independent backend work may proceed in parallel; frontend work shares the interfaces below.

**Goal:** Replace manual server-state loading with account-isolated React Query and organize frontend behavior by feature without changing user journeys.

**Architecture:** One QueryClient per application instance, realm-scoped session generations, plain feature API functions, and thin Expo route adapters. Shared UI remains in src/components; workflow contexts own drafts and request locks, never duplicate server caches.

**Tech Stack:** Expo 58, TypeScript, React Native, TanStack Query v5, Expo-compatible NetInfo, existing twrnc and Playwright.

**Spec:** [Approved design](../specs/2026-10-27-readable-architecture-react-query-design.md).

## Global Constraints

- Preserve URLs, JSON field names, service keys, session cookies/native token storage, public/private data separation, bilingual text/fonts, fixed 500 m search/ranking/pagination, signup/profile partial-save recovery, quiz rules, course revisions and unique badge awards.
- Writes: no automatic retry, persistence or offline replay.
- Keep caches in memory initially.
- Preserve existing uncommitted changes; do not reset data, commit unrelated files or deploy.
- Work in the existing refactore branch so the owner's uncommitted inputs and local development setup remain available. Do not create a worktree that omits those inputs.

## Review Focus

1. A late response from a signed-out account must not populate the next account's cache (Task 2).
2. Native focus/reconnect listeners must clean up and avoid turning submitted place search into automatic lookup (Tasks 1/3).
3. A background refresh must not overwrite dirty profile/admin drafts (Tasks 2/5).
4. A failed quiz or changed publication must refresh the authoritative revision/progress (Task 4).
5. A detail-save success followed by photo failure remains retryable without a duplicate account/write (Tasks 2/5).

## Task 1: Transport, domain and Query foundation

**Files:** Create src/domain/{services,location}.ts; src/features/profile/profile-model.ts; src/features/discovery/provider-model.ts; src/features/learning/learning-model.ts; src/lib/http/{api-error,request,session-token}.ts; src/lib/query/{client,keys,session-scope,query-provider}.ts(x). Modify src/lib/api.ts, app-data.ts, root layout and imports. Add scripts/test-query-cache.cjs.

**Interfaces:** api<T>(path, {method?,body?,signal?}):Promise<T> remains the provider transport name; adminApi remains separate. createQueryClient():QueryClient; queryKeys.providerSession(generation), provider(generation,providerId), adminSession(generation), admin(generation,adminId), providers(service,point). SessionScope exposes generation, advance():number and isCurrent(generation):boolean.

- [x] Write cache tests that exercise reuse, invalidation, eligible retry, cancellation and generation isolation; verify failure before the missing foundation is implemented.
- [x] Extract types/errors/token access while retaining the API_URL initializer contract used by the Windows launcher. Refactor HTTP request handling to preserve cancellation distinctly from network failure.
- [x] Add @tanstack/react-query v5 and install NetInfo through Expo 58. Create a stable Query provider with AppState/onlineManager integration and cleanup; no cache persistence.
- [x] Implement realm key families and helpers to remove one realm without removing public/other-realm queries. Queries retry eligible transient failures at most once; writes never automatically retry or queue offline.
- [x] Run cache tests, TypeScript and lint; preserve existing pure model/progress tests.

## Task 2: Provider session and profile ownership

**Files:** Create src/features/auth/{provider-session,auth-api,signup-flow}.ts(x), src/features/profile/{profile-flow,profile-api}.ts(x), auth guards; move corresponding route implementation into feature screens and keep route adapters. Migrate consumers and remove old AppContext/profile/signup context files when unused.

**Interfaces:** useProviderSession() exposes profile, loading, authError, badges, generation, refresh():Promise<void>, setProfile(profile):void, register(details):Promise<void>, signIn(phone,password):Promise<void>, signOut():Promise<void>. Profile/signup flows preserve their public action signatures.

- [x] Exercise account-switch/late-401 isolation through real QueryClient tests and existing auth/profile browser scenarios.
- [x] Restore native token before enabling the /me query. Derive profile from Query data; 401 means guest, refresh network error stays distinguishable. Advance scope/cancel/remove private queries during successful auth transitions and expiration.
- [x] Scope late write completions to their captured authentication generation. Keep sensitive credentials/photo inputs out of cached mutation variables. Retain stack-owned drafts, immutable submission snapshots and synchronous locks.
- [x] Move profile writes to named API functions. Update confirmed profile cache immediately on detail success, preserve selected photo after partial failure, invalidate public discovery after relevant writes.
- [x] Run auth/profile journeys and typecheck. Verify Bengali/English state and errors remain unchanged.

## Task 3: Discovery and map reads

**Files:** Create src/features/discovery/{discovery-api,use-nearby-providers,nearby-providers-screen}.ts(x), move ProviderCard feature-local; create src/features/location APIs/hooks as needed while retaining shared platform map components. Adapt src/app/mechanics.tsx and location hooks.

**Interfaces:** searchProviders(service,point,page,signal?):Promise<ProviderResults>; useNearbyProviders(service,point) exposes deduplicated items, loading/error, hasMore, loadMore and retry. Existing usePlaceSuggestions(request) and useLocationArea(point,language) retain their observable contracts.

- [x] Add deterministic checks for same-key cache reuse, exact-coordinate separation, appended-page ID deduplication and isolation after switching location.
- [x] Replace manual list loading/pagination with useInfiniteQuery, 30-second staleTime, no cross-location placeholder data and guarded next-page requests.
- [x] Move geocoding into named API functions and Query-backed hooks; submitted place search disables focus/reconnect/retry behavior. Preserve matching pin/language cancellation and 350 ms area coalescing.
- [x] Run cache tests, location/browser provider scenarios and lint/typecheck.

## Task 4: Learning and badge workflows

**Files:** Create src/features/learning/{learning-api,use-course,use-learning-resources,course-progress,use-module-navigation}.ts(x) and screens. Move module/lesson components feature-local as appropriate; keep existing route paths.

**Interfaces:** getCourse(badge,signal?), completeLesson(course,index,signal?), submitQuizGroup(course,answers,signal?), getAttempt(id,signal?), getPendingBadges(signal?), payDemo(attemptId,signal?). Course/progress query keys derive from provider generation/ID and badge; mutations send returned revision.

- [x] Preserve existing module progress tests and add cache invalidation checks for failed/passed groups, pending awards and changed content.
- [x] Replace useApiResource/useCourse manual effects with scoped queries and named functions. Refresh current course on relevant focus; never select a quiz from an arbitrary URL.
- [x] Invalidate/update course, attempt, profile and pending data only after authoritative results and only in the originating session generation. Preserve current schema1 compatibility through a named adapter/type guard.
- [x] Keep write locks, abort/read semantics, module Back/Done history, failure reread rules and qualifying-payment recovery.
- [x] Run pure progress and modular learning/browser checks against disposable APIs, then lint/typecheck.

## Task 5: Admin queries and protected working drafts

**Files:** Create src/features/admin API/query/session modules and screens; move admin components/models/image adapters into the feature, maintaining platform file pairs. Remove old admin context/lib/components paths after callers/tests migrate.

**Interfaces:** useAdmin() preserves current session/navigation-guard shape and adds generation. Admin query keys include admin generation/ID. Existing adminApi remains distinct and throws AdminApiError with issues.

- [x] Add deterministic dirty-draft/refetch, admin/provider-isolation and stale-save-result checks before replacing manual reads.
- [x] Query-cache the admin session, catalog list and confirmed course detail; keep editor working content local. Save/publish hooks explicitly update/invalidate detail/list and relevant learner caches without adopting background snapshots over edits.
- [x] Preserve first-login password change, inline session recovery, conflict reload/discard, image validation, stable IDs and shared-renderer preview.
- [x] Run admin model/image tests and integrated bilingual admin/learning journeys; verify independent provider/admin sign-out.

## Task 6: Remove bridges and document the finished boundary

**Files:** eslint.config.js, package.json, formatting configuration, docs/architecture.md, docs/current-plan.md and relevant test script imports.

- [x] Remove unused context/resource compatibility modules and migrate test loaders to actual feature files; avoid leaving competing transports/models.
- [x] Add focused import-boundary rules and deterministic formatting for changed TypeScript/C#; do not sweep unrelated assets/documents.
- [x] Add a documented test:unit entry point covering cache/model/progress/transport behavior.
- [x] Run lint, typecheck, web export, backend build, API and relevant browser suites; record actual outcomes and physical-device limitations.
- [x] Review the integrated diff independently, repair material findings and record completion. Leave changes reviewable in the current branch; no automatic commit/push/deploy.
