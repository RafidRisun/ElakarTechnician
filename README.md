# Elakar Technician

Bengali-first technician discovery and training on the web, with English support. The Expo app and Course Studio use a .NET 10 API backed by PostgreSQL 18. PostGIS finds nearby technicians. A private FastAPI service and worker use Gemini, LangChain and pgvector for bilingual PDF lessons and quizzes.

[Architecture](docs/architecture.md) · [Local setup](docs/docker-desktop.md) · [Vercel, Ubuntu and recovery](docs/ubuntu-docker.md) · [Course Studio](docs/admin-dashboard.md)

**Deployment** uses [Vercel](vercel.json) for the website and Course Studio. [Production Compose](compose.production.yaml) runs the API, database and private learning services on Ubuntu behind nginx. Keep the Gemini and SMS keys on the VPS in `/etc/elakar/production.env`. The default Compose file below is for local testing only.

## Run with Docker Desktop

Docker Compose is the local runtime. Start Docker Desktop in Linux container mode. Open PowerShell in this repository, in the folder containing [compose.yaml](compose.yaml). Docker builds the Expo web app, .NET 10 API and PostgreSQL 18 with PostGIS and pgvector. You only need Docker Desktop to run them.

**First checkout only** — If `.env` is missing, copy [.env.example](.env.example) to `.env` and fill in `ELAKAR_DB_PASSWORD` with a strong random password. Keep that file private and keep the same password when restarting.

```powershell
docker compose up -d --build --wait
docker compose ps
```

Open [Elakar Technician](http://localhost:8082), [Course Studio](http://localhost:8082/admin) or the [health check](http://localhost:8082/api/health). In **Docker Desktop → Containers**, expand **elakartechnician**. The three services should be healthy. Use the group controls to stop or start them together. The terminal can close after startup.

A fresh installation has no accounts or publications. Follow the [Docker Desktop guide](docs/docker-desktop.md) for first admin access, optional PDF learning, Expo Go, backups and troubleshooting. See the [Ubuntu guide](docs/ubuntu-docker.md) for production deployment.

## About the app

Expo 58 / React Native 0.88 / React 19.3 for Android, iOS, and web, with a .NET 10 API and PostgreSQL/PostGIS. The existing Bengali-first interface, English toggle, routes, illustrations, and shared styling are retained.

Guests choose a service and a location, find technicians within **exactly 500 metres**, and call directly. Providers register with phone/password and confirm a saved map pin. SMS mode requires proof of phone ownership before a provider appears in search. The local demo offers simulated verification. Signing out preserves the listing. Results rank by applicable badge count, then distance.

Services: Electrician, Fridge Mechanic, AC Mechanic, and TV Mechanic. Maps use OpenStreetMap and Leaflet; explicit provider-form place searches use Nominatim through the API. Customer place searches use Photon and run only when submitted.

Five badge slots cover Common Safety and four trades. Administrators use Course Studio to publish lessons from approved PDFs. An empty catalog is expected until publication. See the [admin guide](docs/admin-dashboard.md) and [source coverage](docs/course-sources.md).

After qualifying, providers can create a non-expiring BDT 200 invoice, reopen it from Profile and save it as a PDF. Admins review transfers under **Providers and badges** in Course Studio. The default backend setting is `Badges:PaymentMode=manual`. Set `Badges__PaymentMode=demo` for the legacy simulated-payment tests. Each mode uses its own badge source for profiles and discovery. See the [admin guide](docs/admin-dashboard.md).

## Code structure and checks

Frontend routes stay in `src/app` and delegate feature behavior to `src/features/{auth,profile,discovery,learning,admin,location}`. Shared UI stays in `src/components`; stable domain types, HTTP transport and React Query setup are separate from feature screens. Backend `Features` hold endpoints/contracts/workflows, `Infrastructure` holds database/map/file/HTTP mechanisms, and `Shared/Courses` preserves course serialization and validation. See [architecture and request flows](docs/architecture.md).

React Query owns saved server data; workflow contexts own unsaved drafts. Caches are in-memory and isolated across provider/admin accounts. No automatic write replay or offline storage is added. Native AppState/NetInfo integrates app focus and connectivity.

The [verification workflow](.github/workflows/verify.yml) checks pull requests and main. Use a short-lived branch for each change, review its diff and checks before merging, and tag the verified commit for release. For developer checks see [Commands](#commands). Local builds use a static web export. After changing application code or dependencies, run `docker compose up -d --build --wait` again.

## Try it

1. Open Work and create an account with a Bangladesh mobile number and a 10–128 character password. The next signup step collects private present/permanent addresses, gender and DOB using a date picker; workshop address is optional. Signed-in users go straight to their profile without the introduction. Private details stay out of guest search results.
2. Select a service, use GPS or select/adjust a map pin, review the automatically detected area, and confirm. If the lookup fails, retry or choose another pin; no area input is needed during signup.
3. Complete the simulated verification. It sends no SMS and does not prove phone ownership.
4. The profile overview has separate **View Full Profile** and **Edit Profile** screens. Full Profile is read-only. In Edit Profile, **Change Location** opens the signup-style full-screen map; confirm the pin to return its area/location to the draft. Selecting a JPEG/PNG photo previews it. **Save changes** saves details and uploads the selected photo; Cancel discards unsaved changes. If details save but upload fails, the editor explains the partial save and keeps the photo for retry.
5. Sign out. Choose the same service, then use the full-screen map: enter at least three characters and press the inline **Search** button (or keyboard Search), use current location, or tap a point within 500 m. Tap **Search [Category]** (for example, **Search Electrician**) to open results; no separate pin confirmation is needed for customers.
6. Use the call button. A desktop browser needs a calling application; the number is also displayed.
7. Open a badge card to study its published lessons. An unpublished course shows a coming-soon message. Once learning is configured, pass all five quizzes with at least 4/5 on each to unlock the invoice. An administrator reviews payment and activates the badge.

No fake listings or earned badges are inserted automatically. Tests clean up their fixtures.

## Android and iOS development (deferred release)

For local phone testing use the [optional Expo Go container](docs/docker-desktop.md#expo-go-on-a-phone). The default Docker site is available on this PC only.

Use HTTPS for distributed native builds; release transport rules may reject local cleartext HTTP. iOS simulator/native builds require macOS/Xcode. Expo Go or a development build must support the installed Expo 58 modules.

Location/photo permissions are configured in app.json. Native sessions use SecureStore; native maps use WebView. Web uses an iframe of the same backend-served Leaflet map.

**Physical Android/iOS checks and signed native builds remain to be performed.** JavaScript exports do not verify native permissions, secure storage, dialer behavior, or release networking.

## Database

### Apply database migrations

The local Compose API runs migrations automatically after the database is healthy. To apply migrations explicitly to the Docker database, run `docker compose run --rm --build api --migrate-database`. For the production database, follow the [Ubuntu guide](docs/ubuntu-docker.md). A new database gets the EF Core baseline. An existing Elakar database is upgraded from its recorded SQL history, checked against the verified baseline, and then adopted without replaying the initial EF DDL. Back up an existing database and its upload folders before upgrading. The API otherwise requires the current schema at startup.

Use an identity with schema-change permissions for migration. For future hosted upgrades, generate and review SQL from the deployed migration to the release migration and apply it separately from the API process. The runtime identity needs read access to the EF history table. The API uses PostgreSQL's `public` schema.

To create a migration after editing the model, run these commands from the repository root.

    dotnet tool restore
    dotnet ef migrations add NameOfChange --project backend/ElakarTechnician.Infrastructure --startup-project backend/ElakarTechnician.Infrastructure --output-dir Persistence/Migrations
    dotnet ef migrations script --project backend/ElakarTechnician.Infrastructure --startup-project backend/ElakarTechnician.Infrastructure

The initial migration creates the PostgreSQL scoring function and phone trigger explicitly. Keep those operations and the original SQL history available for fresh installs and legacy adoption. Prepare the database before using the admin bootstrap command. Preserve existing profile uploads and admin-uploaded course images separately when deploying a new API artifact.

### Run PDF learning locally

Follow [Docker learning setup](docs/docker-desktop.md#pdf-learning-and-quizzes). The optional Compose file starts FastAPI and a worker with a private PostgreSQL login, Bengali and English OCR, and protected book storage. The main app runs without model credentials.

The [learning service guide](backend/ai-learning/README.md) maps each workflow to its Python modules and explains how to run the offline test suite.

## Commands

From the repository root, run the integration suite in Docker. It uses a disposable database in the PostGIS container and a separate API process. The app database is preserved.

```powershell
docker compose run --rm --build api-test
```

The following developer checks use Node 24 and `npm ci`. The browser journey uses Chrome (or Edge with `ELAKAR_BROWSER_CHANNEL=msedge`) against the running Docker project. It discovers the web port, exercises registration and discovery in both languages, then deletes only its test provider and photo. Screenshots go to `.local/ui-checks`. Host-side development tools are optional for running the app.

    npm run test:web
    npm run test:api
    npm run lint
    npm run typecheck
    npm run test:unit
    npm run build:vercel
    npm run test:vercel -- dist
    npm run export:web
    npm run export:native

`npm run test:api` runs the Docker suite above. `npm run backend:build` and `npm run test:architecture` are separate .NET 10 SDK checks. Older database fixture scripts rely on their own prepared test environments. Do not point them at saved app data.

Additional focused Playwright suites with HTTP fixtures can target the web export by setting `$env:ELAKAR_WEB_URL = 'http://localhost:8082'`. These include the following checks.

`test:location` checks bilingual phone-size layouts, explicit button/keyboard search, no requests while typing, retries, stale responses, search feedback, GPS/manual selection, next-page navigation and pin preservation. It uses deterministic place/listing responses and creates no accounts. API tests verify the Photon adapter against a local upstream fixture, without sending automated typing traffic to a public service.

`test:safe-area` uses Chrome's safe-area emulation to check Bengali/English navigation and map overlays around notches, side insets and the home indicator. It also checks normal spacing after the emulated insets return to zero; it creates no accounts.

`test:profile` checks the overview, separate Full Profile/Edit Profile routes, private fields, save/cancel/retry, pending-write browser Back, direct-entry/session-expiry guards, locked/earned badge artwork and Bengali/English mobile/desktop layouts. `node scripts/test-profile-editor-web.cjs` adds deferred photo preview/save/cancel, partial upload failure/retry, session expiry during upload, full-screen location confirmation/Back, draft retention and profile-based pending-payment recovery. Both use isolated HTTP fixtures without changing real accounts. Profile badge artwork lives in `assets/images/badges`; the `*-locked.svg` files are grey variants of the supplied SVGs with their details preserved.

`test:fonts` checks actual rendered font faces in Chrome, repeated Bengali/English switching, English titles/body/buttons/inputs, and profile typography. It uses isolated API fixtures without account writes. Like the other browser checks, `ELAKAR_WEB_URL` can point at a local static Expo web export preview.

`test:onboarding` checks the three guest Work screens, supplied assets, previous-step/direct-link navigation, both languages and short/desktop/enlarged-text layouts. It also checks neutral session restoration/error retry and that signed-in users skip every introduction without a flash. Account responses are isolated fixtures; it makes no account changes. Screenshots are saved under `.local/ui-checks/onboarding-*`.

`node scripts/test-terminology-web.cjs` checks bilingual technician wording across choose/hire/signup/results/profile, including category display labels and preserved canonical API/URL values. Visible Fridge/TV/AC Technician labels still serialize existing `* Mechanic` service keys; stored data remains unchanged.

`test:auth` checks the five provider signup screens, active blue tabs, credential confirmation, private-detail/date validation, required service/location, automatically detected area (GPS/search/pin, language changes, failure/empty/retry, stale responses and length bounds), back/draft/language behavior, optional photo/Skip, photo validation and upload/session-error recovery. It uses HTTP fixtures without account writes; `test:web` covers real registration, profile uploads and password sign-in, with a deterministic reverse-geocoding fixture to avoid repeatedly calling the public service. Screenshots are saved under `.local/ui-checks/auth-*`. Signup drafts are in memory only: refreshing or leaving registration discards unfinished input, and passwords/private details never enter route parameters or browser storage.

Onboarding copy is in `src/i18n/translations.ts` (`registerTitle/Detail`, `nearbyCallsTitle/Detail`, `trustTitle/Detail`, `onboardingNext`). The layout is in `src/components/work-onboarding.tsx`. Replace the PNGs under `assets/images/onboarding` to update the photos/badge illustration. Onboarding uses a plain white background and the standard shared top bar, with no Work/কাজ title or special header styling. Fresh direct links use the standard `/choose` back fallback.

### Changing fonts

Font assets and registered names are in `src/constants/fonts.ts`; `_layout.tsx` loads them with `useFonts` so they work in Expo Go. Averia Serif Libre regular/bold files come from [Google Fonts](https://github.com/google/fonts/tree/main/ofl/averiaseriflibre) and include their license in `assets/fonts/AveriaSerifLibre/OFL.txt`.

Typography rules live in `src/components/app-ui.tsx`. Use `HeadingText` for blue headings, `AppText` for other text, and `AppTextInput` (or `Field`) for inputs. In English, urmi-colored text uses Averia; all other text uses Arial. Bengali headings keep Li Subha Letterpress. Arial uses a system sans-serif fallback on Android (and web devices without Arial); supplying an app-licensed Arial asset is required for identical Arial rendering on every device.

Actual results are in [current-plan.md](docs/current-plan.md).

Onboarding's blue English descriptions use a local Arial/system text style inside `work-onboarding.tsx`; this does not override or extend the shared `AppText` typography rules.

## Configuration and hosting

Server defaults are in backend/ElakarTechnician.Api/appsettings.json. appsettings.Local.json and environment variables override them; environment keys use double underscores.

| Setting | Purpose |
| --- | --- |
| ConnectionStrings:Database | Private PostGIS connection |
| Cors:Origins | Exact allowed web origins |
| Geocoding:BaseUrl | Nominatim host; change without rebuilding the app |
| PlaceSuggestions:BaseUrl | Photon-compatible autocomplete host (default public demo: https://photon.komoot.io/) |
| PlaceSuggestions:Enabled | Enable/disable customer place search without affecting GPS/manual selection |
| Maps:TileUrl | OSM-compatible tile service |
| Demo:Enabled | Enable simulated verification and permit simulated payment when badge payment mode is demo |
| Badges:PaymentMode | `manual` (default) uses non-expiring invoices and admin-reviewed badges. `demo` uses the simulated award flow. |
| Sms:Enabled | Enable sms.bd for signup, provider phone verification and password recovery. Defaults to false. |
| Sms:ApiKey | Private backend credential; use `Sms__ApiKey` in protected server configuration |
| Sms:VerificationKey | Server-only Base64 encoding of 32 random bytes, used to verify OTP digests. Keep the same value across API instances and restarts. |
| ContentPath | Backend-only course catalog |

### SMS backend sender

The backend has an internal `ISmsSender` using the [official sms.bd API](https://sms.bd/api). It sends a form-encoded HTTPS POST to the fixed sending endpoint, supports Bengali/English text and returns Disabled, Accepted, Rejected or Unknown. Accepted means gateway submission; it does not confirm handset delivery. Timeout/interrupted/ambiguous outcomes remain Unknown, with no application retry. Redirects, cookies and HTTP-client logging are disabled for this named client. Provider response text, message contents and credentials are excluded from results.

For local demo verification, use `Demo__Enabled=true` and `Sms__Enabled=false`. Enabling SMS requires the sms.bd API key and a separate OTP digest key in protected backend configuration (`Sms__ApiKey` and `Sms__VerificationKey`). Set `Demo__Enabled=false` on the live server. With demo disabled and the gateway off, real verification remains required and sending is unavailable. Restart the API after changing configuration.

Signup, existing-account verification and password recovery share a PostgreSQL send ledger. The API allows five sends per normalized phone number and five across the app per rolling 30 minutes. Reservations count before gateway dispatch, including uncertain outcomes. One phone must wait 60 seconds between sends. Each six-digit code expires after five minutes or five wrong guesses. Run `npm run test:sms` for offline sender checks. See the [API contract](docs/api.md).

Use **Forgot password?** on the Bengali or English sign-in screen to recover a provider account via its permanent, verified number. Losing access to that number prevents password recovery. Resetting the password signs out all devices.

The separate `npm run test:phone-verification` fixture requires a prepared test PostGIS instance. It uses a fake SMS sender and a disposable database.

Back up the database and wwwroot/uploads. The local demo uses public OSM tiles and Nominatim with attribution, explicit searches, caching, and request coordination. Before scaling, select appropriate hosts and coordinate Nominatim traffic across every API instance.

Customer place searches start only on button/keyboard submission, are cached server-side for 24 hours, and use a separate coordinated Photon proxy. The [public Photon demo](https://github.com/komoot/photon) permits moderate usage, may throttle, and offers no availability guarantee. Select an appropriate host before public rollout. English requests use English labels; Bengali requests use local/default names when available. Both providers receive the place query, not provider account details.

Deploy the frontend and API under the same HTTPS site with matching CORS and secure cookies. Use the [release guide](docs/release.md) for the owner's VPS, private credentials, native build settings and publication. The earlier pilot roadmap is historical.

## Project guidance

- [Product requirements document (PRD)](docs/prd.md)
- [Implementation checklist: complete, partial and remaining](docs/implementation-checklist.md)
- [Temporary manual bKash invoice/admin requirements](docs/manual-bkash-requirements.md)
- [Developer hand-off package guide](handoff/HANDOFF.md)
- [Product decisions](docs/product.md)
- [Architecture](docs/architecture.md)
- [Current plan and verification](docs/current-plan.md)
- [API contract](docs/api.md)
- [Add course material](docs/course-content.md)
- [Project instructions](AGENTS.md)
- [elakar-plan skill](.agents/skills/elakar-plan/SKILL.md)

Ask “Use elakar-plan to plan the next feature.” Include an implementation request when you want code changes. The skill reads the repository and preserves accepted decisions.
