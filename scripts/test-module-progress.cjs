const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/lib/course-progress.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const loaded = { exports: {} };
new Function('exports', 'module', 'require', compiled)(loaded.exports, loaded, require);
const { moduleProgress } = loaded.exports;
assert.equal(typeof moduleProgress, 'function', 'module progress derivation must exist');
const course = {
  schemaVersion: 2, badge: 'fundamental', completed: 0, lessonCount: 4,
  lessons: ['one', 'two', 'three', 'four'].map(id => ({ id })),
  quizzes: [{ id: 'first', lessonIds: ['one'] }, { id: 'combined', lessonIds: ['two', 'three'] }, { id: 'last', lessonIds: ['four'] }],
  passedQuizIds: [], questions: [],
};
let checks = 0;
function check(value, expected, name) { assert.deepEqual(value, expected, name); checks++; console.log('PASS ' + name); }
check(moduleProgress(course).percent, 0, 'new module starts at zero');
check(moduleProgress(course).totalCount, 7, 'actual four lessons and three source quizzes form seven steps');
check(moduleProgress({ ...course, completed: 1 }).percent, 14, 'lesson completion earns its own progress');
check(moduleProgress({ ...course, completed: 1, passedQuizIds: ['first'] }).percent, 29, 'passed quiz contributes equal weight');
const due = moduleProgress({ ...course, completed: 3, passedQuizIds: ['first'] });
check(due.percent, 57, 'combined group retains one pending quiz after both lessons');
check(due.lessonDone, [true, true, true, false], 'lesson statuses reflect the server review prefix');
check(due.quizDone, [true, false, false], 'quiz statuses require actual passes');
check(moduleProgress({ ...course, completed: 1, passedQuizIds: ['first'] }).completedCount, 2, 'failed current-group reread retains earlier lesson and quiz');
check(moduleProgress({ ...course, completed: 4, passedQuizIds: ['first', 'combined', 'last'] }).percent, 100, 'all lessons and groups reach 100');
check(moduleProgress({ ...course, completed: 4, passedQuizIds: ['first', 'combined', 'last'] }).finished, true, 'finished course is explicit');
check(moduleProgress({ ...course, completed: 1, passedQuizIds: ['first', 'first', 'unknown'] }).completedCount, 2, 'duplicate or unknown passes cannot inflate progress');
check(moduleProgress(course, true).percent, 0, 'earned legacy credit never completes a new schema2 revision');
check(moduleProgress({ ...course, completed: -3 }).percent, 0, 'invalid negative review count is bounded');
check(moduleProgress({ ...course, completed: 99 }).lessonDone, [true, true, true, true], 'review count is bounded to available lessons');
check(moduleProgress({ ...course, completed: Number.NaN }).percent, 0, 'invalid numeric progress does not render NaN');
const legacy = { ...course, schemaVersion: 1, completed: 4, quizzes: [], passedQuizIds: [] };
check(moduleProgress(legacy).percent, 80, 'legacy final quiz remains one required step');
check(moduleProgress(legacy, true).percent, 100, 'eligible pending or earned legacy badge completes its quiz');
check(moduleProgress({ ...legacy, completed: 0 }, true).percent, 100, 'legacy success resets its review counter but pending or earned evidence retains completed module');
check(moduleProgress({ ...course, lessons: [], lessonCount: 0, quizzes: [] }).percent, 0, 'empty content never claims 100');
console.log(checks + ' module progress checks passed');
