/* Profile draft/location/payment journeys with isolated HTTP fixtures; no account writes. */
// Requires a served web app and Playwright/browser. Intercepted writes record request counts
// and payloads so draft/partial-save behavior can be checked without changing demo providers.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const output = path.resolve(__dirname, '../.local/ui-checks');
let browser, count = 0;
function check(value, label) { assert.ok(value, label); count++; console.log('PASS ' + label); }
const copy = {
  en: { edit: 'Edit Profile', photo: 'Choose profile photo', cancel: 'Cancel', save: 'Save changes', name: 'Full name', area: 'Approximate area', change: 'Change Location', confirm: 'Use this location', saved: 'Profile saved', partial: 'Your profile details were saved, but the photo could not be saved. Try saving again.', resume: 'Complete pending badge', later: 'Maybe later', retry: 'Try again' },
  bn: { edit: 'প্রোফাইল এডিট করুন', photo: 'প্রোফাইলের ছবি বেছে নিন', cancel: 'বাতিল', save: 'সেভ করুন', name: 'পুরো নাম', area: 'আনুমানিক এলাকা', change: 'লোকেশন বদলান', confirm: 'এই লোকেশন ব্যবহার করুন', saved: 'প্রোফাইল সেভ হয়েছে', partial: 'প্রোফাইলের তথ্য সেভ হয়েছে। ছবি আপলোড হয়নি। আবার ‘সেভ করুন’ চাপুন।', resume: 'ব্যাজের পেমেন্টে যান', later: 'পরে করব', retry: 'আবার চেষ্টা করুন' },
};
const button = (page, name) => page.getByRole('button', { name, exact: true });
async function inViewport(locator) {
  await locator.waitFor();
  return locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return rect.height > 0 && rect.top >= 0 && rect.bottom <= window.innerHeight &&
      element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  });
}
// Each isolated context exposes delay/error controls for photo/area/pending-badge replies.
// A minimal map iframe exercises the app's validated message boundary, not Leaflet itself.
async function setup(language, overrides = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); page.setDefaultTimeout(10000);
  const state = { profile: { id: '00000000-0000-0000-0000-000000000042', name: 'Editor Fixture', phone: '01712345678', service: 'AC Mechanic', area: 'Saved area', latitude: 23.81, longitude: 90.41, photoUrl: null, demoVerified: true, verificationMode: 'demo', phoneVerified: false, badges: [], presentAddress: 'Private present address', permanentAddress: 'Private permanent address', workshopAddress: null, gender: 'male', dateOfBirth: '2000-01-01' }, writes: [], photos: 0, photoPending: null, photoError: null, pending: [], areaPending: null, areaError: false, errors: [] };
  state.profile = { ...state.profile, ...overrides };
  page.on('pageerror', error => state.errors.push(error.message));
  await page.route('**/api/config', route => route.fulfill({ json: { badgePaymentMode: 'demo' } }));
  await page.route('**/api/me', route => {
    if (state.sessionExpired) return route.fulfill({ status: 401, json: { code: 'session_expired' } });
    if (route.request().method() === 'PUT') { const data = route.request().postDataJSON(); state.writes.push(data); state.profile = { ...state.profile, ...data }; }
    return route.fulfill({ json: state.profile });
  });
  await page.route('**/api/me/photo', async route => {
    state.photos++;
    state.photoStarted?.();
    if (state.photoPending) await state.photoPending;
    if (state.photoError) {
      state.sessionExpired = state.photoError === 'session_expired';
      return route.fulfill({ status: state.sessionExpired ? 401 : 503, json: { code: state.photoError } });
    }
    state.profile = { ...state.profile, photoUrl: '/uploads/editor-fixture.png' };
    return route.fulfill({ json: state.profile });
  });
  await page.route('**/api/me/verify-demo', route => { state.profile = { ...state.profile, demoVerified: true }; return route.fulfill({ json: state.profile }); });
  await page.route('**/uploads/editor-fixture.png', route => route.fulfill({ path: path.resolve(__dirname, '../assets/images/logo.png') }));
  await page.route('**/api/me/pending-badges', route => state.pendingError
    ? route.fulfill({ status: 503, json: { code: 'service_unavailable' } })
    : route.fulfill({ json: state.pending }));
  await page.route('**/api/attempts/*', route => route.fulfill({ json: state.pending[0] }));
  await page.route('**/api/courses/*', route => route.fulfill({ status: 404, json: { code: 'content_not_ready' } }));
  await page.route('**/api/geocode?*', async route => {
    const latitude = new URL(route.request().url()).searchParams.get('latitude');
    if (latitude === '24.1' && state.areaPending) await state.areaPending;
    if (state.areaError) return route.fulfill({ status: 503, json: { code: 'service_unavailable' } });
    return route.fulfill({ json: [{ name: latitude === '24.1' ? 'New selected area' : 'Saved area', latitude: 20, longitude: 80 }] });
  });
  await page.route('**/map.html?*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#ddd">Map fixture</body></html>' }));
  await page.goto(web + '/profile');
  if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
  await page.getByText('Editor Fixture', { exact: true }).waitFor();
  const c = copy[language];
  const edit = async () => {
    if (!await button(page, c.edit).count()) {
      await button(page, language === 'en' ? 'View Full Profile' : 'পুরো প্রোফাইল দেখুন').click();
      await page.waitForURL('**/profile/details');
    }
    await button(page, c.edit).click(); await page.waitForURL('**/profile/edit'); await page.getByLabel(c.name, { exact: true }).waitFor();
  };
  const choose = async () => { const chooser = page.waitForEvent('filechooser'); await button(page, c.photo).click(); await (await chooser).setFiles(path.resolve(__dirname, '../assets/images/logo.png')); };
  const pin = async (latitude, longitude) => {
    await page.locator('iframe').waitFor();
    await page.evaluate(point => { const frame = document.querySelector('iframe'); window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, origin: new URL(frame.src).origin, data: JSON.stringify({ type: 'elakar-location', ...point }) })); }, { latitude, longitude });
  };
  return { page, context, state, c, edit, choose, pin };
}
async function saveFeedback(language) {
  const { page, context, c, edit } = await setup(language, { presentAddress: null });
  const addressLabel = language === 'en' ? 'Present address' : 'বর্তমান ঠিকানা';
  const savingText = language === 'en' ? 'Saving…' : 'সেভ হচ্ছে…';
  try {
    await page.setViewportSize({ width: 320, height: 568 });
    await edit();
    const save = button(page, c.save);
    check(await inViewport(save), language + ': Save is reachable from the top of the editor');
    await button(page, c.change).scrollIntoViewIfNeeded();
    check(await inViewport(save), language + ': Save stays visible alongside the last form control');
    await save.click();
    check(await inViewport(page.getByRole('alert').filter({ hasText: addressLabel })),
      language + ': missing-field feedback is visible where Save was pressed');
    await page.getByLabel(addressLabel, { exact: true }).fill('Updated private address');
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/api/me', async route => {
      if (route.request().method() === 'PUT') await pending;
      return route.fallback();
    });
    await save.click();
    try {
      check(await inViewport(page.getByRole('status').filter({ hasText: savingText })), language + ': a pending save is visible');
    } finally { release(); }
    await page.waitForURL('**/profile/details');
    check(await inViewport(page.getByRole('status').filter({ hasText: c.saved })), language + ': Full Profile confirms the saved result in view');
  } finally { await context.close(); }
}
// Photo choice is a draft until Save. Delay/fail its separate upload to verify one save lock,
// honest partial success, retry-draft survival and private-content removal after session expiry.
async function photos(language) {
  const { page, context, state, c, edit, choose } = await setup(language, { demoVerified: false });
  try {
    await edit(); await choose();
    await page.getByTestId('profile-photo-preview').waitFor();
    check(state.photos === 0 && state.writes.length === 0, language + ': selecting photo previews without a write');
    await button(page, c.cancel).click(); await page.waitForURL('**/profile/details'); await edit();
    check(await page.getByTestId('profile-photo-preview').count() === 0 && state.photos === 0, language + ': Cancel discards selected photo without uploading');
    await page.getByLabel(c.name, { exact: true }).fill('Changed with photo'); await choose();
    let release; state.photoPending = new Promise(resolve => { release = resolve; }); state.photoError = 'service_unavailable';
    const started = new Promise(resolve => { state.photoStarted = resolve; });
    await button(page, c.save).click(); await started;
    check(state.writes.length === 1 && state.photos === 1 && await button(page, c.save).isDisabled(), language + ': Save starts the details and photo writes under one lock');
    await page.goBack(); await page.waitForURL('**/profile/details');
    check(await button(page, c.edit).isDisabled(), language + ': browser Back cannot reopen editor during photo save');
    release(); state.photoPending = null;
    await page.getByText(c.partial, { exact: true }).waitFor();
    check(await page.getByText(c.saved, { exact: true }).count() === 0, language + ': failed upload discloses partial success without claiming full save');
    await edit();
    check(await inViewport(page.getByText(c.partial, { exact: true })), language + ': the partial save explanation remains in view when retrying');
    check(await page.getByLabel(c.name, { exact: true }).inputValue() === 'Changed with photo' && await page.getByTestId('profile-photo-preview').isVisible(), language + ': failed upload retains name and selected photo for retry');
    await page.goBack(); await page.waitForURL('**/profile/details');
    await page.goBack(); await page.waitForURL('**/profile');
    await button(page, language === 'en' ? 'Complete demo verification' : 'ডেমো যাচাই শেষ করুন').click();
    await edit();
    check(await page.getByLabel(c.name, { exact: true }).inputValue() === 'Changed with photo' && await page.getByTestId('profile-photo-preview').isVisible(), language + ': verification cannot erase the failed photo retry draft');
    const cancelChooser = page.waitForEvent('filechooser');
    await button(page, c.photo).click(); await (await cancelChooser).setFiles([]);
    await button(page, c.save).click({ trial: true });
    await page.goBack(); await page.waitForURL('**/profile/details');
    await button(page, language === 'en' ? 'Back to profile' : 'প্রোফাইলে ফিরুন').click();
    await page.waitForURL('**/profile'); await edit();
    check(await page.getByTestId('profile-photo-preview').isVisible() && state.photos === 1, language + ': cancelling the system picker cannot erase or upload the retry photo');
    state.photoError = null; await button(page, c.save).click(); await page.waitForURL('**/profile/details');
    await page.getByText(c.saved, { exact: true }).waitFor();
    check(state.photos === 2 && state.profile.photoUrl === '/uploads/editor-fixture.png', language + ': successful Save retry commits the selected photo');
    await edit(); await choose(); state.photoError = 'session_expired'; await button(page, c.save).click();
    await button(page, language === 'en' ? 'Sign in' : 'সাইন ইন').waitFor();
    check(await page.getByTestId('profile-photo-preview').count() === 0 && await page.getByRole('textbox').count() === 0, language + ': expired photo save clears private editor and photo draft');
    check(!state.errors.length, language + ': no photo runtime errors ' + state.errors.join(';'));
  } finally { await context.close(); }
}
// Confirming a pin changes only the editor draft. Area readiness and map Back distinguish
// confirmed location from an unconfirmed selection while preserving name/photo drafts.
async function location(language) {
  const { page, context, state, c, edit, choose, pin } = await setup(language);
  try {
    await edit(); await page.getByLabel(c.name, { exact: true }).fill('Unsaved editor name'); await choose();
    check(await page.locator('iframe').count() === 0, language + ': editor has a location action instead of an embedded map');
    await button(page, c.change).click(); await page.waitForURL('**/profile/location');
    let resolveArea; state.areaPending = new Promise(resolve => { resolveArea = resolve; });
    const lookup = page.waitForRequest(request => request.url().includes('/api/geocode?') && new URL(request.url()).searchParams.get('latitude') === '24.1');
    await pin(24.1, 91.1); await lookup;
    check(await button(page, c.confirm).isDisabled(), language + ': map waits for matching area before confirmation');
    resolveArea(); state.areaPending = null; await button(page, c.confirm).click(); await page.waitForURL('**/profile/edit');
    check(await page.getByLabel(c.name, { exact: true }).inputValue() === 'Unsaved editor name' && await page.getByLabel(c.area, { exact: true }).inputValue() === 'New selected area' && await page.getByTestId('profile-photo-preview').isVisible(), language + ': map confirmation returns area and keeps other editor drafts');
    check(state.writes.length === 0 && state.photos === 0, language + ': map confirmation changes draft only');
    await button(page, c.change).click(); await page.waitForURL('**/profile/location'); await pin(25.2, 92.2);
    await page.goBack(); await page.waitForURL('**/profile/edit');
    check(await page.getByLabel(c.area, { exact: true }).inputValue() === 'New selected area', language + ': map Back discards unconfirmed location');
    await page.screenshot({ path: path.join(output, 'profile-refined-editor-' + language + '.png') });
    await button(page, c.save).click(); await page.waitForURL('**/profile/details');
    check(state.writes[0].latitude === 24.1 && state.writes[0].longitude === 91.1 && state.writes[0].area === 'New selected area', language + ': Save uses confirmed original pin and matching area');
    check(!state.errors.length, language + ': no location runtime errors ' + state.errors.join(';'));
  } finally { await context.close(); }
}
// A failed pending-attempt lookup is retryable; deferring simulated payment keeps it resumable.
async function pending(language) {
  const { page, context, state, c } = await setup(language);
  try {
    state.pending = [{ id: 'pending-fixture', badge: 'safety', score: 8, passed: true, paid: false, priceBdt: 200 }];
    state.pendingError = true;
    await page.reload(); if (language === 'en') await button(page, 'ইংরেজিতে দেখুন').click();
    await button(page, c.retry).waitFor(); state.pendingError = false;
    await button(page, c.retry).click();
    await page.getByRole('button', { name: new RegExp(c.resume) }).waitFor();
    check(true, language + ': failed pending lookup is retryable on profile');
    await page.getByRole('button', { name: new RegExp(c.resume) }).click();
    await page.waitForURL(url => url.pathname === '/badge-complete' &&
      url.searchParams.get('attempt') === 'pending-fixture' && url.searchParams.get('badge') === 'safety' &&
      url.searchParams.get('payment') === '1');
    check(true, language + ': profile opens owned unfinished payment');
    await button(page, c.later).click();
    await page.waitForURL('**/badge-intro?badge=safety');
    await button(page, language === 'en' ? 'Go back' : 'পেছনে যান').click();
    await page.waitForURL('**/profile');
    await page.getByRole('button', { name: new RegExp(c.resume) }).waitFor();
    check(true, language + ': deferred payment remains resumable after returning from the module to profile');
    await page.getByTestId('profile-badge-fundamental').getByRole('button').click(); await page.waitForURL('**/badge-intro?badge=fundamental');
    check(true, language + ': existing course Unlock remains accessible without badges page');
    check(!state.errors.length, language + ': no payment-entry runtime errors ' + state.errors.join(';'));
  } finally { await context.close(); }
}
// Optional case filtering helps inspect one race; every chosen case runs in both languages.
(async () => {
  fs.mkdirSync(output, { recursive: true }); browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  try { for (const [name, run] of Object.entries({ saveFeedback, photos, location, pending })) if (!process.env.ELAKAR_PROFILE_CASE || process.env.ELAKAR_PROFILE_CASE === name) for (const language of ['en', 'bn']) await run(language); console.log(count + ' profile editor checks passed.'); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
