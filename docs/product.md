# Elakar Technician product brief

The next target is an SMS-first Android/iOS release on Google Play and the Apple App Store after controlled testing. The local app includes five bilingual courses, Course Studio, randomized quiz banks, non-expiring BDT 200 PDF invoices and admin-controlled badges. Phone verification has separate demo and SMS modes. The SMS mode verifies a code before registration and lets existing providers verify their registered number. Password recovery is available in Bengali and English using that verified number. Automated bKash gateway integration remains future work. The owner selected a VPS-hosted HTTPS API for the native release. Production deployment and signed-device acceptance remain open. Web source supports development checks.

Last updated 2026-11-25 for Profile save feedback and Bengali interface wording.

See the consolidated [PRD](prd.md) and [implementation checklist](implementation-checklist.md). This brief preserves the detailed dated decision history; older milestone descriptions below are not current store-release acceptance.

## Document conventions

- **Observed:** Present in the inspected code; not a claim that device testing passed.
- **Confirmed:** Explicitly chosen by the project owner.
- **Proposed:** A recommendation awaiting a decision.
- **Open:** An unanswered question.

The "Vibe code plan" PDF is background advice. Its examples, technology choices, costs, and business assumptions do not automatically become requirements.

## Confirmed direction

**Bengali interface wording (2026-11-25).** Use everyday Bangladeshi Bengali for buttons and feedback. For example, use “সেভ করুন” for the action, “সেভ হচ্ছে…” while it runs and “প্রোফাইল সেভ হয়েছে” on success. Keep the polite আপনি form. When only part of an action succeeds, say what worked and what the user can do next.

**Saving profile changes (2026-11-25).** Save changes and Cancel stay within reach while the provider scrolls through Edit Profile. The same area shows saving progress, validation errors and partial photo-upload failures. After all requested updates succeed, Full Profile shows a visible confirmation in Bengali or English.

**Temporary manual bKash payments in the first public release — confirmed 2026-11-23:** Pay creates an invoice with a unique invoice/reference number for the provider and badge. Charge BDT 200 per badge. Display personal bKash Send Money recipient **01671048227**, instruct the provider to enter the invoice number in the transfer reference and explain that badge activation follows manual review and may take some time. Extend the separate admin dashboard with a user list, latest invoice reference, number search, relevant module completion and per-badge enable/disable controls. Search by reference and provider phone is the documented interpretation of number search. Existing lesson/quiz completion prerequisites remain. This replaces the earlier first-release "Coming soon"/learning/badge/payment deferral; it does not implement the feature, waive real SMS identity or select an automated gateway. Automated integration remains later work. See the [detailed temporary requirement](manual-bkash-requirements.md), including bilingual copy, open policies and acceptance checks.

**Readable architecture and React Query — approved 2026-10-28:** The owner requested refactoring the frontend and backend for human readability/clean structure and selected React Query for API integration and caching, then approved the [design](superpowers/specs/2026-10-27-readable-architecture-react-query-design.md) for both refactors. Feature modules, account-isolated in-memory caches and separate unsaved drafts preserve existing journeys/data. Offline persistence, additional form libraries, API code generation and production hosting are separate follow-ups.

The implemented milestone was a polished portfolio/demo project targeting Android, iOS, and web.

**Android/iOS-only launch — confirmed 2026-10-31:** Publish only the Android and iOS applications; do not deploy the public Expo web app. This supersedes the web-release part of the earlier launch plan. Preserve existing web source and useful browser/export verification. The native apps still need a public HTTPS API, media and the existing backend-served native map assets; store privacy/support/deletion URL resources are distinct from publishing the full web app. The owner has not bought an Elakar-specific domain. The API hostname remains undecided; existing `rizvihassan.com`/DNS account control is owner-confirmed, and no subdomain or new purchase has been selected. Continue collecting inventory answers one at a time; deeper Certbot log checks remain pending rather than blocking this discussion.

**Historical SMS-first store launch — confirmed 2026-10-30; web scope superseded on 2026-10-31 and badge/payment deferral superseded by P41 on 2026-11-23:** Prioritize real SMS phone verification, retain phone/password sign-in and the agreed SMS recovery direction, and make the core application live on web, Google Play and the Apple App Store after release checks and controlled testing. Show badges as "Coming soon"; defer badge functionality and bKash payment integration until the final post-launch workstream. Launch does not wait for merchant approval, payment integration, badge price/refund decisions or native purchase classification. No free badge award or payment waiver is implied. Preserve the existing course content, Course Studio and learning/payment source for later. Proposed release interpretation: the currently badge-linked lesson/quiz/unlock journey is also unavailable, rather than introducing standalone public learning in this release. The detailed release isolation is proposed in the [roadmap](pilot-roadmap.md). Keep the complete core discovery/profile/contact experience and Bengali-first/English support; do not add email.

Hosting remains the owner's Ubuntu 24.04 VPS: 2 vCPU cores, 4 GB RAM and 300 GB storage, as supplied by the owner. The owner reports an existing HTML website on VPSBangladesh.com at BDT 1,650/month (2026-10-30); the website address, actual account package/region, remaining workload, available resources, CPU architecture, domain and operational access remain unverified. The current charge is not an agreed total launch budget. Developer-account readiness, signing/build arrangements, SMS supplier/budget, support ownership, privacy/retention policy and release date remain open. Future badge payments still require merchant approval and permitted purchase routes for each native channel before their own release; bKash is not assumed to be permitted everywhere. Older demo-only scope and completed implementation records below describe existing behavior, not the revised first-release availability.

Customers find a nearby service provider and contact them directly by phone. Visible service categories are Electrician, Fridge Technician, AC Technician, and TV Technician. Their existing canonical API/database category keys remain unchanged.

Search is based on geolocation and PostGIS. The product is not restricted to a predefined city or neighborhood. A provider's searchable location is saved in the database during registration. Providers do not need to be online for customers to find them. No live provider tracking is required by this decision.

During provider registration, use GPS and let the provider confirm or adjust the location on a map pin. Use OpenStreetMap and Nominatim; do not use Google Maps. Customer search always uses exactly a 500-metre radius, with no radius expansion. If GPS permission is denied, customers can choose a location manually on the map. Customers browse as guests; providers have real accounts. Search ranks providers with more earned badges first. When badge counts are equal, the nearest provider appears first.

The demo's available results depend on the provider records stored in the database; unrestricted geographic search does not imply existing provider coverage everywhere.

The public app name is **Elakar Technician**. Refine the current visual design. Public provider details are name, service, phone, photo, approximate area, and badges. Home address, date of birth, and gender are not public profile fields.

## Users and journeys

**Customer — confirmed:** Choose a service, search near a location, view relevant providers, and use a phone contact action. Customers browse as guests and do not need an account.

**Location UI — confirmed 2026-09-26:** The customer map fills the screen beneath the fixed navigation. A floating white panel holds the location heading, search input with an inline Search button, and Use my current location button. Searches run only on button/keyboard submission, never while typing. One bottom Search Technician action opens the results page. Customer pin selection requires no separate confirmation. Provider registration/editing still confirms its saved pin. App-owned UI uses sharp corners except for the subtly rounded language button (6 px radius) and circular map marker, with Bengali-first and English support preserved.

**Location action label — confirmed 2026-10-24:** The bottom action now names the selected category: `Search [Category]` in English and `[Category] সার্চ করুন` in Bengali, using the existing localized category names. Location selection requirements and results navigation are unchanged.

**Provider — confirmed in part:** Register with a service and a searchable location saved in the database. Location capture is GPS with a confirmed/adjusted map pin. Providers have real phone/password accounts. For the portfolio demo, completing a clearly labelled simulated phone-verification step makes a provider eligible for demo discovery. SMS recovery requires real verification of the permanent registered number. The profile screen supports editing name, photo, approximate area, saved map location and the private details described below.

**Private provider details — confirmed 2026-10-24:** Collect present address, permanent address, workshop address (if applicable), gender and date of birth in a new signup step, with the same fields editable under View Full Profile. All five remain private. These full addresses are distinct from the approximate public area and searchable map pin. The current implementation default requires present/permanent address, gender and DOB, with workshop optional; the owner has not separately answered the optional requiredness question. Gender choices are male, female and other. Enter DOB as DD/MM/YYYY (Bengali digits supported); accept valid dates through today, without an age rule. The owner also requested clearing previous local users; this is a one-time local reset, never an automatic startup/migration action.

**Input alignment and DOB picker — confirmed 2026-10-24:** Keep text steady when providers start typing. DOB now uses a native phone date picker in signup/profile editing and the browser's calendar input on web. iPhone presents a wheel picker with localized Cancel/Confirm actions; Android uses its date dialog. Opening/cancelling leaves the original DOB unchanged. No future date or minimum-age rule is added. The private profile still displays DD/MM/YYYY; the picker uses platform locale conventions. This supersedes manual DOB entry described above. Bengali-first/English support and the private/public field rules remain.

**Profile UI — confirmed 2026-09-26:** Use the owner's reference layout: square photo beside the name and earned badge images, an expandable View Full Profile action for existing account information/controls, a read-only Selected Service card, and bordered safety/fundamental badge cards. Use the supplied artwork in `assets/images/badges`, coloured when earned and grey when locked. Unlock opens the existing badge course flow. Retain white backgrounds, urmi headings/buttons, Li Subha Letterpress Bengali headings, and bilingual text. Do not add sample ratings, completed-job counts, or service-changing functionality.

**Profile navigation — confirmed 2026-10-24:** Full Profile and Edit Profile must be separate screens. Keep `/profile` as a compact overview with summary, service/badges and clear account actions; `/profile/details` shows labelled private account details, and `/profile/edit` contains the existing form/photo controls. Save returns to Full Profile with feedback; errors preserve editable input. All screens stay authenticated and preserve private/public field boundaries. This supersedes the expandable details/editor layout above. Existing immediate photo uploads remain, with clear copy that photo changes save immediately; Cancel discards unsaved text/map edits.

**Profile refinements — confirmed 2026-10-24:** Use the same illustrated Selected Service card as Hire someone, with the service staying read-only. Sign Out is red. Edit Profile has a Change Location action opening the same full-screen map/automatic-area confirmation used in signup; confirming changes the editor draft, and Back discards an unconfirmed pin. Selecting a photo only previews it; Save uploads it with the profile changes, superseding the immediate-upload behavior above. Cancel discards the pending photo and other unsaved edits. Remove the redundant `/badges` page: existing profile badge cards open courses, and unfinished badge payment can be resumed on the profile. Existing API profile/photo writes remain separate; if upload fails after details save, disclose this and retain the selected photo for retry.

**Course material — historical owner update 2026-10-24, superseded by modular learning below:** At this point, course/quiz materials were prepared in Figma but had not been received. The owner instructed that the published catalog stay empty until supplied, with ordered lesson frames/content, badge/service mapping, language variants, questions/options and explicit correct answers requested through Figma links and/or PDF exports. The later supplied file and implementation authorization supersede this empty-catalog instruction.

**Modular learning — confirmed 2026-10-24:** The owner supplied the Legendary-app Figma file and requested implementation. Keep a quiz after each lesson or explicitly combined lesson group, including Electrician2–3. Translate all lessons/quizzes into Bengali while retaining English. Derive Common Safety from the supplied safety sections and correct unsafe instructions. Content should later be added/maintained through an admin dashboard; build stable content IDs/versioned data and reusable APIs now, without adding an admin dashboard in this task. This supersedes the earlier empty-catalog direction and one final ten-question quiz design. Current implementation uses schema 2 grouped bilingual lessons/quizzes with 80% passing per group (4/5 or 8/10). Review lessons in order; a failed quiz requires rereading only its group, while earlier passes remain saved. All groups must pass before the final attempt owned by that provider qualifies for the existing badge-payment simulation; intermediate passes cannot pay. Source coverage and safety corrections must be validated before publication.

**Technician wording — confirmed 2026-10-24:** Use technician/technicians instead of mechanic/mechanics in visible English text and টেকনিশিয়ান instead of মেকানিক in Bengali, including service-category labels and dynamically displayed saved services. The owner noted mechanic often implies car repair. Canonical API/database category keys, route filenames, scheme and repository identifiers remain stable; no data migration is required for display copy.

**Service wording — confirmed 2026-10-28:** Use সার্ভিস instead of সেবা in Bengali interface labels, descriptions and validation messages, including the natural forms সার্ভিসের and সার্ভিসে. English text and canonical service keys remain unchanged.

**Location wording — confirmed 2026-10-29:** Use লোকেশন instead of অবস্থান throughout the Bengali interface and embedded map, including the natural form লোকেশনের. English text and location behavior remain unchanged.

**Search wording — confirmed 2026-10-29:** Use সার্চ instead of অনুসন্ধান (or আনুসন্ধান) in Bengali interface copy, including সার্চে for অনুসন্ধানে and সার্চ করুন instead of খুঁজুন. English copy and search behavior remain unchanged.

**Confirmation wording — confirmed 2026-10-29:** Use কনফার্ম instead of নিশ্চিত in Bengali interface copy, including date/password/location controls, status messages and the existing misspelling নিশ্ছিত. English text and validation behavior remain unchanged.

**Portfolio viewer — proposed:** Be able to understand and try the key flow with clearly identified demo data. Hosting and demonstration setup remain open.

**Module progress — confirmed 2026-10-25:** Each Safety/Fundamental module shows its actual lesson and quiz counts, completed/pending checklists and a green percentage bar following the owner's supplied reference. Progress weights each reviewed lesson and passed quiz group equally; a combined quiz counts once. Continue opens the next required lesson or quiz. Lesson completion and a passed quiz's Done action return to the module; Back after a quiz returns there too. Failure shows the existing group reread reset while keeping earlier passes. At 100%, Continue opens the existing qualifying badge-payment simulation; earned badges remain accessible through View module. Preserve Bengali-first/English support and future catalog/admin integration.

**Module controls — confirmed 2026-10-26:** Remove the app logo from the module top bar, retaining Back and the language toggle. Replace its generic Continue button with the next step's number: Start Lesson N or Start Quiz N, translated into Bengali with localized digits. Combined groups retain one quiz number. At completion the action names badge unlocking, or Done for an earned badge. This refines the earlier reference-based module design.

**Provider list cards — confirmed 2026-10-26:** Follow the owner's supplied horizontal card reference: a rectangular provider photo on the left, dark serif provider name, flag-marked public area, phone row, two badge artworks and a Call button at the bottom right. The subsequent refinement uses fixed card heights, location text limited to one line with an ellipsis, an Urmi Call button and only an Urmi bottom border like the service cards. Earned badges use colour and unearned badges use grey, with localized accessible status labels. Missing/unavailable photos fall back to the provider's initial. Adapt the card to narrow phones, long names/areas and Bengali/English. Use actual public API fields; the area row does not expose private workshop/home addresses. Preserve existing discovery ordering, pagination and direct calling.

**Provider card sizing — confirmed 2026-10-29:** Keep cards compact with a single-line area row, tighter vertical padding and fixed heights (currently 160 px on phones and 192 px on wider screens). Photos and initial placeholders span the full inner card height; photos preserve their proportions using cover cropping. Keep text padding inside the details column and enlarge badge artwork to 36 px on phones and 48 px on wider screens.

**Profile summary contact styling — confirmed 2026-10-29:** Match provider cards with shared flag and phone icons, a single-line public area, a selectable phone number and both badge artworks beneath the contact rows. Earned badges use colour and locked badges use grey, with the same 36 px phone and 48 px wide-screen sizes. This supersedes the earned-only summary artwork and textual badge-count row; module actions remain in the existing badge cards.

**Form and profile information icons — confirmed 2026-10-29:** Add consistent outline icons to login/registration field labels and every Full Profile information row, including private addresses, gender and birthdate. Shared controls also cover profile editing, map search/area confirmation and photo selection. Browser rendering uses React Icons Feather components; Expo Go uses matching dynamically loaded native Feather glyphs through one semantic icon component. Icons are decorative, with existing text labels and accessibility names retained.

**Database courses and administration — confirmed 2026-10-26:** Move lessons/quizzes from the file catalog into PostgreSQL and maintain them through a dashboard without editing JSON. The owner chose a separate admin login. Course Studio provides paired English/Bengali lesson/rich-block/image/quiz forms, ordered lessons and combined quiz ranges, preview, private drafts and validated publication. Imported course revision keys and existing learner data are preserved; later changed publications use the established separate revision-progress behavior. Initial administrator credentials are created locally with a generated password, and the first login requires changing it. Providers cannot use their accounts to administer courses. The original JSON remains a one-time bootstrap/archive, superseding the earlier future-admin/file-runtime descriptions.

## Current implementation

**Onboarding header refinements — confirmed 2026-10-24:** Remove the Work/কাজ top-bar title and the patterned background. Undo all onboarding-specific changes in shared `app-ui.tsx`, restoring its standard top bar and earlier typography behavior. Keep the three-screen content and owner's centered layout, with any onboarding-only description styling scoped to its component. Fresh direct links use the shared `/choose` fallback; normal step-by-step back navigation remains.

**Work onboarding — confirmed 2026-10-24:** Replace the previous single overview with three screens: register as a service provider, receive nearby calls, and build trust through badges. Use the owner's three images under `assets/images/onboarding`, plain white backgrounds, centered bilingual copy, circular next-arrow buttons and a sharp rectangular final action. Navigation/language switching remains fixed. The final action opens registration for guests or the profile for signed-in providers, after account loading completes. Keep meaningful translated descriptions rather than the mockup's lorem ipsum. These circular next buttons are an intentional exception to the sharp-corner rule. English blue descriptions use Arial/system sans-serif as shown in the reference; blue headings retain Averia, and Bengali headings retain Li Subha Letterpress. Onboarding appears whenever Work is opened; no first-run flag is stored.

**Returning-provider entry — confirmed 2026-10-24:** Signed-in users must skip onboarding and go directly to their profile, including direct links to any Work step. Wait for session restoration before choosing guest/provider content, without flashing intro screens for a returning provider. Account-load errors offer retry. Known guests retain the three-step introduction; no persisted first-run flag is added. This supersedes the earlier always-show-onboarding behavior.

- Existing categories, routes, illustrations and Bengali/English UI are retained.
- Provider accounts, profiles, sessions and badge state are stored through the .NET API in PostgreSQL/PostGIS.
- Guest discovery uses verified-demo providers inside exactly 500 m, with badge-count and distance ordering.
- Map selection, profile editing, photo upload, real sign-out and direct phone contact are connected.
- Shared Common Safety has three bilingual lessons and three quiz groups derived from the supplied safety sections. Its 15 original questions and 15 variants form three banks. Admins can change how many questions each group draws.
- The owner supplied complete PDF/image exports on 2026-10-25, resolving the Figma quota blocker. Four fundamental courses now add 19 bilingual lessons, 14 quiz groups, 125 source questions and 21 original diagrams. Combined groups, source order and bilingual corrected answer meanings are preserved. See [course-sources.md](course-sources.md).
- Sample listings, ratings, job counts and previous sample curriculum have been removed. Legacy schema 1 fixtures retain the old ten-question final quiz for compatibility; this is not the current product rule. Stable content IDs/revisions and rich blocks are now maintained through the database-backed Course Studio with separate admin access.
- Physical device validation and hosting remain outstanding; see [current-plan.md](current-plan.md) for actual checks.

## Decision queue

**Backend architecture — confirmed 2026-11-27.** Plan the rebuild around Clean Architecture and SOLID, with EF Core and code-first migrations. The repository pattern was removed from scope. See the [backend rebuild plan](backend-rebuild-plan.md) for the proposed boundaries and transition.

**Provider sign-up steps — confirmed 2026-10-24:** Use a blue active Sign up/Sign in toggle. Sign-up progresses through five separate screens: name/phone/password/confirm password, private personal details, a vertical service list styled like `/hire`, a location screen styled like `/location`, and optional profile-photo upload with Skip. The location step automatically resolves an approximate area from GPS, a selected search result, or an adjusted map pin; it displays the area as read-only text instead of asking the provider to type it. Lookup failure or an unmapped point offers Retry or another pin; Continue requires a resolved area for the current selection. The owner approved direct implementation in the current workspace. Sign-in remains a single phone/password form. Back navigation retains the in-memory draft; SDK 58 browser Forward also retains the mounted flow. Refreshing starts again without persisting passwords. The location step's bottom Continue action confirms the chosen pin. The final step creates the account; a subsequent photo-upload failure allows retry or Skip without creating another account. This does not change simulated verification or eligibility for discovery.

**English typography — confirmed 2026-10-24:** Use Averia Serif Libre for blue (urmi) English text and Arial for other English text, including button labels and form inputs. Keep Li Subha Letterpress for Bengali headings. The implementation uses the Android system sans-serif fallback because Arial is not bundled on Android; an app-licensed Arial font asset is needed for an exact match there.

Answers are recorded here with their date. Unanswered choices remain open.

| ID | Aspect | Decision or question | Status |
| --- | --- | --- | --- |
| P01 | Milestone | Polished portfolio/demo project | Confirmed 2026-09-10 |
| P02 | Customer journey | Find providers and call them directly | Confirmed 2026-09-10 |
| P03 | Categories/coverage | Electrician, Fridge, AC, TV; no fixed launch area | Confirmed 2026-09-10 |
| P04 | Platforms | Android, iOS, and web | Confirmed 2026-09-10 |
| P05 | Search foundation | Geolocation with PostGIS; stored registration location; discovery does not require provider presence | Confirmed 2026-09-10 |
| P06 | Location capture | GPS followed by pin confirmation/adjustment; OpenStreetMap and Nominatim; no Google Maps | Confirmed 2026-09-10 |
| P07 | Search details | Exactly 500 m; manual map fallback; badge count descending, then nearest distance | Confirmed 2026-09-10 |
| P08 | Accounts/onboarding | Guest customers; provider phone/password accounts; simulated verification before discovery. Public: name, service, phone, photo, approximate area, badges. Password recovery outside this milestone | Core rules confirmed 2026-09-10 |
| P09 | Trust/learning | Historical direction: empty course/quiz data pending supplied material, one final quiz with 8/10 pass and retries after review. Ratings/job counts remain excluded | Historical; course rules superseded by P25 on 2026-10-24 |
| P10 | Payments/business | Simulated BDT 200 bKash payment per badge after passing, then award badge; no real charge | Confirmed 2026-09-10 |
| P11 | Name/design/language | Elakar Technician; refine the current design. Existing Bengali/English support retained as the working convention | Name/design confirmed 2026-09-10 |
| P12 | Backend | .NET 10 Web API with PostgreSQL/PostGIS | Confirmed 2026-09-10 |
| P13 | Delivery | Owner selected their Ubuntu 24.04 VPS (2 vCPU, 4 GB RAM, 300 GB storage) for the controlled pilot on 2026-10-29. Date, budget, access, existing workload, map/geocoding hosts and maintenance remain open | Updated by P26/P28/P30; deployment not implemented |
| P14 | Demo success | Desired portfolio evidence, demo data, and how a reviewer will try the app | Open |
| P15 | Recovery | Password recovery outside this milestone | Confirmed 2026-09-10 |
| P16 | Ranking tie | Nearest provider first when earned badge counts tie | Confirmed 2026-09-10 |
| P17 | Content now | Historical direction: leave course material and quiz data empty; provide authoring instructions for later | Confirmed 2026-09-10; superseded by P25 on 2026-10-24 |
| P18 | Customer location UI | Full-screen map, floating search/GPS panel, explicit inline-button/keyboard place search, one bottom action to a separate results page, no customer pin-confirm step | Confirmed 2026-09-26 |
| P19 | Corner treatment | Sharp corners throughout app-owned UI, except the language button (6 px radius) and circular map marker | Confirmed 2026-09-26 |
| P20 | Profile layout | Reference-inspired summary, expandable account details/actions, read-only service card, supplied locked/earned badge artwork and existing unlock flow; no ratings/job counts/service change | Confirmed 2026-09-26 |
| P21 | Profile navigation | Separate overview, Full Profile and Edit Profile screens; retain summary/service/badges and owner-only private data | Confirmed 2026-10-24; supersedes expandable layout in P20 |
| P22 | Returning-provider entry | Skip every Work introduction for signed-in users, including during session restore/direct entry; guests retain introduction | Confirmed 2026-10-24 |
| P23 | Visible terminology | Technician/টেকনিশিয়ান throughout visible copy; preserve canonical category/API/URL keys | Confirmed 2026-10-24 |
| P24 | Profile refinement | Hire service card, red Sign Out, full-screen Change Location, photo saved on Save, profile replaces badges page | Confirmed 2026-10-24; supersedes immediate photo upload in P21 |
| P25 | Modular learning/content | Bilingual lessons and explicit quiz groups; 80% per group, ordered review and group-specific retry, all groups passed before final-only badge payment. Publish complete corrected Common Safety; trade courses now published from complete supplied PDF/image exports on 2026-10-25. Prepare content/publisher boundary; admin UI remains future scope | Confirmed 2026-10-24; supersedes empty catalog and single-final-quiz rules in P09/P17 |
| P26 | Next delivery target | Controlled testing with real users, followed by the SMS-first web/store release; preserve existing platforms and discovery rules | Confirmed 2026-10-29; release scope updated by P33 on 2026-10-30 |
| P27 | Pilot identity | No email; phone/password sign-in with SMS verification/recovery. Owner selects sms.bd Basic non-masking OTP; see P38 for account/API test evidence. Account-specific OTP/billing terms, hard budget caps and lost-phone recovery details remain open | Direction confirmed 2026-10-29; provider/sender selection confirmed by P36 on 2026-10-31; not implemented |
| P28 | Pilot hosting | Owner's Ubuntu 24.04 Linux VPS, earlier supplied as 2 vCPU cores, 4 GB RAM, 300 GB storage. Supplier VPSBangladesh.com; existing charge BDT 1,650/month; HTML website reported. Website address, actual package/region, other workloads, available resources, CPU architecture, domain/access, deployment tooling, measured capacity and total operations budget remain open. Current public package specifications differ; confirm account entitlement before changing plans | Specifications supplied 2026-10-29; supplier/charge/site reported 2026-10-30; not inspected or deployed |
| P29 | Production payment planning | Real bKash badge payments, merchant onboarding, transaction/recovery/refund controls and native purchase classification move to the final post-launch workstream. Price and commercial terms remain open | Historical 2026-10-29/30 scope; manual flow/BDT 200/first-release timing superseded by P41. Automated gateway integration remains later work; simulation is current code behavior |
| P30 | First-release platforms | Signed Android/iOS with Google Play and Apple App Store release after controlled testing; public web-app deployment excluded. Account readiness, signing and review remain open | Updated by P34 on 2026-10-31; older three-platform selection superseded |
| P31 | Historical first pilot payment gate | Previously required merchant approval and complete real payments before invitations | Superseded by P33 on 2026-10-30; not an active launch gate |
| P32 | Phase 0 start | Owner requested starting Phase 0. Prepare the [pilot brief](pilot-brief.md) and [prerequisite evidence](pilot-prerequisites.md); unresolved owners, budgets, policies, native channels and external approvals remain open | Confirmed request 2026-10-30; preparation in progress |
| P33 | SMS-first launch; badges later | Prioritize SMS verification, show badges as "Coming soon", release the core app live on web/stores, and do badge functionality plus bKash payments at the very end after launch. No badge/payment or merchant approval gate for first launch | Historical 2026-10-30 direction; public-web scope superseded by P34, badge/payment deferral superseded by P41. SMS-first priority remains |
| P34 | Mobile-only release and backend address | Android/iOS apps only; no public web-app deployment. HTTPS API still hosted on VPS. No Elakar-specific domain owned; backend hostname not yet selected. Keep badges/payments deferred and preserve existing website/web source | Confirmed 2026-10-31; mobile-only boundary retained. Badge/payment deferral superseded by P41; P37 records later IP-HTTPS selection |
| P35 | Existing domain belongs to client | `rizvihassan.com` is a client's domain/site, correcting the earlier ownership interpretation. Prior DNS-management access does not authorize using it for Elakar. Preserve it separately; an Elakar-owned domain or public-IP HTTPS with a matching trusted certificate remain options, with no choice/purchase/configuration approved | Clarified by owner 2026-10-31 |
| P36 | SMS provider/plan/sender selection | Start with sms.bd Basic non-masking OTP, confirmed by owner. Published minimum recharge is prepaid credit, not a confirmed monthly budget. Account/API/free-balance test evidence follows in P38; account-specific OTP/billing terms, wider operator delivery and daily/monthly caps remain open | Owner selection 2026-10-31; follows earlier Basic preference |
| P37 | IP-based HTTPS setup | Owner declines buying another domain and explicitly asks to set up IP-based HTTPS now, guided one command at a time. Preserve existing site/certificates/SSH. Modern client, verified IP/ACME routing, trusted IP certificate and tested automatic renewal/reload are required; API/SMS deployment remain separate | Authorized 2026-10-31; setup starting, not yet configured/verified |
| P38 | SMS account and first API delivery test | Owner has an sms.bd account/key, confirms the documented sending endpoint and authorizes testing with free balance. Owner ran one guided VPS/PuTTY API request and reports handset receipt, then clearing temporary credential/recipient variables. The network is owner-confirmed as Circle (Airtel); latency, receipt/billing evidence, OTP policy and numerical test/spending caps remain open; no paid recharge selected | Owner-confirmed 2026-11-07; one delivery test, application integration not implemented |
| P39 | Backend SMS transport increment | Owner identifies Circle (Airtel) as the test recipient's network and requests backend integration. Internal sms.bd sender is implemented with private configuration, default-off operation and explicit accepted/rejected/uncertain outcomes. No public send route, real OTP/recovery or discovery change yet; those need durable controls and remaining policy decisions | Requested and transport implemented 2026-11-07; 73 offline sender and 123 API checks pass; not deployed |
| P40 | Initial OTP settings | Use 6-digit codes, 5-minute expiry, 5 wrong attempts and a 60-second resend cooldown as starting settings for real phone verification. Durable counters, send/spending caps and remaining recovery rules still need implementation/decisions | Owner accepted 2026-11-07; not implemented yet |
| P41 | Temporary manual bKash and badge administration | First public release includes BDT 200 per-badge invoices with unique references; personal bKash Send Money recipient 01671048227; reference-entry/review-delay instructions; admin user/latest-reference list, number search, module completion visibility and enable/disable controls. Full [requirements](manual-bkash-requirements.md). Automated gateway integration remains later work | Owner requested and confirmed first-release timing/BDT 200 price on 2026-11-23. Requirements recorded, not implemented. Supersedes first-release "Coming soon"/badge-payment deferral, not SMS-first/mobile-only scope |
| P42 | Invoice validity and support | Invoices never expire and can be downloaded as PDFs. Show 01671048227 for incorrect or duplicate transfer support. Qualification survives later course changes. | Confirmed 2026-11-24 |
| P43 | Quiz banks | Add one bilingual variant per original question for the initial expansion. Admins independently set each group's questions per attempt between one and its bank size. Draw that many distinct questions at random. | Confirmed 2026-11-24. A bank of 30 can serve five per attempt. |
| P44 | SMS send limits | In any rolling 30 minutes, allow five sends per normalized phone number and five across the entire app. First sends and resends for signup, existing-account verification and password recovery count together. Retain the per-phone 60-second cooldown and the code rules in P40. | Both scopes confirmed 2026-11-24. Daily/monthly financial budgets remain open. |
| P45 | Password recovery | The registered number is permanent. Reset requires access to that verified number and uses the same SMS limits. The provider cannot recover a forgotten password after losing access to the number. Offer the flow in Bengali and English. | Confirmed 2026-11-24. The implementation signs out every provider session on reset and requires sign-in with the new password. |
| P46 | Conversational lesson quizzes | Generate the quiz when the technician starts it. AI asks five open-ended questions from the assigned lesson or group and judges conceptual understanding from the replies. Accept Banglish alongside Bengali and English. Prioritize the cheapest suitable model. | Owner selected this format on 2026-11-27 to replace multiple choice. P43 describes existing bank-based publications. Model choice and grading details are proposals in the [conversational quiz plan](conversational-quiz-plan.md). |

## Milestone acceptance criteria

The local implementation covers provider registration/discovery and the grouped learning/payment workflow, with complete shared Common Safety published. All four trade courses are published from the supplied PDF/image exports. Completion evidence and remaining physical-device checks are in [current-plan.md](current-plan.md).

Acceptance criteria grounded in confirmed choices:

- Registered provider records, including their searchable location, survive application and API restarts.
- Customer search uses PostGIS and returns providers for the selected service.
- A provider remains discoverable after closing the provider app, using the saved location.
- The app does not gate discovery on whether the provider is currently online.
- Search is not restricted to a hardcoded launch neighborhood.
- Providers can confirm/adjust the GPS-derived map pin before saving their location.
- Search uses exactly 500 m, excludes records outside the radius, and does not expand automatically or offer a radius selector.
- Customers can manually choose a search position on the map if GPS permission is denied.
- Guest customers can search and contact providers without signing in; provider registration creates a real phone/password account.
- A provider is eligible for search only after the clearly labelled simulated verification step. Closing the provider app does not change that state.
- Each lesson or explicit combined lesson group has a quiz requiring at least 80% correct on the questions shown. Admins set the number drawn for each group. Lessons are reviewed in order. A failed quiz requires rereading only that group before retry, preserving earlier passes.
- All required groups must pass before the final attempt owned by that provider permits the clearly labelled simulated BDT 200 bKash step for that badge. Intermediate passes and failing results cannot pay. Completing that simulated payment awards the badge.
- Published Common Safety contains three bilingual lessons and 30 bank questions across three groups. The four trade courses add 19 lessons, 14 groups, 250 bank questions and 21 diagrams from the supplied exports.
- Verification and payment are clearly presented as simulations and never claimed as real phone ownership checks or real transactions.
- The selected flow is supported on Android, iOS, and web using the chosen OSM/Nominatim approach.
- Phone contact opens the selected provider's number on a supported device.
- Results sort by earned badge count descending, then distance ascending when badge counts tie.
- Public profiles contain the selected fields; sample ratings/job counts, home address, date of birth, and gender are not displayed.

Additional engineering recommendations:

- Show understandable loading, no-results, location-permission, and request-failure states.
- Preserve the existing Bengali/English experience.

## Scope boundaries

Confirmed for this milestone: portfolio/demo focus on Android/iOS/web, direct contact, four categories, saved provider location confirmed on an adjustable GPS-derived map pin, PostGIS geolocation search at a fixed 500 m with manual map fallback, guest customers, real provider accounts, and OpenStreetMap/Nominatim without Google Maps.

Outside this milestone: password recovery, in-app job booking, customer-to-provider job payments, and live provider tracking. No Redis cache has been selected. The backend is .NET 10 Web API with PostgreSQL/PostGIS. Working grouped bilingual lessons and quizzes include complete shared Common Safety derived from the supplied safety sections, with unsafe instructions corrected. Each quiz requires 80%; failed groups require their own lesson review, and earlier passes remain saved. Only the provider's final qualifying attempt after all required group passes permits the simulated BDT 200 bKash payment and badge award. Phone verification and payment remain clearly labelled simulations. Four complete trade courses now publish the supplied 19 lessons, 14 groups and 125 questions with 21 original diagrams and corrected bilingual explanations. The historical empty-catalog instruction is superseded by P25. Stable IDs/revisions and rich blocks are now maintained through the database-backed Course Studio with separate admin access. Sample ratings/job counts are outside the selected public profile fields.

Success targets are open. A phone-link tap can demonstrate the contact action but does not prove a connected call or completed repair.

## Maintaining decisions

Update this brief when the owner answers. Record technical consequences in [architecture.md](architecture.md) and work items in [current-plan.md](current-plan.md). Keep recommendations distinct from decisions.

## Evidence

- [Project overview](../README.md)
- [Categories and badge metadata](../src/data/app-data.ts)
- [Technician listings](../src/app/mechanics.tsx)
- [Provider sign-in/registration](../src/app/auth/index.tsx)
- [Provider session and profile cache](../src/features/auth/provider-session.tsx)
- [Badge completion/demo payment](../src/app/badge-complete.tsx)
