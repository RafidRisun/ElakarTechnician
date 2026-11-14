Continue Elakar Technician’s SMS integration using sms.bd. This is a handoff from our planning and guided VPS setup chat.

## Backend sender checkpoint — November 7, 2026

- The owner identifies the receiving network as Circle (Airtel) and asks to integrate sms.bd with the backend.
- Implemented the internal, default-off sender in `backend/ElakarTechnician.Api/Features/Auth/Sms`, wired into `ApiServices`, with private `Sms:Enabled`/`Sms:ApiKey` options. See the [design](../docs/superpowers/specs/2026-11-07-smsbd-backend-design.md) and [plan](../docs/superpowers/plans/2026-11-07-smsbd-backend.md).
- No real key was collected or committed; no development SMS was sent and nothing deployed. Public arbitrary SMS sends are not exposed. Real verification/recovery endpoints and discovery changes are still unimplemented; do not describe the full OTP feature as complete.
- 73 offline sender checks and 123 API integration checks pass; the backend build has zero warnings/errors. A separate PostgreSQL/PostGIS test cluster on port 55439 was used outside the sandbox and stopped after the suite because the ordinary sandboxed database was unavailable. Online NuGet vulnerability lookup was unavailable; tests/build used cached dependencies. No browser/native checks were run for this backend-only increment. Existing uncommitted docs/deletions were preserved; no commits were created.
- Review found redirect-body classification and charset-decoding issues; both have regression coverage and are fixed. Valid UTF-8 JSON is parsed independently of untrusted charset headers. The sender distinguishes provider submission from handset delivery, does not log upstream bodies/text and does not add an automatic resend policy.
- The owner subsequently accepts 6-digit codes, 5-minute expiry, 5 wrong attempts and a 60-second resend cooldown as initial settings for real phone verification. These settings are not implemented yet; do not ask for the same decision again.
- **Next:** agree numerical test/send/spend caps and remaining recovery policies one question at a time, then implement the real verification/recovery backend. Current Elakar HTTPS certificate/first unattended renewal still need checking before deployment. Do not ask again about account creation, endpoint, free balance, receiving operator or accepted OTP settings.

## Earlier continuation checkpoint — November 7, 2026

- The owner has now created an sms.bd account, has a private API key and confirms the sending endpoint is `https://api.sms.net.bd/sendsms`.
- The owner authorized testing with available free balance and ran one guided POST request from the VPS in PuTTY. The owner reports receiving the test SMS on their own handset. This was a connectivity/delivery test, not an implemented OTP flow.
- The key was entered with hidden input and passed to curl through stdin. The owner subsequently confirms clearing the temporary key/recipient shell variables. No key, recipient or message body is recorded here.
- API response/request ID, receiving operator, delivery receipt, measured latency and balance deduction were not supplied. Account-specific OTP/template/billing terms, broader operator coverage and numerical trial/daily/monthly caps remain unresolved. No paid recharge has been selected.
- Reinspected registration/login/session, signup/photo retry and discovery code: real verification/recovery are still absent, and discovery still uses `demo_verified`. No application code changed or app tests ran during this continuation.
- Current Elakar certificate validity and the first unattended renewal still need checking before relying on that HTTPS endpoint. The earlier issuance/dry-run success is historical evidence.
- **Next question:** which mobile operator received the test SMS? Then continue the remaining provider/OTP/recovery/spending decisions one at a time and prepare the focused design/plan. Do not repeat the account-creation or initial sending-endpoint questions.

The older account-not-created, trial-not-run and start-question notes below are historical and superseded by this checkpoint.

## Goal and confirmed decisions

- Implement real SMS phone verification first, retaining phone/password sign-in and adding SMS password recovery. Do not add email.
- Selected provider: sms.bd Basic, non-masking OTP.
- Launch Android and iOS apps on Google Play and the Apple App Store. No public Expo web-app deployment.
- Mobile apps will use the VPS-hosted HTTPS .NET API, media and native map assets. Supporting privacy/support/deletion URLs are still needed.
- Badges should show bilingual “Coming soon.” Functional badges, learning/unlock/payment availability and bKash integration are deferred to the final post-launch workstream. Preserve existing course content and source.
- The earlier decision to wait for real payments before invitations is superseded.
- Approximately 500 technician registrations in the first month is a planning estimate, not simultaneous users. Concurrency is unknown. I accept occasional traffic-related lag/failure and want to defer scaling.
- I am the sole operator and responsible for maintenance, backups, incidents and customer support.

## How to work with me

I am learning server administration. For VPS work:
- Explain what each command does before I run it.
- Give one command or question at a time and wait for my result.
- I execute commands in PuTTY; the assistant has no remote shell access.
- For Nano edits, explain the content and simply tell me to “save and quit” after pasting. Separate save/exit confirmation turns are unnecessary.
- Do not repeat completed inventory or reinstall working components.
- Keep credentials, OTPs and private-key contents out of chat, logs and source control.

## Repository and source of truth

Workspace:
X:\Elakar Mechanic\ElakarTechnician

Existing stack: Expo SDK 58, React Native, TypeScript, .NET 10 API, PostgreSQL/PostGIS. Preserve Bengali-first UI and English support.

Read the repository AGENTS.md and:
- X:\Elakar Mechanic\ElakarTechnician\docs\product.md
- X:\Elakar Mechanic\ElakarTechnician\docs\architecture.md
- X:\Elakar Mechanic\ElakarTechnician\docs\current-plan.md
- X:\Elakar Mechanic\ElakarTechnician\docs\pilot-roadmap.md
- X:\Elakar Mechanic\ElakarTechnician\docs\pilot-brief.md
- X:\Elakar Mechanic\ElakarTechnician\docs\pilot-prerequisites.md

Read https://docs.expo.dev/versions/v58.0.0/ before writing application code. Inspect the actual implementation before designing changes. Use the elakar-plan skill when appropriate.

Some documents contain chronological checkpoints that still say TLS is pending, the API address is undecided, or web/payments are launch requirements. The latest HTTPS checkpoint and explicit decisions in this handoff supersede those historical notes. Treat unaccepted roadmap proposals as proposals.

## Current application behavior

- Accounts, listings, sessions, courses and awards already use the API.
- Phone verification and payments are simulated.
- The existing `/me/verify-demo` operation sets `demo_verified`; discovery currently depends on that flag. It is not real phone verification.
- Password recovery is not implemented.
- Existing sessions use hashed opaque tokens in PostgreSQL; native storage uses SecureStore.
- Signup has multiple screens, with account creation at the final photo step. A lost registration response can currently leave an account created without the client knowing.
- Preserve existing registration/photo retry behavior and private/public field boundaries.

Useful implementation entry points include AuthWorkflows.cs, AuthEndpoints.cs, SessionService.cs, ProviderWorkflows.cs, ProviderQueries.cs, SQL migrations, auth-api.ts, provider-session.tsx and SignupProvider. Reinspect them rather than relying solely on this summary.

## VPS inventory

Owner-reported/pasted evidence:
- Ubuntu 24.04.5 LTS, x86_64/amd64.
- 2 virtual AMD EPYC CPUs.
- RAM: 3.8 GiB total; about 3.4 GiB available during the inventory.
- No swap.
- Root ext4 filesystem: 290 GB, about 286 GB available during inventory.
- Public IPv4: 167.86.110.66.
- Root/password SSH through PuTTY.
- Provider website has no console according to me; provider-assisted recovery remains unresolved. Preserve working SSH access.
- Existing Nginx site: rizvihassan.com / www.rizvihassan.com. This belongs to my brother/client. Do not reuse its domain for Elakar.
- Existing client-site root: /var/www/rizvi-hassan/public.
- An off-host client-site backup exists, but restoration is untested. I explicitly deferred further investigation of that website’s restore test.
- Elakar API/database deployment and general server hardening are not complete.

## HTTPS work already completed

I declined buying another domain and explicitly authorized IP-based HTTPS setup.

Completed through my PuTTY session:
1. Created a root-protected local rollback archive:
   /root/elakar-tls-backup/nginx-letsencrypt-before-ip-https.tar.gz
   This contains Nginx/Let’s Encrypt configuration and private keys. Do not request its contents. Readability was checked; restoration was not tested.
2. Removed Ubuntu Certbot 2.9.0 and its Nginx plugin, then installed official Snap Certbot 5.9.0.
3. Created /usr/local/bin/certbot pointing to /snap/bin/certbot.
4. Added an HTTP challenge location to the existing IP HTTP server block:
   /.well-known/acme-challenge/
   rooted at /var/www/elakar-acme.
5. Verified the challenge test file from both the VPS and an external browser.
6. Passed an issuance dry run, then obtained a trusted short-lived IP certificate:
   Certificate: /etc/letsencrypt/live/167.86.110.66/fullchain.pem
   Key: /etc/letsencrypt/live/167.86.110.66/privkey.pem
7. Created and enabled:
   /etc/nginx/sites-available/elakar-api
   linked under /etc/nginx/sites-enabled/.
   It listens on IPv4 port 443 with `ssl default_server`, uses the IP certificate and returns:
   “Elakar HTTPS is working.”
   It does not yet proxy to .NET.
8. Passed Nginx configuration checks and reloads.
9. Browser HTTPS worked without certificate warnings.
10. Snap’s renewal timer had a next run scheduled. The old package timer had no next run.
11. Created an executable deploy hook:
    /etc/letsencrypt/renewal-hooks/deploy/reload-nginx

    Contents:
    #!/bin/sh
    /usr/sbin/nginx -t && /usr/bin/systemctl reload nginx

12. Passed:
    certbot renew --cert-name 167.86.110.66 --dry-run --run-deploy-hooks
    The hook printed successful Nginx checks. Certbot called this “error output” because Nginx writes those messages to stderr; no hook failure was reported.
13. Subsequently passed HTTPS curl without bypassing certificate verification.
14. Removed the temporary challenge test file. Keep the challenge folder and route for renewals.

Important: the successful tests were recorded around October 31–November 1, 2026. The handoff date is November 7. These IP certificates last about 160 hours, so current certificate validity and the first unattended renewal must be checked before relying on the endpoint. Do not assume the old success proves current renewal health.

## sms.bd readiness and open decisions

At the last explicit answer, I had not created an sms.bd account. The previous assistant’s pending question was:
“Have you created your sms.bd account yet?”

No live SMS, provider API integration or delivery trial has been completed in this work.

Historical pricing checked October 31:
- Basic minimum prepaid recharge: BDT 1,500.
- Listed non-masking rate: BDT 0.40 per SMS unit.
- Credit validity: six months.
Recheck current terms. These figures are not an approved monthly budget or permission to recharge/send messages.

Still establish account/API access, approved OTP use, billing/segment rules, trial readiness, daily/monthly spending limits and operator delivery evidence. Keep API credentials server-side.

## SMS implementation requirements to work through

- Validate current official sms.bd API documentation and selected account capabilities before coding.
- Keep the existing authentication architecture; do not introduce Firebase authentication merely to send SMS.
- Use purpose-bound challenges, expiry, bounded attempts, resend cooldowns and atomic single use.
- Store an appropriate keyed digest if managing short codes locally; never expose OTPs in production API responses or logs.
- Enforce per-phone/IP/global send and spending controls, including retries and uncertain provider responses.
- Record real phone verification separately from demo verification. Require demo providers to verify for real; unverified accounts must not become searchable.
- Handle incomplete signup, lost responses, resend races and SMS outages.
- Implement recovery with suitable session revocation; agree phone-change/lost-SIM/recycled-number policy rather than inventing it.
- Roadmap examples—6-digit code, five-minute expiry, five wrong attempts and 60-second resend cooldown—are proposed defaults, not confirmed owner decisions.
- Preserve bilingual UX and verify actual Android/iOS behavior.

## Verification and workspace state

Read current git status before editing. At handoff, these tracked documents were modified:
docs/architecture.md, docs/current-plan.md, docs/pilot-roadmap.md, docs/product.md.
docs/pilot-brief.md and docs/pilot-prerequisites.md were untracked. Preserve this work; no commits were created in this chat.

The documentation diff check passed. No SMS application code or app tests were run as part of the TLS work.

For implementation, select checks appropriate to the changes using AGENTS.md/README: lint, TypeScript, backend build/API tests, relevant frontend tests and real-device checks. Browser/export checks remain useful development checks even though public web deployment is excluded.

Continue from the latest checkpoint above. Ask one question at a time and prepare the focused SMS verification/recovery work after resolving the remaining decisions.
