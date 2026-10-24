# Input alignment and birth date picker implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline. Preserve existing uncommitted work and running services; no commit/push.

**Goal:** Keep input text steady while typing and let providers choose DOB from a date picker in signup and profile editing.

**Architecture:** Normalize shared native input metrics. A platform-specific birth-date field uses the already installed Expo UI native picker on iOS/Android and a browser date input on web, with shared date-only conversion helpers. The existing DD/MM/YYYY in-memory draft and strict ISO API contract remain.

**Tech stack:** Expo 58, React Native 0.88, TypeScript, existing @expo/ui 58.0.23, twrnc, bilingual context.

**Spec:** [Design](#design).

## Design

The owner explicitly requested fixing the few-pixel text drop when typing and replacing the DOB text field with a date picker. Existing shared input styles inherit lineHeight24 at fontSize16; native input/placeholder metrics are implicated by the owner report and React Native's documented line-height issue. Remove forced line height only for native inputs, keep their sizes/fonts and explicit multiline padding, use native vertical alignment. Physical iPhone confirmation remains necessary.

Use the existing @expo/ui/community/datetime-picker instead of adding a dependency. iOS opens a localized spinner in a labelled modal with Cancel/Confirm; cancellation makes no change. Android opens its system dialog and commits only on selection. Web uses type=date with an accessible localized label and calendar control. All controls honor disabled state, exclude future dates using the API's UTC-today boundary, preserve local calendar days across time zones, show an existing saved DOB when reopened and retain no minimum-age policy. The shared private form is used by both signup and profile. Keep Bengali/English copy, public/private separation, in-memory draft and submission locks.

## Global constraints

- No backend/schema/data reset or new dependency; preserve other work.
- DOB remains a real date from year0001 through UTC today; UI draft DD/MM/YYYY, API YYYY-MM-DD.
- Physical device behavior must not be claimed from web tests/native exports.

## Review focus

- Local picker dates must never shift by one day in Dhaka or negative-offset zones.
- Dismiss/cancel/disabled and pending submission must not edit or save a DOB.
- A blank DOB must stay blank until selected; opening a picker must not invent a DOB.
- Saved dates, including leap days/early years, must round-trip in both languages.
- Input normalization must retain multiline padding, fonts and dimensions.

## Tasks

- [x] Add failing date-control assertions to auth browser tests and focused date conversion tests; confirm RED against current text field.
- [x] Normalize shared native input typography; implement native/web birth-date fields and localized copy using existing Expo UI.
- [x] Adapt auth/profile/account fixtures to calendar selection; retain requiredness, future-date and draft/lock coverage.
- [x] Verify lint/types, web/native exports, focused date tests and affected bilingual auth/profile/fonts/browser account journeys. Inspect screenshots.
- [x] Request scoped independent review, fix actionable issues, update product/architecture/current-plan and verify live online Expo Go still reports SDK58 and matching account.

Completed: 242 browser checks, three-zone date conversion checks, lint/types, web/native exports, screenshot inspection and scoped review/fix re-review. Physical device baseline/picker behavior remains unverified. No new dependency or backend/data change. Detailed evidence under `.local/date-inputs`.
