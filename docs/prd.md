# Elakar Technician — Product Requirements Document

Last reviewed: 2026-11-24. Status: consolidated requirements for the existing product and its next Android/iOS release; the store release is not complete. The owner now requires temporary manual bKash invoices/admin badge activation at BDT 200 per badge for the first public release, superseding the previous “Coming soon”/badge deferral.

This PRD brings together the accepted decisions in the [product brief](product.md), [launch brief](pilot-brief.md) and latest [implementation checkpoints](current-plan.md). It does not approve new features, budgets or policies. Dated owner decisions take precedence over older examples and recommendations. The [implementation checklist](implementation-checklist.md) records what is complete, partial, pending and deferred.

## 1. Product purpose

Elakar Technician helps customers find a nearby technician and contact them directly by phone. Technicians register a service and a saved location so customers can find them even when the technician's app is closed. The interface is Bengali-first, with English support.

The four visible services are Electrician, Fridge Technician, AC Technician and TV Technician. Search is not restricted to a predefined city or neighbourhood; actual coverage depends on registered providers.

## 2. Users and outcomes

| User | Required outcome |
| --- | --- |
| Customer | Browse without an account, choose a service and location, find matching technicians within exactly 500 metres, and call a selected provider. |
| Technician/provider | Register, verify phone ownership for the live release, sign in, maintain a profile and saved service location, and remain discoverable without staying online. |
| Administrator | Use a separate account to maintain bilingual courses and publications; extend the dashboard with provider/invoice search, module completion visibility and manual badge enable/disable controls for first release. Course editing and manual badge administration are available locally. |
| Project owner/operator | Operate the backend, maintain backups, handle incidents and support, and control SMS costs. The owner accepted sole operational responsibility on 2026-10-31; public contact details and coverage arrangements remain open. |

## 3. Delivery scope and current state

| Delivery | Scope and status |
| --- | --- |
| Existing local demo | Implemented discovery, real phone/password accounts, profiles, simulated phone verification, five bilingual courses, quizzes, progress, simulated badge payments/awards and database-backed Course Studio. Android/iOS/web source exists; physical-device acceptance remains unverified. |
| Next public release | Real SMS verification/recovery, discovery/profile/contact and existing learning/module journeys, BDT 200 manual bKash invoices with admin-controlled badges, and signed Android/iOS apps on Google Play and the Apple App Store after controlled testing. Incomplete. |
| Backend and supporting resources | Owner's Ubuntu VPS with a public HTTPS API, media, native map assets and privacy/support/deletion resources. A public-IP TLS setup is recorded, but the .NET API is not deployed. No public Expo web-app release. |
| Later payment workstream | Automated bKash gateway integration and reconciliation under the approved distribution/payment arrangements. Manual invoices/admin activation and the live learning/badge journey are now first-release requirements, not deferred. |

The local demo has SMS sending disabled by default. Live signup requires a one-time code. Existing providers can verify their registered number and recover their password using that number after verification. The owner reported one separate VPS-to-handset SMS test. Integrated handset delivery remains a release check.

The local manual-payment journey includes a provider invoice and PDF, admin invoice review, and per-badge enable/disable controls. The app reads payment mode from its API. Manual mode uses a separate audited entitlement for profile and discovery. See the [manual bKash requirements](manual-bkash-requirements.md).

## 4. Core functional requirements

These requirements describe the intended core release. Current implementation status is tracked separately in the checklist.

| ID | Requirement | Observable acceptance |
| --- | --- | --- |
| FR-01 | Guest discovery | A customer can choose any of the four services, select a location, view results and use Call without creating an account. |
| FR-02 | Customer location selection | Support GPS, an adjustable map pin and explicitly submitted place search. Denied GPS permission leaves manual selection available. Typing alone sends no place-search request. The selected category appears in the bottom search action. |
| FR-03 | Geographic search | Query saved provider locations through PostGIS within exactly 500 metres. Filter by service and the applicable verification state; never expand the radius automatically or require provider online presence. Paginate results. |
| FR-04 | Ranking and badge provenance | Retain enabled live badge count descending, then distance ascending and a stable tie-break. Demonstration awards must not give live ranking benefits. Admin disable removes a badge's display/ranking benefit; re-enable restores it. |
| FR-05 | Public result cards and contact | Show name, service, phone, photo or fallback, approximate area and the release-appropriate badge presentation. Call targets the selected provider's number. Do not expose exact coordinates or private account fields. A Call tap does not prove a connected call or completed repair. |
| FR-06 | Provider registration | Five screens collect credentials, private details, service, confirmed location/resolved approximate area, and an optional photo. SMS mode verifies the code at the final step. Back retains the in-memory draft. After a lost registration response, the technician can sign in to check whether the account was created and resume photo upload or Skip. |
| FR-07 | Real phone verification | Use sms.bd Basic non-masking and server-only credentials. Codes are six digits, expire after five minutes, allow five wrong attempts and have a 60-second per-phone resend cooldown. In every rolling 30 minutes, allow at most five sends per phone and five across the entire app. Initial sends and resends across signup, existing-account verification and password recovery share both limits. Persist reservations before dispatch and count uncertain sends. Only real phone verification qualifies a provider for live discovery. |
| FR-08 | Sign-in and recovery | Offer “Forgot password?” in Bengali and English. Recovery requires a single-use SMS code sent to the provider’s verified, registered number. That number is permanent. Losing access to it also means losing password recovery. Apply FR-07 to every recovery send and resend. A successful reset revokes all provider sessions and requires sign-in with the new password. |
| FR-09 | Profile management | Keep separate Overview, Full Profile and Edit Profile screens. Permit name, approximate area, private details, photo and saved-location changes; service stays read-only. Photo selection previews until Save. Cancel discards unsaved edits. Disclose partial save/photo failures and retain retry input. |
| FR-10 | Returning-provider navigation | Restore the session before choosing guest/provider content. Signed-in providers skip Work introductions and go to Profile. Back navigation must not bounce through guest onboarding. |
| FR-11 | Language and interaction | Preserve Bengali-first/English controls, translated validation/status messages, localized category names and existing typography/styling. Verify critical journeys in both languages on target devices. Preserve canonical API/category/route keys when display wording changes. |
| FR-12 | Manual invoice and payment instructions | After module completion, Pay creates a persistent BDT 200 invoice with a unique reference for the provider/badge. Show personal bKash Send Money recipient 01671048227 and require the invoice number in the transfer reference. Explain that activation follows manual review and may take some time. Invoices never expire. Show 01671048227 as the support contact for incorrect or duplicate transfers on the invoice and its downloadable PDF in the provider’s selected language. Qualification survives a course update, including when Pay is first pressed after republication. Invoice creation does not charge or unlock. See the [detailed requirement](manual-bkash-requirements.md). |
| FR-13 | Admin user/invoice list | Extend the separate admin dashboard to list providers, including users without invoices, and show phone, latest invoice reference/associated badge, module completion and badge state. Search by reference or provider phone; keep different badges/modules distinguishable. |
| FR-14 | Manual badge activation | Admins can enable/disable the selected user's specific badge after checking the payment/module context. Persist and reflect the change in profile, public display and ranking; preserve module progress and invoice history. Provider sessions cannot use admin controls. |

### Provider information boundary

| Data | Visibility and rule |
| --- | --- |
| Name, service, phone, photo, approximate area | Public provider information. |
| Badges | Public in the local demo; first release shows enabled live/manual badges according to FR-04 and FR-12–FR-14. Demo provenance must remain separate. |
| Present/permanent/workshop addresses, gender, date of birth | Owner-only private profile information; excluded from discovery responses. Current implementation requires present/permanent address, gender and DOB, with workshop optional. Final required-data/retention review remains open. |
| Exact saved coordinates | Used for provider location management/search; excluded from public result projections. No continuous location tracking. |
| Passwords, session tokens, SMS credentials and future OTPs | Never public profile data. Preserve password/session hashing, protected transport/storage and server-only gateway configuration; future OTPs must not appear in logs or API responses. |

## 5. Retained learning and administration requirements

The local provider and admin journeys support manual badge activation and PDF invoices. The expanded quiz banks contain 280 bilingual questions across the existing 17 groups. Signed-device acceptance and release operations remain open.

| ID | Requirement |
| --- | --- |
| LR-01 | Retain Common Safety and Electrician, Refrigerator, AC and TV fundamentals: 5 bilingual courses, 22 lessons, 17 quiz groups, 140 original questions plus 140 bilingual variants and 21 source diagrams. Preserve provenance and editorial safety corrections. |
| LR-02 | Require ordered lesson review and at least 80% per quiz group. A failed group resets only its required review; earlier passes remain saved. Score on the server and exclude answer keys from learner responses. |
| LR-03 | Persist revision-scoped progress and display lesson/quiz checklists, completion percentage and the next required step. Only the final qualifying attempt after all groups pass can enter the badge invoice flow in manual mode. |
| LR-04 | The existing BDT 200 bKash step is explicitly simulated locally and makes no real charge. The owner separately approved BDT 200 per badge for the new live manual flow on 2026-11-23. Replace live auto-award simulation with invoices/manual administration; retain owned, transactional and unique live entitlements with separate demo provenance. |
| LR-05 | Course Studio uses separate admin accounts/sessions, mandatory initial password change, paired Bengali/English editing, images/rich blocks, preview, private drafts, version-conflict handling and validated publication. Providers cannot administer content. |
| LR-06 | Store editable courses and immutable publications in PostgreSQL. Preserve existing revision keys through the one-time archive import; changed publications receive separate learner progress without deleting existing awards or eligible pending attempts. |

See [course sources](course-sources.md), [course authoring](course-content.md) and [Course Studio operations](admin-dashboard.md).

### Temporary manual payment requirement

The [manual bKash requirements](manual-bkash-requirements.md) define the accepted first-release invoice/Send Money/admin flow, exact bilingual instructions, proposed implementation touchpoints, open operational details and acceptance checklist. Automated gateway checkout is not part of this temporary implementation. Price and first-release timing are settled; refund/review policies and permitted native purchase arrangements remain open.

### Randomized quizzes

For the initial expansion, author one additional bilingual question per existing question using the same lesson material and learning objectives. Keep each variant meaningfully distinct and retain the reviewed safety guidance. Across the 17 groups this expands the banks from 140 to 280 questions.

Course Studio admins set how many questions each learner sees per attempt for each quiz group. The setting accepts any whole number from one through the number of questions in that group's bank. Changing the setting preserves the authored questions. For example, an admin can publish a bank of 30 with five questions per attempt. The server selects five distinct questions at random from all 30 and presents them in random order.

An attempt retains its selection and order across language changes, reloads and submission retries. The server scores the questions shown and requires at least 80% correct. Providers who already qualified keep their eligibility after a change to the bank or the number drawn.

## 6. Technical and operational requirements

- Preserve Expo 58, React Native, TypeScript, Expo Router, shared twrnc UI and the existing feature modules. Keep .NET 10 and PostgreSQL/PostGIS; no rewrite or new service is selected by this document.
- Keep saved server state in account-isolated, in-memory React Query caches and unsaved forms in workflow drafts. Offline persistence and automatic write replay are outside the current scope.
- Use OpenStreetMap/Leaflet, the Nominatim provider-location integration and the separate Photon customer-search integration. Preserve attribution, explicit submission, caching and configurable hosts; choose suitable production service arrangements before rollout. No Google Maps.
- Preserve API validation, ownership checks, private/public projections, hashed opaque sessions and transaction/idempotency protection. Complete real identity, proxy/abuse controls and release-specific isolation before enabling production flows.
- Deploy the API, database access and persistent media safely on the owner's VPS; preserve the client-owned website/domain. Public-IP HTTPS setup is recorded, but current certificate validity, unattended renewal and native-client connectivity need fresh evidence.
- Demonstrate restart/rollback, off-host backup restoration, useful monitoring/alerts and owner support procedures. Complete privacy/retention, account-deletion and reporting/suspension arrangements described in the launch roadmap.
- Prepare stable Android package/iOS bundle identifiers, suitable icon assets, signing/build arrangements, store records, supporting URLs and reviewer access. Signed physical-device checks and confirmed public store availability are separate from JavaScript exports or submission.
- Start with a single-instance baseline. Approximately 500 first-month technician registrations is a planning assumption, not concurrent capacity. The owner accepts occasional traffic-related degradation and defers scaling; no numeric latency, concurrency or uptime target is agreed. Shared limits/media/jobs must be addressed before later scale-out.

Operational hardening details in the [roadmap](pilot-roadmap.md) remain implementation proposals where the owner has not selected a policy or tool. This PRD does not make Redis, Kubernetes, a specific build service, new paid monitoring or admin MFA an accepted dependency.

## 7. First-release acceptance

The core release is complete only when all applicable launch items in the [checklist](implementation-checklist.md#remaining-before-the-first-public-release) have evidence:

1. Real verification/recovery works with agreed abuse/spending limits; demo-only accounts and awards do not acquire live privileges.
2. Guest search, fixed-radius results, profile management and phone contact work on signed Android/iOS builds in Bengali and English, including permission-denied and network-failure states.
3. Eligible providers can reopen and download their non-expiring BDT 200 invoice with its reference, recipient and transfer-support contact after a course revision. Admins can search users and references, see module completion and enable or disable the correct badge. Invoice creation and demo endpoints cannot bypass review. Badge changes update public display and ranking.
4. The actual HTTPS backend/media/map resources, backup restore, rollback, monitoring, privacy/deletion and owner support arrangements are demonstrated.
5. Controlled testing findings are resolved, required store assets/account/review steps are complete, and approved Google Play/App Store listings are publicly installable.
6. All 17 groups have reviewed bilingual question banks covering the corresponding lessons. An admin can publish a group with 30 questions and set it to draw five, then change the draw count while keeping all 30. Fresh attempts use the published count and a randomized selection and order. Retries of the same submission yield a consistent score, and publication preserves existing qualifications.

The temporary manual payment/admin flow is now a first-launch requirement; automated gateway integration remains deferred. Confirm the permitted distribution/payment arrangements for that manual experience and agree its review/refund policies before live enablement. A local build, Expo Go session, signed test build or store submission alone is not a public release.

## 8. Success measures

Proposed measures to agree before rollout: registration-to-verification completion, OTP arrival/retry/spend, discovery no-results/errors, Call taps, module completion, invoice/review turnaround, profile/photo failures, crashes and support response. Avoid raw phone numbers, exact locations and private fields in analytics. Targets, measurement tools, cohort size and launch date remain open. No adoption or performance result is claimed by this PRD.

## 9. Open decisions and dependencies

| Topic | What remains open |
| --- | --- |
| SMS | The per-phone and app-wide send limits are confirmed. Separate financial budgets, account-specific template and billing terms, and broader operator delivery remain open. |
| Identity acceptance | Confirm the signup, verification and password recovery journeys on signed Android and iOS builds using real handset delivery. |
| Manual payment operations | Refund outcomes, review turnaround, exceptional reference replacement and admin overrides. Incorrect or duplicate transfers go to invoice support at 01671048227. Invoices never expire. First-release manual invoices, BDT 200 price, recipient and admin controls are confirmed. |
| Personal data | Final required fields, consent, retention/deletion/export arrangements and reporting/suspension policy. Preserve current private/public boundaries meanwhile. |
| Hosting | Finish remaining account/workload/access-recovery and service supervision/deployment choices; revalidate the prepared IP HTTPS endpoint. Client-domain reuse is not authorized. |
| Distribution | Developer-account readiness, signing custody/build route, devices/testers, store review access and release date. Android/iOS-only public release is already selected. |
| Operations | Public support contact, coverage/absence procedures, backup/alert arrangements and total cost ceilings. The project owner is already the sole operator/support owner. |
| Live badges and future gateway | Complete content/safety review and the badge/refund/revocation policy for live manual activation; confirm permitted native purchase arrangements before enabling this release experience. Automated gateway/merchant integration and automated reconciliation remain later work. |

## 10. Exclusions and document maintenance

No first-release booking, chat, job payments, ratings, completed-job counts, provider service changing, live tracking, email/social login, additional services, public Expo web deployment or offline learning downloads. Future candidates in the roadmap require separate product decisions.

Maintain accepted decisions in [product.md](product.md), requirement summaries here, implementation status/evidence in [implementation-checklist.md](implementation-checklist.md), and dated execution/test history in [current-plan.md](current-plan.md). Record architecture changes in [architecture.md](architecture.md). A proposal becomes a requirement only when accepted; a checked implementation item does not substitute for release verification.
