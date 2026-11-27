# SMS-first live/store launch brief

Started 2026-10-30; scope updated 2026-11-23. **Current status: SMS-first launch planning with temporary manual bKash payments/admin badges required for first release; implementation incomplete.** The owner confirms BDT 200 per badge, invoices with unique references, personal Send Money recipient 01671048227 and admin user/reference/completion visibility plus enable/disable controls. See the [accepted requirement](manual-bkash-requirements.md), [current PRD](prd.md) and [implementation checklist](implementation-checklist.md). Automated gateway integration remains later work; real SMS, mobile-only distribution and core release checks remain required.

The worksheet below preserves the prior Phase 0 brief and its evidence. Its "Coming soon"/post-launch-only learning/badge/payment scope, open badge price and excluded manual-review gates are superseded by the 2026-11-23 requirement. BDT 200 price and first-release timing are settled; review/refund policies and permitted native payment arrangements are not. Existing evidence/prerequisites remain in [launch prerequisites](pilot-prerequisites.md) and the [roadmap](pilot-roadmap.md); unanswered unrelated decisions stay open.

## Confirmed scope

- Prepare Android/iOS releases on Google Play and the Apple App Store, using signed test builds before public distribution. The owner excluded public web-app deployment on 2026-10-31. Keep existing web source for development verification; native release gates apply to both platforms.
- The owner has no Elakar-specific domain and declines buying another domain (2026-10-31). Proposed no-new-domain route: public-IP HTTPS with a matching trusted IP certificate, subject to tooling/reachability/renewal verification. The client domain is not authorized for Elakar reuse. Required privacy/support/deletion URL resources remain distinct from deploying a full web app.
- Use the owner's Ubuntu 24.04 VPS: 2 vCPU, 4 GB RAM, 300 GB storage. These are supplied specifications; available capacity and existing workloads have not been inspected.
- The owner identifies the supplier as VPSBangladesh.com and reports paying BDT 1,650/month (2026-10-30). This is the existing charge, not an approved total pilot budget. Confirm the actual account package because the supplier's current public listing differs from the earlier supplied specifications.
- Keep phone/password sign-in and add real SMS verification/recovery; no application email accounts or email recovery.
- Prioritize real SMS verification. Badges show "Coming soon"; badge unlocking/awards, prices and bKash checkout are unavailable in the first release. Preserve the existing content/source/admin work for later; do not grant free badges or migrate demo awards as real ones. Proposed implementation boundary: the badge-linked lesson/quiz journey is also unavailable until the final workstream; no separate public-learning feature is added.
- Merchant approval, badge commercial terms and native purchase classification move to the final post-launch workstream and do not block core launch. The earlier wait-for-payments invitation gate is superseded.
- Preserve Bengali-first/English support, guest customers, four services, direct calling and exactly 500 m discovery. Keep the established badge-count/nearest rule; with no live badge entitlements, initial results order by nearest distance and the stable tie-break. Recruiting testers does not restrict geographic search.

## Decisions to finish Phase 0

The owner confirms launch/product choices and, on 2026-10-31, takes sole responsibility for all operations, maintenance, backups, incidents and support. No second operator/absence backup is designated. No tester count, deadline, spending limit, coverage hours or response-time promise has been assumed. Future badge/payment commercial decisions are outside Phase 0.

| Item | Current state | Decision / evidence needed | Responsible person |
| --- | --- | --- | --- |
| Cohort and capacity | Approximately 500 first-month technician registrations; peak simultaneous usage unknown. Owner accepts occasional traffic-related lag/failure initially and defers scaling until later (2026-10-31) | Record a single-instance baseline and limitations; no concurrent-user, latency or uptime promise. Keep basic release/resource checks, account/data integrity, abuse/spend caps and clear busy/retry handling. Customer volume, launch window and SMS retries/recovery forecast remain open | Project owner |
| Server and domain | VPSBangladesh.com; BDT 1,650/month. Owner-pasted evidence on 2026-10-31: Ubuntu 24.04.5 LTS, `x86_64`, `root`, 2 CPUs; RAM `3.8Gi` total/`3.4Gi` available, no swap; root disk `290G`/`286G` available/2% used; recent load averages `0.00`. Nginx 80/443, SSH 22, local resolver loopback 53; 20 running services. Existing site `rizvihassan.com`/`www.rizvihassan.com`, root `/var/www/rizvi-hassan/public`; website/domain is client-owned; earlier reported DNS access does not authorize Elakar reuse. On-disk certificate reports Let's Encrypt issuer, both names and expiry 2027-01-02; `certbot.timer` has past/next triggers. See [inventory evidence](pilot-prerequisites.md#read-only-inventory-evidence-2026-10-31-in-progress) | Actual package/region, main-config/routing/public response, live TLS/chain and successful renewal checking/history/maintenance owner, DNS provider/records, Elakar domain choice, other apps/mounts, representative load/backups and authentication/console recovery | Owner collecting read-only evidence; continuing VPS/TLS operator unassigned |
| Native distribution | Android/iOS on Google Play and App Store; no public web app | Developer-account readiness, account-specific test/review steps, signing custody, public store records and physical test devices | Release owner: unassigned |
| SMS | sms.bd Basic non-masking OTP selected. On 2026-11-07 the owner confirms an account/key and free balance, runs one guided VPS API request and reports handset receipt; temporary shell credentials/recipient cleared | Confirm account-specific OTP/template requirements, billing/fees/segments/failed sends, numerical trial/spending caps and broader operator delivery. App verification/recovery remains unimplemented; no paid recharge selected | Project owner |
| Badge availability | "Coming soon" for first release | Verify disabled UI/routes/API, no checkout/pending-payment entry, no demo-award discovery advantage, and accurate onboarding/store claims | Implementation/release owner: unassigned |
| Support and incidents | Project owner is solely responsible for maintenance, backups, incidents and support; no second operator designated (2026-10-31) | Public contact method, coverage hours, response expectations, absence/recovery arrangements and operational procedures. Payments remain deferred | Project owner |
| Data and recovery | Existing field visibility retained. Provider password recovery requires access to the permanent verified number. | Required-data review, retention periods, deletion/export handling and business review | Data/recovery owner: unassigned |

### Budget caps to agree

| Cost | Approved cap | Evidence to obtain |
| --- | --- | --- |
| SMS evaluation | Open: total BDT and send count | Trial quote, taxes, per-segment/verification billing and failed-send charges |
| Live SMS | Open: daily and monthly BDT | Registration/recovery/resend forecast, hard-stop controls and alert recipient |
| Hosting and operations | Open total cap; existing VPS charge BDT 1,650/month | Confirm bill inclusions plus domain, off-host backups, maps/geocoding and monitoring |
| Native release | Open: setup and recurring budget | Developer-account status, signing/build route, device access and current fees |
| Badges/payments | Deferred; no launch integration spend assumed | Revisit merchant/transaction/refund/native billing costs in the final post-launch workstream |

Public prices are inputs for a quote; they do not establish delivered-OTP cost or approve a purchase. Budget approval must identify who can authorize an increase and who receives threshold alerts.

**Preferred starting plan (2026-10-31):** the owner proposes sms.bd Basic. Its [published pricing](https://sms.bd/Pricing/) lists BDT 1,500 minimum prepaid recharge, six-month validity, BDT 0.40 non-masking and BDT 0.64 masking per listed SMS unit; carry-forward is linked to the next recharge. This is not a confirmed BDT 1,500 monthly subscription or monthly spending cap. For 500 signup OTPs, assuming one billable unit each, the rate-only examples are BDT 200 non-masking or BDT 320 masking, excluding retries, recovery, multipart billing and any applicable fees/taxes. Confirm the actual OTP account terms and trial before recharge; no purchase or message sending was authorized by choosing a preference.

## Distribution decision requiring early attention

The target is a complete core product on Google Play and the Apple App Store, with controlled testing beforehand. TestFlight and Play test tracks are preparation routes, not evidence of public store availability. The previous paid-TestFlight conflict is no longer a first-release dependency because badge purchases are unavailable. Developer accounts, stable identifiers, valid icons, signing, device evidence and review access still need preparation; see [native prerequisite details](pilot-prerequisites.md#native-distribution-and-signing).

**Proposed store presentation:** keep the requested badge "Coming soon" / "শীঘ্রই আসছে" notice small and noninteractive. Do not expose empty module screens, disabled purchase buttons, hidden checkout deep links or unreviewed activation. Describe and screenshot only working core functionality. Apple requires a complete submission, accurate metadata and reviewer access; this is not a promise that a "Coming soon" presentation will be accepted. Address review feedback within the owner's deferred-badge scope. [App Review guidelines](https://developer.apple.com/app-store/review/guidelines/#app-completeness).

The future badge still requires review under [Apple's purchase rules](https://developer.apple.com/app-store/review/guidelines/#in-app-purchase) and [Google Play's payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) before its later release. Merchant status, price/refunds and approved native payment methods are explicitly deferred.

## Data and recovery policy to agree

**Existing boundary:** public provider data includes name, service, phone, photo, approximate area and badges. Full addresses, gender, birthdate and exact coordinates are private. Customers browse as guests. See the [product brief](product.md) and [architecture](architecture.md#accounts-and-public-data).

**Proposed for launch, awaiting agreement:** explain public phone exposure and location use in Bengali/English; record provider consent; keep raw phone numbers, exact coordinates, private fields and OTPs out of analytics/logs; separate test and real accounts/awards. No payment records are created by the initial live release; future financial retention is agreed when payments are resumed. Preserve existing local evidence. Do not change required fields or age rules by implication.

| Policy | Open decision |
| --- | --- |
| Minimum data | Whether the currently required address, gender and birthdate fields remain necessary |
| Retention | Periods for incomplete signups, OTP/challenge metadata, sessions, support records, media, logs and backups; responsible reviewer. Financial policy is deferred |
| Account recovery | Resolved 2026-11-24. Reset requires access to the permanent, verified registered number. All provider sessions end on a successful reset. See [FR-08](prd.md). |
| User requests | In-app account deletion and the Google Play web deletion resource; support route, identity checks and response target for hide/deactivate, export and correction |
| Service failure | SMS outage/spend-stop, service outage and account compromise response with a named decision maker; payment incidents are deferred |

## Gates and acceptance

**Phase 0 is complete when:**

- [ ] Cohort/peak assumptions, dates or explicitly deferred scheduling, named responsibilities and budget caps are recorded.
- [ ] The VPS/domain/access inventory is reviewed and an appropriate deployment approach can be chosen without disrupting existing services.
- [ ] Store-account/signing readiness, test/submission routes and device owners are recorded; public Google Play/App Store release is the target.
- [ ] SMS evaluation has a quote, approved trial budget/test plan and recorded initiation status. Supplier approval remains a visible identity dependency.
- [ ] Data/retention and recovery policies are agreed, with remaining external review explicitly assigned; the badge "Coming soon" boundary is recorded.

**Launch requires the later release gates:** verified identity/recovery and SMS caps; unavailable badge/learning/payment flows and isolated demo awards; secure HTTPS deployment; restored off-host backups and exercised alerts/support; privacy/moderation/deletion flows; signed Android/iOS checks in both languages, with optional local browser checks; security review, basic resource/busy-handling evidence and public store approval. Peak capacity is unknown and occasional traffic-related degradation is accepted; scaling and extensive capacity tuning are deferred. Track evidence in the [roadmap's launch gates](pilot-roadmap.md#pilot-launch-gates-and-expansion). Merchant approval and payment integration are not first-launch gates.

## Current evidence and next action

**SMS update (2026-11-07):** one free-balance VPS/PuTTY test reached the owner's Circle (Airtel) handset. The owner requested backend integration; the internal sms.bd transport is implemented, default-off and not deployed, with 73 offline sender and 123 API checks passing. No OTP endpoint, recovery or verified-only discovery change has been implemented yet. See the [current checkpoint](current-plan.md). OTP/abuse/spending rules and recovery policy are the next owner decisions; broader operator and billing evidence remain pending.

On 2026-10-30, repository inspection confirmed missing native application identifiers and `eas.json`, and that the configured icon is 1688 x 593. Official distribution, purchase, SMS and merchant-onboarding sources were reviewed; detailed findings and collection checklists are in [pilot prerequisites](pilot-prerequisites.md). No gateway trial, delivery measurement, merchant application, VPS inspection or signed-device check has been completed in this step.

The existing site is now identified as `rizvihassan.com`, with client ownership clarified and partial read-only inventory recorded; previously reported management access does not authorize Elakar reuse. The latest direction is Android/iOS only, with no public web app and no Elakar-specific domain owned. Next collect the public HTTPS API-address choice, authentication/recovery access, intended users/concurrency, SMS spend cap and operator/support responsibilities one question at a time. Keep detailed renewal logs pending, confirm remaining account/resource/backup gaps as needed, then complete the focused SMS verification/recovery design and gateway evaluation. Merchant onboarding and badge/payment work remain deferred.
