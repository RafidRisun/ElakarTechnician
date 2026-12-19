# Maintain lessons and quizzes in Course Studio

Open [Course Studio](http://localhost:8082/admin) after starting the [Docker Compose project](docker-desktop.md). Use the same hostname for the whole session. If you changed `ELAKAR_WEB_PORT`, use that port in the address.

## Review a provider's invoice and badge

1. After signing in and changing the initial password, choose **Providers and badges**. Each row shows the provider's name, phone and latest invoice, including its badge and issue time. Accounts without invoices also appear. Search using the full provider phone number or either badge's exact invoice reference. An older invoice brings up its owner and the row still shows their latest invoice. Use **Show all** to clear a search or **Refresh** to check for new invoices.
2. Choose **Review badges**. Fundamental and Safety each show the published badge curriculum for the provider's service, its revision, saved progress and completion. An earlier qualifying pass is listed separately and remains eligible after publication changes. Each badge has its own invoice, so opening the provider by phone also lets you review their other badge.
3. In manual payment mode, match the transfer in the recipient's bKash records against the provider's invoice reference, amount and recipient. Once you confirm the transfer, choose **Enable badge** on that badge. **Disable badge** removes it from the live provider profile and discovery results while preserving the invoice, lesson and quiz progress and action history. Refreshed results use the updated badge count for ranking.
4. If another administrator changes the badge first, refresh and review the latest state before submitting another change. Repeated requests for the current state leave the history intact. Each transition records its invoice, administrator, time, version and previous and resulting states. Demo awards are stored independently.

The payment instructions and support number are in the [manual bKash requirements](manual-bkash-requirements.md).

## First sign-in

The administrator account is independent of provider accounts. Providers cannot access the editor with their phone/password login. There is no public administrator signup.

For a new Docker database, follow [First admin](docker-desktop.md#first-admin). To create another administrator, choose a different username and fresh credentials paths.

Open the credentials file locally, sign in at `/admin`, and change the password when prompted. Content writes are unavailable until that initial password is changed. New passwords must have 10–128 characters. The Security page lets an administrator change their password later; this revokes other admin sessions. Admin sign-out does not sign out a provider in the same browser.

## Create or replace badge lessons

**Current build and upcoming change.** The steps below describe the current uploader. The [approved large-book workflow](ai-learning-plan.md#large-scanned-books) will remove the file selection and size caps. Admins will upload complete books over 50 MB without splitting them manually. The worker will process parts sequentially, use Gemini Vision when local OCR needs help, and save progress while waiting for quota. Review flagged pages against the original source before applying the five lessons.

**Editorial rule from 13 December 2026.** Keep lessons and quizzes conceptual. Check Bengali and English text, tables, figures and captions for formulas, worked examples, calculations and conversions. Omit mathematical material and keep useful conceptual explanations.

1. In the catalog, open the badge's existing entry or choose **Create course**. Common Safety is shared by all four trades. A fundamentals badge belongs to one trade. Set the Bengali and English titles.
2. In **PDF sources**, add complete PDFs for the badge, including scanned books over 50 MB. Preview each file and fill in its edition and permission record. Use only supplied files cleared for external AI processing, adaptation, translation and publication. If interrupted, reselect the same files and enter the same metadata to resume from the verified offset.
3. Choose **Generate five lessons**. The dashboard shows the saved job after reload. Inspect upload and page progress, paginated excerpts, OCR and Gemini Vision warnings, and excluded pages. Quota waits resume automatically. For overlapping material, check the source pages for any conflicts.
4. Confirm source review and choose **Apply all five lessons** or **Replace selected lesson**. Applying uses the draft version from import. Generate against the latest version if another editor has saved in the meantime.
5. Edit lesson titles and content in both languages. Each block needs a source document ID and PDF page. Upload a permitted figure as PNG or JPEG, enter its descriptions and cite its source. Figures remain private until their citation-bearing lesson is published. Use qualitative values and headings in tables. Keep both languages free of formulas, equations and numerical exercises. Confirm the formula and calculation review for each uploaded figure.
6. Preview the five lessons in both languages, check accuracy and reading time, then save and publish. The assessment tab shows the fixed mapping of one generated quiz per lesson.

Unsaved edits have a leave confirmation. Draft saves leave the published revision available. Changed content gets a new revision with independent learning progress. Earlier qualifications remain eligible, and stored invoices and enabled badges remain available.

The previous catalog is archived in `Content/courses.json` and historical publication records. API starts leave the replacement catalog in its saved database state. Back up PostgreSQL and uploaded course figures under `backend/ElakarTechnician.Api/wwwroot/course-assets/` before upgrading.

## Verify locally

Follow the [PDF learning setup](../README.md#run-pdf-learning-locally) and run `npm run test:ai-learning:web` against the Expo web export. The fixture uses a disposable database, synthetic PDFs and fake model responses. Release approval still requires owner-cleared sources, reviewer calibration and signed-device checks.
