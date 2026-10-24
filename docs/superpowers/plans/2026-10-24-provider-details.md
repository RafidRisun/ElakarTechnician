# Private provider details implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development with disjoint backend/frontend ownership and one final integration review. Leave changes uncommitted; preserve the existing SDK 58 migration and documentation edits.

**Goal:** Collect the five requested provider fields during signup and private profile editing, and remove previous local users.

**Architecture:** A shared contract links a nullable additive PostgreSQL migration/private API response to a required new personal-details signup screen and reusable profile form. Public discovery stays unchanged.

**Tech Stack:** Existing Expo 58 / React Native / TypeScript / twrnc and .NET 10 / Npgsql / PostgreSQL/PostGIS.

**Spec:** [Provider details design](../specs/2026-10-24-provider-details-design.md).

## Global constraints

- Fields: `presentAddress`, `permanentAddress`, `workshopAddress`, `gender`, `dateOfBirth`.
- Present/permanent address: trimmed 2–500 characters. Workshop: empty → null, otherwise 2–500. Gender: `male|female|other`. DOB: valid non-future calendar date, API ISO `YYYY-MM-DD`; UI `DD/MM/YYYY`, Bengali digits accepted. No age gate.
- New fields private only. Preserve the public DTO allowlist, location pin, approximate area, 500 m discovery, translations/fonts, optional photo and flow-level submission locks.
- Preserve existing work and current workspace. No commit/push/deployment. Never automate destructive reset on startup/migration.
- Do not edit an applied migration. Nullable legacy columns allow safe migration without inventing personal data; API requires fields for new writes.

## Review focus

- Public search must not leak any new private field.
- DOB must reject malformed/nonexistent/future dates without timezone shifting stored birth dates.
- A missing new step must redirect safely; Back must retain fields; refresh must discard them.
- Pending registration/upload must not allow editing the new step or duplicate writes.
- Profile read/edit must preserve optional workshop nulls and enforce authenticated ownership.

## Task 1: Backend contract, migration and integration tests

**Files:** `backend/ElakarTechnician.Api/Models.cs`, `AuthEndpoints.cs`, `Database.cs`, new `Sql/002_provider_details.sql`, `scripts/test-api.py`, direct API registration fixture in `scripts/test-learning-web.cjs` only.

**Interface:** Register/PUT `/me` consume the five camelCase fields; authenticated profile returns nullable strings and ISO DOB; public DTO unchanged. Error codes: `invalid_present_address`, `invalid_permanent_address`, `invalid_workshop_address`, `invalid_gender`, `invalid_date_of_birth`.

- [x] Add meaningful failing API cases for required/invalid fields, optional workshop, round-trip persistence/editing and public exclusions.
- [x] Implement normalization/validation, parameterized writes/read projection and additive migration.
- [x] Build to isolated `.local/provider-details/api-build` to avoid the running API executable lock. Run disposable PostGIS integration tests using `ELAKAR_TEST_API_DLL` pointing to the isolated DLL.
- [x] Leave a concise report with actual red/green checks and scope concerns; do not restart the main API or modify frontend files.

## Task 2: Signup, profile and browser regressions

**Files:** `src/lib/api.ts`, new shared private-details data/validation/form module(s), `src/context/app-context.tsx`, `signup-context.tsx`, `src/components/signup-step.tsx`, new `src/app/auth/details.tsx`, existing auth screens, `src/app/profile.tsx`, translation keys/errors, `scripts/test-auth-web.cjs`, `test-web.cjs`, and focused private-profile browser cases as needed.

**Interface:** Consume Task 1's contract. UI drafts can store raw DD/MM/YYYY; normalize to API ISO before register/update. Profile responses use ISO or null; keep the public TypeScript type explicitly limited to public fields rather than deriving it from the expanding private profile.

- [x] Add failing browser coverage of the five-step flow, required details and impossible/future DOB; optional workshop; persistence/back navigation/private profile edits and public exclusions where applicable.
- [x] Add reusable localized detail fields, new guarded route, five-step progress and guarded final submission. Reuse existing Male/Female/Other/workshop/DOB translations.
- [x] Extend expanded private profile display/edit/save with the same validation/normalization.
- [x] Update existing auth/web fixtures/helpers for the new required step/contract; retain submission races, retry/Skip and memory-only checks.
- [x] Run lint/TypeScript and a web export; report results. Do not edit backend files or restart shared servers.

## Task 3: Integration, review, documentation and runtime

- [x] Verify/reset the explicitly authorized local provider data and related photos; record zero remaining records.
- [x] Integrate reports, review the scoped changes and fix material defects with meaningful tests.
- [x] Run API tests, appropriate bilingual browser suites, lint, TypeScript and web/native exports; inspect affected screenshots.
- [x] Update product/architecture/API/setup records with the accepted private fields and actual checks, preserving prior work.
- [x] Restart the main API with the new migration, verify existing reset state and LAN connectivity, leave Expo Go running. Do not delete any new human-created account after the initial reset.

## Decisions / progress

User selected new signup step plus profile editing. Requiredness defaults to four required plus optional workshop while the optional question is pending. Current workspace was chosen because the ongoing task is to update the running local application, and prior uncommitted work must remain. Backend and frontend can proceed independently against the exact contract above; the controller owns documentation, database operations and integration verification. Detailed runtime reset evidence: `.local/provider-reset-20261024.json`.

Completed with 117 API and 376 browser checks, lint/types, 21-route web and native exports, bilingual screenshot inspection and three independent reviews. See the latest [current verification record](../../current-plan.md). Local database remains empty after fixture cleanup; runtime services are left available for SDK 58 Expo Go. No commit/push/deployment.
