# Elakar Technician developer handoff

Prepared 25 October 2026, Asia/Dhaka. Start with [NEW-CHAT-HANDOFF.md](NEW-CHAT-HANDOFF.md) for the paste prompt, application baseline, completed behavior, exact curriculum table, current runtime and remaining work. The source baseline is local commit `8f4bceb9c1a628a0b1812e28e4817cb758509877` (`Lessons added`), branch `complete_simulation`.

## Package contents

The ZIP has a single `ElakarTechnician` root containing the tracked application source/assets, both updated handoff guides, `RESUME-PROMPT.txt`, `HANDOFF-MANIFEST.json`, selected verification reports in `evidence`, and all 35 supplied lesson/quiz PDFs plus 21 original lesson images under `reference-materials`. The manifest lists the other packaged files' sizes and SHA-256 hashes; the adjacent `.zip.sha256` file checks the whole ZIP.

Application code is the committed baseline above; the two handoff guides are documentation updates after that commit. GitHub availability was not checked. Git history, installed dependencies, `.env`, local app settings, credentials, database files, uploaded provider photos, generated builds and signing keys are excluded. Existing local accounts and credentials remain in the original workspace. This source package needs setup on a new machine.

## Read before editing

Read [AGENTS.md](AGENTS.md), [product decisions](docs/product.md), [architecture](docs/architecture.md), [current plan](docs/current-plan.md), [README](README.md) and the exact [Expo SDK 58 docs](https://docs.expo.dev/versions/v58.0.0/). Current accepted behavior supersedes historical empty-course, SDK 57 and earlier profile/signup descriptions. A proposal in an old plan is not authorization to build it.

For curriculum edits also read [source coverage](docs/course-sources.md), [trade editorial audit](docs/course-trade-audit.md), [publication manifest](docs/course-publication-manifest.json) and [authoring](docs/course-content.md). Preserve all explicit combined groups and corrections accompanying inaccurate source diagrams. Keep answers backend-only. Stable IDs, revisions and ICourseCatalog prepare a future publisher; there is no admin dashboard.

## Setup on Windows

Use Node 24 or package.json's supported engine range, .NET 10, PostgreSQL 18 and PostGIS 3.6. The old system Node 22.12 is unsupported. On the existing PC, supported Node is available at `C:/Users/User/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe`. A new checkout needs `npm ci` and the README's database prerequisites.

Check existing listeners before starting duplicates. For a stopped local environment, open PowerShell:

```powershell
cd "D:\Codes\Elakar Mechanic\ElakarMechanic"
powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1 -DatabaseOnly
dotnet run --project backend/ElakarTechnician.Api -- --urls http://0.0.0.0:5080
```

In another terminal with supported Node on PATH:

```powershell
cd "D:\Codes\Elakar Mechanic\ElakarMechanic"
$env:EXPO_PUBLIC_API_URL = "http://192.168.68.105:5080"
npx expo start --go --lan --port 8081 --clear --max-workers 2
```

Replace the IP with the PC's current LAN address. The phone uses the PC address, not localhost. API health must return `{"status":"ok","demo":true,"courseCount":5}`. Expo Go must support SDK 58. Keep Expo online; last verified account is `rafidrisun`. Check `npx expo whoami` before assuming login is needed. Follow README for LAN permissions/firewall or account mismatch.

The bootstrap reuses persistent `.local/pgdata`; startup/migrations do not erase users. Never repeat the earlier one-time reset. Keep local credentials, uploaded photos, awards and pending attempts intact. The ZIP is not a database backup.

## Verification for future changes

Select checks for the changed behavior; recorded historical totals are in NEW-CHAT-HANDOFF.md.

```powershell
npm run lint
npx tsc --noEmit
npx expo export --platform web
npm run backend:build
npm run test:api
node scripts/validate-course-content.cjs
node scripts/validate-trade-curriculum.cjs
```

`npm run test:web` covers real account/discovery behavior. README documents focused signup, profile, editor, location, fonts, onboarding and safe-area checks. `python scripts/test-modular-courses-api.py` covers grouped backend behavior.

For actual trade journeys, build a web export using `EXPO_PUBLIC_API_URL=http://localhost:5101`, serve it on port 8082 as documented, then run `python scripts/test-trade-publication.py`. `ELAKAR_NODE` and `ELAKAR_TEST_API_DLL` select supported Node and an isolated backend build. Each trade gets its own disposable API/database to respect the unchanged request limiter. The fixture removes only its own databases; it leaves published content and main accounts intact. A temporary localhost export must not replace the phone runtime.

Selected evidence in this ZIP records the 318 actual trade checks, 69 modular UI regressions, content review, build/static checks and runtime verification. Handoff preparation checked the current commit/status, live API/Expo manifest, local links, package membership and checksums; application suites were not rerun for documentation-only changes. Physical Android/iOS testing remains outstanding.

## Continue work

Preserve Bengali-first/English support, existing typography/assets, shared UI, Technician display copy and canonical API category keys. Preserve sequential grouped review, 80% scoring, server ownership/revision checks, idempotent final payment and badge awards. Keep native/UI behavior separate from a successful JS bundle export when reporting verification.

No next feature is selected. Wait for the owner's next request rather than starting an old proposal, admin dashboard or deployment. Do not reset data, commit or push merely to complete this handoff.
