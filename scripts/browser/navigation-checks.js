import assert from 'node:assert/strict';

const settle=evaluate=>evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
const wait=(evaluate,condition)=>evaluate('new Promise((resolve,reject)=>{const deadline=Date.now()+10000;const check=()=>{if('+condition+')resolve();else if(Date.now()>deadline)reject(new Error("Navigation check timed out"));else setTimeout(check,20)};check()})');
async function headerVisible(evaluate){
 const geometry=await evaluate("(()=>{const r=document.querySelector('.topbar').getBoundingClientRect(),n=document.querySelector('.product-nav').getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,navTop:n.top,navBottom:n.bottom,viewport:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth}})()");
 assert.ok(geometry.navTop>=-1&&geometry.navBottom<=geometry.viewport,'Primary navigation stays visible.');assert.equal(geometry.overflow,false);return geometry;
}
async function targetClear(evaluate,id){
 await settle(evaluate);const header=await headerVisible(evaluate);
 const top=await evaluate('document.getElementById('+JSON.stringify(id)+').getBoundingClientRect().top');
 assert.ok(top>=header.bottom+10,id+' must clear the sticky header ('+top+' vs '+header.bottom+').');
 if(['lp-lab','range-lab'].includes(id)){const bottom=await evaluate("document.getElementById('experiment-tools').getBoundingClientRect().bottom");assert.ok(top>=bottom+10,id+' must also clear the menu.');}
}
export async function checkNavigation({evaluate,click,fill,navigate,base,nextEvent,call}){
 // Learn returns to the lesson last opened in this topic, so the way out starts from a known one.
 await navigate(base + 'break-even-fees');
 await navigate(base + 'liquidity.html#experiment');
 const storage=await evaluate("['defi-sandbox-v1','degenerator-experiments-v1'].map(key=>localStorage.getItem(key))");
 const completed=await evaluate("JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1')||'{\"completed\":[]}').completed");
 await click('nav-inspect');await settle(evaluate);assert.equal(await evaluate('location.hash'),'#inspect');assert.ok(await evaluate('scrollY<=1'));
 await evaluate('scrollTo(0,document.body.scrollHeight)');await click('nav-inspect');await settle(evaluate);assert.ok(await evaluate('scrollY<=1'),'Clicking the active primary link returns to its introduction.');
 await click('nav-experiment');
 await evaluate("document.querySelector('#experiment-tools a[href=\"#lp-lab\"]').click()");await targetClear(evaluate,'lp-lab');
 const menu=await evaluate("document.getElementById('experiment-tools').getBoundingClientRect().top");const header=await headerVisible(evaluate);assert.ok(menu>=header.bottom+10,'The menu sits below primary navigation.');
 await evaluate("document.getElementById('lab-range-tab').focus()");await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
 await targetClear(evaluate,'range-lab');assert.equal(await evaluate('document.activeElement.id'),'lab-range-tab');
 await evaluate("if(!document.querySelector('.cl-fee-details').open)document.querySelector('.cl-fee-details>summary').click()");
 await fill('cl-future','2400');await fill('cl-fees','25');await click('lab-full-tab');await fill('scenario-future','3570');await fill('scenario-fees','172');await click('lab-range-tab');
 const learned=nextEvent('Page.loadEventFired');await evaluate("document.querySelector('.site-nav a[href=\"learn.html\"]').click()");await learned;
 assert.equal(await textHeading(evaluate), 'Liquidity essentials');
 await click('learn-resume');await targetClear(evaluate,'learn-lesson-title');
 const returned=nextEvent('Page.loadEventFired');await evaluate("document.querySelector('.product-nav a[href=\"liquidity.html#experiment\"]').click()");await returned;
 await settle(evaluate);assert.ok(await evaluate('scrollY<=1'));assert.equal(await evaluate("document.getElementById('lab-range-tab').getAttribute('aria-current')"),'page');
 assert.deepEqual(await evaluate("['scenario-future','scenario-fees','cl-future','cl-fees'].map(id=>document.getElementById(id).value)"),['3570','172','2400','25']);
 assert.deepEqual(await evaluate("['defi-sandbox-v1','degenerator-experiments-v1'].map(key=>localStorage.getItem(key))"),storage);
 assert.deepEqual(await evaluate("JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1')).completed"),completed);
 assert.equal(await evaluate("sessionStorage.getItem('degenerator-learn-return-v1')"),null,'A restored handoff is consumed.');
 // Shared scenario inputs remain authoritative even with a pending Learn draft.
 const learnedAgain=nextEvent('Page.loadEventFired');await evaluate("document.querySelector('.site-nav a[href=\"learn.html\"]').click()");await learnedAgain;
 await navigate(base + 'liquidity.html#scenario=cp50-v1&investment=5000&start=2000&future=3333&fees=9',{revisit:true});
 assert.equal(await evaluate("document.getElementById('scenario-future').value"),'3333');assert.equal(await evaluate("document.getElementById('scenario-fees').value"),'9');
 // The other lab comes back beside the shared scenario, and the handoff is used up.
 assert.equal(await evaluate("document.getElementById('cl-future').value"),'2400');assert.equal(await evaluate("sessionStorage.getItem('degenerator-learn-return-v1')"),null);
 await navigate(base + 'liquidity.html#experiment',{revisit:true});assert.equal(await evaluate("document.getElementById('cl-future').value"),'2400');
 // Native history changes the workspace without dropping the primary navigation.
 await click('nav-inspect');await click('nav-experiment');await settle(evaluate);
 assert.equal(await evaluate('location.hash'),'#experiment');assert.equal(await evaluate("document.getElementById('cl-future').value"),'2400');
 await click('nav-inspect');await click('nav-experiment');
 await evaluate("new Promise(resolve=>{addEventListener('hashchange',resolve,{once:true});history.back()})");await settle(evaluate);assert.equal(await evaluate('location.hash'),'#inspect');assert.ok(await evaluate('scrollY<=1'));
 await evaluate("new Promise(resolve=>{addEventListener('hashchange',resolve,{once:true});history.forward()})");await settle(evaluate);assert.equal(await evaluate('location.hash'),'#experiment');assert.ok(await evaluate('scrollY<=1'));
 for(const id of ['saved-experiments','historical-case','swap-sandbox','pool-lab']){
   await navigate(base + 'liquidity.html#'+id);await targetClear(evaluate,id);
 }
 await navigate(base + 'liquidity.html#lp-lab');await click('scenario-reset');await click('lab-range-tab');await click('cl-reset');await click('lab-full-tab');
 console.log('PASS: primary navigation, sticky offsets, the menu from the keyboard, Learn-return drafts, explicit scenario precedence, browser history and deep links');
}
async function textHeading(evaluate) {
 assert.equal(await evaluate("document.getElementById('learn-page-title').checkVisibility()"), true);
 return evaluate("document.getElementById('learn-page-title').textContent");
}
export async function checkMobileNavigation({evaluate,click,navigate,base,call}){
 for(const [width,height] of [[390,844],[320,740]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
   await navigate(base + 'liquidity.html#range-lab');await targetClear(evaluate,'range-lab');
   const header=await headerVisible(evaluate);assert.ok(header.bottom<=70,'Scrolled mobile navigation is compact.');assert.ok(!['sticky','fixed'].includes(await evaluate("getComputedStyle(document.getElementById('experiment-tools')).position")),'The lab menu scrolls away.');
   await click('nav-inspect');await settle(evaluate);assert.ok(await evaluate('scrollY<=1'));
   await click('nav-experiment');await settle(evaluate);assert.ok(await evaluate('scrollY<=1'));
   await navigate(base+'concentrated-liquidity');await targetClear(evaluate,'learn-lesson-title');
   await evaluate("document.querySelector('#learn-course > summary').click()");await targetClear(evaluate,'learn-course');
 }
 await navigate(base + 'liquidity.html#experiment');
 console.log('PASS: 390px/320px primary navigation, measured header offsets, the lab menu, lesson headings and topic list');
}
