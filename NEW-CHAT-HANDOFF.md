# Elakar Technician new chat handoff

Prepared 24 October 2026, Asia/Dhaka. Continue the existing application; do not rebuild it from the original mockups. The latest requested change, automatic signup area detection, is complete. No next feature has been selected.

**SDK 58 workspace addendum (24 October 2026):** The owner subsequently requested upgrading for installed SDK 58 Expo Go. The local checkout now uses Expo 58.0.19, React Native 0.88 and React 19.3. This migration is uncommitted and is not present in remote commit `d8da9b5` or the original handoff ZIP. The SDK 57 resume prompt/baseline below is preserved as historical package context; follow current [AGENTS.md](AGENTS.md), [README.md](README.md), [architecture.md](docs/architecture.md) and [current-plan.md](docs/current-plan.md) for current setup and verification.

## Repository baseline

**Private-details workspace addendum (24 October 2026):** A later request is now implemented locally: five signup screens including private present/permanent addresses, optional workshop address, gender and DOB, with editing under View Full Profile. Four details are required by default; workshop is optional. The owner selected the new-step approach and requested clearing old users; 3 previous local users and related records/photos were removed once. Nullable migration 002 preserves legacy accounts elsewhere and never erases data. Public discovery is unchanged. The uncommitted checkout passed 117 API and 376 browser checks, lint/types/web/native exports and independent reviews; see [current-plan.md](docs/current-plan.md). Main API and SDK 58 Expo Go are available on 5080/8081. Physical-device checks remain outstanding. The original four-screen/remote/ZIP baseline below is historical.

- Repository: [RafidRisun/ElakarMechanic](https://github.com/RafidRisun/ElakarMechanic)
- Branch: **`complete_simulation`**, not `main`.
- Verified local and remote branch commit: `d8da9b51eab69b2ddabdbbb78ff3ef2b030dcd7e` — `sign up separated into 4 sections`.
- Existing Windows checkout: `D:\Codes\Elakar Mechanic\ElakarMechanic`.
- Remote `main` is older (`b8814ad`). The latest auth routes, automatic-area hook, tests, and product/architecture records are committed on `complete_simulation`.

For a new checkout, select `complete_simulation` when cloning. In an existing checkout, inspect status before changing branches or pulling; preserve local edits.

At preparation time, `README.md` and `docs/api.md` had uncommitted documentation edits, and `HANDOFF.md` was untracked. Those files were preserved. This new document is also local until explicitly committed/pushed, or attached/pasted into the next chat. No commit, push, deployment or branch change is part of preparing this handoff.

## Paste this into the new chat

```text
Continue my existing Elakar Technician app.

Repository: https://github.com/RafidRisun/ElakarMechanic
Use branch complete_simulation, not main.
Handoff baseline: d8da9b51eab69b2ddabdbbb78ff3ef2b030dcd7e.
Local checkout, if available: D:\Codes\Elakar Mechanic\ElakarMechanic.

First inspect Git status and read AGENTS.md, docs/product.md,
docs/architecture.md, docs/current-plan.md and README.md. If attached,
read NEW-CHAT-HANDOFF.md too. Read the exact Expo 57 docs before code:
https://docs.expo.dev/versions/v57.0.0/

This is Expo 57 / React Native / TypeScript / twrnc with a .NET 10 API
and PostgreSQL/PostGIS. Preserve Bengali-first/English support, urmi
colors, existing fonts, fixed navigation, assets and current design.

Latest completed work: four separate signup screens—credentials,
service, location, optional photo with Skip. The location screen now
automatically detects and displays a read-only approximate area from
GPS, a search selection or an adjusted map pin. Do not re-add its area
input. Keep original pin coordinates and prevent stale lookup results.
Keep final registration/photo submission locking in SignupProvider.

Customers browse without login. Accounts, profiles, listings and awards
are API-backed. Discovery is exactly 500 m, ordered by earned badges
then distance. Only phone verification and bKash payment are simulated;
the published course catalog intentionally stays empty. Do not invent
providers, ratings, job counts, courses or earned badges.

Prior latest verification: 200 affected browser checks, lint, TypeScript,
web and Android/iOS JavaScript exports passed. Physical-device checks
and public deployment remain outstanding. These are historical results,
not checks you have run in this chat.

Do not implement an old proposal or deferred issue just because it is
listed in the docs. If I include a new request, work on that. Otherwise,
briefly confirm that you understand the current state and ask what I
want to work on next. Preserve unrelated work; do not commit, push or
deploy without my request.
```

## Current behavior to preserve

- **Customers:** four service categories; guest browsing; full-screen map beneath fixed navigation; floating search panel; explicit inline Search button, never search while typing; GPS/manual pin selection; one bottom `Search [Category]` action; direct phone dialing.
- **Work onboarding:** `/work`, `/work/nearby`, `/work/badges`, using supplied `assets/images/onboarding` images. Plain white background, no Work/কাজ top-bar title, no onboarding-specific alterations to shared `app-ui.tsx`.
- **Signup:** `/auth` asks name, phone, password and confirmation; `/auth/service` shows vertical service cards; `/auth/location` confirms a pin with automatically detected area; `/auth/photo` offers a JPEG/PNG photo or Skip. Active auth tab is urmi blue. Sign-in is still phone/password only.
- **Location lookup:** selected coordinates are reverse-geocoded through the existing API. Read-only area text updates with pin/language changes. Empty/error results offer Retry; Continue requires a current resolved area. Reverse results must not replace original coordinates with the nearest mapped feature's coordinates. Profile editing still has a manual area field.
- **Signup reliability:** drafts and passwords stay in memory, not URLs or browser storage. Account creation happens at the final step. Failed photo upload can retry or Skip without another registration. Submission locking belongs in the flow provider so browser Back cannot cause duplicate writes.
- **Profile:** photo/name/earned badges, expandable full details, selected service and locked/earned badge cards using `assets/images/badges`. No invented ratings/completed-job figures or service-changing action.
- **Appearance:** white background, twrnc, `colors.urmi` (`#265F8A`) for headings/primary buttons; Li Subha Letterpress Bengali headings; Averia Serif Libre English blue text and Arial for other English text. Android uses system sans-serif where Arial is unavailable. Onboarding descriptions have a local English sans-serif exception. Preserve existing sharp edges and deliberate rounded language-button/map-pin/onboarding-arrow exceptions.

## Read and edit locations

Use the latest accepted decisions in [product.md](docs/product.md), [architecture.md](docs/architecture.md), and [current-plan.md](docs/current-plan.md). Older records intentionally retain superseded proposals, test totals and formerly uncommitted-work notes; do not treat those as current instructions.

| Concern | Main files |
| --- | --- |
| Startup and test prerequisites | [README.md](README.md), [package.json](package.json) |
| Shared colors and typography | [app-ui.tsx](src/components/app-ui.tsx), [fonts.ts](src/constants/fonts.ts) |
| UI copy and language | [translations.ts](src/i18n/translations.ts), [features.ts](src/i18n/features.ts), [i18n-context.tsx](src/context/i18n-context.tsx) |
| Service and badge descriptions | [app-data.ts](src/data/app-data.ts) |
| Signup state and guards | [signup-context.tsx](src/context/signup-context.tsx), [signup-step.tsx](src/components/signup-step.tsx), [auth routes](src/app/auth) |
| Automatic area and map selection | [use-location-area.ts](src/hooks/use-location-area.ts), [auth location](src/app/auth/location.tsx), [location-picker.tsx](src/components/location-picker.tsx) |
| Backend, API and courses | [backend](backend/ElakarTechnician.Api), [API contract](docs/api.md), [course authoring](docs/course-content.md) |

The existing local [HANDOFF.md](HANDOFF.md) is a fuller developer/setup guide. It was not yet in the verified remote commit; attach it separately if the recipient needs it. The repository alone does not include local database records, secrets, installed dependencies, test screenshots or runtime processes.

## Run and verify

Use a supported Node version (`^22.13.0 || >=24.3.0` per package.json), .NET 10 and the README's PostGIS setup. The previously installed system Node 22.12 was too old. Run `npm ci` for a fresh clone, then use two terminals from the project root:

```powershell
# Terminal 1: prepare/reuse the isolated database and run the API
powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1
```

```powershell
# Terminal 2: web app
npm run web
```

Expected local ports are PostgreSQL 55432, API 5080, Expo 8081. Check active processes first; do not stop unrelated or user-owned sessions. For Expo Go on a physical phone, follow README: bind the API to the LAN, set `EXPO_PUBLIC_API_URL` to the PC's current LAN address, and restart Expo. Do not copy an old IP or use localhost for the phone's API.

Choose checks appropriate to the next change: `npm run lint`, `npm run typecheck`, `npm run export:web`; `npm run backend:build` and `npm run test:api` for backend behavior; the `test:auth`, `test:location`, `test:fonts`, `test:profile`, `test:onboarding` and `test:web` scripts for affected journeys. Use only local test environments. Browser tests need Chrome and the documented runtime setup; real-account tests clean up their own fixtures.

The last area follow-up passed 109 auth, 54 location, 22 typography and 15 account/discovery browser checks, plus lint, TypeScript and web/native JavaScript exports. A live Bengali reverse lookup also succeeded. Earlier onboarding/profile checks are recorded separately. Do not add historical suite totals or claim they were rerun during handoff preparation.

## Remaining limitations and decisions

- Physical Android/iOS GPS, permissions, photo picking, navigation, sessions and dialer checks remain unverified; JS exports do not prove device behavior.
- At 320 px, existing service-card illustrations can overlap Bengali description text. A focused layout fix is deferred, not authorized by this handoff.
- Refresh discards the signup draft. In the tested Expo web build, browser Forward can rebuild the route tree and restart signup; normal Back retains input. Do not persist passwords to hide this limitation.
- Signup requires a successful area lookup. If registration commits but its response is lost, retry can report an existing phone number; recovery is sign-in, not a second account.
- Course content must come from the owner. Real SMS/payment, password recovery, booking, ratings and completed-job counts are outside the current milestone.
- Hosting, budget, public distribution, signed builds and production/security/asset-license review remain open. Prior dependency-audit findings need a fresh check before release; do not apply incompatible Expo downgrades automatically.

No application code changed for this handoff. The repository branch/commit and document links were checked; application suites were not rerun for this documentation-only task.
