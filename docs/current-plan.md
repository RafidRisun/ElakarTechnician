# Current plan: Elakar Technician portfolio demo

Updated 2026-09-10. Status: local implementation and automated verification complete. Native device validation and distribution remain separate follow-up work.

## Outcome and scope

Extend the existing Expo app into a working provider-registration and guest-discovery demo with .NET 10 and PostGIS. Preserve Bengali/English UI and the current design.

Confirmed behavior: four services, saved provider location, OSM/Nominatim, exactly 500 m, badge-count then nearest ordering, guest browsing/direct calling, provider phone/password accounts, simulated verification, 8/10 quiz pass after lesson review, and simulated BDT 200 bKash per badge.

The owner explicitly requested that course and quiz data stay empty now. Implement the workflow and authoring instructions without inventing content. Hosting, deadline and public access remain undecided.

## Completed setup record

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
