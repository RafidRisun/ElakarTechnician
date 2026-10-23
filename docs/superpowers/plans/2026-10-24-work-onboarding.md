# Work Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current single Work overview with the three onboarding screens in the owner's reference.

**Subsequent owner refinements:** The original header/pattern-specific tasks below are superseded: remove the Work/কাজ title and pattern; undo all onboarding-specific edits to shared `app-ui.tsx`. Use its standard top bar and `/choose` direct-link back fallback. Keep any onboarding-only typography local to `work-onboarding.tsx` and preserve the owner's centered content layout.

**Architecture:** Keep `/work` as the entry and use two additional Expo Router screens, `/work/nearby` and `/work/badges`, backed by one shared presentation component. Normal stack history handles back navigation. Keep navigation in the root layout; the final action opens `/auth` for guests or `/profile` for signed-in providers.

**Tech Stack:** Existing Expo 57, React Native, TypeScript, twrnc, expo-image, language/account contexts, and Playwright. No new dependency, API, database, or persistent onboarding flag.

**Spec:** Owner's three-screen reference supplied in this chat and confirmed image assets in `assets/images/onboarding`: `register.png`, `nearby calls.png`, and `badge.png`. This plan records implementation choices for review; they are not additional owner decisions.

## Global Constraints

- Preserve the Bengali-first interface and English support.
- Keep the supplied images unchanged; use cover cropping for photo banners and contain sizing for the badge illustration.
- Match the white background, faint decorative top pattern, centered titles/descriptions, round next arrows, and rectangular final button in the reference.
- Preserve fixed navigation and the language toggle. The owner subsequently requested removing the Work/কাজ top-bar title; keep only the controls and decorative background.
- Use Li Subha Letterpress Bengali headings, Averia Serif Libre English headings, and the existing Arial/system body stack. Blue descriptions use the body face as shown in the reference.
- Reuse meaningful existing bilingual descriptions, not lorem ipsum. Keep account/badge behavior and the intentionally empty course catalog unchanged.
- Preserve all existing uncommitted changes. No commit, push, deployment, or unrelated UI redesign is included.

## Review Focus

- Back from steps two/three returns to the preceding step, including browser/device back; direct links still have a sensible in-app back destination.
- Switching language on any step preserves that step and translates copy/accessibility labels.
- Short screens and enlarged text can scroll without losing fixed navigation or clipping the action.
- A loading/restored account does not send an existing provider to sign-up prematurely.
- Decorative badge artwork is not presented as an earned user award; supplied assets load on web/native.

## Task 1: Three-screen presentation and navigation

**Files:** Modify `src/app/work.tsx`, `src/app/_layout.tsx`, `src/components/app-ui.tsx`, `src/i18n/translations.ts`; create `src/app/work/nearby.tsx`, `src/app/work/badges.tsx`, `src/components/work-onboarding.tsx`, and a small decorative SVG under `assets/images/onboarding`; add `scripts/test-onboarding-web.cjs` and its package command.

**Interfaces:** `WorkOnboarding({ step }: { step: 0 | 1 | 2 })` renders one step. The root header recognizes the three route names and supplies the translated title and an appropriate previous-step fallback. Shared text allows an explicit font-family override for the reference's blue body copy without changing default typography elsewhere.

- [x] Write browser regressions: Work opens only step one; Next advances through the three supplied images; app/browser back returns correctly; switching language preserves the step; the final action routes guests to `/auth` and providers to `/profile`; initial account loading disables the final action.
- [x] Run the test against the existing app and confirm it fails because the three-step flow is absent.
- [x] Implement shared presentation and route wrappers. Preserve a sharp rectangular final action; only the illustrated next-arrow buttons are circular. Use real translated descriptions and accessible button/image labels.
- [x] Add the header's Work-only title/pattern/back fallback without affecting other routes. Keep enlarged/short viewport content scrollable.
- [x] Run onboarding checks and inspect screenshots for all three steps in both languages at 390×844 and 320×568; check a desktop viewport and enlarged text. Assert English description/body and heading fonts render correctly.

## Task 2: Regression verification and handoff

**Files:** Update `docs/product.md`, `docs/architecture.md`, `docs/current-plan.md`, and the relevant README command/asset notes.

- [x] Run `npm run lint`, `npx tsc --noEmit`, and `npx expo export --platform web`; expect zero check errors and successful route export.
- [x] Run `npm run test:onboarding`, `npm run test:fonts`, `npm run test:profile`, `npm run test:location`, and `npm run test:web` against the isolated local preview; expect all checks to pass. Do not stop the user's existing Expo/API processes.
- [x] Export Android/iOS JavaScript and verify the three supplied onboarding assets are included. Report physical-device behavior as unverified unless actually checked.
- [x] Request one focused read-only review, address actionable findings, and record actual results and any remaining limitations in the project plan.

## Execution checkpoint

Owner approved direct implementation in the existing workspace on 2026-10-24. The implementation is uncommitted, preserving existing changes. One focused independent review follows the verified implementation.
