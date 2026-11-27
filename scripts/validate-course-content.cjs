// Publication checks supplement the API's schema validation with translation/asset checks.
// Read-only Node publication gate for bilingual schema-2 JSON and referenced local assets.
// --draft validates a draft object without requiring the released Common Safety course;
// structural/translation-presence checks complement rather than replace editorial review.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const draftMode = process.argv[2] === '--draft';
const input = process.argv[2] && !draftMode ? process.argv[2] : process.argv[draftMode ? 3 : 2];
const catalogPath = path.resolve(input || path.join(root, 'backend/ElakarTechnician.Api/Content/courses.json'));
const id = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const services = new Set(['all', 'Electrician', 'Fridge Mechanic', 'AC Mechanic', 'TV Mechanic']);
// Reviewed outcomes bind each answer to the same English/Bengali choice, catching index drift.
// Editorial review of every option remains necessary.
const safetyAnswers = [
  [[/competent person securely isolate/, /দক্ষ ব্যক্তিকে দিয়ে/], [/suitable two-pole/, /উপযুক্ত টু-পোল/], [/does not establish safety/, /নিরাপত্তা নিশ্চিত হয় না/], [/Suitable secured isolation/, /উপযুক্তভাবে সুরক্ষিত/], [/As live until/, /বিদ্যুৎবাহী/]],
  [[/Remove it from use/, /ব্যবহার থেকে সরিয়ে/], [/Condition, CAT/, /অবস্থা, CAT/], [/After isolation, proving dead/, /ভোল্টেজ নেই যাচাই/], [/Preserve required earthing/, /প্রয়োজনীয় আর্থিং অক্ষুণ্ণ/], [/wet work area, loose termination/, /ভেজা কাজের স্থান/]],
  [[/competent person follows/, /দক্ষ ব্যক্তি নির্দিষ্ট/], [/Neither makes exposed live work safe/, /কোনোটিই উন্মুক্ত বিদ্যুৎবাহী/], [/model's structural, load and clearance/, /কাঠামো, ভার ও ফাঁক/], [/Follow the model instructions/, /মডেলের নির্দেশনা মেনে/], [/Stop, avoid ignition sources/, /কাজ থামানো, আগুন/]],
];
function check(ok, where, message) { assert.ok(ok, `${where}: ${message}`); }
function text(value, where, bengali = false) {
  check(typeof value === 'string' && value.trim().length > 0, where, 'nonempty text required');
  check(!value.includes('\uFFFD'), where, 'replacement character in text');
  if (bengali) check(/[\u0980-\u09FF]/u.test(value), where, 'Bengali translation required');
}
function pair(en, bn, where) { text(en, `${where}.en`); text(bn, `${where}.bn`, true); }
function strings(en, bn, where) {
  check(Array.isArray(en) && en.length > 0 && Array.isArray(bn) && en.length === bn.length, where, 'matching nonempty arrays required');
  en.forEach((value, i) => pair(value, bn[i], `${where}[${i}]`));
}
function unique(values, where) { check(new Set(values).size === values.length, where, 'duplicate values'); }
// Each rich block validates paired language structure. Images additionally require a safe,
// nonempty local PNG path inside the API's public asset root.
function block(b, where) {
  check(b && typeof b === 'object', where, 'block object required');
  switch (b.type) {
    case 'heading':
      check(b.level === undefined || b.level === 2 || b.level === 3, where, 'heading level must be 2 or 3');
      pair(b.text, b.textBn, where); break;
    case 'paragraph': pair(b.text, b.textBn, where); break;
    case 'list': strings(b.items, b.itemsBn, where); break;
    case 'table':
      strings(b.headers, b.headersBn, `${where}.headers`);
      check(Array.isArray(b.rows) && b.rows.length > 0 && Array.isArray(b.rowsBn) && b.rows.length === b.rowsBn.length, where, 'matching table rows required');
      b.rows.forEach((row, i) => {
        strings(row, b.rowsBn[i], `${where}.rows[${i}]`);
        check(row.length === b.headers.length, where, 'table column count differs');
      }); break;
    case 'image': {
      check(typeof b.src === 'string' && /^\/course-assets\/[a-zA-Z0-9][a-zA-Z0-9_-]*\.png$/.test(b.src), where, 'safe local PNG asset required');
      pair(b.alt, b.altBn, `${where}.alt`);
      check(Number.isFinite(b.width) && b.width > 0 && Number.isFinite(b.height) && b.height > 0, where, 'positive image dimensions required');
      const publicRoot = path.join(root, 'backend/ElakarTechnician.Api/wwwroot');
      const asset = path.resolve(publicRoot, '.' + b.src);
      check(asset.startsWith(publicRoot + path.sep), where, 'asset escapes public root');
      check(fs.existsSync(asset) && fs.statSync(asset).isFile() && fs.statSync(asset).size > 0, where, 'asset missing or empty');
      break;
    }
    default: check(false, where, 'unknown block type');
  }
}
// Normalize draft-vs-catalog input, then validate IDs, bilingual lessons, explicit quiz coverage
// and answer-index bounds. This reads bootstrap/archive JSON, not live database drafts.
try {
  const parsed = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const courses = draftMode && !Array.isArray(parsed) ? [parsed] : parsed;
  check(Array.isArray(courses), 'catalog', 'array required');
  if (!draftMode) check(courses.some(c => c.id === 'common-safety'), 'catalog', 'released common-safety course is missing');
  unique(courses.map(c => c.id), 'catalog IDs');
  unique(courses.map(c => `${c.badge}:${c.service}`), 'catalog badge/service');
  let lessonCount = 0, quizCount = 0, questionCount = 0;
  for (const c of courses) {
    const where = c.id || 'course';
    check(c.schemaVersion === 2 && id.test(c.id || ''), where, 'schema2 and stable course ID required');
    check(['fundamental', 'safety'].includes(c.badge) && services.has(c.service), where, 'invalid badge/service');
    pair(c.title, c.titleBn, `${where}.title`);
    check(Array.isArray(c.lessons) && c.lessons.length >= 1 && c.lessons.length <= 50, where, '1–50 lessons required');
    unique(c.lessons.map(l => l.id), `${where}.lessons`);
    for (const l of c.lessons) {
      check(id.test(l.id || ''), where, 'stable lesson ID required');
      pair(l.title, l.titleBn, `${where}.${l.id}.title`);
      check(Array.isArray(l.blocks) && l.blocks.length > 0, where, 'lesson blocks required');
      l.blocks.forEach((b, i) => block(b, `${where}.${l.id}.blocks[${i}]`));
    }
    check(Array.isArray(c.quizzes) && c.quizzes.length > 0, where, 'quizzes required');
    unique(c.quizzes.map(q => q.id), `${where}.quizzes`);
    for (const q of c.quizzes) {
      check(id.test(q.id || ''), where, 'stable quiz ID required');
      pair(q.title, q.titleBn, `${where}.${q.id}.title`);
      check(Array.isArray(q.lessonIds) && q.lessonIds.length > 0, where, 'explicit lesson coverage required');
      check(Array.isArray(q.questions), q.id, 'questions must be an array');
      if (q.attemptSize == null) {
        check([5, 10].includes(q.questions.length), q.id, 'fixed quizzes require five or ten questions');
      } else {
        check(Number.isInteger(q.attemptSize) && q.attemptSize >= 1 && q.attemptSize <= q.questions.length,
          q.id, 'questions per attempt must be a whole number from 1 through the question bank size');
        for (const field of ['questionText', 'questionBn'])
          unique(q.questions.map(question => question[field]?.trim().toLowerCase()), q.id + '.' + field);
      }
      q.questions.forEach((question, i) => {
        const qw = `${where}.${q.id}.questions[${i}]`;
        pair(question.questionText, question.questionBn, qw);
        strings(question.options, question.optionsBn, `${qw}.options`);
        check(question.options.length === 4, qw, 'four options required');
        unique(question.options, `${qw}.options`); unique(question.optionsBn, `${qw}.optionsBn`);
        check(Number.isInteger(question.answer) && question.answer >= 0 && question.answer <= 3, qw, 'answer must be 0–3');
      });
      questionCount += q.questions.length;
    }
    // Flattened coverage forbids missing, duplicated or reordered lessons across quiz groups.
    assert.deepEqual(c.quizzes.flatMap(q => q.lessonIds), c.lessons.map(l => l.id), `${where}: groups must cover every lesson exactly once, in order`);
    // The released safety baseline additionally pins reviewed outcomes in both languages to
    // the chosen answer index, catching a translated option/order drift during publication.
    if (c.id === 'common-safety' && !draftMode) {
      check(c.badge === 'safety' && c.service === 'all', where, 'Common Safety must serve all categories');
      assert.deepEqual(c.lessons.map(l => l.id), ['safe-isolation', 'safe-tools-and-earthing', 'appliance-and-worksite-safety']);
      assert.deepEqual(c.quizzes.map(q => q.id), ['safe-isolation-check', 'safe-tools-and-earthing-check', 'appliance-and-worksite-safety-check']);
      c.quizzes.forEach((q, i) => {
        assert.deepEqual(q.lessonIds, [c.lessons[i].id], `${where}: each safety lesson has its own quiz`);
        const outcomes = safetyAnswers[i];
        const reviewedCount = 2 * outcomes.length;
        check(q.questions.length >= reviewedCount, q.id, 'include the original safety questions and their reviewed variants');
        q.questions.slice(0, reviewedCount).forEach((question, n) => {
          const [en, bn] = outcomes[n % outcomes.length];
          check(en.test(question.options[question.answer]) && bn.test(question.optionsBn[question.answer]), `${q.id}.questions[${n}]`, 'answer differs from the reviewed bilingual learning outcome');
        });
      });
    }
    lessonCount += c.lessons.length; quizCount += c.quizzes.length;
  }
  console.log(`Valid ${draftMode ? 'draft' : 'published catalog'}: ${courses.length} courses, ${lessonCount} lessons, ${quizCount} quizzes, ${questionCount} questions. Bengali fields, coverage and referenced assets checked. Semantic translation/answer review remains editorial.`);
} catch (error) {
  console.error('Content validation failed: ' + error.message);
  process.exitCode = 1;
}
