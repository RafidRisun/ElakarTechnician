/* global __dirname */
/**
 * Deterministic authoring-helper checks without mounting React. Fixtures verify
 * immutable edits, group ranges, independent new questions and bilingual issue locations.
 */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ts = require("typescript");
const filename = path.join(__dirname, "admin-model.ts");
const source = fs.existsSync(filename)
  ? fs.readFileSync(filename, "utf8")
  : "export {}";
// Load the real TypeScript helper through a local CommonJS transpilation so
// these pure editing contracts run in Node without bundling the application.
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const loaded = { exports: {} };
new Function("exports", "module", "require", compiled)(
  loaded.exports,
  loaded,
  require,
);
const model = loaded.exports;
const stringsSource = fs.readFileSync(
  path.join(__dirname, "../../i18n/admin.ts"),
  "utf8",
);
const stringsCompiled = ts.transpileModule(stringsSource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const strings = { exports: {} };
new Function("exports", "module", "require", stringsCompiled)(
  strings.exports,
  strings,
  require,
);
assert.equal(
  typeof model.removeLesson,
  "function",
  "the editor must preserve quiz data while removing deleted lesson references",
);
const course = {
  schemaVersion: 2,
  id: "trade",
  badge: "fundamental",
  service: "Electrician",
  title: "Trade",
  titleBn: "কাজ",
  lessons: ["one", "two", "three"].map((id) => ({
    id,
    title: id,
    titleBn: "",
    blocks: [],
  })),
  quizzes: [
    {
      id: "combined",
      title: "",
      titleBn: "",
      lessonIds: ["one", "two"],
      questions: [
        {
          questionText: "Keep me",
          questionBn: "",
          options: ["a", "b", "c", "d"],
          optionsBn: ["", "", "", ""],
          answer: 2,
        },
      ],
    },
  ],
};
assert.deepEqual(model.removeLesson(course, "two").quizzes[0].lessonIds, [
  "one",
]);
assert.equal(
  model.removeLesson(course, "two").quizzes[0].questions[0].questionText,
  "Keep me",
);
assert.equal(
  course.lessons.length,
  3,
  "edits never mutate the last saved document",
);
assert.deepEqual(
  model.moveItem(course.lessons, 0, 1).map((x) => x.id),
  ["two", "one", "three"],
);
assert.deepEqual(model.lessonRange(course.lessons, "one", "three"), [
  "one",
  "two",
  "three",
]);
assert.deepEqual(
  model.lessonRange(course.lessons, "three", "one"),
  ["three"],
  "reversed selection cannot create a nonconsecutive group",
);
assert.deepEqual(model.lessonRange(course.lessons, "missing", "three"), []);
const resized = model.resizeQuestions(course.quizzes[0].questions, 5);
assert.equal(resized.length, 5);
assert.equal(resized[0].answer, 2);
assert.equal(resized[1].options.length, 4);
assert.equal(
  resized[1].answer,
  -1,
  "a new question requires the author to choose its correct answer explicitly",
);
resized[1].options[0] = "new";
assert.equal(
  resized[2].options[0],
  "",
  "blank questions do not share option arrays",
);
assert.match(model.stableId("lesson", ["lesson"]), /^lesson-[a-z0-9-]+$/);
const created = model.createCourse("safety", "all");
assert.equal(created.schemaVersion, 2);
assert.equal(created.service, "all");
assert.deepEqual(created.lessons, []);
assert.equal(created.id, "safety-all");
assert.equal(
  typeof model.adminIssueLocation,
  "function",
  "publication issues must locate the editable field without exposing a JSON path",
);
// Use nested lesson/table/list and quiz fixtures to verify that server paths
// resolve to the exact translated author-facing location, including option/cell indexes.
const issueCourse = {
  ...course,
  lessons: [
    {
      id: "one",
      title: "Work safely",
      titleBn: "নিরাপদে কাজ",
      blocks: [
        { type: "paragraph", text: "", textBn: "" },
        {
          type: "table",
          headers: [""],
          headersBn: [""],
          rows: [[""]],
          rowsBn: [[""]],
        },
        { type: "list", items: [""], itemsBn: [""] },
      ],
    },
  ],
  quizzes: [
    {
      ...course.quizzes[0],
      title: "Safety check",
      titleBn: "নিরাপত্তার পরীক্ষা",
    },
  ],
};
const en = (key) => strings.exports.adminEn[key];
const bn = (key) => strings.exports.adminBn[key];
assert.equal(
  model.adminIssueLocation("quizzes[0].attemptSize", issueCourse, "en", en),
  "Quiz group 1 — Safety check · Questions per attempt",
);
const bankCourse = {
  ...issueCourse,
  quizzes: [{ ...issueCourse.quizzes[0], attemptSize: 5 }],
};
assert.equal(
  model.adminIssueLocation("quizzes[0].questions", bankCourse, "bn", bn),
  "কুইজ গ্রুপ ১ — নিরাপত্তার পরীক্ষা · প্রশ্নব্যাংকে মোট প্রশ্ন",
);
assert.equal(
  model.adminIssueLocation(
    "quizzes[0].questions[2].optionsBn[1]",
    issueCourse,
    "en",
    en,
  ),
  "Quiz group 1 — Safety check · Question 3 · Option 2 · Bengali",
);
assert.equal(
  model.adminIssueLocation(
    "lessons[0].blocks[0].textBn",
    issueCourse,
    "bn",
    bn,
  ),
  "পাঠ ১ — নিরাপদে কাজ · বিষয়বস্তুর ব্লক ১ (অনুচ্ছেদ) · লেখা · বাংলা",
);
assert.equal(
  model.adminIssueLocation(
    "lessons[0].blocks[1].rowsBn[0][2]",
    issueCourse,
    "en",
    en,
  ),
  "Lesson 1 — Work safely · Content block 2 (Table) · Row 1 · Column 3 · Bengali",
);
assert.equal(
  model.adminIssueLocation(
    "lessons[0].blocks[2].itemsBn[4]",
    issueCourse,
    "en",
    en,
  ),
  "Lesson 1 — Work safely · Content block 3 (List) · List item 5 · Bengali",
);
assert.equal(
  model.adminIssueLocation("titleBn", issueCourse, "en", en),
  "Course details · Title · Bengali",
);
assert.equal(
  model.adminIssueLocation("unexpected.internal.path", issueCourse, "en", en),
  "Course details",
);
console.log("Admin editor model checks passed");
