# Current plan: build the Elakar Technician portfolio demo

Status: Draft implementation sequence. Starter documentation and product interview complete; application implementation has not started in this task.

Last updated: 2026-09-10.

## Outcome

Deliver the agreed Android, iOS, and web demo using the existing Expo frontend, .NET 10 Web API, PostgreSQL/PostGIS, and OpenStreetMap/Nominatim.

The confirmed behavior and exclusions are in [the product brief](product.md#decision-queue). The current implementation and technical decisions are in [architecture.md](architecture.md). This plan proposes the work sequence; its unchecked items are future work.

## Completed setup

- [x] Inspect existing instructions, configuration, source, and prototype boundaries.
- [x] Create product.md, architecture.md, and the repository elakar-plan skill.
- [x] Expand AGENTS.md while preserving its exact Expo 57 documentation instruction.
- [x] Link the starter documents from README.md.
- [x] Ask about product, search, platforms, identity, learning, payments, design, backend, delivery, and recovery.
- [x] Record every answer and distinguish open choices from confirmed requirements.
- [x] Validate the skill and local documentation links.

## Immediate next step: connect the existing app incrementally

The owner has already built a substantial part of the React Native interface. Keep the current routes, shared components, assets, and language support as the starting point. Completion below refers to inspected source, not a percentage estimate or a passed device test.

| Frontend area | Reuse | Adapt or add |
| --- | --- | --- |
| Category and listing flow | Existing category cards, mechanic cards, and phone action | Location selection, API results, approved public fields, loading/error/empty states |
| Registration and profile | Existing form/profile layouts | Phone/password auth, stored session, real sign-out, simulated verification, GPS/map pin, saved provider data |
| Lessons, quizzes, badges | Existing navigation and screen layouts | Owner-supplied content, server-validated scoring/awards, persistent progress and simulated payment |
| Shared UI | Components, styling, assets, Bengali/English patterns | Only changes needed for the selected flow and agreed design refinement |

### First work package

1. Run the existing checks and exercise the current screens to record a baseline before application changes. Preserve the owner's unfinished edits.
2. Define the API request/response shapes for registration, sign-in/current provider, simulated verification, and nearby search. Specify public/private data, error responses, and session behavior.
3. Confirm a local PostgreSQL/PostGIS setup, then create the .NET backend foundation under a new backend directory. Establish migrations and demo seed records.
4. Add a small frontend API access layer so screens do not each implement network/configuration/error handling independently.
5. Complete provider registration and discovery eligibility, then connect the existing customer listing flow. Temporary database seed records can help verify the API before registration UI integration is finished.

Keep provider registration and nearby search as the first complete user journey. Backend foundations and frontend preparation can progress within that slice; later features do not have to be finished before this one is integrated.

The first end-to-end acceptance check is: register a provider with a saved map location, complete simulated verification, close the provider app, and find/call that provider from the guest flow within 500 m. Category, badge-count ranking, distance tie-breaking, and private-field exclusions still apply.

### Local setup inspected on 2026-09-10

- .NET SDK 10.0.400 is available.
- Node.js and npm commands are available.
- Docker and psql were not found on PATH. This does not prove that no database is installed or reachable; confirm the local PostGIS approach before installing anything.
- The dependency list currently contains no expo-location package or selected map renderer. Choose version-compatible map/location integration before writing those screens.
- No backend files are present in the inspected repository.

This planning update did not run application checks, install dependencies, or modify application code.

## Proposed implementation sequence

### 1. Establish the backend and stored data

- [ ] Add a .NET 10 Web API without moving the existing Expo source.
- [ ] Choose the data access structure and compatible packages using current official documentation.
- [ ] Add PostgreSQL/PostGIS migrations, configuration examples without secrets, and a clearly labelled demo seed.
- [ ] Define provider accounts/profiles, stored coordinates, verification state, courses/attempts, and distinct earned badges as required by the slices below.

Check: data survives restarts; schema changes can be reproduced; sample data is distinguishable from real user data.

### 2. Provider registration and discovery eligibility

- [ ] Replace demo PIN sign-in with real phone/password authentication and account-owned profile storage.
- [ ] Implement the explicitly simulated phone-verification step and persist its state.
- [ ] Capture GPS location and let the provider confirm/adjust a map pin before saving.
- [ ] Publish only the selected public profile fields and include only demo-verified providers in search.

Affected frontend areas: src/app/auth.tsx, src/app/profile.tsx, src/context/app-context.tsx, shared UI, and translations.

Check: one account cannot edit another provider; saved locations persist; simulated verification is clearly labelled. Password recovery is outside scope.

### 3. Guest nearby search and contact

- [ ] Add category/location search backed by PostGIS with a server-enforced radius of exactly 500 metres.
- [ ] Filter by service and discovery eligibility, then sort by distinct earned badge count descending and distance ascending.
- [ ] Connect the customer flow and replace sample listing data with API results.
- [ ] Allow manual map selection when GPS permission is denied.
- [ ] Keep direct phone contact and show loading, empty, and failed-request states without expanding the radius.

Affected frontend areas: src/app/hire.tsx, src/app/mechanics.tsx, src/data/app-data.ts, shared UI, and translations.

Check: known points inside/outside the 500 m boundary, category filtering, both sorting rules, guest access, private-field exclusion, and discovery while the provider app is closed.

### 4. Learning and badge completion

- [ ] Incorporate the course material supplied by the owner; do not present current samples as final material.
- [ ] Implement lessons and ten-question quizzes with a minimum 8/10 pass.
- [ ] Allow retries after lesson review and validate outcomes for the signed-in provider.
- [ ] Offer a simulated BDT 200 bKash step after passing, then persist one award of the relevant badge.
- [ ] Reflect earned badges in public profiles and search ordering.

Affected frontend areas: lesson, quiz, badge, profile, app-state, and content modules.

Check: failing scores cannot unlock payment/award; a pass requires the demo payment before award; repeated completion does not duplicate badges; state survives sign-out/restart.

### 5. Refine and verify the demo

- [ ] Apply Elakar Technician naming and refine the existing visual system.
- [ ] Preserve Bengali/English behavior and check readability, forms, maps, and error states.
- [ ] Verify the complete flow on Android, iOS, and web.
- [ ] Update the README with actual backend/frontend setup and actual verification results.
- [ ] Choose hosted demonstration and distribution only when the owner decides the relevant constraints.

Run frontend lint, TypeScript checking, and web export for applicable code changes. Add backend build/tests and meaningful feature tests with the implementation. Record checks actually executed; app/device checks are not replaced by a successful web export.

## Open inputs and technical choices

- **Owner input:** Course material has not been supplied yet.
- **Explicitly undecided:** Completion date, hosting budget, and whether the web demo will be public.
- **Technical selection:** Cross-platform map renderer, OSM tile host, and Nominatim hosting. Evaluate compatibility and service terms before integration; no Google Maps.
- **Before distribution:** Decide demo seed location/data, reviewer access, maintenance, and any hosting credentials through the appropriate secure setup.
- **Later feature detail:** Provider profile/location editing and precise course structure can be scoped when their implementation is planned.

These items do not prevent maintaining the documents or planning independent backend work. An open hosting choice is not permission to deploy or purchase a service.

## Documentation verification

- Bundled skill validator passed for elakar-plan.
- Local Markdown links and whitespace checks passed.
- The original Expo 57 instruction remains intact.
- No application code was changed in this documentation task. The pre-existing mechanics.tsx change was left in place.
- No application builds, behavior tests, or device checks were run for this documentation-only work.

## Using the planning skill

Ask Codex: "Use the elakar-plan skill to refine the provider registration and nearby search slice."

The skill reads this plan and the relevant project documents, inspects affected code, and updates the plan. Explicitly request implementation when you want application work to begin. The skill does not add an extra approval requirement to an implementation request.
