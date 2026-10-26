# Maintain bilingual course content

The initial [catalog archive](../backend/ElakarTechnician.Api/Content/courses.json) contains five complete bilingual courses: shared Common Safety and Electrician, Refrigerator, AC and TV fundamentals. That original release has 22 lessons, 17 explicitly grouped quizzes, 140 questions and 21 original trade diagrams. Common Safety is an awareness module, not a qualification for electrical or refrigerant work. See [source coverage and corrections](course-sources.md) and the [trade editorial audit](course-trade-audit.md).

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
| Quiz | `id`, `title`, `titleBn`, `lessonIds`, `questions` |
| Question | `questionText`, `questionBn`, `options`, `optionsBn`, `answer` |

IDs use lowercase letters/numbers separated by single hyphens. Each course contains 1–50 ordered lessons. All user-visible fields must have complete English and Bengali text. Each question has exactly four nonempty, distinct choices in matching translation order and one integer `answer` from 0 to 3. Answer 0 means the first choice. Do not put answer keys in frontend files, image assets or `wwwroot`.

Each quiz has **5 or 10 questions** and an explicit ordered `lessonIds` array. Its lessons must be consecutive. Concatenating all quiz `lessonIds` must exactly equal all lesson IDs in reading order, with no omissions, overlap or duplicates. A combined lesson group gets one quiz after its last lesson; do not split it because the source has multiple numbered frames.

```json
{
  "id": "combined-wiring-check",
  "title": "Wiring check",
  "titleBn": "তার সংযোগ যাচাই",
  "lessonIds": ["switch-socket", "switch-board"],
  "questions": []
}
```

This abbreviated example is intentionally invalid until five or ten fully authored questions are added. Source/provenance annotations such as `sourceNodes` may accompany content; the runtime ignores them.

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

The Node publication check requires the released Common Safety module, validates every schema2 course's bilingual fields, option counts, ordered coverage and referenced asset files, and binds the 15 released safety answer choices to reviewed bilingual outcomes. It permits additional complete courses. The trade release check additionally binds the four published trade courses to the source lesson/group/question coverage and reviewed diagram hashes in `docs/course-publication-manifest.json`; update that manifest deliberately when a later source revision changes coverage or illustrations. Update those outcome checks and the source audit deliberately if changing a safety question. Automated checks cannot establish semantic translation quality or safety: editorial review remains required. The backend command independently validates the runtime schema, IDs and groups. Legacy schema1 fixtures remain supported by the backend, but new published courses use schema2.

The file is read only for the database's first transactional import (including an empty import); a marker prevents subsequent restarts from overwriting edits. Publish live changes through Course Studio. They take effect immediately without restarting the API. Reload/reopen a learner course to fetch its published revision. Revisions are content hashes: changed content starts separate lesson/group progress, and stale submissions must reload. Existing earned badges and eligible pending attempts remain saved. Never reset accounts or progress as a publication shortcut.

## Check the learner flow

Use a provider of the relevant service. Check Bengali and English and the intended phone/device layout. Lessons must be reviewed in order; each quiz blocks the next group until passed. The server's 80% threshold is 4/5 or 8/10. Failure requires rereading only that group's lessons. Repeating a passed group does not create another passing attempt.

Only passing every required group permits the final, clearly labelled BDT 200 bKash simulation. Earlier group passes cannot pay or award a badge. A qualifying pending simulation can resume from profile; payment remains idempotent. The simulation does not process money. Check retry, resume, changed revisions and navigation errors as well as the successful path. Physical Android/iOS behavior requires actual device checks; a browser or native bundle export alone does not establish it.
