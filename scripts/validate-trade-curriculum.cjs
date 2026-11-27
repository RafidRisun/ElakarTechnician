// Release coverage complements the generic bilingual/schema/asset validator.
// Read-only release gate: compare catalog lesson/group/image coverage with the reviewed
// publication manifest and original diagram hashes, then run the general content validator.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const catalogPath = path.resolve(process.argv[2] || path.join(root, 'backend/ElakarTechnician.Api/Content/courses.json'));
try {
  const courses = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  for (const course of courses) {
    for (const group of course.quizzes) {
      assert.ok(group.attemptSize != null, `${group.id}: randomized quiz required for the bundled curriculum`);
      for (const field of ['questionText', 'questionBn']) {
        const prompts = group.questions.map(q => q[field].trim().toLowerCase());
        assert.equal(new Set(prompts).size, prompts.length, `${group.id}: duplicate ${field}`);
      }
    }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'docs/course-publication-manifest.json'), 'utf8'));
  let lessons=0, groups=0, questions=0, images=0;
  // Byte hashes catch repackaged/replaced diagrams even when paths and dimensions still match.
  for (const asset of manifest.assets) {
    const bytes=fs.readFileSync(path.join(root,'backend/ElakarTechnician.Api/wwwroot',asset.src));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.packagedSha256,`${asset.src}: reviewed original diagram bytes`);
  }
  for (const expected of manifest.courses) {
    const course=courses.find(c=>c.id===expected.id);
    assert.ok(course, `missing published course ${expected.id}`);
    assert.equal(course.service,expected.service);
    assert.equal(course.badge,'fundamental');
    assert.equal(course.lessons.length,expected.lessons.length,`${course.id}: lesson coverage`);
    assert.equal(course.quizzes.length,expected.groups.length,`${course.id}: quiz group coverage`);
    for(const [index,lesson]of course.lessons.entries()){
      const actual=lesson.blocks.filter(b=>b.type==='image').map(b=>b.src).sort();
      assert.deepEqual(actual,[...expected.lessons[index].images].sort(),`${course.id}: lesson ${index+1} diagrams`);
      images+=actual.length;
      assert.ok(lesson.blocks.some(b=>b.type==='paragraph')&&lesson.blocks.some(b=>b.type==='heading'),`${course.id}: complete readable lesson blocks`);
    }
    // Source lesson ranges preserve intentional combined quizzes and supplied question counts.
    for(const [index,quiz]of course.quizzes.entries()){
      const required=expected.groups[index];
      assert.deepEqual(quiz.lessonIds,required.lessons.map(n=>course.lessons[n-1].id),`${course.id}: source combined group ${index+1}`);
      assert.ok(quiz.questions.length >= 2 * required.questions, `${course.id}: include one reviewed variant per source question`);
      questions+=quiz.questions.length;
    }
    assert.ok(!/\b(?:TODO|lorem ipsum|placeholder)\b/i.test(JSON.stringify(course)),`${course.id}: unfinished content`);
    lessons+=course.lessons.length;groups+=course.quizzes.length;
  }
  execFileSync(process.execPath,[path.join(__dirname,'validate-course-content.cjs'),catalogPath],{stdio:'inherit'});
  console.log(`Trade release complete: ${lessons} lessons, ${groups} groups, ${questions} bank questions, ${images} original diagrams. Common Safety retained.`);
}catch(error){console.error('Trade release validation failed: '+error.message);process.exitCode=1;}
