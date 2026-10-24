# Elakar Technician product brief

Status: Agreed demo implemented locally. Course and quiz data intentionally empty; device validation and hosting remain open.

Last updated: 2026-10-24.

## Document conventions

- **Observed:** Present in the inspected code; not a claim that device testing passed.
- **Confirmed:** Explicitly chosen by the project owner.
- **Proposed:** A recommendation awaiting a decision.
- **Open:** An unanswered question.

The "Vibe code plan" PDF is background advice. Its examples, technology choices, costs, and business assumptions do not automatically become requirements.

## Confirmed direction

The next milestone is a polished portfolio/demo project targeting Android, iOS, and web.

Customers find a nearby service provider and contact them directly by phone. The service categories are Electrician, Fridge Mechanic, AC Mechanic, and TV Mechanic.

Search is based on geolocation and PostGIS. The product is not restricted to a predefined city or neighborhood. A provider's searchable location is saved in the database during registration. Providers do not need to be online for customers to find them. No live provider tracking is required by this decision.

During provider registration, use GPS and let the provider confirm or adjust the location on a map pin. Use OpenStreetMap and Nominatim; do not use Google Maps. Customer search always uses exactly a 500-metre radius, with no radius expansion. If GPS permission is denied, customers can choose a location manually on the map. Customers browse as guests; providers have real accounts. Search ranks providers with more earned badges first. When badge counts are equal, the nearest provider appears first.

The demo's available results depend on the provider records stored in the database; unrestricted geographic search does not imply existing provider coverage everywhere.

The public app name is **Elakar Technician**. Refine the current visual design. Public provider details are name, service, phone, photo, approximate area, and badges. Home address, date of birth, and gender are not public profile fields.

## Users and journeys

**Customer — confirmed:** Choose a service, search near a location, view relevant providers, and use a phone contact action. Customers browse as guests and do not need an account.

**Location UI — confirmed 2026-09-26:** The customer map fills the screen beneath the fixed navigation. A floating white panel holds the location heading, search input with an inline Search button, and Use my current location button. Searches run only on button/keyboard submission, never while typing. One bottom Search Technician action opens the results page. Customer pin selection requires no separate confirmation. Provider registration/editing still confirms its saved pin. App-owned UI uses sharp corners except for the subtly rounded language button (6 px radius) and circular map marker, with Bengali-first and English support preserved.

**Location action label — confirmed 2026-10-24:** The bottom action now names the selected category: `Search [Category]` in English and `[Category] খুঁজুন` in Bengali, using the existing localized category names. Location selection requirements and results navigation are unchanged.

**Provider — confirmed in part:** Register with a service and a searchable location saved in the database. Location capture is GPS with a confirmed/adjusted map pin. Providers have real phone/password accounts. For the portfolio demo, completing a clearly labelled simulated phone-verification step makes a provider eligible for discovery. This does not prove real phone ownership. Password recovery is outside this milestone. The profile screen supports editing name, photo, approximate area, saved map location and the private details described below.

**Private provider details — confirmed 2026-10-24:** Collect present address, permanent address, workshop address (if applicable), gender and date of birth in a new signup step, with the same fields editable under View Full Profile. All five remain private. These full addresses are distinct from the approximate public area and searchable map pin. The current implementation default requires present/permanent address, gender and DOB, with workshop optional; the owner has not separately answered the optional requiredness question. Gender choices are male, female and other. Enter DOB as DD/MM/YYYY (Bengali digits supported); accept valid dates through today, without an age rule. The owner also requested clearing previous local users; this is a one-time local reset, never an automatic startup/migration action.

**Input alignment and DOB picker — confirmed 2026-10-24:** Keep text steady when providers start typing. DOB now uses a native phone date picker in signup/profile editing and the browser's calendar input on web. iPhone presents a wheel picker with localized Cancel/Confirm actions; Android uses its date dialog. Opening/cancelling leaves the original DOB unchanged. No future date or minimum-age rule is added. The private profile still displays DD/MM/YYYY; the picker uses platform locale conventions. This supersedes manual DOB entry described above. Bengali-first/English support and the private/public field rules remain.

**Profile UI — confirmed 2026-09-26:** Use the owner's reference layout: square photo beside the name and earned badge images, an expandable View Full Profile action for existing account information/controls, a read-only Selected Service card, and bordered safety/fundamental badge cards. Use the supplied artwork in `assets/images/badges`, coloured when earned and grey when locked. Unlock opens the existing badge course flow (currently coming soon). Retain white backgrounds, urmi headings/buttons, Li Subha Letterpress Bengali headings, and bilingual text. Do not add sample ratings, completed-job counts, or service-changing functionality.

**Portfolio viewer — proposed:** Be able to understand and try the key flow with clearly identified demo data. Hosting and demonstration setup remain open.

## Current implementation

**Onboarding header refinements — confirmed 2026-10-24:** Remove the Work/কাজ top-bar title and the patterned background. Undo all onboarding-specific changes in shared `app-ui.tsx`, restoring its standard top bar and earlier typography behavior. Keep the three-screen content and owner's centered layout, with any onboarding-only description styling scoped to its component. Fresh direct links use the shared `/choose` fallback; normal step-by-step back navigation remains.

**Work onboarding — confirmed 2026-10-24:** Replace the previous single overview with three screens: register as a service provider, receive nearby calls, and build trust through badges. Use the owner's three images under `assets/images/onboarding`, plain white backgrounds, centered bilingual copy, circular next-arrow buttons and a sharp rectangular final action. Navigation/language switching remains fixed. The final action opens registration for guests or the profile for signed-in providers, after account loading completes. Keep meaningful translated descriptions rather than the mockup's lorem ipsum. These circular next buttons are an intentional exception to the sharp-corner rule. English blue descriptions use Arial/system sans-serif as shown in the reference; blue headings retain Averia, and Bengali headings retain Li Subha Letterpress. Onboarding appears whenever Work is opened; no first-run flag is stored.

- Existing categories, routes, illustrations and Bengali/English UI are retained.
- Provider accounts, profiles, sessions and badge state are stored through the .NET API in PostgreSQL/PostGIS.
- Guest discovery uses verified-demo providers inside exactly 500 m, with badge-count and distance ordering.
- Map selection, profile editing, photo upload, real sign-out and direct phone contact are connected.
- Lessons, server-scored quizzes and simulated badge payment are implemented. The published lesson/quiz catalog is empty at the owner's request.
- Sample listings, ratings, job counts, lesson content and quiz answers have been removed.
- Physical device validation and hosting remain outstanding; see [current-plan.md](current-plan.md) for actual checks.

## Decision queue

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
| P09 | Trust/learning | Keep course/quiz data empty now; owner supplies material later. Working workflow, 8/10 pass, retries after review. Ratings/job counts excluded | Confirmed; catalog intentionally empty |
| P10 | Payments/business | Simulated BDT 200 bKash payment per badge after passing, then award badge; no real charge | Confirmed 2026-09-10 |
| P11 | Name/design/language | Elakar Technician; refine the current design. Existing Bengali/English support retained as the working convention | Name/design confirmed 2026-09-10 |
| P12 | Backend | .NET 10 Web API with PostgreSQL/PostGIS | Confirmed 2026-09-10 |
| P13 | Delivery | Owner has not decided date, hosting budget, or public web-demo access. Map/geocoding hosts and maintenance are also open | Explicitly undecided 2026-09-10 |
| P14 | Demo success | Desired portfolio evidence, demo data, and how a reviewer will try the app | Open |
| P15 | Recovery | Password recovery outside this milestone | Confirmed 2026-09-10 |
| P16 | Ranking tie | Nearest provider first when earned badge counts tie | Confirmed 2026-09-10 |
| P17 | Content now | Leave course material and quiz data empty; provide authoring instructions for later | Confirmed 2026-09-10 |
| P18 | Customer location UI | Full-screen map, floating search/GPS panel, explicit inline-button/keyboard place search, one bottom action to a separate results page, no customer pin-confirm step | Confirmed 2026-09-26 |
| P19 | Corner treatment | Sharp corners throughout app-owned UI, except the language button (6 px radius) and circular map marker | Confirmed 2026-09-26 |
| P20 | Profile layout | Reference-inspired summary, expandable account details/actions, read-only service card, supplied locked/earned badge artwork and existing unlock flow; no ratings/job counts/service change | Confirmed 2026-09-26 |

## Milestone acceptance criteria

The local implementation covers provider registration/discovery and the learning/payment workflow. The empty catalog is intentional. Completion evidence is in [current-plan.md](current-plan.md).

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
- At least 8 correct answers out of 10 is a passing quiz result. Retry is allowed after reviewing lessons.
- Passing permits the simulated BDT 200 bKash step for that badge. Completing that simulated payment awards the badge; a failing result does not.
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

Outside this milestone: password recovery, in-app job booking, customer-to-provider job payments, and live provider tracking. No Redis cache has been selected. The backend is .NET 10 Web API with PostgreSQL/PostGIS. Working lessons and quizzes are included. Badge award follows a pass of at least 8/10 and a simulated bKash payment; retries follow lesson review. Phone verification and payment remain clearly labelled simulations. The owner will provide course material. The owner subsequently instructed that lesson and quiz data stay empty. Removed previous samples; do not invent curriculum or claim material has been supplied. Sample ratings/job counts are outside the selected public profile fields.

Success targets are open. A phone-link tap can demonstrate the contact action but does not prove a connected call or completed repair.

## Maintaining decisions

Update this brief when the owner answers. Record technical consequences in [architecture.md](architecture.md) and work items in [current-plan.md](current-plan.md). Keep recommendations distinct from decisions.

## Evidence

- [Project overview](../README.md)
- [Categories and badge metadata](../src/data/app-data.ts)
- [Mechanic listings](../src/app/mechanics.tsx)
- [Provider sign-in/registration](../src/app/auth/index.tsx)
- [Profile and badge state](../src/context/app-context.tsx)
- [Badge completion/demo payment](../src/app/badge-complete.tsx)
