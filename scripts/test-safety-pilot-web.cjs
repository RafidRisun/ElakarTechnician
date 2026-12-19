// Called by test-api.py --safety-pilot --browser with its disposable account and model.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function run() {
  const base = process.env.ELAKAR_REAL_API_URL;
  const token = process.env.ELAKAR_PILOT_TEST_TOKEN;
  assert.ok(base && token, 'Start with the disposable Python pilot fixture');
  const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8082';
  const browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/api/**', async route => {
      const request = route.request();
      const { pathname, search } = new URL(request.url());
      const response = await route.fetch({
        url: base + pathname.slice('/api'.length) + search,
        headers: { ...request.headers(), Authorization: 'Bearer ' + token, 'X-Elakar-Client': 'native' },
      });
      await route.fulfill({ response, headers: {
        ...response.headers(), 'access-control-allow-origin': new URL(web).origin,
        'access-control-allow-credentials': 'true',
      } });
    });
    const button = name => page.getByRole('button', { name, exact: true });
    const text = value => page.getByText(value, { exact: true });
    const reply = name => page.getByRole('textbox', { name, exact: true });
    await page.goto(web + '/badge-intro?badge=safety');
    await button('এআই কুইজ পরীক্ষা করুন').click();
    await button('কুইজ শুরু করুন').click();
    await text('অনুশীলনের প্রশ্ন 1?').waitFor();
    const first = 'Rong dekhe safe bola jay na.';
    await reply('আপনার উত্তর').fill(first);
    await button('ইংরেজিতে দেখুন').click();
    await text('Practice question 1?').waitFor();
    assert.equal(await reply('Your reply').inputValue(), first);
    await button('Send reply').click();
    await text('Practice question 2?').waitFor();
    const thread = await page.locator('body').innerText();
    assert.ok(thread.indexOf('Practice question 1?') < thread.indexOf(first));
    assert.ok(thread.indexOf(first) < thread.indexOf('Practice question 2?'));
    assert.ok(!thread.includes('Cloudflare Workers AI'));
    await page.reload();
    await text('অনুশীলনের প্রশ্ন 2?').waitFor();
    await text(first).waitFor();
    await reply('আপনার উত্তর').fill('দক্ষ ব্যক্তির সাহায্য নেব।');
    await button('উত্তর পাঠান').click();
    await text('অনুশীলনের প্রশ্ন 3?').waitFor();
    await button('ইংরেজিতে দেখুন').click();
    for (let n = 3; n <= 5; n++) {
      await text('Practice question ' + n + '?').waitFor();
      await reply('Your reply').fill('My answer for turn ' + n);
      await button('Send reply').click();
    }
    await text('Quiz score: 4/5').waitFor();
    assert.equal(await text('Fixture reason').count(), 5);
    assert.equal(await reply('Your reply').count(), 0);
    await button('বাংলায় দেখুন').click();
    await text('কুইজের স্কোর: ৪/৫').waitFor();
    assert.equal(await text('অনুশীলনের কারণ').count(), 5);
    assert.deepEqual(errors, []);
    console.log('PASS bilingual mobile browser practice, language switch, draft, persisted answers, refresh and five-turn feedback');
  } catch (error) {
    console.error('Visible fixture screen:', await page.locator('body').innerText(), errors);
    throw error;
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
