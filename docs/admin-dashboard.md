# Maintain lessons and quizzes in Course Studio

Course Studio is the separate administrator dashboard at **http://192.168.68.105:8081/admin** on this computer's current network. Use the launcher's current LAN address with `http://` and `/admin`, including on the PC itself. Using the same hostname for the app and API keeps browser sign-in cookies working; a localhost alias may differ from the configured LAN API. If the PC's address changes, use the new launcher address. The learner app still runs in Expo Go; course administration is designed for a web browser.

## First sign-in

The administrator account is independent of provider accounts. Providers cannot access the editor with their phone/password login. There is no public administrator signup.

For a new installation, start the local database, then run from the project folder:

```powershell
npm run admin:create -- admin
```

This creates the database account and writes its generated initial password only to ignored `.local/admin-first-login.txt`. It never prints the password or resets an existing account. To create another administrator, supply another username and a fresh ignored output path:

```powershell
npm run admin:create -- editor --credentials-file .local/editor-first-login.txt
```

Open the credentials file locally, sign in at `/admin`, and change the password when prompted. Content writes are unavailable until that initial password is changed. New passwords must have 10–128 characters. The Security page lets an administrator change their password later; this revokes other admin sessions. Admin sign-out does not sign out a provider in the same browser.

## Edit an existing course

1. Choose **Edit course** in the course list. The current five courses have been imported with their IDs, bilingual text, diagrams and combined groups preserved.
2. In **Lesson content**, choose a lesson. Edit its English and Bengali titles and blocks. Add/move/delete lessons or content blocks using the controls. Text, headings, lists and table cells have fields for both languages.
3. For an image, choose **Upload PNG or JPEG**, then enter a meaningful image description in both languages. JPEGs are converted to PNG in the browser. Uploads are limited to 3 MiB; the browser also limits images to 4096 pixels per side. Uploading creates a new file and never overwrites an existing published diagram.
4. In **Quiz groups**, choose the first and last consecutive lesson covered by each quiz. For example, choosing lessons 2–3 keeps their one combined quiz. Complete every question and all four choices in both languages, then explicitly select the correct answer. Groups use 5 or 10 questions and retain the 80% learner pass threshold.
5. Use **Preview** and the language toggle to check the same rich content renderer used by learners.
6. Choose **Save draft**. The draft is stored in PostgreSQL; learners continue to see the published version.
7. Choose **Publish course** after saving. Publication validates bilingual completeness, answer choices and complete consecutive lesson coverage. Resolve the listed lesson/block/question issues and save again if needed. Successful publication reaches learners immediately without restarting the backend or Expo.

Drafts may be incomplete. Unsaved edits have a leave confirmation. Failed requests retain editable content. If another administrator saved a newer version, the editor blocks overwriting it and offers an explicit reload/discard action; copy any edits you want to keep before discarding.

## Add a course

Choose **Create course**, select a badge and service, and enter both course titles. Each badge/service pair has one course; edit an existing course if that pair already exists. `All services` supplies a fallback where no service-specific published course exists. A new draft is private until it is complete and published.

Course and lesson/quiz identities remain stable during editing. The editor generates identifiers; ordinary maintenance requires no JSON or SQL editing. Deleting a lesson from a draft keeps quiz questions but requires reviewing their lesson ranges before publication. Reducing a quiz from ten to five questions asks for confirmation before dropping the last five.

## Versions and existing learner data

Importing the original catalog preserves its exact published revision hashes, so it does not restart existing progress. Saving a draft has no learner effect. Publishing identical content preserves the same revision. Publishing changed content uses the existing separate progress for that revision; prior attempts and earned badges remain stored, and eligible pending badge payments remain available.

The live catalog is in PostgreSQL: `courses`, `course_lessons`, `course_quiz_groups`, `course_quiz_questions`, and immutable `course_publications`. Correct answers are available only to authenticated administrators and backend scoring. Provider-facing course responses continue to exclude them.

`Content/courses.json` remains the initial import/archive and developer fixture format. A durable import marker, including an empty-catalog marker, prevents later restarts from overwriting database edits. Editing that file after the initial import does not change live courses.

Back up the PostgreSQL database and `backend/ElakarTechnician.Api/wwwroot/course-assets/`, including ignored `admin-*.png` uploads. Keep old images because earlier publication snapshots can reference them. The source audits/manifests describe the original reviewed release; review the accuracy, translation and safety of later edits before publishing.

## Developer verification

```powershell
npm run backend:build
npm run test:admin
```

The admin test uses disposable databases/APIs and removes only its fixtures. It checks revision hashes, separate authentication, publication/conflicts, uploaded files, failed/empty imports and restart behavior. `ELAKAR_TEST_API_DLL` selects an isolated backend build; `ELAKAR_OLD_API_DLL` selects an actual pre-migration baseline for the upgrade test. This workspace retains that baseline under ignored `.local/course-admin/pre-migration-api`; a fresh checkout without it uses a fresh-install/restart baseline unless the old build is supplied.

For `npm run test:admin:web`, first serve a current web export on `http://localhost:8082` built with `EXPO_PUBLIC_API_URL=http://localhost:5102`. The test starts its disposable API on 5102 and exercises the bilingual dashboard. Browser/export checks do not replace actual device checks for the learner application.
