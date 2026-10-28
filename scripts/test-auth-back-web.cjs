/* Reproduce real login history without creating or modifying database accounts. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const copy = {
  bn: { work: 'কাজ করুন', next: 'পরবর্তী', start: 'শুরু করুন', signin: 'সাইন ইন', phone: 'ফোন নম্বর', password: 'পাসওয়ার্ড', back: 'পেছনে যান' },
  en: { work: 'Work', next: 'Next', start: 'Get started', signin: 'Sign in', phone: 'Phone number', password: 'Password', back: 'Go back' },
};
const account = {
  id: '00000000-0000-0000-0000-000000000001', name: 'Navigation Test',
  phone: '01700000000', service: 'Electrician', area: 'Dhaka',
  latitude: 23.81, longitude: 90.41, presentAddress: null,
  permanentAddress: null, workshopAddress: null, gender: null,
  dateOfBirth: null, photoUrl: null, demoVerified: true, badges: [],
};
let checks = 0;
function check(value, label) { assert.ok(value, label); checks++; console.log('PASS ' + label); }
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function loginBack(browser, language, backKind, entry) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.setDefaultNavigationTimeout(90000);
    let signedIn = false;
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/me', route => route.fulfill(signedIn
      ? { json: account }
      : { status: 401, json: { code: 'session_expired' } }));
    await page.route('**/api/auth/login', route => {
      signedIn = true;
      return route.fulfill({ json: { token: null, profile: account } });
    });
    await page.route('**/api/me/pending-badges', route => route.fulfill({ json: [] }));
    const c = copy[language];
    await page.goto(web + (entry === 'onboarding' ? '/choose' : '/auth'));
    if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
    if (entry === 'onboarding') {
      await button(page, c.work).click(); await page.waitForURL('**/work');
      await button(page, c.next).click(); await page.waitForURL('**/work/nearby');
      await button(page, c.next).click(); await page.waitForURL('**/work/badges');
      await button(page, c.start).click(); await page.waitForURL('**/auth');
    }
    await page.getByRole('tab', { name: c.signin, exact: true }).click();
    await page.getByLabel(c.phone, { exact: true }).fill(account.phone);
    await page.getByLabel(c.password, { exact: true }).fill('Navigation-test-password!');
    await button(page, c.signin).click();
    await page.waitForURL('**/profile');
    await page.getByText(account.name, { exact: true }).waitFor();
    if (backKind === 'app') await button(page, c.back).click();
    else await page.goBack();
    // A single Back must leave the provider overview, not reopen an intro which
    // immediately redirects to the same overview. Waiting for Choose catches that loop.
    await page.waitForURL('**/choose', { timeout: 5000 });
    check(await button(page, c.work).isVisible(), `${language} ${entry}: ${backKind} Back reaches the choice screen`);
    check(await page.getByTestId('onboarding-title').count() === 0, 'Back exposes no onboarding content');
    await button(page, c.work).click(); await page.waitForURL('**/profile');
    await page.getByText(account.name, { exact: true }).waitFor();
    check(true, 'Work reopens the existing session directly');
    check(errors.length === 0, 'No browser runtime errors: ' + errors.join('; '));
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  try {
    for (const language of ['bn', 'en']) {
      for (const backKind of ['app', 'browser']) {
        for (const entry of ['onboarding', 'direct']) await loginBack(browser, language, backKind, entry);
      }
    }
    console.log(`\n${checks} authentication Back checks passed.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
