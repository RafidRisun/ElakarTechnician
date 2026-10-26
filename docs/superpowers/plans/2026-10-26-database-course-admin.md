# Database Course Admin Implementation Plan

> Execute the authorized work in the current checkout, preserving owner/provider-card work. Use focused parallel implementation for the independent backend and web editor contracts, then review and integrate them. No commit, reset, push, worktree switch or deployment.

**Goal:** Maintain bilingual lessons/quizzes from a protected database-backed admin dashboard.

**Architecture:** PostgreSQL draft records and immutable published snapshots behind the existing course-catalog boundary; separate admin accounts/sessions and a form-based Expo web dashboard.

**Tech stack:** Existing .NET10/Npgsql, PostgreSQL/PostGIS, Expo58/React/TypeScript/twrnc. No new dependency planned.

**Spec:** [Database admin design](../specs/2026-10-26-database-course-admin-design.md).

## Constraints and review focus

- Existing five published revision keys must be identical after import; preserve all accounts, attempts, passes and awards.
- Admin/provider identity and 401 effects must be isolated. No public admin signup or learner answer leakage.
- Drafts must not change public content. Version races and validation errors preserve editable data.
- Rich blocks, images, Bengali fields and combined quiz boundaries must survive editing and publication.
- Repeated startup must not reimport/overwrite DB edits. Unchanged publication retains its hash; real changed publication triggers the established revision behavior.

## Tasks

1. [x] Backend database catalog/admin API: additive SQL migration, once-only import, normalized drafts, immutable published snapshots, separate auth/password/bootstrap, structured publication validation, image upload and existing learner integration. Own backend files + a focused admin bootstrap script; prove RED/GREEN with disposable integration checks.
2. [x] Web dashboard: independent admin transport/session, login/password, course list/create/edit, bilingual block/quiz forms, ordering, upload, preview, draft save/publish and stale/error handling. Own `src/app/admin`, `src/components/admin`, `src/lib/admin-*`, root header opt-out and admin translation file. Use the spec HTTP contract.
3. [x] Integration/verification: root owns API/browser test harnesses, package commands, docs/launcher compatibility and real published learner regressions. Review backend and frontend results, fix material findings, run all required checks and one broad final review.
4. [x] Rollout: private backup + record hashes/revisions, migrate/restart actual local app through its launcher, verify no learner data changes, create separate initial admin credentials safely, open dashboard and leave Expo Go working. Update authoring guide, product/architecture/current plan and run instructions.

## Progress ledger

- Planning: owner selected separate admin login. Contract above is the implementation default; no pending scope/approval question.
- Ruling: stay in the existing checkout — active owner/provider-card edits and running app must remain reviewable together; no branch/worktree change or commit requested.
- Backend task review resolved missing list/table array shape; frontend review resolved initial course-load reauthentication and missing issue locations. Broad review's mandatory-password expiry trap was reproduced, fixed and re-reviewed with five browser regressions. No remaining material findings.
- Final evidence: 44 admin API +22 real editor browser +31 validation;117 existing API +31 modular API;453 actual published learner checks. Lint/types/backend/web/native builds and live main sign-in/bundle checks pass. Main learner record hashes match before/after; private backups and frozen pre-migration build retained in ignored `.local/course-admin`.
- Ruling: dashboard links use the launcher's LAN hostname — browser cookies are SameSiteLax and must share the configured API's site; localhost aliases may differ. Live LAN web login/logout was verified before delivery.
