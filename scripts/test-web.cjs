/* Run against the local demo API and Expo web server. Only the account created here is deleted. */
// End-to-end smoke journey: requires the running demo API/database, served Expo web app and
// Playwright/browser. Unlike route-fixture suites, this creates a real temporary provider,
// persists profile/photo changes and checks guest discovery after sign-out.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
const output = path.join(root, '.local/ui-checks');
fs.mkdirSync(output, { recursive: true });
let accountId;
let browser;
let count = 0;
function check(value, label) { if (!value) throw new Error(label); console.log('PASS ' + label); count++; }
async function english(page) {
  const button = page.getByRole('button', { name: 'ইংরেজিতে দেখুন', exact: true });
  if (await button.count()) await button.click();
}
async function visible(page, text) { await page.getByText(text, { exact: true }).first().waitFor({state:'visible'}); }
// This browser uses granted GPS for signup, then a separate guest context denies GPS to
// exercise manual location selection. Only reverse-geocoding labels are made deterministic.
async function run() {
  browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, geolocation: { latitude: 23.8103, longitude: 90.4125 }, permissions: ['geolocation'] });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Keep the persisted-account journey deterministic without hitting public
  // geocoding on every run. test:auth covers lookup failures/races/languages.
  await page.route('**/api/geocode?*', route => {
    if (new URL(route.request().url()).searchParams.has('q')) return route.continue();
    return route.fulfill({ json: [{ name: 'UI test area', latitude: 23.81, longitude: 90.41 }] });
  });
  await page.goto(web + '/auth');
  await visible(page, 'আপনার প্রোফাইল তৈরি করুন');
  await page.screenshot({ path: path.join(output, 'auth-bn.png') });
  check(true, 'Bengali registration screen renders');
  await english(page);
  await page.getByLabel('Full name', { exact: true }).fill('UI Test Technician');
  const phone = '019' + Date.now().toString().slice(-8);
  const password = 'Local-ui-test-only!234';
  await page.getByLabel('Phone number', { exact: true }).fill(phone);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.waitForURL('**/auth/details');
  await page.getByLabel('Present address', { exact: true }).fill('UI private present address');
  await page.getByLabel('Permanent address', { exact: true }).fill('UI private permanent address');
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Date of birth', { exact: true }).fill('2000-02-29');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.waitForURL('**/auth/service');
  await page.getByRole('button', { name: 'Electrician', exact: true }).click();
  await page.waitForURL('**/auth/location');
  await page.getByRole('button', { name: 'Use my current location', exact: true }).click();
  await page.frameLocator('iframe[title="OpenStreetMap"]').locator('.pin').waitFor();
  await page.frameLocator('iframe[title="OpenStreetMap"]').locator('#map').click({ position: { x: 800, y: 440 } });
  await page.getByTestId('signup-detected-area').filter({ hasText: 'UI test area' }).waitFor();
  await page.getByRole('button', { name: 'Confirm location and continue', exact: true }).click();
  await page.waitForURL('**/auth/photo');
  check(true, 'separate service/location screens and adjusted-pin confirmation');
  const registration = page.waitForResponse(response => response.url().endsWith('/api/auth/register') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  const response = await registration;
  if (response.status() !== 201) throw new Error('Registration failed: ' + await response.text());
  const registrationProfile = (await response.json()).profile;
  // Retain the server-issued identity for narrowly scoped final cleanup, even if later steps fail.
  accountId = registrationProfile.id;
  check(registrationProfile.presentAddress === 'UI private present address' && registrationProfile.dateOfBirth === '2000-02-29' && registrationProfile.workshopAddress === null, 'private details persist with ISO birth date and optional workshop');
  await visible(page, 'UI Test Technician');
  await page.getByRole('button', { name: 'Complete demo verification', exact: true }).click();
  await visible(page, 'Phone verification simulated');
  check(true, 'registration and clearly simulated verification persist');
  await page.getByRole('button', { name: 'View Full Profile', exact: true }).click();
  await page.waitForURL('**/profile/details');
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await page.waitForURL('**/profile/edit');
  // Use a repository PNG to exercise the actual upload/save path and reload persistence.
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose profile photo', exact: true }).click();
  await (await chooser).setFiles(path.join(root, 'assets/images/logo.png'));
  await page.getByTestId('profile-photo-preview').locator('img[alt="UI Test Technician"]').waitFor();
  check(true, 'selected profile photo previews before Save');
  await page.getByLabel('Approximate area', { exact: true }).fill('UI updated area');
  await page.getByLabel('Present address', { exact: true }).fill('UI edited present address');
  await page.getByLabel('Workshop address (optional)', { exact: true }).fill('UI private workshop');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.waitForURL('**/profile/details');
  await visible(page, 'Profile saved');
  await page.reload(); await english(page);
  await visible(page, 'UI edited present address');
  check(true, 'profile changes are saved and rehydrate after reload');
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await page.getByTestId('profile-editor-summary').locator('img[alt="UI Test Technician"]').waitFor();
  check(true, 'profile photo persists after Save and reload');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.waitForURL('**/profile/details');
  await page.getByRole('button', { name: 'Back to profile', exact: true }).click();
  await page.waitForURL('**/profile');
  await page.getByTestId('profile-badge-fundamental').getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.getByTestId('module-next-step').waitFor();
  check(await page.getByTestId('module-next-step').isEnabled(), 'published provider course exposes its next required lesson');
  await page.getByRole('button', { name: 'বাংলায় দেখুন', exact: true }).click();
  await page.getByTestId('module-next-step').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(output, 'published-course-bn-mobile.png') });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Bengali module progress fits a phone-size viewport');
  await page.goto(web + '/profile');
  await english(page);
  await visible(page, 'UI Test Technician');
  check(true, 'HttpOnly session survives page reload');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForURL('**/choose');
  await page.goto(web + '/profile');
  await english(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
  check(await page.getByText('UI Test Technician', { exact: true }).count() === 0, 'sign-out protects the private profile');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('tab', { name: 'Sign in', exact: true }).click();
  await page.getByLabel('Phone number', { exact: true }).fill(phone);
  await page.getByLabel('Password', { exact: true }).fill('incorrect-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await visible(page, 'Phone number or password is incorrect.');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await visible(page, 'UI Test Technician');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForURL('**/choose');
  check(true, 'invalid login feedback and real password sign-in work');

  // A fresh cookie jar proves discovery is public and saved providers remain visible after sign-out.
  // The Call assertion checks that a contact control exists, not that a phone call connects.
  const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guestPage = await guest.newPage();
  guestPage.setDefaultTimeout(20000);
  guestPage.on('pageerror', error => errors.push(error.message));
  await guestPage.goto(web + '/mechanics?category=Electrician');
  await english(guestPage);
  await guestPage.getByRole('button', { name: 'Use my current location', exact: true }).click();
  await visible(guestPage, 'GPS is unavailable or permission was denied. Select a location on the map.');
  // The iframe element can be attached before Leaflet installs its click handler.
  await guestPage.frameLocator('iframe[title="OpenStreetMap"]').locator('.pin').waitFor();
  await guestPage.locator('iframe').focus();
  await guestPage.locator('iframe').scrollIntoViewIfNeeded();
  const mapBox = await guestPage.locator('iframe').boundingBox();
  // The floating panel covers the map center on short screens; choose a visible point,
  // then use the provider's saved point to keep this discovery fixture independent of map zoom.
  await guestPage.mouse.click(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height * 0.7);
  // Wait for the iframe's real postMessage to be applied before setting the fixture point.
  await guestPage.getByRole('button', { name: 'Search Electrician', exact: true }).click({ trial: true });
  await guestPage.evaluate(point => {
    const frame = document.querySelector('iframe');
    window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, origin: new URL(frame.src).origin,
      data: JSON.stringify({ type: 'elakar-location', latitude: point.latitude, longitude: point.longitude }) }));
  }, registrationProfile);
  const discovery = guestPage.waitForResponse(response => response.url().includes('/api/providers?'), { timeout: 30000 });
  await guestPage.getByRole('button', { name: 'Search Electrician', exact: true }).click();
  const discoveryResponse = await discovery;
  if (discoveryResponse.status() !== 200) throw new Error('Discovery failed: ' + await discoveryResponse.text());
  const discoveryData = await discoveryResponse.json();
  check(discoveryData.items.every(item => ['presentAddress', 'permanentAddress', 'workshopAddress', 'gender', 'dateOfBirth'].every(key => !(key in item))), 'public discovery excludes every private field');
  if (!discoveryData.items.some(item => item.id === accountId)) {
    throw new Error('Saved provider not found: ' + JSON.stringify({ request: discoveryResponse.url(), savedPoint: { latitude: registrationProfile.latitude, longitude: registrationProfile.longitude }, results: discoveryData }));
  }
  await guestPage.getByRole('button', { name: 'Change search location', exact: true }).waitFor();
  await guestPage.screenshot({path:path.join(output, 'guest-before-results.png')});
  await visible(guestPage, 'UI Test Technician');
  await guestPage.getByRole('button', { name: 'Call UI Test Technician', exact: true }).waitFor();
  await guestPage.screenshot({ path: path.join(output, 'guest-results-en-mobile.png') });
  check(true, 'guest with denied GPS finds signed-out provider through manual map selection');
  check(await guestPage.getByText('UI updated area', { exact: true }).count() > 0, 'only updated public area is displayed');
  await guestPage.getByRole('button', { name: 'বাংলায় দেখুন', exact: true }).click();
  await visible(guestPage, '৫০০ মিটারের মধ্যে টেকনিশিয়ান');
  await guestPage.screenshot({ path: path.join(output, 'guest-results-bn-mobile.png') });
  check(await guestPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Bengali results fit the mobile viewport');
  await guestPage.goto(web + '/mechanics?category=TV%20Mechanic');
  await english(guestPage);
  await guestPage.frameLocator('iframe[title="OpenStreetMap"]').locator('#map').click({ position: { x: 175, y: 480 } });
  await guestPage.getByRole('button', { name: 'Search TV Technician', exact: true }).click();
  await visible(guestPage, 'No providers found within 500 m');
  check(true, 'empty results retain the fixed radius');
  check(errors.length === 0, 'no browser runtime errors: ' + errors.join('; '));
  console.log('\n' + count + ' web checks passed. Screenshots: .local/ui-checks');
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  // Cleanup targets this captured ID plus fixture name; the password is read locally and passed
  // via the PostgreSQL environment. Other providers and their uploaded files are preserved.
  if (accountId) {
    if (!/^[0-9a-f-]{36}$/i.test(accountId)) throw new Error('Invalid cleanup account ID');
    const password = fs.readFileSync(path.join(root, '.local/db-password.txt'), 'utf8').trim();
    const psql = path.join(root, '.local/pgsql/bin/psql.exe');
    execFileSync(psql, ['-h','127.0.0.1','-p',process.env.ELAKAR_TEST_DB_PORT || '55432','-U','elakar','-d',process.env.ELAKAR_TEST_DATABASE || 'elakar','-v','ON_ERROR_STOP=1','-c',
      "DELETE FROM providers WHERE id='" + accountId + "' AND name='UI Test Technician'"], {env:{...process.env,PGPASSWORD:password},stdio:'pipe'});
    const uploads = path.join(root, 'backend/ElakarTechnician.Api/wwwroot/uploads');
    if (fs.existsSync(uploads)) for (const file of fs.readdirSync(uploads))
      if (file.startsWith(accountId + '-')) fs.unlinkSync(path.join(uploads, file));
  }
});
