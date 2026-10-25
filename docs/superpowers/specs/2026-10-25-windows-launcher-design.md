# Windows application launcher

The owner requested an executable that starts the backend and Expo without entering terminal commands. This is a local development launcher for the existing checkout and installed dependencies. Implement the requested launcher directly; language/window layout are routine implementation choices, not new product scope.

Use a small C# Windows Forms executable built with Windows' installed .NET Framework compiler/libraries. This avoids an installer, Electron, additional npm/NuGet dependencies and changes to the mobile application. A console-only launcher was considered but gives poorer status/error presentation; packaging the entire mobile/backend/database stack as an installer exceeds the request.

On opening, locate the project beside the executable, select supported Node (bundled fallback or PATH), detect the active LAN IPv4 address, and validate dependencies. Reuse healthy matching API/Expo instances; reject occupied unrelated ports without stopping them. Start/reuse the existing persistent database through scripts/start-local.ps1, build the current API into an ignored launcher output folder, and start API5080/Expo8081 with the LAN API URL and online Expo Go mode. Clear inherited CI/offline flags for Expo so normal watch mode/account behavior works.

The window shows progress, logs and the Expo Go QR/address. Generate the QR locally through the CLI's existing toqr encoder; no external QR service. Readiness requires API health, matching SDK58/project-root manifest, a successful phone bundle containing the LAN API, and valid QR geometry. Closing/Stop cancels startup and stops only API/Expo/processes started by this launcher; the database and reused servers remain running. Duplicate launcher openings focus the existing window.

Preserve all existing account/progress data, owner edits and current application behavior. No reset, migration change, global package install, firewall change, commit or deployment. The executable belongs beside package.json and still requires this project's installed Node dependencies, .NET10 SDK and local database setup.

Acceptance: double-click starts both services from a stopped state; repeated launch reuses the existing window; warm startup adopts matching services; occupied unrelated ports fail clearly; Stop/close never kill adopted services; the QR contains the detected LAN Expo Go URL; failed startup cleans up owned processes; main data remains unchanged.
