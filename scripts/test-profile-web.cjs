/* Real profile UI with isolated API fixtures; never creates or changes a real account. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const output = path.resolve(__dirname, '../.local/ui-checks');
const button = (page, name) => page.getByRole('button', { name, exact: true });
let browser;
let checks = 0;
function check(value, label) { assert.ok(value, label); console.log('PASS ' + label); checks++; }
async function run() {
  fs.mkdirSync(output, { recursive: true });
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let profile = {
    id: '00000000-0000-0000-0000-000000000001', name: 'Profile Layout Test', phone: '01700000000',
    service: 'Electrician', area: 'Dhaka', latitude: 23.81, longitude: 90.41,
    photoUrl: null, demoVerified: true, badges: [],
  };
  await page.route('**/api/me', route => route.fulfill({ json: profile }));
  await page.route('**/api/courses/*', route => route.fulfill({ status: 404, json: { code: 'content_not_ready' } }));
  await page.route('**/api/me/pending-badges', route => route.fulfill({ json: [] }));
  await page.route('**/uploads/profile-fixture.png', route => route.fulfill({ path: path.resolve(__dirname, '../assets/images/logo.png') }));
  await page.goto(web + '/profile');
  await page.getByText(profile.name, { exact: true }).waitFor();
  check(await button(page, 'পুরো প্রোফাইল দেখুন').count() === 1, 'profile starts with a compact overview and an expandable full profile');
  check(await button(page, 'প্রোফাইল ও অবস্থান সম্পাদনা').count() === 0, 'account editing is hidden until full profile is opened');
  check(await page.getByTestId('profile-earned-badges').count() === 0, 'new provider never displays an unearned badge in the summary');
  check(await button(page, 'আনলক করুন').count() === 2, 'both badges start locked for a new provider');
  await button(page, 'পুরো প্রোফাইল দেখুন').click();
  check(await button(page, 'প্রোফাইল ও অবস্থান সম্পাদনা').isVisible() && await page.getByText(profile.phone, { exact: true }).isVisible(), 'full profile reveals phone and existing account controls');
  await button(page, 'প্রোফাইল সংক্ষিপ্ত করুন').click();
  check(await button(page, 'প্রোফাইল ও অবস্থান সম্পাদনা').count() === 0, 'full profile can be collapsed again');
  for (const badge of ['safety', 'fundamental']) {
    await page.getByTestId('profile-badge-' + badge).getByRole('button', { name: 'আনলক করুন', exact: true }).click();
    await page.waitForURL('**/badge-intro?badge=' + badge);
    await page.getByText('কোর্সের উপকরণ শিগগির আসছে', { exact: true }).waitFor();
    check(true, badge + ' unlock opens its real course/empty-content flow');
    await button(page, 'পেছনে যান').click();
    await button(page, 'পুরো প্রোফাইল দেখুন').waitFor();
  }
  profile = { ...profile, photoUrl: '/uploads/profile-fixture.png', badges: ['safety'] };
  await page.reload();
  await page.getByTestId('profile-earned-badges').waitFor();
  await page.waitForFunction(() => Array.from(document.querySelectorAll('img')).every(img => img.complete && img.naturalWidth > 0));
  check(await page.getByTestId('profile-earned-badges').locator('img').count() === 1, 'only the earned safety badge is shown next to the name');
  check(await page.getByTestId('profile-badge-safety').getByRole('button').count() === 0 && await button(page, 'আনলক করুন').count() === 1, 'earned badge cannot be unlocked again');
  const lockedColours = await page.getByTestId('profile-badge-fundamental').locator('img').evaluate(img => {
    const canvas = document.createElement('canvas');
    canvas.width = 91; canvas.height = 115;
    const context = canvas.getContext('2d');
    context.filter = getComputedStyle(img).filter;
    context.drawImage(img, 0, 0, 91, 115);
    return [[45, 55], [45, 85]].map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data));
  });
  check(lockedColours.every(([r, g, b, a]) => Math.abs(r - g) < 3 && Math.abs(g - b) < 3 && a > 240)
    && Math.abs(lockedColours[0][0] - lockedColours[1][0]) > 60,
    'grey locked artwork preserves the contrasting tools inside its shield: ' + JSON.stringify(lockedColours));
  for (const language of ['bn', 'en']) {
    if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
    for (const width of [390, 320, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const summary = page.getByTestId('profile-summary');
      const photo = await summary.locator('img[alt="Profile Layout Test"]').boundingBox();
      const name = await summary.getByText(profile.name, { exact: true }).boundingBox();
      check(photo.width === photo.height && name.x >= photo.x + photo.width && Math.abs(name.y - photo.y) < 10, `${language} ${width}px: square photo sits beside the name`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${language} ${width}px: profile does not overflow horizontally`);
      const sectionTitle = page.getByRole('heading', { name: language === 'bn' ? 'নির্বাচিত সেবা' : 'Selected Service', exact: true });
      check(await sectionTitle.evaluate(el => getComputedStyle(el).color === 'rgb(38, 95, 138)'), `${language} ${width}px: section headings use urmi`);
      if (language === 'bn') check(await sectionTitle.evaluate(el => getComputedStyle(el).fontFamily.includes('LiSubhaLetterpress')), 'Bengali heading uses Li Subha Letterpress');
      await page.screenshot({ path: path.join(output, `profile-${language}-${width}.png`) });
    }
  }
  check(await page.getByText(/Rating:|Completed Jobs:|4\.5 \(120\)/).count() === 0, 'profile does not invent ratings or completed jobs');
  check(await button(page, 'Change').count() === 0, 'selected service stays read-only');
  await button(page, 'View Full Profile').click();
  await button(page, 'Your badges').click();
  await page.waitForURL('**/badges');
  check(true, 'existing badge management and pending-payment entry remains reachable');
  profile = { ...profile, service: 'AC Mechanic', badges: ['fundamental', 'safety'], demoVerified: false };
  await page.goto(web + '/profile');
  await button(page, 'পুরো প্রোফাইল দেখুন').waitFor();
  check(await page.getByTestId('profile-earned-badges').locator('img').count() === 2 && await button(page, 'আনলক করুন').count() === 0, 'both earned badges show without unlock actions');
  check(await page.getByTestId('profile-selected-service').getByText('এসি মেকানিক', { exact: true }).count() === 1, 'selected service follows the real provider category');
  await button(page, 'পুরো প্রোফাইল দেখুন').click();
  check(await button(page, 'ডেমো যাচাই সম্পন্ন করুন').isVisible(), 'unverified provider can still access simulated verification');
  check(errors.length === 0, 'no browser runtime errors: ' + errors.join('; '));
  console.log(`\n${checks} profile checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
