# Elakar Technician

Expo 58 / React Native 0.88 / React 19.3 for Android, iOS, and web, with a .NET 10 API and PostgreSQL/PostGIS. The existing Bengali-first interface, English toggle, routes, illustrations, and shared styling are retained.

Guests choose a service and a location, find technicians within **exactly 500 metres**, and call directly. Providers register with phone/password and confirm a saved map pin. SMS mode requires proof of phone ownership before a provider appears in search. The local demo offers simulated verification. Signing out preserves the listing. Results rank by applicable badge count, then distance.

Services: Electrician, Fridge Mechanic, AC Mechanic, and TV Mechanic. Maps use OpenStreetMap and Leaflet; explicit provider-form place searches use Nominatim through the API. Customer place searches use Photon and run only when submitted.

**Five courses are published in English and Bengali:** Common Safety plus Electrician, Refrigerator, AC and TV fundamentals, with 22 lessons, 17 quiz groups, 280 questions and 21 original diagrams. The learning system supports explicit combined lesson groups, saved progress and server scoring. See [course authoring](docs/course-content.md) and [source coverage/corrections](docs/course-sources.md).

After qualifying, providers can create a non-expiring BDT 200 invoice, reopen it from Profile and save it as a PDF. Admins review transfers under **Providers and badges** in Course Studio. The default backend setting is `Badges:PaymentMode=manual`. Set `Badges__PaymentMode=demo` for the legacy simulated-payment tests. Each mode uses its own badge source for profiles and discovery. See the [admin guide](docs/admin-dashboard.md).

## Code structure and checks

Frontend routes stay in `src/app` and delegate feature behavior to `src/features/{auth,profile,discovery,learning,admin,location}`. Shared UI stays in `src/components`; stable domain types, HTTP transport and React Query setup are separate from feature screens. Backend `Features` hold endpoints/contracts/workflows, `Infrastructure` holds database/map/file/HTTP mechanisms, and `Shared/Courses` preserves course serialization and validation. See [architecture and request flows](docs/architecture.md).

React Query owns saved server data; workflow contexts own unsaved drafts. Caches are in-memory and isolated across provider/admin accounts. No automatic write replay or offline storage is added. Native AppState/NetInfo integrates app focus and connectivity.

Run `npm run test:unit`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run export:web`, and `npm run backend:build` as appropriate. Integration suites still need PostgreSQL/PostGIS; `ELAKAR_TEST_DB_PORT` selects a separate prepared test cluster without changing the normal local DB port. The real browser journey also accepts `ELAKAR_TEST_DATABASE` for isolated cleanup. Keep browser and API hostnames matching for SameSite session cookies, even when their ports differ.

## Start with the Windows launcher

Lessons and quizzes are maintained in the separate **[Course Studio admin dashboard](docs/admin-dashboard.md)** at the launcher's LAN web address plus `/admin` (currently `http://192.168.68.105:8081/admin`). Use that hostname on the PC too, so it matches the configured API for browser cookies. The live catalog and drafts are in PostgreSQL. The original JSON is imported once with unchanged revision hashes; later edits use bilingual forms, image uploads, preview, Save draft and Publish. Run `npm run admin:create -- admin` once to create a separate admin account; its initial credentials are written only to ignored `.local/admin-first-login.txt`, and the first login requires changing the password. Provider logins cannot administer courses.

Double-click **Start Elakar Technician.exe** in this project folder. Keep it beside `package.json`. The window starts/reuses the persistent local database, builds and runs the backend, starts Expo Go and shows the QR code. It detects the PC's current LAN address automatically. Connect your phone to the same network and use Expo Go SDK 58 with the same Expo account as the CLI.

Keep the launcher window open, or minimize it. **Stop** or closing the window stops only API/Expo processes started by that launcher; already-running servers and the database stay running. Opening the executable again focuses the existing window. Startup failures are shown in the window with a log under `.local/launcher/logs`.

The launcher uses Windows' installed .NET Framework and the project's existing dependencies; this checkout still needs supported Node, .NET 10 SDK, Python and the local PostgreSQL/PostGIS prerequisites below. It uses the existing npm dependencies and does not erase accounts. Rebuild the executable from its source with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/Launcher/build.ps1
```

Close the launcher before rebuilding. The generated executable is Git-ignored. `tools/Launcher/test.ps1` runs its contract checks; adding `-Integration` checks real startup/bundling and stops only the test's newly started API/Expo processes. Existing servers/data are preserved.

After pulling changes to `package.json` or `package-lock.json`, close the launcher and run `npm ci` using a supported Node version before reopening it. The launcher uses the installed `node_modules`; it does not install newly added packages. A Metro error such as `Unable to resolve "@tanstack/react-query"` can mean those dependencies have not been installed yet.

## Start on this Windows computer

Requirements: .NET 10 SDK, Node 24 LTS (or a version supported by `package.json`: `^22.13.0 || ^24.3.0 || >=26.0.0`), Python 3.10+, and PostgreSQL 18 binaries.

Open two terminals in this project directory.

**Terminal 1 — database and API**

    powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1

The script copies the installed PostgreSQL binaries into .local, adds the official PostGIS 3.6.2 bundle, and starts a separate database on **127.0.0.1:55432**. It reuses that database on later starts. It does not modify the existing PostgreSQL service on port 5432.

Random database credentials and local configuration are generated locally and ignored by Git. Migrations apply automatically. The first setup downloads the official PostGIS archive. Set ELAKAR_POSTGRES_HOME if PostgreSQL 18 is installed outside the default location.

- API: http://localhost:5080
- Health: http://localhost:5080/api/health
- Shared map: http://localhost:5080/map.html

**Terminal 2 — app**

    npm install
    npm run web

Open http://localhost:8081. To change the API URL, copy .env.example to .env, edit EXPO_PUBLIC_API_URL, and restart Expo.

This computer's default Node was 22.12, below Expo 58's requirement. Upgrade to Node 24 LTS, or use the Codex-bundled Node 24 fallback:

    powershell -ExecutionPolicy Bypass -File scripts/start-web.ps1

This starts Expo with the bundled Node executable directly and does not change system Node.

Stop the API/Expo with Ctrl+C. Stop the separate database with:

    powershell -ExecutionPolicy Bypass -File scripts/stop-local-db.ps1

Do not delete .local/pgdata or .local/db-password.txt to restart; they hold persistent data and its credentials.

## Current simulation: iPhone with Expo Go

The current testing setup is a **physical iPhone running Expo Go**, with the database, .NET API, and Expo development server running on this Windows computer. Follow this section for phone testing. The Windows startup section above launches the web app and binds the API to localhost by default.

Provider accounts, locations and learning progress persist in the local database. Phone verification is simulated. In manual badge mode, Pay creates a BDT 200 invoice and the technician handles any transfer outside the app. For demonstrations, select demo badge mode to simulate payment without sending money. Common Safety is available to every service, and each provider’s service opens its corresponding fundamental course. Physical iPhone acceptance remains pending.

### 1. Prepare the phone and network

- Install or update **Expo Go** from the iPhone App Store. It must support this project's **Expo SDK 58**; SDK 58 requires **iOS 16.4 or newer**.
- Connect the iPhone to the same local network as the PC. The PC can use Ethernet through the same router.
- Allow Expo Go's **Local Network** permission when prompted.
- On a physical iPhone, sign in to **the same Expo account in Expo Go and Expo CLI**. Run `npx expo login` on the PC (browser sign-in) and confirm with `npx expo whoami`. For this owner's phone, the account is `rafidrisun`. The bundled Node fallback is `& "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" node_modules/expo/bin/cli login --browser`. Keep the development server online; `EXPO_OFFLINE=1` prevents the CLI from resolving the account for this device check.
- Stop any older Elakar API or Expo sessions with **Ctrl+C** in their terminals before starting replacements. Otherwise ports 5080 or 8081 may already be occupied.

The PC's LAN IPv4 address was **192.168.68.105** when checked on 2026-09-10. Run `ipconfig` in PowerShell and check the active Ethernet or Wi-Fi adapter if it changes. Replace that address in every command and phone URL below when necessary.

### 2. Terminal 1: start the database and API

Open PowerShell and run:

```powershell
cd "D:\Codes\Elakar Mechanic\ElakarMechanic"

powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1 -DatabaseOnly

npm run backend:migrate

dotnet run --project backend/ElakarTechnician.Api -- --urls http://0.0.0.0:5080
```

Leave this terminal open. `-DatabaseOnly` prepares or reuses the project's separate database on `127.0.0.1:55432`. The migration command prepares the schema. The last command starts the API on port **5080**, listening for connections from the local network. Use the PC's LAN address when opening the API on the phone.

### 3. Verify the backend from iPhone Safari

On the **iPhone**, open [the API health check](http://192.168.68.105:5080/api/health). With the published five-course catalog, expect:

```json
{"status":"ok","demo":true,"courseCount":5}
```

Get this check working before opening the app. If Safari cannot reach it, confirm the API is still running, check the PC's current IP address and shared network, and allow the Elakar API through Windows Firewall on **Private networks**, port **5080**. The database stays local to the PC; the phone connects only to the API.

### 4. Terminal 2: start Expo for the iPhone

Open a second PowerShell terminal and run all of these commands in that same terminal:

```powershell
cd "D:\Codes\Elakar Mechanic\ElakarMechanic"

$env:EXPO_PUBLIC_API_URL = "http://192.168.68.105:5080"

& "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" node_modules/expo/bin/cli start --go --lan --port 8081 --clear
```

This uses the compatible Codex-bundled Node executable already available on this computer. The system Node version observed during setup was 22.12, below Expo 58's minimum of 22.13. If you have since installed a supported Node version, you can replace the last command with `npx expo start --go --lan --port 8081 --clear`.

Leave this terminal open too. `EXPO_PUBLIC_API_URL` tells the app where the backend is. On an iPhone, `localhost` means the phone itself, so the app must use the PC's LAN address. The environment setting above lasts only for that PowerShell session; repeat it when starting Expo in a new terminal. Restart Expo after changing it.

### 5. Scan the QR code and try the app

1. Open the iPhone **Camera**, scan the QR code shown in the Expo terminal, and tap **Open in Expo Go**.
2. Allow Local Network access. Allow location access to try GPS, or select a location manually on the map.
3. Follow [Try it](#try-it) below: register a provider, confirm the saved map pin, complete simulated verification, then sign out and search as a guest within exactly 500 m of that pin.
4. Check the map, photo upload, sign-in persistence after reopening the app, phone contact action, and both Bengali and English. Open the safety badge to study Common Safety and the fundamental badge for your selected trade. Quizzes appear after each lesson or the supplied combined lesson group.

Keep both PC terminals running while testing. To finish, stop Expo and the API with **Ctrl+C**. To also stop the database, run `powershell -ExecutionPolicy Bypass -File scripts/stop-local-db.ps1` from the project directory. Saved provider records remain available on the next start.

### Connection troubleshooting

| Symptom | What to check |
| --- | --- |
| Address already in use | Stop the older Elakar process in its terminal before reusing port 5080 or 8081. |
| Health check fails in iPhone Safari | API listening on `0.0.0.0:5080`, current PC IP, same local network, and Windows Firewall access on Private networks for port 5080. |
| Health check works, but Expo cannot load the app | Allow Node through Windows Firewall on Private networks for port 8081 and enable Expo Go's Local Network permission. |
| App opens, but requests fail | Set `EXPO_PUBLIC_API_URL` in the same terminal used to start Expo, use the PC's current LAN address, and restart Expo. |
| Expo reports an SDK mismatch | Confirm the installed Expo Go supports SDK 58; keep the exact error message if updating does not resolve it. |
| Expo Go says CLI is signed out or accounts differ | Run `npx expo login` on the PC with the same account as Expo Go, then tap Try Again. Remove `EXPO_OFFLINE` from the server environment; restart after switching accounts. See [Expo's sign-in troubleshooting](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/). |
| No technicians appear | Create a provider for that service, complete simulated verification, and search within 500 m of the saved pin. No sample listings are inserted. |

An Expo tunnel exposes the Expo development server; it does not automatically expose this separate .NET API. The procedure above uses LAN access for both.

Official references: [Expo SDK 58 requirements](https://docs.expo.dev/versions/v58.0.0/), [opening the app on a device](https://docs.expo.dev/get-started/start-developing/), and [Expo CLI options](https://docs.expo.dev/more/expo-cli/).

## Try it

1. Open Work and create an account with a Bangladesh mobile number and a 10–128 character password. The next signup step collects private present/permanent addresses, gender and DOB using a date picker; workshop address is optional. Signed-in users go straight to their profile without the introduction. Private details stay out of guest search results.
2. Select a service, use GPS or select/adjust a map pin, review the automatically detected area, and confirm. If the lookup fails, retry or choose another pin; no area input is needed during signup.
3. Complete the simulated verification. It sends no SMS and does not prove phone ownership.
4. The profile overview has separate **View Full Profile** and **Edit Profile** screens. Full Profile is read-only. In Edit Profile, **Change Location** opens the signup-style full-screen map; confirm the pin to return its area/location to the draft. Selecting a JPEG/PNG photo previews it. **Save changes** saves details and uploads the selected photo; Cancel discards unsaved changes. If details save but upload fails, the editor explains the partial save and keeps the photo for retry.
5. Sign out. Choose the same service, then use the full-screen map: enter at least three characters and press the inline **Search** button (or keyboard Search), use current location, or tap a point within 500 m. Tap **Search [Category]** (for example, **Search Electrician**) to open results; no separate pin confirmation is needed for customers.
6. Use the call button. A desktop browser needs a calling application; the number is also displayed.
7. Profile badge cards open a module progress screen showing completed lessons/quizzes. Start Lesson N or Start Quiz N names and opens the next required step; completing a lesson or choosing Done after a quiz returns to the module. Quiz Back also returns there. Review Common Safety in order and pass each quiz with at least 80% (4/5). At 100%, Unlock your badge opens the labelled badge-payment simulation. Failure requires rereading the current group; earlier passes remain saved. An unfinished simulated badge payment resumes from profile. Earned badges offer View module. Unpublished courses show a coming-soon state.

No fake listings or earned badges are inserted automatically. Tests clean up their fixtures.

## Android and iOS

    npm run android
    npm run ios

The Android emulator defaults to http://10.0.2.2:5080. Bind the API to a reachable interface for emulator/phone testing:

    npm run backend:migrate
    dotnet run --project backend/ElakarTechnician.Api -- --urls http://0.0.0.0:5080

For the current physical iPhone setup, follow [Current simulation: iPhone with Expo Go](#current-simulation-iphone-with-expo-go) above. Other physical devices also need EXPO_PUBLIC_API_URL set to the PC's current LAN address, a restarted Expo server, and network access to the API port.

Use HTTPS for distributed native builds; release transport rules may reject local cleartext HTTP. iOS simulator/native builds require macOS/Xcode. Expo Go or a development build must support the installed Expo 58 modules.

Location/photo permissions are configured in app.json. Native sessions use SecureStore; native maps use WebView. Web uses an iframe of the same backend-served Leaflet map.

**Physical Android/iOS checks and signed native builds remain to be performed.** JavaScript exports do not verify native permissions, secure storage, dialer behavior, or release networking.

## Other database options

For Docker, set ELAKAR_DB_PASSWORD in a local .env, then:

    docker compose up -d db

Configure ConnectionStrings__Database, or copy backend/ElakarTechnician.Api/appsettings.Example.json to appsettings.Local.json and fill in your password. Do not run both database options on port 55432. Docker is provided as an alternative and was not executed here.

An existing PostgreSQL/PostGIS service can be used by setting its connection string. The Windows bootstrap never points at an existing data directory. For hosting, use a separate database role and provision PostGIS with appropriate privileges.

### Apply database migrations

The Windows launcher and `scripts/start-local.ps1` apply migrations to the configured development database. For a separate database, run `npm run backend:migrate` with its connection configured. A new database gets the EF Core baseline. An existing Elakar database is upgraded from its recorded SQL history, checked against the verified baseline, and then adopted without replaying the initial EF DDL. Back up an existing database and its upload folders before upgrading. The API otherwise requires the current schema at startup.

Use an identity with schema-change permissions for migration. For future hosted upgrades, generate and review SQL from the deployed migration to the release migration and apply it separately from the API process. The runtime identity needs read access to the EF history table. The API uses PostgreSQL's `public` schema.

To create a migration after editing the model, run these commands from the repository root.

    dotnet tool restore
    dotnet ef migrations add NameOfChange --project backend/ElakarTechnician.Infrastructure --startup-project backend/ElakarTechnician.Infrastructure --output-dir Persistence/Migrations
    dotnet ef migrations script --project backend/ElakarTechnician.Infrastructure --startup-project backend/ElakarTechnician.Infrastructure

The initial migration creates the PostgreSQL scoring function and phone trigger explicitly. Keep those operations and the original SQL history available for fresh installs and legacy adoption. Prepare the database before using the admin bootstrap command. Preserve existing profile uploads and admin-uploaded course images separately when deploying a new API artifact.

### Try the Common Safety AI pilot

Add the Cloudflare Workers AI account ID and API token to the API's ignored `backend/ElakarTechnician.Api/appsettings.Local.json` under `SafetyPilot.AccountId` and `SafetyPilot.ApiToken`. The equivalent API environment variables are `SafetyPilot__AccountId` and `SafetyPilot__ApiToken`. Give the token Workers AI inference access in that account. The default model is `@cf/google/gemma-4-26b-a4b-it`. To compare another Workers AI model with JSON Schema output support, set `SafetyPilot.Model` in the same API configuration. [Workers AI REST API](https://developers.cloudflare.com/workers-ai/get-started/rest-api/)

Run `npm run backend:migrate` against the development database and start or restart the API. Run the app, sign in as a technician, and open **Profile → Common Safety → Practise safe isolation**. Select **Start practice** and type five replies in Bengali, Banglish, English, or a mix. After the last reply, the result shows the score and why each answer received credit. Pilot grades are for practice. The module's regular quiz controls badge progression.

The API sends the published first Common Safety lesson and relevant typed replies to Cloudflare Workers AI. It stores one practice session per provider so an interrupted session can resume. Starting a new session replaces the previous one. Each account can start up to five sessions per UTC day, with up to three model calls for any one step. See the [conversational quiz plan](docs/conversational-quiz-plan.md).

## Commands

    npm run lint
    npm run typecheck
    npm run export:web
    npm run export:native
    npm run backend:build
    npm run content:validate
    npm run test:api
    npm run test:architecture
    npm run test:migrations
    npm run test:web
    npm run test:location
    npm run test:safe-area
    npm run test:profile
    npm run test:fonts
    npm run test:onboarding
    npm run test:auth
    npm run test:auth-back
    npm run test:learning

API tests require the isolated local database setup. They create disposable databases and temporary course fixtures without changing the published catalog. Run the modular backend regression with `python scripts/test-modular-courses-api.py` after building; `ELAKAR_TEST_API_DLL` can select an isolated build. Run `node scripts/validate-course-content.cjs` and `node scripts/validate-trade-curriculum.cjs` to check published bilingual coverage, explicit combined groups, question counts and reviewed asset hashes in addition to backend catalog validation.

`node scripts/test-birth-date.cjs` checks date-only picker conversion in Dhaka, Los Angeles and Kiritimati, including leap days, early years, invalid/future dates and the UTC-day boundary. Native picker interaction and input alignment still require device testing.

If the running API locks its default build output on Windows, build separately with `dotnet build backend/ElakarTechnician.Api -o .local/location-api-build` and set `ELAKAR_TEST_API_DLL` to that folder's absolute `ElakarTechnician.Api.dll` path before `npm run test:api`. Restart your normal API to use new endpoints.

Web tests require the API on 5080, Expo on 8081, and Chrome. They use a fresh Playwright browser profile and remove only the account/photo they create. Set ELAKAR_BROWSER_CHANNEL=msedge for Edge. Screenshots go to .local/ui-checks. Run these tests against the local demo setup.

`test:location` checks bilingual phone-size layouts, explicit button/keyboard search, no requests while typing, retries, stale responses, search feedback, GPS/manual selection, next-page navigation and pin preservation. It uses deterministic place/listing responses and creates no accounts. API tests verify the Photon adapter against a local upstream fixture, without sending automated typing traffic to a public service.

`test:safe-area` uses Chrome's safe-area emulation to check Bengali/English navigation and map overlays around notches, side insets and the home indicator. It also checks normal spacing after the emulated insets return to zero; it creates no accounts.

`test:profile` checks the overview, separate Full Profile/Edit Profile routes, private fields, save/cancel/retry, pending-write browser Back, direct-entry/session-expiry guards, locked/earned badge artwork and Bengali/English mobile/desktop layouts. `node scripts/test-profile-editor-web.cjs` adds deferred photo preview/save/cancel, partial upload failure/retry, session expiry during upload, full-screen location confirmation/Back, draft retention and profile-based pending-payment recovery. Both use isolated HTTP fixtures without changing real accounts. Profile badge artwork lives in `assets/images/badges`; the `*-locked.svg` files are grey variants of the supplied SVGs with their details preserved.

The legacy learning-browser suite uses a temporary API/catalog and exercises failure, review, passing and simulated payment. It leaves the published course file unchanged. For modular UI checks, serve a web export on `http://localhost:8082` built with `EXPO_PUBLIC_API_URL=http://localhost:5101`, then run `node scripts/test-modular-learning-web.cjs`. `python scripts/test-modular-learning-fixture.py` runs its real grouped-quiz journey against a disposable PostGIS database/API; set `ELAKAR_TEST_API_DLL` for an isolated build and use supported Node on PATH (or `ELAKAR_NODE`). It removes only its own test database and fixture file.

With that same preview running, `node scripts/test-module-progress.cjs` checks progress derivation and `node scripts/test-module-progress-web.cjs` checks bilingual module layout, Done/Back history, combined groups, revision/auth/retry states and payment recovery. `python scripts/test-trade-publication.py` checks the actual published trade catalog in both languages; pass `common-safety` to check the shared Safety module. Each course gets its own disposable database/API to respect the existing request limits. It checks original image loading/geometry, combined boundaries, module progress after each step, failed-group review and reload/resume, source question scoring, final-only eligibility and one simulated badge award. `ELAKAR_TEST_API_DLL` and `ELAKAR_NODE` can select an isolated build and supported Node. Main accounts/catalog remain untouched; screenshots are saved under `.local/ui-checks/trade-publication` and `.local/module-progress/ui`. These browser checks do not replace physical Expo Go testing.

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

Run `npm run test:phone-verification` against the local test PostGIS instance for signup, verification, recovery and rolling-limit integration checks. Set `ELAKAR_TEST_DB_PORT` if the test database uses a custom port. The test host uses a fake SMS sender and a disposable database.

Back up the database and wwwroot/uploads. The local demo uses public OSM tiles and Nominatim with attribution, explicit searches, caching, and request coordination. Before scaling, select appropriate hosts and coordinate Nominatim traffic across every API instance.

Customer place searches start only on button/keyboard submission, are cached server-side for 24 hours, and use a separate coordinated Photon proxy. The [public Photon demo](https://github.com/komoot/photon) permits moderate usage, may throttle, and offers no availability guarantee. Select an appropriate host before public rollout. English requests use English labels; Bengali requests use local/default names when available. Both providers receive the place query, not provider account details.

Deploy frontend/API under the same site over HTTPS with matching CORS and secure cookies. The owner selected their VPS for a controlled real-user pilot. Production deployment, handset acceptance and store distribution remain open. See the [pilot roadmap](docs/pilot-roadmap.md) for delivery order and launch gates.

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
