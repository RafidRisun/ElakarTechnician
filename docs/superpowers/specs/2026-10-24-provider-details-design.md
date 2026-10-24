# Private provider details

The owner requests Present Address, Permanent Address, Workshop Address (if applicable), Gender and DOB, plus deletion of previous local users. The owner selected a new signup step plus private profile editing. The implementation default is that present/permanent address, gender and DOB are required; workshop is optional. The optional question about requiredness remains open to steering.

Use five signup screens: credentials → personal details → service → map/approximate area → optional photo. Preserve draft/back behavior, provider-level final submission ownership and retry/Skip behavior. New details remain memory-only until final registration and do not enter URLs or browser storage. Sign-in remains phone/password.

All new fields are private account information. Show/edit them inside expanded View Full Profile. Public listings retain their current field allowlist; do not expose a residential/workshop address, gender or DOB. The approximate public area and saved service pin remain separate from full addresses; no new geocoding behavior is needed.

Shared contract: `presentAddress`, `permanentAddress`, `workshopAddress`, `gender`, `dateOfBirth`. Required addresses trim to 2–500 characters. Optional workshop trims to null when empty, otherwise 2–500 characters. Gender is `male`, `female` or `other`, reusing existing translations. UI DOB entry uses `DD/MM/YYYY`, accepts Bengali digits, validates an actual calendar date and converts to ISO `YYYY-MM-DD` for API/storage. API rejects missing, invalid and future dates; compare date-only values consistently against UTC today. Do not add an age policy. No new dependency is needed.

Add an append-only SQL migration, preserving any existing data outside the explicitly reset local demo. New columns may be nullable for legacy rows; new registration and profile writes enforce the required fields. Authenticated profile JSON returns the fields (null for unfilled legacy rows); public JSON does not. Preserve profile ownership, session behavior, discovery ordering and fixed 500 m radius.

Alternatives: adding five fields to existing screens would make already long forms harder to use; profile-only entry would not collect them at registration. The owner selected a separate signup step plus editing. Use existing Field/Button/Screen/twrnc/language patterns rather than a new form or date-picker service.

The authorized local reset was performed against database `elakar`, role `elakar`, port 55432 after checking its identity. It removed 3 providers, their related records and 2 associated uploaded photos. All five provider-data tables were verified empty. The schema, PostGIS, migrations and course catalog were retained. No reset belongs in startup or a migration; tests must use disposable databases or clean up only their own fixtures.

Acceptance: bilingual five-step registration, validation, optional workshop, back/Forward/refresh behavior, safe registration/photo retries, private profile read/edit/persistence, strict server validation, public-field exclusions, unchanged discovery, and an Expo Go server using the current LAN API. Run frontend checks and exports, backend build/API integration tests and relevant browser journeys. Physical device behavior remains unverified unless tested.
