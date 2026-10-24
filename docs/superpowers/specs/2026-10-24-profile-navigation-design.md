# Profile navigation, returning-provider entry and technician wording

The owner explicitly requested dedicated Full Profile and Edit Profile screens, a better profile UX, skipping onboarding for signed-in users, and replacing user-facing mechanic wording with technician. Continue in the current working checkout and preserve previous uncommitted SDK58/private details/date-picker work. Do not reset data, commit, publish or add dependencies.

## Profile flow

Use the existing Expo nested-stack pattern: `/profile` overview, `/profile/details` read-only Full Profile, `/profile/edit` edit form, with a headerless nested layout under the existing fixed root navigation. Preserve `/profile` as all existing sign-in/registration destination links.

Overview keeps the photo/name/badges/area summary, selected service and supplied badge artwork. It has direct View Full Profile and Edit Profile actions, visible verification status/action and account actions (Your badges, guest discovery, sign out). No expanding/collapsing personal-information panel remains. Never show residential addresses/gender/DOB on the compact overview or public customer results.

Full Profile shows labelled account/public information (name, phone, selected service, approximate area, verification status) and all five private details, with localized not-provided values for legacy data. It has clear Edit Profile access. Edit Profile contains the existing name/area/map pin/private details/date-picker form and profile photo update. Preserve existing immediate photo-upload semantics with clear localized copy that a selected photo saves immediately; Cancel discards unsaved text/map edits and does not claim to reverse a saved photo. Save updates the API/context and returns to Full Profile with success feedback; failure retains the form and retry. Use `dismissTo` for save/return where needed to avoid duplicate profile routes. Preserve normal Back and direct-link session gating.

All three screens are authenticated, wait correctly during session restore and clear private content when a session expires/signs out. Keep duplicate-request guards and shared busy ownership across the profile stack so browser Back during a write cannot expose another enabled profile action. The editor's name/area/map/private date contract, optional workshop, and bilingual fonts/styles remain. Service stays read-only; no invented ratings/job counts.

## Returning provider and terminology

For `/work`, `/work/nearby` and `/work/badges`, render a neutral loading state until account restoration resolves. Signed-in users go directly to `/profile`, including deep links; redirect only the focused screen. Account errors offer retry rather than treating an uncertain session as a guest. Known guests keep the existing three-screen introduction and signup destination. Work on `/choose` can link directly to profile for an already restored provider.

Change visible English mechanic/mechanics and Bengali মেকানিক wording to technician/technicians and টেকনিশিয়ান, including category labels and dynamically formatted results/map/badge/profile text. Keep Electrician as the existing category. Preserve canonical `ServiceCategory` values (`Fridge Mechanic`, etc.), API/database values, URL parameter values, route filenames, repository/app scheme and assets. Add explicit English display labels to category metadata and one shared `categoryLabel(service, language)` helper, used wherever a stored service is displayed. Do not migrate records merely to rename UI copy.

## Acceptance

In Bengali/English and narrow/desktop layouts: overview → Full Profile → Edit Profile are separate routes; Back/Cancel/Save behave coherently, edits persist, DOB/photo/location work, busy/error/session states remain usable, private data stays private. Restored providers never see intro images/buttons while loading or signed in; guests still complete onboarding. Visible customer/provider journeys use technician wording while requests retain canonical keys. Web tests and native exports do not prove physical device behavior.
