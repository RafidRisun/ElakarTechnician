/* HTTP fixtures only: no persistent accounts, progress, or payments are changed. */
// Requires the served web app and Playwright/browser. Reuse the modular-learning harness
// to check actual bilingual DOM/layout, hub navigation and cache updates with isolated data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const harness = require('./test-modular-learning-web.cjs');
const { fixture, setup, answer, copy, button } = harness;
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8082';
const output = path.resolve(__dirname, '../.local/module-progress/ui');
let checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; console.log('PASS ' + label); };
const texts = language => ({ ...copy[language],
  done: language === 'en' ? 'Done' : 'শেষ',
  back: language === 'en' ? 'Go back' : 'পেছনে যান',
});
// Assert both the hub route and localized progress label after each completed step.
async function hub(page, percent, language) {
  await page.waitForURL('**/badge-intro?badge=fundamental');
  const value = language === 'bn' ? String(percent).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : String(percent);
  await page.getByText(language === 'bn' ? `${value}% শেষ` : `Progress (${value}%)`, { exact: true }).waitFor();
}
async function openNext(page) { await page.getByTestId('module-next-step').click(); }
async function completeLesson(page, c, percent, language) {
  await button(page, c.complete).click();
  await hub(page, percent, language);
}
// Follow failure/reread, intermediate passes, the combined group, final qualification and
// recoverable simulated payment. Percentages reflect four lessons plus three equally weighted quizzes.
async function journey(language) {
  const c = texts(language), { page, context, state } = await setup(fixture(), '/profile', language);
  fs.mkdirSync(output, { recursive: true });
  try {
    await page.getByTestId('profile-badge-fundamental').getByRole('button').click();
    await hub(page, 0, language);
    await button(page, language === 'en' ? 'Start Lesson 1' : 'অধ্যায় ১ শুরু করুন').waitFor();
    check(await page.locator('img[src*="/logo."]').count() === 0, language + ': module top bar has no app logo');
    await page.getByText(language === 'en' ? '4 Lessons' : '৪টি অধ্যায়', { exact: true }).waitFor();
    await page.getByText(language === 'en' ? '3 Quizzes' : '৩টি কুইজ', { exact: true }).waitFor();
    check(true, language + ': module derives actual lesson and combined quiz counts');
    check(await page.getByTestId('module-quiz-2').getAttribute('aria-label') === (language === 'en' ? 'Quiz 2 · Pending' : 'কুইজ ২ · বাকি'), language + ': unpassed combined quiz stays pending');
    await page.getByText(language === 'en' ? 'Lessons 2–3' : 'অধ্যায় ২–৩', { exact: true }).waitFor();
    await page.screenshot({ path: path.join(output, `module-${language}-zero-mobile.png`), fullPage: true });
    await openNext(page, c);
    await page.getByText(language === 'en' ? 'Read this fixture carefully.' : 'এই পরীক্ষার পাঠটি মনোযোগ দিয়ে পড়ুন।', { exact: true }).waitFor();
    await page.getByRole('heading', { name: language === 'en' ? 'Read the diagram' : 'চিত্রটি পড়ুন', level: 2 }).waitFor();
    const image = page.getByRole('img', { name: language === 'en' ? 'Fixture diagram' : 'পরীক্ষার চিত্র', exact: true });
    const geometry = await image.boundingBox();
    check(geometry && Math.abs(geometry.width / geometry.height - 2) < .01, language + ': reader retains original image aspect ratio');
    const table = page.getByTestId('lesson-table');
    check(await table.evaluate(el => el.scrollWidth > el.clientWidth), language + ': wide lesson tables scroll within phone width');
    const header = await table.getByText(language === 'en' ? 'Component' : 'উপাদান', { exact: true }).boundingBox();
    const row = await table.getByText(language === 'en' ? 'Switch' : 'সুইচ', { exact: true }).boundingBox();
    check(header.x === row.x && header.width === row.width, language + ': table headers and cells stay aligned');
    await completeLesson(page, c, 14, language);
    await button(page, language === 'en' ? 'Start Quiz 1' : 'কুইজ ১ শুরু করুন').waitFor();
    check(await page.getByTestId('module-lesson-1').getAttribute('aria-label') === (language === 'en' ? 'Lesson 1 · Completed' : 'অধ্যায় ১ · সম্পন্ন'), language + ': reviewed lesson receives completed status');
    await openNext(page, c);
    await page.getByText(language === 'en' ? 'Question 1 of 5' : 'প্রশ্ন ১ / ৫', { exact: true }).waitFor();
    await button(page, c.zero).click(); await button(page, c.language).click();
    check(await button(page, language === 'en' ? copy.bn.next : copy.en.next).isEnabled(), language + ': changing language preserves quiz answer');
    await button(page, language === 'en' ? 'ইংরেজিতে দেখুন' : 'বাংলায় দেখুন').click();
    await answer(page, c, 5, 3);
    await page.getByText(c.failed, { exact: true }).waitFor();
    check(await button(page, c.pay).count() === 0, language + ': failed quiz offers no payment');
    await button(page, c.review).click(); await hub(page, 0, language);
    check(true, language + ': failure returns to module with server reread reset');
    await openNext(page, c); await completeLesson(page, c, 14, language); await openNext(page, c);
    await answer(page, c, 5, 4, true);
    await page.getByText(language === 'en' ? '4/5' : '৪/৫', { exact: true }).waitFor();
    check(state.posts.filter(p => p.path.endsWith('/quizzes/first')).length === 2, language + ': duplicate finish cannot submit a second attempt');
    check(await button(page, c.pay).count() === 0, language + ': intermediate pass offers only Done');
    await button(page, c.done).click(); await hub(page, 29, language);
    await button(page, language === 'en' ? 'Start Lesson 2' : 'অধ্যায় ২ শুরু করুন').waitFor();
    await page.screenshot({ path: path.join(output, `module-${language}-partial-mobile.png`), fullPage: true });
    // Reload forces a fresh app instance to derive progress from the fixture API state.
    await page.reload(); if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
    await hub(page, 29, language);
    check(true, language + ': module progress survives reload');
    await openNext(page, c); await completeLesson(page, c, 43, language);
    await button(page, language === 'en' ? 'Start Lesson 3' : 'অধ্যায় ৩ শুরু করুন').waitFor();
    await openNext(page, c);
    await page.getByText(language === 'en' ? 'Lesson 3 of 4' : 'পাঠ ৩ / ৪', { exact: true }).waitFor();
    check(await button(page, c.start).count() === 0, language + ': combined group continues to lesson 3 before quiz');
    await completeLesson(page, c, 57, language);
    await button(page, language === 'en' ? 'Start Quiz 2' : 'কুইজ ২ শুরু করুন').waitFor();
    check(true, language + ': button names the actual next lesson or combined quiz');
    const postCount = state.posts.length;
    await page.reload(); if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
    await openNext(page, c);
    await page.getByText(language === 'en' ? 'Question 1 of 10' : 'প্রশ্ন ১ / ১০', { exact: true }).waitFor();
    check(state.posts.length === postCount, language + ': Continue at combined boundary opens quiz without repeated lesson writes');
    check(await button(page, c.next).isDisabled(), language + ': next group starts without old answers');
    await answer(page, c, 10, 8); await button(page, c.done).waitFor();
    await page.goBack(); await hub(page, 71, language);
    check(true, language + ': browser Back after passed quiz returns to module instead of lesson');
    await openNext(page, c); await completeLesson(page, c, 86, language); await openNext(page, c);
    await answer(page, c, 5, 4); await button(page, c.done).waitFor();
    check(await button(page, c.pay).count() === 0, language + ': final quiz pass also has Done before payment');
    await button(page, c.back).first().click(); await hub(page, 100, language);
    check(true, language + ': header Back after final quiz reaches 100% module');
    check(state.posts.every(p => !p.path.includes('/courses/') || (p.path.includes('/lessons/') ? p.search === '?revision=revision-one' : p.body.revision === 'revision-one')), language + ': lesson and quiz writes retain exact content revision');
    await page.screenshot({ path: path.join(output, `module-${language}-complete-mobile.png`), fullPage: true });
    await openNext(page, c); await button(page, c.pay).waitFor();
    check(new URL(page.url()).searchParams.get('payment') === '1', language + ': complete module opens explicit qualifying payment');
    await button(page, c.later).click(); await hub(page, 100, language);
    await button(page, c.back).click(); await page.waitForURL('**/profile');
    await page.getByRole('button', { name: language === 'en' ? /Complete pending badge/ : /ব্যাজের পেমেন্টে যান/ }).click();
    await button(page, c.pay).evaluate(el => { el.click(); el.click(); });
    await page.getByText(language === 'en' ? 'Badge earned' : 'আপনি ব্যাজ পেয়েছেন', { exact: true }).waitFor();
    check(state.payments === 1, language + ': pending profile recovery and duplicate payment guard remain usable');
    await button(page, c.done).click(); await hub(page, 100, language);
    await page.getByText(language === 'en' ? 'FUNDAMENTAL BADGE EARNED!' : 'প্রাথমিক দক্ষতা ব্যাজ আনলক হয়েছে!', { exact: true }).waitFor();
    await button(page, c.done).click(); await page.waitForURL('**/profile');
    await page.getByTestId('profile-badge-fundamental').getByRole('button', { name: language === 'en' ? 'View module' : 'মডিউল দেখুন', exact: true }).click();
    await hub(page, 100, language);
    check(true, language + ': earned badge remains available through View module');
    check(!state.errors.length, language + ': no browser runtime errors');
  } finally { await context.close(); }
}

// Independent fixtures cover Safety counts, revision changes, viewport fit, load/expiry states,
// unavailable payment eligibility and legacy pending-attempt compatibility.
async function states() {
  const safety = fixture(); safety.badge = 'safety'; safety.lessons = safety.lessons.slice(0, 3); safety.lessonCount = 3;
  safety.completed = 2; safety.passedQuizIds = ['first'];
  safety.quizzes.forEach((quiz, index) => { quiz.lessonIds = [safety.lessons[index].id]; });
  const safetyScreen = await setup(safety, '/badge-intro?badge=safety');
  try {
    await safetyScreen.page.getByText('UNLOCK SAFETY BADGE!', { exact: true }).waitFor();
    await safetyScreen.page.getByText('Progress (50%)', { exact: true }).waitFor();
    await safetyScreen.page.getByText('3 Lessons', { exact: true }).waitFor();
    check(await safetyScreen.page.getByRole('progressbar').getAttribute('aria-valuenow') === '50', 'Safety uses its actual three lessons/three quizzes and accessible percentage');
    await safetyScreen.page.screenshot({ path: path.join(output, 'module-safety-en-mobile.png'), fullPage: true });
    await button(safetyScreen.page, 'বাংলায় দেখুন').click();
    await safetyScreen.page.getByText('প্রাথমিক নিরাপত্তা ব্যাজ আনলক করুন!', { exact: true }).waitFor();
    await safetyScreen.page.getByText('৫০% শেষ', { exact: true }).waitFor();
    await safetyScreen.page.screenshot({ path: path.join(output, 'module-safety-bn-mobile.png'), fullPage: true });
    check(true, 'Safety module reference layout and checklist translate into Bengali');
  } finally { await safetyScreen.context.close(); }

  const course = fixture(); course.completed = 3; course.passedQuizIds = ['first'];
  const s = await setup(course, '/profile');
  try {
    s.state.profile.badges = ['fundamental'];
    await s.page.getByTestId('profile-badge-fundamental').getByRole('button').click();
    await hub(s.page, 57, 'en');
    check(true, 'existing earned badge never completes unreviewed steps in a new course revision');
    s.state.course.revision = 'next-revision'; s.state.course.completed = 0; s.state.course.passedQuizIds = [];
    await s.page.reload(); await button(s.page, 'ইংরেজিতে দেখুন').click(); await hub(s.page, 0, 'en');
    check(true, 'current revision progress refreshes from API');
    await s.page.setViewportSize({ width: 320, height: 640 });
    check(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'module fits narrow 320px viewport');
    await s.page.screenshot({ path: path.join(output, 'module-en-narrow.png'), fullPage: true });
    await s.page.setViewportSize({ width: 1280, height: 900 });
    const bar = await s.page.getByRole('progressbar').boundingBox();
    check(bar.width < 400 && bar.x > 400, 'desktop keeps module content centered at phone-like width');
    await s.page.screenshot({ path: path.join(output, 'module-en-desktop.png'), fullPage: true });
    s.state.getError = 'service_unavailable'; await s.page.reload(); await button(s.page, 'ইংরেজিতে দেখুন').click();
    await s.page.getByRole('alert').waitFor(); s.state.getError = null;
    await button(s.page, 'Try again').click(); await hub(s.page, 0, 'en');
    check(true, 'module course error recovers through Retry');
    s.state.getError = 'session_expired'; await s.page.reload(); await button(s.page, 'ইংরেজিতে দেখুন').click();
    await button(s.page, 'Sign in').waitFor();
    check(await s.page.getByTestId('module-progress').count() === 0, 'expired session hides module progress');
  } finally { await s.context.close(); }

  // Full learning progress alone cannot invent a payable attempt when pending status fails.
  const full = fixture(); full.completed = 4; full.passedQuizIds = ['first', 'combined', 'last'];
  const pending = await setup(full, '/profile');
  try {
    pending.state.attempts.final = { id: 'final', badge: 'fundamental', score: 5, total: 5, passed: true, qualifiesBadge: true, paid: false, priceBdt: 200 };
    pending.state.pendingGetError = 'service_unavailable';
    await pending.page.getByTestId('profile-badge-fundamental').getByRole('button').click(); await hub(pending.page, 100, 'en');
    await pending.page.getByRole('alert').waitFor();
    check(await pending.page.getByTestId('module-next-step').isDisabled(), 'pending status error never invents payment eligibility');
    pending.state.pendingGetError = null; await button(pending.page, 'Try again').click();
    await pending.page.getByTestId('module-next-step').click(); await button(pending.page, copy.en.pay).waitFor();
    check(true, 'pending status retry restores qualifying payment');
  } finally { await pending.context.close(); }

  const legacy = fixture(); legacy.schemaVersion = 1; legacy.quizzes = []; legacy.questions = fixture().quizzes[0].questions; legacy.completed = 0;
  const old = await setup(legacy, '/profile');
  try {
    old.state.attempts.old = { id: 'old', badge: 'fundamental', score: 8, passed: true, paid: false, priceBdt: 200 };
    await old.page.getByTestId('profile-badge-fundamental').getByRole('button').click(); await hub(old.page, 100, 'en');
    await old.page.getByTestId('module-next-step').click(); await old.page.getByText('8/10', { exact: true }).waitFor();
    await button(old.page, copy.en.pay).waitFor(); check(true, 'legacy pending attempt retains total/qualification fallback and module credit');
  } finally { await old.context.close(); }
}

// The focused runner owns the browser and lends it to the imported harness for all contexts.
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  harness.setBrowser(browser);
  try {
    if (!process.argv.includes('--states')) for (const language of ['en', 'bn']) await journey(language);
    await states();
    await harness.rapidNavigation();
    for (const language of ['en', 'bn']) await harness.loadingRecovery(language);
    console.log(checks + ' module browser checks passed, plus quiz controls and reader recovery');
  } finally { await browser.close(); }
}
if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { journey, texts, hub, states, run };
