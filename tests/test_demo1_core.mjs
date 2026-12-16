import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url), TQ=require('../tq_core.js');

function harness(stage) {
  let wall=0; const events=[];
  const core=TQ.create({stage,wall:()=>wall,emit:e=>events.push(e)});
  return {core,events,last:t=>events.filter(e=>e.t===t).at(-1),all:t=>events.filter(e=>e.t===t),
    setWall:t=>wall=t,wall:()=>wall,
    tick(beat,run=1,tempo=120){wall+=Math.max(0,(beat-core.clock().beat)*60/tempo);core.tick(beat,run,tempo);},
    pass(seconds){wall+=seconds;core.tick(core.clock().beat+seconds*2,1,120);}};
}
const pitches=v=>Array.isArray(v)?v:[v];
function arm(h,id) {
  if(id)h.core.ui('select',id);
  h.tick(.25);h.core.ui('challenge');assert.equal(h.core.state().phase,'challenge');return h.core.state().startBeat;
}
const chordStage={id:'test',title:'test',learn:[{m:60,pitches:[60,64,67],q:'chord',ok:'ok',hint:'hint'}],chart:[[0,[60,64,67]],[4,[60,64,67]]],endBeat:32};
function chordInput(h,start,notes=[60,64,67],gaps=[0,.025,.05]) {
  for(let i=0;i<notes.length;i++){
    h.tick(start+gaps[i]*2);h.core.noteOn(notes[i],100,start+gaps[i]*2);
  }
}
function finish(h,start) {const end=h.core.snapshot().endBeat;h.tick(start+end-2);assert.equal(h.core.state().phase,'closing');h.tick(start+end+4);assert.equal(h.core.state().phase,'result');return h.core.state().result;}

test('all six stages remain selectable immediately after the M30 curriculum revision',()=>{
  assert.deepEqual(TQ.STAGE1.chart.slice(0,4),[[0,60],[2,64],[4,67],[6,64]]);
  assert.equal(TQ.STAGES.length,6);
  for(const [index,stage] of TQ.STAGES.entries()){
    const h=harness();h.core.ui('select',stage.id);
    assert.equal(h.core.state().stageId,stage.id);assert.equal(h.last('stage').index,index+1);
    assert.equal(h.core.snapshot().stageTitle,stage.title);assert.equal(h.core.snapshot().stageIndex,index+1);
  }
});

test('all chart pitch classes are taught, all charts finish before closing, and second/third levels have real material',()=>{
  assert.equal(TQ.STAGE2.chart.length,45);assert.equal(TQ.STAGE3.chart.length,29);
  for(const stage of TQ.STAGES){
    const taught=new Set(stage.learn.flatMap(l=>l.pitches||[l.m]).map(m=>m%12));
    if(stage.quiz){
      // m4l_14：S4/S5 は答えの音級ではなく「学習で扱った問いの種類」に限る（答えは基準音・調から推算するため、未学習の音級も出る）。
      // 学習の 5 問＝ウォームアップの 5 問で、題庫の family はすべてそこに含まれる。静的見本と実際の多数の題単の両方で確かめる。
      const byId=Object.fromEntries(stage.quiz.items.map(i=>[i.qid,i])), taughtFam=new Set(stage.quiz.warmup.map(id=>byId[id].family));
      assert.equal(stage.quiz.warmup.length,stage.learn.length);
      for(const it of stage.quiz.items)assert.ok(taughtFam.has(it.family),stage.id+': '+it.qid);
      for(const chart of [stage.chart,...[1,2,3].map(a=>TQ.buildQuiz(stage,99,a).chart)])
        for(const [b,,meta] of chart){assert.ok(b<stage.endBeat-2);assert.ok(taughtFam.has(meta.family),stage.id+': '+meta.qid);}
      continue;
    }
    for(const [b,value] of stage.chart){assert.ok(b<stage.endBeat-2);for(const m of pitches(value))assert.ok(taught.has(m%12),stage.id+': '+m);}
  }
  assert.ok(TQ.STAGE2.learn.some(l=>l.m===62));assert.ok(TQ.STAGE2.learn.some(l=>l.m===65));
  assert.ok(TQ.STAGE3.chart.some(n=>Array.isArray(n[1])));
});

for(const id of ['s1','s2','s3','s4','s6'])test(id+': learning, ready, perfect challenge, result, retry and menu preserve selected stage',()=>{
  const h=harness(),stage=TQ.STAGES.find(s=>s.id===id);
  h.core.ui('select',id);h.core.ui('learn');
  for(let i=0;i<stage.learn.length;i++){
    assert.equal(h.last('learnQ').idx,i);assert.equal(h.last('learnQ').total,stage.learn.length);
    const expected=stage.learn[i].pitches||[stage.learn[i].m];
    for(const m of expected)h.core.noteOn(m,100,null);
    assert.equal(h.last('learnOk').idx,i);assert.deepEqual(h.last('learnOk').pitches,expected);
    for(const m of expected)h.core.noteOff(m);
    h.core.ui('next');
  }
  assert.equal(h.core.state().phase,'ready');h.tick(.25);const start=h.core.state().startBeat;
  // m4l_14：実際に弾くのは core がこの試行で作った譜面。S1–3・S6 では静的 stage.chart と同一であることも確かめる。
  const chart=h.core.state().notes.map(n=>[n.b,n.pitches.length>1?n.pitches.slice():n.m]);
  if(stage.quiz)assert.deepEqual(h.core.state().notes.map(n=>n.meta.qid),h.last('phase').quiz.qids);
  else assert.deepEqual(chart,stage.chart.map(r=>[r[0],r[1]]));
  for(const [b,value] of chart){
    h.tick(start+b);for(const m of pitches(value))h.core.noteOn(m,100,start+b);
    if(Array.isArray(value))h.pass(.081);
    for(const m of pitches(value))h.core.noteOff(m);
  }
  const r=finish(h,start);assert.equal(r.pitchPct,100);assert.equal(r.rhythmPct,100);assert.equal(r.maxCombo,chart.length);
  assert.equal(r.stageId,id);assert.equal(r.stageTitle,stage.title);
  h.core.ui('again');assert.equal(h.core.state().stageId,id);assert.equal(h.core.state().score,0);
  h.core.ui('menu');assert.equal(h.core.state().phase,'title');assert.equal(h.core.snapshot().stageId,id);
});

// M16: S5 keeps the complete learning/retry path, but intentionally has no ready or rhythm phase.
test('s5: learning enters untimed practice while stopped; all18 answers, result, retry and menu preserve selected stage',()=>{
  const h=harness();h.core.ui('select','s5');h.core.ui('learn');
  for(const [i,L] of TQ.STAGE5.learn.entries()){
    assert.equal(h.last('learnQ').idx,i);h.core.noteOn(L.m,100,null);
    assert.equal(h.last('learnOk').idx,i);h.core.noteOff(L.m);h.core.ui('next');
  }
  assert.equal(h.core.state().phase,'practice');assert.equal(h.core.clock().run,false);
  for(let i=0;i<18;i++){
    const p=h.core.snapshot().practice;assert.equal(p.idx,i);assert.equal(p.state,'ask');
    h.core.noteOn(p.m,100,null);h.core.noteOff(p.m);h.setWall(h.wall()+3);h.core.tick(0,0,92);
  }
  const r=h.core.state().result;assert.equal(h.core.state().phase,'result');
  assert.equal(r.stageId,'s5');assert.equal(r.stageTitle,TQ.STAGE5.title);
  assert.equal(r.mode,'selfPaced');assert.equal(r.pitchPct,100);assert.equal(r.rhythmPct,null);
  assert.equal(r.answered,18);assert.equal(r.miss,0);assert.equal(r.score,18000);assert.equal(r.maxCombo,18);
  h.core.ui('again');assert.equal(h.core.state().phase,'practice');assert.equal(h.core.state().score,0);
  assert.equal(h.core.snapshot().practice.idx,0);assert.equal(h.core.state().stageId,'s5');
  h.core.ui('menu');assert.equal(h.core.state().phase,'title');assert.equal(h.core.snapshot().stageId,'s5');
});

test('select only works on title; invalid IDs leave state and selection intact',()=>{
  const h=harness();h.core.ui('select','unknown');assert.equal(h.core.state().stageId,'s1');
  h.core.ui('select','s2');h.core.ui('learn');h.core.ui('select','s3');assert.equal(h.core.state().stageId,'s2');
  h.core.ui('menu');h.core.ui('select','s3');assert.equal(h.core.state().stageId,'s3');
});

test('chord learning accepts held target only, extra and missing pitches give guidance without a wrong count',()=>{
  const h=harness(chordStage);h.core.ui('learn');
  for(const m of [60,64,62])h.core.noteOn(m,100,null);
  assert.equal(h.core.state().wrongs,0);assert.equal(h.all('learnWrong').length,0);
  assert.deepEqual(h.last('learnProgress').missingPitches,[67]);assert.deepEqual(h.last('learnProgress').extraPitches,[62]);
  h.core.noteOn(67,100,null);assert.equal(h.all('learnOk').length,0);
  h.core.noteOff(62);assert.equal(h.all('learnOk').length,1);assert.equal(h.core.state().learnState,'explain');
  h.setWall(2);h.core.noteOn(60,100,null);h.core.noteOff(64);assert.equal(h.core.state().phase,'learn');
  h.core.ui('next');assert.equal(h.core.state().phase,'ready');
});

test('old held notes cannot solve a new chord question, and duplicate note-off does not create a note-on',()=>{
  const h=harness(chordStage);h.core.noteOn(64,100,null);h.core.noteOn(67,100,null);
  h.core.ui('learn');h.core.noteOn(60,100,null);assert.equal(h.all('learnOk').length,0);
  h.core.noteOff(64);h.core.noteOff(64);h.core.noteOn(64,100,null);assert.equal(h.all('learnOk').length,0);
  h.core.noteOn(67,100,null);assert.equal(h.all('learnOk').length,1);
});

test('challenge chord collects for 80ms and judges from the first note-on while all keys stay down',()=>{
  const h=harness(chordStage),start=arm(h);chordInput(h,start);
  assert.equal(h.all('judge').length,0);assert.equal(h.all('chordProgress').length,3);
  h.pass(.031);const j=h.last('judge');assert.equal(j.grade,'perfect');assert.equal(j.pitchOk,true);assert.equal(j.dev,0);
  assert.deepEqual(j.playedPitches,[60,64,67]);assert.deepEqual(j.pitches,[60,64,67]);
  assert.equal(h.all('key').filter(e=>e.v===0).length,0,'no releases were needed');
});

test('an extra fourth pitch within the collection window prevents an early false success',()=>{
  const h=harness(chordStage),start=arm(h);chordInput(h,start,[60,64,67,62],[0,.02,.04,.06]);h.pass(.021);
  const j=h.last('judge');assert.equal(j.pitchOk,false);assert.equal(j.grade,'perfect');assert.equal(h.core.state().stats.wrongBy['60,64,67'],1);
});

test('missing or wrong chord pitch counts an answered pitch error, not a missed event',()=>{
  for(const notes of [[60],[60,64],[60,65,67]]){
    const h=harness(chordStage),start=arm(h);chordInput(h,start,notes,notes.map((_,i)=>i*.02));h.pass(.081);
    assert.equal(h.last('judge').pitchOk,false);assert.equal(h.core.state().stats.pitchNg,1);assert.equal(h.core.state().stats.mis,0);
  }
});

test('80ms is inclusive; a note just outside it cannot complete the previous chord',()=>{
  for(const gap of [.08,.08001]){
    const h=harness(chordStage),start=arm(h);chordInput(h,start,[60,64,67],[0,.04,gap]);h.pass(.081);
    assert.equal(h.all('judge')[0].pitchOk,gap===.08);assert.equal(h.all('judge').length,1);
  }
});

test('octave duplicates and repeated note-ons do not count as extra chord pitches',()=>{
  const h=harness(chordStage),start=arm(h);chordInput(h,start,[72,72,60,76,79],[0,.01,.02,.03,.04]);h.pass(.041);
  assert.equal(h.last('judge').pitchOk,true);assert.equal(h.last('judge').playedPitches.length,3);
});

test('every note-on must remain within the timing window, including after a late first note',()=>{
  const h=harness(chordStage),start=arm(h);chordInput(h,start,[60,64,67],[.1,.12,.14]);h.pass(.081);
  assert.equal(h.all('judge')[0].pitchOk,false);assert.equal(h.all('judge')[0].grade,'good');
});

test('too-early chord starts cannot drag a target into an early judgment',()=>{
  const h=harness(chordStage),start=arm(h);h.tick(start-.3);h.core.noteOn(60,100,start-.3);
  assert.equal(h.last('free').why,'count');assert.equal(h.all('chordProgress').length,0);
});

test('calibration offsets apply to chord timestamps and late-timestamp delivery can revise an auto miss',()=>{
  const h=harness(chordStage),start=arm(h);h.core.setCalib(150);h.tick(start+.9);
  assert.equal(h.last('judge').grade,'miss');
  for(const [i,m] of [60,64,67].entries())h.core.noteOn(m,100,start+.3+i*.02);
  h.pass(.081);const j=h.last('judge');assert.equal(j.grade,'perfect');assert.equal(j.pitchOk,true);assert.equal(j.revise,true);assert.equal(j.big,false);
  assert.equal(h.core.state().stats.mis,0);
});

test('stop, seek, and menu cancel unfinished chord collection and cannot leak a judgment into another stage',()=>{
  for(const action of ['stop','seek','menu']){
    const h=harness(chordStage),start=arm(h);h.tick(start);h.core.noteOn(60,100,start);
    if(action==='stop')h.core.tick(start,0,120);
    if(action==='seek')h.core.tick(start-2,1,120);
    if(action==='menu')h.core.ui('menu');
    const n=h.all('judge').length;h.setWall(h.wall()+1);h.core.noteOn(64,100,start);h.core.noteOff(60);
    assert.equal(h.all('judge').length,n);
    h.core.ui('menu');h.core.ui('select','s2');assert.equal(h.core.snapshot().stageId,'s2');assert.equal(h.core.state().score,0);
  }
});

test('closing freezes judgments and result snapshots retain chord arrays and selected stage',()=>{
  const h=harness(chordStage),start=arm(h);chordInput(h,start);h.pass(.031);h.tick(start+30);
  const before=JSON.stringify(h.core.state().stats);h.core.noteOn(60,100,start+4);h.core.noteOn(64,100,start+4);h.pass(.1);
  assert.equal(JSON.stringify(h.core.state().stats),before);
  h.tick(start+36);const snap=JSON.parse(JSON.stringify(h.core.snapshot()));
  assert.equal(snap.stageId,'test');assert.deepEqual(snap.notes[0][4],[60,64,67]);assert.equal(snap.notes[0][3],'ok');
  assert.equal(snap.result.missBy['60,64,67'],1);
});

test('advanced lessons retain hidden prompts, explicit enharmonic spelling and chart metadata through snapshots',()=>{
  const natural={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  function midiOf(s){const m=/^([A-G])([#b]?)(-?\d+)$/.exec(s);assert.ok(m,s);return (+m[3]+1)*12+natural[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0);}
  for(const stage of [TQ.STAGE4,TQ.STAGE5,TQ.STAGE6]){
    for(const l of stage.learn){
      assert.ok(Array.isArray(l.promptPitches));
      if(l.spellings)assert.deepEqual(l.spellings.map(midiOf),l.pitches||[l.m]);
    }
    const h=harness();h.core.ui('select',stage.id);h.core.ui('learn');
    const question=h.last('learnQ');assert.deepEqual(question.promptPitches,stage.learn[0].promptPitches);
    assert.deepEqual(h.core.snapshot().learn.promptPitches,stage.learn[0].promptPitches);
    assert.deepEqual(h.core.snapshot().learn.spellings,stage.learn[0].spellings);
    h.core.ui('challenge');h.tick(.25);
    const snap=JSON.parse(JSON.stringify(h.core.snapshot()));
    for(const row of snap.notes){assert.deepEqual(row[5].spellings.map(midiOf),row[4]);assert.ok(row[5].label);}
  }
  assert.equal(TQ.STAGE4.learn[1].spellings[0],'Eb4');assert.equal(TQ.STAGE5.learn[1].spellings[0],'Bb4');
});

test('S4 keeps two-beat spacing, S5 retains18-item seed chart data but does not advance by beat, S6 keeps16 events; host tempo is never forced',()=>{
  // m4l_14：S4/S5 の八分音符位置は推算の時間を奪うので撤去（ユーザー指示ではなく M13 の実装選択だったと Codex が確認）。
  assert.equal(TQ.STAGE4.chart.length,16);assert.equal(TQ.STAGE5.chart.length,18);assert.equal(TQ.STAGE6.chart.length,16);
  for(const st of [TQ.STAGE4,TQ.STAGE5])st.chart.forEach((n,i)=>assert.equal(n[0],i*2));
  assert.equal(TQ.STAGE4.recommendedTempo,96);assert.equal(TQ.STAGE5.recommendedTempo,92);
  const h=harness();h.core.tick(0,0,91);h.core.ui('select','s5');
  assert.equal(h.core.clock().tempo,91);assert.equal(h.core.snapshot().recommendedTempo,92);
  h.core.ui('challenge');h.core.tick(.25,1,91);assert.equal(h.core.clock().tempo,91);
  assert.equal(h.core.state().phase,'practice');h.core.tick(500,1,91);assert.equal(h.core.snapshot().practice.idx,0);
  const chords=TQ.STAGE6.chart.filter(n=>Array.isArray(n[1]));assert.ok(chords.every(n=>n[1].length===4));
  for(let i=1;i<chords.length;i++)assert.ok(chords[i][0]-chords[i-1][0]>=1);
});

test('interval lesson answers have the intended diatonic distances and semitone counts',()=>{
  const semitones=[4,3,7,9,6],degrees=[3,3,5,6,5],letters={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
  TQ.STAGE4.learn.forEach((l,i)=>{
    assert.equal(l.m-l.promptPitches[0],semitones[i]);
    const a=l.promptSpellings[0],b=l.spellings[0],diatonic=s=>letters[s[0]]+7*+s.at(-1);
    assert.equal(diatonic(b)-diatonic(a)+1,degrees[i]);
  });
});

test('multiple-choice theory accepts only mapped keys or UI answer, with no synthetic MIDI, and Next controls explanation',()=>{
  const stage={id:'choice',title:'choice',learn:TQ.STAGE6.learn.slice(5),chart:[[0,60]],endBeat:32};
  const h=harness(stage);h.core.ui('learn');
  h.core.noteOn(61,100,null);assert.equal(h.core.state().wrongs,0);assert.equal(h.last('learnProgress').answerKind,'choice');
  h.core.ui('answer',60);assert.equal(h.core.state().wrongs,1);assert.deepEqual(h.last('learnWrong').promptPitches,[]);
  const keys=h.all('key').length;h.core.ui('answer',64);assert.equal(h.core.state().learnState,'explain');assert.equal(h.all('key').length,keys);
  h.setWall(2);h.core.noteOn(64,100,null);assert.equal(h.core.state().learnIdx,0,'repeat pitch cannot skip choice explanation');
  h.core.ui('next');assert.equal(h.last('learnQ').q,TQ.STAGE6.learn[6].q);
  h.core.noteOn(62,100,null);assert.equal(h.last('learnOk').idx,1);assert.equal(h.core.state().score,0,'theory learning is separate from pitch timing score');
  h.core.ui('next');assert.equal(h.core.state().phase,'ready');
  const before=h.all('learnOk').length;h.core.ui('answer',64);assert.equal(h.all('learnOk').length,before);
});

test('four-note chords support sevenths and preserve their flat spelling in judge and result review data',()=>{
  const h=harness();h.core.ui('select','s6');const start=arm(h),n=TQ.STAGE6.chart[1];
  chordInput(h,start+n[0],n[1],[0,.02,.04,.06]);h.pass(.021);
  const j=h.last('judge');assert.equal(j.pitchOk,true);assert.equal(j.meta.label,'Cm7');assert.deepEqual(j.meta.spellings,['C4','Eb4','G4','Bb4']);
  const result=finish(h,start);assert.deepEqual(result.noteMeta['60,63,67,70'].spellings,['C4','Eb4','G4','Bb4']);
});
