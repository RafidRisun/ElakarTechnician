# Elakar Technician new chat handoff

Prepared 25 October 2026, Asia/Dhaka. The application and supplied curriculum are implemented locally. Continue the existing application; no next feature has been selected.

## Source baseline

- Workspace: `D:\Codes\Elakar Mechanic\ElakarMechanic`.
- Repository: [RafidRisun/ElakarMechanic](https://github.com/RafidRisun/ElakarMechanic).
- Branch: `complete_simulation`.
- Local application commit: `8f4bceb9c1a628a0b1812e28e4817cb758509877` — `Lessons added`.
- The working tree was clean before handoff preparation. This request updates only `HANDOFF.md` and `NEW-CHAT-HANDOFF.md` after that commit. GitHub availability was not checked, and the branch has no configured upstream. The accompanying ZIP supplies the current local source.

Read [AGENTS.md](AGENTS.md), [product decisions](docs/product.md), [architecture](docs/architecture.md), [current plan](docs/current-plan.md), [README](README.md) and [developer handoff](HANDOFF.md). Historical plans retain superseded behavior. SDK 57, four signup steps, immediate profile-photo saves, always-visible onboarding, an empty catalog and missing Figma exports are obsolete states.

## Paste into the next chat

```text
Continue my existing Elakar Technician application.

Workspace: D:\Codes\Elakar Mechanic\ElakarMechanic
Branch: complete_simulation
Local application baseline: 8f4bceb9c1a628a0b1812e28e4817cb758509877
Commit title: Lessons added

Read NEW-CHAT-HANDOFF.md, AGENTS.md, docs/product.md,
docs/architecture.md, docs/current-plan.md and README.md. If I attached
the ZIP, extract ElakarTechnician and read HANDOFF.md too.
Inspect Git status and preserve newer changes. GitHub availability of
this commit was not checked; the ZIP includes the local source.

This is Expo SDK 58 / Expo 58.0.19, React Native 0.88, React 19.3,
TypeScript/twrnc, .NET 10 and PostgreSQL/PostGIS. Before application code,
read https://docs.expo.dev/versions/v58.0.0/ . Preserve Bengali-first UI,
English support, fonts, original assets and Technician wording.

Completed: five-step signup/private details/DOB picker; separate profile,
full-profile and edit screens; photos uploaded on Save; shared map editing;
logged-in onboarding bypass; and all five bilingual courses. There are
22 lessons, 17 quiz groups, 140 questions and 21 original diagrams.
Preserve explicit combined groups, 80% passing, failed-group reread,
saved earlier passes and final-only simulated badge payment.
The empty-catalog and missing-export blockers are resolved.

Read docs/course-sources.md, docs/course-trade-audit.md and
docs/course-publication-manifest.json before changing curriculum.
Keep bilingual corrections with inaccurate source diagrams and keep
answer keys backend-only. Future admin publishing is prepared through
stable IDs/revisions and ICourseCatalog; there is no admin dashboard.

Expo Go/API were live at exp://192.168.68.105:8081 and
http://192.168.68.105:5080, SDK 58.0.0, API courseCount 5,
last verified Expo CLI account rafidrisun. Recheck IPs/processes first.
Preserve existing data, .local/pgdata, credentials and uploaded photos.
The earlier database wipe happened once; do not repeat it.
Only phone verification and BDT 200 bKash payment are simulated.

Recorded prior checks: 318 published-course/API/browser checks,
69 modular UI regressions, lint, TypeScript, web export and backend build
passed. These are historical results, not checks run by this new chat.
Physical Android/iOS behavior remains unverified.

Work on my next request. Do not start old proposals simply because they
appear in plans. If I give no new request, confirm readiness and ask what
I want next. Do not reset data, commit, push or deploy by default.
```

## Implemented behavior

The stack is Expo 58.0.19, React Native 0.88, React 19.3, TypeScript, Expo Router, twrnc, .NET 10 and PostgreSQL 18/PostGIS 3.6. The installed Expo Go supports SDK 58.0.0. Use Node 24 or package.json's exact supported engine range; the previously installed system Node 22.12 was too old. Read the exact [Expo 58 documentation](https://docs.expo.dev/versions/v58.0.0/) before application edits.

Signup has five screens: credentials, private personal details, service, confirmed map location and optional photo/Skip. Present/permanent addresses, gender and DOB are currently required; workshop address is optional. These full details remain private. DOB uses a platform date picker/browser calendar. Drafts and passwords stay in memory. The location step automatically detects a read-only area for the original selected coordinates, with stale-response protection and retry. Final submission locking belongs to SignupProvider; a photo retry must not create another account.

Profile overview, Full Profile and Edit Profile are separate routes. Selected Service reuses Hire's illustrated card and remains read-only. Sign Out is red. Change Location opens the shared signup map; confirmation changes the draft, and Save persists it. Photo selection previews only; Save uploads it. Separate profile/photo API writes disclose partial failure and retain the photo for retry. The redundant `/badges` screen is removed; profile badge cards enter learning. The onboarding route `/work/badges` remains.

Signed-in providers bypass every Work onboarding step after account restoration; guests retain the three-step introduction. Visible copy uses Technician/টেকনিশিয়ান. Existing service keys (`Electrician`, `Fridge Mechanic`, `AC Mechanic`, `TV Mechanic`), route filenames and repository identifiers stay stable.

Customers browse as guests, select a location and find eligible providers within exactly 500 m, ranked by earned badges then distance. Providers remain discoverable while offline. Phone contact opens the device handler. Accounts, sessions, private details, locations, photos, progress, attempts and awards use the real API/database. Only phone verification and BDT 200 bKash payment are simulations. No sample providers, ratings or completed-job counts are inserted.

Preserve the white background, urmi blue, original illustrations, Li Subha Letterpress Bengali headings, Averia Serif Libre blue English text and Arial/system sans-serif elsewhere. Reuse shared UI, language context and twrnc patterns.

## Published curriculum

| Course | Stable ID | Lessons | Groups | Questions | Images | Quiz boundaries |
| --- | --- | --- | --- | --- | --- | --- |
| Common Safety | `common-safety` | 3 | 3 | 15 | 0 | 1; 2; 3 |
| Electrician | `fundamental-electrician` | 4 | 3 | 25 | 6 | 1; 2–3; 4 |
| Refrigerator | `fundamental-fridge` | 5 | 3 | 30 | 5 | 1; 2–3; 4–5 |
| Split AC | `fundamental-ac` | 5 | 4 | 30 | 5 | 1; 2; 3; 4–5 |
| TV | `fundamental-tv` | 5 | 4 | 40 | 5 | 1; 2; 3; 4–5 |
| Total | | 22 | 17 | 140 | 21 | |

Every title, body block, legend, question and choice has English and Bengali fields. The owner supplied 35 PDFs and 21 images at `D:/Kaaj/pdf` and `D:/Kaaj/Pics`; copies are included under the ZIP's `reference-materials` folder. Electrician lesson 1 combines source parts 1.1–1.3 into one logical lesson. TV 4/5 repeat diagnosis text in the PDFs; the implementation reconciles their different diagrams and supplied quiz facts without inventing repair procedures.

Quizzes follow each lesson or the explicit combined group, requiring 80% (4/5 or 8/10). Failure resets only its group's review, preserving earlier passes. Only the final qualifying attempt after every group passes permits simulated payment. Pass/payment writes are idempotent. Stable IDs, content revisions, bilingual rich blocks and `ICourseCatalog` prepare future admin publishing; the admin dashboard is not built. Existing awards and qualifying pending attempts survive content revisions.

Original images retain their pixels: 19 PNGs copied byte-for-byte and two JPEGs encoded as PNG with identical decoded pixels. English diagram labels have bilingual legends. Known inaccurate drawings have specific adjacent corrections, including Electrician's wrong earth symbol and TV's inaccurate capacitor/output-rail drawing. Keep those warnings with the images. Unsafe source instructions were corrected in both languages, and the audit records every source question/key decision.

Read [source coverage](docs/course-sources.md), [editorial audit](docs/course-trade-audit.md), [publication manifest](docs/course-publication-manifest.json) and [authoring guide](docs/course-content.md) before changing content. Answers remain in the backend catalog, never in frontend code or public assets.

## Runtime snapshot

Live API health and the Expo manifest were rechecked during handoff preparation:

| Service | Address | PID at check |
| --- | --- | --- |
| PostgreSQL/PostGIS | `127.0.0.1:55432` | 30264 |
| LAN API | `http://192.168.68.105:5080` | 37104 |
| Expo Go | `exp://192.168.68.105:8081` | 34308 |

API health: `{"status":"ok","demo":true,"courseCount":5}`. Expo manifest: SDK 58.0.0, host `192.168.68.105:8081`. Last verified CLI account: `rafidrisun`. Recheck addresses and process identities before stopping/restarting anything. Expo runs online with `--go --lan --port 8081 --clear --max-workers 2`. The current API uses `.local/course-implementation/publication/api-build/ElakarTechnician.Api.dll`, with the source backend as its working directory.

Main records were preserved during publication: one provider/session, no progress/attempts/awards, migrations 001–003 recorded once. These are existing local records, not packaged seed data. The owner-requested wipe removed three older users once in the earlier private-details task. Never repeat that historical reset or delete `.local/pgdata`, `.local/db-password.txt` or uploads as a restart shortcut.

The ZIP excludes local database records, secrets, dependencies and running processes. The same workspace retains them; a new machine needs README setup and will not inherit existing accounts.

## Verification and remaining work

Recorded 25 October results: 318 actual trade-course/API/browser checks (76 Electrician, 80 Fridge, 81 AC, 81 TV), plus 69 modular UI regressions. These cover every trade in both languages, image loading/geometry, combined boundaries, source scoring, failed-group reread/reload/resume, saved earlier passes, final-only payment and one award. Lint, TypeScript, 23-route web export, backend build (zero warnings/errors), Node content/release validators and backend catalog validation passed. Independent source/translation/key review passed after five localized corrections.

A long-lesson transition first failed because the ScrollView retained its offset. Keying the lesson screen to the derived current lesson index fixes it; preserve this behavior. Rapid quiz Next/Back uses captured bounded targets to prevent skipped/negative indices. Keep synchronous request locks, focus cancellation, ownership and revision checks. Current-source live iOS bundling returned HTTP 200 with the LAN API and no temporary localhost:5101; all 21 live asset hashes matched. This does not establish physical-device behavior.

Earlier 24 October records include 31 modular API checks, 117 existing API checks, profile/editor regressions and Android/iOS Hermes exports. These are separate historical phases. Full application suites were not rerun for this documentation-only handoff.

Physical Android/iOS rendering, input alignment, date/photo pickers, GPS, permissions, secure-session restoration, gestures/navigation and dialer behavior remain unverified. An existing 320 px service-card illustration/text overlap is deferred. Signup refresh intentionally discards drafts; SDK 58 Back/Forward retains the mounted draft. If registration commits but its response is lost, recovery can require sign-in. Profile and photo saves remain separate operations.

Hosting, signed distribution, production review, real SMS/payment, password recovery, bookings, ratings/job counts and an admin dashboard remain future scope. No next feature is selected. Do not treat historical plans as current authorization.

## Main files

| Area | Files |
| --- | --- |
| Signup/profile | [auth routes](src/app/auth), [profile routes](src/app/profile), [signup context](src/context/signup-context.tsx), [profile context](src/context/profile-context.tsx) |
| Shared UI/language | [app-ui.tsx](src/components/app-ui.tsx), [translations](src/i18n/translations.ts), [feature copy](src/i18n/features.ts) |
| Learning UI | [lessons](src/app/lessons.tsx), [quiz](src/app/quiz.tsx), [results/payment](src/app/badge-complete.tsx), [rich blocks](src/components/lesson-blocks.tsx), [progress](src/lib/course-progress.ts) |
| Backend learning | [catalog](backend/ElakarTechnician.Api/Content/courses.json), [catalog boundary](backend/ElakarTechnician.Api/CourseCatalog.cs), [endpoints](backend/ElakarTechnician.Api/LearningEndpoints.cs), [migration 003](backend/ElakarTechnician.Api/Sql/003_modular_courses.sql) |
| Validation | [generic validator](scripts/validate-course-content.cjs), [trade validator](scripts/validate-trade-curriculum.cjs), [actual trade fixture](scripts/test-trade-publication.py), [trade UI tests](scripts/test-trade-curriculum-web.cjs) |

Full local evidence remains under `.local/course-implementation/publication` and `.local/ui-checks/trade-publication`. Selected reports are included under the ZIP's `evidence` folder. No application code, database data, runtime state, commit or deployment was changed while preparing this handoff.
