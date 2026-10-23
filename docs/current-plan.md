# Current plan: Elakar Technician portfolio demo

Updated 2026-09-26. Status: profile redesign implemented and locally verified alongside the previous location-screen update. Native device validation and distribution remain separate follow-up work.

## Outcome and scope

Extend the existing Expo app into a working provider-registration and guest-discovery demo with .NET 10 and PostGIS. Preserve Bengali/English UI and the current design.

Confirmed behavior: four services, saved provider location, OSM/Nominatim, exactly 500 m, badge-count then nearest ordering, guest browsing/direct calling, provider phone/password accounts, simulated verification, 8/10 quiz pass after lesson review, and simulated BDT 200 bKash per badge.

The owner explicitly requested that course and quiz data stay empty now. Implement the workflow and authoring instructions without inventing content. Hosting, deadline and public access remain undecided.

## Follow-up: reference-inspired profile (2026-09-26)

The approved profile redesign uses a square photo/name/earned-badge summary, an expandable View Full Profile section for existing account details/actions, a read-only Selected Service card, and bordered safety/fundamental badge cards. Original badge PNGs appear in colour when earned; grey SVG variants preserve the supplied shapes and interior details when locked. Unlock enters the existing course flow. Bengali-first/English support, urmi colours, Li Subha headings, real API state and the empty published course catalog remain intact. Ratings, completed-job counts and service changes were explicitly excluded. No dependency, backend contract or database change was needed.

Verification: the overview test failed before implementation. A visual check then caught flat tinting hiding the badge's interior tools; a pixel regression failed against that version and passed with the detail-preserving SVGs. Lint, TypeScript, the 15-route web export and Android/iOS JavaScript exports passed. All 39 profile checks passed at 320, 390 and 1280 px in Bengali/English, as did the 15-check account/discovery journey and the learning suite (38 disposable PostGIS checks plus 3 browser lesson/quiz/payment checks). Read-only review found no actionable issues. Preview screenshots are in `.local/ui-checks/profile-*.png`. Physical Android/iOS rendering and interactions remain unverified. User-owned asset moves and language-button styling were preserved.

## Follow-up: explicit location search (2026-09-26)

The owner replaced debounced typing search with an urmi-colored Search button at the right end of the input. Only that button or keyboard Search sends a request; typing clears/cancels old results without starting another request. Same-query retries are supported. The existing Photon endpoint, GPS/pin selection, bottom Search Technician action, sharp corners and provider forms are unchanged. This supersedes the debounce behavior in the historical update below.

Verification: the no-request-while-typing regression failed against the previous build, then passed after the change. Lint, TypeScript and the 15-route web export passed. The updated 38-check location suite and existing 15-check browser journey passed against an isolated local preview, including Bengali/English layouts, inline button placement, keyboard submission, retries and stale-response cancellation. Physical-device keyboard checks remain outstanding. No backend behavior or dependency changed.

## Previous update: location screen and sharp edges (2026-09-26)

Requested outcome: an edge-to-edge customer map with a floating white location/search/GPS panel, debounced place suggestions, and one bottom Search Technician action opening results. Remove rounded corners throughout the application. Preserve Bengali-first/English support and the existing fixed navigation.

- [x] Reuse the location picker and map bridge in a dedicated customer location route; retain provider form confirmation.
- [x] Add cancelable, debounced suggestions and protect against stale results; select a point before enabling technician search.
- [x] Proxy autocomplete through configurable Photon with cache/request coordination (public Nominatim forbids autocomplete). Keep explicit Nominatim lookup for provider forms.
- [x] Make iframe/WebView fill their containers and keep OSM attribution/controls visible around overlays.
- [x] Remove app-owned corner radii, including embedded map controls.
- [x] Verify frontend/backend builds, API behavior, and browser journeys in both languages, including GPS denial, debounce, selection, next-page/back navigation and small viewport layout.
- [x] Update product, architecture and operation notes with actual verification and remaining device checks.

No new package or paid service is needed. Photon is used to satisfy typing-based suggestions; its host remains server-configurable. Native keyboard, safe-area and GPS behavior still need physical-device verification.

Verification for this update: lint and TypeScript passed; web export produced 15 routes; Android/iOS JavaScript exports passed. The backend built to an isolated `.local` output with zero warnings/errors, and all 38 API checks passed, including the new Photon adapter fixtures. The 15-check account/discovery browser journey and 33 location checks passed in Bengali and English at 390×844 and 320×568. Screenshots are under `.local/ui-checks`. Static-web testing caught and fixed a query-parameter hydration mismatch; screenshot review caught and fixed a pin hidden by the panel on short screens. Read-only code review found no additional issues. A live public Photon Dhaka lookup succeeded outside the network sandbox.

Environment notes: the normal backend build was blocked by the existing running API's locked executable, so no user process was stopped. The existing Expo development server stalled on page responses; final browser journeys used an isolated exported preview on localhost:8082 with a temporary API on localhost:5101. Restart the normal API/Expo sessions to use the new endpoint/routes. No hosting or deployment was performed. Browser viewport checks and JavaScript exports do not establish real iPhone/Android behavior.

## Previous setup record

The previous planning phase inspected the prototype, created the product/architecture documents and elakar-plan skill, preserved the versioned Expo instruction, and recorded the product interview. This implementation read that skill and continued under the owner's explicit request to complete the project.

## Implementation checklist

- [x] Reuse existing routes, shared UI, styling, illustrations, and language context.
- [x] Add .NET 10 API under backend without moving Expo source.
- [x] Add PostGIS schema/migrations and isolated repeatable Windows setup.
- [x] Replace in-memory demo accounts with password hashes and persistent revocable sessions.
- [x] Add simulated verification and server-enforced discovery eligibility.
- [x] Implement GPS, OSM pin selection/confirmation, manual fallback, and explicit Nominatim place search.
- [x] Save/edit provider profiles and locations; add bounded profile-photo upload.
- [x] Query only eligible providers inside 500 m, ordered by distinct badge count then distance.
- [x] Remove sample listings, ratings, job counts and inappropriate public fields.
- [x] Implement server-side lesson progress, score validation and owned attempts.
- [x] Require lesson review before retries and at least 8/10 before simulated payment.
- [x] Award badges transactionally and idempotently; allow unfinished payments to resume.
- [x] Remove sample lesson/question data; publish an empty course catalog and empty UI state.
- [x] Add a blank draft generator, validator and course-authoring guide.
- [x] Document startup, API contracts, native connection configuration and local persistence.

## Acceptance evidence

| Check | Actual result |
| --- | --- |
| .NET 10 build | Passed, zero warnings/errors |
| NuGet vulnerability check | No vulnerable backend packages reported |
| Empty content validator | Passed: 0 courses |
| Expo 57 dependency compatibility | Passed after compatible patch updates |
| npm run lint | Passed |
| TypeScript --noEmit | Passed |
| Expo web export | Passed: 14 static routes |
| PostGIS integration suite | 31 behavioral checks passed |
| Chrome browser journey | 15 checks passed in Bengali and English, including phone-width viewports |
| Native Android/iOS JavaScript export | Passed: both Hermes bundles |
| Browser lessons/quiz/payment against disposable content | Passed: 3 additional checks, including Bengali retry and award |
| Documentation links and dependency lockfile | Passed |
| Explicit live Nominatim lookup | Passed: Dhaka search returned places |
| Git diff whitespace | Passed |

The integration suite creates an isolated database and temporary fixture catalog, then deletes them. It checks the 499.9 m / 500.1 m boundary, exact service/verification filters, private-field exclusions, password/session behavior, unauthorized edits, forged scores, review prerequisites, 8/10 eligibility, payment ownership, distinct awards, sorting, and persistence across API restarts.

Browser checks cover real account creation, explicit pin confirmation, simulated verification, photo upload, editing, reload/session restoration, incorrect password feedback, sign-out, guest discovery with denied GPS and a manual map point, bilingual empty states, and no browser runtime errors. Testing found and fixed a payload collision where the saved-location object overwrote edited profile fields.

The map layout now stays steady when choosing a pin after GPS denial. Automated selection uses the map's visible center after focusing/scrolling the iframe.

## Remaining validation and decisions

- [ ] Test on physical Android and iOS devices: allow/deny GPS, map gestures, photo picker, secure session restoration, direct phone action and network interruptions.
- [ ] Build/sign native distributables on the appropriate platform/toolchain.
- [ ] Owner supplies course material when ready; follow [course-content.md](course-content.md).
- [ ] Owner chooses hosting, budget, deadline, public access and map/geocoding hosts.
- [ ] Address/reevaluate upstream dependency advisories before public distribution.

The native bundles and mobile browser viewport checks do not claim device testing. No public deployment or purchase was performed. The Docker alternative has not been run on this machine.

npm audit reports 14 moderate findings through the existing Expo dependency tree, rooted in [decode-uri-component](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr) and [uuid](https://github.com/advisories/GHSA-w5hq-g745-h8pq). The suggested automatic fixes include incompatible Expo downgrades; those were not applied. The newer decoder is ESM while the current query-string dependency uses CommonJS, so an untested transitive override was not added.

## Local operation and recovery

Use [README.md](../README.md) to start the API/database and app. The current Windows setup keeps its database on port 55432, API on 5080 and Expo web on 8081. It leaves the existing PostgreSQL service unchanged.

Back up the database and uploaded photos. Preserve .local/pgdata and its password file when restarting. Add new migration files for schema changes; do not rewrite already-applied migrations. Keep database credentials out of Expo's public environment variables.

## Continuing with the skill

Ask: “Use elakar-plan to plan and implement the next feature.” Read [product.md](product.md) and [architecture.md](architecture.md) first. The skill does not add a permission gate to an authorized implementation request.
