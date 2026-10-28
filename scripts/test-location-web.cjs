/* Real browser UI with deterministic external place responses; no account writes. */
// Requires a running web app and Playwright/browser. Real Leaflet/iframe/navigation behavior
// runs with intercepted place/provider responses; no provider records are created or edited.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const output = path.resolve(__dirname, '../.local/ui-checks');
const button = (page, name) => page.getByRole('button', { name, exact: true });
let browser;
let checks = 0;
function check(value, message) { assert.ok(value, message); console.log('PASS ' + message); checks++; }
// Geometry checks establish map/panel/action fit and corner styling for each browser viewport.
// Screenshots supplement assertions; physical-device safe areas require separate verification.
async function layout(page, width, height, language) {
  await page.setViewportSize({ width, height });
  await page.frameLocator('iframe').locator('.pin').waitFor({ state: 'visible' });
  await page.frameLocator('iframe').getByRole('link', { name: 'OpenStreetMap', exact: true }).waitFor();
  const map = await page.locator('iframe').boundingBox();
  const screen = await page.getByTestId('location-screen').boundingBox();
  const panel = await page.getByTestId('location-search-panel').boundingBox();
  const action = await button(page, language === 'bn' ? 'ইলেকট্রিশিয়ান সার্চ করুন' : 'Search Electrician').boundingBox();
  check(Math.abs(map.width - width) < 2 && Math.abs(map.height - screen.height) < 2, `${language} map fills ${width}×${height} screen beneath fixed navigation`);
  check(panel.y >= map.y && action.y > panel.y + panel.height && action.y + action.height <= height, `${language} panel and bottom action fit without overlap`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), `${language} location screen does not overflow`);
  check(await page.getByTestId('location-screen').evaluate(root => Array.from(root.querySelectorAll('[role="button"],input')).every(el => parseFloat(getComputedStyle(el).borderTopLeftRadius) === 0)), `${language} controls have sharp edges`);
  const languageRadius = await button(page, language === 'bn' ? 'ইংরেজিতে দেখুন' : 'বাংলায় দেখুন').evaluate(el => getComputedStyle(el).borderRadius);
  const pin = await page.frameLocator('iframe').locator('.pin').evaluate(el => {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return { radius: style.borderRadius, width: box.width, height: box.height };
  });
  check(parseFloat(languageRadius) > 0 && pin.radius === '50%' && pin.width === pin.height,
    `${language} language button is rounded and map pin is circular (button: ${languageRadius}, pin: ${pin.radius})`);
  await page.screenshot({ path: path.join(output, `location-${language}-${width}.png`) });
}
// Cover category labels, explicit-only search submission, request ordering, empty/failure
// feedback, manual selection after GPS denial, successful GPS and invalid route coordinates.
async function run() {
  fs.mkdirSync(output, { recursive: true });
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  const requests = [];
  const providerQueries = [];
  let releaseStale;
  page.on('pageerror', error => errors.push(error.message));
  // Mock only external/API data, keeping the hook, requests, map bridge and navigation real.
  await page.route('**/api/places/suggest?*', async route => {
    const url = new URL(route.request().url());
    const q = url.searchParams.get('q');
    requests.push({ q, language: url.searchParams.get('language') });
    if (q === 'Old place') await new Promise(resolve => { releaseStale = resolve; });
    await route.fulfill({ status: q === 'Failure' ? 503 : 200, contentType: 'application/json', body: JSON.stringify(
      q === 'Failure' ? { code: 'geocoding_unavailable' } : q === 'Missing' ? [] :
      [{ name: q === 'Old place' ? 'Stale suggestion' : 'Dhaka, Bangladesh', latitude: 23.8103, longitude: 90.4125 }]) }).catch(() => {});
  });
  await page.route('**/api/providers?*', route => {
    providerQueries.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: { items: [], hasMore: false, page: 0, radiusMeters: 500 } });
  });
  for (const [category, bengali, english] of [
    ['Electrician', 'ইলেকট্রিশিয়ান', 'Electrician'],
    ['Fridge Mechanic', 'ফ্রিজ টেকনিশিয়ান', 'Fridge Technician'],
    ['TV Mechanic', 'টিভি টেকনিশিয়ান', 'TV Technician'],
    ['AC Mechanic', 'এসি টেকনিশিয়ান', 'AC Technician'],
  ]) {
    await page.goto(web + '/location?category=' + encodeURIComponent(category));
    await page.getByTestId('location-screen').waitFor();
    check(await button(page, bengali + ' সার্চ করুন').count() === 1, category + ': Bengali search button names the selected category');
    check(await button(page, bengali + ' সার্চ করুন').isDisabled(), category + ': category-specific search still requires a location');
    await button(page, 'ইংরেজিতে দেখুন').click();
    check(await button(page, 'Search ' + english).count() === 1, category + ': English display label updates without changing the canonical route key');
  }
  await page.goto(web + '/location?category=Electrician');
  await page.getByText('আপনার লোকেশন বেছে নিন', { exact: true }).waitFor();
  check(await button(page, 'ইলেকট্রিশিয়ান সার্চ করুন').isDisabled(), 'technician search needs a selected point');
  await layout(page, 390, 844, 'bn');
  await layout(page, 320, 568, 'bn');
  await button(page, 'ইংরেজিতে দেখুন').click();
  await page.getByText('Select your location', { exact: true }).waitFor();
  await layout(page, 320, 568, 'en');
  await layout(page, 390, 844, 'en');
  check(await button(page, 'Confirm this pin').count() === 0, 'customer has no pin confirmation button');
  const input = page.getByRole('textbox');
  await input.fill('Dh');
  await page.waitForTimeout(650);
  check(requests.length === 0, 'short query sends no search request');
  await input.fill('Dha');
  await page.waitForTimeout(150);
  await input.fill('Dhak');
  await page.waitForTimeout(150);
  await input.fill('Dhaka');
  await page.waitForTimeout(750);
  check(requests.length === 0, 'typing a complete query never starts a search');
  const inputBox = await input.boundingBox();
  const searchBox = await button(page, 'Search').boundingBox();
  check(searchBox.x >= inputBox.x + inputBox.width - 1 && Math.abs(searchBox.y - inputBox.y) < 2, 'Search button sits at the right end of the input');
  await button(page, 'Search').click();
  await button(page, 'Dhaka, Bangladesh').waitFor();
  check(requests.length === 1 && requests[0].q === 'Dhaka' && requests[0].language === 'en', 'Search button submits the entered query once');
  await button(page, 'Dhaka, Bangladesh').click();
  await page.waitForTimeout(650);
  check(requests.length === 1 && await button(page, 'Search Electrician').isEnabled(), 'selecting suggestion enables search without re-querying the selected label');
  await page.setViewportSize({ width: 320, height: 568 });
  const selectedPin = await page.frameLocator('iframe').locator('.pin').boundingBox();
  const selectedPanel = await page.getByTestId('location-search-panel').boundingBox();
  check(selectedPin.y >= selectedPanel.y + selectedPanel.height, 'selected pin is not hidden behind the panel on a short screen');
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Search Electrician').click();
  await page.getByText('No providers found within 500 m', { exact: true }).waitFor();
  check(page.url().includes('/mechanics?') && providerQueries[0].get('latitude') === '23.8103' && providerQueries[0].get('longitude') === '90.4125', 'next page searches the selected coordinates');
  await button(page, 'Change search location').click();
  await page.getByTestId('location-screen').waitFor();
  check(await button(page, 'Search Electrician').isEnabled(), 'return to location preserves selected pin');
  // Hold an older search while a newer one completes to expose stale-result replacement bugs.
  await input.fill('Old place');
  await button(page, 'Search').click();
  for (let attempt = 0; !releaseStale && attempt < 100; attempt++) await page.waitForTimeout(50);
  assert.ok(releaseStale, 'old request reached the API');
  await input.fill('New place');
  await page.waitForTimeout(750);
  check(requests.at(-1).q === 'Old place', 'editing a submitted query does not start another request');
  await input.press('Enter');
  await button(page, 'Dhaka, Bangladesh').waitFor();
  check(requests.at(-1).q === 'New place', 'keyboard Search submits the new query');
  releaseStale();
  await page.waitForTimeout(150);
  check(await button(page, 'Stale suggestion').count() === 0, 'late response cannot replace newer suggestions');
  await input.fill('');
  check(await button(page, 'Dhaka, Bangladesh').count() === 0, 'clearing input immediately removes suggestions');
  await input.fill('Missing');
  await button(page, 'Search').click();
  await page.getByText('No places found. Try another name or select on the map.', { exact: true }).waitFor();
  check(true, 'empty suggestions show feedback');
  await input.fill('Failure');
  await button(page, 'Search').click();
  await page.getByRole('alert').waitFor();
  check(true, 'failed suggestions show feedback without disabling manual selection');
  const failedRequests = requests.length;
  await button(page, 'Search').click();
  await page.getByRole('alert').waitFor();
  check(requests.length === failedRequests + 1, 'same query can be retried after a failure');
  await input.fill('');
  await button(page, 'Use my current location').click();
  await page.getByText('GPS is unavailable or permission was denied. Select a location on the map.', { exact: true }).waitFor();
  await page.frameLocator('iframe').locator('#map').click({ position: { x: 150, y: 470 } });
  check(await button(page, 'Search Electrician').isEnabled(), 'map click selects a point immediately after GPS denial');
  await button(page, 'বাংলায় দেখুন').click();
  await input.fill('ঢাকা');
  await page.waitForTimeout(750);
  const beforeBengaliSearch = requests.length;
  await button(page, 'সার্চ করুন').click();
  await button(page, 'Dhaka, Bangladesh').waitFor();
  check(requests.length === beforeBengaliSearch + 1 && requests.at(-1).language === 'bn', 'Bengali Search button submits local-name search');
  await input.fill('');
  // Switch the same context to granted GPS and confirm its coordinates reach result navigation.
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 23.75, longitude: 90.4 });
  await button(page, 'আমার বর্তমান লোকেশন ব্যবহার করুন').click();
  await page.waitForFunction(() => document.querySelector('iframe')?.src.includes('latitude=23.75'));
  await button(page, 'ইলেকট্রিশিয়ান সার্চ করুন').click();
  await page.waitForURL('**/mechanics?*');
  check(new URL(page.url()).searchParams.get('latitude') === '23.75', 'GPS success updates the next page coordinates');
  await page.goto(web + '/mechanics?category=Electrician&latitude=999&longitude=0');
  await page.getByTestId('location-screen').waitFor();
  check(await button(page, 'ইলেকট্রিশিয়ান সার্চ করুন').isDisabled(), 'invalid route coordinates return to location selection');
  check(errors.length === 0, 'no browser runtime errors: ' + errors.join('; '));
  console.log(`\n${checks} location checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
