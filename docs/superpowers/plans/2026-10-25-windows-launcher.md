# Windows Launcher Implementation Plan

> Execute inline with one final independent review. User requested the finished executable; proceed without a separate approval round. Preserve the current checkout and owner edits; no commit/push/reset.

**Goal:** Double-click one Windows executable to run the database, backend and Expo Go and display its QR.

**Architecture:** Windows Forms shell over a C# startup/process controller, with a local Node QR helper. Use the installed Framework compiler, current .NET10 backend and existing Node/Expo dependencies. Build output and logs stay ignored.

**Spec:** [Launcher design](../specs/2026-10-25-windows-launcher-design.md).

## Constraints and review focus

- Detect LAN IPv4 and the exact supported Node ranges in package.json; do not hardcode this PC's address in the launcher.
- Validate SDK58 and Expo's project-root identity before adopting an occupied8081; validate Elakar health before adopting5080.
- Start with hidden helper windows; show only the requested launcher UI. Clear CI/offline flags in children. Preserve records and reused processes.
- Paths with spaces, shutdown/startup races, slow/failed commands, port conflicts and mismatched reused Expo API configuration need explicit checks.
- Existing owner changes in src and handoff/PDF work remain untouched. Changes are additive under tools/Launcher plus scoped docs/.gitignore.

## Tasks

1. [x] Write executable contract tests for Node bounds, root validation, health/manifest identity, argument quoting and owned-process cleanup. Observe RED against minimal stubs; implement Core and get GREEN.
2. [x] Add local QR helper, Windows Forms window, single-instance entry point and reproducible build script. Produce Start Elakar Technician.exe in the repository root.
3. [x] Run real warm/cold startup, QR/phone-bundle, duplicate-open and owned shutdown checks. Compare existing database records. Inspect the actual window and review the focused changes independently.
4. [x] Update README/runtime architecture/current plan with usage, prerequisites, closure/reuse behavior and actual results. Leave a usable executable and running launcher for the owner.

Files: tools/Launcher/LauncherCore.cs, LauncherForm.cs, Program.cs, qr.cjs, build.ps1, Launcher.Tests.cs, Launcher.Integration.cs; root executable ignored. No mobile/API behavior changes are planned, so choose launcher/build/integration checks instead of rerunning unrelated mobile suites.

## Completion evidence

46 contracts passed. RED logs establish unsupported-Node, pending-request cancellation, API prefix and SDK58 virtual-env compatibility failures before their implementations. Actual warm adoption, both unrelated occupied-port cases, current-source phone bundling, full cold GUI startup (including persistent database), duplicate executable invocation and GUI close cleanup passed. Database/account/progress preservation was checked without reversing a concurrent user badge-payment transaction. Lint/types and web/Android export pass; live iOS bundle and zero-warning backend build pass.

Ruling: normal-mode Expo initially exceeded180seconds scanning generated runtime/old dependency archives. Extending expo/metro-config with a `.local` exclusion fixes startup while retaining source watching; no source/data folder was deleted. Current GUI became Ready in about22seconds after the backend was already built. The spec is extended by this required bundler configuration.

Final review: one Important finding (API URL prefix/incidental-string acceptance) fixed with RED→GREEN exact compiled-initializer checks, including the installed SDK58 virtual-env module and serialized HMR environment. No Critical/Minor findings; no declined judgments. Fresh real startup validates the actual SDK58 bundle after the fix. Screenshot capture failed in the Windows automation environment, so accessibility/status and functional QR/closure checks establish the tested UI behavior; visual/physical-phone validation is not claimed.
