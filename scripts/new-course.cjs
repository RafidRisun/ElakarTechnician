// Generate an unpublished schema-2 authoring starter, with paired language fields and
// deliberately unset answer indices. This writes only a local draft, not a database course.
const fs = require('node:fs');
const path = require('node:path');
const [badge, service] = process.argv.slice(2);
const services = ['all', 'Electrician', 'Fridge Mechanic', 'AC Mechanic', 'TV Mechanic'];
if (!['fundamental', 'safety'].includes(badge) || !services.includes(service)) {
  console.error('Usage: npm run course:draft -- fundamental "Electrician" (or safety "all")');
  process.exit(1);
}
// Stable lesson/group identifiers show how a quiz refers to the lessons it checks.
const draft = {
  schemaVersion: 2,
  id: 'draft-' + badge + '-' + service.toLowerCase().replaceAll(' ', '-'),
  badge, service, title: '', titleBn: '',
  lessons: [{ id: 'lesson-1', title: '', titleBn: '', blocks: [
    { type: 'heading', level: 2, text: '', textBn: '' },
    { type: 'paragraph', text: '', textBn: '' },
  ] }],
  quizzes: [{ id: 'lesson-1-check', title: '', titleBn: '', lessonIds: ['lesson-1'], attemptSize: 5,
    questions: Array.from({ length: 5 }, () => ({
      questionText: '', questionBn: '', options: ['', '', '', ''], optionsBn: ['', '', '', ''], answer: -1,
    })),
  }],
};
const folder = path.resolve(__dirname, '../.local');
fs.mkdirSync(folder, { recursive: true });
const output = path.join(folder, 'course-' + badge + '-' + service.toLowerCase().replaceAll(' ', '-') + '.json');
// Exclusive creation protects an earlier draft from being replaced by this template.
fs.writeFileSync(output, JSON.stringify(draft, null, 2) + '\n', { flag: 'wx' });
console.log('Blank draft created at ' + output);
console.log('Fill both languages and correct answers, then follow docs/course-content.md. The published catalog was not changed.');
