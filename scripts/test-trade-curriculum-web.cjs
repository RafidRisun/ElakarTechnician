// Full bilingual publication journey against the disposable API/database owned by
// test-trade-publication.py. Requires the built API, web export and Playwright/browser.
// Source answer keys are read only by this harness; public learner responses must omit them.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'backend/ElakarTechnician.Api/Content/courses.json'),'utf8'));
const courses=catalog.filter(c=>c.badge==='fundamental');
const base='http://localhost:5101/api',web='http://localhost:8082';
const output=path.join(root,'.local/ui-checks/trade-publication');fs.mkdirSync(output,{recursive:true});
const button=(p,name)=>p.getByRole('button',{name,exact:true});
let count=0;
function check(value,label){if(!value)throw Error(label);count++;console.log('PASS '+label);}
async function req(url,token,body){const response=await fetch(base+url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Elakar-Client':'native',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});if(!response.ok)throw Error(url+' HTTP '+response.status);return{status:response.status,data:await response.json()};}
function hasAnswer(value){return value&&typeof value==='object'&&(Object.hasOwn(value,'answer')||Object.values(value).some(hasAnswer));}
const digits=(n,bn)=>bn?String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]):String(n);
async function language(page,bn){const target=button(page,bn?'বাংলায় দেখুন':'ইংরেজিতে দেখুন');if(await target.count())await target.click();}
// Validate the released catalog/assets, then follow every selected course's real reader,
// quiz groups, persisted progress and final simulated badge payment in both languages.
(async()=>{
  check(courses.length===4&&catalog.length===5,'all five released courses present');
  // PNG headers prove served source-diagram dimensions before browser layout checks begin.
  for(const course of courses)for(const lesson of course.lessons)for(const block of lesson.blocks.filter(b=>b.type==='image')){
    const response=await fetch('http://localhost:5101'+block.src),png=Buffer.from(await response.arrayBuffer());
    check(response.status===200&&png.readUInt32BE(16)===block.width&&png.readUInt32BE(20)===block.height,course.id+' original diagram served at exact dimensions');
  }
  const browser=await chromium.launch({headless:true,channel:process.env.ELAKAR_BROWSER_CHANNEL||'chrome'});
  try{
    let accountNo=0;
    const selected=process.argv[2]?catalog.filter(c=>c.id===process.argv[2]):courses;
    check(selected.length>0,'requested trade coverage is present');
    for(const course of selected)for(const bn of [false,true]){
      const badge=course.badge;
      const phone='01700006'+String(++accountNo).padStart(3,'0');
      const account=await req('/auth/register',null,{name:'Trade publication fixture',phone,password:'Trade-journey-only!234',service:course.service==='all'?'Electrician':course.service,area:'Isolated fixture area',latitude:23.81,longitude:90.41,presentAddress:'12 Fixture Road',permanentAddress:'34 Fixture Road',gender:'other',dateOfBirth:'2000-02-29'});
      check(account.status===201,'isolated '+course.id+' account created');
      const token=account.data.token,publicCourse=await req('/courses/'+badge,token);
      check(publicCourse.status===200&&publicCourse.data.id===course.id&&!hasAnswer(publicCourse.data),course.id+' service selects correct course without answer keys');
      const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
      await page.goto(web+'/auth',{waitUntil:'domcontentloaded'});await language(page,false);
      await page.getByRole('tab',{name:'Sign in',exact:true}).click();
      await page.getByLabel('Phone number',{exact:true}).fill(phone);await page.getByLabel('Password',{exact:true}).fill('Trade-journey-only!234');
      await button(page,'Sign in').click();await page.waitForURL('**/profile');await language(page,bn);
      await page.getByTestId('profile-badge-'+badge).getByRole('button').click();
      await page.getByRole('progressbar').waitFor();
      await page.getByTestId('module-next-step').click();
      // Complete all lessons in each group before its quiz; combined groups remain unsplit.
      for(const [groupIndex,quiz]of course.quizzes.entries()){
        for(const [within,id]of quiz.lessonIds.entries()){
          const lesson=course.lessons.find(l=>l.id===id);
          await page.getByText(bn?lesson.titleBn:lesson.title,{exact:true}).filter({visible:true}).waitFor();
          await page.waitForFunction(()=>[...document.images].filter(i=>i.src.includes('/course-assets/')).every(i=>i.complete&&i.naturalWidth>0));
          check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),course.id+' '+(bn?'bn':'en')+' lesson fits phone');
          for(const image of lesson.blocks.filter(b=>b.type==='image')){
            const bounds=await page.getByRole('img',{name:bn?image.altBn:image.alt,exact:true}).boundingBox();
            check(bounds&&bounds.width>0&&Math.abs(bounds.width/bounds.height-image.width/image.height)<.03,course.id+' diagram geometry preserved');
          }
          if(groupIndex===0&&within===0)await page.screenshot({path:path.join(output,course.id+'-'+(bn?'bn':'en')+'-reader.png')});
          await button(page,bn?'পাঠ শেষ করুন':'Complete lesson').click();
          await page.waitForURL('**/badge-intro?badge='+badge);
          const percent=Math.round((course.lessons.findIndex(l=>l.id===id)+1+groupIndex)/(course.lessons.length+course.quizzes.length)*100);
          await page.getByText(bn?'অগ্রগতি ('+digits(percent,true)+'%)':'Progress ('+percent+'%)',{exact:true}).waitFor();
          check(true,course.id+' reviewed lesson updates module progress');
          if(within<quiz.lessonIds.length-1){
            check(await button(page,bn?'কুইজ শুরু করুন':'Start the quiz').count()===0,course.id+' combined group does not split quiz');
            await page.getByTestId('module-next-step').click();
            const next=course.lessons.find(l=>l.id===quiz.lessonIds[within+1]);
            const heading=page.getByText(bn?next.titleBn:next.title,{exact:true}).filter({visible:true});
            await heading.waitFor();
            const bounds=await heading.boundingBox();
            check(bounds&&bounds.y>=0&&bounds.y<844,course.id+' next long lesson starts in view');
          }
        }
        await page.getByTestId('module-next-step').click();
        // Intentionally fail the second English group, then reread only that group's lessons.
        // Earlier passes must survive, and failed/intermediate attempts must not become payable.
        if(groupIndex===1&&!bn){
          for(const [index,q]of quiz.questions.entries()){
            await page.getByText(q.questionText,{exact:true}).waitFor();
            await button(page,q.options[(q.answer+1)%4]).click();
            await button(page,index===quiz.questions.length-1?'Finish quiz':'Next question').click();
          }
          await page.getByText('0/'+quiz.questions.length,{exact:true}).waitFor();
          const failedId=new URL(page.url()).searchParams.get('attempt');
          const failed=(await req('/attempts/'+failedId,token)).data;
          const review=(await req('/courses/'+badge,token)).data;
          check(!failed.passed&&!failed.qualifiesBadge&&review.passedQuizIds.length===1,course.id+' failure preserves earlier pass without payment eligibility');
          check(review.completed===course.lessons.findIndex(l=>l.id===quiz.lessonIds[0]),course.id+' failure resets only current group');
          check((await req('/me/pending-badges',token)).data.length===0,course.id+' failed group cannot pay');
          await button(page,'Review lessons').click();
          await page.getByTestId('module-next-step').click();
          await page.getByText(course.lessons.find(l=>l.id===quiz.lessonIds[0]).title,{exact:true}).filter({visible:true}).waitFor();
          await page.reload({waitUntil:'domcontentloaded'});
          await language(page,false);
          for(const [reviewIndex,id] of quiz.lessonIds.entries()){
            const title=page.getByText(course.lessons.find(l=>l.id===id).title,{exact:true}).filter({visible:true});
            await title.waitFor();
            const bounds=await title.boundingBox();
            check(bounds&&bounds.y>=0&&bounds.y<844,course.id+' resumed review lesson starts in view');
            await button(page,'Complete lesson').click();
            await page.waitForURL('**/badge-intro?badge='+badge);
            if(reviewIndex<quiz.lessonIds.length-1)await page.getByTestId('module-next-step').click();
          }
          await page.getByTestId('module-next-step').click();
        }
        // Choose reviewed source answers via the UI, then compare server totals/eligibility.
        for(const [index,q]of quiz.questions.entries()){
          await page.getByText(bn?q.questionBn:q.questionText,{exact:true}).waitFor();
          if(index===0)await page.screenshot({path:path.join(output,course.id+'-'+(bn?'bn':'en')+'-quiz-'+groupIndex+'.png')});
          await button(page,(bn?q.optionsBn:q.options)[q.answer]).click();
          await button(page,index===quiz.questions.length-1?(bn?'কুইজ শেষ করুন':'Finish quiz'):(bn?'পরের প্রশ্ন':'Next question')).click();
        }
        await page.getByText(digits(quiz.questions.length,bn)+'/'+digits(quiz.questions.length,bn),{exact:true}).waitFor();
        const attemptId=new URL(page.url()).searchParams.get('attempt'),attempt=(await req('/attempts/'+attemptId,token)).data;
        check(attempt.total===quiz.questions.length&&attempt.score===attempt.total&&attempt.qualifiesBadge===(groupIndex===course.quizzes.length-1),course.id+' source group score/eligibility correct');
        check((await req('/courses/'+badge,token)).data.passedQuizIds.length===groupIndex+1,course.id+' group progress persisted');
        await button(page,bn?'সম্পন্ন':'Done').click();
        await page.waitForURL('**/badge-intro?badge='+badge);
        const percent=Math.round((course.lessons.findIndex(l=>l.id===quiz.lessonIds.at(-1))+1+groupIndex+1)/(course.lessons.length+course.quizzes.length)*100);
        await page.getByText(bn?'অগ্রগতি ('+digits(percent,true)+'%)':'Progress ('+percent+'%)',{exact:true}).waitFor();
        check(true,course.id+' passed quiz Done shows persisted module progress');
        if(groupIndex<course.quizzes.length-1){
          check((await req('/me/pending-badges',token)).data.length===0,course.id+' intermediate pass cannot enter payment');
          await page.getByTestId('module-next-step').click();
        }
      }
      await page.getByTestId('module-next-step').click();
      await button(page,bn?'বিকাশ পেমেন্টের অনুকরণ · ২০০ টাকা':'Simulate bKash payment · BDT 200').click();
      await page.getByText(bn?'ব্যাজ অর্জিত হয়েছে':'Badge earned',{exact:true}).waitFor();
      const profile=(await req('/me',token)).data;
      check(profile.badges.length===1&&profile.badges[0]===badge,course.id+' '+(bn?'bn':'en')+' complete course awards one badge');
      check(errors.length===0,course.id+' no browser runtime errors');
      await context.close();
    }
  }finally{await browser.close();}
  console.log(count+' full trade publication checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
