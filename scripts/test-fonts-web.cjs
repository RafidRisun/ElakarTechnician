/* Exercise the rendered fonts, not just CSS family names; no account writes. */
// Requires the running web app and Chromium/Chrome through Playwright. API/map data is
// intercepted so typography checks do not depend on live accounts or external map traffic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
let browser;
let checks = 0;
function check(value, label) { assert.ok(value, label); console.log('PASS ' + label); checks++; }
async function run() {
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/me/pending-badges', route => route.fulfill({ json: [] }));
  await page.route('**/api/me', route => route.fulfill({ json: {
    id: '00000000-0000-0000-0000-000000000001', name: 'Font Test Provider', phone: '01700000000',
    service: 'Electrician', area: 'Dhaka', latitude: 23.81, longitude: 90.41,
    photoUrl: null, demoVerified: true, badges: ['safety'],
  } }));
  // Exercise the real embedded map HTML/JS without external tile or API traffic.
  const mapRoot = path.resolve(__dirname, '../backend/ElakarTechnician.Api/wwwroot');
  for (const asset of ['/map.html', '/map.js', '/vendor/leaflet/leaflet.js', '/vendor/leaflet/leaflet.css']) {
    await page.route(url => url.pathname === asset, route => route.fulfill({ path: path.join(mapRoot, asset) }));
  }
  await page.route('**/api/config', route => route.fulfill({ status: 503, json: { code: 'unavailable' } }));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  // Browser computed font-family lists can hide fallback rendering. CDP reports the actual
  // font faces used for glyphs after font loading, with a temporary DOM marker for lookup.
  async function renderedFonts(locator) {
    await locator.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await locator.evaluate(el => el.setAttribute('data-font-probe', 'current'));
    const { root } = await cdp.send('DOM.getDocument');
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-font-probe="current"]' });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    await locator.evaluate(el => el.removeAttribute('data-font-probe'));
    return fonts.filter(font => font.glyphCount > 0);
  }
  async function averia(locator, label) {
    const fonts = await renderedFonts(locator);
    check(fonts.some(font => font.isCustomFont && font.familyName.includes('Averia Serif Libre')), label + ': actual glyphs use bundled Averia');
  }
  async function arial(locator, label) {
    const fonts = await renderedFonts(locator);
    check(fonts.some(font => font.familyName === 'Arial'), label + ': actual glyphs use Arial');
  }
  const button = name => page.getByRole('button', { name, exact: true });
  const text = name => page.getByText(name, { exact: true });
  await page.goto(web + '/choose');
  const bengaliTitle = text('টেকনিশিয়ান সার্চ করুন');
  check(await bengaliTitle.evaluate(el => getComputedStyle(el).fontFamily.includes('LiSubhaLetterpress')), 'Bengali headings keep Li Subha Letterpress');
  // Repeated language toggles catch stale inherited styles after a language round trip.
  for (let round = 0; round < 2; round++) {
    await button('ইংরেজিতে দেখুন').click();
    await averia(text('Hire someone'), 'English card title after toggle ' + (round + 1));
    await arial(text('Find a trusted technician nearby'), 'English card description');
    const fonts = await renderedFonts(text('Hire someone'));
    check(fonts.some(font => font.postScriptName === 'AveriaSerifLibre-Bold'), 'Semibold titles render the actual bold font face');
    await button('বাংলায় দেখুন').click();
    check(await bengaliTitle.evaluate(el => getComputedStyle(el).fontFamily.includes('LiSubhaLetterpress')), 'Toggling back restores Bengali heading font');
    check(await text('কাছাকাছি বিশ্বস্ত টেকনিশিয়ান খুঁজে নিন').evaluate(el => !getComputedStyle(el).fontFamily.includes('Averia')), 'Bengali body does not inherit the English heading font');
  }
  await averia(button('ইংরেজিতে দেখুন').getByText('EN', { exact: true }), 'English language-toggle label in Bengali mode');
  await page.goto(web + '/location?category=Electrician');
  const hint = page.frameLocator('iframe[title="OpenStreetMap"]').locator('#hint');
  await hint.getByText('মানচিত্র লোড হয়নি। আবার চেষ্টা করুন।', { exact: true }).waitFor();
  check(await hint.evaluate(el => getComputedStyle(el).fontFamily.includes('system-ui')), 'Bengali embedded-map copy keeps its existing font');
  await button('ইংরেজিতে দেখুন').click();
  await hint.getByText('Map unavailable. Please try again.', { exact: true }).waitFor();
  check(await hint.evaluate(el => getComputedStyle(el).fontFamily.startsWith('Arial')), 'English embedded-map copy uses the Arial-first font stack');
  // Auth now redirects established accounts to their profile; sign-in is a guest form.
  await page.route('**/api/me', route => route.fulfill({ status: 401, json: { code: 'session_expired' } }));
  await page.goto(web + '/auth');
  await button('ইংরেজিতে দেখুন').click();
  await page.getByRole('tab', { name: 'Sign in', exact: true }).click();
  const phone = page.getByLabel('Phone number', { exact: true });
  await phone.fill('01700000000');
  check(await phone.evaluate(el => getComputedStyle(el).fontFamily.includes('Arial')), 'Text inputs explicitly use Arial in English');
  check(await phone.inputValue() === '01700000000', 'Styled input still accepts text');
  await arial(button('Sign in').getByText('Sign in', { exact: true }), 'White text on a blue button');
  await page.unroute('**/api/me');
  await page.route('**/api/me', route => route.fulfill({ json: {
    id: '00000000-0000-0000-0000-000000000001', name: 'Font Test Provider', phone: '01700000000',
    service: 'Electrician', area: 'Dhaka', latitude: 23.81, longitude: 90.41,
    photoUrl: null, demoVerified: true, badges: ['safety'],
  } }));
  await page.goto(web + '/profile');
  await button('ইংরেজিতে দেখুন').click();
  await averia(page.getByRole('heading', { name: 'Selected Service', exact: true }), 'Profile section heading');
  await averia(page.getByTestId('profile-badge-safety').getByText('Earned', { exact: true }), 'Blue non-heading badge label');
  await arial(text('Dhaka'), 'Profile body');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'English fonts do not cause horizontal overflow');
  const output = path.resolve(__dirname, '../.local/ui-checks');
  fs.mkdirSync(output, { recursive: true });
  await page.screenshot({ path: path.join(output, 'fonts-profile-en.png') });
  await button('বাংলায় দেখুন').click();
  await page.screenshot({ path: path.join(output, 'fonts-profile-bn.png') });
  check(errors.length === 0, 'No browser runtime errors: ' + errors.join('; '));
  console.log(`\n${checks} typography checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
