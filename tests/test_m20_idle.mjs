import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});
context.window=context;
for(const name of ['tempo_motions','tq_tempo_rig']){
  vm.runInContext(fs.readFileSync(new URL('../stage/tempo07/'+name+'.js',import.meta.url),'utf8'),context);
}
const rig=context.TQTempoRig, X=rig._test;
function controller(base='idle'){
  const c=rig.createController(JSON.parse(JSON.stringify(context.TQTempoMotions)));
  c.setStatic(base);return c;
}
const dt=1/60;
const cue=(beat,tempo=104,extra={})=>({beat,tempo,running:true,amount:1,...extra});
test('M25 title finishes one greeting and lowers the arm before conducting',()=>{
  const c=controller('wave');let prev,maxStep=0,entryFrames=0;
  for(let i=1;i<=300;i++){
    c.update(dt,cue(i/30,120,{title:true}));
    const s=c.state();
    if(i<=144)assert.equal(s.base,'wave_greet_a');
    if(s.entering)entryFrames++;
    if(prev)maxStep=Math.max(maxStep,Math.abs(s.pose.nL-prev.nL));
    prev=s.pose;
  }
  assert.equal(c.state().base,'idle_breathe_a');
  assert.ok(entryFrames>=49 && entryFrames<=51);
  assert.ok(maxStep<4);
});
test('M25 preparation leads the beat at three tempos and leaves face, hair and sash tracks intact',()=>{
  for(const bpm of [72,104,156]){
    const c=controller(),plain=controller(),lift=[];
    for(let i=0;i<=120;i++){
      const t=i/120,step=60/bpm/120;
      const a=c.update(step,cue(t,bpm)),b=plain.update(step);
      for(const id of X.FACE.concat(X.SECONDARY))assert.equal(a[id],b[id]);
      lift.push(c.state().pose.fH-plain.state().pose.fH);
    }
    const peak=lift.indexOf(Math.max(...lift))/120;
    assert.ok(peak>.64 && peak<.77);
    assert.ok(lift[84]-lift[120]>6);
  }
});
test('M25 idle yields to questions, think, result and interrupted hits',()=>{
  for(const base of ['think','cheer','wave']){
    const a=controller(base),b=controller(base);
    for(let i=0;i<170;i++)assert.deepEqual(a.update(dt,cue(i/30)),b.update(dt));
  }
  const c=controller();
  for(let i=0;i<90;i++)c.update(dt,cue(i/30));
  for(let i=0;i<15;i++)c.update(dt,cue(i/30,120,{amount:0}));
  assert.deepEqual(c.state().pose,X.performanceBase(c.state().base,c.state().baseAge));
  for(let i=0;i<50;i++)c.update(dt,cue(i/30));
  for(const [group,name] of [['hitHigh','hit_high_a'],['hitLow','hit_low_a'],['clear','clear_hop_a']]){
    const entry=c.state();c.trigger(group);c.update(dt,cue(3.7));
    assert.deepEqual(c.state().pose,X.performanceFrame(name,0,entry.pose,entry.base,entry.baseAge));
  }
});
test('M25 stopped rehearsal keeps moving and a transport seek does not snap the wrist',()=>{
  const c=controller(),angles=[];
  for(let i=0;i<100;i++){
    c.update(dt,cue(0,120,{running:false}));angles.push(c.state().pose.fH);
  }
  assert.ok(Math.max(...angles)-Math.min(...angles)>9);
  for(const beat of [2.7,2.733,42.1]){
    const prev=c.state().pose.fH;c.update(dt,cue(beat,120));
    assert.ok(Math.abs(c.state().pose.fH-prev)<1);
  }
});

test('M25 idle breath reaches both forearms with a seamless loop and planted body coordinates',()=>{
  for(const name of ['idle_breathe_a','idle_listen_b']){
    const dur=X.SPEC[name][1],rows=[];
    for(let i=0;i<=240;i++){
      const t=dur*i/240,p=X.performanceBase(name,t),raw=X.sample(name,t);
      for(const key of ['x','y','pelvis','tuck','breath'])assert.equal(p[key],raw[key]);
      rows.push(p);
    }
    for(const key of X.KEYS)assert.ok(Math.abs(rows[0][key]-rows.at(-1)[key])<1e-10,key+' loop');
    for(const [key,min,max] of [['fL',4,10],['fH',6,13],['nL',2,4],['head',1,3]]){
      const range=Math.max(...rows.map(p=>p[key]))-Math.min(...rows.map(p=>p[key]));
      assert.ok(range>=min&&range<=max,name+'/'+key+' range '+range);
    }
  }
});
test('M25 low strike changes the conducting plane without a deep body dip',()=>{
  for(const name of ['hit_low_a','hit_low_b']){
    const base='idle_breathe_a',p=X.performanceFrame(name,.11,X.performanceBase(base,0),base,0);
    assert.ok(p.y<=8.4 && p.torso<=5.6);
    for(const k of ['fU','fL','fH'])assert.ok(Math.abs(p[k]-X.target(name,0).p[k])<1e-9);
  }
});
