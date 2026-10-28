/* Invoked by test-api.py --browser while its isolated fixture API is running. */
// Requires a served web app, Playwright/browser and the caller's real disposable legacy API.
// The Python owner removes the database/account after this UI reader/quiz/payment journey.
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const base = 'http://127.0.0.1:5099/api';
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8081';
(async () => {
  const browser = await chromium.launch({headless:true,channel:process.env.ELAKAR_BROWSER_CHANNEL || 'chrome'});
  try {
    const response = await fetch(base + '/auth/register', {method:'POST',headers:{'Content-Type':'application/json','X-Elakar-Client':'native'},body:JSON.stringify({
      name:'Learning UI Fixture',phone:'01888888888',password:'Learning-ui-test-only!234',service:'Electrician',area:'Isolated test area',latitude:23.81,longitude:90.41,
      presentAddress:'12 Test Road',permanentAddress:'34 Test Road',workshopAddress:null,gender:'other',dateOfBirth:'2000-02-29',
    })});
    if (response.status !== 201) throw new Error('Cannot register learning fixture');
    const account=await response.json();
    const context=await browser.newContext({viewport:{width:390,height:844}});
    // Keep app requests intact while redirecting their destination to the isolated API port.
    await context.route('**/api/**',async route=>{
      const url = new URL(route.request().url());
      const response=await route.fetch({url:base + url.pathname.slice('/api'.length) + url.search});
      await route.fulfill({response});
    });
    const page=await context.newPage();
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(web+'/auth', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByRole('button',{name:'ইংরেজিতে দেখুন',exact:true}).click();
    await page.getByRole('tab',{name:'Sign in',exact:true}).click();
    await page.getByLabel('Phone number',{exact:true}).fill('01888888888');
    await page.getByLabel('Password',{exact:true}).fill('Learning-ui-test-only!234');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.getByTestId('profile-badge-fundamental').getByRole('button',{name:'Unlock',exact:true}).click();
    await page.getByTestId('module-next-step').click();
    for(let i=0;i<2;i++){
      await page.getByRole('button',{name:'Complete lesson',exact:true}).click();
      await page.getByTestId('module-next-step').click();
    }
    // First fail below the legacy 80% threshold; no simulated payment action may appear.
    for(let i=0;i<10;i++){
      await page.getByRole('button',{name:i<7?'0':'1',exact:true}).click();
      await page.getByRole('button',{name:i===9?'Finish quiz':'Next question',exact:true}).click();
    }
    await page.getByText('7/10',{exact:true}).waitFor();
    if(await page.getByRole('button',{name:'Simulate bKash payment · BDT 200',exact:true}).count())throw new Error('Failed result offered payment');
    console.log('PASS browser rejects payment after 7/10');
    // Reread the required lessons in Bengali, then pass exactly at the threshold.
    await page.getByRole('button',{name:'বাংলায় দেখুন',exact:true}).click();
    await page.getByRole('button',{name:'পাঠ পর্যালোচনা করুন',exact:true}).click();
    await page.getByTestId('module-next-step').click();
    for(let i=0;i<2;i++){
      await page.getByRole('button',{name:'পাঠ শেষ করুন',exact:true}).click();
      await page.getByTestId('module-next-step').click();
    }
    const output=path.resolve(__dirname,'../.local/ui-checks');
    fs.mkdirSync(output,{recursive:true});
    await page.screenshot({path:path.join(output,'quiz-bn-fixture.png')});
    for(let i=0;i<10;i++){
      await page.getByRole('button',{name:i<8?'০':'১',exact:true}).click();
      await page.getByRole('button',{name:i===9?'কুইজ শেষ করুন':'পরের প্রশ্ন',exact:true}).click();
    }
    await page.getByText('৮/১০',{exact:true}).waitFor();
    console.log('PASS Bengali lesson-review retry and 8/10 result');
    await page.getByRole('button',{name:'সম্পন্ন',exact:true}).click();
    await page.getByText('অগ্রগতি (১০০%)',{exact:true}).waitFor();
    console.log('PASS legacy successful result retains 100% module despite review-counter reset');
    await page.getByTestId('module-next-step').click();
    await page.getByRole('button',{name:'পরে করব',exact:true}).click();
    await page.getByRole('button',{name:'পেছনে যান',exact:true}).click();
    await page.waitForURL('**/profile');
    // Resume the stored qualifying attempt from profile rather than retaking its quiz.
    await page.getByRole('button',{name:/অসম্পূর্ণ ব্যাজ অর্জন শেষ করুন/}).click();
    await page.getByText('৮/১০',{exact:true}).waitFor();
    console.log('PASS profile resumes persisted pending payment without a separate badges page');
    await page.getByRole('button',{name:'বিকাশ পেমেন্টের অনুকরণ · ২০০ টাকা',exact:true}).click();
    await page.getByText('ব্যাজ অর্জিত হয়েছে',{exact:true}).waitFor();
    // Confirm the award through a separate API read, beyond the UI's success message.
    const profile=await (await fetch(base+'/me',{headers:{Authorization:'Bearer '+account.token}})).json();
    if(profile.badges.length!==1 || profile.badges[0]!=='fundamental')throw new Error('Badge was not persisted');
    await page.screenshot({path:path.join(output,'badge-earned-bn-fixture.png')});
    if(errors.length)throw new Error(errors.join('; '));
    console.log('PASS simulated payment awards a persistent badge with no browser errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
