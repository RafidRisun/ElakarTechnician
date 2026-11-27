/* Called by test-course-admin.py --browser against its disposable API/database. */
// Requires the served web app and Playwright/browser. Credentials arrive via environment
// from the Python fixture owner; real draft/publish/image writes target its disposable database.
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), ts = require('typescript');
const work = path.resolve(__dirname, '../.local/course-admin');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8082';
const apiUrl = new URL(process.env.ELAKAR_ADMIN_API || 'http://localhost:5102/api');
if (apiUrl.hostname === '127.0.0.1') apiUrl.hostname = 'localhost';
const api = apiUrl.href.replace(/\/$/, '');
const username = process.env.ELAKAR_ADMIN_USERNAME, password = process.env.ELAKAR_ADMIN_PASSWORD;
const compiled = ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../src/i18n/admin.ts'), 'utf8'), { compilerOptions:{module:ts.ModuleKind.CommonJS} }).outputText;
const translations={exports:{}};new Function('exports','module',compiled)(translations.exports,translations);
const uploaded=[];let checks=0;
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const check=(value,label)=>{assert.ok(value,label);checks++;console.log('PASS '+label);};
const c=language=>language==='bn'?translations.exports.adminBn:translations.exports.adminEn;
// Fill the matching English/Bengali pair, optionally selecting a repeated quiz question index.
async function pair(page,copy,key,a,b,index){
  const en=page.getByLabel(`${key} · ${copy.adminEnglish}`,{exact:true}),bn=page.getByLabel(`${key} · ${copy.adminBengali}`,{exact:true});
  await (index===undefined?en.last():en.nth(index)).fill(a);
  await (index===undefined?bn.last():bn.nth(index)).fill(b);
}
async function tab(page,copy,key){await page.getByRole('tab',{name:copy[key],exact:true}).click();}
async function login(page){
  await page.getByTestId('admin-username').fill(username);await page.getByTestId('admin-password').fill(password);
  await page.getByTestId('admin-login-submit').click();
}
async function saved(page,copy){await page.getByText(copy.adminSaved,{exact:true}).waitFor();}
async function publish(page,copy){await page.getByTestId('admin-publish').click();await page.getByText(copy.adminPublishSuccess,{exact:true}).waitFor();}
async function adminGet(context,id){const r=await context.request.get(api+'/admin/courses/'+id);assert.equal(r.status(),200);return r.json();}

// Exercise real Course Studio forms and authenticated cookie requests, then return the recorded
// upload paths to Python so it can remove only assets created during this journey.
(async()=>{
  assert.ok(username&&password,'Disposable admin credentials are required');
  const browser=await chromium.launch({headless:true,channel:process.env.ELAKAR_BROWSER_CHANNEL||'chrome'});
  try{
    for(const language of ['en','bn']){
      const copy=c(language),context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage(),errors=[];
      page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
      page.on('response',async r=>{if(r.url().endsWith('/api/admin/images')){const image=await r.json();console.log('UPLOAD '+r.status()+' '+JSON.stringify(image));if(r.ok())uploaded.push(image.src);}});
      // API cookies are set on localhost, matching the exported client's origin.
      await page.goto(web+'/admin');await page.waitForURL('**/admin/login');
      if(language==='en')await page.getByTestId('admin-language').click();
      await login(page);await page.waitForURL('**/admin');await page.getByTestId('admin-course-common-safety').waitFor();
      check(true,language+': separate web login opens database course catalogue');
      await page.screenshot({path:path.join(work,'catalogue-'+language+'.png'),fullPage:true});
      // English creates a complete draft including every rich block and combined quiz. Bengali
      // reopens that saved course to prove the same content is editable in the second language.
      if(language==='en'){
        await page.getByTestId('admin-create-course').click();
        await pair(page,copy,copy.adminCourseTitle,'Browser admin course','ব্রাউজার প্রশাসক কোর্স');
        await page.getByTestId('admin-create-submit').click();await page.waitForURL('**/admin/courses/fundamental-all');
        await page.getByTestId('admin-publish').click();await page.getByText(copy.adminIssues,{exact:true}).waitFor();
        check(true,'incomplete UI draft cannot be published');
        await page.getByTestId('admin-add-lesson').click();
        await pair(page,copy,copy.adminTitle,'First lesson','প্রথম পাঠ');
        await page.getByTestId('admin-add-heading').click();await pair(page,copy,copy.adminText,'Read the guide','নির্দেশনাটি পড়ুন');
        await page.getByTestId('admin-add-paragraph').click();await pair(page,copy,copy.adminText,'English lesson content from the dashboard.','ড্যাশবোর্ড থেকে লেখা বাংলা পাঠ।');
        await page.getByTestId('admin-add-list').click();await pair(page,copy,copy.adminListItem+' 1','A safe first step','নিরাপদ প্রথম ধাপ');
        await page.getByTestId('admin-add-table').click();
        await pair(page,copy,copy.adminColumn+' 1','Tool','সরঞ্জাম');await pair(page,copy,copy.adminColumn+' 2','Purpose','কাজ');
        await pair(page,copy,copy.adminRow+' 1 · '+copy.adminColumn+' 1','Tester','টেস্টার');await pair(page,copy,copy.adminRow+' 1 · '+copy.adminColumn+' 2','Check','যাচাই');
        await page.getByTestId('admin-add-image').click();
        const uploadedResponse=page.waitForResponse(response=>response.url().endsWith('/api/admin/images')&&response.status()===200);
        const chooser=page.waitForEvent('filechooser');await button(page,copy.adminUpload).click();await(await chooser).setFiles(path.join(work,'browser-upload.png'));
        await uploadedResponse;
        await page.waitForFunction(label=>[...document.querySelectorAll('input')].some(input=>input.getAttribute('aria-label')===label&&input.value==='2'),copy.adminWidth);
        await pair(page,copy,copy.adminAlt,'Uploaded fixture diagram','আপলোড করা পরীক্ষার চিত্র');
        await page.getByTestId('admin-add-lesson').click();await pair(page,copy,copy.adminTitle,'Second lesson','দ্বিতীয় পাঠ');
        await page.getByTestId('admin-add-paragraph').click();await pair(page,copy,copy.adminText,'Second lesson content.','দ্বিতীয় পাঠের বিষয়বস্তু।');
        await tab(page,copy,'adminAssessment');await page.getByTestId('admin-add-quiz').click();
        await pair(page,copy,copy.adminTitle,'Combined lessons check','যৌথ পাঠের কুইজ');
        await page.getByLabel(copy.adminFirstLesson,{exact:true}).selectOption({index:1});
        await page.getByLabel(copy.adminLastLesson,{exact:true}).selectOption({index:2});
        const drawSize = page.getByLabel(copy.adminAttemptSize, { exact: true });
        check(await drawSize.inputValue() === '5', 'new quiz groups default to a random five-question draw');
        await page.getByTestId('admin-add-five-questions').click();
        await drawSize.selectOption('7');
        for(let i=0;i<10;i++){
          await pair(page,copy,copy.adminQuestion,'Question '+(i+1),'প্রশ্ন '+(i+1),i);
          for(let n=0;n<4;n++)await pair(page,copy,copy.adminOption+' '+(n+1),'Answer '+(i+1)+' option '+(n+1),'উত্তর '+(i+1)+' বিকল্প '+(n+1),i);
          await page.getByRole('radiogroup').nth(i).getByRole('radio').nth(i%4).click();
        }
        await page.getByTestId('admin-save-draft').click();await saved(page,copy);
        const detail=await adminGet(context,'fundamental-all');
        check(detail.course.lessons.length===2&&detail.course.lessons[0].blocks.length===5,'forms save ordered lessons and every rich block type to database');
        check(detail.course.quizzes[0].lessonIds.length===2&&detail.course.quizzes[0].attemptSize===7&&detail.course.quizzes[0].questions.length===10&&detail.course.quizzes[0].questions.every((q,i)=>q.answer===i%4),'combined quiz range, seven-question draw and all ten answer keys persist');
        check(!detail.publishedRevision,'saving a complete draft still does not publish it');
        await publish(page,copy);
        check(!!(await adminGet(context,'fundamental-all')).publishedRevision,'Publish exposes a validated complete database revision');
      }else{
        await page.getByTestId('admin-course-fundamental-all').getByRole('button',{name:copy.adminOpenCourse,exact:true}).click();
        await page.waitForURL('**/admin/courses/fundamental-all');
        await tab(page,copy,'adminAssessment');
        const selected=await page.getByLabel(copy.adminLastLesson,{exact:true}).locator('option:checked').textContent();
        check(selected.includes('২.')&&selected.includes('দ্বিতীয় পাঠ'),'Bengali editor shows saved combined lesson boundary');
        const drawSize = page.getByLabel(copy.adminAttemptSize, { exact: true });
        const format = page.getByLabel(copy.adminQuizFormat, { exact: true });
        const previous = (await adminGet(context, 'fundamental-all')).course.quizzes[0];
        check(await drawSize.inputValue() === '7', 'Bengali editor reopens the saved random draw size');
        for (let batch = 0; batch < 4; batch++) await page.getByTestId('admin-add-five-questions').click();
        check(await drawSize.inputValue() === '7', 'expanding the bank to thirty leaves the draw size unchanged');
        await drawSize.selectOption('30');
        check(await page.getByTestId('admin-remove-last-question').isDisabled(), 'a bank cannot shrink below its selected draw size');
        await drawSize.selectOption('1');
        await drawSize.selectOption('5');
        await page.getByTestId('admin-save-draft').click(); await saved(page, copy);
        const expanded = (await adminGet(context, 'fundamental-all')).course.quizzes[0];
        assert.deepEqual(expanded.questions.slice(0, 10), previous.questions);
        check(expanded.attemptSize === 5 && expanded.questions.length === 30, 'Bengali editor saves a five-from-thirty draft with all authored questions intact');
        await page.getByTestId('admin-remove-last-question').click();
        await button(page, copy.adminKeepEditing).click();
        check(await page.getByRole('radiogroup').count() === 30, 'cancelling bank reduction retains every question');
        await format.selectOption('10');
        await button(page, copy.adminDelete).last().click();
        await format.selectOption('bank');
        await drawSize.selectOption('5');
        await page.getByTestId('admin-save-draft').click(); await saved(page, copy);
        const converted = (await adminGet(context, 'fundamental-all')).course.quizzes[0];
        assert.deepEqual(converted.questions, previous.questions);
        check(converted.attemptSize === 5, 'confirmed fixed conversion and conversion back to a bank preserve the selected ten questions');
        await tab(page,copy,'adminContent');
        await page.getByRole('button',{name:'১. প্রথম পাঠ',exact:true}).click();
        await page.getByLabel(`${copy.adminText} · ${copy.adminBengali}`,{exact:true}).last().fill('হালনাগাদ বাংলা পাঠ।');
        await page.getByTestId('admin-save-draft').click();await saved(page,copy);await publish(page,copy);
        check(true,'Bengali content can be edited, saved and published without JSON');
      }
      // Preview uses the learner renderer; inspect desktop/phone fit before unsaved-change guards.
      await tab(page,copy,'adminPreview');
      const preview=page.getByTestId('admin-preview-content');
      await preview.getByText(language==='en'?'Read the guide':'নির্দেশনাটি পড়ুন',{exact:true}).waitFor();
      await preview.getByRole('img',{name:language==='en'?'Uploaded fixture diagram':'আপলোড করা পরীক্ষার চিত্র',exact:true}).waitFor();
      check(true,language+': learner-renderer preview contains bilingual rich content and uploaded image');
      await page.screenshot({path:path.join(work,'preview-'+language+'-desktop.png'),fullPage:true});
      await page.setViewportSize({width:390,height:844});
      await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth);
      check(true,language+': dashboard preview fits phone viewport');
      await page.screenshot({path:path.join(work,'preview-'+language+'-mobile.png'),fullPage:true});
      await page.setViewportSize({width:1280,height:900});await tab(page,copy,'adminContent');
      await page.getByRole('button',{name:language==='en'?'1. First lesson':'১. প্রথম পাঠ',exact:true}).click();
      const title=page.getByLabel(`${copy.adminTitle} · ${copy.adminEnglish}`,{exact:true});
      await title.fill('Unsaved temporary lesson');
      await button(page,copy.adminBackCourses).click();await page.getByText(copy.adminLeaveTitle,{exact:true}).waitFor();
      await button(page,copy.adminKeepEditing).click();check(await title.inputValue()==='Unsaved temporary lesson',language+': cancelled navigation retains unsaved edits');
      await button(page,copy.adminBackCourses).click();await button(page,copy.adminLeave).click();await page.waitForURL('**/admin');
      await page.getByTestId('admin-course-fundamental-all').getByRole('button',{name:copy.adminOpenCourse,exact:true}).click();
      await page.waitForURL('**/admin/courses/fundamental-all');
      check(await page.getByLabel(`${copy.adminTitle} · ${copy.adminEnglish}`,{exact:true}).inputValue()==='First lesson',language+': confirmed departure discards changes and reopens saved data');
      if(language==='en'){
        // Concurrent editor update produces a real409 and must retain local text.
        const stale=await adminGet(context,'fundamental-all');stale.course.title+=' by another editor';
        const updated=await context.request.put(api+'/admin/courses/fundamental-all',{data:{course:stale.course,version:stale.version},headers:{'X-Elakar-Client':'web',Origin:web}});assert.equal(updated.status(),200);
        await page.getByLabel(`${copy.adminTitle} · ${copy.adminEnglish}`,{exact:true}).fill('Retain this local edit');
        await page.getByTestId('admin-save-draft').click();await page.getByText(copy.adminConflict,{exact:true}).waitFor();
        check(await page.getByLabel(`${copy.adminTitle} · ${copy.adminEnglish}`,{exact:true}).inputValue()==='Retain this local edit','stale Save retains draft and blocks silent overwrite');
        await page.getByTestId('admin-reload-course').click();await button(page,copy.adminDiscard).click();
        await page.getByText('Browser admin course by another editor',{exact:true}).waitFor();
      }
      await button(page,copy.adminBackCourses).click();await page.waitForURL('**/admin');
      // Inject one load-time expiry while keeping subsequent login/editing requests real.
      let expire=true;await page.route('**/api/admin/courses/common-safety',async route=>{
        if(expire&&route.request().method()==='GET'){expire=false;return route.fulfill({status:401,json:{code:'admin_session_expired'}});}return route.continue();
      });
      await page.getByTestId('admin-course-common-safety').getByRole('button',{name:copy.adminOpenCourse,exact:true}).click();
      await page.getByTestId('admin-login-submit').waitFor();await login(page);
      await page.getByTestId('admin-add-lesson').waitFor();
      check(true,language+': initial course-load expiry offers inline login and recovers editor');
      await button(page,copy.adminSignOut).click();await page.waitForURL('**/admin/login');
      check(!errors.length,language+': no browser runtime errors');
      await context.close();
    }
    console.log(checks+' real admin browser checks passed');
  }finally{fs.writeFileSync(path.join(work,'browser-uploads.json'),JSON.stringify(uploaded));await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
