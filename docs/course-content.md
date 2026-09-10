# Add your course material

The published catalog is intentionally empty: [courses.json](../backend/ElakarTechnician.Api/Content/courses.json) contains an empty JSON array. The app shows a coming-soon message. No sample lesson, question, answer, or badge award is shipped.

## 1. Create a blank draft

From the project directory:

    npm run course:draft -- fundamental "Electrician"

For a safety course shared across all services:

    npm run course:draft -- safety "all"

The command creates a blank draft under .local and refuses to overwrite an existing draft. It does not change the published catalog.

Available badge keys are fundamental and safety. Service values must be exactly Electrician, Fridge Mechanic, AC Mechanic, TV Mechanic, or all. A service-specific course takes precedence over an all-services course for the same badge.

## 2. Fill in your material

Edit the generated JSON in your editor:

| Field | What to enter |
| --- | --- |
| title / titleBn | Course title in English / Bengali |
| lessons | Between 1 and 50 lesson objects, in reading order |
| Lesson title / titleBn | Lesson heading in each language |
| Lesson body / bodyBn | Complete lesson text; use \n for paragraph breaks |
| questions | Exactly 10 quiz questions |
| questionText / questionBn | Question in each language |
| options / optionsBn | Exactly four nonempty choices in matching order |
| answer | Correct choice index: 0 for the first, 1 for the second, 2 for the third, 3 for the fourth |

The draft uses blank strings and answer -1 deliberately, so it cannot accidentally pass validation. Remove or add lesson objects to match your material. Keep the same meaning and answer order in both languages. These are plain text fields; HTML and Markdown are not rendered.

## 3. Publish locally

Open [courses.json](../backend/ElakarTechnician.Api/Content/courses.json). Put the completed draft object inside its array. To add another course, separate the objects with a comma. Keep one course per badge/service combination.

Validate before restarting the API:

    npm run content:validate

Successful output reports the number of valid courses. Fix any validation error before continuing. Restart the API after changes; it loads and validates the catalog at startup. In the app, open the badge again or reload the screen.

Course definitions and correct answers live on the backend. Do not copy them into frontend assets or the API's wwwroot directory. The API sends questions without the answer key and calculates scores itself.

## 4. Check the flow

Sign in as a provider with the matching service. Review each lesson in order, answer the ten questions, and submit. A score of at least 8/10 permits the explicitly simulated BDT 200 bKash step. The badge is awarded after that step. A retry requires another lesson review.

A provider can leave a passing result and return to Your badges to finish its pending simulation. Repeating the payment step cannot award the same badge twice.

Changing published course content creates a new content revision, so previous lesson progress does not silently count for the changed course. Existing earned badges and completed attempts remain saved. Review course changes before publication.

The integration tests generate their own isolated fixtures and delete their test database afterward. They never populate the published catalog.
