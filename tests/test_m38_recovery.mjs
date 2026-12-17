// Regression tests for gameplay interruptions. Run with node --test tests/test_m38_recovery.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
globalThis.window=globalThis
const require=createRequire(import.meta.url)
for(const name of ['tempo_motions','tq_tempo_rig'])require('../stage/tempo07/'+name+'.js')
const X=TQTempoRig._test,M=TQTempoMotions
const sleeves=X.SECONDARY.filter(k=>k.includes('Sleeve'))
const dt=1/60
const controller=(base='idle')=>{
 const c=TQTempoRig.createController(M);c.setStatic(base)
 for(let i=0;i<48;i++)c.update(dt)
 return c
}
const same=(a,b,keys,msg='pose')=>{
 for(const k of keys)assert.ok(Math.abs(a[k]-b[k])<1e-8,msg+' '+k+' '+a[k]+' vs '+b[k])
}
const arm=['fU','fL','fH','nU','nL','nH']
const pose=c=>c.state().pose
const advance=(c,t)=>{
 while(t>1e-9){const f=Math.min(dt,t);c.update(f);t-=f}
}
test('A wrong answer in an unfinished greeting inherits both wrists, winces immediately, and finishes the same sweep',()=>{
 for(const step of [1/30,1/60,1/120,.019])for(const delay of [0,.03,.1,.18,.32,.48,.57]){
   const c=controller('wave')
   c.setSceneBase('think')
   for(let t=0;t<delay;t+=step)c.update(step)
   const before=c.state()
   c.trigger('miss')
   const first=c.update(step),s=c.state()
   assert.equal(s.event.age,0)
   assert.equal(s.event.name,'miss_surprise_a')
   same(first,X.clipValues(M.motions[s.event.name],0,X.FACE,{}),X.FACE,'first expression')
   same(first,before.params,sleeves,'first sleeve')
   same(pose(c),before.pose,arm)
   let last=s.pose
   for(let t=0;t<1;t+=step){
      c.update(step)
      const next=pose(c)
      for(const k of arm)assert.ok(Math.abs(next[k]-last[k])<step*930,k+' jumped over '+step+'s')
      last=next
   }
   const end=c.state()
   assert.equal(end.event,null)
   same(end.pose,X.performanceBase(end.base,end.baseAge),X.KEYS)
 }
})
test('Repeated wrong, right and wrong answers can interrupt the same crossing arm',()=>{
 const c=controller('wave');c.setSceneBase('think')
 for(const action of ['miss','hitHigh','miss','hitLow','miss','hitMid']){
   advance(c,.063)
   const before=c.state()
   c.trigger(action);c.update(dt)
   same(c.state().pose,before.pose,arm,'rapid '+action)
 }
 advance(c,1.25)
 const end=c.state()
 assert.equal(end.event,null)
 same(end.pose,X.performanceBase(end.base,end.baseAge),X.KEYS)
})
test('Miss and extra key start at the visible pose, retain their expressions and finish on the live idle clock',()=>{
 for(const reaction of ['miss','crouch'])for(const stem of ['hitHigh','hitMid','hitLow','combo','miss'])for(const t of [.025,.073,.11,.155,.227,.32]){
    const c=controller()
    c.trigger(stem);c.update(dt);advance(c,t)
    const before=c.state()
    c.trigger(reaction)
    const first=c.update(dt),event=c.state().event
    assert.equal(event.age,0)
    same(c.state().pose,before.pose,arm)
    same(first,before.params,sleeves)
    same(first,X.clipValues(M.motions[event.name],0,X.FACE,{}),X.FACE,'reaction face')
    const clip=M.motions[event.name]
    const hold=X.HOLD[reaction]
    advance(c,hold)
    const expected=X.performanceFrame(event.name,hold,before.pose,before.base,before.baseAge)
    same(pose(c),expected,reaction==='miss'?X.KEYS:['x','y','torso','head'],'authored hold')
    same(c.state().params,X.clipValues(clip,hold,sleeves,{}),sleeves)
    advance(c,clip.duration-hold)
    same(pose(c),X.performanceBase(before.base,before.baseAge+clip.duration),X.KEYS,'end')
    advance(c,.135)
    const end=c.state()
    assert.equal(end.event,null)
    same(end.pose,X.performanceBase(end.base,end.baseAge),X.KEYS,'after return')
 }
})
test('A real hit amid a recovery still reaches its original 75 and 110 ms points',()=>{
 for(const recovery of ['miss','crouch'])for(const hit of ['hitHigh','hitMid','hitLow','combo'])for(const gap of [.01,.038,.09,.12,.22]){
    const c=controller()
    c.trigger('combo');c.update(dt);advance(c,.18)
    c.trigger(recovery);c.update(dt);advance(c,gap)
    const before=c.state()
    c.trigger(hit);c.update(dt)
    same(pose(c),before.pose,arm)
    const event=c.state().event
    let prev=0
    for(const t of [.075,.11,X.HOLD[hit]]){
      advance(c,t-prev);prev=t
      same(pose(c),X.target(event.name,t).p,arm,'baton hold '+t)
    }
 }
})
