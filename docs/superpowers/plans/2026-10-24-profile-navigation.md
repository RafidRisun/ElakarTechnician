# Profile navigation implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development with disjoint profile and entry/copy ownership, task reviews and one final integration review. Preserve the current checkout; no commits/push/deployment.

**Goal:** Three clear profile screens, no onboarding for signed-in users, and technician wording throughout the UI.

**Architecture:** Nested profile stack plus flow-scoped action/feedback ownership; auth-aware onboarding guards; explicit category display labels separate from stable API keys.

**Tech stack:** Existing Expo58/React Native/TypeScript, twrnc, bilingual context, .NET API unchanged.

**Spec:** [Accepted request/design](../specs/2026-10-24-profile-navigation-design.md).

## Global constraints

- `/profile`, `/profile/details`, `/profile/edit`; existing root navigation and auth destinations retained.
- Shared `categoryLabel(service, language)` and category `labelEn` separate display names from canonical service keys.
- All private data stays owner-only; no schema/data reset/dependency/commit/push.
- Preserve date pickers, natural input metrics, bilingual fonts and existing badge/verification/photo behavior.

## Review focus

- Session restore/error/expiry and direct links must not flash private or intro content incorrectly.
- Browser/native Back during save/upload must not allow duplicate writes or discard retry state.
- Saved feedback and navigation must describe the actual mutation, including immediate photo uploads.
- All service display paths must use new labels while serialized API keys remain unchanged.
- New profile routes must support narrow/large text and direct-entry Back fallbacks.

## Task1 — Profile routes and UX

Own `src/app/profile.tsx` (replace with folder route), new profile routes/layout, new profile-specific components/context, `src/components/profile-overview.tsx`, new profile translation keys in `src/i18n/features.ts`, `scripts/test-profile-web.cjs`, `scripts/test-fonts-web.cjs`.

- [x] Add meaningful failing route/privacy/edit/save/cancel/guard/race cases before implementation.
- [x] Implement overview/details/edit and shared action feedback/locks, retaining verification/photo/date/map/badges.
- [x] Use Task2's `categoryLabel`/`labelEn` in service display; do not edit its metadata/translations files.
- [x] Run focused bilingual profile/font browser suites plus lint/types/export and report actual evidence. Isolated preview8083/export `.local/profile-navigation/profile-web`; leave main servers alone.

## Task2 — Returning-provider entry and terminology

Own `src/components/work-onboarding.tsx`, `src/app/choose.tsx`, `src/i18n/translations.ts`, `src/data/app-data.ts`, display-label consumers except profile files/features.ts, `scripts/test-onboarding-web.cjs`, `scripts/test-location-web.cjs`, focused terminology browser script if needed. Coordinate any unexpected file overlap first.

- [x] Add failing restored-provider/deep-link/no-flash and visible-copy cases first.
- [x] Guard all Work steps through loading/error/session restore; route known providers directly to profile, guests retain intro.
- [x] Add category `labelEn` + `categoryLabel(service, language)` and replace visible wording in both languages, preserving canonical backend/URL values.
- [x] Run focused onboarding/location/terminology checks plus lint/types/export and report evidence. Preview8084/export `.local/profile-navigation/entry-web`; leave main servers alone.

## Task3 — Integration, documentation and live runtime

- [x] Review both task diffs/reports, fix material findings, adapt persisted-account/learning browser navigation in parent-owned scripts.
- [x] Run appropriate combined bilingual browser suites, lint/types/web/native exports, inspect new-screen screenshots and obtain final independent integration review.
- [x] Update product/architecture/setup/current-plan, preserve history, stop temporary fixtures, verify online SDK58/account/LAN API and leave app available. No repeated database reset.

Completed evidence and device limitations: [current plan](../../current-plan.md#completed-profile-navigation-returning-provider-entry-and-technician-wording-2026-10-24). No commit/push or database reset.
