/* Learning-only HTTP fixtures. No shipping curriculum, answer keys or account writes. */
// Requires a served web app and Playwright/browser. Default runs use only HTTP fixtures;
// ELAKAR_REAL_API_URL instead selects the disposable real-API journey provided by Python.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const web = process.env.ELAKAR_WEB_URL || 'http://localhost:8082';
const output = path.resolve(__dirname, '../.local/course-implementation/ui');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const clone = value => JSON.parse(JSON.stringify(value));
let browser, checks = 0;
function check(value, label) { assert.ok(value, label); checks++; console.log('PASS ' + label); }
const blocks = [
  { type:'heading', level:2, text:'Read the diagram', textBn:'চিত্রটি পড়ুন' },
  { type:'heading', level:3, text:'Before starting', textBn:'শুরু করার আগে' },
  { type:'paragraph', text:'Read this fixture carefully.', textBn:'এই পরীক্ষার পাঠটি মনোযোগ দিয়ে পড়ুন।' },
  { type:'list', items:['First step','Second step'], itemsBn:['প্রথম ধাপ','দ্বিতীয় ধাপ'] },
  { type:'table', headers:['Component','Purpose','Check'], headersBn:['উপাদান','উদ্দেশ্য','যাচাই'], rows:[['Switch','Isolation','Check first'],['Cable','Connection','Inspect']], rowsBn:[['সুইচ','বিচ্ছিন্ন করা','আগে যাচাই করুন'],['তার','সংযোগ','পরীক্ষা করুন']] },
  { type:'image', src:'/course-assets/browser-fixture.png', alt:'Fixture diagram', altBn:'পরীক্ষার চিত্র', width:400, height:200 },
];
// A small bilingual rich-block course models four lessons and three quizzes, including one
// combined group. Its public questions omit keys; the fixture handler grades zero answers.
function fixture() {
  const question = {questionText:'Choose a fixture option',questionBn:'পরীক্ষার একটি উত্তর বাছুন',options:['0','1','2','3'],optionsBn:['০','১','২','৩']};
  return { id:'browser-course', revision:'revision-one', schemaVersion:2, badge:'fundamental',title:'Browser fixture',titleBn:'ব্রাউজার পরীক্ষার পাঠ',completed:0,lessonCount:4,passPercent:80,questionCount:20,passedQuizIds:[], questions:[],
    lessons:Array.from({length:4},(_,i)=>({id:'lesson-'+(i+1),title:'Lesson '+(i+1),titleBn:'পাঠ '+(i+1),blocks:clone(blocks)})),
    quizzes:[['first',['lesson-1'],5],['combined',['lesson-2','lesson-3'],10],['last',['lesson-4'],5]].map(([id,lessonIds,n])=>({id,title:'Quiz '+id,titleBn:'কুইজ '+id,lessonIds,questions:Array.from({length:n},()=>clone(question))})) };
}
// A new browser context owns mutable fixture progress/attempts and controlled delay/error hooks.
// The real app UI, navigation and cache remain active while every API route is intercepted.
async function setup(course = fixture(), url='/quiz?badge=fundamental', language='en') {
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const page=await context.newPage(); page.setDefaultTimeout(8000);
  const state={course,posts:[],attempts:{},errors:[],postError:null,pending:null,payments:0};
  const profile={id:'learning-provider',name:'Learning Fixture',phone:'01712345678',service:'Electrician',area:'Fixture',latitude:23.81,longitude:90.41,photoUrl:null,demoVerified:true,badges:[]};
  state.profile=profile;
  page.on('pageerror',e=>state.errors.push(e.message));
  await context.route('**/course-assets/browser-fixture.png',route=>route.fulfill({body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAADklEQVQIHWP4z8DwH4QBAA/+A/2BZ8rPAAAAAElFTkSuQmCC','base64'),contentType:'image/png'}));
  let sessionExpired = false;
  const expiredResponse = {status:401,json:{code:'session_expired'}};
  await context.route('**/api/**',async route=>{
    const request=route.request(), p=new URL(request.url()).pathname.replace('/api','');
    if(p==='/config')return route.fulfill({json:{badgePaymentMode:'demo'}});
    if(sessionExpired)return route.fulfill(expiredResponse);
    if(p==='/me')return route.fulfill({json:profile});
    if(p==='/me/pending-badges')return state.pendingGetError ? route.fulfill({status:503,json:{code:state.pendingGetError}}) : route.fulfill({json:Object.values(state.attempts).filter(a=>a.passed&&(a.qualifiesBadge??true)&&!a.paid)});
    if(p==='/courses/'+state.course.badge&&request.method()==='GET'){
      sessionExpired = state.getError === 'session_expired';
      if(sessionExpired)return route.fulfill(expiredResponse);
      return state.getError ? route.fulfill({status:503,json:{code:state.getError}}) : route.fulfill({json:state.course});
    }
    if(request.method()==='POST'){
      state.posts.push({path:p,body:request.postDataJSON(),search:new URL(request.url()).search});
      if(state.pending)await state.pending;
      sessionExpired = state.postError === 'session_expired';
      if(sessionExpired)return route.fulfill(expiredResponse);
      if(state.postError)return route.fulfill({status:409,json:{code:state.postError}});
      if(p.includes('/lessons/')) {state.course.completed++;return route.fulfill({json:{completed:state.course.completed}});}
      if(p.includes('/quizzes/')||p.endsWith('/quiz')){
        const group=state.course.quizzes?.find(q=>p.endsWith('/'+q.id));
        const total=group?.questions.length||10;
        const score=request.postDataJSON().answers.filter(a=>a===0).length;
        const passed=score>=Math.ceil(total*.8);
        const a={id:'attempt-'+state.posts.length,badge:state.course.badge,score,total,quizId:group?.id||null,passed,paid:false,priceBdt:200,qualifiesBadge:group?group.id==='last':true};
        if(group&&passed)state.course.passedQuizIds.push(group.id);
        if(!passed)state.course.completed=group?state.course.lessons.findIndex(l=>l.id===group.lessonIds[0]):0;
        state.attempts[a.id]=a;return route.fulfill({json:a});
      }
      if(p.endsWith('/pay-demo')){state.payments++;const a=state.attempts[p.split('/')[2]];a.paid=true;profile.badges=['fundamental'];return route.fulfill({json:profile});}
    }
    if(p.startsWith('/attempts/'))return route.fulfill({json:state.attempts[p.split('/')[2]]});
    return route.fulfill({status:404,json:{code:'not_found'}});
  });
  await page.goto(web+url);
  if(language==='en')await button(page,'ইংরেজিতে দেখুন').click();
  const loading = language === 'bn' ? 'লোড হচ্ছে…' : 'Loading…';
  await page.getByText(loading, {exact:true}).filter({visible:true}).first().waitFor({state:'hidden'});
  return {context,page,state};
}
// Collect independent boundary failures so one unusable group does not hide the others.
async function initialRegressions() {
  const failures=[];
  for(const [name,run] of [
    ['five question group',async()=>{const c=fixture();c.completed=1;const s=await setup(c);try{await s.page.getByText('Question 1 of 5',{exact:true}).waitFor();check(true,'five-question group is usable before final lesson');}finally{await s.context.close();}}],
    ['combined boundary',async()=>{const c=fixture();c.completed=3;c.passedQuizIds=['first'];const s=await setup(c,'/lessons?badge=fundamental');try{await button(s.page,'Start the quiz').waitFor();check(await button(s.page,'Complete lesson').count()===0,'combined lessons 2–3 stop at their quiz');}finally{await s.context.close();}}],
    ['intermediate result',async()=>{const s=await setup(undefined,'/profile');try{s.state.attempts.early={id:'early',badge:'fundamental',score:4,total:5,passed:true,paid:false,priceBdt:200,qualifiesBadge:false};await s.page.goto(web+'/badge-complete?attempt=early');await button(s.page,'ইংরেজিতে দেখুন').click();await s.page.getByText('4/5',{exact:true}).waitFor();check(await button(s.page,'Simulate bKash payment · BDT 200').count()===0,'intermediate pass offers continuation without payment');}finally{await s.context.close();}}],
  ])try{await run();}catch(e){failures.push(name+': '+e.message);}
  if(failures.length)throw new Error(failures.join('\n'));
}
const copy={
  en:{complete:'Complete lesson',start:'Start the quiz',next:'Next question',finish:'Finish quiz',review:'Review lessons',continue:'Continue lessons',reload:'Reload course',profile:'Back to profile',later:'Maybe later',pay:'Simulate bKash payment · BDT 200',zero:'0',one:'1',language:'বাংলায় দেখুন',failed:'At least 80% is needed. Review this quiz group\'s lessons before another attempt.',changed:'The course has changed. Reload it to continue with the current lessons and questions.'},
  bn:{complete:'পাঠ শেষ করুন',start:'কুইজ শুরু করুন',next:'পরের প্রশ্ন',finish:'কুইজ শেষ করুন',review:'পাঠগুলো আবার পড়ুন',continue:'পরের পাঠ পড়ুন',reload:'কোর্স আবার লোড করুন',profile:'প্রোফাইলে ফিরুন',later:'পরে করব',pay:'বিকাশে ডেমো পেমেন্ট · ২০০ টাকা',zero:'০',one:'১',language:'ইংরেজিতে দেখুন',failed:'অন্তত ৮০% নম্বর প্রয়োজন। আবার চেষ্টা করার আগে এই কুইজের পাঠগুলো পড়ুন।',changed:'কোর্স পরিবর্তিত হয়েছে। বর্তমান পাঠ ও প্রশ্ন নিয়ে এগোতে কোর্স আবার লোড করুন।'}
};
// Drive answer controls question by question; duplicate mode synchronously clicks Finish twice
// to test the app's request lock rather than relying on Playwright's sequential click timing.
async function answer(page,c,total,correct=total,duplicate=false){
  for(let i=0;i<total;i++){
    await button(page,i<correct?c.zero:c.one).click();
    if(i===total-1&&duplicate)await button(page,c.finish).evaluate(el=>{el.click();el.click();});
    else await button(page,i===total-1?c.finish:c.next).click();
  }
}
// Share the module-hub journey with its focused suite while retaining this fixture/browser.
async function journey(language){
  await require('./test-module-progress-web.cjs').journey(language);
}
// Server error codes must replace stale forms with reload/review/sign-in recovery actions;
// a forged quizId in the URL cannot bypass authoritative progress.
async function recovery(language){
  const c=copy[language],course=fixture();course.completed=1;
  const {page,context,state}=await setup(course,'/quiz?badge=fundamental&quizId=last',language);
  try{
    await page.getByText(language==='en'?'Question 1 of 5':'প্রশ্ন ১ / ৫',{exact:true}).waitFor();
    check(true,language+': URL quizId cannot bypass the first unpassed group');
    state.postError='content_changed';await answer(page,c,5);await page.getByText(c.changed,{exact:true}).waitFor();
    check(await button(page,c.finish).count()===0,language+': stale revision clears usable question form');
    state.postError=null;state.course.revision='revision-two';await button(page,c.reload).click();await button(page,c.next).waitFor();
    check(await button(page,c.next).isDisabled(),language+': reload fetches current revision with cleared choices');
    state.postError='review_lessons';await answer(page,c,5);await button(page,c.review).waitFor();
    check(await button(page,c.finish).count()===0,language+': server review prerequisite replaces quiz with review navigation');
    state.postError=null;state.course.completed=0;await button(page,c.review).click();await page.getByTestId('module-next-step').click();await button(page,c.complete).waitFor();
    state.postError='content_changed';await button(page,c.complete).click();await button(page,c.reload).waitFor();
    state.course.revision='revision-three';state.postError=null;await button(page,c.reload).click();await button(page,c.complete).click();await page.getByTestId('module-next-step').click();
    state.postError='session_expired';await answer(page,c,5);await button(page,language==='en'?'Sign in':'সাইন ইন').waitFor();
    check(await button(page,c.finish).count()===0,language+': expired quiz submission removes authenticated form');
  }finally{await context.close();}
  const early=await setup(fixture(),'/quiz?badge=fundamental&quizId=last',language);
  try{await button(early.page,c.review).waitFor();check(await button(early.page,c.next).count()===0,language+': deep link before required review never opens a usable quiz');}finally{await early.context.close();}
}
// This branch creates an account only in the caller-supplied disposable API. It forwards
// app traffic with that fixture bearer token and checks a persisted award after UI completion.
async function realJourney(){
  const base=process.env.ELAKAR_REAL_API_URL;
  const response=await fetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-Elakar-Client':'native'},body:JSON.stringify({name:'Modular Browser',phone:'01888887777',password:'Fixture-only-password!234',service:'Electrician',area:'Disposable area',latitude:23.81,longitude:90.41,presentAddress:'Test present',permanentAddress:'Test permanent',gender:'other',dateOfBirth:'2000-01-01'})});
  assert.equal(response.status,201);const account=await response.json();
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:base+u.pathname.slice('/api'.length)+u.search,headers:{...route.request().headers(),Authorization:'Bearer '+account.token,'X-Elakar-Client':'native'}});await route.fulfill({response});});
  try{
    await page.goto(web+'/lessons?badge=fundamental');await button(page,'ইংরেজিতে দেখুন').click();
    await button(page,copy.en.complete).click();
    const firstDraw = page.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith('/quizzes/first/draw') && response.ok());
    await page.getByTestId('module-next-step').click();
    const { questions } = await (await firstDraw).json();
    check(questions.length === 5 && new Set(questions.map(q => q.questionText)).size === 5,
      'real API: five distinct questions drawn from the bank of thirty');
    await page.getByText(questions[0].questionText, { exact: true }).waitFor();
    await page.reload();
    const firstInEnglish = page.getByText(questions[0].questionText, { exact: true });
    const firstInBengali = page.getByText(questions[0].questionBn, { exact: true });
    await firstInEnglish.or(firstInBengali).waitFor();
    if (await button(page,'ইংরেজিতে দেখুন').isVisible()) await button(page,'ইংরেজিতে দেখুন').click();
    await answer(page,copy.en,5,3);
    await page.getByText('3/5',{exact:true}).waitFor();check(await button(page,copy.en.pay).count()===0,'real API: 3/5 group failure cannot pay');
    await button(page,copy.en.review).click();await page.getByTestId('module-next-step').click();await button(page,copy.en.complete).click();await page.getByTestId('module-next-step').click();await answer(page,copy.en,5,4,true);
    await button(page,'Done').click();await page.getByTestId('module-next-step').click();check(await button(page,copy.en.pay).count()===0,'real API: 4/5 intermediate pass continues lessons');
    await button(page,copy.en.complete).click();await page.getByTestId('module-next-step').click();await page.getByText('Lesson 3 of 4',{exact:true}).waitFor();await button(page,copy.en.complete).click();await page.getByTestId('module-next-step').click();
    await page.getByText('Question 1 of 7', {exact:true}).waitFor();
    await button(page,'বাংলায় দেখুন').click();
    await answer(page,copy.bn,7,6);
    await page.getByText('৬/৭', {exact:true}).waitFor();
    check(true, 'Bengali result displays six correct from the seven-question draw');
    await button(page,'শেষ').click();await page.getByTestId('module-next-step').click();await button(page,copy.bn.complete).click();await page.getByTestId('module-next-step').click();await answer(page,copy.bn,5,4);
    await button(page,'শেষ').click();await page.getByTestId('module-next-step').click();await button(page,copy.bn.later).click();await button(page,'পেছনে যান').click();await page.getByRole('button',{name:/ব্যাজের পেমেন্টে যান/}).click();await button(page,copy.bn.pay).click();await page.getByText('আপনি ব্যাজ পেয়েছেন',{exact:true}).waitFor();
    const profile=await(await fetch(base+'/me',{headers:{Authorization:'Bearer '+account.token}})).json();
    check(profile.badges.length===1&&profile.badges[0]==='fundamental','real API: combined group, final qualifying pass, profile recovery and persisted simulated award');
    await page.screenshot({path:path.join(output,'real-api-award-bn-mobile.png')});check(!errors.length,'real API: no browser runtime errors');
  }finally{await context.close();}
}
// Old pending-attempt payloads lack newer total/qualification fields but retain payment recovery.
async function legacyDefaults(){
  const {page,context,state}=await setup(fixture(),'/profile');
  try{
    state.attempts.old={id:'old',badge:'fundamental',score:8,passed:true,paid:false,priceBdt:200};
    await page.goto(web+'/badge-complete?attempt=old&badge=fundamental&payment=1');await button(page,'ইংরেজিতে দেখুন').click();await page.getByText('8/10',{exact:true}).waitFor();
    await button(page,copy.en.pay).waitFor();check(true,'legacy pending attempts without total or qualifiesBadge retain ten-question eligible fallback');
    await button(page,copy.en.pay).evaluate(el=>{el.click();el.click();});await page.getByText('Badge earned',{exact:true}).waitFor();check(state.payments===1,'payment uses synchronous duplicate request lock');
  }finally{await context.close();}
}
// Distinguish transient load retry, unpublished content and expired-session reader removal.
async function loadingRecovery(language){
  const c=copy[language],{page,context,state}=await setup(fixture(),'/profile',language);
  try{
    state.getError='service_unavailable';await page.goto(web+'/lessons?badge=fundamental');if(language==='en')await button(page,'ইংরেজিতে দেখুন').click();
    await page.getByRole('alert').waitFor();state.getError=null;await button(page,language==='en'?'Try again':'আবার চেষ্টা করুন').click();await button(page,c.complete).waitFor();
    check(true,language+': course load error retains retry and recovers reader');
    state.getError='content_not_ready';await page.goto(web+'/quiz?badge=fundamental');if(language==='en')await button(page,'ইংরেজিতে দেখুন').click();await page.getByText(language==='en'?'Course material is coming soon':'কোর্সের উপকরণ শিগগির আসছে',{exact:true}).waitFor();
    check(await button(page,c.finish).count()===0,language+': unpublished service retains coming-soon state');
    state.getError='session_expired';await page.goto(web+'/lessons?badge=fundamental');if(language==='en')await button(page,'ইংরেজিতে দেখুন').click();await button(page,language==='en'?'Sign in':'সাইন ইন').waitFor();
    check(await button(page,c.complete).count()===0,language+': expired course load removes authenticated reader');
  }finally{await context.close();}
}
// Release a delayed grade only after leaving the quiz; its late response must not navigate back.
async function abandonedSubmit(){
  const course=fixture();course.completed=1;const {page,context,state}=await setup(course,'/profile');
  try{
    await page.getByTestId('profile-badge-fundamental').getByRole('button',{name:'Unlock',exact:true}).click();await page.getByTestId('module-next-step').click();
    let release;state.pending=new Promise(resolve=>{release=resolve;});
    const submitted=page.waitForRequest(request=>request.url().endsWith('/quizzes/first')&&request.method()==='POST');
    await answer(page,copy.en,5);await submitted;await page.goBack();await page.waitForURL('**/badge-intro?badge=fundamental');
    release();state.pending=null;await page.waitForTimeout(300);
    check(new URL(page.url()).pathname==='/badge-intro','abandoned quiz response cannot navigate back into its result');
    check(!state.errors.length,'abandoned request has no runtime errors');
  }finally{await context.close();}
}
// Synchronous double clicks must move to one rendered target and preserve answer gating.
async function rapidNavigation(){
  const failures=[];
  for(const language of ['en','bn'])for(const direction of ['next','back']){
    const course=fixture();course.completed=1;
    const {page,context,state}=await setup(course,'/quiz?badge=fundamental',language),c=copy[language];
    try{
      await button(page,c.zero).click();
      if(direction==='next')await button(page,c.next).evaluate(el=>{el.click();el.click();});
      else {
        await button(page,c.next).click();
        await page.getByText(language==='en'?'Question 2 of 5':'প্রশ্ন ২ / ৫',{exact:true}).waitFor();
        await button(page,language==='en'?'Go back':'পেছনে যান').last().evaluate(el=>{el.click();el.click();});
      }
      const expected=direction==='next'?(language==='en'?'Question 2 of 5':'প্রশ্ন ২ / ৫'):(language==='en'?'Question 1 of 5':'প্রশ্ন ১ / ৫');
      await page.getByText(expected,{exact:true}).waitFor();
      check(true,language+': duplicate '+direction+' moves only to the rendered question target');
      check(direction==='next'?await button(page,c.next).isDisabled():await button(page,c.next).isEnabled(),language+': duplicate '+direction+' preserves answer gating and usable assessment');
      check(!state.errors.length,language+': duplicate '+direction+' has no runtime errors');
    }catch(error){failures.push(language+' duplicate '+direction+': '+error.message);}
    finally{await context.close();}
  }
  if(failures.length)throw new Error(failures.join('\n'));
}
// Direct invocation owns/closes its browser; importing exposes the harness without starting tests.
if(require.main===module)(async()=>{fs.mkdirSync(output,{recursive:true});browser=await chromium.launch({headless:true,channel:process.env.ELAKAR_BROWSER_CHANNEL||'chrome'});if(process.env.ELAKAR_NAVIGATION_ONLY)await rapidNavigation();else if(process.env.ELAKAR_REAL_API_URL)await realJourney();else {await initialRegressions();if(!process.env.ELAKAR_RED_ONLY){for(const language of ['en','bn']){await journey(language);await recovery(language);await loadingRecovery(language);}await legacyDefaults();await abandonedSubmit();await rapidNavigation();}}console.log(checks+' modular browser checks passed');})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();});
module.exports={fixture,setup,answer,copy,button,setBrowser:value=>{browser=value;},rapidNavigation,loadingRecovery};


