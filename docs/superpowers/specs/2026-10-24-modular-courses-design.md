# Figma courses and lesson quizzes

User authorization: implement the supplied Figma lesson/quiz materials, keep quizzes after each lesson or combined lesson group, translate everything into Bengali, derive Common Safety from the safety sections and correct unsafe instructions. Future content administration must be possible without rewriting screens. No admin dashboard is requested now. This supersedes the intentionally empty catalog and single final ten-question assessment.

Source: Figma file UOl533rtGPchhgDDwYOn4i, page448:176. Four Electrician frames, five Refrigerator, five AC and five TV;14 supplied quiz blocks with5/10questions. Electrician2–3 share a quiz; other grouped quizzes retain their explicit coverage. Do not infer one quiz per numbered frame or invent missing duplicate quizzes. Derive a clearly documented shared safety course from supplied safety topics. Preserve meaningful lesson text, tables and diagrams; normalize source formatting and unsafe advice with a correction record. Use the existing app reader/navigation/fonts, rather than reproducing the desktop Figma canvas.

## Learning rules

Review lessons in order. A group's quiz appears after the last covered lesson; learners cannot advance beyond it until passing. Retain80% threshold (ceil(total*0.8):4/5 or8/10), with server scoring. Failed attempts require rereading that group's lessons, not the entire course. Passing every required group qualifies the final passing attempt for the existing labelled BDT200 payment simulation and one badge. Earlier quiz passes cannot pay or award. Keep account ownership, idempotent awards, pending recovery on profile, and prior earned badges. No record reset.

## Content and future administration

Publish five backend-only versioned course definitions with stable course/lesson/quiz IDs and explicit ordered quiz.lessonIds. English/Bengali block data and questions remain separate from UI. Retain the catalog's content-hash revision and introduce an ICourseCatalog boundary so a later DB/admin publisher can replace the file source. This release uses validated backend JSON, not a new admin UI. Every modifying v2 learning request identifies the loaded revision; reject stale/missing revisions to prevent grading answers against changed content. Public DTOs explicitly omit correct answers; diagrams are local public static assets. No temporary Figma runtime URLs.

## Version2 JSON contract

Top-level array. Course: schemaVersion:2, id (stable kebab-case), badge:fundamental|safety, service (canonical API category or all), title,titleBn, lessons,quizzes. Lesson: id,title,titleBn,blocks. Quiz: id,title,titleBn,lessonIds:string[],questions. Question: questionText,questionBn,options:string[4],optionsBn:string[4],answer:0..3 (backend only). Source/provenance annotations may be ignored by runtime.

Blocks: {type:heading|paragraph,text,textBn,level?:2|3}; {type:list,items:string[],itemsBn:string[]}; {type:table,headers:string[],headersBn:string[],rows:string[][],rowsBn:string[][]}; {type:image,src:'/course-assets/<file>.png',alt,altBn,width:number,height:number}. All text nonempty, parallel translations/table dimensions valid, safe local image paths and positive dimensions. Keep legacy body/bodyBn and questions-based fixtures supported as schemaVersion1, without changing v2 semantics. The shipped catalog is entirely v2.

## API contract for coordinated tasks

GET /courses/{badge}: legacy fields remain; v2 adds id,revision,schemaVersion,quizzes (question fields excluding answer),passedQuizIds:string[],passPercent:80; lessons include blocks. completed is the sequential reviewed-lesson count; lessonCount covers all lessons. Course questionCount may derive from quizzes. No answer fields in any public projection.

POST /courses/{badge}/lessons/{index}?revision=<hash>: completes/reviews the next allowed lesson; cannot pass an unpassed group's quiz boundary. Legacy no-revision calls remain supported only for v1.

POST /courses/{badge}/quizzes/{quizId}: {answers:number[],revision:string}. Require all group lessons reviewed, exactly that quiz's question count and valid choices. Return Attempt. Repeating an already passed group returns its existing passing attempt (no duplicate write). Failure resets reviewed count to group's first lesson; success records a revision-scoped pass. Legacy /courses/{badge}/quiz remains for v1 fixtures; v2 callers use the group endpoint.

Attempt: existing id,badge,score,passed,paid,priceBdt plus total:number,quizId:string|null,qualifiesBadge:boolean. Legacy attempts default total10/qualifiesBadge true. Only qualifying passed attempts enter pending-badges or pay-demo. All earlier group attempts have qualifiesBadge false. Existing pending/paid attempts keep their recorded eligibility across future revisions; changed content starts separate learning progress.

Additive migration extends quiz_attempts totals/quiz/qualification and creates revision-scoped module pass records; preserve sessions/profiles/awards. Progress and pass/attempt changes must share a locked transaction. The provider's service selects the course; clients cannot choose another account/service to study/award.

## Verification

TDD API tests for combined groups,5/10scoring, skipped boundaries, failed-group reread, duplicate posts, stale revisions, concurrent/foreign attempts and payment qualification. Content completeness/translation/group mapping and correction audit. Browser journeys in both languages: lesson blocks/diagrams, combined quiz sequencing, retry, resume, final payment, session/error/navigation and phone layouts. Run lint/types/web/native exports, backend build/API checks and independent reviews. Physical-device behavior remains explicitly unverified.
