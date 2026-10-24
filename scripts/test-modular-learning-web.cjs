/* Learning-only HTTP fixtures. No shipping curriculum, answer keys or account writes. */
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
function fixture() {
  const question = {questionText:'Choose a fixture option',questionBn:'পরীক্ষার একটি উত্তর বাছুন',options:['0','1','2','3'],optionsBn:['০','১','২','৩']};
  return { id:'browser-course', revision:'revision-one', schemaVersion:2, badge:'fundamental',title:'Browser fixture',titleBn:'ব্রাউজার পরীক্ষার পাঠ',completed:0,lessonCount:4,passPercent:80,questionCount:20,passedQuizIds:[], questions:[],
    lessons:Array.from({length:4},(_,i)=>({id:'lesson-'+(i+1),title:'Lesson '+(i+1),titleBn:'পাঠ '+(i+1),blocks:clone(blocks)})),
    quizzes:[['first',['lesson-1'],5],['combined',['lesson-2','lesson-3'],10],['last',['lesson-4'],5]].map(([id,lessonIds,n])=>({id,title:'Quiz '+id,titleBn:'কুইজ '+id,lessonIds,questions:Array.from({length:n},()=>clone(question))})) };
}
async function setup(course = fixture(), url='/quiz?badge=fundamental', language='en') {
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const page=await context.newPage(); page.setDefaultTimeout(8000);
  const state={course,posts:[],attempts:{},errors:[],postError:null,pending:null,payments:0};
  const profile={id:'learning-provider',name:'Learning Fixture',phone:'01712345678',service:'Electrician',area:'Fixture',latitude:23.81,longitude:90.41,photoUrl:null,demoVerified:true,badges:[]};
  page.on('pageerror',e=>state.errors.push(e.message));
  await context.route('**/course-assets/browser-fixture.png',route=>route.fulfill({body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAADklEQVQIHWP4z8DwH4QBAA/+A/2BZ8rPAAAAAElFTkSuQmCC','base64'),contentType:'image/png'}));
  await context.route('**/api/**',async route=>{
    const request=route.request(), p=new URL(request.url()).pathname.replace('/api','');
    if(p==='/me')return route.fulfill({json:profile});
    if(p==='/me/pending-badges')return route.fulfill({json:Object.values(state.attempts).filter(a=>a.passed&&a.qualifiesBadge&&!a.paid)});
    if(p==='/courses/fundamental'&&request.method()==='GET')return state.getError ? route.fulfill({status:state.getError==='session_expired'?401:503,json:{code:state.getError}}) : route.fulfill({json:state.course});
    if(request.method()==='POST'){
      state.posts.push({path:p,body:request.postDataJSON(),search:new URL(request.url()).search});
      if(state.pending)await state.pending;
      if(state.postError)return route.fulfill({status:state.postError==='session_expired'?401:409,json:{code:state.postError}});
      if(p.includes('/lessons/')) {state.course.completed++;return route.fulfill({json:{completed:state.course.completed}});}
      if(p.includes('/quizzes/')||p.endsWith('/quiz')){
        const group=state.course.quizzes?.find(q=>p.endsWith('/'+q.id));
        const total=group?.questions.length||10;
        const score=request.postDataJSON().answers.filter(a=>a===0).length;
        const passed=score>=Math.ceil(total*.8);
        const a={id:'attempt-'+state.posts.length,badge:'fundamental',score,total,quizId:group?.id||null,passed,paid:false,priceBdt:200,qualifiesBadge:group?group.id==='last':true};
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
  await page.getByText('Loading…',{exact:true}).waitFor({state:'hidden'});
  return {context,page,state};
}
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
  bn:{complete:'পাঠ শেষ করুন',start:'কুইজ শুরু করুন',next:'পরের প্রশ্ন',finish:'কুইজ শেষ করুন',review:'পাঠ পর্যালোচনা করুন',continue:'পরের পাঠ পড়ুন',reload:'কোর্স আবার লোড করুন',profile:'প্রোফাইলে ফিরুন',later:'পরে করব',pay:'বিকাশ পেমেন্টের অনুকরণ · ২০০ টাকা',zero:'০',one:'১',language:'ইংরেজিতে দেখুন',failed:'অন্তত ৮০% নম্বর প্রয়োজন। আবার চেষ্টা করার আগে এই কুইজের পাঠগুলো পড়ুন।',changed:'কোর্স পরিবর্তিত হয়েছে। বর্তমান পাঠ ও প্রশ্ন নিয়ে এগোতে কোর্স আবার লোড করুন।'}
};
async function answer(page,c,total,correct=total,duplicate=false){
  for(let i=0;i<total;i++){
    await button(page,i<correct?c.zero:c.one).click();
    if(i===total-1&&duplicate)await button(page,c.finish).evaluate(el=>{el.click();el.click();});
    else await button(page,i===total-1?c.finish:c.next).click();
  }
}
async function journey(language){
  const c=copy[language],{page,context,state}=await setup(fixture(),'/badge-intro?badge=fundamental',language);
  try{
    await page.getByText(language==='en'?'3 quizzes · 20 questions in total':'৩টি কুইজ · মোট ২০টি প্রশ্ন',{exact:true}).waitFor();
    check(true,language+': intro derives quiz count and question total');
    await button(page,language==='en'?'Study module':'শেখার মডিউল').click();
    await page.getByText(language==='en'?'Read this fixture carefully.':'এই পরীক্ষার পাঠটি মনোযোগ দিয়ে পড়ুন।',{exact:true}).waitFor();
    await page.getByRole('heading',{name:language==='en'?'Read the diagram':'চিত্রটি পড়ুন',level:2}).waitFor();
    await page.getByRole('heading',{name:language==='en'?'Before starting':'শুরু করার আগে',level:3}).waitFor();
    await page.getByText(language==='en'?'Second step':'দ্বিতীয় ধাপ',{exact:true}).waitFor();
    const image=page.getByRole('img',{name:language==='en'?'Fixture diagram':'পরীক্ষার চিত্র',exact:true});await image.waitFor();
    const geometry=await image.boundingBox();check(Math.abs(geometry.width/geometry.height-2)<.01,language+': image keeps source aspect ratio and accessible translated alt');
    const table=page.getByTestId('lesson-table');
    check(await table.evaluate(el=>el.scrollWidth>el.clientWidth),language+': wide table scrolls inside narrow reader');
    const cells=await table.getByText(language==='en'?'Component':'উপাদান',{exact:true}).boundingBox();
    const row=await table.getByText(language==='en'?'Switch':'সুইচ',{exact:true}).boundingBox();check(cells.x===row.x&&cells.width===row.width,language+': table headers align with row cells');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),language+': rich content fits phone viewport');
    await page.screenshot({path:path.join(output,'reader-'+language+'-mobile.png'),fullPage:true});
    await button(page,c.complete).click();await button(page,c.start).click();
    await button(page,c.zero).click();await button(page,c.language).click();
    check(await button(page,language==='en'?copy.bn.next:copy.en.next).isEnabled(),language+': language toggle preserves selected answer');
    await button(page,language==='en'?'ইংরেজিতে দেখুন':'বাংলায় দেখুন').click();
    await answer(page,c,5,3);
    await page.getByText(language==='en'?'3/5':'৩/৫',{exact:true}).waitFor();await page.getByText(c.failed,{exact:true}).waitFor();
    check(await button(page,c.pay).count()===0,language+': failed group shows actual score and no payment');
    await button(page,c.review).click();await button(page,c.complete).click();await button(page,c.start).click();
    await answer(page,c,5,4,true);
    await page.getByText(language==='en'?'4/5':'৪/৫',{exact:true}).waitFor();
    check(state.posts.filter(p=>p.path.endsWith('/quizzes/first')).length===2,language+': rapid duplicate finish sends one request per attempt');
    check(await button(page,c.pay).count()===0,language+': early pass cannot offer payment');
    await button(page,c.continue).click();
    await button(page,c.complete).click();await page.getByText(language==='en'?'Lesson 3 of 4':'পাঠ ৩ / ৪',{exact:true}).waitFor();
    check(await button(page,c.start).count()===0,language+': first combined lesson does not prematurely unlock quiz');
    await button(page,c.complete).click();await button(page,c.start).waitFor();
    const postCount=state.posts.length;await page.reload();
    if(language==='en')await button(page,'ইংরেজিতে দেখুন').click();
    await button(page,c.start).click();await page.getByText(language==='en'?'Question 1 of 10':'প্রশ্ন ১ / ১০',{exact:true}).waitFor();
    check(state.posts.length===postCount,language+': resumed boundary starts quiz without repeating reviewed lesson POST');
    check(await button(page,c.next).isDisabled(),language+': new quiz starts without earlier group answers');
    await page.screenshot({path:path.join(output,'combined-quiz-'+language+'-mobile.png')});
    await answer(page,c,10,8);await button(page,c.continue).click();
    await button(page,c.complete).click();await button(page,c.start).click();await answer(page,c,5,4);
    await button(page,c.pay).waitFor();check(state.posts.every(p=>!p.path.includes('/courses/')||(p.path.includes('/lessons/')?p.search==='?revision=revision-one':p.body.revision==='revision-one')),language+': all modular review and quiz requests send exact revision');
    await button(page,c.later).click();await page.waitForURL('**/profile');
    await page.getByRole('button',{name:language==='en'?/Complete pending badge/:/অসম্পূর্ণ ব্যাজ অর্জন শেষ করুন/}).click();
    await button(page,c.pay).click();await page.getByText(language==='en'?'Badge earned':'ব্যাজ অর্জিত হয়েছে',{exact:true}).waitFor();
    check(state.payments===1,language+': final qualifying attempt resumes from profile and awards once');
    await page.goto(web+'/quiz?badge=fundamental');if(language==='en')await button(page,'ইংরেজিতে দেখুন').click();await button(page,c.profile).waitFor();
    check(await button(page,c.finish).count()===0,language+': direct link after all passed offers profile');
    check(!state.errors.length,language+': no browser runtime errors');
  }finally{await context.close();}
}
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
    state.postError=null;state.course.completed=0;await button(page,c.review).click();await button(page,c.complete).waitFor();
    state.postError='content_changed';await button(page,c.complete).click();await button(page,c.reload).waitFor();
    state.course.revision='revision-three';state.postError=null;await button(page,c.reload).click();await button(page,c.complete).click();await button(page,c.start).click();
    state.postError='session_expired';await answer(page,c,5);await button(page,language==='en'?'Sign in':'সাইন ইন').waitFor();
    check(await button(page,c.finish).count()===0,language+': expired quiz submission removes authenticated form');
  }finally{await context.close();}
  const early=await setup(fixture(),'/quiz?badge=fundamental&quizId=last',language);
  try{await button(early.page,c.review).waitFor();check(await button(early.page,c.next).count()===0,language+': deep link before required review never opens a usable quiz');}finally{await early.context.close();}
}
async function realJourney(){
  const base=process.env.ELAKAR_REAL_API_URL;
  const response=await fetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-Elakar-Client':'native'},body:JSON.stringify({name:'Modular Browser',phone:'01888887777',password:'Fixture-only-password!234',service:'Electrician',area:'Disposable area',latitude:23.81,longitude:90.41,presentAddress:'Test present',permanentAddress:'Test permanent',gender:'other',dateOfBirth:'2000-01-01'})});
  assert.equal(response.status,201);const account=await response.json();
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:base+u.pathname.slice('/api'.length)+u.search,headers:{...route.request().headers(),Authorization:'Bearer '+account.token,'X-Elakar-Client':'native'}});await route.fulfill({response});});
  try{
    await page.goto(web+'/lessons?badge=fundamental');await button(page,'ইংরেজিতে দেখুন').click();
    await button(page,copy.en.complete).click();await button(page,copy.en.start).click();await answer(page,copy.en,5,3);
    await page.getByText('3/5',{exact:true}).waitFor();check(await button(page,copy.en.pay).count()===0,'real API: 3/5 group failure cannot pay');
    await button(page,copy.en.review).click();await button(page,copy.en.complete).click();await button(page,copy.en.start).click();await answer(page,copy.en,5,4,true);
    await button(page,copy.en.continue).click();check(await button(page,copy.en.pay).count()===0,'real API: 4/5 intermediate pass continues lessons');
    await button(page,copy.en.complete).click();await page.getByText('Lesson 3 of 4',{exact:true}).waitFor();await button(page,copy.en.complete).click();await button(page,copy.en.start).click();
    await page.getByText('Question 1 of 10',{exact:true}).waitFor();await button(page,'বাংলায় দেখুন').click();await answer(page,copy.bn,10,8);
    await page.getByText('৮/১০',{exact:true}).waitFor();await button(page,copy.bn.continue).click();await button(page,copy.bn.complete).click();await button(page,copy.bn.start).click();await answer(page,copy.bn,5,4);
    await button(page,copy.bn.later).click();await page.getByRole('button',{name:/অসম্পূর্ণ ব্যাজ অর্জন শেষ করুন/}).click();await button(page,copy.bn.pay).click();await page.getByText('ব্যাজ অর্জিত হয়েছে',{exact:true}).waitFor();
    const profile=await(await fetch(base+'/me',{headers:{Authorization:'Bearer '+account.token}})).json();
    check(profile.badges.length===1&&profile.badges[0]==='fundamental','real API: combined group, final qualifying pass, profile recovery and persisted simulated award');
    await page.screenshot({path:path.join(output,'real-api-award-bn-mobile.png')});check(!errors.length,'real API: no browser runtime errors');
  }finally{await context.close();}
}
async function legacyDefaults(){
  const {page,context,state}=await setup(fixture(),'/profile');
  try{
    state.attempts.old={id:'old',badge:'fundamental',score:8,passed:true,paid:false,priceBdt:200};
    await page.goto(web+'/badge-complete?attempt=old');await button(page,'ইংরেজিতে দেখুন').click();await page.getByText('8/10',{exact:true}).waitFor();
    await button(page,copy.en.pay).waitFor();check(true,'legacy pending attempts without total or qualifiesBadge retain ten-question eligible fallback');
    await button(page,copy.en.pay).evaluate(el=>{el.click();el.click();});await page.getByText('Badge earned',{exact:true}).waitFor();check(state.payments===1,'payment uses synchronous duplicate request lock');
  }finally{await context.close();}
}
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
async function abandonedSubmit(){
  const course=fixture();course.completed=1;const {page,context,state}=await setup(course,'/profile');
  try{
    await page.getByTestId('profile-badge-fundamental').getByRole('button',{name:'Unlock',exact:true}).click();await button(page,'Study module').click();await button(page,copy.en.start).click();
    let release;state.pending=new Promise(resolve=>{release=resolve;});
    const submitted=page.waitForRequest(request=>request.url().endsWith('/quizzes/first')&&request.method()==='POST');
    await answer(page,copy.en,5);await submitted;await page.goBack();await page.waitForURL('**/lessons?badge=fundamental');
    release();state.pending=null;await page.waitForTimeout(300);
    check(new URL(page.url()).pathname==='/lessons','abandoned quiz response cannot navigate back into its result');
    check(!state.errors.length,'abandoned request has no runtime errors');
  }finally{await context.close();}
}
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
(async()=>{fs.mkdirSync(output,{recursive:true});browser=await chromium.launch({headless:true,channel:process.env.ELAKAR_BROWSER_CHANNEL||'chrome'});if(process.env.ELAKAR_NAVIGATION_ONLY)await rapidNavigation();else if(process.env.ELAKAR_REAL_API_URL)await realJourney();else {await initialRegressions();if(!process.env.ELAKAR_RED_ONLY){for(const language of ['en','bn']){await journey(language);await recovery(language);await loadingRecovery(language);}await legacyDefaults();await abandonedSubmit();await rapidNavigation();}}console.log(checks+' modular browser checks passed');})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();});


