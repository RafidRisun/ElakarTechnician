# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

## Project context

Elakar Technician (repository: ElakarMechanic) is an existing Expo 58 / React Native / TypeScript application with a .NET 10 API under backend. Preserve the Bengali-first interface and English support unless the user requests a change.

- Read docs/product.md for product scope, observed behavior, and open decisions.
- Read docs/architecture.md when a task affects data, navigation, integrations, or application structure.
- Read/update docs/current-plan.md for substantial active work; preserve unrelated plans.
- Treat proposals and unanswered questions as undecided. Explicit user answers take precedence over earlier recommendations and document examples.

## Implementation conventions

- Reuse routes in src/app, shared UI in src/components, and existing twrnc styling patterns.
- Reuse the language context and translation/data patterns for user-facing text.
- Inspect existing code before planning changes. Listings, accounts and awards use the API. Only phone verification/payment are intentionally simulated. Five bilingual courses are published from the owner's supplied materials; see docs/course-sources.md and the architecture note.
- Keep feature changes focused. Explain any new dependency or service through the requirement it solves.
- Use the elakar-plan skill when useful for substantial planning. Small edits do not require a new plan.

## Verification and documentation

For application changes, select checks appropriate to the changed behavior:

    npm run lint
    npx tsc --noEmit
    npx expo export --platform web

Use npm run backend:build and npm run test:api for backend behavior. npm run test:web exercises the local browser journey. See README.md for prerequisites. The checks above do not replace real Android/iOS device checks.

Check affected screens in both languages and on the target device when applicable. For documentation-only changes, check links, accuracy, and the diff; an app build is unnecessary.

Update the relevant document when behavior or an accepted decision changes. Report checks actually run and material unverified behavior.
