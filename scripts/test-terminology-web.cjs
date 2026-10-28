/* Real display and request boundaries; fixture accounts never write to the API. */
// Requires a running web app and Playwright/browser. Check bilingual visible technician
// labels while observing canonical service keys on URLs/requests; all account data is fixture-only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const services = [
  ['Electrician', 'ইলেকট্রিশিয়ান', 'Electrician'],
  ['Fridge Mechanic', 'ফ্রিজ টেকনিশিয়ান', 'Fridge Technician'],
  ['TV Mechanic', 'টিভি টেকনিশিয়ান', 'TV Technician'],
  ['AC Mechanic', 'এসি টেকনিশিয়ান', 'AC Technician'],
];
const account = { id: '00000000-0000-0000-0000-000000000002', name: 'Terminology Test', phone: '01700000000', service: 'Fridge Mechanic', area: 'Dhaka', latitude: 23.81, longitude: 90.41, presentAddress: null, permanentAddress: null, workshopAddress: null, gender: null, dateOfBirth: null, photoUrl: null, demoVerified: true, badges: [] };
let browser, count = 0;
function check(value, label) { assert.ok(value, label); console.log('PASS ' + label); count++; }
async function language(page, lang) { if (lang === 'en') await button(page, 'ইংরেজিতে দেখুন').click(); }
// Inspect only visible body text so internal route/database names need not be migrated.
async function clean(page, label) {
  const visible = await page.locator('body').innerText();
  check(!/mechanic|মেকানিক/i.test(visible), label + ': visible wording uses technician');
}
// Browse guest choices/results, fixture provider profiles and signup service selection in both
// languages. Stop before registration so terminology coverage never writes a real account.
async function run() {
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/me', route => route.fulfill({ status: 401, json: { code: 'unauthorized' } }));
  await page.route('**/api/providers?*', route => {
    const service = new URL(route.request().url()).searchParams.get('service');
    requests.push(service);
    return route.fulfill({ json: { items: [{ id: account.id, name: 'Visible Provider', service, area: 'Dhaka', phone: account.phone, photoUrl: null, badges: [] }], hasMore: false, page: 0 } });
  });
  for (const lang of ['bn', 'en']) {
    await page.goto(web + '/choose');
    await language(page, lang);
    await page.getByText(lang === 'en' ? 'Work' : 'কাজ করুন', { exact: true }).waitFor();
    await clean(page, lang + ' choose');
    await page.getByText(lang === 'en' ? 'Find a trusted technician nearby' : 'কাছাকাছি বিশ্বস্ত টেকনিশিয়ান খুঁজে নিন', { exact: true }).waitFor();
    await clean(page, lang + ' choose');
    await page.goto(web + '/hire');
    await language(page, lang);
    for (const [key, bn, en] of services) {
      await page.getByText(lang === 'en' ? en : bn, { exact: true }).waitFor();
      check(true, lang + ' hire displays ' + key + ' through its localized label');
    }
    await clean(page, lang + ' hire');
    for (const [key, bn, en] of services) {
      await page.getByText(lang === 'en' ? en : bn, { exact: true }).click();
      await page.waitForURL('**/location?*');
      check(new URL(page.url()).searchParams.get('category') === key, lang + ' hire retains canonical route ' + key);
      await page.goto(web + '/mechanics?category=' + encodeURIComponent(key) + '&latitude=23.81&longitude=90.41');
      await language(page, lang);
      await page.getByText('Visible Provider', { exact: true }).waitFor();
      check(await page.getByText(lang === 'en' ? en : bn, { exact: true }).count() === 2, lang + ' result heading and provider use display label ' + key);
      check(requests.at(-1) === key, lang + ' provider request retains canonical service ' + key);
      await clean(page, lang + ' results ' + key);
      await page.goto(web + '/hire');
      await language(page, lang);
    }
  }
  for (const [key, bn, en] of services) for (const lang of ['bn', 'en']) {
    const provider = await browser.newPage();
    await provider.route('**/api/me', route => route.fulfill({ json: { ...account, service: key } }));
    await provider.route('**/api/me/pending-badges', route => route.fulfill({ json: [] }));
    await provider.goto(web + '/profile');
    await language(provider, lang);
    await provider.getByText(lang === 'en' ? en : bn, { exact: true }).waitFor();
    await clean(provider, lang + ' profile service ' + key);
    await provider.close();
  }
  for (const lang of ['bn', 'en']) {
    await page.goto(web + '/auth');
    await language(page, lang);
    const field = name => page.getByLabel(name, { exact: true });
    await field(lang === 'en' ? 'Full name' : 'পুরো নাম').fill('Terminology Test');
    await field(lang === 'en' ? 'Phone number' : 'ফোন নম্বর').fill('01700000000');
    await field(lang === 'en' ? 'Password' : 'পাসওয়ার্ড').fill('Terminology-password!');
    await field(lang === 'en' ? 'Confirm password' : 'পাসওয়ার্ড কনফার্ম করুন').fill('Terminology-password!');
    await button(page, lang === 'en' ? 'Continue' : 'পরবর্তী').click();
    await field(lang === 'en' ? 'Present address' : 'বর্তমান ঠিকানা').fill('Present');
    await field(lang === 'en' ? 'Permanent address' : 'স্থায়ী ঠিকানা').fill('Permanent');
    await button(page, lang === 'en' ? 'Male' : 'পুরুষ').click();
    await field(lang === 'en' ? 'Date of birth' : 'জন্মতারিখ').fill('2000-02-29');
    await button(page, lang === 'en' ? 'Continue' : 'পরবর্তী').click();
    await page.waitForURL('**/auth/service');
    for (const [key, bn, en] of services) {
      await page.getByText(lang === 'en' ? en : bn, { exact: true }).waitFor();
      check(true, lang + ' signup displays localized service ' + key);
    }
    await clean(page, lang + ' signup services');
  }
  check(errors.length === 0, 'No terminology browser runtime errors: ' + errors.join('; '));
  console.log(`\n${count} terminology checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
