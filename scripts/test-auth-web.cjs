/* Real rendered signup flow; HTTP fixtures isolate errors without creating user accounts.
   test:web separately exercises real registration/storage/photo upload. */
// Requires a running Expo web app and installed Playwright/browser. Real DOM/navigation
// assertions use intercepted API responses; screenshots stay under ignored .local output.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const signupChallenge = '00000000-0000-4000-8000-000000000001';
const accountChallenge = '00000000-0000-4000-8000-000000000002';
const root = path.resolve(__dirname, '..');
const output = path.join(root, '.local/ui-checks');
fs.mkdirSync(output, { recursive: true });
let browser, checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; console.log('PASS ' + label); };
const copy = {
  en: { signup: 'Sign up', signin: 'Sign in', name: 'Full name', phone: 'Phone number', password: 'Password', confirm: 'Confirm password', next: 'Continue', area: 'Approximate area', gps: 'Use my current location', locationNext: 'Confirm location and continue', photo: 'Choose profile photo', skip: 'Skip', finish: 'Create profile', mismatch: 'Passwords do not match.', back: 'Go back', service: 'Electrician', step: 'Step 1 of 5' },
  bn: { signup: 'সাইন আপ', signin: 'সাইন ইন', name: 'পুরো নাম', phone: 'ফোন নম্বর', password: 'পাসওয়ার্ড', confirm: 'পাসওয়ার্ড আবার লিখুন', next: 'পরবর্তী', area: 'আনুমানিক এলাকা', gps: 'আমার বর্তমান লোকেশন ব্যবহার করুন', locationNext: 'লোকেশন কনফার্ম করে এগিয়ে যান', photo: 'প্রোফাইলের ছবি বেছে নিন', skip: 'এড়িয়ে যান', finish: 'প্রোফাইল তৈরি করুন', mismatch: 'পাসওয়ার্ড দুটি মিলছে না।', back: 'পেছনে যান', service: 'ইলেকট্রিশিয়ান', step: 'ধাপ ১ / ৫' },
};
// Each context has independent signup state plus switches that delay/fail requests. This
// makes stale lookup, duplicate-submit and partial-photo-save races reproducible without users.
async function setup(language, width = 390, verificationMode = 'demo') {
  const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : 844 }, geolocation: { latitude: 23.8103, longitude: 90.4125 }, permissions: ['geolocation'] });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const state = { registered: 0, uploaded: 0, profile: null, failPhoto: false, expirePhoto: false, rejectRegistration: false, bodies: [], errors: [] };
  state.areaRequests = [];
  await page.route('**/api/geocode?*', async route => {
    const query = new URL(route.request().url()).searchParams;
    state.areaRequests.push(Object.fromEntries(query));
    if (state.failArea) return route.fulfill({ status: 503, json: { code: 'geocoding_unavailable' } });
    if (state.emptyArea) return route.fulfill({ json: [] });
    const name = state.areaName || (query.get('language') === 'bn' ? 'ঢাকা' : 'Dhaka');
    if (state.holdArea) await new Promise(resolve => { state.releaseArea = resolve; state.onAreaPending?.(); });
    // Reverse geocoders return the nearest feature, not necessarily the selected pin.
    await route.fulfill({ json: [{ name, latitude: 23.81, longitude: 90.41 }] });
    state.onAreaDelivered?.();
  });
  page.on('pageerror', error => state.errors.push(error.message));
  await page.route('**/api/me', route => route.fulfill(state.profile ? { json: state.profile } : { status: 401, json: { code: 'session_expired' } }));
  await page.route('**/api/auth/register', async route => {
    state.registered++;
    const data = route.request().postDataJSON(); state.bodies.push(data);
    if (state.holdRegistration) await new Promise(resolve => { state.releaseRegistration = resolve; state.onPending?.(); });
    if (state.rejectRegistration) return route.fulfill({ status: 409, json: { code: 'already_exists' } });
    const { password, code, challengeId, ...profile } = data;
    if (verificationMode === 'sms' && (challengeId !== signupChallenge || code !== '123456'))
      return route.fulfill({ status: 400, json: { code: 'otp_invalid' } });
    state.profile = { ...profile, id: 'auth-test', photoUrl: null, demoVerified: false, phoneVerified: verificationMode === 'sms', verificationMode, badges: [] };
    if (state.loseSignupResponse) return route.abort('connectionreset');
    await new Promise(resolve => setTimeout(resolve, 150));
    return route.fulfill({ status: 201, json: { token: null, profile: state.profile } });
  });
  await page.route('**/api/me/photo', async route => {
    state.uploaded++;
    if (state.holdPhoto) await new Promise(resolve => { state.releasePhoto = resolve; state.onPending?.(); });
    if (state.expirePhoto) { state.profile = null; return route.fulfill({ status: 401, json: { code: 'session_expired' } }); }
    if (state.failPhoto) return route.fulfill({ status: 503, json: { code: 'service_unavailable' } });
    state.profile.photoUrl = '/uploads/test.png';
    return route.fulfill({ json: state.profile });
  });
  const mapRoot = path.join(root, 'backend/ElakarTechnician.Api/wwwroot');
  for (const asset of ['/map.html', '/map.js', '/vendor/leaflet/leaflet.js', '/vendor/leaflet/leaflet.css'])
    await page.route(url => url.pathname === asset, route => route.fulfill({ path: path.join(mapRoot, asset) }));
  await page.route('**/api/config', route => {
    // Keep the existing map fallback fixture while supplying the app's identity mode.
    if (route.request().frame() !== page.mainFrame())
      return route.fulfill({ status: 503, json: { code: 'unavailable' } });
    return route.fulfill({ json: { verificationMode, badgePaymentMode: 'demo' } });
  });
  await page.goto(web + '/auth');
  if (language === 'en') await page.getByRole('button', { name: 'ইংরেজিতে দেখুন', exact: true }).click();
  const c = copy[language];
  const button = name => page.getByRole('button', { name, exact: true });
  const field = name => page.getByLabel(name, { exact: true });
  const snapshot = async step => {
    await page.screenshot({ path: path.join(output, `auth-${language}-${step}-${width}.png`) });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${language} ${step} fits ${width}px`);
  };
  return { context, page, state, c, button, field, snapshot };
}
// Reusable happy-path steps drive the rendered form rather than setting internal app state.
async function credentials(f) {
  await f.field(f.c.name).fill('Signup Test'); await f.field(f.c.phone).fill('01712345678');
  await f.field(f.c.password).fill('Signup-test-password!'); await f.field(f.c.confirm).fill('Signup-test-password!');
  await f.button(f.c.next).click(); await f.page.waitForURL('**/auth/details');
  await details(f);
}
async function details(f) {
  const bn = f.c === copy.bn;
  check(await f.field(bn ? 'জন্মতারিখ' : 'Date of birth').getAttribute('type') === 'date', 'DOB uses a date picker instead of a text field');
  await f.field(bn ? 'বর্তমান ঠিকানা' : 'Present address').fill('  Private present address  ');
  await f.field(bn ? 'স্থায়ী ঠিকানা' : 'Permanent address').fill('  Private permanent address  ');
  await f.button(bn ? 'পুরুষ' : 'Male').click();
  await f.field(bn ? 'জন্মতারিখ' : 'Date of birth').fill('2000-02-29');
  await f.button(f.c.next).click(); await f.page.waitForURL('**/auth/service');
}
async function location(f) {
  await f.button(f.c.service).click(); await f.page.waitForURL('**/auth/location');
  check(await f.button(f.c.locationNext).isDisabled(), 'location needs a pin and area');
  check(await f.field(f.c.area).count() === 0, 'signup no longer asks users to type an approximate area');
  await f.button(f.c.gps).click();
  await f.page.waitForFunction(label => [...document.querySelectorAll('[role=button]')].some(el => el.textContent === label && el.getAttribute('aria-disabled') !== 'true'), f.c.locationNext);
  await f.page.getByTestId('signup-detected-area').filter({ hasText: f.c === copy.bn ? 'ঢাকা' : 'Dhaka' }).waitFor();
  check(f.state.areaRequests.some(q => q.latitude === '23.8103' && q.longitude === '90.4125' && !q.q), 'GPS coordinates automatically resolve an area');
  await f.snapshot('location'); await f.button(f.c.locationNext).click(); await f.page.waitForURL('**/auth/photo');
}
async function selectPin(page, latitude, longitude) {
  // Exercise the same validated iframe message as a Leaflet tap/drag.
  await page.evaluate(point => {
    const frame = document.querySelector('iframe');
    window.dispatchEvent(new MessageEvent('message', {
      source: frame.contentWindow, origin: new URL(frame.src).origin,
      data: JSON.stringify({ type: 'elakar-location', ...point }),
    }));
  }, { latitude, longitude });
}
// Exercise reverse lookup failure/retry, late replies, language changes and searched pins.
// The selected coordinates must remain paired with their latest detected public area label.
async function areaCases(language) {
  const f = await setup(language); const { page, state, c, button } = f;
  const unavailable = language === 'bn'
    ? 'এই পিনের এলাকার নাম পাওয়া যায়নি। আবার চেষ্টা করুন বা অন্য জায়গায় পিন বসান।'
    : 'Could not find an area for this location. Try again or choose another pin.';
  const retry = language === 'bn' ? 'আবার চেষ্টা করুন' : 'Try again';
  await credentials(f); await button(c.service).click(); await page.waitForURL('**/auth/location');
  state.failArea = true; await button(c.gps).click();
  await page.getByText(unavailable, { exact: true }).waitFor();
  check(await button(c.locationNext).isDisabled(), `${language}: failed area lookup cannot advance`);
  state.failArea = false; state.emptyArea = true; await button(retry).click();
  await page.getByText(unavailable, { exact: true }).waitFor();
  check(await button(c.locationNext).isDisabled(), `${language}: unmapped pin shows retry and cannot advance`);
  state.emptyArea = false; await button(retry).click(); await button(c.locationNext).click({ trial: true });
  check(state.areaRequests.length === 3, `${language}: retry resolves the same pin without reselecting GPS`);

  state.holdArea = true; state.areaName = 'Old pending area';
  const pending = new Promise(resolve => { state.onAreaPending = resolve; });
  await selectPin(page, 23.82, 90.42); await pending;
  check(await button(c.locationNext).isDisabled() && !(await page.getByTestId('signup-detected-area').textContent()).includes('Dhaka'), `${language}: changing pin immediately invalidates the previous area`);
  state.holdArea = false; state.areaName = 'New selected area';
  await selectPin(page, 23.83, 90.43); await button(c.locationNext).click({ trial: true });
  const delivered = new Promise(resolve => { state.onAreaDelivered = resolve; });
  state.releaseArea(); await delivered;
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  check(await page.getByTestId('signup-detected-area').textContent() === 'New selected area', `${language}: late old lookup never overwrites the current pin area`);

  state.areaName = null;
  await button(language === 'bn' ? 'ইংরেজিতে দেখুন' : 'বাংলায় দেখুন').click();
  const switched = language === 'bn' ? copy.en : copy.bn;
  await button(switched.locationNext).click({ trial: true });
  check(await page.getByTestId('signup-detected-area').textContent() === (language === 'bn' ? 'Dhaka' : 'ঢাকা'), `${language}: switching language refreshes the detected name`);
  check(state.areaRequests.at(-1).latitude === '23.83' && state.areaRequests.at(-1).longitude === '90.43', 'language switch preserves the adjusted coordinates');

  await page.route('**/api/places/suggest?*', route => route.fulfill({ json: [{ name: 'Gazipur search result', latitude: 24.01, longitude: 90.41 }] }));
  state.areaName = 'Gazipur, '.repeat(30);
  await page.getByLabel(language === 'bn' ? 'Search a place' : 'লোকেশন সার্চ করুন', { exact: true }).fill('Gazipur');
  await button(language === 'bn' ? 'Search' : 'সার্চ করুন').click();
  await button('Gazipur search result').click(); await button(switched.locationNext).click({ trial: true });
  check(state.areaRequests.at(-1).latitude === '24.01' && (await page.getByTestId('signup-detected-area').textContent()).length <= 160, 'search-result selection resolves an area within API length limits');
  await button(switched.locationNext).click(); await page.waitForURL('**/auth/photo');
  await button(switched.skip).click(); await page.waitForURL('**/profile');
  check(state.bodies[0].area === state.areaName.slice(0, 160).trimEnd() && state.bodies[0].latitude === 24.01 && state.bodies[0].longitude === 90.41, 'latest selected area and original search coordinates are submitted together');
  check(state.errors.length === 0, 'area flows have no browser runtime errors');
  await f.context.close();
}
// Validate required private fields and calendar bounds, then confirm the draft stays in memory
// across Back/language changes instead of appearing in URLs or browser storage.
async function privateValidation(language) {
  const f = await setup(language); const { page, c, field, button, state } = f;
  const bn = language === 'bn';
  await field(c.name).fill('Private Test'); await field(c.phone).fill('01712345678');
  await field(c.password).fill('Signup-test-password!'); await field(c.confirm).fill('Signup-test-password!');
  await button(c.next).click(); await page.waitForURL('**/auth/details');
  await button(c.next).click(); await page.getByRole('alert').waitFor();
  check(new URL(page.url()).pathname === '/auth/details' && state.registered === 0, language + ': required private details block advancement');
  await field(bn ? 'বর্তমান ঠিকানা' : 'Present address').fill('x');
  await button(c.next).click(); await page.getByRole('alert').waitFor();
  check(new URL(page.url()).pathname === '/auth/details', 'one-character present address cannot advance');
  await field(bn ? 'বর্তমান ঠিকানা' : 'Present address').fill('Private present address');
  await button(c.next).click(); await page.getByRole('alert').waitFor();
  check(new URL(page.url()).pathname === '/auth/details', 'permanent address is required');
  await field(bn ? 'স্থায়ী ঠিকানা' : 'Permanent address').fill('Private permanent address');
  const birthDate = field(bn ? 'জন্মতারিখ' : 'Date of birth');
  check(await birthDate.getAttribute('type') === 'date', language + ': DOB is a calendar input');
  check(await birthDate.getAttribute('max') === new Date().toISOString().slice(0, 10) && await birthDate.getAttribute('min') === '0001-01-01', language + ': picker excludes future dates without an age gate');
  await birthDate.fill('2000-02-29');
  await button(c.next).click(); await page.getByRole('alert').waitFor();
  check(new URL(page.url()).pathname === '/auth/details', 'gender is required');
  await button(bn ? 'নারী' : 'Female').click();
  const workshop = field(bn ? 'ওয়ার্কশপের ঠিকানা (যদি থাকে)' : 'Workshop address (optional)');
  await workshop.fill('x'); await button(c.next).click(); await page.getByRole('alert').waitFor();
  check(new URL(page.url()).pathname === '/auth/details', 'nonempty workshop needs at least two characters');
  await workshop.fill('   ');
  for (const date of ['', '2999-01-01']) {
    await field(bn ? 'জন্মতারিখ' : 'Date of birth').fill(date); await button(c.next).click();
    await page.getByRole('alert').waitFor();
    check(new URL(page.url()).pathname === '/auth/details', language + ': invalid DOB ' + date + ' cannot advance');
  }
  await birthDate.fill('2000-02-29');
  await button(c.next).click(); await page.waitForURL('**/auth/service');
  await button(c.back).click(); await page.waitForURL('**/auth/details');
  check(await field(bn ? 'বর্তমান ঠিকানা' : 'Present address').inputValue() === 'Private present address', 'Back retains private address draft');
  check(await birthDate.inputValue() === '2000-02-29', 'Back retains the selected calendar date');
  check(!page.url().includes('Private') && await page.evaluate(() => !JSON.stringify([localStorage, sessionStorage]).includes('Private present address')), 'private draft remains out of URL and browser storage');
  await page.setViewportSize({ width: 320, height: 568 });
  await f.snapshot('details');
  await birthDate.scrollIntoViewIfNeeded(); await f.snapshot('date-picker');
  await f.context.close();
}
// Cover bilingual/narrow layouts first, then photo failure/expiry, browser-history behavior
// and saving locks. Contexts are closed per scenario; the suite closes its browser in finally.
async function smsJourney(language) {
  const f = await setup(language, 390, 'sms');
  const bn = language === 'bn';
  const sendLabel = bn ? 'এসএমএস কোড পাঠান' : 'Send SMS code';
  const codeLabel = bn ? '৬ সংখ্যার এসএমএস কোড' : '6-digit SMS code';
  const verified = bn ? 'ফোন নম্বর যাচাই করা হয়েছে' : 'Phone number verified';
  const finish = bn ? 'নম্বর যাচাই করে ছবি ছাড়া প্রোফাইল তৈরি করুন' : 'Verify and create profile without photo';
  let sends = 0;
  let atCapacity = true;
  const challenge = (challengeId, delivery) => ({
    challengeId, delivery,
    expiresAt: new Date(Date.now() + 300000).toISOString(),
    resendAt: new Date(Date.now() + 60000).toISOString(),
  });
  try {
    await f.page.route('**/api/auth/phone-verification/send', route => {
      assert.deepEqual(route.request().postDataJSON(), { phone: '01712345678' });
      if (atCapacity) return route.fulfill({ status: 429, json: { code: 'otp_send_limit' } });
      sends++;
      return route.fulfill({ json: challenge(signupChallenge, 'unknown') });
    });
    await credentials(f);
    await location(f);
    await f.button(sendLabel).click();
    await f.page.getByText(bn ? /৩০ মিনিট পর আবার চেষ্টা/ : /Try again in 30 minutes/).waitFor();
    check(sends === 0 && f.state.registered === 0, language + ': reaching the cap leaves signup unsubmitted');
    atCapacity = false;
    await f.button(sendLabel).click();
    await f.field(codeLabel).fill(bn ? '১২৩৪৫৬' : '123456');
    // A committed registration may lose its HTTP response; sign-in recovers the
    // existing account without consuming the code or spending an SMS a second time.
    if (bn) {
      f.state.loseSignupResponse = true;
      await f.page.route('**/api/auth/login', route => {
        const credentials = route.request().postDataJSON();
        assert.equal(credentials.phone, f.state.profile.phone);
        assert.equal(credentials.password, 'Signup-test-password!');
        return route.fulfill({ json: { token: null, profile: f.state.profile } });
      });
    }
    await f.button(finish).click();
    if (bn) {
      await f.button('সাইন ইন করে অ্যাকাউন্ট দেখুন').click();
      await f.button(f.c.skip).click();
    }
    await f.page.waitForURL('**/profile');
    await f.page.getByText(verified, { exact: true }).waitFor();
    check(sends === 1 && f.state.registered === 1 && f.state.profile.phoneVerified,
      language + ': signup completes with one SMS and one account, including uncertain delivery');

    f.state.profile.phoneVerified = false;
    f.state.profile.demoVerified = true;
    let issued = 0;
    await f.page.route('**/api/me/phone-verification/send', route => {
      issued++;
      return route.fulfill({ json: challenge(accountChallenge, 'accepted') });
    });
    await f.page.route('**/api/me/phone-verification/confirm', route => {
      assert.deepEqual(route.request().postDataJSON(), { challengeId: accountChallenge, code: '654321' });
      f.state.profile.phoneVerified = true;
      return route.fulfill({ json: f.state.profile });
    });
    await f.page.reload();
    await f.button('এসএমএস কোড পাঠান').or(f.button('Send SMS code')).waitFor();
    if (!bn && await f.button('এসএমএস কোড পাঠান').isVisible()) await f.button('ইংরেজিতে দেখুন').click();
    await f.button(sendLabel).click();
    await f.field(codeLabel).fill(bn ? '৬৫৪৩২১' : '654321');
    await f.button(bn ? 'ফোন নম্বর যাচাই করুন' : 'Verify phone number').click();
    await f.page.getByText(verified, { exact: true }).waitFor();
    check(issued === 1 && f.state.profile.phoneVerified && !f.state.errors.length,
      language + ': a demo-verified provider completes real verification from Profile');
  } finally {
    await f.context.close();
  }
}

async function passwordRecoveryJourney(language, loseConfirmation = false) {
  const f = await setup(language, language === 'bn' ? 320 : 390, 'sms');
  const bn = language === 'bn';
  const phone = '01712345678';
  const newPassword = 'New-provider-password!';
  const challengeId = '00000000-0000-4000-8000-000000000003';
  const forgot = bn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?';
  const send = bn ? 'এসএমএস কোড পাঠান' : 'Send SMS code';
  const code = bn ? '৬ সংখ্যার এসএমএস কোড' : '6-digit SMS code';
  const reset = bn ? 'পাসওয়ার্ড রিসেট করুন' : 'Reset password';
  let sends = 0, confirms = 0, logins = 0;
  try {
    await f.page.route('**/api/auth/password-reset/send', route => {
      assert.deepEqual(route.request().postDataJSON(), { phone });
      sends++;
      if (sends === 1) return route.fulfill({ status: 429, json: { code: 'otp_send_limit' } });
      return route.fulfill({ json: {
        challengeId, delivery: 'accepted',
        expiresAt: new Date(Date.now() + 300000).toISOString(),
        resendAt: new Date(Date.now() + 60000).toISOString(),
      } });
    });
    await f.page.route('**/api/auth/password-reset/confirm', route => {
      const body = route.request().postDataJSON();
      confirms++;
      if (body.code === '111111') return route.fulfill({ status: 400, json: { code: 'otp_invalid' } });
      assert.deepEqual(body, { phone, challengeId, code: '012345', newPassword });
      return loseConfirmation ? route.abort('connectionreset') : route.fulfill({ status: 204 });
    });
    await f.page.route('**/api/auth/login', route => {
      logins++;
      assert.deepEqual(route.request().postDataJSON(), { phone, password: newPassword });
      f.state.profile = { id: 'reset-test', phone, name: 'Recovery Test', service: 'Electrician',
        area: 'Dhaka', latitude: 23.81, longitude: 90.41, phoneVerified: true, verificationMode: 'sms', badges: [] };
      return route.fulfill({ json: { profile: f.state.profile, token: null } });
    });
    await f.page.getByRole('tab', { name: f.c.signin, exact: true }).click();
    await f.button(forgot).click();
    await f.page.waitForURL('**/auth/password-reset');
    if (!loseConfirmation) {
      await f.button(f.c.back).click();
      await f.button(forgot).waitFor();
      check(sends === 0, language + ': leaving recovery returns to sign-in without requesting a code');
      await f.button(forgot).click();
    }
    await f.page.getByText(bn ? /সেই নম্বরে এসএমএস পাওয়ার সুযোগ থাকতে হবে/ : /you can receive SMS on that number/).waitFor();
    await f.field(bn ? 'অ্যাকাউন্টের ফোন নম্বর' : 'Registered phone number').fill(bn ? '০১৭১২৩৪৫৬৭৮' : phone);
    await f.button(send).click();
    await f.page.getByText(bn ? /৩০ মিনিট পর আবার চেষ্টা/ : /Try again in 30 minutes/).waitFor();
    check(sends === 1 && await f.field(code).count() === 0, language + ': recovery displays the shared SMS limit');
    await f.button(send).click();
    await f.field(code).fill('111111');
    await f.field(bn ? 'নতুন পাসওয়ার্ড' : 'New password').fill(newPassword);
    await f.field(f.c.confirm).fill('Different-password!');
    await f.button(reset).click();
    await f.page.getByText(f.c.mismatch, { exact: true }).waitFor();
    check(confirms === 0, language + ': password mismatch preserves SMS attempts');
    await f.field(f.c.confirm).fill(newPassword);
    await f.button(reset).click();
    await f.page.getByText(bn ? /কোডটি ভুল/ : /The code is incorrect/).waitFor();
    await f.field(code).fill(bn ? '০১২৩৪৫' : '012345');
    await f.snapshot('password-reset');
    await f.button(reset).click();
    await f.page.waitForURL(url => url.pathname === '/auth' && url.searchParams.get('mode') === 'signin');
    const feedback = loseConfirmation ? /We couldn’t confirm the reset/ :
      bn ? /সব ডিভাইস থেকে সাইন আউট করা হয়েছে/ : /signed out on all devices/;
    await f.page.getByText(feedback).waitFor();
    check(confirms === 2 && logins === 0 && sends === 2 && await f.field(f.c.password).inputValue() === '',
      language + ': reset returns to sign-in without retaining a password or automatically repeating a request');
    check(await f.field(f.c.phone).inputValue() === phone, language + ': sign-in retains only the registered number');
    await f.field(f.c.password).fill(newPassword);
    await f.button(f.c.signin).click();
    await f.page.waitForURL('**/profile');
    check(logins === 1 && f.state.errors.length === 0, language + ': provider explicitly signs in with the new password');
  } finally {
    await f.context.close();
  }
}

async function run() {
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  for (const language of ['en', 'bn']) await passwordRecoveryJourney(language);
  await passwordRecoveryJourney('en', true);
  for (const language of ['en', 'bn']) await smsJourney(language);
  for (const language of ['en', 'bn']) await privateValidation(language);
  for (const language of ['en', 'bn']) await areaCases(language);
  for (const language of ['en', 'bn']) {
    const f = await setup(language, language === 'bn' ? 320 : 390); const { page, c, field, button, state } = f;
    const active = page.getByRole('tab', { name: c.signup, exact: true });
    check(await active.evaluate(el => getComputedStyle(el).backgroundColor === 'rgb(38, 95, 138)'), `${language}: active signup tab is blue`);
    check(await active.getByText(c.signup, { exact: true }).evaluate(el => getComputedStyle(el).color === 'rgb(255, 255, 255)'), 'active text is white');
    await page.getByRole('tab', { name: c.signin, exact: true }).click();
    await page.getByText(language === 'bn' ? /ডেমো মোডে এসএমএস দিয়ে পাসওয়ার্ড রিসেট করা যায় না/ : /SMS password recovery is unavailable in demo mode/).waitFor();
    check(await button(language === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?').count() === 0,
      language + ': demo sign-in explains SMS availability');
    check(await field(c.confirm).count() === 0 && await field(c.name).count() === 0, 'sign-in remains phone/password only');
    check(await page.getByRole('tab', { name: c.signin, exact: true }).evaluate(el => getComputedStyle(el).backgroundColor === 'rgb(38, 95, 138)'), 'signin active tab is blue');
    await page.getByRole('tab', { name: c.signup, exact: true }).click();
    await button(c.next).click();
    await page.getByRole('alert').waitFor();
    check(new URL(page.url()).pathname === '/auth' && state.registered === 0, 'empty credentials stay on first step');
    await field(c.name).fill('Signup Test'); await field(c.phone).fill('123');
    await button(c.next).click();
    check(new URL(page.url()).pathname === '/auth', 'invalid phone cannot advance');
    await field(c.name).fill('Signup Test'); await field(c.phone).fill('01712345678'); await field(c.password).fill('Signup-test-password!'); await field(c.confirm).fill('different-password!');
    await button(c.next).click(); await page.getByText(c.mismatch, { exact: true }).waitFor();
    check(new URL(page.url()).pathname === '/auth' && state.registered === 0, 'mismatched passwords cannot advance or register');
    await f.snapshot('credentials'); await credentials(f);
    const cards = await Promise.all(['Electrician', 'Fridge Technician', 'TV Technician', 'AC Technician'].map((name, i) => page.getByRole('button', { name: language === 'en' ? name : ['ইলেকট্রিশিয়ান', 'ফ্রিজ টেকনিশিয়ান', 'টিভি টেকনিশিয়ান', 'এসি টেকনিশিয়ান'][i], exact: true }).boundingBox()));
    check(cards.every((box, i) => box && (!i || box.y > cards[i - 1].y)), 'four services form a vertical list');
    await f.snapshot('service'); await button(c.back).click(); await page.waitForURL('**/auth/details');
    await button(c.back).click(); await page.waitForURL('**/auth');
    check(await field(c.confirm).inputValue() === 'Signup-test-password!', 'back preserves credential draft');
    await button(c.next).click(); await page.waitForURL('**/auth/details'); await details(f); await location(f); await f.snapshot('photo');
    await button(c.back).click(); await page.waitForURL('**/auth/location');
    await button(c.locationNext).click({ trial: true });
    check(await page.getByTestId('signup-detected-area').textContent() === (language === 'bn' ? 'ঢাকা' : 'Dhaka'), 'back restores detected area and pin');
    await button(c.locationNext).click(); await page.waitForURL('**/auth/photo');
    check(state.registered === 0, 'no account created before final step');
    await button(c.skip).click(); await page.waitForURL('**/profile');
    check(state.registered === 1 && state.uploaded === 0, 'Skip creates exactly one account without uploading a photo');
    check(state.bodies[0].presentAddress === 'Private present address' && state.bodies[0].permanentAddress === 'Private permanent address' && state.bodies[0].workshopAddress === null && state.bodies[0].gender === 'male' && state.bodies[0].dateOfBirth === '2000-02-29', 'private fields normalize whitespace, optional workshop and selected DOB to API date');
    check(state.bodies[0].service === 'Electrician' && state.bodies[0].area === (language === 'bn' ? 'ঢাকা' : 'Dhaka') && state.bodies[0].latitude === 23.8103 && state.bodies[0].longitude === 90.4125 && !('confirmPassword' in state.bodies[0]), 'registration sends detected area and original GPS coordinates, not geocoder coordinates');
    check(!page.url().includes('Signup-test') && await page.evaluate(() => !JSON.stringify(localStorage).includes('Signup-test')), 'credentials do not leak to URL or localStorage');
    check(state.errors.length === 0, 'no browser runtime errors: ' + state.errors.join(';'));
    await button(c.back).click(); await page.waitForURL('**/choose');
    check(await page.getByTestId('onboarding-title').count() === 0, language + ': completed signup Back leaves the auth stack without an onboarding bounce');
    await page.getByRole('button', { name: language === 'bn' ? 'কাজ করুন' : 'Work', exact: true }).click();
    await page.waitForURL('**/profile');
    check(state.registered === 1, 'returning from Choose reuses the newly registered account');
    await f.context.close();
  }
  // Registration and photo upload are separate writes: retry the second without repeating first.
  const f = await setup('en', 1280); await credentials(f); await location(f);
  const chooser = f.page.waitForEvent('filechooser'); await f.button(f.c.photo).click();
  await (await chooser).setFiles(path.join(root, 'assets/images/logo.png'));
  await f.page.getByTestId('signup-photo-preview').waitFor(); check(true, 'selected photo previews before account creation');
  await f.snapshot('photo'); f.state.failPhoto = true;
  await f.button(f.c.finish).dblclick();
  await f.page.getByText('The service is temporarily unavailable.', { exact: true }).waitFor();
  check(f.state.registered === 1 && f.state.uploaded === 1 && new URL(f.page.url()).pathname === '/auth/photo', 'photo failure retains final step after single registration');
  f.state.failPhoto = false; await f.button('Try again').click(); await f.page.waitForURL('**/profile');
  check(f.state.registered === 1 && f.state.uploaded === 2, 'photo retry never registers a second account');
  await f.context.close();
  const expired = await setup('en'); await credentials(expired); await location(expired);
  const expiredChooser = expired.page.waitForEvent('filechooser'); await expired.button(expired.c.photo).click();
  await (await expiredChooser).setFiles(path.join(root, 'assets/images/logo.png'));
  await expired.page.getByTestId('signup-photo-preview').waitFor(); expired.state.expirePhoto = true;
  await expired.button(expired.c.finish).click();
  await expired.button('Sign in').click();
  await expired.page.getByRole('tab', { name: 'Sign in', exact: true }).waitFor();
  check(expired.state.registered === 1, 'expired photo session offers working sign-in recovery without registering again');
  await expired.context.close();
  // Browser file chooser fixtures cover cancel/unsupported/oversized files before any write.
  const invalid = await setup('en'); await credentials(invalid); await location(invalid);
  let pick = invalid.page.waitForEvent('filechooser'); await invalid.button(invalid.c.photo).click();
  await (await pick).setFiles([]);
  check(await invalid.button(invalid.c.skip).isEnabled(), 'picker cancellation leaves Skip usable');
  pick = invalid.page.waitForEvent('filechooser'); await invalid.button(invalid.c.photo).click();
  await (await pick).setFiles({ name: 'unsupported.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') });
  await invalid.page.getByText('Choose a JPEG or PNG image up to 3 MB.', { exact: true }).waitFor();
  check(invalid.state.registered === 0 && await invalid.button(invalid.c.finish).isDisabled(), 'unsupported photo cannot be uploaded');
  pick = invalid.page.waitForEvent('filechooser'); await invalid.button(invalid.c.photo).click();
  const large = Buffer.concat([fs.readFileSync(path.join(root, 'assets/images/logo.png')), Buffer.alloc(3 * 1024 * 1024)]);
  await (await pick).setFiles({ name: 'large.png', mimeType: 'image/png', buffer: large });
  await invalid.page.getByText('Choose a JPEG or PNG image up to 3 MB.', { exact: true }).waitFor();
  check(invalid.state.registered === 0 && await invalid.button(invalid.c.skip).isEnabled(), 'oversized photo rejected without trapping signup');
  invalid.state.rejectRegistration = true; await invalid.button(invalid.c.skip).click();
  await invalid.page.getByText('An account with this phone number already exists. Sign in instead.', { exact: true }).waitFor();
  check(new URL(invalid.page.url()).pathname === '/auth/photo', 'registration failure keeps draft available');
  await invalid.button(invalid.c.back).click(); await invalid.page.waitForURL('**/auth/location');
  await invalid.button(invalid.c.back).click(); await invalid.page.waitForURL('**/auth/service');
  await invalid.button(invalid.c.back).click(); await invalid.page.waitForURL('**/auth/details');
  await invalid.button(invalid.c.back).click(); await invalid.page.waitForURL('**/auth');
  check(await invalid.field(invalid.c.name).inputValue() === 'Signup Test', 'registration error can return to edit credentials');
  await invalid.button('বাংলায় দেখুন').click();
  check(await invalid.field(copy.bn.name).inputValue() === 'Signup Test', 'language switch preserves draft');
  await invalid.button('ইংরেজিতে দেখুন').click(); await invalid.button(invalid.c.next).click();
  await invalid.page.waitForURL('**/auth/details');
  await invalid.field('Present address').waitFor();
  await invalid.page.goBack(); await invalid.page.waitForURL('**/auth');
  check(await invalid.field(invalid.c.phone).inputValue() === '01712345678', 'browser back preserves draft');
  await invalid.page.goForward(); await invalid.page.waitForURL('**/auth/details');
  // Router 58 retains the auth tree on Forward; credentials remain memory-only.
  await invalid.field('Present address').waitFor();
  await invalid.button(invalid.c.back).click();
  await invalid.page.waitForURL('**/auth');
  check(await invalid.field(invalid.c.name).inputValue() === 'Signup Test' &&
    await invalid.field(invalid.c.phone).inputValue() === '01712345678' &&
    await invalid.field(invalid.c.password).inputValue() === 'Signup-test-password!',
    'browser forward retains the signup draft without rebuilding the flow');
  await invalid.button(invalid.c.next).click(); await invalid.page.waitForURL('**/auth/details');
  await invalid.page.reload(); await invalid.page.waitForURL('**/auth');
  check(await invalid.field(copy.bn.password).inputValue() === '', 'reload discards credentials and redirects later steps');
  await invalid.context.close();
  // Hold each write until history navigation has been attempted, proving submitted drafts
  // cannot become editable or submit twice while their response is still pending.
  for (const pendingKind of ['registration', 'photo']) {
    const pending = await setup('en'); await credentials(pending); await location(pending);
    if (pendingKind === 'photo') {
      const picker = pending.page.waitForEvent('filechooser'); await pending.button(pending.c.photo).click();
      await (await picker).setFiles(path.join(root, 'assets/images/logo.png'));
      await pending.page.getByTestId('signup-photo-preview').waitFor();
      pending.state.holdPhoto = true;
    } else pending.state.holdRegistration = true;
    const requestPending = new Promise(resolve => { pending.state.onPending = resolve; });
    await pending.button(pendingKind === 'photo' ? pending.c.finish : pending.c.skip).click();
    await requestPending;
    await pending.button('Loading…').waitFor();
    await pending.button(pending.c.back).click();
    check(new URL(pending.page.url()).pathname === '/auth/photo', `${pendingKind}: app Back cannot exit while saving`);
    await pending.page.goBack();
    await pending.page.waitForFunction(() => document.querySelector('[data-testid="location-screen"]') || [...document.querySelectorAll('[role=button]')].some(el => el.textContent === 'Loading…'));
    check(await pending.page.getByTestId('location-screen').count() === 0, `${pendingKind}: browser Back cannot expose an editable submitted draft`);
    await pending.button('Loading…').waitFor();
    check(await pending.button(pending.c.skip).isDisabled(), `${pendingKind}: returning to photo keeps submission locked`);
    for (let earlier = 0; earlier < 2; earlier++) {
      await pending.page.goBack(); await pending.button('Loading…').waitFor();
    }
    check(await pending.field('Present address').count() === 0, pendingKind + ': browser history cannot expose editable private details while saving');
    if (pendingKind === 'photo') pending.state.releasePhoto(); else pending.state.releaseRegistration();
    await pending.page.waitForURL('**/profile');
    check(pending.state.registered === 1 && pending.state.uploaded === (pendingKind === 'photo' ? 1 : 0), `${pendingKind}: navigation during saving does not duplicate requests`);
    await pending.context.close();
  }
  // A fresh context cannot deep-link into a later step without its in-memory prerequisite draft.
  for (const route of ['details', 'service', 'location', 'photo']) {
    const g = await setup('en'); await g.page.goto(web + '/auth/' + route); await g.page.waitForURL('**/auth');
    check(true, `fresh ${route} deep link returns to credentials`); await g.context.close();
  }
  console.log(`\n${checks} auth checks passed.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
