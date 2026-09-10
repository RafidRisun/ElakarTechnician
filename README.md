# Elakar Technician

A minimal Expo 57 prototype for finding nearby mechanics and onboarding local service providers.

## Included flows

- Guest hiring for electricians, fridge mechanics, TV mechanics, and AC mechanics
- Bengali-first interface with an English/Bengali language switch
- Mechanic cards with local photos, ratings, trust badges, phone numbers, and device call links
- Service-provider onboarding, sign-up, sign-in, and profile
- Fundamental and safety badge learning paths
- Five dummy lessons, a 10-question quiz, and a demo BDT 200 bKash unlock

Authentication, provider data, payment, and badge state are intentionally in-memory for this prototype.

## Project guide

- [Product brief](docs/product.md): confirmed direction, prototype flows, and open questions.
- [Architecture](docs/architecture.md): current implementation and target PostGIS search.
- [Current plan](docs/current-plan.md): active work, progress, and completion checks.
- [Codex instructions](AGENTS.md): recurring project conventions.
- [Planning skill](.agents/skills/elakar-plan/SKILL.md): a reusable process for substantial feature planning.

The next milestone is a polished portfolio/demo: customers find nearby providers in the four current categories and call them. PostGIS search using provider locations saved during registration is planned; providers will not need to stay online. This backend behavior is not implemented yet.

The documents distinguish observed behavior, confirmed choices, proposals, and open questions. The selected backend is .NET 10 Web API. Android, iOS, and web are targets; maps use OpenStreetMap/Nominatim. Search stays within 500 m, supports manual map fallback, and ranks by earned badge count, then nearest distance. Customers browse as guests; providers use phone/password accounts with clearly simulated phone verification. Badge award requires an 8/10 pass and a simulated BDT 200 bKash payment. The owner will provide course material; password recovery is outside this milestone. Hosting and remaining demo details are still being decided.

To plan a feature, ask Codex: "Use the elakar-plan skill to plan [feature]." To change direction, state your decision and ask Codex to update the relevant document.

## Run locally

Use Node.js 22.13 or newer, then:

```bash
npm install
npm start
```

Press `a` for Android, `i` for iOS, or `w` for web.

## Checks

```bash
npm run lint
npx tsc --noEmit
npx expo export --platform web
```
