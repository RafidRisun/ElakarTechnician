/* global __dirname */
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "../../..");
const requests = [];
const load = require(
  path.join(root, "scripts/test-support/load-typescript.cjs"),
)(root, {
  "@/lib/api": {
    api: async (url, options) => requests.push({ url, ...options }),
  },
});
const api = load("src/features/learning/learning-api.ts");
const { pilotStep } = load("src/features/learning/learning-model.ts");

async function main() {
  assert.equal(
    typeof pilotStep,
    "function",
    "practice needs a distinct next action for a pending saved reply",
  );
  const question = { bn: "কেন?", en: "Why?" };
  const saved = { question, answer: "Bujhte perechi" };
  const open = { question, answer: null };
  const session = {
    id: "practice/one",
    revision: "r1",
    grades: null,
    score: null,
    turns: [],
  };
  const completed = {
    ...session,
    turns: Array(5).fill(saved),
    grades: Array(5).fill({
      credit: false,
      quote: saved.answer,
      reason: question,
    }),
    score: 0,
  };
  assert.equal(pilotStep(null), "start");
  assert.equal(
    pilotStep(session),
    "resume",
    "opening generation can be pending",
  );
  assert.equal(pilotStep({ ...session, turns: [open] }), "answer");
  assert.equal(pilotStep({ ...session, turns: [saved] }), "resume");
  assert.equal(pilotStep({ ...session, turns: [saved, open] }), "answer");
  assert.equal(
    pilotStep({ ...session, turns: completed.turns }),
    "resume",
    "resume grading after reply five",
  );
  assert.equal(pilotStep(completed), "result", "zero is a valid score");
  assert.notEqual(
    pilotStep({ ...completed, turns: [saved] }),
    "result",
    "never show partial grades",
  );

  const signal = new AbortController().signal;
  await api.getSafetyPilot(signal);
  await api.startSafetyPilot(null, signal);
  await api.startSafetyPilot({ ...session, turns: [saved] }, signal);
  await api.submitPilotAnswer("practice/one", 2, "বাংলা and English", signal);
  await api.startSafetyPilot(completed, signal);
  await api.startSafetyPilot(session, signal, "pilot_exhausted");
  assert.deepEqual(
    requests.map(({ url, method, body }) => [url, method ?? "GET", body]),
    [
      ["/safety-pilot", "GET", undefined],
      ["/safety-pilot", "POST", {}],
      ["/safety-pilot", "POST", {}],
      [
        "/safety-pilot/practice%2Fone/answers",
        "POST",
        { turn: 2, answer: "বাংলা and English" },
      ],
      ["/safety-pilot", "POST", { previousId: "practice/one" }],
      ["/safety-pilot", "POST", { previousId: "practice/one" }],
    ],
    "starts, resumes and replayable writes stay inside the practice API",
  );
  assert.ok(requests.every((request) => request.signal === signal));
  console.log(
    "PASS practice opening, resume, final grading and session-bound requests",
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
