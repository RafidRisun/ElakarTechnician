/* Date-only conversion must preserve the calendar day in every device time zone. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
// A separate Node process applies each TZ before Date is initialized; this checks conversion
// helpers without a browser/native picker or any account writes.
if (!process.env.ELAKAR_DATE_TEST_CHILD) {
  for (const tz of ['Asia/Dhaka', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    execFileSync(process.execPath, [__filename], { env: { ...process.env, TZ: tz, ELAKAR_DATE_TEST_CHILD: '1' }, stdio: 'inherit' });
  }
} else {
  const { pickerDateFromDraft, pickerDateToDraft, pickerDateToIso, utcToday } = require(path.resolve(__dirname, '../src/lib/private-details.ts'));
  for (const [draft, iso] of [['29/02/2000', '2000-02-29'], ['০১/০৩/২০০১', '2001-03-01'], ['01/01/0001', '0001-01-01']]) {
    const date = pickerDateFromDraft(draft);
    assert.equal(pickerDateToDraft(date), draft.replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6)));
    // Android's native dialog takes a UTC-day ISO string. Date.UTC(year, ...) changes years 0–99.
    assert.equal(new Date(pickerDateToIso(date) + 'T00:00:00.000Z').toISOString().slice(0, 10), iso);
    assert.equal(`${date.getFullYear().toString().padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, iso);
  }
  assert.equal(utcToday(new Date('2026-10-24T23:59:00Z')), '2026-10-24');
  assert.equal(pickerDateFromDraft('31/02/2000'), null);
  assert.equal(pickerDateFromDraft('29/02/1900'), null);
  assert.equal(pickerDateFromDraft('01/01/0000'), null);
  assert.equal(pickerDateFromDraft(''), null);
  assert.equal(pickerDateFromDraft('01/01/2999'), null);
  console.log(`PASS birth date leap day/early year/Bengali digits/blank/invalid/future/UTC boundary in ${process.env.TZ}`);
}
