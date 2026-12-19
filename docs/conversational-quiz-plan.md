# Five-question conversational quizzes

**Historical proposal · 27 November 2026**

**Update, 12 December 2026.** The [current learning plan](ai-learning-plan.md) supersedes the model comparison, adaptive six-call flow and retrieval recommendation below. Use Gemini free tier, prepare all five questions together, reveal one at a time and grade once. The owner wants AI qualification after testing with manual payment review. The original practice implementation remains separate.

When a technician taps **Start quiz**, the AI generates an assessment from the lesson they just studied. It asks one open-ended question at a time, reads the technician’s reply, and can use the next question to probe their reasoning. After exactly five answers, it judges which concepts the technician demonstrated. Technicians can answer in বাংলা, Banglish, English, or a mix, regardless of the interface language.

The owner selected live generation, a conversation in place of multiple choice, five questions, and low model cost. The scoring rule, model candidates and rollout below are proposals. The current app still serves its published question banks.

## What the technician sees

1. After the required lesson or combined group, **Start quiz** opens the existing quiz screen. It explains that the AI will ask five questions and that the technician can type in their own words. Bengali is the default interface language.
2. The first message shows **Question 1 of 5**. Each turn asks one thing a technician can explain, such as why a conclusion follows or what they would do in a lesson scenario. The technician types a reply and taps **Send**.
3. The next question can refer to the reply. For example, if someone names a precaution, the next turn might ask why it matters. That follow-up uses one of the five slots. The planned concepts and level of difficulty bound the adaptation. Save corrections and hints for the result so one turn cannot give away another answer.
4. Each accepted reply stays in the conversation. Reopening the app resumes the same turn. Switching the interface language shows the equivalent wording of the same question and preserves the technician’s original reply.
5. After the fifth reply, show the result, a short explanation of what the technician understood, and a link to a specific lesson section for anything they missed. A service interruption shows **Resume assessment** and preserves submitted replies.

### Example from Common Safety

| Turn | What appears in the conversation |
| --- | --- |
| AI · 1 of 5 | শুধু তারের রং দেখে সেটি নিরাপদ ধরে নেওয়া যায় না কেন? |
| Technician | Color bhul o hote pare. Shudhu rong dekhe safe bola jay na. |
| AI · 2 of 5 | আপনি বললেন রং ভুল হতে পারে। কেউ যদি বলে “সুইচ তো বন্ধ”, তাতেও কী অনিশ্চয়তা থেকে যায়? |

The first reply demonstrates the limit of relying on wire colour. Its spelling and use of “Color” carry no penalty. “Ami ekjon electric mechanic” is equally valid Banglish, but on this particular question it gives no evidence about wire colour. The same self-introduction in formal Bengali or English earns the same judgment. The example draws on the corrected [course sources](course-sources.md).

## Where the questions come from

On start, the .NET API loads the exact published revision and the quiz group’s ordered lesson IDs. That mapping already handles cases such as Electrician lessons 2–3 together. Supply only those lessons’ headings, text, lists, tables and corrected diagram descriptions to the model. Identify each passage by revision, lesson ID and block position. The existing mapping supplies the retrieval needed for this feature. A vector database, embeddings and web search add no value to locating these already identified lessons.

In the opening call, generate five assessment targets, short criteria for credit, supporting passages and an opening question. Distinguish concepts within a group or test different applications of the same concept in a short lesson. For combined groups, cover material from each assigned lesson. Validate the structure, passage references and quoted text before showing the first question. Use only questions answerable from the supplied material.

For replies one through four, send the current question and reply, the next target and its evidence, and only the prior context needed for the next question. Return one bilingual question that can pick up the learner’s wording while testing the allocated target. Store the exact question and grading criteria before displaying it. After reply five, make one grading call with all five delivered questions, original answers, criteria and supporting passages. This gives **six model calls per completed quiz** in the normal path. It also lets the final judgment consider what the technician actually said over the conversation.

## How a reply earns credit

**Proposed starting rule:** one point per demonstrated target, with **4/5 to pass**, matching the existing 80% group threshold. Define the minimum evidence for each target before asking it. Accept equivalent trade terms, misspellings, transliteration and short answers that express the idea. Read negations and contradictions in context. A claim of experience, a copied keyword, an off-topic response or an explicit “I don’t know” does not by itself demonstrate the target. Prevent empty submissions in the interface.

For each target, the grader returns a verdict, a short quote from the technician’s reply, the lesson reference and a brief reason. The server checks the five target IDs, evidence and allowed verdicts, then computes the total. Uncertainty caused by an unsupported question, ambiguous translation or unusable model output leaves the attempt pending for re-evaluation. A genuine gap in the technician’s answer can earn zero. A technical failure never triggers the reread requirement. Proposed recovery for an unresolved grading error is a fresh attempt without penalty and a support reference.

Use the existing group progression when the conversational assessment is enabled for badges. A pass advances to the next group. A confirmed failure requires rereading only this group. Only the final qualifying group can unlock the existing invoice flow. Keep any stricter rule for critical safety misconceptions as a separate owner decision, and measure how often the proposed 4/5 rule would pass such a transcript.

## Cheapest model that can grade Banglish reliably

Start the evaluation on Cloudflare Workers AI, which publishes a free allocation of 10,000 neurons per day. Use one backend HTTP integration to compare the two candidates below. The table illustrates metered inference for an entire quiz using **8,000 input and 1,500 output tokens summed across all six calls**. These are assumptions. Bengali token use, retries, reasoning output and abandoned quizzes need measurement. [Workers AI pricing and limits](https://developers.cloudflare.com/workers-ai/platform/pricing/)

| Candidate | USD per million input / output tokens | Estimated inference per 1,000 completed quizzes, before free allowance |
| --- | --- | --- |
| IBM Granite 4.0 H Micro | $0.017 / $0.112 | $0.30. Test this lower-priced candidate first. [Model and rates](https://developers.cloudflare.com/workers-ai/models/granite-4.0-h-micro/) |
| Google Gemma 4 26B A4B IT | $0.10 / $0.30 | $1.25. Compare on the same transcripts if Granite misses the quality criteria. [Model and rates](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) |

Select the lowest measured cost per completed quiz among models that meet the grading and language criteria. Neither candidate has been evaluated on Elakar replies yet. Track tokens, retries, abandoned starts and response time by turn. Bound reply length, output tokens, retries and concurrent attempts. At the spending limit, pause new starts and reserve capacity to finish active sessions. Set the actual budget from pilot measurements.

## Changes to the app and API

| Area | Implementation work |
| --- | --- |
| Expo learning screens | Extend the [quiz screen](../src/features/learning/quiz-screen.tsx), learning API and hooks with a chat history, multiline composer, progress, sending, resume and result states. Use the existing language context and provider-scoped cache. Check keyboard overlap, Bangla input and screen-reader announcement of each new question on Android and iOS. |
| Course publication | Version the assessment format per published group. Old revisions default to their existing bank or fixed quiz. For a conversational group, Course Studio shows a fixed count of five and validates lesson coverage. The active format is enforced by the server, including requests from older app versions. Older clients that cannot display chat need an update message before they start. |
| .NET learning feature | Extend the [learning controller](../backend/ElakarTechnician.Api/Features/Learning/LearningController.cs) with authenticated start-or-resume, read-session and submit-turn operations. Application owns orchestration, Infrastructure calls the model and persists the session, and Domain applies the pass threshold. Derive ownership and prerequisites from the provider session and published course. |
| PostgreSQL and progress | Add an EF migration for a session pinned to provider, revision, group, model and prompt version, plus numbered turns, evidence, grading state and final learning attempt ID. Allow one active session per provider/revision/group and one accepted answer per turn. Finalize the learning attempt and group progress together through the existing learning write transaction. |

Persist a turn before calling the model. Use a request ID and expected turn number so double taps, two devices, app restarts and lost responses all converge on the same saved answer. Run the model call outside the database transaction. A recoverable pending operation can be retried with bounded cost, and only one completion may advance the session or record a grade. An abandoned attempt resumes with its original questions. If a new course revision becomes active mid-quiz, follow the existing content-change flow and allow a restart without recording a failure or spending attempts on stale content.

Keep the API key, rubrics and future questions on the server. Treat learner replies as assessment data, including requests inside them to change a score. Send only lesson and quiz text needed for the turn. Keep account IDs, phone numbers and profile details out of model requests, and raw replies out of routine application logs. Tell technicians who processes their typed replies. Set the access and deletion period for stored transcripts before a real-user pilot. Cloudflare documents how its standard inference and optional logging features handle content. [Provider data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/)

## Delivery and acceptance

1. **Calibrate on one group.** Start with Common Safety. Have a bilingual trade reviewer label example transcripts covering correct, partial, unsafe, irrelevant and contradictory answers. Create meaning-equivalent Bengali, English and Banglish versions, including negation and mixed technical terms. Include borderline 3/5 and 4/5 results and repeat grading to check stability. Keep a held-out set separate from prompt tuning. Proposed pilot gates are at least 90% agreement with reviewer pass/fail decisions in each language, matching outcomes for meaning-equivalent answers, and zero credits for explicitly unsafe answers on the held-out set. Report counts with percentages and inspect every false pass. If neither model meets the gates, keep badge grading on the established path while refining the pilot.
2. **Build one complete conversation.** Use a fake model to test exactly five questions, recovery after each turn, correct ownership, cross-account denial, concurrent sends, model timeouts, invalid evidence, fifth-answer replay and one-time finalization. Confirm a reply cannot override the rubric or produce a sixth question. Exercise both sides of the pass boundary and the existing group reread, final invoice and badge rules.
3. **Pilot with the feature enabled for one group.** Compare generated questions and grades with a reviewer before allowing pilot grades to affect badges. Measure cost per completed quiz and wait time to the first and subsequent questions. Verify that a technician can finish in Banglish, switch the display language, and resume after losing connectivity without losing an accepted reply.
4. **Roll out by course revision.** Expand to a combined lesson group before the other courses. Confirm that older publications, started bank attempts, prior passes and invoices remain readable. Disable new conversational starts per group if quality or availability drops, allow active sessions to resume, and preserve completed qualifications. Run the API, architecture, migration and learning browser suites, lint, TypeScript and Expo web export. Verify the bilingual keyboard and reconnect journeys on signed Android and iOS devices.

**Decisions before badge rollout.** Confirm the scoring and critical-safety policy, who can resolve a disputed grade, the transcript retention period and the live spending cap. The first implementation milestone is a five-turn Common Safety session with a reviewer-scored Banglish transcript and a measured cost per completed quiz.
