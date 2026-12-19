# Elakar Technician — Implementation Checklist

Original source audit: 2026-11-22. The 2026-11-24 [implementation checkpoint](current-plan.md) covers manual badges, invoices and expanded quiz banks. Requirements are in the [PRD](prd.md).

The first release includes manual bKash invoices at **BDT 200 per badge** to **01671048227**. The local implementation includes provider PDFs and audited admin activation. Signed-device checks and store distribution arrangements are pending.

**How to read this checklist:** `[x]` means the stated local implementation or specifically described evidence is complete. `[ ]` means work, an external dependency or verification remains. “Partial” means a component exists but the complete capability does not. Checked demo features are not production-release sign-off. This audit inspected source/configuration and existing records; it did not rerun application tests, inspect a live database, access the VPS, send SMS or test devices.

## Large scans and conceptual content (2026-12-13)

Follow the [large-book implementation](ai-learning-plan.md#large-scanned-books) and [December 13 verification](current-plan.md#next-work--large-scanned-books-and-conceptual-lessons-2026-12-13).

- [x] Stream whole PDFs privately across Course Studio, .NET and Python. Verify a physical page 301 citation with synthetic books.
- [x] Checkpoint OCR and selective Vision across independently valid parts. Verify part size, page references and quota resume with fixtures.
- [x] Verify oversized and multiple synthetic books, quota waits, upload progress, bilingual preview and exactly five lessons across the source set.
- [x] Validate conceptual-only lesson and assessment text. Require figure review and retain qualitative tables, citations and score metadata.
- [ ] Review real Bengali OCR and permitted Gemini Vision with cleared owner material before rollout.

## PDF badge learning replacement (2026-12-12)

The checked catalog and quiz-bank items below record earlier implementation. Follow the [current learning plan](ai-learning-plan.md) and [PRD](prd.md#5-badge-learning-and-administration) for the replacement.

- [ ] Combine supplied PDFs per badge, apply OCR only where needed and preview five bilingual lessons of roughly ten minutes each with source-linked visuals and tables.
- [x] Show five lesson and quiz pairs for each badge. Remove the intermediate level from both interfaces and languages.
- [x] Generate five easy questions per attempt. Allow repetition across attempts only. Award one full point for partial understanding and zero for a contradiction or an unrelated reply.
- [x] Verify the 4/5 threshold, saved replies, lesson-specific retries, the fifth-pass invoice and manual activation with synthetic inputs.
- [x] Retire old publications and automatic imports. Verify upgrades, clean installs, and historical qualifications, invoices and enabled badges.
- [ ] Agree on retention and implement cleanup for temporary data before live use.

## Fully implemented in the current local scope

### Core interface and discovery

- [x] Bengali-first interface with English switching and shared translated UI/status messages.
- [x] Four visible service categories: Electrician, Fridge Technician, AC Technician and TV Technician.
- [x] Guest customer flow from service choice to location, results and a provider Call action.
- [x] GPS/manual map selection, explicit customer place-search submission and category-specific search action.
- [x] OpenStreetMap/Leaflet maps, Nominatim provider-location lookup and separate Photon customer search, with caching/coordination.
- [x] Persisted provider locations and PostGIS search within exactly 500 metres, without automatic radius expansion or an online-presence requirement.
- [x] Demo result ordering by earned badge count, distance and stable ID, with paginated API results.
- [x] Public result cards with photo fallback, approximate area, phone, badge artwork and `tel:` contact action; private fields/exact coordinates excluded from discovery responses.

Evidence: [location feature](../src/features/location), [discovery feature](../src/features/discovery), [provider queries](../backend/ElakarTechnician.Infrastructure/Providers/EfNearbyProviderSearch.cs), [provider endpoints](../backend/ElakarTechnician.Api/Features/Providers/ProvidersController.cs), [map integrations](../backend/ElakarTechnician.Api/Infrastructure/Maps). Actual phone dialer behavior still needs device verification below.

### Provider accounts and profiles

- [x] Real database-backed phone/password registration, login, current-session logout and password hashing.
- [x] Hashed opaque sessions, native SecureStore transport and HttpOnly browser-cookie transport.
- [x] Five-screen signup with private details, service selection, confirmed location/resolved area and optional photo/Skip.
- [x] In-memory signup drafts and photo retry after known successful account creation, without a second registration.
- [x] Clearly labelled simulated verification and demo-verified discovery eligibility. This does not prove real phone ownership.
- [x] Separate profile Overview, Full Profile and Edit Profile screens with a read-only selected service.
- [x] Editable personal details/location, native/web birthdate controls, photo preview until Save, Cancel handling and partial photo-save feedback/retry.
- [x] Public/private account-data separation, session restoration, returning-provider onboarding skip and corrected provider Back navigation.

Evidence: [auth feature](../src/features/auth), [profile feature](../src/features/profile), [auth workflows](../backend/ElakarTechnician.Application/Auth), [session service](../backend/ElakarTechnician.Api/Features/Auth/SessionService.cs), [provider workflows](../backend/ElakarTechnician.Application/Providers).

### Learning and badges — local demo functionality

- [x] Five supplied bilingual courses: Common Safety and four trade fundamentals; archive contains 22 lessons, 17 quiz groups and 140 questions, with 21 source diagrams documented.
- [x] Rich lessons, ordered review, combined lesson/quiz groups and server-calculated 80% passing scores.
- [x] Revision-scoped saved progress, failed-group reread, preservation of previous passes and next-step/checklist/percentage UI.
- [x] Final-only qualifying attempts after all groups pass; learner responses exclude correct answer keys.
- [x] Explicit BDT 200 bKash simulation, pending-payment resume and transactional unique badge awards. No real payment processing.

Evidence: [course sources](course-sources.md), [archive catalog](../backend/ElakarTechnician.Api/Content/courses.json), [learning UI](../src/features/learning), [learning workflows](../backend/ElakarTechnician.Application/Learning/LearningWorkflows.cs).

### Course Studio and engineering foundations

- [x] Separate administrator accounts/sessions and mandatory initial password change; provider credentials cannot administer content.
- [x] Bilingual course/lesson/rich-block/quiz/image editing, preview, private drafts and validated publication.
- [x] Database-backed courses/publications, once-only archive import, stable revision preservation and conflict handling.
- [x] Admin unsaved-draft/session-expiry recovery and account separation.
- [x] Feature-based frontend/backend structure, account-isolated in-memory React Query caches and separate unsaved drafts.
- [x] Versioned transactional SQL migrations, API validation/ownership checks, basic IP rate limits and sanitized error/request handling.
- [x] [Local Docker Compose setup](docker-desktop.md) and existing unit, browser, API/PostGIS, content/admin and SMS transport verification scripts. Script availability is not a fresh passing run.

Evidence: [Course Studio guide](admin-dashboard.md), [admin UI](../src/features/admin), [course administration backend](../backend/ElakarTechnician.Api/Features/CourseAdmin), [architecture](architecture.md), [package scripts](../package.json), [historical verification](current-plan.md).

## Partially implemented or prepared

### Real SMS identity — partial

- [x] Select sms.bd Basic non-masking service and record the owner's account/API-key availability.
- [x] Implement a server-only sms.bd sender with private configuration, default-off behavior and accepted, rejected and uncertain outcomes.
- [x] Record one owner-reported VPS-to-Circle (Airtel) handset delivery test. This was separate from the app.
- [x] Record the owner's OTP settings: six digits, five minutes, five wrong attempts and a 60-second resend cooldown. Five sends per phone and five across the whole app are allowed in each rolling 30 minutes.
- [x] Persist purpose-bound OTP challenges, enforce expiry, atomic single use, resend and guessing controls, and the two rolling SMS send limits.
- [x] Integrate bilingual signup and existing-account verification with explicit send/resend and usable codes after uncertain gateway responses.
- [x] Store real phone verification separately and filter live discovery on the new verification timestamp. Existing demo providers must verify their phone.
- [x] Create the account only after confirming its signup code. If the registration response is lost, let the technician recover with password sign-in and resume the optional photo step without a second registration.
- [x] Implement Bengali and English password recovery on the permanent, verified registered number. Share both SMS caps and cooldown with verification. A reset revokes every provider session. Recovery is unavailable after loss of access to the number.
- [ ] Confirm billing/template restrictions, any additional trial or daily/monthly financial budgets, and delivery across operators before production rollout.

See the [SMS sender](../backend/ElakarTechnician.Api/Features/Auth/Sms), [phone verification integration tests](../backend/ElakarTechnician.PhoneVerificationTests) and [current verification checkpoint](current-plan.md).

### Hosting and release preparation — partial

- [x] Record the owner's VPS choice, partial server inventory and Android/iOS-only public release decision.
- [x] Record owner-provided trusted IP-certificate setup, temporary HTTPS response and renewal/deploy-hook dry-run evidence from 2026-11-01. This is preparation, not API deployment or a current TLS check.
- [ ] Recheck current certificate validity, first unattended renewal, expiry monitoring, stable IP and real native-client connectivity.
- [ ] Deploy the .NET API, private database access and persistent media/map assets; verify actual public health and core journeys.
- [ ] Complete build/signing and store-release setup. `app.json` still lacks Android package/iOS bundle IDs; no `eas.json` or repository CI workflows were found. EAS is an option, not a selected requirement.

Evidence: [prerequisites](pilot-prerequisites.md), [latest HTTPS record](current-plan.md), [app configuration](../app.json). Developer-account access, remote deployments and current server state were not inspected in this audit.

## Temporary manual bKash flow — local implementation

- [x] Add persistent provider/badge invoices with unique references, BDT 200 amount, creation time and recipient 01671048227. Owner-only create/resume and read operations passed the 2026-11-24 [API verification](current-plan.md), including concurrent requests and qualification after a course revision.
- [x] Make Pay create/reopen the applicable invoice after module completion, with safe double-tap/lost-response behavior and no automatic badge unlock.
- [x] Provide a downloadable PDF of the non-expiring invoice and include 01671048227 for incorrect or duplicate transfers in both formats.
- [x] Display bilingual personal bKash Send Money instructions: enter the invoice number in the reference and wait for manual review/activation, with no invented review deadline.
- [x] Let providers reopen their own pending invoice and see the current badge/review state without treating invoice creation as a confirmed transfer.
- [x] Extend `/admin` with the provider list, latest reference/associated badge, no-invoice states, reference/phone search and separate module-completion/badge statuses.
- [x] Add admin-only per-badge enable/disable, persistence and action history; update provider/public badge display and ranking while preserving learning/invoice history.
- [x] Isolate live/manual awards from demo simulations; prevent provider/admin authorization bypass and direct `pay-demo` activation in production.
- [ ] Settle remaining invoice/review/refund/override details, confirm permitted native payment arrangements and run the [manual-flow acceptance checks](manual-bkash-requirements.md#acceptance-checklist-for-implementation).

## Quiz-bank expansion

- [x] Add 140 bilingual question variants and publish expanded banks through the database-backed catalog. Independent editorial and signed-device review remain release checks.
- [x] Let admins set each randomized quiz's questions per attempt anywhere from one through its bank size, including five from 30. Save the ordered draw through retries and language changes, score the questions shown and retain qualifications across revisions.

## Remaining before the first public release

- [ ] Confirm gateway billing and operator delivery, and demonstrate signup, verification and password recovery on real handsets with signed Android/iOS builds.
- [ ] Verify the implemented BDT 200 invoice/admin flow on signed devices and confirm release operations.
- [ ] Review profile/discovery/onboarding/deep links, pending invoices and API access for the enabled live/manual flow; remove automatic demo-approval shortcuts and misleading payment claims.
- [ ] Isolate demonstration awards and verification; they must not grant live discovery privileges, ranking benefits or paid entitlements.
- [ ] Finish the VPS account/workload/access-recovery inventory and select repeatable deployment/service supervision, protected configuration, restart and rollback procedures.
- [ ] Demonstrate off-host database/media backup restoration, monitoring/alerts and owner incident/support procedures; publish the support contact and required supporting URLs.
- [ ] Agree required-data/consent/retention/recovery rules and implement the launch plan's reporting/suspension and deletion/export arrangements.
- [ ] Review enabled uploads, authentication, proxy/rate limits and map-service usage; complete the scoped production hardening and dependency/security triage in the [roadmap](pilot-roadmap.md). Do not treat an old audit as a current clean-security result.
- [ ] Add repeatable CI/release verification for the relevant existing checks and new identity/release-isolation tests.
- [ ] Record a single-instance resource/busy/retry baseline and enforce SMS cost ceilings; keep unknown peak capacity and deferred scaling explicit.
- [ ] Confirm developer accounts, signing/build ownership and stable app identifiers; prepare suitable icon/release assets and signed Android/iOS builds.
- [ ] Prepare accurate bilingual store listings/screenshots, privacy/support/deletion resources, permission disclosures and reviewer access for enabled learning/manual-payment/badge features as well as core discovery/accounts.
- [ ] Run controlled testing and resolve release findings before public exposure.
- [ ] Obtain Google Play/App Store approval and verify public installability with the live HTTPS backend. Submission or a test build alone does not complete release.

These items follow the [launch brief](pilot-brief.md) and [roadmap](pilot-roadmap.md), with their earlier badge/payment deferral superseded by the 2026-11-23 [manual payment requirement](manual-bkash-requirements.md). Other policy/tool choices remain proposals; no numerical SMS/operations budget is invented.

## Verification still needed for release sign-off

- [ ] Run appropriate lint/typecheck, frontend contracts, backend build, content checks and isolated API/PostGIS/admin/browser suites against the release candidate; record actual results.
- [ ] Test signed Android and iOS builds physically in Bengali and English: signup/OTP/recovery, DOB, profile/photo/location, GPS denial/manual fallback, call/dialer, SecureStore restore/logout and Back/deep-link behavior.
- [ ] Exercise weak networks, uncertain sends, resend/attempt limits, account expiry, background/app kill and recovery without duplicate accounts or lost saved data.
- [ ] Verify screen-reader/text scaling and critical accessibility states, invoice resume, admin activation/revocation and protected badge/payment direct-entry behavior.
- [ ] Recheck deployed HTTPS/media/maps, backup restore, rollback, monitoring and store reviewer access. Browser viewports and native JavaScript exports do not establish device or production acceptance.

The detailed command prerequisites and test history remain in [README](../README.md#commands) and [current-plan.md](current-plan.md). No application build or runtime suite was run for this documentation-only update.

## Deferred until after launch — automated payment integration

- [ ] Select the later automated bKash gateway/merchant arrangement and reconcile it with the approved native distribution/purchase route.
- [ ] Add authoritative gateway confirmation/callbacks, durable automated reconciliation and gateway failure/refund handling without losing existing manual invoices/activation history.
- [ ] Replace or retire the temporary manual workflow through a verified migration/release plan. Any later price change is a separate decision; BDT 200 per badge is now the approved temporary live price.

Automated gateway work is deferred; the manual invoice/admin experience is required for first launch and its own distribution/refund/review readiness must be settled. Content/safety and badge-policy checks apply before live manual activation, not only before gateway automation. Later scaling, extra categories, reviews, booking and chat require separate decisions.

## Maintaining status

Update a checkbox only when its stated scope is implemented or the stated external evidence is recorded. Link dated verification in [current-plan.md](current-plan.md), distinguish owner reports from direct checks, and keep unresolved choices open in the [PRD](prd.md#9-open-decisions-and-dependencies) and [product decision log](product.md#decision-queue). Preserve historical completion records instead of relabelling demo behavior as live readiness.
