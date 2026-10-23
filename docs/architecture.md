# Elakar Technician architecture

Updated 2026-09-26. The Expo prototype is connected to a .NET 10 API and PostgreSQL/PostGIS. Hosting remains undecided.

## Structure

    Expo Router screens (Android / iOS / web)
        +-- shared UI and twrnc styling
        +-- Bengali / English language context
        +-- API client and provider context
        +-- Expo Location and ImagePicker
        +-- iframe / WebView --> backend-served Leaflet + OSM
        +-- .NET 10 API
              +-- Npgsql --> PostgreSQL 18 + PostGIS 3.6
              +-- cached, coordinated Nominatim proxy
              +-- cached Photon place suggestions
              +-- backend-only course catalog
              +-- uploaded profile photos

Frontend source stays in src. The API is alongside it under backend/ElakarTechnician.Api. Opening this repository gives Codex access to both; a separate task/directory is unnecessary.

| Concern | Implementation |
| --- | --- |
| Screens/navigation | src/app and Expo Router |
| Shared UI | src/components/app-ui.tsx; shared AppText/AppTextInput, HeadingText, colors and illustrations |
| Fonts | src/constants/fonts.ts; local Li Subha Letterpress and Averia Serif Libre assets, loaded by the root layout |
| Translations | src/i18n/translations.ts and features.ts |
| API/session transport | src/lib/api.ts |
| Account state | src/context/app-context.tsx |
| Async screen loading | src/hooks/use-api-resource.ts and use-course.ts |
| Map selection | location-picker.tsx, map-frame.tsx, map-frame.web.tsx |
| API startup | backend/ElakarTechnician.Api/Program.cs |
| Auth/profile | AuthEndpoints.cs and SessionService.cs |
| Storage/search | Database.cs and Sql/001_initial.sql |
| Lessons/quiz/awards | CourseCatalog.cs and LearningEndpoints.cs |
| Nominatim | Geocoder.cs |
| Submitted place search | use-place-suggestions.ts and PlaceSuggestions.cs |
| Shared map | wwwroot/map.html, map.js, vendored Leaflet 1.9.4 |
| Course input | Content/courses.json, intentionally empty |

Npgsql is the added backend package. Parameterized SQL makes spatial semantics and transactions explicit; no ORM or Redis is needed. Expo dependencies provide GPS, SecureStore, photo selection, and the native WebView. Leaflet is served locally with its license instead of fetching JavaScript from a CDN.

## Typography

The root layout loads the local font assets with `useFonts`, including in Expo Go, before rendering the app. Bengali remains the default language. `HeadingText` retains Li Subha Letterpress for Bengali headings. In English, `AppText` uses Averia Serif Libre when the resolved text color is `colors.urmi`, choosing the bundled bold face for weights 600 and above (or `bold`), otherwise regular. The face itself carries its weight, so the style is normalized to `normal` to avoid native font substitution. Other English text and `AppTextInput` use Arial on iOS and an Arial-first web font stack; Android uses system `sans-serif` until a licensed Arial asset is supplied. Bengali body text keeps its existing system fallback. The language toggle specifies its label's language rather than the active page language.

Use the shared text/input components for new app UI; React Native does not inherit font styles from a parent View. Averia files and their SIL Open Font License are stored in `assets/fonts/AveriaSerifLibre`. The embedded map sets its document language and applies an Arial-first stack to its own English hint/error text. External place/tile labels and browser/OS-owned controls retain their own typography.

## Work onboarding

`/work`, `/work/nearby`, and `/work/badges` render steps 0–2 of `src/components/work-onboarding.tsx`. Each has its own stack entry for app/browser/device back. They use the same fixed `TopNavigation` as other screens: back button and language toggle, with no title, pattern, or onboarding-specific sizing. With navigation history, back returns to the preceding screen; fresh direct links use the standard `/choose` fallback. The shared screen scrolls on short/enlarged-text layouts. The final action is disabled while the account context is loading, then opens `/auth` for guests or `/profile` for providers. No API contract or persisted onboarding flag is added.

The supplied PNGs in `assets/images/onboarding` are unchanged; photo banners use cover sizing and the badge illustration uses contain. No patterned background is rendered. Titles/descriptions and accessible next labels live in `src/i18n/translations.ts`. Onboarding descriptions use a local native text style for Arial/system sans-serif in English. Shared `app-ui.tsx` has no onboarding-specific exports, font overrides, navigation props, or styling; the earlier shared typography rules remain intact.

## Accounts and public data

Phone/password sign-in uses normalized Bangladesh mobile numbers. ASP.NET Core Identity hashes passwords. Sessions use random opaque tokens, stored as SHA-256 hashes, with 30-day expiry. Web uses an HttpOnly SameSite=Lax cookie; native uses Expo SecureStore.

### Provider registration screens

`/auth`, `/auth/service`, `/auth/location`, and `/auth/photo` form a nested stack under `src/app/auth/_layout.tsx`. `SignupProvider` owns only the in-memory draft; neither credentials nor photo data enter URLs or persistent storage. The standard root header stays fixed, with no auth-specific changes to `app-ui.tsx`. The active signup/sign-in tab uses urmi with white text. Sign-in remains one phone/password form.

Credentials are validated before advancing, including confirmation equality and existing API name/phone/password bounds. The service screen reuses `Card` with an optional press callback/selection state. The full-screen `LocationPicker` accepts optional panel content, a disabled-continuation flag and selection hint. Signup shows a read-only detected area using `useLocationArea`: GPS/search-result/pin selection calls the existing `/geocode?latitude=…&longitude=…&language=…` reverse endpoint. Pin changes are coalesced for 350 ms, old requests are aborted, and results are tied to the current coordinates/language/retry identity. Continue stays disabled while unresolved; failures and empty results offer Retry. Area text is bounded to the API's 160-character limit. Only the name is used from reverse results, never the nearby feature's coordinates; Continue saves the original selected pin and its matching area together. Language changes refresh the area name. The hook mounts only inside the focused signup guard. Customer location and profile editing retain their existing defaults, including the editable area on profile. Explicit submitted place search uses the same Photon endpoint as the customer map; there is no typing-triggered request.

The final photo screen registers on Create profile or Skip. `profile-photo.ts` shares ImagePicker selection, decoded-size/JPEG/PNG validation and `/me/photo` upload with profile editing. Upload occurs only after registration; a remembered created-account state prevents duplicate registration on upload retry. Users can skip after upload failure. Credentials are cleared after registration, all draft state is cleared on completion, and expired photo-upload sessions offer a fresh sign-in. Re-entry/deep links without a valid draft return to the first required step; reloads discard unfinished drafts. Only the focused stack screen may redirect. Submission locks block repeated requests and back navigation while saving.

The final request coordinator, immutable submitted draft, synchronous request lock, saving/error/completion state, and created-account flag all belong to `SignupProvider`, not a screen. Native removal prevention supplements guards: browser Back can bypass it, so earlier steps redirect to the locked photo screen during saving and cannot edit the draft. Returning to photo reuses the same in-flight request. After account creation, unfinished photo upload remains retryable/skippable instead of returning to registration fields.

On the tested Expo 57 web build, browser Forward rebuilds the route tree and discards its in-memory contexts; guards safely restart signup at the credentials step. Normal app/browser Back retains entered values. No password persistence was added to work around this behavior.

No API/schema/dependency changes were needed. The two existing HTTP writes are not transactional: if the registration response itself is lost after the server commits, a retry can report an existing phone number, and the user must sign in. No automatic retry or claim of server-side registration idempotency is made.

The API scopes profile, progress, attempt, and payment operations to the authenticated provider. Client IDs cannot choose an account to edit. CORS, a custom client header and rate limits protect browser/auth operations.

Simulated verification is a separate persisted flag. It does not send SMS or prove phone ownership. Recovery is outside this milestone.

Public search returns ID, name, service, phone, photo URL, approximate area, and earned badges. Exact coordinates are private to the account owner. Home address, birth date, gender, sample ratings, and job counts are not collected/displayed in this flow.

The private `/profile` overview uses `profile-overview.tsx` for the photo/name/earned-badge summary, read-only service card and badge cards. View Full Profile expands the existing phone, simulated verification, editing, photo upload, badge management, guest discovery and sign-out controls on the same screen. Award state still comes from the authenticated API profile; Unlock routes to `/badge-intro` without awarding anything locally. `badge-artwork.tsx` uses the supplied PNGs when earned and colour-only `*-locked.svg` variants when locked, preserving the interior details that a flat image tint would hide. Keep these variants in sync if the source badge artwork changes. No API or database contract changed.

## Location and discovery

Locations use geography(Point,4326) with a GiST index. Provider forms retain GPS/explicit place search and a confirmed, adjustable saved pin. Customers go from `/hire` to `/location`, with a map filling the viewport beneath fixed navigation, a floating white search/GPS panel, and one bottom Search [Category] action. The route passes a localized `continueLabel` to `LocationPicker` using the `findCategory` translation and existing category names. Choosing a suggestion, GPS point, or map pin immediately selects the customer point; no separate confirmation is needed. The action opens `/mechanics` with validated coordinates. Back/change-location retains the pin. Merely opening the default map viewport does not select a location.

ST_DWithin enforces exactly 500 metres. Service and simulated verification filter the query. Ordering is distinct earned badges descending, geographic distance ascending, then ID. Pages contain 20 records. Longitude is the first ST_MakePoint argument. No online-presence condition is used.

Nominatim searches addresses, not the provider database. Explicit profile-form place searches and signup's selected-coordinate reverse lookups issue requests; typing alone does not. Reverse lookups use neighborhood-level zoom 14 and may return the nearest mapped area rather than an exact address. Results are cached for 24 hours; one singleton serializes request starts at least 1.1 seconds apart. Coordination is per API instance; hosting multiple instances requires shared coordination or a different service.

Customer place search uses the existing Photon proxy. The inline Search button or keyboard Search submits at least three characters; typing alone never starts a request. Editing, GPS and pin selection cancel pending requests and clear stale results. Each submission can retry the same query. The submitted language is retained for that request; toggling the UI language does not start another search. Photon requests are cached for 24 hours and coordinated at least 1.1 seconds apart per API instance. English requests use `lang=en`; Bengali uses Photon's default/local place names because the public instance does not support `lang=bn`. Place names may still appear in English where no local name is available. Network failures leave GPS/manual pin selection available; customer place search never falls back to Nominatim.

OSM tiles have attribution and ordinary browser caching. Tile, geocoding and suggestion hosts are configurable on the server. The public Photon demo permits moderate use but has no uptime guarantee; select an appropriate/self-hosted service before scaling. No offline tile download, prefetch, or Google Maps is implemented. Full-screen overlays leave zoom controls and attribution above the bottom action. App-owned controls, cards, photos, badges, progress bars and Leaflet UI use sharp corners, except for the language button (6 px radius) and circular map marker. The marker's scoped CSS overrides the map's blanket sharp-corner rule; the geographic 500 m circle also remains a circle.

## Learning and simulated payment

The owner explicitly requested an empty course/quiz catalog. The app shows a coming-soon state. No curriculum or answer keys are shipped. A draft generator creates blank placeholders only when invoked.

Courses have badge/service keys, bilingual lessons, and exactly ten questions. Validation runs at startup or content:validate. Content hashes identify revisions, so changed material starts fresh review progress.

Lessons must be reviewed in order. The API calculates scores without sending answer keys. At least 8/10 passes. Each submission resets review progress; retries require another review.

A passing owned attempt permits a labelled BDT 200 bKash simulation. It collects no financial credentials and makes no bKash API call. A transaction locks the account/attempt and inserts one unique provider/badge award. Repeated requests cannot duplicate it. Pending passing attempts can be resumed from Your badges.

## Runtime and operations

The Windows bootstrap creates .local/pgsql and .local/pgdata on port 55432 without changing the existing PostgreSQL service. Credentials are generated locally and ignored. A Docker alternative is provided but untested on this computer.

SQL migrations run transactionally under an advisory lock and are recorded in schema_migrations. Add subsequent migration files instead of changing an applied migration.

Back up the database and wwwroot/uploads. Generated runtime data, secrets, photos, bin/obj and exports are Git-ignored. The backend-only course catalog is intentionally source-controlled.

Deployment needs HTTPS, cookie-compatible frontend/API origins, matching CORS, selected map/geocoding hosts, backups and device validation. Budget, date and public access remain owner decisions.

## Verification and decisions

[Current-plan.md](current-plan.md) records actual results. Real PostGIS tests cover boundaries, ranking, ownership, authentication, score manipulation, review prerequisites, idempotent awards and persistence. Temporary test courses/database are separate from the demo.

Playwright checks both languages and the browser journey. A mobile browser viewport and native JavaScript export do not establish physical Android/iOS behavior.

All owner answers remain in [product.md](product.md): saved locations, PostGIS, fixed 500 m, badge/nearest ordering, guest access, provider phone/password accounts, simulated verification and simulated BDT 200 badge award after 8/10.

## References

- [Expo 57](https://docs.expo.dev/versions/v57.0.0/)
- [Npgsql](https://www.npgsql.org/doc/basic-usage.html)
- [PostGIS ST_DWithin](https://postgis.net/docs/ST_DWithin.html)
- [Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html)
- [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)
- [Photon search-as-you-type service and public demo policy](https://github.com/komoot/photon)
- [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/)
- [Official PostGIS Windows releases](https://postgis.net/documentation/getting_started/install_windows/released_versions/)
