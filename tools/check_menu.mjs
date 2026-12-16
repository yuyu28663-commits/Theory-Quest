// Actual DOM, native Chrome pointer/key input and 1280x720 captures.
// Simulated TQCore clock/input; this is not physical MIDI or Ableton acceptance.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {launch} from './cdp.mjs';
import {runtimeFiles} from './runtime_files.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),out=path.join(root,'verification/menu');
fs.mkdirSync(out,{recursive:true});
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
const runtime=runtimeFiles(root),fails=[];
const report={mode:'Headless Chrome, actual 1280x720 DOM and CDP mouse/key input; simulated TQCore clock and note input. Not Live or physical MIDI.',runtimeSha256:Object.fromEntries(runtime.map(f=>[f,hash(f)])),cards:[],screenshots:[],flows:{},motionSamples:[],fonts:{stages:[]},fails};
const check=(ok,msg)=>{if(!ok)fails.push(msg);};
const browser=await launch();
let p;
try{
 p=await browser.newPage(pathToFileURL(path.join(root,'stage/stage.html')).href+'?sim=1&stopped=1');
 await p.waitFor('document.body && document.body.dataset.ready==="1"');
 report.fonts.coldAtGameReady=await p.eval(`({atMs:performance.now(),fontStatus:document.fonts.status,faces:Array.from(document.fonts).map(f=>({family:f.family,status:f.status}))})`);
 await p.eval('document.fonts.ready.then(()=>true)');
 report.fonts.coldAfterFontsReady=await p.eval(`({atMs:performance.now(),fontStatus:document.fonts.status,faces:Array.from(document.fonts).map(f=>({family:f.family,status:f.status}))})`);
 check(report.fonts.coldAfterFontsReady.faces.length===2&&report.fonts.coldAfterFontsReady.faces.every(f=>f.status==='loaded'),'two locally packaged font faces loaded on cold startup');
 const fontProbe=async(selector,allowed)=>{
   const fonts=(await p.platformFonts(selector)).filter(f=>f.glyphCount>0);
   check(fonts.length>0&&fonts.every(f=>f.isCustomFont&&allowed.includes(f.familyName)),selector+' actually renders bundled fonts: '+JSON.stringify(fonts));
   return{selector,fonts};
 };
 report.fonts.heading=await fontProbe('#title .logo .b',['Mochiy Pop One']);
 await p.eval('window.__advance(.2,60)');
 const click=async selector=>{const q=await p.eval('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');await p.click(q.x,q.y);};
 const settle=()=>p.eval('new Promise(r=>setTimeout(r,320))');
 const inspect=()=>p.eval(`(()=>{
   const rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
   const overflow=[],bounds=e=>{const r=rect(e),p=rect(e.parentElement);if(r.x<p.x-2||r.right>p.right+2||r.y<p.y-2||r.bottom>p.bottom+2)overflow.push(e.id||e.className.baseVal||e.className);return r};
   const textBounds=e=>{const range=document.createRange();range.selectNodeContents(e);const r=range.getBoundingClientRect(),box=e.getBoundingClientRect();if(r.left<box.left-1||r.right>box.right+1||r.bottom>box.bottom+1)overflow.push((e.id||e.className)+' text');return rect(e)};
   const cards=Array.from(document.querySelectorAll('.scard[data-stage]'));
   cards.forEach(c=>{bounds(c.querySelector('.nm'));textBounds(c.querySelector('.nm'));});
   ['questDetailTitle','questDetailDescription'].forEach(id=>{bounds(document.getElementById(id));textBounds(document.getElementById(id));});
   const detail=document.getElementById('questDetail'),footer=detail.querySelector('.detail-footer');bounds(footer);
   const minis=Array.from(document.querySelectorAll('#questDetailScore .mini')),visible=minis.filter(e=>getComputedStyle(e).display!=='none');
   visible.forEach(svg=>{const r=svg.getBoundingClientRect();Array.from(svg.children).forEach(e=>{const b=e.getBoundingClientRect();if(b.left<r.left-2||b.right>r.right+2||b.top<r.top-2||b.bottom>r.bottom+2)overflow.push(svg.id+' glyph');});});
   return {stage:V.stageId,core:core.state().stageId,phase:V.phase,detail:detail.dataset.stage,title:document.getElementById('questDetailTitle').textContent,description:document.getElementById('questDetailDescription').textContent,tempo:BR.tempo,
     selected:cards.filter(c=>c.classList.contains('sel')).map(c=>c.dataset.stage),pressed:cards.filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.dataset.stage),iconCount:document.querySelectorAll('.scard .quest-icon').length,
     visibleMini:visible.map(e=>e.id),expected:stageById(V.stageId),overflow,detailRect:rect(detail),footerRect:rect(footer),
     titleRects:cards.map(c=>({id:c.dataset.stage,rect:rect(c.querySelector('.nm')),scroll:c.querySelector('.nm').scrollWidth,client:c.querySelector('.nm').clientWidth})),
     viewport:{width:innerWidth,height:innerHeight,stage:rect(document.getElementById('stage'))}};
 })()`);
 const stages=await p.eval('TQCore.STAGES.map(s=>s.id)');
 check(stages.length===6,'six core stages');
 for(const id of stages){
   await click('.scard[data-stage="'+id+'"]');await settle();const q=await inspect();
   check(q.stage===id&&q.core===id&&q.detail===id,id+' selection/core/detail synchronized');
   check(JSON.stringify(q.selected)===JSON.stringify([id])&&JSON.stringify(q.pressed)===JSON.stringify([id]),id+' unique selected and aria-pressed');
   check(q.title===q.expected.title&&q.description===q.expected.description,id+' original title and description');
   check(q.visibleMini.length===1&&q.visibleMini[0]==='mini'+(stages.indexOf(id)+1),id+' one correct miniature');
   check(q.overflow.length===0,id+' layout '+q.overflow.join(', '));
   check(q.iconCount===6,id+' six SVG icons');
   check(q.viewport.width===1280&&q.viewport.height===720&&q.viewport.stage.width===1280&&q.viewport.stage.height===720,id+' unscaled viewport');
   check(q.tempo===104,id+' menu must not change actual tempo');
   // DOM.getDocument refreshes the protocol's node mapping; these requests share
   // that mapping and must finish sequentially before querying the next element.
   const fontProbes=[];
   for(const [selector,allowed] of [
     ['.scard[data-stage="'+id+'"] .nm',['Rounded Mplus 1c']],
     ['#questDetailTitle',['Rounded Mplus 1c']],
     ['#questDetailDescription',['Rounded Mplus 1c']],
     ['#btnLearn',['Mochiy Pop One','Rounded Mplus 1c']],
     ['#btnChal',['Mochiy Pop One']]
   ])fontProbes.push(await fontProbe(selector,allowed));
   report.fonts.stages.push({stage:id,probes:fontProbes});
   // Exercise the actual animated SVG geometry, including overshoot keyframes.
   // The DOM hit target and text must stay fixed while inner artwork moves.
   const motion=await p.eval(`(()=>{
     const card=document.querySelector('.scard[data-stage="${id}"]'),title=card.querySelector('.nm');
     const rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
     const base=rect(card),textBase=rect(title),number=rect(card.querySelector('.no'));
     const all=document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#title'));
     const selected=all.filter(a=>a.effect.target.closest('.scard')===card);
     const loops=selected.filter(a=>a.effect.getTiming().iterations===Infinity);
     const otherLoops=all.filter(a=>a.effect.getTiming().iterations===Infinity&&a.effect.target.closest('.scard')&&a.effect.target.closest('.scard')!==card).length;
     const shapes=Array.from(card.querySelectorAll('svg path,svg circle,svg ellipse,svg line,svg polygon,svg polyline,svg rect'));
     const readings=[],violations=[];all.forEach(a=>a.pause());
     for(const ms of [0,60,120,180,240,300,420,600,780,960,1140,1320]){
       all.forEach(a=>{a.currentTime=ms});
       const cardBox=rect(card),textBox=rect(title);
       if(JSON.stringify(cardBox)!==JSON.stringify(base))violations.push('moving hit target at '+ms);
       if(JSON.stringify(textBox)!==JSON.stringify(textBase))violations.push('moving title at '+ms);
       const bounds=shapes.map(rect);
       for(const [i,b] of bounds.entries()){
         if(b.x<base.x+2||b.right>base.right-2||b.y<base.y+2||b.bottom>textBase.y-2)violations.push('shape '+i+' outside art-safe region at '+ms);
         if(b.x<number.right+1&&b.right>number.x-1&&b.y<number.bottom+1&&b.bottom>number.y-1)violations.push('shape '+i+' overlaps number at '+ms);
       }
       readings.push({ms,bounds});
     }
     const signatures=new Set(readings.map(r=>JSON.stringify(r.bounds)));
     all.forEach(a=>a.play());
     return{stage:'${id}',loopCount:loops.length,otherLoopCount:otherLoops,geometryStates:signatures.size,hitRect:base,textRect:textBase,violations,sampledMs:readings.map(r=>r.ms)};
   })()`);
   check(motion.loopCount>0,id+' selected art loops');
   check(motion.otherLoopCount===0,id+' nonselected art does not loop');
   check(motion.geometryStates>1,id+' actual SVG geometry changes');
   check(motion.violations.length===0,id+' animated bounds '+motion.violations.join(', '));
   report.motionSamples.push(motion);
   await settle();
   delete q.expected;report.cards.push(q);
   const file='selected_'+id+'_1280.png';await p.screenshot(path.join(out,file));report.screenshots.push({stage:id,file,sha256:hash('verification/menu/'+file)});
 }
 // Native button activation in title must not be swallowed by learning hotkeys.
 await p.eval('document.querySelector(\'.scard[data-stage="s2"]\').focus()');await p.key('Enter','Enter',13);
 check(await p.eval('V.phase==="title"&&V.stageId==="s2"'),'native Enter selects focused card');
 await p.eval('document.querySelector(\'.scard[data-stage="s3"]\').focus()');await p.key(' ','Space',32);
 check(await p.eval('V.phase==="title"&&V.stageId==="s3"'),'native Space selects focused card');
 report.flows.nativeKeyboard=await p.eval('({stage:V.stageId,phase:V.phase,active:document.activeElement.dataset.stage})');
 // Repeat the same state while animations run: it must not restart them.
 await settle();
 report.flows.sameSelection=await p.eval(`(()=>{
   const active=()=>document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('.scard.sel')&&a.effect.getTiming().iterations===Infinity);
   const before=active(),times=before.map(a=>a.currentTime);onEv({t:'stage',stageId:V.stageId});
   const after=active();return{before:before.length,after:after.length,sameObjects:before.length===after.length&&before.every(a=>after.includes(a)),timeNotReset:before.every((a,i)=>a.currentTime>=times[i]-.01)};
 })()`);
 check(report.flows.sameSelection.before>0&&report.flows.sameSelection.sameObjects&&report.flows.sameSelection.timeNotReset,'same stage event must not restart icon loops');
 // Native pointer events faster than the visual transition: final content is immediate,
 // then remains stable after any previous one-shot animations could have finished.
 const rapid=['s2','s6','s1','s5','s4','s3','s6','s2','s4','s1','s6','s5'];
 const started=Date.now();for(const id of rapid)await click('.scard[data-stage="'+id+'"]');
 const pointerElapsedMs=Date.now()-started;const immediate=await inspect();await settle();const stable=await inspect();
 report.flows.rapid={sequence:rapid,pointerElapsedMs,totalIncludingSettleMs:Date.now()-started,immediate:{stage:immediate.stage,core:immediate.core,detail:immediate.detail,selected:immediate.selected,pressed:immediate.pressed,visibleMini:immediate.visibleMini},stable:{stage:stable.stage,core:stable.core,detail:stable.detail,selected:stable.selected,pressed:stable.pressed,visibleMini:stable.visibleMini}};
 for(const row of [report.flows.rapid.immediate,report.flows.rapid.stable])check(row.stage==='s5'&&row.core==='s5'&&row.detail==='s5'&&JSON.stringify(row.selected)==='["s5"]'&&JSON.stringify(row.pressed)==='["s5"]'&&JSON.stringify(row.visibleMini)==='["mini5"]','rapid selection settles only on final stage');
 // The native bridge delivers stage events via onEv, independent of click handlers.
 await p.eval('onEv({t:"stage",stageId:"s4"})');let q=await inspect();
 check(q.stage==='s4'&&q.detail==='s4'&&q.selected[0]==='s4'&&q.visibleMini[0]==='mini4','external stage event refreshes card/detail/score');
 report.flows.externalStage={stage:q.stage,detail:q.detail,visibleMini:q.visibleMini,note:'Injected native bridge event; no hardware MIDI claim'};
 // S5 preview must remain prompt pitches, never the hidden answer notes.
 await click('.scard[data-stage="s5"]');await settle();
 const s5=await p.eval(`(()=>{const expected=TQCore.STAGES[4].chart.slice(0,3).map(e=>{const q=e[2].prompt;return{cy:44-stepOf(q.m,q.spelling)*4,fill:"#FFFDF6"}});const actual=Array.from(document.querySelectorAll('#mini5 ellipse')).map(e=>({cy:+e.getAttribute('cy'),fill:e.getAttribute('fill')}));return{expected,actual}})()`);
 check(JSON.stringify(s5.actual)===JSON.stringify(s5.expected),'S5 miniature displays three prompt notes only');report.flows.s5Preview=s5;
 await click('#btnChal');await p.eval('window.__advance(.1,60)');
 check(await p.eval('V.phase==="practice"&&V.stageId==="s5"'),'S5 direct challenge enters self-paced practice');
 report.fonts.outsideMenu=await p.eval(`({stage:getComputedStyle(document.getElementById('stage')).fontFamily,title:getComputedStyle(document.getElementById('title')).fontFamily})`);
 check(/TQRounded/.test(report.fonts.outsideMenu.stage),'rounded copy applies across game screens');
 report.flows.hiddenMenu=await p.eval(`({visible:getComputedStyle(document.getElementById('title')).display,animations:document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#title')&&a.playState!=='finished').length})`);
 check(report.flows.hiddenMenu.visible==='none'&&report.flows.hiddenMenu.animations===0,'leaving title stops menu animation work');

 await click('#exitStage');check(await p.eval('V.phase==="title"&&V.stageId==="s5"&&document.getElementById("questDetail").dataset.stage==="s5"'),'return preserves stage and detail');
 report.flows.s5Return=await p.eval('window.__state()');
 report.fonts.returnHeading=await fontProbe('#title .logo .b',['Mochiy Pop One']);
 await settle();report.flows.returnMotion=await p.eval(`document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('.scard.sel')&&a.effect.getTiming().iterations===Infinity&&a.playState==='running').length`);
 check(report.flows.returnMotion>0,'returning to title resumes selected action');

 // Existing learning hotkeys and original direct-challenge route.
 await click('.scard[data-stage="s1"]');await click('#btnLearn');
 report.flows.leaveDuringEntry=await p.eval(`({animations:document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#title')&&a.playState!=='finished').length,transient:document.querySelectorAll('#title .menu-arrive').length})`);
 check(report.flows.leaveDuringEntry.animations===0&&report.flows.leaveDuringEntry.transient===0,'leaving during selection clears one-shot animations');
 await p.eval('window.__advance(.1,60);window.__input(60);window.__advance(.14,60)');
 check(await p.eval('V.phase==="learn"&&core.state().learnState==="explain"'),'learning starts and accepts C');
 await p.key('Enter','Enter',13);check(await p.eval('core.state().learnIdx===1'),'Enter advances explained learning question');
 await p.eval('window.__input(64);window.__advance(.14,60)');await p.key(' ','Space',32);
 check(await p.eval('core.state().learnIdx===2'),'Space advances explained learning question');
 report.flows.learning=await p.eval('({phase:V.phase,index:core.state().learnIdx,state:core.state().learnState})');
 await click('#exitStage');await click('#btnChal');check(await p.eval('V.phase==="ready"'),'direct challenge waits for stopped transport');
 await p.eval('BR.toggleRun();window.__advance(.1,60)');check(await p.eval('V.phase==="challenge"'),'direct challenge starts on transport');
 report.flows.challenge=await p.eval('window.__state()');await click('#exitStage');
 // Only selected menu art moves; reduced-motion eliminates menu animations.
 await settle();report.flows.motion=await p.eval(`({normal:document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#title')).length})`);
 check(report.flows.motion.normal>0,'selected menu icon has visible animation');
 await p.reducedMotion(true);await click('.scard[data-stage="s6"]');await settle();
 report.flows.motion.reduced=await p.eval(`({matches:matchMedia('(prefers-reduced-motion: reduce)').matches,count:document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#title')).length,transition:getComputedStyle(document.querySelector('.scard')).transitionDuration})`);
 check(report.flows.motion.reduced.matches&&report.flows.motion.reduced.count===0&&report.flows.motion.reduced.transition==='0s','reduced motion stops all menu animations and transitions');
 report.pageErrors=[...p.errors,...p.console.filter(e=>e.type==='error'&&e.text!=='Sakura2D Purism Core version 1.1.0 (compat 6.0.1)').map(e=>e.text)];
 check(report.pageErrors.length===0,'page console/errors');
 for(const [f,h] of Object.entries(report.runtimeSha256))check(hash(f)===h,'runtime changed during check '+f);
}catch(error){fails.push(error.stack||String(error));report.pageErrors=p?[...p.errors]:[];}
finally{await browser.close();}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({cards:report.cards.length,screenshots:report.screenshots.length,fails,flows:report.flows},null,2));
if(fails.length)process.exitCode=1;
