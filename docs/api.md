# API contract

Base URL for local development: http://localhost:5080/api. JSON uses camelCase. Errors return a code property; the client translates that code.

## Authentication

Native clients send X-Elakar-Client: native and use the returned opaque token in Authorization: Bearer. Tokens are stored with Expo SecureStore.

Web clients send X-Elakar-Client: web, an allowed Origin, and credentials: include. Successful registration/login sets an HttpOnly, SameSite=Lax cookie scoped to /api; the JSON token is null. HTTPS requests receive Secure cookies. The API allowlist must match the frontend origin.

Sessions expire after 30 days. Sign-out revokes the current server session. Password reset revokes every session belonging to that provider. Passwords use ASP.NET Core Identity's password hasher. The database stores SHA-256 hashes of random session tokens.

| Method | Path | Request / result |
| --- | --- | --- |
| GET | /config | Includes `verificationMode` (`sms` or `demo`) for signup. |
| POST | /auth/phone-verification/send | `{phone}` requests a signup code. |
| POST | /auth/register | `name`, `phone`, `password`, `service`, `area`, `latitude`, `longitude`, `presentAddress`, `permanentAddress`, `workshopAddress`, `gender`, `dateOfBirth`. SMS mode also requires `challengeId` and six-digit `code`. Consumes the signup proof and creates the verified provider in one transaction. Returns the profile and session. |
| POST | /auth/login | phone, password → profile and token |
| POST | /auth/password-reset/send | `{phone}` requests a recovery code. Only an account with a real verification timestamp can receive it. |
| POST | /auth/password-reset/confirm | `{phone, challengeId, code, newPassword}` consumes the recovery code, changes the password and revokes all provider sessions in one transaction. Returns 204. Sign in separately. |
| POST | /auth/logout | Revoke current session |
| GET | /me | Private provider profile with `phoneVerified`, `verificationMode`, saved coordinates and badges. |
| PUT | /me | name, area, latitude, longitude and the five private details below → updated own profile |
| POST | /me/verify-demo | confirmSimulation: true → demo-verified own profile |
| POST | /me/phone-verification/send | Authenticated request for a code to the signed-in provider's registered phone. |
| POST | /me/phone-verification/confirm | `{challengeId, code}` consumes the account verification proof and returns the updated private profile. |
| POST | /me/photo | base64 JPEG/PNG, maximum decoded size 3 MB → updated profile |
| GET | /me/pending-badges | Latest unpaid badge-qualifying passing attempt per unearned badge |

All three send routes return `challengeId`, `expiresAt`, `resendAt` and `delivery` on acceptance. For recovery, `delivery: "accepted"` means the API accepted the request. The response is the same for a verified account, an unverified account and an unknown number. Signup and account verification can also return `unknown` for an uncertain gateway response. If the SMS arrives after an uncertain submission, its code is usable.

All three purposes share the same rolling 30-minute limits of five SMS per normalized phone and five across the app, with a 60-second per-phone cooldown. Reservations count before dispatch, including rejected and uncertain submissions. Codes expire after five minutes or five wrong attempts. Recovery requires a code bound to the verified provider, registered phone and reset purpose. The registered number cannot be changed. There is no alternate recovery channel.

Phone numbers accept Bangladesh mobile format with optional +88/88 prefix; normalization stores 01XXXXXXXXX. Password length is 10–128 characters. Name is 2–100 characters and approximate area is 2–160. Signup resolves the approximate area automatically from the selected pin and sends it with the original coordinates. The profile editor still allows editing that approximate area, separately from private full addresses.

Registration and profile updates require `presentAddress` and `permanentAddress` (trimmed, 2–500 characters), `gender` (`male`, `female` or `other`), and `dateOfBirth` (strict ISO `YYYY-MM-DD`, a real date no later than UTC today). There is no minimum age rule. `workshopAddress` is optional: omitted/null/blank becomes null; a supplied address is trimmed and must be 2–500 characters. Updates send all four required details as well as the existing name/area/location fields; clear a workshop address with null or blank text.

Authenticated profile responses include all five private fields. Legacy rows can return null for these fields; the additive `002_provider_details.sql` migration does not invent personal data or erase users. Errors use `invalid_present_address`, `invalid_permanent_address`, `invalid_workshop_address`, `invalid_gender` and `invalid_date_of_birth`. The app chooses DOB through a native/browser date picker, keeps its private draft/display in DD/MM/YYYY and sends ISO without timezone conversion. The shared validator retains Bengali-digit support for existing drafts.

## Guest discovery

GET /providers?service=Electrician&latitude=23.81&longitude=90.41&page=0

The API applies a 500-metre radius. It filters by service and the current verification mode. SMS mode requires a real verification timestamp. Demo mode selects demo-verified providers. Results are ordered by applicable badge count descending, distance ascending and then ID. Each page contains at most 20 providers, with hasMore and page.

Public fields: id, name, service, phone, area, photoUrl, badges. Present/permanent/workshop addresses, gender, DOB, exact coordinates, session data and password hashes are absent. A photoUrl is relative to the API origin. No online-presence check is performed.

Offset pagination is suitable for this small demo; rankings can shift if providers earn badges while a customer pages through results. The client removes duplicate IDs when appending.

## Learning

| Method | Path | Behavior |
| --- | --- | --- |
| GET | /courses/{badge} | Provider-service course with bilingual lessons, quiz metadata, revision, sequential completed count and passedQuizIds. Fixed groups include public questions. Randomized groups expose attemptSize and an empty questions array. |
| POST | /courses/{badge}/lessons/{index}?revision={revision} | Review the next zero-based lesson; cannot cross an unpassed quiz group |
| POST | /courses/{badge}/quizzes/{quizId}/draw?revision={revision} | Start or resume the eligible bank attempt. Returns `{id, questions}` with the saved bilingual questions in display order. |
| POST | /courses/{badge}/quizzes/{quizId} | Submit `{answers, revision, drawId}` for the selected bank questions. Fixed groups accept `{answers, revision}`. Returns the server-scored group attempt. |
| POST | /courses/{badge}/quiz | Legacy schema1 only: ten answers → final attempt |
| GET | /attempts/{id} | Owner-only score, total, quizId, qualifiesBadge, pass/payment state and price |
| POST | /attempts/{id}/invoice | Create or reopen the signed-in provider's non-expiring invoice using an owned final qualifying pass. No request fields. Returns 200 for both creation and retry. |
| GET | /me/invoices/{reference} | Read the same invoice by numeric reference under the signed-in provider's session. A foreign or unknown reference returns 404. |
| POST | /attempts/{id}/pay-demo | `{confirmSimulation: true}`; requires an owned qualifying pass; awards one distinct badge |

Schema2 courses include stable `id`, `schemaVersion`, content-hash `revision`, `quizzes`, `passedQuizIds` and `passPercent: 80`. The course-level `questionCount` sums the questions shown across the groups. The course-level `passScore` is the minimum score for the next outstanding group, or the last group once the course is complete. Each group identifies its ordered `lessonIds` and may cover multiple lessons. Public questions contain English/Bengali text and four options. Lessons support heading, paragraph, list, table and local-image blocks. `completed` counts sequential reviewed lessons.

The admin sets `attemptSize` independently for each randomized group, from 1 through the number of questions in its bank. The passing score is 80% of the number drawn, rounded up. The API opens the draw after the provider reviews every lesson in the group and passes all earlier groups. The server samples distinct question positions from the immutable group revision and saves their order with the provider, revision and group. Reopening the draw returns the same questions. Resubmitting a graded draw in its revision returns the recorded result, including a failure. Failure resets review to the beginning of that group. Rereading those lessons opens a fresh draw. Earlier group passes stay saved. Only the pass completing every group has `qualifiesBadge: true`.

Every schema2 lesson/quiz mutation requires the loaded revision. Missing/stale revisions return 409 `content_changed`; refetch the course before continuing. Unmet lesson/group prerequisites return 409 `review_lessons`. Using the legacy quiz endpoint for schema2 returns 409 `quiz_group_required`; malformed answers return 400 `answer_all`. Payment for a nonpassing/nonqualifying attempt returns 409 `quiz_not_passed`. Foreign attempts return 404 `not_found`.

Progress, quiz passes and attempts share a transaction lock. Payment and badge writes are transactional and idempotent. An updated content revision starts separate progress; previously earned badges and recorded qualifying attempts remain eligible. Migration003 preserves old attempts as ten-question qualifying attempts. Schema1 fixtures retain their original final-quiz/full-reread behavior. The payment endpoint performs no actual bKash operation and requests no financial credentials.

An unavailable badge/service course returns `content_not_ready`. The app shows its coming-soon state. See [course-content.md](course-content.md) for publication and source coverage.

Invoice responses contain `reference` (a decimal string), `providerName`, `badge`, `courseRevision`, `amountBdt`, `recipient`, `supportPhone`, `createdAt` (UTC), `enabled` and `version`. Version zero means manual activation has yet to occur. GET `/me/invoices` includes the owner's previously activated or disabled badges. A foreign attempt returns 404 and an owned failing or intermediate attempt returns 409 `quiz_not_passed`. An earlier qualifying revision remains valid for the first request and all later retries.

GET `/config` exposes `badgePaymentMode`. The default `manual` enables invoice creation and admin badge review. Set `Badges__PaymentMode=demo` to exercise the legacy simulated payment using demo awards. `Demo__Enabled` also has to be true for the simulation. In manual mode, the profile, discovery cards and ranking read enabled manual badges, and the simulated pay action returns 403.

Under the separate admin session, GET `/admin/providers?q=&after=&limit=` lists providers with their latest invoice and supports phone/reference search. GET `/admin/providers/{id}` returns the module and invoice context. PUT `/admin/providers/{id}/badges/{badge}` accepts the reviewed reference, desired enabled state and expected version. A changed state creates one history entry. A stale conflicting update returns 409.

## Maps and operations

GET /config returns the configured tile URL and demo flag. GET /geocode supports explicit q search or latitude/longitude reverse lookup, plus language bn/en. Nominatim requests are cached for 24 hours and globally serialized to at most one every 1.1 seconds per API instance.

GET /places/suggest?q=Dhaka&language=en returns up to five `{name, latitude, longitude}` places from Photon for explicitly submitted customer place searches. Trimmed queries shorter than three characters return an empty array without contacting upstream; over 160 characters is `invalid_request`. Results are cached for 24 hours and upstream requests start at least 1.1 seconds apart per instance. Requests honor cancellation. Invalid upstream coordinates are excluded; upstream/JSON failures return 503 `geocoding_unavailable`. English uses Photon's `lang=en`; Bengali uses local/default names, not the unsupported `lang=bn`. Configure `PlaceSuggestions:BaseUrl` and `PlaceSuggestions:Enabled`. This endpoint does not use Nominatim.

GET /health verifies database access and reports demo mode and course count. SQL migrations run on startup inside a transaction with an advisory lock.

Auth actions have a 30-request/minute/IP limit. General API routes have 180/minute/IP. Uploaded photos and JSON bodies are size-bounded. SMS verification is required when `Sms:Enabled` is true or `Demo:Enabled` is false. The gateway can be offline while the ownership requirement remains in force. The rolling SMS limits apply across instances sharing the database.
