// A local browser exercises the signed-in screens against owned HTTP fixtures.
// No financial network requests or external transfers are made.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {fixture} = require('./test-modular-learning-web.cjs');

const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8082';
const output = path.resolve(__dirname, '../.local/ui-checks/invoices');
const button = (page, name) => page.getByRole('button', {name, exact:true});
const provider = {id:'provider-fixture', name:'ইনভয়েস পরীক্ষক', phone:'01700000000', service:'Electrician', area:'ঢাকা', demoVerified:true, badges:[]};
const pass = {id:'older-final-pass', badge:'fundamental', score:7, total:8, passed:true, qualifiesBadge:true, paid:false, priceBdt:200};
const snapshot = {reference:'100001', providerName:provider.name, badge:pass.badge, courseRevision:'previous-revision', amountBdt:200,
  recipient:'01671048227', supportPhone:'01671048227', createdAt:'2026-11-23T21:30:00Z', enabled:false, version:0};
const labels = {
  en: {pay:'Pay · BDT 200', resume:'Complete pending badge · Fundamental', view:'View invoice · Fundamental · 100001', back:'Back to profile',
    download:'Download PDF', support:'For an incorrect or duplicate transfer, contact support at 01671048227.',
    reference:'Make sure to add 100001 in the reference while sending the amount.',
    active:'Your badge is active. Keep this invoice for your records.', disabled:'Your badge has been disabled.'},
  bn: {pay:'পেমেন্ট করুন · ৳২০০', resume:'ব্যাজের পেমেন্টে যান · মৌলিক দক্ষতা', view:'ইনভয়েস দেখুন · মৌলিক দক্ষতা · 100001', back:'প্রোফাইলে ফিরুন',
    download:'পিডিএফ ডাউনলোড করুন', support:'ভুল করে বা একাধিকবার টাকা পাঠালে সহায়তার জন্য 01671048227 নম্বরে যোগাযোগ করুন।',
    reference:'টাকা পাঠানোর সময় রেফারেন্সে অবশ্যই 100001 লিখুন।', active:'আপনার ব্যাজ চালু আছে। ইনভয়েসটি নিজের কাছে রাখুন।', disabled:'আপনার ব্যাজ বন্ধ করা হয়েছে।'},
};

async function journey(browser, language) {
  const context = await browser.newContext({viewport:{width:390,height:844}});
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let invoice;
    let creates = 0;
    const course = fixture();
    course.revision = 'new-revision';
    await context.route('**/api/**', async route => {
      const endpoint = new URL(route.request().url()).pathname.slice('/api'.length);
      const respond = json => route.fulfill({json});
      if (endpoint === '/config') return respond({badgePaymentMode:'manual'});
      if (endpoint === '/me') return respond({...provider, badges:invoice?.enabled ? [pass.badge] : []});
      if (endpoint === '/courses/fundamental') return respond(course);
      if (endpoint === '/me/pending-badges') return respond(invoice ? [] : [pass]);
      if (endpoint === '/me/invoices') return respond(invoice ? [invoice] : []);
      if (endpoint === '/attempts/' + pass.id) return respond(pass);
      if (endpoint === '/attempts/' + pass.id + '/invoice') {
        creates++;
        assert.equal(route.request().method(), 'POST');
        invoice ??= {...snapshot};
        return respond(invoice);
      }
      if (endpoint === '/me/invoices/' + snapshot.reference && invoice) return respond(invoice);
      return route.fulfill({status:404, json:{code:'not_found'}});
    });
    const copy = labels[language];
    await page.goto(web+'/profile');
    if (language === 'en') await button(page,'ইংরেজিতে দেখুন').click();
    await button(page,copy.resume).waitFor();
    await page.getByTestId('profile-badge-fundamental').getByRole('button').click();
    await button(page,language === 'en' ? 'Complete pending badge' : 'ব্যাজের পেমেন্টে যান').click();
    await button(page,copy.pay).click();
    await page.getByText(copy.reference,{exact:true}).waitFor();
    await page.getByText(copy.support,{exact:true}).waitFor();
    await page.getByText(snapshot.providerName,{exact:true}).filter({visible:true}).waitFor();
    await fs.mkdir(output,{recursive:true});
    const downloading = page.waitForEvent('download', {timeout:60000});
    await button(page,copy.download).click();
    const download = await downloading;
    const filename = 'Elakar-Invoice-100001-'+language+'.pdf';
    assert.equal(download.suggestedFilename(),filename);
    const file = path.join(output,filename);
    await download.saveAs(file);
    const bytes = await fs.readFile(file);
    assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    assert.ok(bytes.length>3000);
    await button(page,copy.back).click();
    for (const [enabled,version,notice] of [[true,1,copy.active],[false,2,copy.disabled]]) {
      invoice = {...invoice,enabled,version};
      await button(page,copy.view).click();
      await page.getByText(notice,{exact:enabled}).waitFor();
      assert.equal(await page.getByText(copy.reference,{exact:true}).count(),0);
      await button(page,copy.back).click();
    }
    course.completed = course.lessonCount;
    course.passedQuizIds = course.quizzes.map(quiz => quiz.id);
    await page.getByTestId('profile-badge-fundamental').getByRole('button').click();
    await page.getByTestId('module-next-step').click();
    await page.getByText(copy.disabled,{exact:false}).waitFor();
    assert.equal(creates,1);
    assert.deepEqual(errors,[]);
    console.log('PASS '+language+' older qualification, manual invoice, PDF download, activation and revocation');
  } finally {
    await context.close();
  }
}
(async()=>{
  const browser = await chromium.launch({headless:true,channel:process.env.ELAKAR_BROWSER_CHANNEL||'chrome'});
  try { for(const language of ['bn','en']) await journey(browser,language); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
