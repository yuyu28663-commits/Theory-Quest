// Full stage and menu scripts + real core in a small DOM model. This is functional
// evidence for event wiring/state, not native browser raster/layout acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const html=fs.readFileSync(path.join(root,'stage/stage.html'),'utf8');
const inline=html.match(/<script>\n([\s\S]*)<\/script>/)[1];
function harness(search='?sim&local&stopped'){
 const ids=new Map(), all=[], listeners={};
 class Element{
  constructor(tag){this.tagName=tag;this.attrs={};this.children=[];this.parentNode=null;this.style={};this.dataset={};this._html='';this._text='';this.className='';this.events={};this.classList={contains:c=>this.className.split(' ').includes(c),toggle:(c,on)=>{const a=this.className.split(' ').filter(Boolean),has=a.includes(c);if(on===undefined)on=!has;if(on&&!has)a.push(c);if(!on&&has)a.splice(a.indexOf(c),1);this.className=a.join(' ');},add:(...cs)=>cs.forEach(c=>this.classList.toggle(c,true)),remove:(...cs)=>cs.forEach(c=>this.classList.toggle(c,false))};}
  setAttribute(k,v){v=String(v);this.attrs[k]=v;if(k==='id')ids.set(v,this);if(k==='class')this.className=v;if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]=v;}
  getAttribute(k){return k==='class'?this.className:this.attrs[k];}
  removeAttribute(k){delete this.attrs[k];}
  appendChild(e){if(e.parentNode)e.parentNode.removeChild(e);this.children.push(e);e.parentNode=this;return e;}
  removeChild(e){this.children.splice(this.children.indexOf(e),1);e.parentNode=null;return e;}
  get firstChild(){return this.children[0]||null;}
  get textContent(){return this._text;}
  set textContent(v){this._text=String(v);}
  get innerHTML(){return this._html;}
  set innerHTML(v){this._html=String(v);const clear=e=>{if(e.attrs.id)ids.delete(e.attrs.id);e.children.forEach(clear);};this.children.forEach(clear);this.children=[];for(const m of this._html.matchAll(/<(button|span|div|i)\b([^>]*)>/g)){const e=new Element(m[1]);for(const a of m[2].matchAll(/([\w-]+)=["']([^"']*)["']/g))e.setAttribute(a[1],a[2]);this.appendChild(e);}}
  addEventListener(k,f){(this.events[k]||(this.events[k]=[])).push(f);}
  dispatch(k,extras={}){const e={target:this,preventDefault(){},timeStamp:0,pointerId:1,...extras};(this.events[k]||[]).forEach(f=>f(e));}
  setPointerCapture(){}
  // Motion uses the real module; this DOM model verifies wiring, not time/raster.
  animate(){return {currentTime:0,onfinish:null,cancel(){}};}
  getBoundingClientRect(){return {left:0,top:0,right:100,bottom:40};}
  querySelectorAll(selector){const out=[];const visit=e=>{if(matches(e,selector))out.push(e);e.children.forEach(visit);};this.children.forEach(visit);return out;}
 }
 function matches(e,sel){const cls=sel.match(/\.([\w-]+)/),tag=sel.match(/^[\w-]+/),attr=sel.match(/\[([\w-]+)\]/);return(!cls||e.className.split(' ').includes(cls[1]))&&(!tag||e.tagName===tag[0])&&(!attr||(attr[1].startsWith('data-')?e.dataset[attr[1].slice(5)]!=null:e.attrs[attr[1]]!=null));}
 const body=new Element('body');
 for(const m of html.matchAll(/<([\w-]+)[^>]*\bid="([^"]+)"[^>]*>/g)){const e=new Element(m[1]);e.setAttribute('id',m[2]);body.appendChild(e);}
 const doc={body,timeline:{currentTime:0},createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),getElementById:id=>ids.get(id)||null,querySelectorAll:sel=>{const a=sel.match(/^#([\w-]+) (.+)$/);return a?(ids.get(a[1])?.querySelectorAll(a[2])||[]):body.querySelectorAll(sel);}};
 const context={console,document:doc,getComputedStyle:e=>({transform:e.style.transform||'none',opacity:e.style.opacity||'1'}),URLSearchParams,location:{search},performance:{now:()=>0},innerWidth:1280,innerHeight:720,navigator:{},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),requestAnimationFrame(){},setTimeout,clearTimeout,setInterval(){return 1;},clearInterval(){},addEventListener:(n,f)=>(listeners[n]||(listeners[n]=[])).push(f)};
 context.window=context;
 const ctx=vm.createContext(context);
 vm.runInContext(fs.readFileSync(path.join(root,'tq_core.js'),'utf8'),ctx);
 for(const file of ['menu_icons.js','tq_ui_motion.js','tq_feedback_audio.js','tq_menu.js'])vm.runInContext(fs.readFileSync(path.join(root,'stage',file),'utf8'),ctx,{filename:file});
 function createHero(parent){const e=new Element('g');parent.appendChild(e);return{root:e,update(){},trigger(){},setBase(){},setStatic(){},batonTip:()=>({x:0,y:0})};}
 ctx.TQChar={create:createHero,star:(x,y,s,c,parent)=>{const e=new Element('path');parent.appendChild(e);return e;}};ctx.TQSpriteRig={create:createHero};
 vm.runInContext(inline,ctx,{filename:'stage.html/inline'});
 return {ctx,ids,doc,all,listeners,eval:s=>vm.runInContext(s,ctx),key:(type,key)=>(listeners[type]||[]).forEach(f=>f({key,repeat:false,target:doc.body,preventDefault(){},timeStamp:0}))};
}
function advance(h,seconds){h.ctx.__advance(seconds,60);}
function input(h,notes){h.ctx.__input(notes);advance(h,.14);}
function plain(x){return JSON.parse(JSON.stringify(x));}

test('all core stages create selectable cards, titles and recommended tempo without changing the local tempo',()=>{
 const h=harness(),cards=h.doc.querySelectorAll('.scard[data-stage]');assert.equal(cards.length,h.ctx.TQCore.STAGES.length);assert.equal(cards.length,6);
 for(const card of cards){card.dispatch('click');const id=card.dataset.stage;assert.equal(h.ctx.V.stageId,id);assert.equal(h.ctx.core.state().stageId,id);assert.equal(card.getAttribute('aria-pressed'),'true');assert.equal(cards.filter(c=>c.className.split(' ').includes('sel')).length,1);assert.match(h.ids.get('stTitle').textContent,new RegExp(h.ctx.stageById(id).title));assert.equal(h.ctx.BR.tempo,104);}
});
test('stage 2 local input completes learning and preserves the level through result actions',()=>{
 const h=harness();h.ctx.__send('select','s2');h.ctx.__send('learn');
 for(const lesson of h.ctx.TQCore.STAGES[1].learn){input(h,lesson.pitches||lesson.m);assert.equal(h.ctx.core.state().learnState,'explain');h.ctx.__send('next');}
 assert.equal(h.ctx.V.phase,'ready');assert.equal(h.ctx.V.stageId,'s2');h.ctx.BR.toggleRun();advance(h,.1);assert.equal(h.ctx.V.phase,'challenge');assert.equal(h.ctx.V.notes.length,45);advance(h,36);assert.equal(h.ctx.V.phase,'result');assert.equal(h.ids.get('rStage').textContent,'ステージ2　レとファの道');
 h.ids.get('btnNextStage').dispatch('click');assert.equal(h.ctx.V.stageId,'s3');assert.equal(h.ctx.V.phase,'learn');
});
test('keyboard note-offs and screen pointer cancellation release held notes, with no 120ms auto-release for held keys',()=>{
 const h=harness();h.ctx.__send('select','s3');h.ctx.__send('learn');
 h.key('keydown','a');advance(h,.5);assert.equal(h.ctx.keyHeld[60],true);h.key('keyup','a');assert.equal(h.ctx.keyHeld[60],false);
 const key=h.ctx.keyEls[64];key.dispatch('pointerdown',{pointerId:19});advance(h,.5);assert.equal(h.ctx.keyHeld[64],true);key.dispatch('pointercancel',{pointerId:19});assert.equal(h.ctx.keyHeld[64],false);
 h.key('keydown','d');h.key('keydown','g');(h.listeners.blur||[]).forEach(f=>f());assert.equal(h.ctx.keyHeld[64],false);assert.equal(h.ctx.keyHeld[67],false);
});
test('stage 3 learns a real simultaneous chord and renders three heads with a single stem',()=>{
 const h=harness();h.ctx.__send('select','s3');h.ctx.__send('learn');
 // M30: C major is the first lesson; directly verify simultaneous input.
 h.key('keydown','a');h.key('keydown','d');advance(h,.05);assert.equal(h.ctx.core.state().learnState,'ask');h.key('keydown','g');assert.equal(h.ctx.core.state().learnState,'explain');assert.match(h.ids.get('bubble').innerHTML,/ボタンで進もう/);
 advance(h,.1);const chords=h.ids.get('notes').querySelectorAll('[data-chord]');assert.equal(chords.length,1);assert.equal(chords[0].querySelectorAll('[data-head]').length,3);assert.equal(chords[0].querySelectorAll('[data-stem]').length,1);
 ['a','d','g'].forEach(k=>h.key('keyup',k));
});
test('advanced prompts show only the base or no notes until the answer, and options never draw their answer key as a note',()=>{
 const h=harness();h.ctx.__send('select','s4');h.ctx.__send('learn');advance(h,1);
 let L=h.ctx.V.learn;assert.deepEqual(plain(L.promptPitches),plain(h.ctx.TQCore.STAGES[3].learn[0].promptPitches));assert.notDeepEqual(plain(L.promptPitches),plain(L.pitches));
 h.ctx.__send('menu');h.ctx.__send('select','s6');h.ctx.__send('learn');advance(h,1);assert.deepEqual(plain(h.ctx.V.learn.promptPitches),[]);assert.equal(h.ids.get('notes').children.length,0);
 for(const lesson of h.ctx.TQCore.STAGES[5].learn){if(lesson.answerKind==='choice')break;input(h,lesson.pitches||lesson.m);assert.equal(h.ctx.core.state().learnState,'explain');h.ctx.__send('next');}
 advance(h,.1);assert.equal(h.ctx.V.learn.answerKind,'choice');assert.equal(h.ids.get('notes').children.length,0);const buttons=h.ids.get('bubble').querySelectorAll('.choice');assert.equal(buttons.length,3);const answer=h.ctx.V.learn.m;buttons.find(b=>+b.dataset.m===answer).dispatch('click');assert.equal(h.ctx.core.state().learnState,'explain');advance(h,.1);assert.equal(h.ids.get('notes').children.length,0);
});
test('flat spellings use their actual staff step and display label; naturals explicitly cancel on the unbarred ribbon',()=>{
 const h=harness();assert.equal(h.ctx.stepOf(63,'Eb4'),2);assert.equal(h.ctx.stepOf(63,'D#4'),1);assert.equal(h.ctx.nm(63,'Eb4'),'ミ♭（E♭）');
 const ns=[{b:0,m:63,pitches:[63],meta:{spellings:['Eb4']}},{b:1,m:64,pitches:[64],meta:{spellings:['E4']}},{b:2,m:64,pitches:[64],meta:{spellings:['E4']}}];h.ctx.prepareAccidentals(ns);assert.deepEqual(ns.map(n=>n.accidentals[0]),['♭','♮','']);
 const g=h.ctx.drawNote({m:60,pitches:[60,63,67,70],meta:{spellings:['C4','Eb4','G4','Bb4']}},560,0,false);
 assert.equal(g.querySelectorAll('[data-head]').length,4);assert.equal(g.querySelectorAll('[data-stem]').length,1);assert.deepEqual(g.querySelectorAll('[data-accidental]').map(e=>e.textContent),['♭','♭']);
});
test('result review retains chord spellings and the final next button returns to the menu',()=>{
 const h=harness();h.ctx.__send('select','s6');h.ctx.fillResult({total:1,answered:1,pitchOk:0,pitchNg:1,pitchPct:0,pitchRank:'C',rhythmPct:100,rhythmRank:'S',per:1,gre:0,goo:0,miss:0,early:0,late:0,wrongBy:{'60,63,67,70':1},missBy:{},noteMeta:{'60,63,67,70':{spellings:['C4','Eb4','G4','Bb4']}}});
 assert.equal(h.ids.get('btnMenu').style.display,'none');assert.match(h.ids.get('rRev').innerHTML,/E♭/);assert.match(h.ids.get('rRev').innerHTML,/B♭/);assert.doesNotMatch(h.ids.get('rRev').innerHTML,/NaN|undefined/);h.ids.get('btnNextStage').dispatch('click');assert.equal(h.ctx.V.phase,'title');assert.equal(h.ctx.V.stageId,'s6');
});
test('all six automatic local sequences reach result, keep UI/core phase in sync and include real multi-note feedback',()=>{
 for(const stage of ['s1','s2','s3','s4','s5','s6']){const h=harness('?sim&local&auto&level='+stage);advance(h,160);assert.equal(h.ctx.V.phase,'result',stage);assert.equal(h.ctx.core.state().phase,'result',stage);assert.equal(h.ctx.V.stageId,stage);assert.ok(h.ctx.V.result.total>0,stage);assert.ok(h.ctx.V.result.answered>0,stage);assert.doesNotMatch(h.ids.get('rRev').innerHTML,/NaN|undefined/,stage);}
});

// Exercise the actual scheduling loop beyond the original eight-bar draft.
test('40-beat browser backing schedules bars 9 and 10 with real chord/bass values and terminates',()=>{
 const from=html.indexOf('var CHORDS ='),to=html.indexOf('/* ================== 表示の状態',from),pads=[],bass=[],clicks=[];let callback,cleared=0;
 assert.ok(from>=0&&to>from);
 const ctx=vm.createContext({AC:{currentTime:0},setInterval:f=>{callback=f;return 1;},clearInterval:()=>cleared++,stopLocalSources(){},sKick(){},sSnare(){},sHat(){},sClick:at=>clicks.push(at),sPad:(at,ms)=>{assert.ok(Array.isArray(ms));ms.forEach(m=>assert.ok(Number.isFinite(m)));pads.push({at,ms:[...ms]});},sBass:(at,m)=>{assert.ok(Number.isFinite(m));bass.push({at,m});}});
 vm.runInContext(html.slice(from,to),ctx);ctx.startBacking(0,0,4,40,.5);
 for(let i=0;i<=250;i++){ctx.AC.currentTime=i/10;callback();}
 assert.equal(clicks.length,4);assert.equal(pads.length,10);assert.equal(bass.length,20);assert.equal(pads[8].at,18);assert.equal(pads[9].at,20);assert.deepEqual(pads[8].ms,[48,55,60,64]);assert.deepEqual(pads[9].ms,[48,55,60,64]);assert.equal(ctx.sched,null);assert.ok(cleared>0);
});

// Model the specific author-level CSS rule as well as inline style. An empty
// inline display value falls back to #exitStage{display:none}, not visibility.
test('exit-stage control overrides its CSS-hidden default in every game phase and remains hidden on title/result',()=>{
 const h=harness(),button=h.ids.get('exitStage');
 const rule=html.match(/#exitStage\{([^}]*)\}/);assert.ok(rule,'CSS visibility rule exists');
 const cssDisplay=rule[1].match(/(?:^|;)display:([^;]+)/)[1].trim();assert.equal(cssDisplay,'none');
 const computedDisplay=()=>button.style.display||cssDisplay;
 for(const phase of ['learn','ready','challenge','closing','practice']){h.ctx.showOnly(phase);assert.equal(computedDisplay(),'inline-flex',phase+' must override CSS display:none');}
 for(const phase of ['title','result']){h.ctx.showOnly(phase);assert.equal(computedDisplay(),'none',phase);}
 h.ctx.__send('learn');assert.equal(computedDisplay(),'inline-flex');button.dispatch('click');assert.equal(h.ctx.V.phase,'title');assert.equal(computedDisplay(),'none');
});


// M32 presentation-only regressions. The core's grading windows are unchanged.
test('M32 held keys and result accents are independent, including black keys and folded octaves',()=>{
 const h=harness();h.ctx.onKey({m:60,v:100});h.ctx.flashKey(60,'ok');h.ctx.renderKeys(0);
 const white=h.ctx.keyEls[60];assert.ok(white.classList.contains('down'));assert.ok(white.classList.contains('ok'));
 h.ctx.onKey({m:60,v:0});h.ctx.renderKeys(.05);assert.ok(!white.classList.contains('down'));assert.ok(white.classList.contains('ok'));
 h.ctx.onKey({m:61,v:100});h.ctx.flashKey(61,'ng');h.ctx.renderKeys(.06);const black=h.ctx.keyEls[61];assert.ok(black.classList.contains('down'));assert.ok(black.classList.contains('ng'));
 h.ctx.renderKeys(.2);assert.ok(black.classList.contains('down'));assert.ok(!black.classList.contains('ng'));
 h.ctx.onKey({m:60,v:100});h.ctx.onKey({m:48,v:100});h.ctx.onKey({m:48,v:0});assert.equal(h.ctx.keyHeld[60],true,'one octave note-off cannot lift another held note');h.ctx.onKey({m:60,v:0});assert.equal(h.ctx.keyHeld[60],false);
});
test('M32 duplicate and revised judge events do not replay hero, contact marks, keys or combo rewards',()=>{
 const h=harness();h.ctx.__send('challenge');if(!h.ctx.BR.isRun())h.ctx.BR.toggleRun();advance(h,.05);const calls=[];h.ctx.hero.trigger=p=>calls.push(p);
 const e={i:0,grade:'miss',pitchOk:null,played:null,playedPitches:[],combo:0,score:0,big:false,dev:null};
 h.ctx.onJudge(e);const first={time:h.ctx.V.judgeT,comboTime:h.ctx.V.comboPopT,fx:h.ctx.V.fx.length};h.ctx.onJudge(e);
 assert.equal(calls.length,1);assert.equal(h.ctx.V.fx.length,first.fx);assert.equal(h.ctx.V.judgeT,first.time);
 const hit={grade:'perfect',pitchOk:true,played:60,playedPitches:[60],big:false,dev:0};
 h.ctx.vt=.1;h.ctx.onJudge({...hit,i:1,combo:1,score:1000});const latest=h.ids.get('judge').innerHTML,stamp=h.ctx.V.judgeT,fx=JSON.stringify(h.ctx.V.fx),keys=JSON.stringify(h.ctx.keyFlashSt),pop=h.ctx.V.comboPopT;
 const revise={...hit,i:0,revise:true,combo:2,score:2000};h.ctx.onJudge(revise);assert.equal(calls.length,2);assert.equal(h.ctx.V.score,2000);assert.equal(h.ctx.V.combo,2);
 assert.equal(h.ids.get('judge').innerHTML,latest);assert.equal(h.ctx.V.judgeT,stamp);assert.equal(JSON.stringify(h.ctx.V.fx),fx);assert.equal(JSON.stringify(h.ctx.keyFlashSt),keys);assert.equal(h.ctx.V.comboPopT,pop);
 h.ctx.vt=.2;h.ctx.onJudge({...hit,i:2,combo:3,score:3000});h.ctx.onJudge(revise);assert.equal(h.ctx.V.score,3000);assert.equal(h.ctx.V.combo,3);assert.equal(calls.length,3,'duplicate revision cannot rewind later totals');
 const big={...hit,i:3,combo:5,score:5000,big:true};h.ctx.onJudge(big);h.ctx.onJudge(big);assert.equal(calls.filter(p=>p==='combo').length,1);
 h.ctx.__send('menu');h.ctx.__send('select','s2');h.ctx.__send('challenge');if(!h.ctx.BR.isRun())h.ctx.BR.toggleRun();advance(h,.05);h.ctx.onJudge({...big,i:0});assert.equal(calls.at(-1),'combo');assert.equal(h.ctx.V.fx.length,1,'new stage/attempt accepts reused note index');
});
test('M32 wrong pitch with Perfect timing is visibly wrong, miss has no success contact, and transient UI clears on exit',()=>{
 const h=harness();h.ctx.__send('challenge');if(!h.ctx.BR.isRun())h.ctx.BR.toggleRun();advance(h,.05);h.ctx.V.combo=8;
 h.ctx.onJudge({i:0,grade:'perfect',pitchOk:false,played:61,playedPitches:[61],combo:0,score:0,big:false,dev:0});
 assert.equal(h.ids.get('judge').dataset.tone,'wrong');assert.match(h.ids.get('judge').innerHTML,/音 ✕[\s\S]*タイミング：[\s\S]*ピッタリ/);assert.match(h.ids.get('judge').innerHTML,/コンボ終了/);assert.equal(h.ctx.V.fx[0].ok,false);assert.equal(h.ctx.V.comboPopT,-9);
 h.ctx.onJudge({i:1,grade:'miss',pitchOk:null,played:null,combo:0,score:0,big:false});assert.equal(h.ctx.V.fx.filter(f=>f.ok).length,0);assert.match(h.ids.get('judge').innerHTML,/弾き逃し[\s\S]*未入力/);
 h.ctx.__send('menu');assert.equal(h.ctx.V.fx.length,0);assert.equal(h.ids.get('judge').innerHTML,'');assert.deepEqual(plain(h.ctx.keyFlashSt),{});
});
test('M32 snapshot restores completed IDs quietly and closing snapshots never replay celebrations',()=>{
 const h=harness();h.ctx.__send('challenge');if(!h.ctx.BR.isRun())h.ctx.BR.toggleRun();advance(h,.05);const snap=plain(h.ctx.core.snapshot());snap.phase='challenge';snap.notes[0][3]='ok';snap.combo=5;snap.score=5000;
 const calls=[];h.ctx.hero.trigger=p=>calls.push(p);h.ctx.applySnapshot(snap);h.ctx.onJudge({i:0,grade:'perfect',pitchOk:true,played:60,combo:5,score:5000,big:true,dev:0});assert.equal(calls.length,0);assert.equal(h.ctx.V.fx.length,0);
 h.ctx.onPhase({phase:'closing'});assert.equal(calls.filter(p=>p==='clear').length,1);assert.equal(h.ctx.V.fx.filter(f=>f.k==='confetti').length,70);
 snap.phase='closing';h.ctx.applySnapshot(snap);h.ctx.applySnapshot(snap);assert.equal(calls.filter(p=>p==='clear').length,1);assert.equal(h.ctx.V.fx.length,0);assert.equal(h.ctx.V.combo,5);
});
