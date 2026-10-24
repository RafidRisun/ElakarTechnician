# Elakar Technician — developer hand-off

Prepared **24 October 2026 (Asia/Dhaka)**. This is a local portfolio/demo application, not a deployed production service.

**SDK 58 workspace addendum (24 October 2026):** The local checkout now uses Expo 58.0.19, React Native 0.88 and React 19.3 for the owner's installed Expo Go. This migration is uncommitted and is not included in the original ZIP or remote baseline described below. The SDK 57 setup/resume text below describes that original package; use current [AGENTS.md](AGENTS.md), [README.md](README.md) and [current-plan.md](docs/current-plan.md) for current instructions and actual upgrade verification.

## 1. What you are receiving

**Private-details workspace addendum (24 October 2026):** The owner subsequently requested present/permanent addresses, optional workshop address, gender and DOB, selected a new signup step plus private profile editing, and authorized deleting previous local users. The current uncommitted checkout has five signup screens and nullable additive migration 002. Four details are required by default; workshop is optional. All five stay private. The one-time local reset removed 3 users and related data/photos; migrations never reset accounts. Current verification is 117 API and 376 browser checks plus lint/types/web/native exports, with independent reviews finding no actionable issues. Main API/SDK 58 Expo Go remain on 5080/8081. Use the current product/API/verification documents; the original package's four-screen descriptions below are historical.

- Expo 57 / React Native / TypeScript app for Android, iOS and web; styling uses twrnc.
- .NET 10 API, PostgreSQL/PostGIS schema, Windows setup scripts, browser/API tests, and existing design assets.
- Product decisions, architecture, API contract, course-authoring instructions and this guide.
- Source baseline: branch `complete_simulation`, commit `d8da9b51eab69b2ddabdbbb78ff3ef2b030dcd7e` (`sign up separated into 4 sections`). The working tree was clean before preparing this hand-off. This package adds documentation only; no application behavior was changed during packaging.

The ZIP contains the tracked source snapshot plus the hand-off documentation updates and `HANDOFF-MANIFEST.json` with per-file SHA-256 hashes. Its adjacent `.sha256` file checks the ZIP itself. Extract it and start with `ElakarTechnician/HANDOFF.md`.

Excluded: Git history, installed dependencies, `.env`, local configuration/secrets, database files, uploaded customer/provider photos, test screenshots/logs, generated builds and native signing credentials. Existing tracked design/reference assets and bundled license files are included. This is a source hand-off, **not a database backup or installable mobile release**. A fresh setup starts without provider records.

Read in this order: [README/setup](README.md), [product decisions](docs/product.md), [architecture](docs/architecture.md), [API contract](docs/api.md), [verification/history](docs/current-plan.md). Historical plans include superseded proposals and former uncommitted-work notes; the latest confirmed behavior below takes precedence over those historical descriptions.

## 2. Current product behavior

**Customers:** no login. Choose Electrician, Fridge Mechanic, TV Mechanic or AC Mechanic, select a location, then tap the category-specific search button. Results contain eligible providers within exactly **500 m**, ordered by earned badge count, then nearest distance. Providers remain discoverable while signed out/offline. Calls open the device's phone handler; there is no booking workflow.

**Providers:** Work opens three onboarding screens, then registration or the existing profile. Sign-up uses four separate screens:

1. Name, Bangladesh mobile number, password and confirmation. Active Sign up/Sign in tab is blue; sign-in remains phone/password only.
2. A vertical list of the four services.
3. Full-screen map with GPS, explicit place search and adjustable pin. The approximate area is detected automatically and displayed as read-only text. Lookup failure/empty results offer Retry or a different pin. Continue requires an area matched to the selected coordinates.
4. Optional JPEG/PNG profile photo, maximum decoded size 3 MB; Skip is available. Account creation occurs here. Failed photo upload can be retried or skipped without registering another account.

**Profile:** photo/name/badges, expandable account controls, selected service and locked/earned badge cards using supplied artwork. The profile editor still permits manual approximate-area edits; automatic area detection applies to signup. Service changes, sample ratings and completed-job counts are not implemented.

**Real persistence:** accounts, hashed passwords, sessions, profile photos, saved coordinates, lesson progress, attempts and badge awards use the API/database. Web sessions use HttpOnly cookies; native sessions use SecureStore.

**Intentionally simulated/empty:** phone verification sends no SMS and does not prove phone ownership. It must be completed for discovery eligibility. Badge payments simulate BDT 200 bKash; no money or financial credentials are collected. The published course catalog is `[]` by owner decision. Learning displays a coming-soon state until owner-supplied content is added. Do not invent sample courses, providers or awards.

The implemented learning workflow requires lesson review, a server-scored ten-question quiz with at least 8/10, then simulated payment. Failed attempts require lesson review again. Award writes are transactional/idempotent. See [course authoring](docs/course-content.md).

## 3. Run locally

Use the repository/extracted package root as the working directory. Prerequisites: .NET 10 SDK, a Node version supported by `package.json` (`^22.13.0 || >=24.3.0`), Python 3.10+, and PostgreSQL 18 binaries for the Windows bootstrap. Node 24 LTS is the documented development choice; the previously installed system Node 22.12 is too old.

Terminal 1:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1
```

Terminal 2:

```powershell
npm ci
npm run web
```

The bootstrap creates/reuses an isolated PostgreSQL instance on `127.0.0.1:55432`, adds PostGIS and generates private local credentials. It does not replace the existing PostgreSQL service on 5432. Set `ELAKAR_POSTGRES_HOME` if PostgreSQL 18 is not in its expected Windows location. First setup requires network access for the PostGIS download. See [README](README.md) for Docker/manual alternatives; the Docker alternative has not been tested here.

Open the web app at `http://localhost:8081` and API health at `http://localhost:5080/api/health`. With the empty catalog, health should report `status: ok`, `demo: true`, `courseCount: 0`. No seeded provider credentials are supplied; register through Work.

For an actual phone using Expo Go, use the PC's current LAN IP, **not localhost**. Stop conflicting sessions in their own terminals before replacements. The README's older IP is an example, not a guaranteed current address.

```powershell
# Terminal 1: database, then LAN-accessible API
powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1 -DatabaseOnly
dotnet run --project backend/ElakarTechnician.Api -- --urls http://0.0.0.0:5080
```

```powershell
# Terminal 2: replace the placeholder with the active PC IPv4 from ipconfig
$env:EXPO_PUBLIC_API_URL = 'http://<PC-LAN-IP>:5080'
npx expo start --go --lan --port 8081 --clear
```

Keep PC/phone on the same network, allow private-network firewall access to API/Expo, verify the API health URL in the phone browser, and scan Expo's QR code. Expo Go must support this project's SDK. A tunnel for Expo does not automatically expose the separate API. Restart Expo after changing `EXPO_PUBLIC_API_URL`.

Stop API/Expo with Ctrl+C. Stop the isolated DB with `powershell -ExecutionPolicy Bypass -File scripts/stop-local-db.ps1`. Do not delete `.local/pgdata` or `.local/db-password.txt` to restart. Back up the database and `backend/ElakarTechnician.Api/wwwroot/uploads` separately if preserving existing records; neither is in this package.

## 4. Where to change things

| Concern | File / directory |
| --- | --- |
| Routes and fixed main navigation | [src/app](src/app), [root layout](src/app/_layout.tsx), [shared UI](src/components/app-ui.tsx) |
| Shared colors, text, buttons, inputs | [app-ui.tsx](src/components/app-ui.tsx); `colors.urmi` is `#265F8A` |
| Ordinary UI translations | [translations.ts](src/i18n/translations.ts), [features.ts](src/i18n/features.ts), [language context](src/context/i18n-context.tsx) |
| Category/badge metadata and descriptions | [app-data.ts](src/data/app-data.ts) |
| Font assets and registered names | [fonts.ts](src/constants/fonts.ts), [assets/fonts](assets/fonts) |
| Work onboarding layout / supplied images | [work-onboarding.tsx](src/components/work-onboarding.tsx), [onboarding assets](assets/images/onboarding) |
| Signup state, validation and submission lock | [signup-context.tsx](src/context/signup-context.tsx), [signup guards](src/components/signup-step.tsx), [auth routes](src/app/auth) |
| Automatic signup area lookup | [use-location-area.ts](src/hooks/use-location-area.ts), [auth location screen](src/app/auth/location.tsx) |
| Map picker / native and web wrappers | [location-picker.tsx](src/components/location-picker.tsx), [map-frame.tsx](src/components/map-frame.tsx), [map-frame.web.tsx](src/components/map-frame.web.tsx) |
| Embedded map and reverse/place services | [backend wwwroot](backend/ElakarTechnician.Api/wwwroot), [Geocoder.cs](backend/ElakarTechnician.Api/Geocoder.cs), [PlaceSuggestions.cs](backend/ElakarTechnician.Api/PlaceSuggestions.cs) |
| Profile and badge artwork | [profile-overview.tsx](src/components/profile-overview.tsx), [badge-artwork.tsx](src/components/badge-artwork.tsx), [badge assets](assets/images/badges) |
| API transport and account session state | [api.ts](src/lib/api.ts), [app-context.tsx](src/context/app-context.tsx) |
| Backend endpoints/storage/migrations | [backend project](backend/ElakarTechnician.Api), [API contract](docs/api.md) |
| Course content (backend only) | [courses.json](backend/ElakarTechnician.Api/Content/courses.json), [authoring guide](docs/course-content.md) |

Text changes: update matching Bengali/English keys in the appropriate translation file, then render with `t(...)`. Category descriptions use `description`/`descriptionBn` in app-data. Error messages are paired in features. Keep course answers on the backend, never in frontend assets or `wwwroot`.

Bengali remains default. Bengali headings use Li Subha Letterpress. English urmi text uses Averia Serif Libre; other English text uses Arial where available, with Android system sans-serif fallback. Blue onboarding descriptions intentionally use a component-local Arial/system style. Use shared `HeadingText`, `AppText`, `AppTextInput`/`Field`. Do not add onboarding-specific behavior to shared app-ui. Keep the plain white design, fixed navigation, existing sharp edges and deliberate rounded exceptions (language button, circular map pin and onboarding arrows).

Important invariants:

- Signup drafts/passwords are memory-only, never route parameters or browser storage. Keep final submission locking in the provider, not a screen that browser Back can unmount.
- Reverse lookup must retain original selected coordinates; nearby OSM feature coordinates are not a replacement. Old responses must not enable Continue for a newer pin/language.
- Text entry alone does not search. Submitted full-screen searches use Photon; profile's explicit search and signup's coordinate-to-area lookup use Nominatim. Preserve attribution, caching, request coordination and configurable hosts.
- Add new SQL migration files; do not rewrite an already-applied migration. Preserve server-side ownership checks, scoring and fixed-radius enforcement.
- Read [AGENTS.md](AGENTS.md) and the exact Expo 57 docs before code changes. Accepted product decisions outrank old mockups/proposals.

## 5. Verification record and next checks

The following are **prior recorded results**, not reruns performed while packaging. See [current-plan.md](docs/current-plan.md) for chronology and qualifications.

| Most recent relevant work | Recorded result |
| --- | --- |
| Automatic signup area | 109 auth + 54 location + 22 typography + 15 persisted-account/discovery browser checks passed (200 total) |
| Same update | Lint, TypeScript, 20-route web export, Android/iOS JavaScript exports and focused review passed; live Bengali reverse lookup succeeded |
| Earlier four-screen signup | 295 browser checks, including 90 onboarding and 39 profile checks, passed before the area follow-up |
| Earlier backend/location implementation | Isolated backend build and 38 API integration checks passed |

Do not add these totals together as one fresh suite. Reverse-geocoding browser cases use fixtures; the real account journey persists test records and then cleans up only its own fixtures. Original local screenshots/logs are excluded from the package. Native JavaScript exports are not signed apps or proof of physical-device behavior.

After setup, run from the project root:

```powershell
npm run lint
npm run typecheck
npm run export:web
npm run export:native
npm run backend:build
npm run content:validate
npm run test:api
npm run test:auth
npm run test:location
npm run test:profile
npm run test:fonts
npm run test:onboarding
npm run test:web
```

API tests depend on the isolated local DB setup and use disposable databases. Browser tests expect Chrome, a running frontend/API and the local demo environment; `ELAKAR_BROWSER_CHANNEL=msedge` selects Edge and `ELAKAR_WEB_URL` selects another local frontend. `test:learning` additionally exercises temporary test-course UI without populating the published catalog. See the README for locked Windows API-output workarounds. Never point fixture-creating tests at production.

Manual acceptance on actual Android/iOS: both languages; allow/deny GPS; pin movement; detected area/retry; back navigation; optional photo/permissions; session restoration; sign-out; simulated verification; guest discovery within 500 m; direct dialer action; short screens, large text, keyboard and slow/offline responses.

## 6. Known limitations and open decisions

- **Not production-ready:** physical device validation, signed builds, HTTPS deployment, public access, hosting budget/date, maintenance ownership and operational backups remain open. Turning demo mode off does not create real SMS/payment integrations.
- **Signup connectivity:** GPS supplies coordinates, but area lookup needs the API/geocoder. Without a resolved area, signup cannot continue. Retry and pin reselection are available; no manual signup-area fallback is currently supplied.
- **Draft restoration:** refreshing/leaving signup discards unfinished values. In the tested Expo 57 web build, browser Forward rebuilds the route tree and restarts the draft; normal Back retains it.
- **Lost registration response:** registration and photo upload are separate writes. If registration commits but its response is lost, retry can report an existing phone number; sign in instead. No server-side registration idempotency is claimed.
- **Narrow cards:** at 320 px, inherited service-card illustrations can overlap portions of Bengali descriptions. Category titles/actions remain usable; a focused layout refinement is deferred.
- **Fonts/assets:** exact Arial on Android needs an appropriately licensed bundled font. Existing font/license files are included; third-party image/font redistribution rights have not been audited for public release.
- **Dependency audit:** the prior record reports 14 moderate transitive npm findings. This is not a current audit; recheck before distribution. Do not apply incompatible Expo downgrades automatically.
- **External maps:** public geocoder/tile services have limits and no app-specific availability guarantee. Choose suitable hosts and cross-instance coordination before scale. No Google Maps, offline tiles or live provider tracking is implemented.
- **Content:** owner must supply bilingual lessons/questions. Password recovery, ratings, job counts, in-app booking and real payments remain outside this milestone.

Suggested next order, subject to owner approval: physical-device acceptance, narrow-card refinement, owner-supplied course content, then deployment/security/asset-license review and hosting decisions. No additional feature, purchase or deployment is authorized by this hand-off.

## 7. Resume prompt for the next developer/agent

> Continue the existing Elakar Technician project. Read HANDOFF.md, AGENTS.md, docs/product.md, docs/architecture.md and docs/current-plan.md. Inspect current Git status before edits and preserve unrelated work. The baseline includes four-screen signup with optional photo and automatic read-only area detection; do not re-add the signup area input. Preserve Bengali-first/English support, twrnc/urmi/fonts, guest access, API-backed accounts, fixed 500 m discovery and explicit simulated verification/payment. Courses remain empty until the owner supplies content. Keep registration locking at provider scope and preserve selected pin coordinates during reverse lookup. Ask which listed follow-up to implement; do not infer permission to deploy or change product scope.
