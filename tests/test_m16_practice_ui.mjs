// Full inline stage script + real core in a small DOM model. This is functional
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
 function matches(e,sel){const cls=sel.match(/\.([\w-]+)/),tag=sel.match(/^[\w-]+/),attr=sel.match(/\[([\w-]+)\]/);return(!cls||e.className.split(' ').includes(cls[1]))&&(!tag||e.tagName===tag[0])&&(!attr||(attr[1].startsWith('data-')?e.dataset[attr[1].slice(5).replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]!=null:e.attrs[attr[1]]!=null));}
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

// M16: same real-core/inline harness, scoped to S5 self-paced UI.
function practice(h){h.ctx.__send('select','s5');h.ctx.__send('challenge');advance(h,1/60);assert.equal(h.ctx.V.phase,'practice');return h.ctx.V.practice;}
function notes(h){return h.ids.get('practiceNotes');}
function answer(h){return notes(h).querySelectorAll('[data-practice-answer]');}
function serial(e){return JSON.stringify({tag:e.tagName,attrs:e.attrs,text:e.textContent,children:e.children.map(x=>JSON.parse(serial(x)))});}
function nodeTexts(h,ids){return ids.map(id=>{const e=h.ids.get(id);return e.textContent+' '+e.innerHTML;}).join(' ');}
const practiceIds=['practiceCounter','practiceQuestion','practiceStatus','practiceExplanation','practiceNext'];

test('S5 title says own pace with no time limit, restores rhythm labels for other stages',()=>{
 const h=harness();h.ctx.__send('select','s5');assert.match(h.ids.get('tempoHint').textContent,/自分のペース・時間制限なし/);assert.doesNotMatch(h.ids.get('btnChal').textContent,/チャレンジ/);assert.match(h.ids.get('pl2').textContent,/じっくり練習/);
 h.ctx.__send('select','s4');assert.match(h.ids.get('tempoHint').textContent,/BPM/);assert.equal(h.ids.get('btnChal').textContent,'チャレンジだけ');assert.equal(h.ids.get('pl2').textContent,'② リズムチャレンジ');
});
test('stopped host: one stationary tonic and question wait indefinitely without answer or rhythm UI',()=>{
 const h=harness(),p=practice(h),before=serial(notes(h));assert.equal(h.ctx.BR.isRun(),false);
 assert.equal(notes(h).querySelectorAll('[data-head]').length,1);assert.equal(notes(h).querySelectorAll('[data-head]')[0].getAttribute('data-head'),'prompt');assert.equal(notes(h).querySelectorAll('[data-role]')[0].textContent,'主');assert.equal(answer(h).length,0);
 assert.equal(h.ids.get('practiceQuestion').textContent,p.meta.card.join('：'));
 for(const id of ['judgeLine','beatLamps','judge','count','combo'])assert.equal(h.ids.get(id).style.display,'none',id);
 assert.doesNotMatch(nodeTexts(h,practiceIds),/タイミング|リズム|漏|ミス|はやめ|おそめ/);
 advance(h,60);assert.equal(h.ctx.V.practice.idx,0);assert.equal(serial(notes(h)),before);assert.equal(h.ctx.V.score,0);assert.equal(h.ids.get('chalNotes'),undefined);assert.equal(h.ids.get('quizPanel'),undefined);
});
test('first answer is final, revealed notation stays opaque and unchanged through explanation, next question clears it',()=>{
 const h=harness(),p=practice(h);h.ctx.__input(p.m);advance(h,1/60);assert.equal(h.ctx.V.practice.state,'explain');assert.equal(h.ctx.V.practice.pitchOk,true);assert.equal(h.ctx.V.score,1000);assert.equal(answer(h).length,1);
 const shown=serial(notes(h));assert.equal(notes(h).querySelectorAll('[data-practice-name]')[0].textContent,h.ctx.nm(p.m,p.meta.spellings[0]));
 h.ctx.__input(p.m+1);advance(h,2.8);assert.equal(h.ctx.V.practice.state,'explain');assert.equal(h.ctx.V.score,1000);assert.equal(serial(notes(h)),shown);
 advance(h,.25);assert.equal(h.ctx.V.practice.idx,1);assert.equal(h.ctx.V.practice.state,'ask');assert.equal(answer(h).length,0);assert.equal(h.ids.get('practiceExplanation').textContent,'最初に弾いた1音を答えとして数えます。');assert.notEqual(h.ids.get('practiceQuestion').textContent,p.meta.card.join('：'));
});
test('wrong tonic is not renamed as a reference note; wrong still reveals correct spelling with no timing judgement',()=>{
 const h=harness(),p=practice(h);h.ctx.__input(p.meta.prompt.m);advance(h,1/60);
 assert.equal(h.ctx.V.practice.pitchOk,false);assert.equal(h.ctx.V.score,0);assert.match(h.ids.get('practiceExplanation').textContent,/主音そのものを弾いたよ/);assert.doesNotMatch(h.ids.get('practiceExplanation').textContent,/基準/);assert.equal(answer(h)[0].getAttribute('data-practice-answer'),String(p.m));assert.equal(h.ids.get('judge').innerHTML,'');assert.equal(h.ctx.V.fx.length,0);
 assert.equal(h.ctx.__log().filter(e=>e.t==='judge').length,0);
});
test('ask snapshot keeps the same question, stationary tonic, and hidden target',()=>{
 const h=harness(),p=practice(h),before=serial(notes(h));advance(h,9);h.ctx.applySnapshot(h.ctx.core.snapshot());advance(h,1/60);
 assert.equal(h.ctx.V.practice.meta.qid,p.meta.qid);assert.equal(h.ctx.V.practice.state,'ask');assert.equal(serial(notes(h)),before);assert.equal(answer(h).length,0);
});
test('explain snapshot resumes remaining core time instead of restarting three seconds or replaying hit',()=>{
 const h=harness(),p=practice(h);let hits=0;h.ctx.hero.trigger=()=>hits++;h.ctx.__input(p.m);advance(h,2);assert.equal(hits,1);
 const s=h.ctx.core.snapshot();assert.ok(s.practice.remainingSeconds>.95&&s.practice.remainingSeconds<1.05);const before=serial(notes(h));h.ctx.applySnapshot(s);advance(h,1/60);assert.equal(hits,1);assert.equal(serial(notes(h)),before);assert.equal(h.ctx.V.score,1000);
 advance(h,.8);assert.equal(h.ctx.V.practice.state,'explain');advance(h,.25);assert.equal(h.ctx.V.practice.idx,1);assert.equal(h.ctx.V.practice.state,'ask');assert.equal(answer(h).length,0);
});
test('held key carried across three-second explanation requires release, including snapshot recovery',()=>{
 const h=harness(),p=practice(h);h.ctx.__press(p.m);advance(h,3.1);assert.equal(h.ctx.V.practice.idx,1);assert.equal(h.ctx.V.practice.needsRelease,true);assert.match(h.ids.get('practiceStatus').textContent,/離して/);
 h.ctx.applySnapshot(h.ctx.core.snapshot());advance(h,1/60);assert.match(h.ids.get('practiceStatus').textContent,/離して/);h.ctx.__press(h.ctx.V.practice.m);advance(h,.1);assert.equal(h.ctx.V.practice.state,'ask');
 h.ctx.BR.releaseAll();assert.equal(h.ctx.V.practice.needsRelease,false);assert.doesNotMatch(h.ids.get('practiceStatus').textContent,/離して/);h.ctx.__input(h.ctx.V.practice.m);advance(h,1/60);assert.equal(h.ctx.V.practice.state,'explain');assert.equal(h.ctx.V.score,2000);
});
test('all 19 answers use written staff step, accidental, full name in three name modes; question never exposes target',()=>{
 const h=harness();practice(h);
 for(const item of h.ctx.TQCore.STAGE5.quiz.items)for(const mode of ['both','doremi','abc']){
  h.ctx.__send('names',mode);
  const m=h.ctx.TQCore.spellingMidi(item.answer),p={idx:0,total:18,state:'ask',m,pitches:[m],meta:{qid:item.qid,card:item.card,prompt:{m:h.ctx.TQCore.spellingMidi(item.prompt),spelling:item.prompt},spellings:[item.answer]},needsRelease:false,heldPitches:[],explanation:'',pitchOk:null};
  h.ctx.practiceState(p,false);h.ctx.frame(h.ctx.T(),1/60);assert.equal(answer(h).length,0,item.qid+' '+mode);
  p.state='explain';p.pitchOk=true;p.explanation=h.ctx.TQCore.practiceExplanation(item.qid);h.ctx.practiceState(p,false);h.ctx.frame(h.ctx.T(),1/60);
  const g=answer(h)[0],head=g.querySelectorAll('ellipse').find(e=>e.getAttribute('fill')==='#1E1638');assert.equal(+head.getAttribute('cy'),h.ctx.yOf(m,item.answer),item.qid);
  const acc=g.querySelectorAll('[data-accidental]').map(e=>e.textContent).join('');assert.equal(acc,item.answer.includes('#')?'♯':item.answer.includes('b')?'♭':'',item.qid);
  assert.equal(notes(h).querySelectorAll('[data-practice-name]')[0].textContent,h.ctx.nm(m,item.answer),item.qid+' '+mode);
  const label=notes(h).querySelectorAll('[data-practice-label]')[0];assert.equal(label.getAttribute('fill'),'url(#paperG)');assert.ok(925+h.ctx.textW(h.ctx.nm(m,item.answer),30)<=1208,item.qid+' label fits its paper background');
 }
});
test('last answer explains for three seconds before result, completion and type review have no rhythm remnants',()=>{
 const h=harness();practice(h);
 for(let i=0;i<18;i++){const p=h.ctx.V.practice;h.ctx.__input(i===6?p.m+1:p.m);advance(h,i===17?2.8:3.05);if(i<17)assert.equal(h.ctx.V.practice.idx,i+1);}
 assert.equal(h.ctx.V.phase,'practice');assert.equal(h.ctx.V.practice.state,'explain');advance(h,.25);assert.equal(h.ctx.V.phase,'result');
 const r=h.ctx.V.result;assert.equal(r.answered,18);assert.equal(r.pitchOk,17);assert.equal(r.pitchNg,1);assert.equal(r.score,17000);assert.equal(r.mode,'selfPaced');assert.match(h.ids.get('rRhy').innerHTML,/18.*18/);assert.equal(h.ids.get('rkR').style.display,'none');assert.equal(h.ids.get('rBars').innerHTML,'');
 assert.doesNotMatch(nodeTexts(h,['rPitchQ','rSecondK','rSecondQ','rPitchD','rRhy','rBars','rkR','rTend','rRev']),/タイミング|リズム|弾き逃し|ミス|はやい|おそい|NaN|undefined/);
 for(const row of r.byType)assert.ok(h.ids.get('rRev').innerHTML.includes(row.label));assert.equal(notes(h).parentNode,null);assert.equal(h.ids.get('practicePrompt').style.display,'none');
 h.ctx.fillResult({total:1,answered:1,pitchOk:1,pitchNg:0,pitchPct:100,pitchRank:'S',rhythmPct:100,rhythmRank:'S',per:1,gre:0,goo:0,miss:0,early:0,late:0,wrongBy:{},missBy:{},noteMeta:{}});assert.match(h.ids.get('rSecondK').innerHTML,/リズム/);assert.equal(h.ids.get('rkR').style.display,'');assert.match(h.ids.get('rBars').innerHTML,/ピッタリ/);
});
test('auto/SIM completes S5 while stopped and keeps its intentional wrong answer wrong',()=>{
 const h=harness('?sim&local&stopped&auto&level=s5');advance(h,120);assert.equal(h.ctx.V.phase,'result');assert.equal(h.ctx.BR.isRun(),false);assert.equal(h.ctx.V.result.pitchOk,17);assert.equal(h.ctx.V.result.pitchNg,1);assert.equal(h.ctx.V.result.score,17000);assert.equal(h.ctx.V.result.per,0);assert.equal(h.ctx.V.result.miss,0);assert.equal(h.ctx.__log().filter(e=>e.t==='judge').length,0);
});
test('return from S5 to other stages restores judge lane and rhythm UI, removes practice answer',()=>{
 const h=harness(),p=practice(h);h.ctx.__input(p.m);advance(h,.1);h.ctx.__send('menu');h.ctx.__send('select','s4');h.ctx.__send('challenge');h.ctx.BR.toggleRun();advance(h,.05);
 assert.equal(h.ctx.V.phase,'challenge');assert.equal(h.ids.get('judgeLine').style.display,'');assert.equal(h.ids.get('beatLamps').style.display,'');assert.equal(h.ids.get('judge').style.display,'');assert.equal(h.ids.get('practicePrompt').style.display,'none');assert.equal(notes(h).parentNode,null);assert.ok(h.ids.get('chalNotes').parentNode);assert.ok(h.ids.get('quizPanel').parentNode);assert.equal(h.ctx.V.practice,null);
});

test('worst-case 16-type result keeps every type in a bounded scroller and puts mistakes first',()=>{
 const h=harness(),rows=Array.from({length:16},(_,i)=>({qtype:'t'+i,label:'分類'+i,total:1,ok:i===15?0:1,ng:i===15?1:0,miss:0}));
 h.ctx.fillResult({mode:'selfPaced',total:18,answered:18,pitchOk:17,pitchNg:1,pitchPct:94,pitchRank:'A',byType:rows});
 const review=h.ids.get('rRev').innerHTML;assert.equal((review.match(/class="ri"/g)||[]).length,16);assert.ok(review.indexOf('分類15')<review.indexOf('分類0'),'wrong type comes first');
 assert.ok(h.ids.get('result').className.split(' ').includes('practiceResult'));
 const css=html.match(/#result\.practiceResult \.rev \.items\{([^}]*)\}/);assert.ok(css);assert.match(css[1],/max-height:116px/);assert.match(css[1],/overflow-y:auto/);assert.match(css[1],/pointer-events:auto/,'override the noninteractive HUD parent');assert.match(h.ids.get('rTend').textContent,/スクロール/);
});
