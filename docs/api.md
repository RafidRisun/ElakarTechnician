# API contract

Base URL for local development: http://localhost:5080/api. JSON uses camelCase. Errors return a code property; the client translates that code.

## Authentication

Native clients send X-Elakar-Client: native and use the returned opaque token in Authorization: Bearer. Tokens are stored with Expo SecureStore.

Web clients send X-Elakar-Client: web, an allowed Origin, and credentials: include. Successful registration/login sets an HttpOnly, SameSite=Lax cookie scoped to /api; the JSON token is null. HTTPS requests receive Secure cookies. The API allowlist must match the frontend origin.

Sessions expire after 30 days. Sign-out revokes the current server session. Passwords use ASP.NET Core Identity's password hasher; only SHA-256 hashes of random session tokens are stored. Recovery is outside this milestone.

| Method | Path | Request / result |
| --- | --- | --- |
| POST | /auth/register | name, phone, password, service, area, latitude, longitude, presentAddress, permanentAddress, workshopAddress, gender, dateOfBirth → profile and token |
| POST | /auth/login | phone, password → profile and token |
| POST | /auth/logout | Revoke current session |
| GET | /me | Private provider profile, saved coordinates and earned badges |
| PUT | /me | name, area, latitude, longitude and the five private details below → updated own profile |
| POST | /me/verify-demo | confirmSimulation: true → demo-verified own profile |
| POST | /me/photo | base64 JPEG/PNG, maximum decoded size 3 MB → updated profile |
| GET | /me/pending-badges | Latest unpaid badge-qualifying passing attempt per unearned badge |

Phone numbers accept Bangladesh mobile format with optional +88/88 prefix; normalization stores 01XXXXXXXXX. Password length is 10–128 characters. Name is 2–100 characters and approximate area is 2–160. Signup resolves the approximate area automatically from the selected pin and sends it with the original coordinates. The profile editor still allows editing that approximate area, separately from private full addresses.

Registration and profile updates require `presentAddress` and `permanentAddress` (trimmed, 2–500 characters), `gender` (`male`, `female` or `other`), and `dateOfBirth` (strict ISO `YYYY-MM-DD`, a real date no later than UTC today). There is no minimum age rule. `workshopAddress` is optional: omitted/null/blank becomes null; a supplied address is trimmed and must be 2–500 characters. Updates send all four required details as well as the existing name/area/location fields; clear a workshop address with null or blank text.

Authenticated profile responses include all five private fields. Legacy rows can return null for these fields; the additive `002_provider_details.sql` migration does not invent personal data or erase users. Errors use `invalid_present_address`, `invalid_permanent_address`, `invalid_workshop_address`, `invalid_gender` and `invalid_date_of_birth`. The app chooses DOB through a native/browser date picker, keeps its private draft/display in DD/MM/YYYY and sends ISO without timezone conversion. The shared validator retains Bengali-digit support for existing drafts.

## Guest discovery

GET /providers?service=Electrician&latitude=23.81&longitude=90.41&page=0

The API always applies 500 metres. There is no accepted radius option. It filters by service and simulated verification, orders by distinct earned badge count descending, distance ascending, then ID for deterministic ties. Each page contains at most 20 providers, with hasMore and page.

Public fields: id, name, service, phone, area, photoUrl, badges. Present/permanent/workshop addresses, gender, DOB, exact coordinates, session data and password hashes are absent. A photoUrl is relative to the API origin. No online-presence check is performed.

Offset pagination is suitable for this small demo; rankings can shift if providers earn badges while a customer pages through results. The client removes duplicate IDs when appending.

## Learning

| Method | Path | Behavior |
| --- | --- | --- |
| GET | /courses/{badge} | Provider-service course with bilingual lessons/blocks, public quiz questions, revision, sequential completed count and passedQuizIds |
| POST | /courses/{badge}/lessons/{index}?revision={revision} | Review the next zero-based lesson; cannot cross an unpassed quiz group |
| POST | /courses/{badge}/quizzes/{quizId} | `{answers: number[], revision: string}` → server-scored group attempt |
| POST | /courses/{badge}/quiz | Legacy schema1 only: ten answers → final attempt |
| GET | /attempts/{id} | Owner-only score, total, quizId, qualifiesBadge, pass/payment state and price |
| POST | /attempts/{id}/pay-demo | `{confirmSimulation: true}`; requires an owned qualifying pass; awards one distinct badge |

Schema2 courses include stable `id`, `schemaVersion`, content-hash `revision`, `quizzes`, `passedQuizIds`, `passPercent: 80` and `questionCount`. Quizzes explicitly identify their ordered `lessonIds`; a group can cover two lessons. Questions contain English/Bengali text and four options, without the correct answer. Lessons support heading, paragraph, list, table and local-image blocks. `completed` counts sequential reviewed lessons, rather than passed quizzes.

Each quiz has five or ten questions; 80% passes (4/5 or 8/10). The API requires all of that group's lessons reviewed and all earlier groups passed. Failure resets review to the beginning of that group; earlier passes remain. Repeating a passed group returns its existing successful attempt. Only the pass that completes every group has `qualifiesBadge: true`; earlier passes cannot enter pending payments or unlock a badge.

Every schema2 lesson/quiz mutation requires the loaded revision. Missing/stale revisions return 409 `content_changed`; refetch the course before continuing. Unmet lesson/group prerequisites return 409 `review_lessons`. Using the legacy quiz endpoint for schema2 returns 409 `quiz_group_required`; malformed answers return 400 `answer_all`. Payment for a nonpassing/nonqualifying attempt returns 409 `quiz_not_passed`. Foreign attempts return 404 `not_found`.

Progress, quiz passes and attempts share a transaction lock. Payment and badge writes are transactional and idempotent. An updated content revision starts separate progress; previously earned badges and recorded qualifying attempts remain eligible. Migration003 preserves old attempts as ten-question qualifying attempts. Schema1 fixtures retain their original final-quiz/full-reread behavior. The payment endpoint performs no actual bKash operation and requests no financial credentials.

An unavailable badge/service course returns `content_not_ready`. The app shows its coming-soon state. See [course-content.md](course-content.md) for publication and source coverage.

## Maps and operations

GET /config returns the configured tile URL and demo flag. GET /geocode supports explicit q search or latitude/longitude reverse lookup, plus language bn/en. Nominatim requests are cached for 24 hours and globally serialized to at most one every 1.1 seconds per API instance.

GET /places/suggest?q=Dhaka&language=en returns up to five `{name, latitude, longitude}` places from Photon for explicitly submitted customer place searches. Trimmed queries shorter than three characters return an empty array without contacting upstream; over 160 characters is `invalid_request`. Results are cached for 24 hours and upstream requests start at least 1.1 seconds apart per instance. Requests honor cancellation. Invalid upstream coordinates are excluded; upstream/JSON failures return 503 `geocoding_unavailable`. English uses Photon's `lang=en`; Bengali uses local/default names, not the unsupported `lang=bn`. Configure `PlaceSuggestions:BaseUrl` and `PlaceSuggestions:Enabled`. This endpoint does not use Nominatim.

GET /health verifies database access and reports demo mode and course count. SQL migrations run on startup inside a transaction with an advisory lock.

Auth actions have a 30-request/minute/IP limit; general API routes have 180/minute/IP. Uploaded photos and JSON bodies are size-bounded. Demo mode is configured by Demo:Enabled. Turning it off disables simulated verification and payment; it does not turn them into real services.
