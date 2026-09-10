# Elakar Technician product brief

Status: Initial product brief agreed. Course material and delivery/hosting details remain open.

Last updated: 2026-09-10.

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

**Provider — confirmed in part:** Register with a service and a searchable location saved in the database. Location capture is GPS with a confirmed/adjusted map pin. Providers have real phone/password accounts. For the portfolio demo, completing a clearly labelled simulated phone-verification step makes a provider eligible for discovery. This does not prove real phone ownership. Password recovery is outside this milestone. Later profile/location editing behavior can be specified when that feature is planned.

**Portfolio viewer — proposed:** Be able to understand and try the key flow with clearly identified demo data. Hosting and demonstration setup remain open.

## Current prototype

| Area | Observed behavior | Difference from the intended milestone |
| --- | --- | --- |
| Categories | Four confirmed categories already exist | Preserve them |
| Listings | Bundled sample mechanics and area labels | Replace the search data source with database-backed geolocation search |
| Contact | Guest browsing and phone dialer links | Keep direct phone contact |
| Provider profile | Form and profile held in React memory | Save searchable provider location during registration |
| Authentication | Demo phone/PIN form | Real phone/password accounts, with clearly simulated phone verification before discovery |
| Learning | Five sample lessons and a ten-question quiz | Owner will supply course material; working lessons/quiz, 8/10 pass, retries after review |
| Badges | Fundamental and Safety; locally unlocked | Require a passing score and a simulated bKash payment before award |
| Payment | Demo BDT 200 bKash unlock | Confirmed BDT 200 per badge, simulated and available only after passing |
| Language/design | Bengali-first, English support, shared UI | Use Elakar Technician and refine the current design |

Sample ratings, job counts, and badges are demo content. They are not verified reviews or credentials. The chosen target rules are a minimum 8/10 pass followed by a simulated BDT 200 payment; the current prototype does not enforce that complete workflow.

## Decision queue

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
| P09 | Trust/learning | Owner supplies course material; working lessons/quiz, 8/10 pass, retries after review. Ratings/job counts excluded from the public field list | Confirmed; course material pending |
| P10 | Payments/business | Simulated BDT 200 bKash payment per badge after passing, then award badge; no real charge | Confirmed 2026-09-10 |
| P11 | Name/design/language | Elakar Technician; refine the current design. Existing Bengali/English support retained as the working convention | Name/design confirmed 2026-09-10 |
| P12 | Backend | .NET 10 Web API with PostgreSQL/PostGIS | Confirmed 2026-09-10 |
| P13 | Delivery | Owner has not decided date, hosting budget, or public web-demo access. Map/geocoding hosts and maintenance are also open | Explicitly undecided 2026-09-10 |
| P14 | Demo success | Desired portfolio evidence, demo data, and how a reviewer will try the app | Open |
| P15 | Recovery | Password recovery outside this milestone | Confirmed 2026-09-10 |
| P16 | Ranking tie | Nearest provider first when earned badge counts tie | Confirmed 2026-09-10 |

## Milestone acceptance criteria

**Proposed first slice:** Provider registration with a saved location, then customer category/location search, results, and phone contact. Complete learning and badges as a following slice. The sequence is in [current-plan.md](current-plan.md).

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

Outside this milestone: password recovery, in-app job booking, customer-to-provider job payments, and live provider tracking. No Redis cache has been selected. The backend is .NET 10 Web API with PostgreSQL/PostGIS. Working lessons and quizzes are included. Badge award follows a pass of at least 8/10 and a simulated bKash payment; retries follow lesson review. Phone verification and payment remain clearly labelled simulations. The owner will provide course material. Existing lessons/questions remain sample content until the supplied material is incorporated; do not invent final curriculum or claim it has been supplied. Sample ratings/job counts are outside the selected public profile fields.

Success targets are open. A phone-link tap can demonstrate the contact action but does not prove a connected call or completed repair.

## Maintaining decisions

Update this brief when the owner answers. Record technical consequences in [architecture.md](architecture.md) and work items in [current-plan.md](current-plan.md). Keep recommendations distinct from decisions.

## Evidence

- [Project overview](../README.md)
- [Categories and sample content](../src/data/app-data.ts)
- [Mechanic listings](../src/app/mechanics.tsx)
- [Demo sign-in/registration](../src/app/auth.tsx)
- [Profile and badge state](../src/context/app-context.tsx)
- [Badge completion/demo payment](../src/app/badge-complete.tsx)
