// m4l_16 適応：旧 S5 のスクロール・0.6秒揭示・リズム結果の検証は S4 に残す。
// S5 の対応範囲（答え非表示/主音誤答/3秒揭示/分類復習/枠清掃）は test_m16_practice_ui.mjs。
// ハーネスは tests/test_demo1_ui.mjs の先頭 45 行をそのまま複製（ネイティブの描画・配置の検収ではない。実画面は tools/capture_m14_quiz.mjs）。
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

const ink='#1E1638';
function startQuiz(stage,seed=5){
 const h=harness();h.ctx.core=h.ctx.core;h.ctx.__send('select',stage);h.ctx.__send('challenge');h.ctx.BR.toggleRun();advance(h,.05);
 assert.equal(h.ctx.V.phase,'challenge');return h;
}
function notesOf(h){return h.ids.get('notes').querySelectorAll('[data-quiz]');}
// m4l_15：答えは流れる譜面ではなく固定の「答え」枠（#quizPanel）に出る
function panel(h){return h.ids.get('quizPanel');}
function revealState(h){const p=panel(h);return p&&p.parentNode?p.getAttribute('data-reveal'):null;}
function answerShownInStaff(h){
 const staff=h.ids.get('chalNotes');assert.ok(staff,'challenge staff exists');
 return staff.querySelectorAll('ellipse').filter(e=>e.getAttribute('fill')===ink||
  (e.getAttribute('data-head')!=null&&e.getAttribute('data-head')!=='prompt')).length;
}
function untilBeat(h,beat){let guard=0;while(h.ctx.BR.beat()<beat&&guard++<6000)advance(h,1/120);}
function noteAt(h,i){return h.ctx.V.notes[i];}
function play(h,i,m,early=0){const n=noteAt(h,i);untilBeat(h,h.ctx.V.startBeat+n.b-early);h.ctx.__input(m);advance(h,1/60);return n;}

test('判定前は白い問いの音とカードだけ。答えの符頭・変化記号・音名は描かない',()=>{
 for(const st of ['s4']){
  const h=startQuiz(st);untilBeat(h,h.ctx.V.startBeat-1);
  const qs=notesOf(h);assert.ok(qs.length>=2,st);
  for(const g of qs){
   const n=h.ctx.V.notes.find(x=>x.meta.qid===g.getAttribute('data-quiz'));
   assert.equal(g.querySelectorAll('[data-head]').length,1);assert.equal(g.querySelectorAll('[data-head]')[0].getAttribute('data-head'),'prompt');
   assert.equal(g.querySelectorAll('[data-role]')[0].textContent,st==='s4'?'基':'主');
   const texts=g.querySelectorAll('text').map(t=>t.textContent);assert.ok(texts.includes(n.meta.card[0])&&texts.includes(n.meta.card[1]),texts.join('/'));
   assert.equal(g.querySelectorAll('[data-accidental]').length,0,'問いは幹音だけ。答えの変化記号は出ない');
   assert.equal(g.querySelectorAll('ellipse').filter(e=>e.getAttribute('fill')===ink).length,0,'黒い（弾く）符頭はない');
   for(const t of texts)assert.doesNotMatch(t,new RegExp(h.ctx.nm(n.m,n.meta.spellings[0]).replace(/[()（）]/g,'.')),'答えの音名を表示しない');
   const card=g.querySelectorAll('rect')[0],y0=+card.getAttribute('y'),y1=y0+ +card.getAttribute('height');
   assert.ok(y0>=256&&y1<=484&&(y0>284||y1<271),'カードは staffClip 内、判定三角（y271–284）と重ならない');
   assert.ok(+card.getAttribute('x')>=436,'m4l_15：カードは判定枠（右端 434.5）に入らない');
   const head=g.querySelectorAll('[data-head]')[0],tag=g.querySelectorAll('[data-tag]')[0];
   assert.ok(+tag.getAttribute('cx')>+head.getAttribute('cx'),'m4l_15：役割標記は符頭の右上（左に張り出さない）');
  }
  assert.equal(revealState(h),'');assert.equal(panel(h).querySelectorAll('[data-answer]').length,0,'判定前の「答え」枠は空');
 }
});
// m4l_15（M14 の同名テストを改変）：答えは判定線の右ではなく固定の「答え」枠に出る。理由は TEST_ADAPTATIONS_M15.md
test('正解・音ちがい・漏れのどれでも、判定直後から 0.6 秒、固定の「答え」枠に正しい綴り・谱位・短い音名を出す（譜面には出さない）',()=>{
 const h=startQuiz('s4');
 const n0=play(h,0,noteAt(h,0).m);       // 0：正解
 let p=panel(h);assert.equal(revealState(h),'ok');assert.equal(p.getAttribute('data-qid'),n0.meta.qid);
 const body=p.querySelectorAll('[data-answer]')[0];assert.ok(body,'答えの本体');
 assert.equal(body.querySelectorAll('[data-head]')[0].getAttribute('data-head'),'answer');
 assert.equal(body.querySelectorAll('[data-name]')[0].textContent,h.ctx.nm(n0.m,n0.meta.spellings[0]).replace(/^.*（(.*)）$/,'$1'),'短い音名');
 assert.equal(answerShownInStaff(h),0,'流れる譜面には答えの符頭を描かない');
 assert.match(h.ids.get('judge').innerHTML,/音 ○/);
 advance(h,.4);assert.equal(revealState(h),'ok');assert.equal(+panel(h).querySelectorAll('[data-answer]')[0].getAttribute('opacity'),1,'0.45 秒までは不透明');
 advance(h,.25);assert.equal(revealState(h),'','0.6 秒で消える');
 const n1=noteAt(h,1);play(h,1,n1.meta.prompt.m);   // 1：基準音そのもの
 p=panel(h);assert.equal(revealState(h),'ng');assert.equal(p.querySelectorAll('[data-accidental]').map(e=>e.textContent).join(''),n1.meta.spellings[0].includes('b')?'♭':n1.meta.spellings[0].includes('#')?'♯':'');
 assert.match(h.ids.get('judge').innerHTML,/正解は/);assert.match(h.ids.get('judge').innerHTML,/基準の音をそのまま弾いたよ/);
 const n2=noteAt(h,2);untilBeat(h,h.ctx.V.startBeat+n2.b+0.5);   // 2：弾き逃し
 assert.equal(revealState(h),'miss');assert.equal(panel(h).getAttribute('data-qid'),n2.meta.qid);assert.match(h.ids.get('judge').innerHTML,/弾き逃し[\s\S]*正解は[\s\S]*未入力/);
});
test('S4 で基準音そのものを弾くと「基準の音」と出る（S5 の主音誤答は新練習のテストへ移植）',()=>{
 const h=startQuiz('s4');const n=noteAt(h,0);play(h,0,n.meta.prompt.m);
 assert.match(h.ids.get('judge').innerHTML,/基準の音をそのまま弾いたよ/);assert.doesNotMatch(h.ids.get('judge').innerHTML,/主音/);
});
test('舞台を開き直しても（snapshot）題単は同じで、終わった揭示は再生しない',()=>{
 const h=startQuiz('s4');play(h,0,noteAt(h,0).m);const qids=h.ctx.V.notes.map(n=>n.meta.qid);
 h.ctx.applySnapshot(h.ctx.core.snapshot());advance(h,1/60);
 assert.deepEqual(h.ctx.V.notes.map(n=>n.meta.qid),qids);assert.equal(h.ctx.V.notes[0].st,'ok');assert.equal(revealState(h),'');
});
// 「読譜」→「正答」の見出しの切り替えは、この DOM モデルに見出し要素の入れ子がないため Chrome（tools/capture_m14_quiz.mjs）で確かめる。
test('結果：S4 は答えた問題を分母にした説明と、分類ごとの復習（小譜なし）',()=>{
 const h=harness('?sim&local&auto&level=s4');advance(h,120);assert.equal(h.ctx.V.phase,'result');
 const rev=h.ids.get('rRev').innerHTML;assert.doesNotMatch(rev,/NaN|undefined|<svg/);
 const r=h.ctx.V.result;const weak=r.byType.filter(x=>x.ng+x.miss>0);if(weak.length)assert.match(rev,new RegExp(weak[0].label.replace(/[()（）]/g,'.')));
 assert.match(h.ids.get('rPitchD').innerHTML,/答えた/);
 h.ctx.fillResult({total:1,answered:1,pitchOk:1,pitchNg:0,pitchPct:100,pitchRank:'S',rhythmPct:100,rhythmRank:'S',per:1,gre:0,goo:0,miss:0,early:0,late:0,wrongBy:{},missBy:{},noteMeta:{}});
 assert.match(h.ids.get('rPitchD').innerHTML,/弾いた/,'S1–3・S6 の結果文はもとのまま');
});
test('S4 の学習も問いの基準音を白い音符＋「基」で描く。S5 学習は音符なしのまま',()=>{
 const h=harness();h.ctx.__send('select','s4');h.ctx.__send('learn');advance(h,1);
 const heads=h.ids.get('notes').querySelectorAll('[data-head]');assert.equal(heads.length,1);assert.equal(heads[0].getAttribute('data-head'),'prompt');
 assert.equal(h.ids.get('notes').querySelectorAll('[data-role]')[0].textContent,'基');
 h.ctx.__send('menu');h.ctx.__send('select','s5');h.ctx.__send('learn');advance(h,1);assert.equal(h.ids.get('notes').querySelectorAll('[data-head]').length,0);
});

/* ---------- m4l_15 追加 ---------- */
test('M32: S4 and S1 use one bounded contact mark at the judge line, without stars or crossing slashes',()=>{
 const h=startQuiz('s4');play(h,0,noteAt(h,0).m);
 const kinds=h.ctx.V.fx.map(f=>f.k);assert.ok(kinds.includes('impact'));assert.ok(!kinds.includes('star'));assert.ok(!kinds.includes('ring'));assert.ok(!kinds.includes('slash'));
 for(const f of h.ctx.V.fx)if(f.k==='impact')assert.equal(f.x,h.ctx.JUDGE_X);
 const s1=harness();s1.ctx.__send('select','s1');s1.ctx.__send('challenge');s1.ctx.BR.toggleRun();advance(s1,.05);
 const n=s1.ctx.V.notes[0];untilBeat(s1,s1.ctx.V.startBeat+n.b);s1.ctx.__input(n.m);advance(s1,1/60);
 const k1=s1.ctx.V.fx.map(f=>f.k);assert.ok(k1.includes('impact'));assert.ok(!k1.includes('star'));assert.ok(!k1.includes('qring'));assert.ok(!k1.includes('slash'));
});
test('m4l_15：音名モード（ドレミ＋CDE / ドレミ / CDE）で「答え」枠の短い音名が切り替わる',()=>{
 const want={both:'E♭',doremi:'ミ♭',abc:'E♭'};
 for(const mode of ['both','doremi','abc']){
  const h=startQuiz('s4');h.ctx.__send('names',mode);advance(h,1/60);
  const n=noteAt(h,1);assert.equal(n.meta.spellings[0],'Eb4');play(h,1,n.m);
  assert.equal(panel(h).querySelectorAll('[data-name]')[0].textContent,want[mode],mode);
 }
});
test('m4l_15：カードの左端は max(音符+34, 436)、幅は文字に合わせて 96–150。全 53 題の文字が収まる',()=>{
 const h=harness();
 assert.equal(h.ctx.cardLeft(300),436);assert.equal(h.ctx.cardLeft(410),444);assert.equal(h.ctx.cardLeft(700),734);
 for(const st of [h.ctx.TQCore.STAGE4,h.ctx.TQCore.STAGE5])for(const it of st.quiz.items){
  const w=h.ctx.cardWidth(it.card);assert.ok(w>=96&&w<=150,it.qid+' '+w);
  assert.ok(w-15-8>=Math.max(h.ctx.textW(it.card[0],15),h.ctx.textW(it.card[1],14)),it.qid+' 文字幅の見積もりが収まる');
 }
});
test('m4l_15：「答え」枠は S4 の挑戦中だけ（結果画面・S1 には描かない）',()=>{
 const h=harness('?sim&local&auto&level=s4');advance(h,1);h.ctx.__send('challenge');advance(h,6);
 assert.equal(h.ctx.V.phase,'challenge');assert.ok(panel(h)&&panel(h).parentNode);
 advance(h,60);assert.equal(h.ctx.V.phase,'result');assert.equal(panel(h).parentNode,null,'結果画面では枠を消す');
 const s1=harness('?sim&local&auto&level=s1');advance(s1,20);assert.equal(s1.ctx.V.phase,'challenge');assert.equal(s1.ids.get('quizPanel'),undefined);
});

test('answerShownInStaff catches tagged answers and untagged black heads only inside chalNotes',()=>{
 const h=startQuiz('s4');advance(h,1/60);const staff=h.ids.get('chalNotes');assert.equal(answerShownInStaff(h),0);
 h.ctx.mk('ellipse',{'data-head':'answer',fill:ink},staff);
 h.ctx.mk('ellipse',{fill:ink},staff);
 assert.equal(answerShownInStaff(h),2,'neither explicit answer tags nor plain black heads may bypass the gate');
 h.ctx.mk('ellipse',{'data-head':'answer',fill:ink},h.ids.get('quizPanel'));
 assert.equal(answerShownInStaff(h),2,'the permitted fixed answer panel is outside the flowing staff scope');
});
