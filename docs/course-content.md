# Maintain bilingual course content

The [catalog archive](../backend/ElakarTechnician.Api/Content/courses.json) contains five bilingual courses covering shared Common Safety and Electrician, Refrigerator, AC and TV fundamentals. The 22 lessons include 21 original trade diagrams. The 17 quiz groups contain 140 original questions and 140 bilingual variants. Common Safety teaches hazard awareness. Electrical or refrigerant work requires the appropriate professional qualifications. See [source coverage and corrections](course-sources.md) and the [trade editorial audit](course-trade-audit.md).

The runtime now reads published courses from PostgreSQL through `ICourseCatalog`. Use the separate [Course Studio admin dashboard](admin-dashboard.md) at `/admin` to add/edit lessons, rich blocks, images and quizzes, save drafts, preview both languages and publish. The existing catalog is imported once with identical revision keys and retained as an archive/bootstrap input; ordinary maintenance requires no JSON editing.

The sections below document the archival/bootstrap format and developer fixture validators. Editing the archive after its first import does not overwrite live database content.

## Create a draft outside the published catalog

From the repository root:

```sh
npm run course:draft -- fundamental "Electrician"
npm run course:draft -- safety "all"
```

Each command writes a new `.local/course-<badge>-<service>.json`, refuses to overwrite an existing draft, and leaves the published catalog untouched. Blank strings and `answer: -1` deliberately make the draft invalid. Replace the draft course ID with a stable meaningful ID before publication. Keep course, lesson and quiz IDs stable across corrections; use new IDs for different material.

Badge keys: `fundamental`, `safety`. Service keys: `Electrician`, `Fridge Mechanic`, `AC Mechanic`, `TV Mechanic`, `all`. Use one course per badge/service pair and a unique course ID. A service-specific course takes precedence over an `all` course for the same badge.

## Schema2 contract

The published file is an array of course objects. A draft command writes one object for editing.

| Object | Required fields |
| --- | --- |
| Course | `schemaVersion: 2`, `id`, `badge`, `service`, `title`, `titleBn`, `lessons`, `quizzes` |
| Lesson | `id`, `title`, `titleBn`, `blocks` |
| Quiz | `id`, `title`, `titleBn`, `lessonIds`, `questions`. Add `attemptSize` for a randomized question bank. |
| Question | `questionText`, `questionBn`, `options`, `optionsBn`, `answer` |

IDs use lowercase letters/numbers separated by single hyphens. Each course contains 1–50 ordered lessons. All user-visible fields must have complete English and Bengali text. Each question has exactly four nonempty, distinct choices in matching translation order and one integer `answer` from 0 to 3. Answer 0 means the first choice. Do not put answer keys in frontend files, image assets or `wwwroot`.

For a randomized quiz, `questions` holds the entire bilingual bank. Set `attemptSize` to any integer from 1 through `questions.length`. The server draws that many distinct positions for each attempt and saves their order against the immutable publication. A legacy fixed group omits `attemptSize` and contains five or ten questions. The ordered `lessonIds` in each group cover consecutive lessons. Concatenating the groups' `lessonIds` must exactly reproduce the lesson order. A combined group gets one quiz after its last lesson.

```json
{
  "id": "combined-wiring-check",
  "title": "Wiring check",
  "titleBn": "তার সংযোগ যাচাই",
  "lessonIds": ["switch-socket", "switch-board"],
  "attemptSize": 5,
  "questions": []
}
```

For a five-question draw from a bank of 30, fill the example's `questions` array with 30 bilingual questions and keep `attemptSize` at 5. Source annotations such as `sourceNodes` may accompany content.

## Rich lesson blocks

| `type` | Fields |
| --- | --- |
| `heading` | `text`, `textBn`; optional `level` of 2 or 3 |
| `paragraph` | `text`, `textBn` |
| `list` | Matching nonempty `items` and `itemsBn` arrays |
| `table` | Matching `headers`/`headersBn`, `rows`/`rowsBn`; every row has the header column count |
| `image` | `src`, `alt`, `altBn`, positive numeric `width`, `height` |

Text is rendered as text, not HTML/Markdown. Use blocks for structure. Translate every table cell, list item and image description. Images must use `/course-assets/<filename>.png`, with a letter/number first and then letters, numbers, hyphens or underscores. Put the actual nonempty PNG in `backend/ElakarTechnician.Api/wwwroot/course-assets/`; use its actual dimensions and meaningful bilingual alt text. Do not use temporary Figma URLs. Preserve source diagrams when publishing their complete trade lessons; Common Safety derives text safety sections and needs no image or table.

## Verify and publish

Check source text, diagrams, order and explicit quiz boundaries against high-fidelity exports. Translate naturally, including every option and all caution/negation words. Review the correct choice in both languages at the same index. Record source gaps and safety corrections in [course-sources.md](course-sources.md). Missing material stays unpublished; a list of titles is not a completed course.

Validate a draft structurally before inserting it into the catalog:

```sh
node scripts/validate-course-content.cjs --draft .local/course-fundamental-electrician.json
```

After adding the completed object to the catalog array, run both checks:

```sh
node scripts/validate-course-content.cjs
node scripts/validate-trade-curriculum.cjs
npm run content:validate
```

The Node publication check validates bilingual fields, distinct bank questions, answer options, ordered lesson coverage and referenced assets. It checks all 30 Common Safety answer keys against the 15 original bilingual learning outcomes. The trade validator compares the four trade courses against the lesson coverage and diagram hashes in `docs/course-publication-manifest.json`. Update the manifest and source audit when a reviewed revision changes coverage, illustrations or outcomes. An editor reviews safety and translation meaning. The backend command independently validates the runtime schema, IDs and groups. New published courses use schema2. The backend also reads legacy schema1 fixtures.

The first transactional import records a marker, including for an empty catalog. The bundled quiz-bank release also has a one-time upgrade for unchanged original publications with clean drafts. It preserves edited publications and private drafts. Publish subsequent live changes through Course Studio. They take effect immediately. Reopening a learner course fetches the new revision. Changed content starts separate lesson and group progress. Earlier earned badges and qualifying attempts remain saved.

## Check the learner flow

Use a provider of the relevant service. Check Bengali and English and the intended phone/device layout. Lessons must be reviewed in order. Each quiz blocks the next group until passed. The passing score is 80% of the number drawn, rounded up to a whole question. Failure requires rereading only that group's lessons. Repeating a passed group does not create another passing attempt.

Open a bank quiz, switch languages and reload. The same question selection and order should appear. Retry a submission after a lost response to recover the recorded grade. After a failure, review the assigned lessons and start a fresh draw. Passing the final group qualifies the provider for the badge payment workflow. Check the release-mode invoice and the separate demo payment flow under their respective configurations. Verify the learner experience on physical Android and iOS devices.
