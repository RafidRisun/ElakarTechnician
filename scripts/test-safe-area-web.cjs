/* SDK 58 no longer measures web insets: exercise real CSS in a notched viewport. */
// Requires a served web app plus Chromium/Chrome via Playwright/CDP. Override CSS browser
// insets and inspect bilingual geometry; this emulation does not replace Android/iOS checks.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const output = path.resolve(__dirname, '../.local/ui-checks');
let browser, checks = 0;
function check(value, label) { assert.ok(value, label); checks++; console.log('PASS ' + label); }
async function run() {
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/me', route => route.fulfill({ status: 401, json: { code: 'session_expired' } }));
  await page.route('**/api/config', route => route.fulfill({ status: 503, json: { code: 'unavailable' } }));
  await page.route(url => url.hostname.endsWith('tile.openstreetmap.org'), route => route.abort());
  const mapRoot = path.resolve(__dirname, '../backend/ElakarTechnician.Api/wwwroot');
  for (const asset of ['/map.html', '/map.js', '/vendor/leaflet/leaflet.js', '/vendor/leaflet/leaflet.css'])
    await page.route(url => url.pathname === asset, route => route.fulfill({ path: path.join(mapRoot, asset) }));
  // Asymmetric insets expose accidental left/right assumptions; local map assets keep this
  // layout contract independent of tile availability and authenticated account state.
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 44, left: 28, right: 36, bottom: 34 } });
  await page.goto(web + '/location?category=Electrician');
  await page.getByTestId('location-search-panel').waitFor();
  fs.mkdirSync(output, { recursive: true });
  for (const language of ['bn', 'en']) {
    if (language === 'en') await page.getByRole('button', { name: 'ইংরেজিতে দেখুন', exact: true }).click();
    const languageButton = page.getByRole('button', { name: language === 'bn' ? 'ইংরেজিতে দেখুন' : 'বাংলায় দেখুন', exact: true });
    const label = language === 'bn' ? 'ইলেকট্রিশিয়ান সার্চ করুন' : 'Search Electrician';
    const navigation = await languageButton.boundingBox();
    const panel = await page.getByTestId('location-search-panel').boundingBox();
    const action = await page.getByRole('button', { name: label, exact: true }).boundingBox();
    await page.screenshot({ path: path.join(output, `sdk58-safe-area-${language}.png`) });
    check(navigation.y >= 44 && navigation.x + navigation.width <= 390 - 36, language + ': navigation avoids the notch and right inset');
    check(panel.x >= 28 && panel.x + panel.width <= 390 - 36, language + ': map panel avoids horizontal insets');
    check(action.x >= 28 && action.x + action.width <= 390 - 36 && action.y + action.height <= 844 - 34, language + ': search action avoids home indicator and side insets');
  }
  // Removing the override must restore ordinary action spacing without requiring a reload.
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0 } });
  await page.waitForFunction(() => document.querySelector('[role="button"]')?.getBoundingClientRect().top < 44);
  const action = await page.getByRole('button', { name: 'Search Electrician', exact: true }).boundingBox();
  check(action.x === 16 && 844 - action.y - action.height === 16, 'zero browser insets retain the normal 16px map action spacing');
  check(errors.length === 0, 'safe-area changes produce no browser runtime errors: ' + errors.join('; '));
  console.log(`\n${checks} safe-area checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
