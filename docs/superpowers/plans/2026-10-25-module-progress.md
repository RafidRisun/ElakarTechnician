# Module Progress Implementation Plan

> Implement inline in the existing checkout as requested, preserving unrelated owner/launcher/handoff/PDF work. Use meaningful RED/GREEN tests and one independent final review. No commit, reset, push or deployment.

**Goal:** Give each badge module a reference-based progress hub and make quiz results/Back return there before continuing.

**Architecture:** Reuse `/badge-intro`, derive progress from course.completed/passedQuizIds and preserve server grouping/revisions. Course flow returns to the hub after each lesson/quiz. Explicit result payment mode preserves final-only simulation and profile recovery.

**Spec:** [Module design](../specs/2026-10-25-module-progress-design.md).

## Constraints and review focus

- Actual course counts, equal lesson/quiz weighting, green completed/grey pending; no invented material or badge credit.
- Preserve Bengali-first/English fonts, shared navigation/language toggle, original logo/badge art and responsive scroll behavior.
- Back/Done must not reopen a completed lesson or resubmit quiz; direct links, combined groups, failed review and browser history require checks.
- Completed/earned/revised courses and pending/failed/legacy payment states must preserve server eligibility and auth ownership.
- Current owner-modified lesson/progress/profile/API files are not reset or wholesale reformatted; edit only required behavior.

## Tasks

1. [x] Write RED unit progress cases. Add summary derivation, module design, translations and focused header support; get GREEN and exercise checklist/Done/history in the browser.
2. [x] Route lesson completion/quiz result/Back through the module. Preserve final payment through explicit mode and profile pending recovery; add earned View module. Test failure/reload/revision/auth/legacy/race paths.
3. [x] Run bilingual browser tests and actual isolated API course journeys; inspect reference-based mobile/desktop screenshots; lint, types and web/native builds. Review scoped changes independently and fix material findings.
4. [x] Update product, architecture, README/current plan and verification records. Leave main data/launcher intact and verify the live Expo Go bundle. No phone was connected to receive the reload broadcast; reopen/reload Expo Go for device confirmation.

## Verification

- Progress summary: 19 checks; initial missing derivation and realistic legacy reset regression both failed before their fixes.
- Bilingual browser module journeys and existing assessment/recovery regressions passed. Additional Safety/narrow/desktop/revision/auth/pending/legacy states, rapid question controls and reader recovery passed on the final export.
- Actual published courses: all four trade journeys and Common Safety pass in both languages against disposable API/databases, including source scoring, module percentages, failed-group reread/reload, final eligibility and one award. Real schema1 browser journey also passes the counter-reset/100% regression.
- Independent read-only review caught the legacy-reset issue, verified its fix and found no remaining actionable issue; earned cards also fit 320px in both languages. An expiry test removed an unnecessary focus refresh; an accessible-value test corrected the web progressbar to supported ARIA props.
- TypeScript, lint, web export, Android/iOS Hermes exports and current backend build pass. Live iOS bundle includes module flow and LAN API, excludes test localhost:5101; SDK58.0.0/API5 remain online.
- Screenshots/logs under `.local/module-progress`; published-course screenshots under `.local/ui-checks/trade-publication`. No main account/progress reset, commit/push, branch switch or deployment. Physical Expo Go gestures/rendering remain unverified.
