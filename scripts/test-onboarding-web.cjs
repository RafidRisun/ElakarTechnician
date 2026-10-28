/* Real onboarding UI; API fixtures isolate account state without changing real accounts. */
// Requires a running web app and installed Playwright/browser. Observe rendered bilingual
// navigation/layout and screenshots with controlled session replies, not persistent accounts.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const output = path.resolve(__dirname, '../.local/ui-checks');
const copy = {
  bn: { titles: ['সার্ভিস প্রদানকারী হিসেবে নিবন্ধন করুন', 'কাছাকাছি মানুষের কল পান', 'ব্যাজ অর্জন করে আস্থা তৈরি করুন'], next: 'পরবর্তী', start: 'শুরু করুন', back: 'পেছনে যান' },
  en: { titles: ['Register as a service provider', 'Get called from nearby people', 'Build trust by earning badges'], next: 'Next', start: 'Get started', back: 'Go back' },
};
const routes = ['/work', '/work/nearby', '/work/badges'];
const assets = ['register', 'nearby%20calls', 'badge'];
const button = (page, name) => page.getByRole('button', { name, exact: true });
const heading = page => page.getByTestId('onboarding-title').and(page.getByRole('heading'));
let browser;
let count = 0;
function check(value, label) { assert.ok(value, label); count++; console.log('PASS ' + label); }
const account = { id: '00000000-0000-0000-0000-000000000001', name: 'Onboarding Test', phone: '01700000000', service: 'Electrician', area: 'Dhaka', latitude: 23.81, longitude: 90.41, presentAddress: null, permanentAddress: null, workshopAddress: null, gender: null, dateOfBirth: null, photoUrl: null, demoVerified: true, badges: [] };
// Delay session restoration and observe DOM mutations to catch even brief guest-intro flashes
// for returning providers. A temporary server failure must retain neutral retry behavior.
async function guardChecks() {
  for (const language of ['bn', 'en']) for (const routePath of routes) {
    const provider = await browser.newPage();
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await provider.addInitScript(() => {
      window.introFlashed = false;
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="onboarding-image"], [data-testid="onboarding-title"]')) window.introFlashed = true;
      }).observe(document, { childList: true, subtree: true });
    });
    await provider.route('**/api/me', async route => { await pending; await route.fulfill({ json: account }); });
    await provider.goto(web + routePath);
    await Promise.race([provider.getByText('লোড হচ্ছে…', { exact: true }).waitFor(), provider.getByTestId('onboarding-title').waitFor()]);
    if (language === 'en') await button(provider, 'ইংরেজিতে দেখুন').click();
    check(await provider.getByTestId('onboarding-image').count() === 0, language + routePath + ': restoring session has no intro image');
    check(await provider.getByTestId('onboarding-title').count() === 0, language + routePath + ': restoring session has no intro title');
    check(await button(provider, copy[language].next).count() === 0 && await button(provider, copy[language].start).count() === 0, language + routePath + ': restoring session has no intro actions');
    release();
    await provider.waitForURL('**/profile');
    check(!await provider.evaluate(() => window.introFlashed), language + routePath + ': restored provider redirects without an intro flash');
    await provider.close();
  }
  for (const language of ['bn', 'en']) for (const routePath of routes) {
    const page = await browser.newPage();
    let attempts = 0;
    let recovering = false;
    let releaseRetry;
    const pendingRetry = new Promise(resolve => { releaseRetry = resolve; });
    let onRetryRequested;
    const retryRequested = new Promise(resolve => { onRetryRequested = resolve; });
    await page.route('**/api/me', async route => {
      attempts++;
      // Let the configured automatic read retry fail too. The explicit recovery
      // below must remain pending; Profile may legitimately refresh after success.
      if (!recovering) return route.fulfill({ status: 503, json: { code: 'service_unavailable' } });
      onRetryRequested();
      await pendingRetry;
      return route.fulfill({ json: account });
    });
    await page.goto(web + routePath);
    await page.getByRole('alert').waitFor();
    if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
    const retry = language === 'en' ? 'Try again' : 'আবার চেষ্টা করুন';
    check(await page.getByTestId('onboarding-image').count() === 0, language + routePath + ': uncertain session error never becomes guest intro');
    const attemptsBeforeRetry = attempts;
    recovering = true;
    await button(page, retry).click();
    await retryRequested;
    await page.getByText(language === 'en' ? 'Loading…' : 'লোড হচ্ছে…', { exact: true }).waitFor();
    check(await page.getByTestId('onboarding-image').count() === 0 && await button(page, retry).count() === 0, language + routePath + ': retry waits neutrally without another enabled retry');
    check(attempts === attemptsBeforeRetry + 1, routePath + ': one explicit retry starts one request while recovery is pending');
    releaseRetry();
    await page.waitForURL('**/profile');
    await page.getByText(account.name, { exact: true }).waitFor();
    check(true, routePath + ': retry restores the visible provider profile');
    const restored = page.waitForResponse(response => response.url().endsWith('/api/me'));
    await page.goto(web + '/choose');
    await restored;
    await page.getByText('কাজ করুন', { exact: true }).click();
    await page.waitForURL('**/profile');
    check(true, 'Restored provider Work option opens profile directly');
    await page.close();
  }
}
// After restoration guards, follow the guest's three steps across languages/viewports,
// browser Back/direct entry and enlarged text. The finalizer owns browser shutdown.
async function run() {
  fs.mkdirSync(output, { recursive: true });
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  await guardChecks();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/me', route => route.fulfill({ status: 401, json: { code: 'unauthorized' } }));
  await page.goto(web + '/choose');
  const standardToggleY = (await button(page, 'ইংরেজিতে দেখুন').boundingBox()).y;
  await page.getByText('কাজ করুন', { exact: true }).click();
  await page.waitForURL('**/work');
  check(await page.getByText(copy.bn.titles[1], { exact: true }).count() === 0, 'Work shows only the first onboarding step, not the old overview');
  for (const language of ['bn', 'en']) {
    for (let step = 0; step < 3; step++) {
      if (step > 0) await button(page, copy[language].next).click();
      await page.waitForURL('**' + routes[step]);
      await heading(page).getByText(copy[language].titles[step], { exact: true }).waitFor();
      check(await page.getByText(language === 'en' ? 'Work' : 'কাজ', { exact: true }).filter({ visible: true }).count() === 0, `${language} step ${step + 1}: top bar has no Work title`);
      check(await page.locator('img[src*="pattern"]').count() === 0, `${language} step ${step + 1}: no patterned background is rendered`);
      check((await button(page, language === 'en' ? 'বাংলায় দেখুন' : 'ইংরেজিতে দেখুন').boundingBox()).y === standardToggleY, `${language} step ${step + 1}: uses the standard top bar`);
      const image = page.getByRole('img', { name: copy[language].titles[step], exact: true });
      await image.waitFor();
      await image.evaluate(img => img.decode());
      check(decodeURIComponent(await image.getAttribute('src')).includes(decodeURIComponent(assets[step])), `${language} step ${step + 1}: correct supplied image loads`);
      const titleFont = await heading(page).evaluate(el => getComputedStyle(el).fontFamily);
      check(titleFont.includes(language === 'bn' ? 'LiSubhaLetterpress' : 'AveriaSerifLibre'), `${language} step ${step + 1}: heading font`);
      if (language === 'en') check(await heading(page).locator('..').getByTestId('onboarding-description').evaluate(el => getComputedStyle(el).fontFamily.includes('Arial')), 'Blue English description uses Arial');
      for (const [width, height] of [[390, 844], [320, 568], [1280, 900]]) {
        await page.setViewportSize({ width, height });
        const action = button(page, step === 2 ? copy[language].start : copy[language].next);
        await action.scrollIntoViewIfNeeded();
        check(await action.isVisible() && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${language} step ${step + 1} ${width}px: action reachable without horizontal overflow`);
        check((await button(page, copy[language].back).boundingBox()).y < 60, 'Navigation remains fixed when content scrolls');
        await heading(page).scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(output, `onboarding-${language}-${step + 1}-${width}.png`) });
      }
      const other = language === 'bn' ? 'en' : 'bn';
      await button(page, language === 'bn' ? 'ইংরেজিতে দেখুন' : 'বাংলায় দেখুন').click();
      check(await heading(page).textContent() === copy[other].titles[step] && new URL(page.url()).pathname === routes[step], 'Language switch translates without resetting the current step');
      await button(page, other === 'bn' ? 'ইংরেজিতে দেখুন' : 'বাংলায় দেখুন').click();
    }
    await button(page, copy[language].back).click();
    await page.waitForURL('**/work/nearby');
    check(await heading(page).textContent() === copy[language].titles[1], 'App back returns to the preceding step');
    await page.goBack();
    await page.waitForURL('**/work');
    check(await heading(page).textContent() === copy[language].titles[0], 'Browser back returns to the first step');
    if (language === 'bn') await button(page, 'ইংরেজিতে দেখুন').click();
  }
  await button(page, 'Next').click();
  await page.waitForURL('**/work/nearby');
  await heading(page).getByText(copy.en.titles[1], { exact: true }).waitFor();
  await button(page, 'Next').click();
  await page.waitForURL('**/work/badges');
  await heading(page).getByText(copy.en.titles[2], { exact: true }).waitFor();
  await page.setViewportSize({ width: 320, height: 568 });
  for (const id of ['onboarding-title', 'onboarding-description']) {
    await heading(page).locator('..').getByTestId(id).evaluate(el => { const style = getComputedStyle(el); el.style.fontSize = parseFloat(style.fontSize) * 1.5 + 'px'; el.style.lineHeight = parseFloat(style.lineHeight) * 1.5 + 'px'; });
  }
  await button(page, 'Get started').scrollIntoViewIfNeeded();
  check(await button(page, 'Get started').isVisible() && (await button(page, 'Go back').boundingBox()).y < 60, 'Enlarged text scrolls without hiding the fixed navigation or final action');
  await button(page, 'Get started').click();
  await page.waitForURL('**/auth');
  check(true, 'Guest final action opens registration');
  // Fresh direct-entry history has no prior onboarding screen, so Back uses the shared fallback.
  for (const route of ['/work/badges', '/work/nearby', '/work']) {
    const direct = await browser.newPage();
    await direct.route('**/api/me', route => route.fulfill({ status: 401, json: { code: 'unauthorized' } }));
    await direct.goto(web + route);
    await button(direct, 'পেছনে যান').click();
    await direct.waitForURL('**/choose');
    check(true, route + ' direct link uses the standard back fallback');
    await direct.close();
  }
  for (const language of ['en', 'bn']) {
    const enlarged = await browser.newPage({ viewport: { width: 320, height: 568 } });
    await enlarged.route('**/api/me', route => route.fulfill({ status: 401, json: { code: 'unauthorized' } }));
    await enlarged.goto(web + '/work');
    if (language === 'en') await button(enlarged, 'ইংরেজিতে দেখুন').click();
    const toggle = button(enlarged, language === 'en' ? 'বাংলায় দেখুন' : 'ইংরেজিতে দেখুন');
    await toggle.locator('div').last().evaluate(el => { const style = getComputedStyle(el); el.style.fontSize = parseFloat(style.fontSize) * 2 + 'px'; el.style.lineHeight = parseFloat(style.lineHeight) * 2 + 'px'; });
    const backBounds = await button(enlarged, copy[language].back).boundingBox();
    const toggleBounds = await toggle.boundingBox();
    check(backBounds.x + backBounds.width < toggleBounds.x && toggleBounds.x + toggleBounds.width <= 320, language + ': enlarged language control fits beside the back button');
    await enlarged.screenshot({ path: path.join(output, `onboarding-header-200-${language}.png`) });
    await enlarged.close();
  }
  check(errors.length === 0, 'No onboarding browser runtime errors: ' + errors.join('; '));
  console.log(`\n${count} onboarding checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
