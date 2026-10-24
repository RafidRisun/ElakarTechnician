# Profile refinements implementation plan

> Execute inline using superpowers:executing-plans; one final independent review. Preserve existing uncommitted work; no commit, push, branch switch or database reset.

**Goal:** Match the Hire service card, red sign-out, a dedicated location picker, explicit photo saving and profile-based badge access.

**Architecture/spec:** The owner's six numbered requests are the specification. Reuse Card with a read-only presentation and the signup full-screen location/area flow. Keep a pending photo in the profile draft until Save. Existing profile and photo endpoints remain separate: if details save but upload fails, disclose partial success and retain the photo for retry. Remove the redundant badges route, moving pending-payment recovery to the profile and retaining existing course/quiz routes. Course content itself awaits the owner's Figma materials; no content is invented.

**Stack/constraints:** Expo58/React Native/TypeScript/twrnc, existing .NET10 API unchanged, Bengali/English, existing natural input metrics/DOB/private boundaries/canonical service keys. No new dependency. Current checkout contains ongoing owner changes and is the running app.

**Review focus:** Picker Back must not commit a new pin; map changes and photo drafts survive return to Edit. Photo picking/Cancel issue no upload. A failed second write must not claim full success or lose the retry draft. Removed badges navigation must retain pending payment recovery. Busy/session-expiry guards must cover the new route and both save writes.

## Task1 — Profile editor and presentation

Files: shared Card/Button, profile-overview/summary, profile index/edit/location, profile-context, shared provider-location-picker, signup location, translations, profile/browser regression scripts.

- [x] Add behavioral browser cases for no upload until Save, Cancel, failed upload/retry and shared lock; separate map confirm/Back and unchanged draft.
- [x] Run against the previous export; expect failure at missing Change Location or automatic upload.
- [x] Implement read-only shared Hire Card, danger button, pending photo preview and Save coordination, shared full-screen map route returning confirmed area/pin to editor.
- [x] Export and run affected profile/location/auth/font and real-account journeys; expect no failures/runtime errors.

## Task2 — Consolidate badge entry and finish

Files: delete src/app/badges.tsx; new pending-badge-payments component; profile index; badge-complete; learning/terminology/web/profile tests; docs.

- [x] Add pending-payment profile resume behavior to browser regression; expect missing action on baseline.
- [x] Move pending recovery to profile, update Maybe later and all removed-route consumers; preserve both Unlock/course flows.
- [x] Run learning/API fixtures, appropriate bilingual regressions, lint, types, web/native exports; inspect screenshots and obtain one independent review.
- [x] Update product/architecture/README/current-plan and report results. Stop temporary services, refresh online Expo58/rafidrisun/LAN runtime. Answer Figma handoff question with verified connection state and quiz answer-key needs.

Completion evidence: [current plan](../../current-plan.md#completed-profile-refinements-and-course-material-handoff-guidance-2026-10-24). Actual course content still awaits the owner's materials.
