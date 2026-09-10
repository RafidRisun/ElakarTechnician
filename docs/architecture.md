# Elakar Technician architecture

Status: Existing implementation documented. .NET 10 Web API, PostgreSQL/PostGIS, and OSM/Nominatim selected; hosting and remaining details open.

Last updated: 2026-09-10.

## Existing implementation

The inspected repository contains an Expo frontend. No backend service, database migrations, real authentication provider, or payment integration was found in the inspected application files.

    Expo Router screens
        |-- Shared UI and twrnc styles
        |-- Bengali / English language context
        |-- Bundled sample mechanic and lesson data
        |-- React context for in-memory profile and badges
        `-- Phone contact action --> device dialer

| Concern | Current implementation | Source |
| --- | --- | --- |
| Runtime | Expo ~57.0.20, React 19.2.3, React Native 0.86.3 | [package.json](../package.json) |
| Language | TypeScript with strict mode | [tsconfig.json](../tsconfig.json) |
| Navigation | Expo Router; screens under src/app | [Root layout](../src/app/_layout.tsx) |
| Shared UI | Shared components/colors and twrnc styles | [Shared UI](../src/components/app-ui.tsx) |
| Localization | Language context, translations, bilingual data fields | [Language context](../src/context/i18n-context.tsx), [translations](../src/i18n/translations.ts) |
| Listings/lessons | Local data and bundled images | [App data](../src/data/app-data.ts) |
| Profile/badges | React useState in context | [App context](../src/context/app-context.tsx) |
| Web output | Static Expo web export | [app.json](../app.json) |

## Prototype boundaries

- The sign-in form checks for a phone value and a four-digit PIN but does not authenticate the PIN against an account. Registration does not persist the PIN.
- Profile and unlocked badge state reset when application state is recreated. Registration does not currently create a shared database listing.
- The mechanic screen reads category-specific sample records. Area labels are not a geographic search implementation, and the current Mechanic type has no coordinates.
- Quiz scoring is client-side. Badge completion takes a score from route parameters, and the unlock has no enforced pass threshold or verified payment.
- The bKash button updates local badge state rather than requesting or verifying a transaction.
- Listing ratings, job counts, and badges are sample values.

These are source-inspection findings. No runtime or device checks were performed for this documentation task.

## Target search architecture

**Confirmed 2026-09-10:** Use PostgreSQL with PostGIS for location search. Save a provider's searchable location during registration. Search must not require the provider app to remain online. Do not limit the product to a fixed launch area.

**Proposed structure:**

    Provider app --> registration API --> PostgreSQL + PostGIS
                                             ^
                                             |
    Customer app --> nearby-search API ------+
         |
         `-- selected provider phone number --> device dialer

The backend framework is .NET 10 Web API. One API with clear feature boundaries is the proposed structure; hosting and the exact data access organization remain undecided. The frontend should call the API; private database credentials belong on the server.

## Map and geocoding decisions

**Confirmed 2026-09-10:** Support Android, iOS, and web. Use OpenStreetMap with Nominatim, not Google Maps. Providers start with GPS and confirm or adjust a map pin before registration saves the location. Customer search is fixed at exactly 500 metres; do not expand the radius or expose a radius selector. If GPS is denied, use manual map selection. Customers browse as guests; providers have real phone/password accounts. They become discoverable after a clearly labelled simulated phone-verification step. This demo state is not proof of phone ownership. Primary sort is earned badge count descending. When badge counts tie, nearest distance comes first.

OpenStreetMap supplies map data, Nominatim resolves addresses/coordinates, and PostGIS queries our registered providers. Nominatim is not the database of service providers. The API framework is .NET 10 Web API. The map renderer, tile host, and geocoding host are not selected yet.

**Proposed integration:** Use a map renderer compatible with the chosen OSM tile service on all three platforms. Save the confirmed coordinates independently of whether an optional address lookup succeeds. Trigger geocoding on an explicit search/confirmation, not on every keystroke or continuous pin movement.

If the public Nominatim endpoint is selected, its policy caps aggregate application traffic at 1 request/second, prohibits autocomplete, requires identification and attribution, and requires that the endpoint can be changed without an app release. Plan request coordination and caching; do not treat it as an unlimited API. A self-hosted or third-party Nominatim service has its own hosting/usage terms. The hosting choice remains open.

If standard public OSM tiles are selected, display attribution, identify requests appropriately, respect cache headers, and do not prefetch/offline-download map regions. Select the actual host after considering demo usage and platform support. See the official policies in References.

## Location and search design

Confirmed behavior:

- The provider search position is a stored registration location, not a live presence feed.
- Customer nearby search uses that stored point, the customer's GPS or manually selected search position, and a fixed 500 m radius.
- Closing the provider app does not remove an otherwise eligible provider from search.
- Include a provider only after they have completed the demo phone-verification step. Verification status is separate from online presence and must be labelled as simulated.
- Customer search is not restricted to a hardcoded city or neighborhood.

Proposed implementation considerations:

- A provider record needs a stable ID, service category, contact fields, an owning account, and a searchable geographic point.
- Public profile fields are name, service, phone, photo, approximate area, and badges. Do not expose home address, date of birth, or gender. Keep the exact stored coordinate internal to search unless a later product decision explicitly needs it publicly.
- Rank eligible providers inside 500 m by the number of distinct earned badges, descending. Use distance ascending to break badge-count ties.
- For meter-based searches over latitude/longitude, consider a PostGIS geography point with SRID 4326 and a suitable spatial index. Verify the representation and query before adoption.
- Keep longitude/latitude ordering and distance units explicit. Test radius boundaries and ordering against known points.
- Bound and paginate results inside the fixed 500 m radius; show a useful no-results state without widening it.
- Clarify how providers update a changed workshop/service location.
- Real-time online status is not needed for this search requirement.

The owner will provide course material (P09). Password recovery is outside the milestone (P15), and nearest distance is the confirmed badge-count tie-breaker (P16). See [product.md](product.md).

## Technology decisions

| Topic | Direction | State |
| --- | --- | --- |
| Frontend | Retain the existing Expo 57 application | Existing implementation; proposed continuation |
| Spatial database | PostgreSQL with PostGIS | Confirmed 2026-09-10 |
| Provider presence | Search saved locations without requiring providers online | Confirmed 2026-09-10 |
| Backend API | .NET 10 Web API | Confirmed 2026-09-10 |
| Authentication | Guest customers; provider phone/password accounts; simulated phone verification before discovery | Confirmed; recovery outside milestone |
| Maps/geocoding | OpenStreetMap and Nominatim; no Google Maps | Confirmed; renderer/hosts open |
| Learning/badges | Owner supplies content; working lessons/quiz, pass at 8/10, retries after review | Confirmed; material pending |
| Payments | Simulated BDT 200 bKash per badge after passing, then award badge | Confirmed 2026-09-10 |
| Cache | Begin with measured database queries; no initial Redis requirement | Recommendation |
| Platforms | Android, iOS, and web | Confirmed 2026-09-10 |
| Search radius | Fixed 500 metres; manual map fallback when GPS is denied | Confirmed 2026-09-10 |
| Hosting | Date, monthly budget, and public web-demo access explicitly undecided | Open; owner confirmed undecided |

The owner explicitly selected .NET 10 Web API. The PDF's hosting estimates are not accepted requirements. Npgsql is a candidate for mapping .NET spatial types to PostGIS. Its default geometry mapping must not be mistaken for meter-based geography semantics.

## Integration and release considerations

Apply these when the relevant feature is selected:

- Enforce provider account ownership and discovery eligibility on the server. Implement real password authentication with password hashes, distinct from the simulated phone-verification flow.
- Persist quiz attempts and badge state for real provider accounts. Check the 8/10 pass requirement before offering simulated payment, then persist the badge after demo payment completion. Do not trust a route score parameter as evidence of passing.
- A phone-verification simulation must remain visibly identified as a demo; it cannot establish real phone ownership or secure phone-based account recovery.
- Use a public listing response containing only the chosen public fields; keep private account/profile data separate.
- The selected payment is simulated. Keep it separate from any real bKash integration and label it clearly; repeated demo completion should not create duplicate badge awards.
- Add database migrations and define reset/seed behavior for the portfolio demonstration.
- Choose error reporting, backup/restore, and rollback appropriate to the eventual hosting and data.

## Verification available today

The README documents lint, TypeScript checking, and web export. package.json has no automated test script. These checks do not verify location permission, geospatial correctness, registration persistence, authentication, or payment.

For the search slice, plan tests for category filtering, known coordinate distances, saved-location persistence, simulated-verification eligibility, badge-count ranking, and discovery when the provider app is closed. Include Android, iOS, and browser checks for GPS permission, pin placement, visible attribution, 500 m boundary behavior, and usable no-results states. Tests must not bulk-query public map/geocoding services.

## Decision history

- **2026-09-10 — PostGIS and stored provider locations.** Owner requested geolocation search without a fixed launch area, with provider positions saved during registration and no requirement to remain online. Consequence: location search is a database query; live tracking/presence infrastructure is not required.

- **2026-09-10 — Platforms and map workflow.** Owner selected Android/iOS/web, OpenStreetMap and Nominatim without Google Maps, GPS with pin adjustment at registration, and a 500 m customer search radius. Map/geocoding hosting remains open; subsequent decisions below finalize ranking.
- **2026-09-10 — Search and accounts.** Owner confirmed a fixed 500 m radius, manual map selection when customer GPS permission is denied, guest customers, and real provider accounts. No automatic radius expansion or customer login gate.
- **2026-09-10 — Provider identity.** Owner selected phone/password authentication and a clearly labelled simulated phone-verification step before discovery. The accounts are real; proof of phone ownership is simulated.
- **2026-09-10 — Learning and badge award.** Owner selected working lessons/quiz, a minimum 8/10 pass, retries after reviewing lessons, and simulated bKash payment after passing before awarding the badge.

- **2026-09-10 — Backend and presentation.** Owner selected .NET 10 Web API and the public name Elakar Technician with refinement of the current design. Public provider fields are name, service, phone, photo, approximate area, and badges. More earned badges rank first among eligible nearby providers.

- **2026-09-10 — Course input and demo pricing.** Owner will provide course material and confirmed BDT 200 per simulated badge payment. Completion date, hosting budget, and public web access are explicitly undecided.

- **2026-09-10 — Final behavior details.** Owner selected nearest distance to break earned-badge-count ties and excluded password recovery from this milestone.

Record later accepted choices here with the reason and practical consequences. Create separate decision files only if this section becomes difficult to maintain.

## References

- [Exact Expo 57 documentation](https://docs.expo.dev/versions/v57.0.0/)
- [.NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy)
- [Npgsql spatial mapping](https://www.npgsql.org/efcore/mapping/nts.html)
- [PostGIS distance filtering](https://postgis.net/docs/ST_DWithin.html)
- [Nominatim API overview](https://nominatim.org/release-docs/latest/api/Overview/)
- [Public Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)
- [Public OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/)

References informed the draft on 2026-09-10. Verify relevant versioned documentation when implementing a selected integration.
