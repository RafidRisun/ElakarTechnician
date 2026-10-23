# Multi-step provider sign-up implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Replace the long registration form with four separate screens while preserving real sign-in and bilingual behavior.

**Architecture:** A nested `/auth` stack owns an in-memory draft. Its index collects credentials, service renders the existing cards, location reuses the full-screen picker, and photo creates the account and optionally uploads a picture. Registration and photo upload remain separate existing API requests; successful registration is remembered so upload retries cannot register again.

**Tech Stack:** Existing Expo 57, Expo Router, React Native, TypeScript, twrnc, ImagePicker and .NET API. No new dependency.

**Spec:** [Current plan: multi-step provider sign-up](../../current-plan.md#active-follow-up-multi-step-provider-sign-up-2026-10-24). The owner approved separate screens and direct implementation in the current workspace on 2026-10-24, overriding further planning/approval pauses.

## Global constraints

- Bengali first and English support; preserve existing fonts, white backgrounds and sharp corners.
- Active auth tab uses `colors.urmi` with white text; sign-in remains phone/password only.
- Photo is optional with Skip; approximate area is retained on the location step.
- Password/confirmation/photo drafts remain in memory, never URLs or browser storage. Clear after success or leaving the flow.
- Keep shared `app-ui.tsx` unchanged; retain fixed standard navigation and existing customer/profile flows.
- Work directly in the current dirty workspace. Preserve unrelated changes; no commits, deployment, new worktree or backend changes.

## Review focus

- Browser/device back, forward, direct links and reload must never expose invalid later steps or stale credentials after completion.
- Photo cancellation, permission denial, invalid type/size and upload failure must not trap users or create a second account.
- Rapid presses and delayed registration must not submit duplicates or allow editing a submitted draft.
- Language toggles and small screens must preserve entered values and keep actions reachable.
- Existing sign-in, guest service cards/maps, profile photo uploads and session restoration must continue working.

### Task 1: Complete the routed registration flow

**Files:**
- Replace `src/app/auth.tsx` with `src/app/auth/index.tsx`; add `_layout.tsx`, `service.tsx`, `location.tsx`, `photo.tsx` there.
- Add `src/context/signup-context.tsx`, `src/components/signup-step.tsx`, `src/lib/profile-photo.ts`.
- Extend `src/components/ui/Card.tsx` for optional selection/callback and `src/components/location-picker.tsx` for extra panel content and disabled continuation.
- Reuse the photo helper in `src/app/profile.tsx`; add localized strings in `src/i18n/features.ts`.
- Add `scripts/test-auth-web.cjs`, update `test-web.cjs`, `test-fonts-web.cjs`, `package.json` and docs.

**Interfaces:**
- Consumes existing `useApp().register(details): Promise<void>`, `signIn(phone,password)`, `setProfile(profile)` and API `/me/photo`.
- Produces flow-scoped `useSignup()` state with credentials, service, area, location, selected photo, account-created status and submission lock; guards redirect invalid deep links to the earliest required screen.
- `Card` continues accepting existing route options; callback mode selects a service and opens the location step.
- `LocationPicker` accepts optional `panelContent`, `continueDisabled` and `selectionHint`; default customer/profile behavior is unchanged.
- `pickProfilePhoto(): Promise<{uri:string;base64:string}|null>` handles cancellation, validates decoded size and PNG/JPEG signatures; `uploadProfilePhoto(photo)` uses the existing endpoint.

- [x] Write a browser regression for active-tab blue, credential validation/confirmation, four separate URLs, service-card layout, location/area requirement, draft/back/language preservation, reload/direct-link guards, photo preview/Skip/retry and single-account submission.
- [x] Run against the existing export and observe failure on active-tab color or missing confirm-password field.
- [x] Implement flow and translations. Use client readiness/loading guards for static exports; route completion to profile and clear secrets. Keep registration failure recoverable via back and upload failure recoverable via Retry or Skip.
- [x] Update real account journey for the four screens and move embedded-map font assertions to the customer map route.
- [x] Run `npm run lint`, `npx tsc --noEmit`, `npx expo export --platform web --output-dir .local/location-web`; expect exit 0.
- [x] Run `npm run test:auth`, `test:fonts`, `test:onboarding`, `test:profile`, `test:location`, and `test:web` against isolated preview; expect all checks passing. Inspect Bengali/English screenshots at 320/390 and desktop widths.
- [x] Run native JavaScript exports when feasible; record actual device verification limits. No backend build/API suite is required because no backend behavior changes.
- [x] Update product/architecture/current-plan/README with actual behavior and verification; obtain one scoped fresh code review, resolve significant findings with regressions.
- [x] Leave changes uncommitted in the requested current workspace.

Final results: 295 browser checks passed plus lint, TypeScript, web and Android/iOS JavaScript exports. Review's browser-Back submission race was reproduced and fixed; the inherited 320 px illustration/description overlap is a documented minor follow-up. See current-plan.md for limitations, including safe draft restart on web Forward and unverified physical devices.
