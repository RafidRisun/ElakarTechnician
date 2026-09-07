# Elakar Mechanic

A minimal Expo 57 prototype for finding nearby mechanics and onboarding local service providers.

## Included flows

- Guest hiring for electricians, fridge mechanics, TV mechanics, and AC mechanics
- Bengali-first interface with an English/Bengali language switch
- Mechanic cards with local photos, ratings, trust badges, phone numbers, and device call links
- Service-provider onboarding, sign-up, sign-in, and profile
- Fundamental and safety badge learning paths
- Five dummy lessons, a 10-question quiz, and a demo BDT 200 bKash unlock

Authentication, provider data, payment, and badge state are intentionally in-memory for this prototype.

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
"# ElakarMechanic" 
