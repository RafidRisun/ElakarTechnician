# sms.bd Backend Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add a safe, testable sms.bd sender to the existing backend.

**Architecture:** Feature-owned sender and named factory HTTP client; protected options, no public send route. Preserve existing authentication and UI.

**Tech Stack:** .NET 10, existing ASP.NET Core runtime, no new NuGet/npm packages.

**Spec:** [Backend sender design](../specs/2026-11-07-smsbd-backend-design.md).

## Global Constraints

- Fixed HTTPS provider URL, form POST, one normalized Bangladesh recipient.
- SMS disabled by default; credentials stay backend-only.
- No raw provider/credential/message logging, redirects or application retries.
- Accepted is submission only; uncertain outcomes must remain Unknown.
- Preserve existing work on branch `smsbd`; no commit, push, deployment or live SMS send in this increment.

## Review Focus

- HTTP success with malformed/missing IDs must not claim acceptance.
- Non-2xx, timeout and in-flight cancellation must not cause resend.
- Unicode, form metacharacters and multiple-recipient input must be handled safely.
- Disabled or invalid configuration must never invoke the external provider.
- Provider text, keys and body content must not escape through results or logging.

### Task 1: sender, registration and offline tests

**Files:** create `backend/ElakarTechnician.Api/Features/Auth/Sms/{SmsContracts,SmsBdSender,SmsServices}.cs`, `backend/ElakarTechnician.SmsTests/{ElakarTechnician.SmsTests.csproj,Program.cs}`; update `Infrastructure/ApiServices.cs`, `appsettings.json`, `appsettings.Example.json`, `package.json`.

**Interfaces:** `ISmsSender.SendAsync(string phone, string message, CancellationToken cancellationToken = default) -> Task<SmsSendResult>`; `SmsSendResult(SmsSendStatus Status, string? RequestId = null, int? ProviderErrorCode = null)`; `IServiceCollection.AddSms(IConfiguration)`.

- [x] Add a dependency-free console test runner using a controlled HTTP handler. Assert disabled/default and missing-key behavior, exact form/Unicode preservation, normalized phone, known rejections, ambiguous/malformed/oversized/error replies, timeout/cancellation, invalid input and no retries.
- [x] Run it before implementation; confirm the missing sender contract prevents the tests from passing.
- [x] Implement the sender and named HTTP client/options registration; enable no existing route or automatic sending.
- [x] Add `npm run test:sms`; run the sender suite and backend build. Expected: all tests pass, zero build warnings/errors.

### Task 2: verification and documentation

**Files:** update `README.md`, `docs/{architecture,current-plan,product,pilot-prerequisites,pilot-brief}.md` and `handoff/sms-handoff.md` with the transport boundary, actual checks and Airtel evidence.

- [x] Run `npm run test:api` against disposable PostgreSQL/PostGIS storage; investigate prerequisite failures without changing saved user data.
- [x] Review the implementation with a fresh reviewer, address material findings with regression coverage, and run the final appropriate checks including `git diff --check`.
- [x] Report sender integration separately from unimplemented OTP endpoints, VPS deployment and native checks. Leave credentials out of the repo/chat and do not request a live key.
