# Elakar Technician: controlled pilot roadmap

Prepared 2026-10-29 from the working repository and current official service documentation. This is a prioritized assessment and delivery roadmap, not authorization to deploy, buy services, charge users, or implement every proposed feature. Detailed implementation plans should be written for one approved workstream at a time.

## Owner decisions and boundaries

- **Confirmed:** Work toward a controlled pilot with real users, rather than only a portfolio demo.
- **Confirmed:** Do not add email. Use SMS for phone verification and account recovery; retain phone/password sign-in unless the owner later changes it.
- **Confirmed:** Hosting will be on the owner's VPS. OS, resources, existing services, domain and operational access will be supplied later; sizing and deployment tooling remain open.
- **Retained:** Expo 58, Android/iOS/web, Bengali-first with English, .NET 10, PostgreSQL/PostGIS, guest customers, direct phone contact, four service categories, exactly 500 m and badge/nearest ranking. Pilot invitations do not impose a new geographic search restriction.
- **Retained:** Private addresses, gender and birthdate are not public discovery fields. Service changing, ratings, completed-job counts, booking and live tracking are not silently added to scope.
- **Open:** SMS gateway/budget, merchant eligibility, real badge price/refund terms, native purchase classification/distribution, pilot size/date, support owner and retention policy.

The existing demo remains implemented. Real SMS and payment integrations are missing; disabling `Demo:Enabled` alone does not provide them. Historical demo boundaries in earlier documents are not the scope of this new milestone.

## Assessment: what exists and what remains

This is a source/configuration review, not a penetration test, production capacity certification or VPS inspection. Earlier passing app tests are historical evidence, not rerun results for this planning task.

| Area | Observed implementation | Remaining work / priority |
| --- | --- | --- |
| Identity | Real phone/password registration and login, server validation, Identity password hashes, dummy-hash verification for unknown accounts | Real SMS verification, recovery, provider password/phone changes, session management. **Before pilot** |
| Verification | `/me/verify-demo` writes `demo_verified`; discovery filters this flag | Separate real verification timestamps/state and safe migration of demo accounts. **Before pilot** |
| Email | No email field or email workflows | **Excluded by owner**; do not add an email service |
| Sessions | Hashed opaque tokens in PostgreSQL; 30-day provider sessions, 12-hour admin sessions; HttpOnly web cookies and native SecureStore | Reset revocation, logout-all, sensitive-action reauthentication, admin MFA and recovery. **Before pilot** |
| Abuse controls | Per-process/IP fixed-window named policies: auth 30/minute, general API 180/minute; 429 handling in frontend | OTP/account/device/cost limits, trusted proxy configuration, Retry-After, endpoint-specific budgets and shared limits before multiple instances. **Before pilot / before scale-out** |
| Payments | Final qualifying quiz attempt, simulated BDT 200 payment, transactional unique badge award | Merchant onboarding, real orders/transactions, authoritative status verification, reconciliation, refunds and receipts. **Before charging** |
| Admin | Separate Course Studio accounts, password rotation, draft/publication version checks and private answer keys | Operational moderation, support/payment visibility, audit history and least-privilege roles. **Before pilot** |
| Discovery | Parameterized PostGIS queries, GiST location index, fixed radius and deterministic rank; public projection excludes exact coordinates/private fields | Suspended/hidden-provider filters, scraping controls, dense-area performance tests and real-user availability feedback. **Before pilot / tune from measurements** |
| Maps | Backend Nominatim/Photon proxies, 24-hour memory caches, per-process request coordination, configurable tiles and attribution | Provider usage review, bounded queues/cache, outage handling and application-wide coordination. **Before pilot** |
| Uploads | Profile JPEG/PNG signatures and size checks; server-generated filenames; course PNG validation | Full profile-image decoding, dimension limits, metadata stripping, safe re-encoding, cleanup, durable storage and moderation. **Before pilot** |
| Deployment | Local Windows launcher, PostgreSQL-only Docker alternative, static web output | Repeatable VPS deployment, TLS/domain, staging, restart/rollback, secrets and private database network. **Before pilot** |
| Operations | Request IDs, sanitized application error logs and database/catalog health endpoint | Metrics, crash reports, alerts, separate liveness/readiness, tested backups/restoration and incident runbooks. **Before pilot** |
| Scale | One modular API, pooled DB connections, process-local external-service state, local uploaded files | Load baseline first; shared media/limits/jobs and proxy-safe routing before adding API nodes. **Prepare now, expand when justified** |
| Quality | Strict TypeScript, ESLint boundaries, C# nullable/warnings-as-errors, extensive custom unit/browser/PostGIS tests | CI gates, conventional fast backend tests, API contract checks, security/load/device suites and documentation cleanup. **Before pilot, then continuous** |
| Privacy/support | Private/public field separation exists | Consent, minimum-data review, deletion/export, retention, reporting, suspension and a support channel. **Before pilot** |
| Native release | JavaScript/Hermes exports and browser checks exist | Signed builds, identifiers/distribution config and real Android/iOS tests. **Before native pilot** |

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

**Recommended for the pilot:** retain the feature-based .NET API and PostgreSQL/PostGIS. Put a TLS reverse proxy in front of static web assets and `/api`, `/map.html`, `/map.js` and media paths. Run the API and durable background work under a supervised runtime. Use PostgreSQL for sessions, payment/verification state and a small durable outbox/job table. Choose system services versus containers after the VPS OS and existing workload are known.

If the VPS is Linux, Nginx or Caddy plus systemd/containers are candidates; Windows would require a different hosting plan. Keep the database private and use a dedicated least-privilege application role, a separate migration role, protected secrets, persistent media and encrypted backups outside the VPS. Separate staging and pilot data, cookies, credentials, media and payment/SMS configuration. Avoid keeping staging at the expense of production memory on a small server.

**Alternative: distributed components immediately.** Multiple API nodes, Redis, object storage and managed queues can support higher availability, but increase setup, cost and failure modes before we know traffic. Shared object storage can be adopted early if operating local media safely would cost more effort. Redis is an option for a demonstrated shared-limit/cache need, not an accepted dependency.

**Alternative: microservices/Kubernetes.** Defer. The inspected feature modules and database transactions already provide a workable boundary. Revisit extraction only for an independently measured deployment, ownership or capacity constraint.

Two API processes on one VPS can support rolling releases, but **do not provide host-level high availability**. Real host failover requires another failure domain and an explicit database/storage recovery design.

## Delivery order and workstreams

The priorities below are recommendations. **Before pilot** means before inviting ordinary real users to that capability; **before charging** is an additional gate for real money. Security, quality and device checks apply throughout, not just at the end.

### Phase 0 — establish pilot scope and external prerequisites

- [ ] Record VPS OS/resources/other applications, domain/TLS ownership, expected users/concurrency, SMS budget and operator/support responsibilities when available. No VPS changes are authorized by this roadmap.
- [ ] Choose pilot distribution: web, signed Android internal release and/or iOS test distribution. Preserve all three target platforms, but sequence invitations around tested builds.
- [ ] Start SMS delivery evaluation and bKash merchant/product approval early; these are external dependencies and should not block unrelated engineering.
- [ ] Confirm real badge fee and refund policy; the demo's BDT 200 is not automatically a production commercial decision.
- [ ] Decide whether the first cohort is non-paying while merchant/store approval is pending. If so, explicitly choose paid-feature unavailability or a recorded pilot waiver; do not relabel simulated payments as real transactions.

**Deliverable:** a short pilot brief with owners, budget caps, distribution, data policy and launch gates. Cohort size/date remain open rather than invented estimates.

### Phase 1 — identity, SMS and recovery

**A. SMS gateway and verification**

- [ ] Compare a Bangladesh transactional gateway with a managed verification provider on actual delivery across Grameenphone, Robi/Airtel, Banglalink and Teletalk, including ported numbers, sender approval, delivery receipts, support, latency and cost per delivered OTP.
- [ ] Add a server-only SMS adapter; credentials never enter Expo public variables. Use fake delivery only in isolated development/test environments. Keep the current password/session architecture; using an SMS gateway does not require replacing it with Firebase authentication.
- [ ] Add purpose-bound verification challenges, expiry, attempt counters, resend cooldowns and atomic single use. Use a keyed digest for locally managed short codes, or the gateway's verified challenge service; never log OTPs or expose them in API responses.
- [ ] Proposed starting values: 6-digit codes, 5-minute expiry, at most 5 wrong submissions and a 60-second resend cooldown, with per-phone/hour and per-IP/global cost caps. Tune from pilot data; do not let resend reset the guessing budget or allow one challenge to verify another phone/purpose.
- [ ] Record real `phone_verified_at` separately from `demo_verified`. Reverify existing demo providers before pilot discovery; do not silently grant real verification or carry demonstration badge awards into paid entitlements.
- [ ] Define incomplete signup handling and recovery from a lost registration response. Unverified accounts must not become public listings or initiate paid badge orders. Migrate the discovery query and its verification-dependent index consistently.

**B. Forgot/change password and account recovery**

- [ ] Add Bengali/English Forgot Password → phone → SMS code → short-lived reset permission → new/confirmed password → sign-in. Use the previously verified phone; return a generic request response whether an account exists.
- [ ] Bind reset permission to one account and purpose. Atomically update the password, invalidate all old sessions and outstanding recovery challenges, and notify the user without sending the password. Changing a password while signed in requires the current password.
- [ ] Add secure phone change, current-session/logout-all controls and handling of stolen/lost devices. Reverify the new number before changing discovery contact details; revoke or rotate affected sessions.
- [ ] Agree on lost-SIM, recycled-number and suspected SIM-swap recovery. SMS possession does not prove professional identity. Consider one-time recovery codes or an assisted recovery procedure; public DOB/address answers are not sufficient proof. No email fallback is added.
- [ ] Add admin MFA, protected recovery and session revocation before real-user operations; prefer an authenticator/passkey over SMS alone for privileged administration.

**Touchpoints:** `src/features/auth`, `src/features/profile`, translations; backend `Features/Auth`, `Features/Providers`, `Features/CourseAdmin`, middleware and new additive SQL migrations. Proposed new verification/notification services should remain feature-owned and testable with fake gateways.

**Acceptance:** wrong/expired/replayed/cross-purpose OTPs fail; concurrent verification/reset succeeds once; resend/spend caps work under restart; reset invalidates old native/web sessions; unverified/demo-only accounts remain undiscoverable; delivery and recovery pass on real phones in both languages. Threat-model credential stuffing, SMS pumping and takeover of pending accounts.

**SMS trials:** limited trials exist, not a dependable zero-cost pilot budget. Twilio currently advertises 100 SMS over 30 days with up to five verified recipients and country restrictions; Bangladesh eligibility must be checked. Firebase's real verification SMS requires Blaze billing. Evaluate an actual provider quote and network test before selection. [Twilio trial](https://www.twilio.com/docs/usage/trials), [Firebase limits](https://firebase.google.com/docs/auth/limits), [Bangladesh sender guidance](https://www.twilio.com/en-us/guidelines/bd/sms), [SSL Wireless OTP API candidate](https://ismsplus.sslwireless.com/api-documentation).

Recovery controls should follow the [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). This source informs the controls above; it does not select an email workflow.

### Phase 2 — deployable VPS foundation and security baseline

- [ ] Create a reproducible web/API release with pinned runtime versions, health verification, restart supervision, deployment smoke tests and a previous-artifact rollback. Serve production assets rather than Expo/Metro development servers or the Windows local launcher.
- [ ] Configure TLS and a strict origin/host policy. Set secure production cookies, HSTS where appropriate and trusted forwarded headers **before** IP rate limiting/session logic. Test the actual proxy topology; never trust arbitrary client `X-Forwarded-For` values. Current cookie security depends on `Request.IsHttps` and rate partitioning depends on `RemoteIpAddress`. [ASP.NET proxy guidance](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer?view=aspnetcore-10.0).
- [ ] Bind API/database ports privately; expose only required web/administration access, use SSH keys and restricted operational accounts, patch the OS/runtime and rotate deployment/service secrets. Preserve unrelated VPS applications.
- [ ] Add production startup checks: no demo verification/payment, no localhost/LAN public API configuration, required SMS/payment settings for enabled capabilities and an explicit pilot account policy.
- [ ] Retain origin/custom-header write protection and account ownership checks; test CSRF, session fixation, cross-account access and provider/admin separation. Treat `X-Elakar-Client` as a transport hint, not proof of authorization.
- [ ] Add route-appropriate security/cache headers. Private profile/admin/recovery responses must not be cached by shared proxies; scope map frame/CSP rules to permit the intended iframe/WebView and tile hosts instead of applying a blanket policy that breaks maps.
- [ ] Harden profile photo processing with a maintained decoder, pixel/dimension limits, metadata removal and safe re-encoding. Add quotas, non-executable media serving, orphan cleanup and backup/restore of both profile and admin course media. Base64-to-multipart migration is optional if memory measurements justify it. [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
- [ ] Require independent security review of identity, authorization, uploads, admin and payments before the corresponding pilot capability opens. Record risk decisions and remediation owners.

**Touchpoints:** backend startup/services/HTTP/files, `app.json`, environment validation, proposed deployment/runbook files and the web/API release pipeline.

**Acceptance:** external HTTPS produces secure cookies and correct client-IP limits; spoofed forwarding headers do not bypass limits; private database/API ports are unreachable externally; app survives an API restart; a failed deployment can return to the prior compatible artifact; malicious/oversized images fail safely.

### Phase 3 — real bKash payments, after identity and commercial decisions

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

### Phase 4 — operations, privacy, quality and device readiness

**Reliability and recovery**

- [ ] Split liveness from readiness; readiness checks dependencies with bounded time, while public health responses reveal minimal information. Add metrics for p95/p99 latency, error/429 rates, CPU/memory/disk, DB pool/locks, SMS delivery/spend and unresolved payments. Include client crash reports with PII redaction and alerts routed to the named operator. [ASP.NET metrics](https://learn.microsoft.com/en-us/aspnet/core/metrics/overview?view=aspnetcore-10.0).
- [ ] Back up PostgreSQL and **both** `uploads` and `course-assets`, plus necessary release/config recovery information. Encrypt backups outside the VPS, monitor completion and test restoration into isolation. A snapshot on the same VPS is not the only backup.
- [ ] Proposed recovery targets for agreement: non-paying pilot RPO 24 hours; before real charges, target at most 15 minutes through tested WAL/PITR or an equivalent supported backup design; RTO 4 hours. These are proposed objectives, not current capability or promises. Reconcile payment-provider records after recovery.
- [ ] Add retention/cleanup jobs for expired sessions/challenges, old pending signups and unreferenced media. Use durable job claims/leases so retries and future workers do not duplicate SMS, refunds or awards.
- [ ] Write runbooks for service failure, SMS outage/cost attack, uncertain payment, compromised admin, lost device, database restore, disk exhaustion and deployment rollback. Protect financial/audit evidence during rollback; schema changes need expand/contract compatibility or a tested forward recovery.

**Privacy, trust and support**

- [ ] Explain collection/publication in Bengali/English, including public phone exposure and approximate-area/search behavior; record informed provider consent. Revisit whether full addresses, DOB and gender must all be required for the pilot. No requiredness/age-rule change is assumed.
- [ ] Provide a hide/deactivate listing action, verified account deletion/export, retention schedule and removal from discovery. Plan deletion around financial record retention and backup expiry; do not simply cascade-delete payment evidence.
- [ ] Add public reporting/contact support and an operator workflow for scams, offensive photos, wrong numbers, duplicate profiles and safety incidents. Suspension must block sessions/paid actions as appropriate and remove discovery eligibility. Course Studio is not yet an operations console.
- [ ] Keep SMS verification, course completion and professional identity distinct. Review training safety/translation with a qualified subject reviewer and explain badge meaning; passing a quiz or paying a fee is not proof of a professional licence. Decide any expiry/revalidation/revocation policy before claiming it.
- [ ] Review privacy/terms/refund language and applicable local obligations with the responsible business adviser. Native publication also needs platform privacy/data-safety and account-deletion requirements checked against the chosen distribution.

**Code quality and delivery**

- [ ] Add CI for `npm ci`, lint, strict typecheck, formatting, frontend unit contracts, backend build, content validation, isolated PostGIS API tests and focused bilingual Playwright journeys. Run web/native exports for release candidates or relevant changes; keep signed-device builds in the release gate.
- [ ] Retain the recent feature/module boundaries. Add small conventional backend tests for verification/recovery/payment state transitions and contract tests for authorization/idempotency; keep database concurrency/integration tests. Do not replace working test suites merely for framework uniformity.
- [ ] Document the API contract/OpenAPI and check frontend/server schema drift. Add cancellation/deadline propagation where database work currently outlives cancelled requests, bounded pagination/payloads and explicit status/error contracts.
- [ ] Review registration idempotency: account insertion, session creation and response loading currently occur separately, so a lost response can leave an account created but the client unsure. Test recovery without duplicate identities, lost sessions or orphaned files.
- [ ] Establish dependency update/security triage, secret scanning, least-privilege CI credentials, reproducible artifacts and third-party asset/licence provenance. Correct stale documentation/test expectations and give each active roadmap item an owner.
- [ ] Test real Android/iOS signed builds and web in both languages: OTP autofill/paste, password manager/keyboard behavior, DOB, denied GPS, low accuracy, photos, dialer, SecureStore restore/logout, deep links, payment return, background/app kill and weak networks. Add screen-reader, text scaling, contrast and focus checks. Expo Go remains a development tool, not the release artifact. [Expo development-build guidance](https://docs.expo.dev/develop/development-builds/introduction/).

**Dependency baseline collected in this review:** `npm audit --json` reports 9 flagged dependency entries (4 high, 5 low), including propagation through Expo tooling; this is not 9 independently confirmed remotely exploitable app defects. The installed paths include Expo's `node-forge@1.4.0`, `zod@3.25.76` and `deepmerge@4.3.1`. Review reachability and compatible remediation against their advisories: [node-forge](https://github.com/advisories/GHSA-86w9-cpqp-85rv), [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), [deepmerge](https://github.com/advisories/GHSA-gcqx-w48m-w2h4). Do not run an automatic forced fix or accept the audit's suggested Expo 51 downgrade. Check NuGet and OS/runtime advisories separately; they were not freshly audited here. Raw npm evidence is ignored at `.local/pilot-npm-audit.json`.

### Phase 5 — capacity, rate limiting and load balancing

- [ ] Load-test isolated seeded data, including dense 500 m neighborhoods, without sending generated traffic to public geocoding/SMS/payment services. Measure public discovery, session lookup, course deserialization, upload memory and concurrent quiz/payment writes separately. Inspect `EXPLAIN (ANALYZE, BUFFERS)` and locks before changing indexes/query shape.
- [ ] Proposed initial acceptance targets: owned API reads p95 under 500 ms, ordinary writes p95 under 1 second, unexpected error rate under 1% at the agreed pilot peak, plus a one-hour soak and short 2x burst. External SMS/payment/map latency has separate budgets. Set actual requests/second after VPS sizing; registered-user count is not throughput evidence.
- [ ] Bound incoming expensive concurrency and geocoder queue/cache growth. Current Nominatim/Photon serial gates and memory caches coordinate only one process. Protect registration/password verification and media processing from CPU/memory exhaustion.
- [ ] Improve abuse controls per route: login by IP plus normalized account, verification sends/checks by phone/challenge plus global spend, uploads by account/bytes and discovery by abuse-aware request budget. Account-based limits should not create permanent attacker-controlled lockout; account for shared mobile-network NAT. Return consistent 429 codes and Retry-After; frontend countdowns are not enforcement.
- [ ] Before a second API instance, centralize aggregate rate limits at a trusted gateway/shared store; make SMS/payment jobs durable, external-service throttling application-wide and media reachable from every node. PostgreSQL sessions already avoid session affinity, but process-local state and files still prevent treating nodes as interchangeable. [ASP.NET multiple-instance limit behavior](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit?view=aspnetcore-10.0).
- [ ] Choose an OSM-compatible tile/geocoding service suitable for the pilot and growth. The public Nominatim service permits at most 1 request/second across the entire application, requires identification/caching/attribution and forbids autocomplete; adding replicas does not multiply this allowance. Public tiles have no availability guarantee. Preserve manual-pin fallback, attribution and configurable hosts. [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/), [tile policy](https://operations.osmfoundation.org/policies/tiles/).
- [ ] Add immutable published-course caching keyed by revision if measurements justify it, with publish/unpublish invalidation tested across instances. Never reuse a cached public course representation containing admin answer keys, or cache private profiles across accounts. Evaluate offset pagination and correlated badge counts only after dense-area benchmarks.
- [ ] Introduce a second API node/load balancer when sustained latency/resource use breaches the agreed budget after query/pool tuning, or uptime requirements demand host failover. Require readiness routing, graceful draining, trusted TLS/IP headers and cross-node tests. Then size aggregate database pools, storage and backup/replication; add read replicas or partitioning only for a measured need.

**Acceptance:** limits remain aggregate across nodes, uploaded images load from either node, publication changes propagate, one payment/OTP job is applied once despite worker failover, no sticky session is required, and one node can drain without losing confirmed writes. A single-VPS setup must still document its host-failure downtime exposure.

## Pilot launch gates and expansion

- [ ] Identity/recovery, SMS caps and real verification pass; demo-only providers/awards are excluded or explicitly migrated with provenance.
- [ ] No unresolved critical/high **exploitable** risk in the enabled pilot surface; dependency/tooling exceptions have a written owner and mitigation rather than a blanket clean-audit claim.
- [ ] HTTPS/proxy configuration, private network, secrets, restart and compatible rollback are demonstrated on the actual VPS.
- [ ] An off-host backup is restored successfully; alerts and support/incident ownership are exercised.
- [ ] Privacy/consent, report/suspend/delete flows and bilingual critical UI work. Required-data and recovery policies are agreed.
- [ ] Relevant signed Android/iOS builds and web pass real-device checks; distribution/purchase rules are resolved.
- [ ] If charging: merchant approval, payment/refund/reconciliation/audit tests and the tighter recovery target pass. Otherwise paid actions are explicitly unavailable or waived under the agreed pilot policy.
- [ ] Pilot-size load/soak tests pass with cost ceilings and documented capacity assumptions.

Invite a small agreed cohort, monitor closely, gather actual failed-search/OTP/recovery/support feedback, and expand only after reviewing it. Useful measures: registration-to-verification completion, OTP arrival time/retry cost, search latency/no-results, course completion, payment exceptions and support response time. A Call tap measures intent; it does not prove a connected call or completed repair. Avoid storing raw phone numbers, exact coordinates or private fields in analytics.

## Later candidates, requiring product decisions

- Provider availability/temporary pause and periodic confirmation of stale listings; do not add continuous location tracking.
- Favourites, shareable public profiles and optional contact follow-up if pilot feedback supports them.
- Course/badge history, revalidation or verifiable credentials only after a badge policy is agreed.
- More services, reviews, booking, chat and job payments are separate product expansions with moderation/fraud implications. Keep the current guest/direct-call flow simple during the pilot.
- Push notifications, offline course downloads and social login should solve measured problems rather than enter the launch checklist automatically.

## Next concrete work

1. Agree on the pilot gates and SMS/recovery policy; obtain gateway trial/quote and Bangladesh delivery evidence. VPS details can follow later.
2. Write the focused identity/SMS/recovery design and implementation plan, including data migration and abuse tests. In parallel, obtain bKash/store classification information and a VPS deployment inventory when supplied.
3. Implement and verify one workstream at a time; maintain this checklist and [current-plan.md](current-plan.md). No full-project rewrite or deployment is implied by accepting the roadmap.

## Review verification performed

Read product/current-plan/architecture/README, frontend authentication/profile/HTTP/configuration and representative API authentication/session/provider/learning/admin/files/maps/persistence code; inspected SQL/indexes, package/config/test inventory and deployment-file presence. Retrieved the read-only npm audit and dependency paths, and checked current official Expo, bKash, SMS, OWASP, ASP.NET and app-store documentation. All 94 local link targets checked across the affected documentation exist, and `git diff --check` passes. No application source, dependencies, accounts, database records, running services or VPS configuration changed in this planning task. No application test suite, live SMS, payment, load test or device test was run.
