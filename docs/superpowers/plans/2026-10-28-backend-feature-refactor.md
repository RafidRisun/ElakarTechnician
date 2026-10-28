# Backend Feature Refactor Implementation Plan

> **For agentic workers:** Implement task-by-task using the approved design. Backend changes are independent of frontend implementation only while every HTTP/data contract remains compatible.

**Goal:** Make backend request flow readable through feature endpoints, named workflows and concrete queries without changing persisted behavior.

**Architecture:** Keep one .NET 10 API and explicit Npgsql SQL. Program.cs assembles the application; features own HTTP contracts/business actions, infrastructure owns connection/migration/map/file mechanisms.

**Tech Stack:** .NET 10, Npgsql 10, PostgreSQL/PostGIS, existing Python integration suites.

**Spec:** [Approved design](../specs/2026-10-27-readable-architecture-react-query-design.md).

## Global Constraints

- Preserve URLs, JSON field names, service keys, session cookies/native token storage, public/private data separation, bilingual text/fonts, fixed 500 m search/ranking/pagination, signup/profile partial-save recovery, quiz rules, course revisions and unique badge awards.
- Keep persisted course serialization and revision hashes identical for unchanged content.
- Existing migrations remain immutable; a structural refactor does not require a data reset or schema change.
- Work in place on refactore; do not commit, change frontend files, run destructive DB operations or stop unrelated services.

## Review Focus

1. Extracted learning methods must share the original transaction/connection locks (Task 2).
2. Moving course records must not alter serialized property order/revision hashes (Task 2/3).
3. Provider/admin authorization and public response allowlists remain separate (Task 1/3).
4. Image writes and migration/static file paths remain compatible after file moves (Task 1/3).
5. Validation/error/rate-limit/status behavior remains identical after handler extraction (all tasks).

## Task 1: Auth, provider and infrastructure boundaries

**Files:** backend/ElakarTechnician.Api/Program.cs, AuthEndpoints.cs, SessionService.cs, Models.cs, Database.cs, Geocoder.cs, PlaceSuggestions.cs; create Features/Auth, Features/Providers, Infrastructure/Persistence, Infrastructure/Maps, Infrastructure/Files and Shared with focused files.

**Interfaces:** Feature registration keeps Map(RouteGroupBuilder api, IConfiguration configuration) where configuration is needed. Concrete ProviderQueries exposes GetProfile(Guid):Task<ProviderProfile> and Search(string,double,double,int):Task<List<PublicProvider>>. Authentication service keeps Authenticate/Create/Revoke behavior. Persistence helpers retain parameterized SQL semantics.

- [x] Record baseline backend build, archived Course.Key values and existing API test outcomes without printing secrets or mutating demo records.
- [x] Extract explicit provider/auth request/response contracts, profile/search queries, registration/login and photo workflows. Keep HTTP handlers short and meaningful; avoid generic repositories.
- [x] Move connection/migration/map mechanisms into infrastructure; retain Sql/static asset locations and DI lifetimes. Program maps only feature groups and health/config infrastructure.
- [x] Run backend build and real API boundary/ownership/session/search tests; confirm exactly 500 m and existing ordering.

## Task 2: Learning transaction workflows

**Files:** LearningEndpoints.cs, CourseCatalog.cs, DatabaseCourseCatalog.cs, CourseValidation.cs; create Features/Learning models/queries/services and course content shared with CourseAdmin as appropriate.

**Interfaces:** Named methods for GetCourse, CompleteLesson, SubmitQuizGroup, SubmitLegacyQuiz, GetAttempt, GetPendingBadges and PayDemo; pass the authenticated provider ID explicitly. Contracts remain camelCase-equivalent to current anonymous responses. All methods owning transaction-sensitive sequences retain one connection and one transaction per operation.

- [x] Run existing modular API/content tests as behavior baseline; add a narrow regression only when an extracted boundary is otherwise uncovered.
- [x] Extract progress/scoring/attempt/award methods from endpoint lambdas. Use descriptive variables and formatted blocks; preserve prerequisite checks, repeated-success behavior, current-group reread reset and final qualification.
- [x] Preserve course record declaration/property/serializer behavior and schema1 adapter. Keep snapshot and progress revision semantics unchanged.
- [x] Run API/modular/content validation and compare all archived course revision keys before/after.

## Task 3: Admin publication and reliability

**Files:** AdminEndpoints.cs, AdminSessionService.cs, DatabaseCourseCatalog.cs, CourseValidation.cs, PngImage.cs; create Features/CourseAdmin contracts/editor storage/publication files, Shared errors and infrastructure request error handling.

**Interfaces:** Admin session/current/write checks remain independent. Course draft Create/Save/Publish return the existing AdminCourseDetail and version semantics; learner ICourseCatalog still reads immutable published snapshots.

- [x] Extract focused admin auth/content endpoints, retain locked draft version and publication transactions, preserve import-once marker and empty catalog handling.
- [x] Centralize API error handling/origin/session middleware with readable names. Add request correlation to server diagnostics without logging credentials or private body content.
- [x] Run backend build, content validation and test:api/test:admin; coordinate any port/database use with the primary agent. Do not reuse/reset demo DBs for tests.
- [x] Compare old/new HTTP response fields, archived revisions and unchanged migration files; report verification evidence and material unverified behavior to the primary agent.
