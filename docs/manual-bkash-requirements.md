# Temporary manual bKash payments and badge administration

Accepted 2026-11-23 and updated 2026-11-24. Required for the first public release. Provider invoices, PDF downloads and admin review are implemented locally. Signed-device and distribution acceptance remain pending. This temporarily replaces the earlier first-release badge “Coming soon”/payment deferral. The owner confirms **BDT 200 per badge**. Automated bKash gateway integration remains later work.

## Provider flow

1. Complete the relevant module using the existing ordered lessons and 80% quiz-group rules. Retain the existing requirement that all groups pass before payment eligibility.
2. Press **Pay** for that badge. The server creates a persistent invoice and a unique invoice/reference number belonging to the signed-in provider and selected badge. Creating an invoice does not charge money or unlock a badge.
3. Display the invoice number, provider, selected badge/module, **BDT 200** amount, creation date and the personal bKash recipient **01671048227**, with the Send Money instructions below. The displayed invoice number is the reference the provider must enter in bKash; it is not a bKash transaction ID.
4. The provider sends the amount outside the app using bKash **Send Money**, entering the invoice number in the transfer's reference field.
5. Invoices never expire. The provider can reopen the invoice and download it as a PDF with the same reference, details and support instructions. A final qualifying pass remains valid after course updates, even before the first invoice is requested. Do not show an automatic successful-payment or badge-unlocked result after invoice creation or an unverified user claim.
6. The administrator checks the payment and controls badge activation from the dashboard. The provider's profile and public badge presentation reflect the server's current enabled/disabled state after refresh.

### Invoice wording

English:

> Amount: BDT 200
>
> Personal bKash number (Send Money): 01671048227
>
> Make sure to add {invoiceNumber} in the reference while sending the amount.
>
> Your badge will be unlocked after payment review. This may take some time.
>
> For an incorrect or duplicate transfer, contact support at 01671048227.

Bengali:

> টাকার পরিমাণ: ৳২০০
>
> ব্যক্তিগত বিকাশ নম্বর (সেন্ড মানি): 01671048227
>
> টাকা পাঠানোর সময় রেফারেন্সে অবশ্যই {invoiceNumber} লিখুন।
>
> পেমেন্ট যাচাইয়ের পর আপনার ব্যাজ আনলক করা হবে। এতে কিছু সময় লাগতে পারে।
>
> ভুল করে বা একাধিকবার টাকা পাঠালে সহায়তার জন্য 01671048227 নম্বরে যোগাযোগ করুন।

Replace `{invoiceNumber}` with the actual invoice reference in both languages. Preserve the exact recipient/reference characters so users can copy them. The review notice expresses the requested delay without inventing a number of minutes/hours. This is manual Send Money, not an integrated gateway checkout or a request for the user's bKash PIN/OTP.

## Admin dashboard

Extend the existing separately authenticated dashboard; retain course editing.

| Requirement | Expected behavior |
| --- | --- |
| User list | List provider users, including users who have no invoice yet. Show name and phone so the administrator can identify the account. |
| Latest reference | Show the latest generated invoice/reference number with its creation time and associated badge/module. Show a clear no-invoice state. Generating an invoice must make it visible here. |
| Search | Look up a provider by phone or any of their invoice references. The results show their latest invoice. The detail screen identifies the badge associated with each reference, including earlier references. |
| Module completion | Show whether the relevant module is completed or incomplete, using server-calculated saved progress. Display completion separately from payment review and badge activation. |
| Badge control | Allow the administrator to enable or disable the selected provider's specific badge. An invoice/payment reference must not toggle a different account or badge. |
| Review context | Show the selected invoice's BDT 200 amount, reference, recipient, provider and module before the administrator decides. The administrator manually matches the external payment; the app does not claim gateway verification. |
| Result | Persist the action and refresh the admin list/provider profile/public badge state. Disabling a badge must remove its live display/ranking benefit; enabling it restores the appropriate live benefit. |

Where one provider has Safety and Fundamental badges, keep their invoice/module/activation states distinct. The requested latest user reference must identify its badge; do not infer which badge to enable from a user-level reference alone. Module completion must remain visible for users who have not yet generated an invoice. Disabling a badge does not erase module progress or invoice history.

## Existing rules and release boundaries

- Preserve Bengali-first/English support, guest/direct-call discovery, exactly 500 metres, real SMS-first identity work and Android/iOS-only public distribution.
- The new flow is an actual manual-payment requirement for first release. The current `pay-demo` action remains a simulation and must not serve as payment confirmation or a public activation shortcut.
- Keep the existing module-completion prerequisite; no permission to award an uncompleted module or skip quiz requirements was requested. Confirm any future admin override policy explicitly.
- First-release badges may now be genuinely admin-enabled. Retain badge-count/nearest ranking for enabled live badges; demonstration awards do not become live entitlements.
- Manual invoices, admin review and enabled badges are first-release work. Automated gateway callbacks, execute/query integration and automated reconciliation remain later work. The earlier proposal to hide all learning/badge routes no longer applies to this release scope.
- Existing native purchase-route/classification, refund and operational policy questions still apply to the selected manual payment experience; they are not resolved by the price/recipient decision. Do not describe this requirements update as store approval or gateway/merchant approval.

## Proposed implementation approach

The following are implementation recommendations, not additional owner decisions:

- Add persistent invoice records with server-generated unique references, provider/badge/course-revision and qualifying-attempt links, a BDT 200 amount/BDT currency snapshot, recipient snapshot, timestamp and review state. Preserve old references when a newer invoice becomes the latest.
- Make repeated Pay taps and lost-response retries safe, preferably by returning the existing applicable pending invoice. Reuse the non-expiring reference and route transfer issues to the support number printed on the invoice.
- Add protected provider-owned invoice creation/read/resume operations and admin-only user/search/badge-control operations. Reuse existing provider/admin sessions, ownership checks and account-isolated query/draft patterns. A reference is a lookup value, not authorization.
- Record admin actor, time, affected invoice/provider/badge and before/after state for enable/disable actions. Store live/manual provenance separately from historical demo awards. Do not use `quiz_attempts.paid_at` alone as evidence of a real transfer or destructively delete history to revoke a badge.
- Keep module completion, invoice/payment review and badge activation as separate server states. Specify which course revision a completion status represents, including content updates after invoice creation.
- Reuse the existing profile/module/payment screens and extend `/admin` with user/invoice management. Offer a downloadable PDF from the invoice screen. Use the same stored invoice values and bilingual message keys for both formats.

### Likely touchpoints

| Area | Existing implementation to extend |
| --- | --- |
| Learner Pay/invoice/resume | `src/features/learning/badge-complete-screen.tsx`, `pending-badge-payments.tsx`, `learning-api.ts`, related models/query hooks and Expo route adapters. |
| Badge state/profile/results | `src/features/profile`, `src/features/discovery`, provider API profile/public projections and ranking. |
| Admin user list/search/controls | `src/app/admin`, `src/features/admin`, the admin shell/API/cache and bilingual translations. |
| API/storage | `Features/Learning`, `Features/CourseAdmin`, provider queries and new focused invoice/badge workflows with an additive SQL migration. Do not edit applied migrations. |

## Acceptance checklist for implementation

- [x] An eligible provider pressing Pay gets a persisted BDT 200 invoice, unique reference and the exact recipient/instructions in both languages.
- [x] Invoice creation, double taps, retries and reopening do not unlock a badge, claim verified receipt or create conflicting pending invoices.
- [x] Another provider cannot read/use the invoice or choose its amount, recipient, owner or badge through altered request data.
- [x] The same reference can be reopened and downloaded as a PDF after a course update. Both languages identify support for incorrect or duplicate transfers on screen and in the PDF.
- [x] A provider who qualified on an earlier revision can request their first invoice after republication.
- [x] The admin list includes providers with and without invoices, shows the latest reference and its badge, and supports reference/phone search.
- [x] Completed/incomplete module status is accurate and independent of invoice and badge state; incomplete modules cannot enter the normal paid-approval path.
- [x] Admin enable/disable acts on the intended badge, persists across restart and updates provider/public display and ranking without changing learning progress.
- [x] Provider sessions cannot call admin controls; session expiry, stale reads, repeated admin actions and two-admin conflicts have safe handling.
- [x] Demo awards/payments cannot bypass live admin review; relevant history/provenance is retained.
- [ ] Test invoice creation/resume/review and badge changes in Bengali/English on signed Android/iOS, alongside useful admin/browser checks and API/PostGIS verification.

## Decisions still to settle before implementation/release

Review turnaround, refund outcomes, exceptional replacement and admin override policy remain open. Support for incorrect or duplicate transfers is 01671048227. The price, recipient, first-release timing and need for manual admin enable/disable are confirmed. No exact review SLA or automated refund process has been selected.

The [current plan](current-plan.md) describes the data, API and UI design and records implementation progress. For the provider screen and PDF, verify matching references, localized instructions and readable Bengali on signed devices. For administration, test access control, concurrent changes and the resulting live badge display and ranking.
