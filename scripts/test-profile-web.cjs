/* Real profile UI with isolated API fixtures; never creates or changes a real account. */
// Requires a running web app and Playwright/browser. The real profile routes render against
// mutable HTTP fixtures; assertions/screenshots establish UI/privacy behavior, not device layout.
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
// Follow overview/details/edit journeys with normalized writes and controlled save failures.
// This suite owns its browser; related delayed photo/map cases live in the editor suite.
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
    photoUrl: null, demoVerified: true, verificationMode: 'demo', phoneVerified: false, badges: [],
    presentAddress: 'Private present fixture', permanentAddress: 'Private permanent fixture',
    workshopAddress: null, gender: 'female', dateOfBirth: '2000-02-29',
  };
  // Record writes and optionally hold/reject them to inspect shared saving locks and retry drafts.
  const updates = [];
  let pendingWrite = null;
  let writeFailure = null;
  await page.route('**/api/me', async route => {
    if (route.request().method() === 'PUT') {
      const data = route.request().postDataJSON(); updates.push(data);
      if (pendingWrite) await pendingWrite;
      if (writeFailure) return route.fulfill({ status: writeFailure === 'session_expired' ? 401 : 503, json: { code: writeFailure } });
      profile = { ...profile, ...data };
    }
    return route.fulfill({ json: profile });
  });
  await page.route('**/api/courses/*', route => route.fulfill({ status: 404, json: { code: 'content_not_ready' } }));
  await page.route('**/api/me/pending-badges', route => route.fulfill({ json: [] }));
  await page.route('**/uploads/profile-fixture.png', route => route.fulfill({ path: path.resolve(__dirname, '../assets/images/logo.png') }));
  await page.goto(web + '/profile');
  await page.getByText(profile.name, { exact: true }).waitFor();
  check(await button(page, 'পুরো প্রোফাইল দেখুন').count() === 1, 'overview links to a separate Full Profile route');
  check(await button(page, 'প্রোফাইল এডিট করুন').count() === 1, 'overview offers direct editing');
  check(await page.getByTestId('profile-summary-badges').getByRole('img', { name: / · (Locked|লক করা)$/ }).count() === 2 && await page.getByTestId('profile-summary-badges').getByRole('img', { name: / · (Earned|অর্জিত)$/ }).count() === 0, 'new provider summary shows two locked badges without invented awards');
  check(await button(page, 'আনলক করুন').count() === 2, 'both badges start locked for a new provider');
  check(await page.getByText('Private present fixture', { exact: true }).count() === 0, 'overview never exposes private fields');
  await button(page, 'পুরো প্রোফাইল দেখুন').click();
  await page.waitForURL('**/profile/details');
  await page.getByText('Private present fixture', { exact: true }).waitFor();
  check(await page.getByText('29/02/2000', { exact: true }).isVisible(), 'Full Profile displays private calendar date');
  check(await page.getByText(profile.phone, { exact: true }).isVisible() && await page.getByRole('textbox').count() === 0, 'Full Profile is labelled and read-only');
  await button(page, 'প্রোফাইলে ফিরুন').click();
  await page.waitForURL('**/profile');
  for (const badge of ['safety', 'fundamental']) {
    await page.getByTestId('profile-badge-' + badge).getByRole('button', { name: 'আনলক করুন', exact: true }).click();
    await page.waitForURL('**/badge-intro?badge=' + badge);
    await page.getByText('কোর্সের উপকরণ শিগগির আসছে', { exact: true }).waitFor();
    check(true, badge + ' unlock opens its real course/empty-content flow');
    await button(page, 'পেছনে যান').click();
    await button(page, 'পুরো প্রোফাইল দেখুন').waitFor();
  }
  // Reload from a changed fixture response to verify earned/locked artwork and responsive layout.
  profile = { ...profile, photoUrl: '/uploads/profile-fixture.png', badges: ['safety'] };
  await page.reload();
  await page.getByTestId('profile-summary-badges').waitFor();
  await page.waitForFunction(() => Array.from(document.querySelectorAll('img')).every(img => img.complete && img.naturalWidth > 0));
  check(await page.getByTestId('profile-summary-badges').getByRole('img', { name: / · (Earned|অর্জিত)$/ }).count() === 1 && await page.getByTestId('profile-summary-badges').getByRole('img', { name: / · (Locked|লক করা)$/ }).count() === 1, 'summary distinguishes earned safety and locked fundamental badges');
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
      const sectionTitle = page.getByRole('heading', { name: language === 'bn' ? 'নির্বাচিত সার্ভিস' : 'Selected Service', exact: true });
      check(await sectionTitle.evaluate(el => getComputedStyle(el).color === 'rgb(38, 95, 138)'), `${language} ${width}px: section headings use urmi`);
      if (language === 'bn') check(await sectionTitle.evaluate(el => getComputedStyle(el).fontFamily.includes('LiSubhaLetterpress')), 'Bengali heading uses Li Subha Letterpress');
      await page.screenshot({ path: path.join(output, `profile-${language}-${width}.png`) });
    }
  }
  check(await page.getByText(/Rating:|Completed Jobs:|4\.5 \(120\)/).count() === 0, 'profile does not invent ratings or completed jobs');
  check(await button(page, 'Change').count() === 0, 'selected service stays read-only');
  await button(page, 'View Full Profile').click();
  await page.waitForURL('**/profile/details');
  await page.getByRole('heading', { name: 'Full Profile', exact: true }).waitFor();
  await button(page, 'Edit Profile').click();
  await page.waitForURL('**/profile/edit');
  // Cancel must issue no write; valid Save normalizes fields and later reloads from server data.
  await page.getByLabel('Full name', { exact: true }).fill('Discard this edit');
  await page.getByLabel('Approximate area', { exact: true }).fill('Discard area');
  await button(page, 'Cancel').click();
  await page.waitForURL('**/profile/details');
  check(await page.getByText('Discard this edit', { exact: true }).count() === 0 && updates.length === 0, 'Cancel discards unsaved text without issuing a write');
  await button(page, 'Edit Profile').click();
  check(await page.getByLabel('Workshop address (optional)', { exact: true }).inputValue() === '', 'null workshop is an empty editable field');
  check(await page.getByLabel('Date of birth', { exact: true }).inputValue() === '2000-02-29', 'picker reopens with saved leap-day DOB');
  await page.getByLabel('Date of birth', { exact: true }).fill('2999-01-01');
  await button(page, 'Save changes').click();
  await page.getByRole('alert').waitFor();
  check(updates.length === 0, 'future birth date cannot issue a profile write');
  await page.getByLabel('Present address', { exact: true }).fill('  Edited private address  ');
  await page.getByLabel('Workshop address (optional)', { exact: true }).fill('  Private workshop fixture  ');
  await page.getByLabel('Date of birth', { exact: true }).fill('2001-03-01');
  await button(page, 'Other').click(); await button(page, 'Save changes').click();
  await page.waitForURL('**/profile/details');
  await page.getByText('Profile saved', { exact: true }).waitFor();
  check(updates.length === 1 && updates[0].presentAddress === 'Edited private address' && updates[0].workshopAddress === 'Private workshop fixture' && updates[0].gender === 'other' && updates[0].dateOfBirth === '2001-03-01', 'profile edit normalizes private details and calendar date');
  await button(page, 'Edit Profile').click();
  await page.getByLabel('Workshop address (optional)', { exact: true }).fill('   ');
  await button(page, 'Save changes').click(); await page.getByText('Profile saved', { exact: true }).waitFor();
  check(updates.at(-1).workshopAddress === null, 'clearing workshop saves null');
  await page.reload();
  await page.getByText('Edited private address', { exact: true }).waitFor();
  check(await page.getByText('01/03/2001', { exact: true }).isVisible(), 'private details rehydrate from saved response after reload');
  await button(page, 'ইংরেজিতে দেখুন').click();
  await button(page, 'Back to profile').click();
  await page.getByTestId('profile-badge-fundamental').getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.waitForURL('**/badge-intro?badge=fundamental');
  check(true, 'badge course entry remains reachable directly from the profile');
  // Legacy providers may lack newly collected private details; read/edit must handle them safely.
  profile = { ...profile, service: 'AC Mechanic', badges: ['fundamental', 'safety'], demoVerified: false,
    presentAddress: undefined, permanentAddress: null, workshopAddress: undefined, gender: null, dateOfBirth: null };
  await page.goto(web + '/profile');
  await button(page, 'পুরো প্রোফাইল দেখুন').waitFor();
  check(await page.getByTestId('profile-summary-badges').getByRole('img', { name: / · (Earned|অর্জিত)$/ }).count() === 2 && await button(page, 'আনলক করুন').count() === 0, 'both earned badges show without unlock actions');
  check(await page.getByTestId('profile-selected-service').getByText('এসি টেকনিশিয়ান', { exact: true }).count() === 1, 'selected service follows the real provider category');
  check(await button(page, 'ডেমো যাচাই শেষ করুন').isVisible(), 'unverified provider can still access simulated verification');
  await button(page, 'পুরো প্রোফাইল দেখুন').click();
  await page.waitForURL('**/profile/details');
  await page.getByText('দেওয়া হয়নি', { exact: true }).first().waitFor();
  check(await page.getByText('দেওয়া হয়নি', { exact: true }).count() === 5, 'legacy profile handles null and missing private fields');
  await button(page, 'প্রোফাইল এডিট করুন').click();
  await page.getByLabel('বর্তমান ঠিকানা', { exact: true }).fill('নতুন বর্তমান ঠিকানা');
  await page.getByLabel('স্থায়ী ঠিকানা', { exact: true }).fill('নতুন স্থায়ী ঠিকানা');
  await page.getByLabel('জন্মতারিখ', { exact: true }).fill('2000-02-29');
  await button(page, 'পুরুষ').click();
  await page.screenshot({ path: path.join(output, 'profile-private-edit-bn.png') });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Bengali private editing fits the viewport');
  await button(page, 'সেভ করুন').click(); await page.getByText('প্রোফাইল সেভ হয়েছে', { exact: true }).waitFor();
  check(updates.at(-1).dateOfBirth === '2000-02-29' && updates.at(-1).permanentAddress === 'নতুন স্থায়ী ঠিকানা', 'Bengali legacy profile can fill and save missing details');
  // Browser Back can bypass native removal guards. The underlying stack must stay locked.
  await button(page, 'প্রোফাইলে ফিরুন').click();
  await button(page, 'ইংরেজিতে দেখুন').click();
  await button(page, 'View Full Profile').click();
  await page.waitForURL('**/profile/details');
  await page.getByRole('heading', { name: 'Full Profile', exact: true }).waitFor();
  await button(page, 'Edit Profile').click();
  await page.getByLabel('Full name', { exact: true }).fill('Delayed saved profile');
  let release;
  pendingWrite = new Promise(resolve => { release = resolve; });
  const beforeRace = updates.length;
  const submitted = page.waitForRequest(request => request.url().endsWith('/api/me') && request.method() === 'PUT');
  await button(page, 'Save changes').click();
  await submitted;
  await page.goBack();
  await page.waitForURL('**/profile/details');
  check(await button(page, 'Edit Profile').isDisabled(), 'browser Back during save cannot enable a second editor');
  await page.goBack();
  await page.waitForURL('**/profile');
  check(await button(page, 'Edit Profile').isDisabled() && await button(page, 'Complete demo verification').isDisabled() && await button(page, 'Sign out').isDisabled(), 'all overview writes share the pending save lock');
  check(updates.length === beforeRace + 1, 'one save issues exactly one write while browsing Back');
  release(); pendingWrite = null;
  await page.waitForURL('**/profile/details');
  await page.getByText('Delayed saved profile', { exact: true }).filter({ visible: true }).waitFor();
  check(await page.getByText('Profile saved', { exact: true }).isVisible(), 'delayed save updates context and returns to Full Profile');
  await button(page, 'Edit Profile').click();
  await page.getByLabel('Full name', { exact: true }).fill('Retry preserved profile');
  writeFailure = 'service_unavailable';
  await button(page, 'Save changes').click();
  await page.getByRole('alert').waitFor();
  check(page.url().endsWith('/profile/edit') && await page.getByLabel('Full name', { exact: true }).inputValue() === 'Retry preserved profile', 'failed save retains the editor and draft for retry');
  await page.goBack();
  await page.waitForURL('**/profile/details');
  await button(page, 'Edit Profile').click();
  await page.waitForURL('**/profile/edit');
  check(await page.getByLabel('Full name', { exact: true }).inputValue() === 'Retry preserved profile', 'failed draft also survives Back and reopening the editor');
  writeFailure = null;
  await button(page, 'Save changes').click();
  await page.waitForURL('**/profile/details');
  await page.getByText('Retry preserved profile', { exact: true }).filter({ visible: true }).waitFor();
  await page.goBack();
  await page.waitForURL('**/profile');
  check(true, 'Save dismisses the editor and existing details without duplicate history');
  // A direct edit link has no preceding profile route; Cancel still reaches details.
  profile = { ...profile, photoUrl: null };
  await page.goto(web + '/profile/edit');
  await page.getByLabel('পুরো নাম', { exact: true }).fill('Discard direct entry');
  await button(page, 'বাতিল').click();
  await page.waitForURL('**/profile/details');
  check(await page.getByText('Discard direct entry', { exact: true }).count() === 0, 'direct-entry Cancel discards the draft and falls back to Full Profile');
  for (const language of ['bn', 'en']) {
    if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.getByText('নতুন বর্তমান ঠিকানা', { exact: true }).waitFor();
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${language} ${width}px: Full Profile fits the viewport`);
      await page.screenshot({ path: path.join(output, `profile-details-${language}-${width}.png`) });
      await button(page, language === 'bn' ? 'প্রোফাইল এডিট করুন' : 'Edit Profile').click();
      await page.waitForURL('**/profile/edit');
      await page.getByLabel(language === 'bn' ? 'পুরো নাম' : 'Full name', { exact: true }).waitFor();
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${language} ${width}px: Edit Profile fits the viewport`);
      await page.screenshot({ path: path.join(output, `profile-edit-${language}-${width}.png`) });
      await button(page, language === 'bn' ? 'বাতিল' : 'Cancel').click();
      await page.waitForURL('**/profile/details');
    }
  }
  await button(page, 'বাংলায় দেখুন').click();
  await page.setViewportSize({ width: 390, height: 844 });
  // Deferred photo-save races and Cancel are covered by test-profile-editor-web.cjs.
  // Restore/guest/expiry gates cover every owner route without any private flashes.
  for (const pathname of ['/profile', '/profile/details', '/profile/edit', '/profile/location']) {
    const guest = await browser.newPage();
    let restored;
    const restore = new Promise(resolve => { restored = resolve; });
    await guest.route('**/api/me', async route => { await restore; return route.fulfill({ status: 401, json: { code: 'session_expired' } }); });
    await guest.goto(web + pathname);
    await guest.getByText('লোড হচ্ছে…', { exact: true }).waitFor();
    check(await guest.getByText(profile.name, { exact: true }).count() === 0 && await guest.getByRole('textbox').count() === 0, pathname + ' waits for session restore without owner fields');
    restored();
    await button(guest, 'সাইন ইন').waitFor();
    check(await guest.getByText('নতুন বর্তমান ঠিকানা', { exact: true }).count() === 0, pathname + ' gates unauthenticated direct entry');
    await guest.close();
  }
  await page.goto(web + '/profile/edit');
  await page.getByLabel('পুরো নাম', { exact: true }).waitFor();
  writeFailure = 'session_expired';
  await button(page, 'সেভ করুন').click();
  await button(page, 'সাইন ইন').waitFor();
  check(await page.getByRole('textbox').count() === 0 && await page.getByText('নতুন বর্তমান ঠিকানা', { exact: true }).count() === 0, 'expired write clears all private profile content');
  check(errors.length === 0, 'no browser runtime errors: ' + errors.join('; '));
  console.log(`\n${checks} profile checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
