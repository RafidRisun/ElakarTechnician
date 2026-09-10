# Elakar Technician

Expo 57 / React Native for Android, iOS, and web, with a .NET 10 API and PostgreSQL/PostGIS. The existing Bengali-first interface, English toggle, routes, illustrations, and shared styling are retained.

Guests choose a service and a location, find technicians within **exactly 500 metres**, and call directly. Providers register with phone/password, confirm a saved map pin, and complete clearly labelled simulated phone verification. Signing out does not remove their listing. Results rank by earned badge count, then distance.

Services: Electrician, Fridge Mechanic, AC Mechanic, and TV Mechanic. Maps use OpenStreetMap and Leaflet; explicit place searches use Nominatim through the API.

**Courses and quizzes are intentionally empty.** The lesson, server-scored quiz, progress, and simulated BDT 200 bKash award workflow becomes available when you add your material. See [how to add courses](docs/course-content.md).

## Start on this Windows computer

Requirements: .NET 10 SDK, Node 24 LTS (or supported Node >=22.13), Python 3.10+, and PostgreSQL 18 binaries.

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

This computer's default Node was 22.12, below Expo 57's requirement. Upgrade to Node 24 LTS, or use the Codex-bundled Node 24 fallback:

    powershell -ExecutionPolicy Bypass -File scripts/start-web.ps1

This starts Expo with the bundled Node executable directly and does not change system Node.

Stop the API/Expo with Ctrl+C. Stop the separate database with:

    powershell -ExecutionPolicy Bypass -File scripts/stop-local-db.ps1

Do not delete .local/pgdata or .local/db-password.txt to restart; they hold persistent data and its credentials.

## Try it

1. Open Work and create an account with a Bangladesh mobile number and a 10–128 character password.
2. Select a service, enter an approximate area, select/adjust a map pin, and confirm.
3. Complete the simulated verification. It sends no SMS and does not prove phone ownership.
4. Optionally upload a JPEG/PNG photo or edit your profile/location.
5. Sign out. In the guest flow, choose the same service and a search point within 500 m.
6. Use the call button. A desktop browser needs a calling application; the number is also displayed.
7. Your badges shows a coming-soon state until you add course material.

No fake listings or earned badges are inserted automatically. Tests clean up their fixtures.

## Android and iOS

    npm run android
    npm run ios

The Android emulator defaults to http://10.0.2.2:5080. Bind the API to a reachable interface for emulator/phone testing:

    dotnet run --project backend/ElakarTechnician.Api -- --urls http://0.0.0.0:5080

For a physical phone, set EXPO_PUBLIC_API_URL to your computer's LAN address, such as http://192.168.1.20:5080. Restart Expo. Both devices need the same network and the selected API port must be reachable.

Use HTTPS for distributed native builds; release transport rules may reject local cleartext HTTP. iOS simulator/native builds require macOS/Xcode. Expo Go or a development build must support the installed Expo 57 modules.

Location/photo permissions are configured in app.json. Native sessions use SecureStore; native maps use WebView. Web uses an iframe of the same backend-served Leaflet map.

**Physical Android/iOS checks and signed native builds remain to be performed.** JavaScript exports do not verify native permissions, secure storage, dialer behavior, or release networking.

## Other database options

For Docker, set ELAKAR_DB_PASSWORD in a local .env, then:

    docker compose up -d db

Configure ConnectionStrings__Database, or copy backend/ElakarTechnician.Api/appsettings.Example.json to appsettings.Local.json and fill in your password. Do not run both database options on port 55432. Docker is provided as an alternative and was not executed here.

An existing PostgreSQL/PostGIS service can be used by setting its connection string. The Windows bootstrap never points at an existing data directory. For hosting, use a separate database role and provision PostGIS with appropriate privileges.

## Commands

    npm run lint
    npm run typecheck
    npm run export:web
    npm run export:native
    npm run backend:build
    npm run content:validate
    npm run test:api
    npm run test:web
    npm run test:learning

API tests require the isolated local database setup. They create a disposable database and temporary course fixtures; the published catalog stays empty.

Web tests require the API on 5080, Expo on 8081, and Chrome. They use a fresh Playwright browser profile and remove only the account/photo they create. Set ELAKAR_BROWSER_CHANNEL=msedge for Edge. Screenshots go to .local/ui-checks. Run these tests against the local demo setup.

The learning-browser suite uses a temporary API/course catalog and exercises failure, review, passing and simulated payment. Your published course file stays empty.

Actual results are in [current-plan.md](docs/current-plan.md).

## Configuration and hosting

Server defaults are in backend/ElakarTechnician.Api/appsettings.json. appsettings.Local.json and environment variables override them; environment keys use double underscores.

| Setting | Purpose |
| --- | --- |
| ConnectionStrings:Database | Private PostGIS connection |
| Cors:Origins | Exact allowed web origins |
| Geocoding:BaseUrl | Nominatim host; change without rebuilding the app |
| Maps:TileUrl | OSM-compatible tile service |
| Demo:Enabled | Enable/disable simulated verification/payment |
| ContentPath | Backend-only course catalog |

Back up the database and wwwroot/uploads. The local demo uses public OSM tiles and Nominatim with attribution, explicit searches, caching, and request coordination. Before scaling, select appropriate hosts and coordinate Nominatim traffic across every API instance.

Deploy frontend/API under the same site over HTTPS with matching CORS and secure cookies. Turning demo mode off does not create real verification or payment integrations. Hosting, budget, deadline, and public distribution remain undecided; nothing is deployed.

## Project guidance

- [Product decisions](docs/product.md)
- [Architecture](docs/architecture.md)
- [Current plan and verification](docs/current-plan.md)
- [API contract](docs/api.md)
- [Add course material](docs/course-content.md)
- [Project instructions](AGENTS.md)
- [elakar-plan skill](.agents/skills/elakar-plan/SKILL.md)

Ask “Use elakar-plan to plan the next feature.” Include an implementation request when you want code changes. The skill reads the repository and preserves accepted decisions.
