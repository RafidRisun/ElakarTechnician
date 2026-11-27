# Elakar Technician: SMS-first live/store launch roadmap

## Current delivery order — updated 2026-11-23

The first release includes [temporary manual bKash invoices and admin badge controls](manual-bkash-requirements.md) at **BDT 200 per badge**, with personal Send Money recipient **01671048227**. The local app supports invoice PDFs and audited badge activation. Signed-device testing and distribution approval remain open. Automated bKash gateway integration remains later work. The [PRD](prd.md) and [implementation checklist](implementation-checklist.md) track the current scope and launch gates.

1. Complete real SMS verification/recovery, durable abuse/spend controls and demo-account migration; preserve mobile-only/Bengali-first scope.
2. Retain the course/module journey and implement provider-owned invoices, reference-entry instructions, admin user/latest-reference search/completion visibility and protected per-badge enable/disable. Preserve progress/history and separate real/manual badges from demo awards.
3. Finish the existing VPS/security/backup/support/privacy work, manual payment review/refund and native purchase-arrangement decisions, signed builds, bilingual/device acceptance and controlled testing. Test invoice/admin state and live badge ranking in addition to core discovery/accounts.
4. Release approved Android/iOS apps and their HTTPS backend/supporting resources; no public Expo web app. Monitor both core journeys and manual invoice/review operations.
5. Add automated gateway confirmation/reconciliation later through a migration that preserves manual records and activation history. BDT 200 is now the approved temporary price, not an open demo-price question.

## Historical roadmap baseline — before the manual-payment decision

The remaining sections preserve the earlier assessment, workstreams and evidence. Their blanket first-release "Coming soon", disabled learning/badges/payments, open badge price and post-launch-only badge/payment statements are superseded by the 2026-11-23 scope above. Other undecided technical recommendations remain proposals; old test/audit results are not fresh verification. Use the current linked checklist for active release requirements.

Historical summary (prepared 2026-10-29; revised through 2026-10-31): prioritize real SMS verification, show badges as "Coming soon", release Android/iOS on Google Play/App Store, and do badge functionality with bKash payments at the end after launch. Public web-app deployment was excluded; the VPS still hosts the public HTTPS API/media/native map assets and required store URL resources. This superseded the earlier web-release and wait-for-payments requirements. This historical roadmap did not itself deploy, buy services, charge users or implement optional later features.

## Owner decisions and boundaries

- **Confirmed:** Controlled testing, then Android/iOS release on Google Play and the Apple App Store. No public web-app deployment, per the owner on 2026-10-31.
- **Confirmed:** Do not add email. Use SMS for phone verification and account recovery; retain phone/password sign-in unless the owner later changes it.
- **Confirmed:** Hosting will be on the owner's Ubuntu 24.04 Linux VPS: 2 vCPU cores, 4 GB RAM and 300 GB storage, supplied 2026-10-29. Existing services, available resources, CPU architecture, domain and operational access remain open; no server inspection or capacity test has been performed.
- **Confirmed:** Prepare signed Android/iOS for testing and store release. Existing web source may support development checks, without public deployment. Signing-account readiness and account-specific test/submission steps remain open.
- **Confirmed 2026-10-31:** No Elakar-specific domain is owned yet. Select a public HTTPS backend address; an Elakar-owned domain versus HTTPS on the public IP remains undecided. The client domain is not selected or authorized for reuse. Preserve the client-owned website and collect remaining inventory answers one at a time.
- **Confirmed 2026-10-30:** SMS verification is the first application priority. Badges show "Coming soon"; functional badges and bKash payments are deferred together to the final post-launch workstream. Merchant approval, payment implementation, badge price/refunds and native purchase classification no longer block first launch. No free badges/payment waiver or launch date is implied.
- **Retained:** Expo 58, Android/iOS/web, Bengali-first with English, .NET 10, PostgreSQL/PostGIS, guest customers, direct phone contact, four service categories and exactly 500 m. Keep the existing badge-count/nearest rule, but do not give demonstration awards live entitlement or ranking value. With no live badges available, initial results sort by nearest distance and the stable tie-break. Test invitations do not impose a geographic search restriction.
- **Retained:** Private addresses, gender and birthdate are not public discovery fields. Service changing, ratings, completed-job counts, booking and live tracking are not silently added to scope.
- **Open for launch:** SMS gateway/budget, developer-account/signing readiness, VPS/domain inventory, testing size/date, support owner and retention/recovery policy.
- **Confirmed 2026-10-31:** Plan for roughly 500 technician registrations in the first month. Peak concurrent use is unknown; the owner accepts occasional traffic-related lag/failure and defers scaling. No latency, concurrent-user or uptime guarantee is selected. Basic resource/busy-handling checks, security, data integrity, backups and SMS abuse/spend controls remain in scope.
- **Deferred until final badge/payment workstream:** Merchant eligibility, badge policy, real price/refunds, native purchase classification and real payment operations.

The existing demo remains implemented; the revised launch behavior is planned, not already built. Real SMS is missing. Disabling `Demo:Enabled` alone neither supplies SMS nor removes existing badge/learning/payment entry points, pending attempts or historical demo awards. Add explicit production release isolation, retain the course/source/admin work for later, and keep the core account/discovery/contact journey complete.

## Assessment: what exists and what remains

This is a source/configuration review, not a penetration test, production capacity certification or VPS inspection. Earlier passing app tests are historical evidence, not rerun results for this planning task.

| Area | Observed implementation | Remaining work / priority |
| --- | --- | --- |
| Identity | Real phone/password registration and login, server validation, Identity password hashes, dummy-hash verification for unknown accounts | Real SMS verification, recovery, provider password/phone changes, session management. **Before pilot** |
| Verification | `/me/verify-demo` writes `demo_verified`; discovery filters this flag | Separate real verification timestamps/state and safe migration of demo accounts. **Before pilot** |
| Email | No email field or email workflows | **Excluded by owner**; do not add an email service |
| Sessions | Hashed opaque tokens in PostgreSQL; 30-day provider sessions, 12-hour admin sessions; HttpOnly web cookies and native SecureStore | Reset revocation, logout-all, sensitive-action reauthentication, admin MFA and recovery. **Before pilot** |
| Abuse controls | Per-process/IP fixed-window named policies: auth 30/minute, general API 180/minute; 429 handling in frontend | OTP/account/device/cost limits, trusted proxy configuration, Retry-After, endpoint-specific budgets and shared limits before multiple instances. **Before pilot / before scale-out** |
| Badges/payments | Working local course/quiz flow, simulated BDT 200 payment, transactional unique badge award and pending-payment entry points | First release: informative "Coming soon", no usable unlock/learning/payment flow and no demo-award advantage. Real badge/payment release is the **final post-launch workstream**. |
| Admin | Separate Course Studio accounts, password rotation, draft/publication version checks and private answer keys | Operational moderation, support/payment visibility, audit history and least-privilege roles. **Before pilot** |
| Discovery | Parameterized PostGIS queries, GiST location index, fixed radius and deterministic rank; public projection excludes exact coordinates/private fields | Suspended/hidden-provider filters, scraping controls, dense-area performance tests and real-user availability feedback. **Before pilot / tune from measurements** |
| Maps | Backend Nominatim/Photon proxies, 24-hour memory caches, per-process request coordination, configurable tiles and attribution | Provider usage review, bounded queues/cache, outage handling and application-wide coordination. **Before pilot** |
| Uploads | Profile JPEG/PNG signatures and size checks; server-generated filenames; course PNG validation | Full profile-image decoding, dimension limits, metadata stripping, safe re-encoding, cleanup, durable storage and moderation. **Before pilot** |
| Deployment | Local Windows launcher, PostgreSQL-only Docker alternative, static web output | Repeatable VPS deployment, TLS/domain, staging, restart/rollback, secrets and private database network. **Before pilot** |
| Operations | Request IDs, sanitized application error logs and database/catalog health endpoint | Metrics, crash reports, alerts, separate liveness/readiness, tested backups/restoration and incident runbooks. **Before pilot** |
| Scale | One modular API, pooled DB connections, process-local external-service state, local uploaded files | Load baseline first; shared media/limits/jobs and proxy-safe routing before adding API nodes. **Prepare now, expand when justified** |
| Quality | Strict TypeScript, ESLint boundaries, C# nullable/warnings-as-errors, extensive custom unit/browser/PostGIS tests | CI gates, conventional fast backend tests, API contract checks, security/load/device suites and documentation cleanup. **Before pilot, then continuous** |
| Privacy/support | Private/public field separation exists | Consent, minimum-data review, deletion/export, retention, reporting, suspension and a support channel. **Before pilot** |
| Native release | JavaScript/Hermes exports and browser checks exist; app IDs/build profile and suitable square icon remain missing | Signed builds, store records/privacy/deletion/metadata/reviewer access, physical-device tests and Google Play/App Store review. **Before public store launch** |

### Evidence map

- Startup, HTTP limits and middleware: [Program.cs](../backend/ElakarTechnician.Api/Program.cs), [ApiServices.cs](../backend/ElakarTechnician.Api/Infrastructure/ApiServices.cs), [SessionMiddleware.cs](../backend/ElakarTechnician.Api/Infrastructure/Http/SessionMiddleware.cs).
- Accounts and sessions: [AuthWorkflows.cs](../backend/ElakarTechnician.Api/Features/Auth/AuthWorkflows.cs), [SessionService.cs](../backend/ElakarTechnician.Api/Features/Auth/SessionService.cs), [AdminSessionService.cs](../backend/ElakarTechnician.Api/Features/CourseAdmin/AdminSessionService.cs), [provider-session.tsx](../src/features/auth/provider-session.tsx).
- Discovery and verification: [ProviderQueries.cs](../backend/ElakarTechnician.Api/Features/Providers/ProviderQueries.cs), [ProviderWorkflows.cs](../backend/ElakarTechnician.Api/Features/Providers/ProviderWorkflows.cs).
- Awards/payment: [LearningEndpoints.cs](../backend/ElakarTechnician.Api/Features/Learning/LearningEndpoints.cs), [LearningWorkflows.cs](../backend/ElakarTechnician.Api/Features/Learning/LearningWorkflows.cs).
- Files/maps: [ProfilePhotoStorage.cs](../backend/ElakarTechnician.Api/Infrastructure/Files/ProfilePhotoStorage.cs), [CourseImageStorage.cs](../backend/ElakarTechnician.Api/Infrastructure/Files/CourseImageStorage.cs), [Geocoder.cs](../backend/ElakarTechnician.Api/Infrastructure/Maps/Geocoder.cs), [PlaceSuggestions.cs](../backend/ElakarTechnician.Api/Infrastructure/Maps/PlaceSuggestions.cs).
- Persistence/configuration: [SQL migrations](../backend/ElakarTechnician.Api/Sql), [app.json](../app.json), [compose.yaml](../compose.yaml), [package scripts](../package.json), [TypeScript](../tsconfig.json), [ESLint](../eslint.config.js).
- Tests/current evidence: [test-unit.cjs](../scripts/test-unit.cjs), [README commands](../README.md#commands), [current-plan.md](current-plan.md).

No repository CI workflows, production application container/deployment manifests or `eas.json` were found during this review. Their absence is a delivery gap, not evidence that the app must adopt a particular cloud or container platform.

## Recommended architecture and alternatives

**Recommended for the pilot:** retain the feature-based .NET API and PostgreSQL/PostGIS. Put a TLS reverse proxy in front of `/api`, `/map.html`, `/map.js` and media paths used by native apps. Do not publish the full Expo web app; keep required store privacy/support/deletion URL resources separate. Run the API and durable work under supervision. Use PostgreSQL for sessions/verification/outbox state, with payment state deferred. Choose system services versus containers after the remaining inventory.

For the supplied Ubuntu VPS, the proposed starting stack is Nginx, one .NET 10 API process supervised by systemd, and private PostgreSQL 18/PostGIS 3.6. Docker Compose is a viable alternative if it fits the existing server operations better; neither option is selected or installed. Microsoft documents [.NET 10 on Ubuntu 24.04](https://learn.microsoft.com/en-us/dotnet/core/install/linux-ubuntu-install#ubuntu-2404) and [Nginx/systemd hosting](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/linux-nginx?view=aspnetcore-10.0). Preserve the repository database major version when selecting packages; Ubuntu's default PostgreSQL package need not match it, and the [PostgreSQL Apt repository](https://www.postgresql.org/download/linux/ubuntu/) supplies supported versions.

The 2 vCPU/4 GB specification is a plausible starting point for a small controlled pilot, subject to existing workload and measured load; it does not establish a concurrent-user limit or high availability. Build/test releases on the development machine or CI, and keep full staging/load environments away from the running pilot's limited resources. Use suitable external map services rather than adding a map-service stack to this host. Storage capacity does not replace backups or retention limits. Keep the database private and use a dedicated least-privilege application role, a separate migration role, protected secrets, persistent media and encrypted backups outside the VPS. Separate staging and pilot data, cookies, credentials, media and payment/SMS configuration. Avoid keeping staging at the expense of production memory on this server.

**Alternative: distributed components immediately.** Multiple API nodes, Redis, object storage and managed queues can support higher availability, but increase setup, cost and failure modes before we know traffic. Shared object storage can be adopted early if operating local media safely would cost more effort. Redis is an option for a demonstrated shared-limit/cache need, not an accepted dependency.

**Alternative: microservices/Kubernetes.** Defer. The inspected feature modules and database transactions already provide a workable boundary. Revisit extraction only for an independently measured deployment, ownership or capacity constraint.

Two API processes on one VPS can support rolling releases, but **do not provide host-level high availability**. Real host failover requires another failure domain and an explicit database/storage recovery design.

## Delivery order and workstreams

The owner-selected order is SMS first, unavailable badges, production/store readiness, live launch/stabilization, then badges and bKash last. **Before pilot/launch** below applies to enabled core capabilities; payment/badge-specific requirements apply only to their later release. Security, quality and device checks run throughout. Store approval/timing remains external; passing local checks or signing a build does not establish public availability.

### Phase 0 — SMS and store-launch prerequisites

**Started and rescoped 2026-10-30:** the [launch brief](pilot-brief.md) and [prerequisite worksheet](pilot-prerequisites.md) now cover SMS, VPS/domain, signing/stores and core-launch policies. Merchant onboarding and badge terms are deferred. Phase 0 remains in progress pending owner answers and external evidence. The owner reports an existing HTML website on VPSBangladesh.com at BDT 1,650/month; its address, actual account package/region and remaining inventory are still being collected.

- [x] Record owner-supplied VPS OS/resources: Ubuntu 24.04 Linux, 2 vCPU cores, 4 GB RAM, 300 GB storage. These are specifications, not inspected available capacity.
- [ ] Inventory other applications, CPU architecture, available memory/disk, domain/TLS ownership and operational access; agree expected users/concurrency, SMS budget and operator/support responsibilities. No VPS changes are authorized by this roadmap.
- [x] Choose first-release platforms: signed Android/iOS only; the 2026-10-31 instruction supersedes the earlier web-release choice. No Elakar-specific domain is owned; HTTPS API address remains open.
- [ ] Confirm Google Play/Apple developer accounts, signing/build ownership, physical testers/devices and the actual accounts' test/submission requirements. Controlled builds precede public store submission.
- [ ] Obtain the SMS quote, sender/template requirements, approved capped trial and operator delivery evidence; name the SMS account owner.
- [x] Record revised first-release policy: badges "Coming soon", no payments; merchant/payment/badge decisions are deferred until the final post-launch phase. The earlier wait-for-payments gate is superseded.
- [ ] Agree core launch load assumptions, SMS/operations cost ceilings, support/incident owner, required-data/retention and recovery policies. Do not hold this phase for merchant approval or badge commercial decisions.

**Deliverable:** the short launch brief with SMS choice/evidence, owners, cost ceilings, VPS/domain inventory, store-account readiness, data/recovery policy and core launch gates. Tester count/date remain open until agreed.

### Phase 1 — identity, SMS and recovery

**A. SMS gateway and verification**

- [ ] Validate the owner's selected sms.bd Basic non-masking OTP service (confirmed 2026-10-31) across Grameenphone, Robi/Airtel, Banglalink and Teletalk, including ported numbers, numeric sender/template requirements, delivery receipts, support, latency and delivered-OTP cost. Confirm existing account/balance status, API/activation/billing terms and spend caps. Other gateways are fallback options if this service fails requirements; no multi-provider onboarding is required.
- [ ] Add a server-only SMS adapter; credentials never enter Expo public variables. Use fake delivery only in isolated development/test environments. Keep the current password/session architecture; using an SMS gateway does not require replacing it with Firebase authentication.
- [ ] Add purpose-bound verification challenges, expiry, attempt counters, resend cooldowns and atomic single use. Use a keyed digest for locally managed short codes, or the gateway's verified challenge service; never log OTPs or expose them in API responses.
- [ ] Proposed starting values: 6-digit codes, 5-minute expiry, at most 5 wrong submissions and a 60-second resend cooldown, with per-phone/hour and per-IP/global cost caps. Tune from pilot data; do not let resend reset the guessing budget or allow one challenge to verify another phone/purpose.
- [ ] Record real `phone_verified_at` separately from `demo_verified`. Reverify existing demo providers before pilot discovery; do not silently grant real verification or carry demonstration badge awards into paid entitlements.
- [ ] Define incomplete signup handling and recovery from a lost registration response. Unverified accounts must not become public listings. Badge orders are unavailable for everyone in the first release. Migrate the discovery query and its verification-dependent index consistently.

**B. Forgot/change password and account recovery**

- [x] Offer Bengali and English password recovery on the permanent, previously verified number. Return a generic request response. With the SMS code and new password, complete the reset and return to sign-in.
- [x] Bind the single-use code to the provider and reset purpose, share the verification send caps, and revoke every provider session when the password changes through recovery.
- [x] Record the owner's permanent-number policy. Receiving SMS on the registered number is the only recovery route. A provider who loses access to it cannot reset their password.
- [ ] Review separate signed-in password-change and session-management controls.
- [ ] Add admin MFA, protected recovery and session revocation before real-user operations; prefer an authenticator/passkey over SMS alone for privileged administration.

**Touchpoints:** `src/features/auth`, `src/features/profile`, translations; backend `Features/Auth`, `Features/Providers`, `Features/CourseAdmin`, middleware and new additive SQL migrations. Proposed new verification/notification services should remain feature-owned and testable with fake gateways.

**Acceptance:** wrong/expired/replayed/cross-purpose OTPs fail; concurrent verification/reset succeeds once; resend/spend caps work under restart; reset invalidates old native/web sessions; unverified/demo-only accounts remain undiscoverable; delivery and recovery pass on real phones in both languages. Threat-model credential stuffing, SMS pumping and takeover of pending accounts.

**SMS trials:** limited trials exist, not a dependable zero-cost pilot budget. Twilio currently advertises 100 SMS over 30 days with up to five verified recipients and country restrictions; Bangladesh eligibility must be checked. Firebase's real verification SMS requires Blaze billing. Evaluate an actual provider quote and network test before selection. [Twilio trial](https://www.twilio.com/docs/usage/trials), [Firebase limits](https://firebase.google.com/docs/auth/limits), [Bangladesh sender guidance](https://www.twilio.com/en-us/guidelines/bd/sms), [SSL Wireless OTP API candidate](https://ismsplus.sslwireless.com/api-documentation).

Recovery controls should follow the [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). This source informs the controls above; it does not select an email workflow.

### Phase 2 — badges "Coming soon" and release isolation

- [ ] Show a bilingual, small noninteractive badge availability notice: "Coming soon" / "শীঘ্রই আসছে". No Unlock/Pay/Resume controls, prices, earned-badge claims, empty module screens or promised launch date. Keep core profile/service/contact actions usable.
- [ ] Review profile badge cards/summary, discovery cards, Work onboarding, translations, pending-payment recovery and store screenshots/descriptions. Do not claim that earning/paying for badges is currently available or necessary for listing.
- [ ] Remove the unfinished badge/learning/quiz/payment journey from first-release navigation and production route registration/build entry points as appropriate, including `/badge-intro`, `/lessons`, `/quiz` and `/badge-complete`. Stale links and direct URLs return an intentional unavailable state or safe core destination; never leave an exposed hidden checkout. Keep feature source, five courses, Course Studio and local history intact for later.
- [ ] Enforce availability on the backend too: production direct learning/quiz/award/payment requests and stale clients cannot bypass the boundary. Use explicit server-owned capability configuration rather than relying on UI labels or one demo flag. SMS is required for enabled verification; disabled payment capability must not require payment secrets or merchant approval to start.
- [ ] Isolate development/demo accounts, attempts and awards from the live dataset, or migrate them explicitly with provenance and re-verification. No automatic destructive reset and no demonstration badge entitlement/ranking advantage. With no live awards, preserve the existing badge-count/nearest ordering and its stable tie-break.
- [ ] Describe only the complete core product in store metadata/review notes. Apple requires [complete functionality and accurate metadata](https://developer.apple.com/app-store/review/guidelines/#app-completeness); the requested "Coming soon" presentation is not a guarantee of approval. Address review findings without secretly activating the deferred feature; its later release goes through the appropriate update/review process.

**Touchpoints:** `src/features/profile/screens/index.tsx`, `profile-overview.tsx`, `src/features/discovery/provider-card.tsx`, `src/features/auth/work-onboarding.tsx`, `src/features/learning`, Expo route adapters, translations; backend startup/config, learning endpoints, provider projections/queries and additive provenance migrations if required.

**Acceptance:** in Bengali/English on signed Android/iOS builds, with local browser checks as useful, no badge entry point promises a working feature; direct links, old pending attempts, old clients and API requests cannot award or charge. Demo awards neither appear as live credentials nor influence ranking. SMS/account/profile/location/search/direct calling still work. Existing course/source/admin data is retained.

### Phase 3 — deployable VPS foundation and security baseline

- [ ] Create a reproducible API/native-supporting-assets release with pinned runtimes, health verification, supervision, smoke tests and previous-artifact rollback. No public Expo web deployment; preserve local web/export checks as appropriate.
- [ ] Configure TLS and a strict origin/host policy. Set secure production cookies, HSTS where appropriate and trusted forwarded headers **before** IP rate limiting/session logic. Test the actual proxy topology; never trust arbitrary client `X-Forwarded-For` values. Current cookie security depends on `Request.IsHttps` and rate partitioning depends on `RemoteIpAddress`. [ASP.NET proxy guidance](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer?view=aspnetcore-10.0).
- [ ] Bind API/database ports privately; expose only required web/administration access, use SSH keys and restricted operational accounts, patch the OS/runtime and rotate deployment/service secrets. Preserve unrelated VPS applications.
- [ ] Add production startup checks: real SMS configured for verification, no demo verification/payment, badges/payments unavailable, no localhost/LAN public API configuration and an explicit live/test account policy. Payment credentials are not a startup requirement while payments are disabled.
- [ ] Retain origin/custom-header write protection and account ownership checks; test CSRF, session fixation, cross-account access and provider/admin separation. Treat `X-Elakar-Client` as a transport hint, not proof of authorization.
- [ ] Add route-appropriate security/cache headers. Private profile/admin/recovery responses must not be cached by shared proxies; scope map frame/CSP rules to permit the intended iframe/WebView and tile hosts instead of applying a blanket policy that breaks maps.
- [ ] Harden profile photo processing with a maintained decoder, pixel/dimension limits, metadata removal and safe re-encoding. Add quotas, non-executable media serving, orphan cleanup and backup/restore of both profile and admin course media. Base64-to-multipart migration is optional if memory measurements justify it. [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
- [ ] Require independent security review of identity, authorization, uploads, admin and payments before the corresponding pilot capability opens. Record risk decisions and remediation owners.

**Touchpoints:** backend startup/services/HTTP/files, `app.json`, environment validation, deployment/runbooks and the API/native release pipeline.

**Acceptance:** external HTTPS produces secure cookies and correct client-IP limits; spoofed forwarding headers do not bypass limits; private database/API ports are unreachable externally; app survives an API restart; a failed deployment can return to the prior compatible artifact; malicious/oversized images fail safely.

### Phase 4 — operations, privacy, quality and device readiness

**Reliability and recovery**

- [ ] Split liveness from readiness; readiness checks enabled dependencies with bounded time, while public health responses reveal minimal information. Add metrics for p95/p99 latency, error/429 rates, CPU/memory/disk, DB pool/locks and SMS delivery/spend. Payment metrics join the final workstream. Include client crash reports with PII redaction and alerts routed to the named operator. [ASP.NET metrics](https://learn.microsoft.com/en-us/aspnet/core/metrics/overview?view=aspnetcore-10.0).
- [ ] Back up PostgreSQL and **both** `uploads` and `course-assets`, plus necessary release/config recovery information. Encrypt backups outside the VPS, monitor completion and test restoration into isolation. A snapshot on the same VPS is not the only backup.
- [ ] Proposed recovery targets for agreement: initial core launch RPO 24 hours and RTO 4 hours. Before later real charges, agree a tighter target (proposed at most 15 minutes through tested WAL/PITR or equivalent) and payment-provider reconciliation after recovery. These are proposed objectives, not current capability or promises; tighter payment recovery is not a first-launch dependency.
- [ ] Add retention/cleanup jobs for expired sessions/challenges, old pending signups and unreferenced media. Use durable job claims/leases so retries and future workers do not duplicate SMS, refunds or awards.
- [ ] Write launch runbooks for service failure, SMS outage/cost attack, compromised admin, lost device, database restore, disk exhaustion and deployment rollback. Add uncertain-payment/refund handling with the final payment workstream. Preserve audit evidence; schema changes need expand/contract compatibility or a tested forward recovery.

**Privacy, trust and support**

- [ ] Explain collection/publication in Bengali/English, including public phone exposure and approximate-area/search behavior; record informed provider consent. Revisit whether full addresses, DOB and gender must all be required for the pilot. No requiredness/age-rule change is assumed.
- [ ] Provide a hide/deactivate listing action, verified account deletion/export, retention schedule and removal from discovery. Store launch requires an easy [in-app deletion initiation path for Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion) and [in-app plus web deletion resources for Google Play](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en). Deactivation alone does not replace deletion. Plan backup expiry now and financial retention before payments are later enabled.
- [ ] Add public reporting/contact support and an operator workflow for scams, offensive photos, wrong numbers, duplicate profiles and safety incidents. Suspension must block sessions/paid actions as appropriate and remove discovery eligibility. Course Studio is not yet an operations console.
- [ ] Explain that SMS verifies control of a phone, not professional credentials. No live earned badge/licence claim is made. Course safety/translation review, badge meaning and expiry/revalidation/revocation policy belong to the final badge workstream before public learning/awards resume.
- [ ] Review launch privacy/terms, public-phone/location consent and applicable local obligations with the responsible business adviser. Complete store privacy/data-safety and account-deletion requirements. Badge pricing/refund language is deferred until the final workstream.

**Code quality and delivery**

- [ ] Add CI for `npm ci`, lint, strict typecheck, formatting, frontend unit contracts, backend build, content validation, isolated PostGIS API tests and focused bilingual Playwright journeys. Run web/native exports for release candidates or relevant changes; keep signed-device builds in the release gate.
- [ ] Retain the recent feature/module boundaries. Add focused verification/recovery and disabled-capability tests plus authorization/idempotency contracts; keep database concurrency/integration tests. Payment state-machine tests join the final workstream. Do not replace working test suites merely for framework uniformity.
- [ ] Document the API contract/OpenAPI and check frontend/server schema drift. Add cancellation/deadline propagation where database work currently outlives cancelled requests, bounded pagination/payloads and explicit status/error contracts.
- [ ] Review registration idempotency: account insertion, session creation and response loading currently occur separately, so a lost response can leave an account created but the client unsure. Test recovery without duplicate identities, lost sessions or orphaned files.
- [ ] Establish dependency update/security triage, secret scanning, least-privilege CI credentials, reproducible artifacts and third-party asset/licence provenance. Correct stale documentation/test expectations and give each active roadmap item an owner.
- [ ] Test real Android/iOS signed builds and web in both languages: OTP autofill/paste, password manager/keyboard behavior, DOB, denied GPS, low accuracy, photos, dialer, SecureStore restore/logout, unavailable badge/payment deep links, background/app kill and weak networks. Payment return testing is deferred until payments are enabled. Add screen-reader, text scaling, contrast and focus checks. Expo Go remains a development tool, not the release artifact. [Expo development-build guidance](https://docs.expo.dev/develop/development-builds/introduction/).

**Dependency baseline collected in this review:** `npm audit --json` reports 9 flagged dependency entries (4 high, 5 low), including propagation through Expo tooling; this is not 9 independently confirmed remotely exploitable app defects. The installed paths include Expo's `node-forge@1.4.0`, `zod@3.25.76` and `deepmerge@4.3.1`. Review reachability and compatible remediation against their advisories: [node-forge](https://github.com/advisories/GHSA-86w9-cpqp-85rv), [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), [deepmerge](https://github.com/advisories/GHSA-gcqx-w48m-w2h4). Do not run an automatic forced fix or accept the audit's suggested Expo 51 downgrade. Check NuGet and OS/runtime advisories separately; they were not freshly audited here. Raw npm evidence is ignored at `.local/pilot-npm-audit.json`.

### Phase 5 — capacity, signed builds and public store release

- [ ] Load-test isolated seeded data, including dense 500 m neighborhoods, without sending generated traffic to public geocoding/SMS/payment services. Measure enabled discovery, auth/session, profile and upload behavior. Course/quiz/payment capacity is deferred. Inspect `EXPLAIN (ANALYZE, BUFFERS)` and locks before changing indexes/query shape.
- [ ] For initial release, record basic resource use and bounded busy/retry behavior with capacity unknown. The owner accepts occasional traffic-related degradation and defers scaling/extensive performance tuning. Earlier proposed p95 500 ms reads/1 second writes, under 1% errors, one-hour soak and 2x burst remain future benchmarking suggestions, not agreed launch gates or promises. Registration count is not throughput evidence; keep SMS spend/rate limits enforced regardless of traffic.
- [ ] Bound incoming expensive concurrency and geocoder queue/cache growth. Current Nominatim/Photon serial gates and memory caches coordinate only one process. Protect registration/password verification and media processing from CPU/memory exhaustion.
- [ ] Improve abuse controls per route: login by IP plus normalized account, verification sends/checks by phone/challenge plus global spend, uploads by account/bytes and discovery by abuse-aware request budget. Account-based limits should not create permanent attacker-controlled lockout; account for shared mobile-network NAT. Return consistent 429 codes and Retry-After; frontend countdowns are not enforcement.
- [ ] Before a second API instance, centralize aggregate rate limits at a trusted gateway/shared store; make SMS/payment jobs durable, external-service throttling application-wide and media reachable from every node. PostgreSQL sessions already avoid session affinity, but process-local state and files still prevent treating nodes as interchangeable. [ASP.NET multiple-instance limit behavior](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit?view=aspnetcore-10.0).
- [ ] Choose an OSM-compatible tile/geocoding service suitable for the pilot and growth. The public Nominatim service permits at most 1 request/second across the entire application, requires identification/caching/attribution and forbids autocomplete; adding replicas does not multiply this allowance. Public tiles have no availability guarantee. Preserve manual-pin fallback, attribution and configurable hosts. [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/), [tile policy](https://operations.osmfoundation.org/policies/tiles/).
- [ ] Tune enabled discovery pagination/query/pool behavior only after representative benchmarks. Published-course caching, quiz/payment contention and cross-node publication behavior are deferred with the badge/learning workstream; private profile caches remain account-isolated.
- [ ] Introduce a second API node/load balancer when sustained latency/resource use breaches the agreed budget after query/pool tuning, or uptime requirements demand host failover. Require readiness routing, graceful draining, trusted TLS/IP headers and cross-node tests. Then size aggregate database pools, storage and backup/replication; add read replicas or partitioning only for a measured need.

Multiple API nodes/load balancing are conditional future infrastructure, not required to complete the initial single-instance release. Before scale-out, acceptance includes aggregate limits, shared media, durable single-application of OTP jobs, no session affinity and safe draining; later badge/payment workers and publications add their own cross-node checks. Document the single VPS's host-failure exposure.

**Store delivery checklist**

- [ ] Choose stable Android package/iOS bundle identifiers, validate the app name/version/build numbers, replace the non-square logo usage with appropriate store/icon assets, and configure signed release build profiles. Existing local inspection found no identifiers or `eas.json` and a 1688 x 593 configured icon; verify these before implementation. Build/signing service choice remains open.
- [ ] Prepare Google Play and App Store records, accurate Bengali/English store copy/screenshots, privacy/support/deletion URLs, age/content ratings, permission descriptions and data-safety/privacy declarations for the enabled core app. No badge price, checkout or earned-badge promise appears in the first-release listing.
- [ ] Provide reviewer access to account-based features with the live backend available; use a controlled review account/process and never expose an unauthenticated OTP bypass. Document badge unavailability and avoid dormant/undocumented purchase functionality. Follow [Apple review completeness/metadata guidance](https://developer.apple.com/app-store/review/guidelines/#app-completeness).
- [ ] Run physical-device acceptance and useful local browser checks, basic resource/busy-handling checks, backup restore, rollback and support/alert exercises. Extensive load/soak tuning and scaling are deferred per the owner; do not claim measured peak capacity. Distribute signed builds through applicable test tracks/TestFlight and address findings.
- [ ] Submit the core Android/iOS apps to Google Play/App Store and release the HTTPS API/supporting endpoints when gates pass. No public web-app release. Confirm approved public listings/installability; a test build or submission is not public availability. Do not invent an approval date or require merchant approval.

**Acceptance:** the first-release core journeys and unavailable badges pass on real Android/iOS devices in both languages; backend/recovery/support/privacy/load evidence passes; Google Play/App Store approval and public availability are confirmed.

### Phase 6 — live launch monitoring and stabilization

- [ ] Monitor verification completion, OTP arrival/retries/spend, search latency/no-results, crashes, photo failures, support reports and capacity after controlled invitations/public release. Avoid raw phone/location/private data in analytics.
- [ ] Fix launch issues and review cost/load assumptions before increasing exposure. Add shared infrastructure or host failover only for measured resource/uptime needs; a cluster is not a prerequisite for later badge work.
- [ ] Keep badges "Coming soon" and payment routes unavailable until the final workstream is implemented, tested and released. No date or entitlement is promised by the notice.

### Phase 7 — FINAL post-launch workstream: badges and bKash payments

**Deferred by owner decision 2026-10-30. This is the last planned feature workstream, after the core app is live and stabilized. None of the following is a first-launch requirement.**

- [ ] Resume retained learning/course/badge work: validate content safety/translations, quiz/award policy, demo provenance, badge meaning and any expiry/revocation; confirm price/refunds. Preserve the existing five courses, progress/revisions and Course Studio rather than replacing them.
- [ ] Plan the reviewed badge update across profile/discovery/onboarding and learning routes, using real entitlements with server-enforced eligibility. SMS verification remains distinct from learning/qualification. Only then replace "Coming soon" with functioning entry points.

- [ ] Confirm merchant eligibility, approved bKash product/API version, credentials, callback domains and settlement/refund requirements. Prefer evaluating one-time tokenized checkout without a saved wallet agreement for the initial badge use case. [Current product/onboarding guide](https://developer.bka.sh/docs/product-overview).
- [ ] **Resolve distribution before implementing purchase UI:** a paid badge confers a digital entitlement and ranking benefit, so it may fall under native-store digital purchase rules. This is a project-specific risk inference, not a store classification decision. Review the exact product, Bangladesh storefront and distribution channel; bKash availability on the web does not automatically permit a bKash button in store-distributed apps. [Apple 3.1](https://developer.apple.com/app-store/review/guidelines/#in-app-purchase), [Google Play payments](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en).
- [ ] Introduce payment orders, payment attempts, provider transaction IDs, event history and refunds separately from quiz attempts. Server owns eligibility, amount/currency and price version; bind each order to the authenticated provider, badge and qualifying attempt. Use unique references and idempotency keys.
- [ ] Create checkout on the backend and open the returned bKash URL. Wallet credentials, PIN and payment OTP belong only on bKash's page. A success redirect is not proof of payment: execute/query server-side and reconcile uncertain outcomes before allowing another charge. [Official payment flow](https://developer.bka.sh/docs/tokenized-without-agreement).
- [ ] Support pending/succeeded/failed/cancelled/refund states, app closure, lost connectivity, duplicate/out-of-order notifications, concurrent tabs and process crashes. Never hold a database transaction open while awaiting bKash. Award the badge and record verified payment atomically; delivery can repeat, entitlement creation cannot.
- [ ] Add narrowly scoped callback/IPN routes compatible with existing origin middleware. Validate the actual provider authentication/signature scheme, expected subscription/topic and replay identity; do not weaken browser write protection globally. Notifications need durable deduplication and authoritative transaction matching. [bKash IPN](https://developer.bka.sh/page/instant-payment-notification).
- [ ] Add a durable reconciliation worker with bounded retries, payment kill switch, operator exception list, receipts/history, controlled refund workflow and an audit trail. Decide how a refund changes a badge and ranking before enabling refunds.
- [ ] Keep simulation entirely separate and disabled in the real environment. Explicitly migrate or quarantine old demo awards/payments; retain their provenance.

**Touchpoints:** proposed backend `Features/Payments`, notification/job infrastructure and SQL; existing learning eligibility/award transaction; frontend learning/payment/recovery/profile screens and an operator payment view.

**Acceptance:** forged callbacks, changed amounts, another provider's attempt and replayed events cannot award badges; a successful payment survives app/API failure; duplicate submissions do not produce duplicate charges/awards; pending payments reconcile; failed refunds remain visible; sandbox tests pass before any tightly controlled live verification with merchant-approved procedures.

## Pilot launch gates and expansion

- [ ] Identity/recovery, SMS caps and real verification pass; demo-only providers/awards are excluded or explicitly migrated with provenance.
- [ ] No unresolved critical/high **exploitable** risk in the enabled pilot surface; dependency/tooling exceptions have a written owner and mitigation rather than a blanket clean-audit claim.
- [ ] HTTPS/proxy configuration, private network, secrets, restart and compatible rollback are demonstrated on the actual VPS.
- [ ] An off-host backup is restored successfully; alerts and support/incident ownership are exercised.
- [ ] Privacy/consent, report/suspend/delete flows and bilingual critical UI work. Required-data and recovery policies are agreed.
- [ ] Badges are honestly unavailable in bilingual UI, onboarding, direct routes and APIs; no payment/award/resume action or demo-award ranking advantage exists in production. Retained learning/payment source is not a hidden enabled store feature.
- [ ] Signed Android/iOS builds pass real-device checks; store identifiers/assets, privacy/data-safety/deletion, reviewer access, test requirements and Google Play/App Store approval/public availability are demonstrated.
- [x] Remove the previous merchant/payment launch gate per the owner's 2026-10-30 instruction. Merchant approval, purchase classification, real badge/payment tests and tighter financial recovery apply to Phase 7 only; this checked item records the scope decision, not implementation.
- [ ] Basic resource/busy-handling checks and SMS cost ceilings are demonstrated; unknown peak concurrency and accepted occasional traffic-related lag/failure are recorded. Scaling/extensive capacity tuning are deferred; no latency/uptime guarantee is implied.

Use an agreed test cohort before broad store exposure, monitor the live core app and expand after reviewing failed-search/OTP/recovery/support feedback. Initial measures are verification completion, OTP arrival time/retry cost, search latency/no-results, crashes and support response time. Add course/payment measures with Phase 7. A Call tap measures intent, not a connected call/completed repair. Avoid raw phone numbers, exact coordinates and private fields in analytics.

## Later candidates, requiring product decisions

- Provider availability/temporary pause and periodic confirmation of stale listings; do not add continuous location tracking.
- Favourites, shareable public profiles and optional contact follow-up if pilot feedback supports them.
- Course/badge history, revalidation or verifiable credentials only after a badge policy is agreed.
- More services, reviews, booking, chat and job payments are separate product expansions with moderation/fraud implications. Keep the current guest/direct-call flow simple during the pilot.
- Push notifications, offline course downloads and social login should solve measured problems rather than enter the launch checklist automatically.

## Next concrete work

1. Obtain the SMS quote/capped trial and Bangladesh delivery evidence; finish the core launch brief, recovery/retention policy, support/spend ownership and VPS/domain/store-account inventory. Merchant and badge commercial decisions are deferred.
2. Write the focused SMS verification/recovery design and implementation plan, including additive migration, incomplete signup, real verified-only discovery and abuse tests. Prepare the badge "Coming soon"/release-isolation design, native signing/store prerequisites and CI alongside it.
3. Implement and verify Phases 1–5, launch the complete Android/iOS core product on stores with its HTTPS API and stabilize it in Phase 6. Retain the existing Bengali/English/core architecture; no rewrite is needed.
4. At the very end, implement and release Phase 7: functional badges/learning together with approved real bKash/native purchase routes and payment operations. Do not block the first launch on this work.

## Review verification performed

Read product/current-plan/architecture/README, frontend authentication/profile/HTTP/configuration and representative API authentication/session/provider/learning/admin/files/maps/persistence code; inspected SQL/indexes, package/config/test inventory and deployment-file presence. Retrieved the read-only npm audit and dependency paths, and checked current official Expo, bKash, SMS, OWASP, ASP.NET and app-store documentation. All 94 local link targets checked across the affected documentation exist, and `git diff --check` passes. No application source, dependencies, accounts, database records, running services or VPS configuration changed in this planning task. No application test suite, live SMS, payment, load test or device test was run.

The preceding paragraph records the original 2026-10-29 assessment. The 2026-10-30 scope revision inspected the current documents and affected profile/discovery/onboarding/learning/configuration paths, checked current official Expo SDK 58 and store completeness/deletion guidance, and checked revised launch/deferred-work consistency, local links and the diff. It did not rerun the audit or application tests, send SMS, deploy, sign builds or submit to stores. All new launch behavior remains planned.
