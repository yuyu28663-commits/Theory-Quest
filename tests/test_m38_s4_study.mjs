// Portable regression tests for the Stage 4 teaching gesture.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const env={console,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,atob,btoa,setTimeout,clearTimeout,performance}
env.window=env.self=env
vm.createContext(env)
for(const file of ['tempo07/purismcore','tempo07/tempo_assets','tempo07/tempo_motions','tempo07/tq_tempo_rig','atelier/binding','atelier/score'])
 vm.runInContext(fs.readFileSync(new URL('../stage/'+file+'.js',import.meta.url),'utf8'),env)
const {TQTempoRig:rig,TQTempoMotions:motions,TQTempoAssets:art,PurismCore:pc,TQBinding:binding}=env
const cue={title:true,recital:true,tempo:96,running:false,amount:0,beat:0}
const arm=['nU','nL','nH'],joints=[...arm,'fU','fL','fH']
const change=(a,b,keys)=>Math.max(...keys.map(k=>Math.abs(a.pose[k]-b.pose[k])))
function wave(dt,t,second=false){
 const c=rig.createController(motions)
 c.setStatic('wave')
 if(second){
   c.update(dt,cue);c.setSceneBase('think','intervalStudy')
   for(let k=0;k<Math.ceil(1/dt);k++)c.update(dt)
   c.setSceneBase('wave')
 }
 for(let k=0;k<Math.round(t/dt);k++)c.update(dt,cue)
 return c
}
function setStudy(c){c.setSceneBase('think','intervalStudy')}
function react(c,dt,event){
 const from=c.state()
 c.trigger(event);c.update(dt)
 const first=c.state()
 assert.equal(first.event.age,0)
 assert(change(first,from,joints)<1e-7,'first-frame jump on '+event)
 assert(Math.abs(first.nearReach-from.nearReach)<1e-7,'projection changed on '+event)
 for(const id of rig._test.SECONDARY.filter(k=>k.includes('Sleeve')))
   assert(Math.abs(first.params[id]-from.params[id])<1e-7,'sleeve jumped on '+event)
}
test('Both greetings fold into study at the visible angle, including the idle handoff and early input',()=>{
 for(const hz of [30,60,120])for(const second of [false,true]){
   const handoff=second?3.2:2.4,dt=1/hz
   for(const seconds of [.18,handoff-dt,handoff,handoff+dt,handoff+.1,handoff+.44,handoff+.84,5,14.4,17.5]){
     const c=wave(dt,seconds,second)
     const start=c.state()
     setStudy(c)
     let last=start,peak=0
     for(let i=0;i<Math.ceil(1.6*hz);i++){
       if(i===Math.floor(.067*hz))react(c,dt,'hitMid')
       else if(i===Math.floor(.227*hz))react(c,dt,'miss')
       else if(i===Math.floor(.30*hz))react(c,dt,'hitHigh')
       else c.update(dt)
       const s=c.state()
       peak=Math.max(peak,s.nearReach)
       assert(s.nearReach>=0&&s.nearReach<=1)
       assert(change(s,last,arm)<dt*730,'fold speed '+[hz,second,seconds,i,change(s,last,arm)])
       last=s
     }
     assert.equal(last.event,null)
     assert.equal(last.nearReach,0)
     assert(!last.entering&&last.pose.nL>=138&&last.pose.nU>=10)
     if(start.pose.nL<-95)assert(peak>.94,'greeting never turned into depth')
   }
 }
})
test('The right elbow stays below the tucked cuff through repeated mistakes and corrections',()=>{
 const moc=pc.Moc.fromArrayBuffer(Uint8Array.from(Buffer.from(art.moc.data,'base64')).buffer),model=pc.Model.fromMoc(moc)
 try{
  model.update()
  const skin=binding.bind(model,{vertices:model.drawables.vertexPositions},art,null)
  const p=model.parameters,pos=new Map(p.ids.map((id,i)=>[id,i]))
  for(const second of [false,true]){
    const dt=1/60,c=wave(dt,.3,second)
    setStudy(c)
    for(let i=0;i<70;i++)c.update(dt)
    for(const action of ['miss','miss','hitMid','hitHigh','hitMid','miss']){
      react(c,dt,action)
      for(let i=0;i<(action==='miss'?16:32);i++){
        const prev=c.state()
        c.update(dt)
        const s=c.state()
        assert(change(prev,s,arm)<2.25)
        assert(change(prev,s,joints)<14.5)
        assert.equal(s.pose.hand,'think')
        p.values.set(p.defaultValues)
        for(const [key,v] of Object.entries(s.params)){
          const k=pos.get(key)
          if(/^(ParamTQ(Shoulder|Elbow|Wrist)Empty)$/.test(key))
            assert(v>=p.minimumValues[k]&&v<=p.maximumValues[k],key+' clipped')
          p.values[k]=Math.min(p.maximumValues[k],Math.max(p.minimumValues[k],v))
        }
        model.update();assert.equal(model.getLastError(),0)
        skin.update(s)
        const r=skin.arms.R
        assert((r.hinge[1]-r.center[1])*.2*1.06>=24,'cuff dropped to waist')
        assert(r.fold>.94,'right elbow unfolded during a reaction')
      }
    }
  }
 }finally{model.release();moc._release()}
})
test('Study keeps four fingers and a thumb, with a short raised forearm arc even during early answers',()=>{
 const moc=pc.Moc.fromArrayBuffer(Uint8Array.from(Buffer.from(art.moc.data,'base64')).buffer),model=pc.Model.fromMoc(moc)
 try{
   model.update()
   const skin=binding.bind(model,{vertices:model.drawables.vertexPositions},art,null)
   const p=model.parameters,keys=new Map(p.ids.map((id,i)=>[id,i]))
   const plates=[]
   env.TQGloves={make:()=>({})}
   env.TQVelvet={attach:()=>({begin(){},plate(name,pos,right,down,alpha=1){plates.push({name,pos,down,alpha})}})}
   const glove=binding.surface(null,skin)
   for(const hz of [30,60,120])for(const second of [false,true])for(const t of [.32,second?3.23:2.43,5]){
     const dt=1/hz,c=wave(dt,t,second),raised=c.state().pose.nL<-110
     let last,total=0
     for(let i=0;i<=2*hz;i++){
       if(i===1)setStudy(c)
       if(i===Math.round(.16*hz))c.trigger('miss')
       if(i===Math.round(.30*hz))c.trigger('hitMid')
       if(i===hz)c.setSceneBase('wave')
       if(i)c.update(dt)
       const s=c.state()
       for(const [id,n] of keys)p.values[n]=Math.max(p.minimumValues[n],Math.min(p.maximumValues[n],s.params[id]??p.defaultValues[n]))
       model.update();skin.update(s)
       const r=skin.arms.R,[x,y]=r.axis
       if(last){
         const step=Math.abs(Math.atan2(last[0]*y-last[1]*x,last[0]*x+last[1]*y))
         if(raised)assert(step<dt*6.4,'jump at '+[hz,second,t,i,step])
         if(i<hz)total+=step
       }
       last=r.axis
       if(raised)assert(r.center[1]<r.hinge[1],'raised hand swept down past its elbow')
       plates.length=0
       glove.pass(skin.id('hand_near_tips_wave'))
       const digits=plates.filter(v=>v.name==='digit'&&v.alpha>.9)
       assert.equal(digits.length,4)
       assert(plates.some(v=>v.name==='thumb'&&v.alpha>.9))
       assert(plates.some(v=>['back','palm'].includes(v.name)&&v.alpha>.9))
       const reach=digits.map(({pos,down})=>(pos[0]-61*down[0]-r.mouth[0])*x+(pos[1]-61*down[1]-r.mouth[1])*y)
       assert(Math.max(...reach)>14,'fingers inside sleeve at '+[hz,second,t,i])
     }
     if(raised)assert(total<Math.PI*.87,'arm took the long route around the elbow')
     assert.equal(c.state().studyArc,null)
     assert.equal(c.state().studyHand,0)
   }
 }finally{model.release();moc._release()}
})
test('At the five study accents the rendered shaft points at the written note',()=>{
 const moc=pc.Moc.fromArrayBuffer(Uint8Array.from(Buffer.from(art.moc.data,'base64')).buffer),model=pc.Model.fromMoc(moc)
 try{
   model.update()
   const skin=binding.bind(model,{vertices:model.drawables.vertexPositions},art,null)
   const p=model.parameters,pos=new Map(p.ids.map((id,i)=>[id,i]))
   for(const hz of [30,60,120])for(const second of [false,true]){
     const dt=1/hz,c=wave(dt,.2,second)
     setStudy(c)
     for(const [j,step] of [2,2,7,6,10].entries()){
       for(let k=0;k<hz;k++)c.update(dt)
       const group=step>3?'hitHigh':'hitMid'
       c.trigger(group,{step,sequence:j===1?'hitLow':group})
       let frame
       for(let k=0;k<=Math.round(.167*hz);k++)frame=c.update(dt)
       p.values.set(p.defaultValues)
       for(const [id,v] of Object.entries(frame)){
         const n=pos.get(id)
         p.values[n]=Math.max(p.minimumValues[n],Math.min(p.maximumValues[n],v))
       }
       model.update();assert.equal(model.getLastError(),0);skin.update()
       const {G,reed}=skin.arms.L
       const gx=141+(G[0]-505)*.212,gy=642+(G[1]-1505)*.212
       const gap=gy+(560-gx)*reed[1]/reed[0]-(425-step*10)
       assert(reed[0]>.8&&Math.abs(gap)<5,'lesson '+(j+1)+' shaft misses by '+gap)
     }
   }
 }finally{model.release();moc._release()}
})
test('The study response preserves the A/B sequence of the following performance',()=>{
 const dt=1/60,a=wave(dt,2.5),b=wave(dt,2.5)
 a.setSceneBase('think');setStudy(b)
 for(const [raw,written] of [['hitMid','hitMid'],['hitLow','hitMid'],['hitHigh','hitHigh'],['hitHigh','hitHigh'],['hitHigh','hitHigh']]){
   for(let i=0;i<60;i++){a.update(dt);b.update(dt)}
   a.trigger(raw);b.trigger(written,{sequence:raw})
   assert.equal(rig._test.SPEC[b.state().event.name][0],written)
 }
 for(const c of [a,b]){c.setBase('idle');c.trigger('combo')}
 for(let i=0;i<65;i++){a.update(dt);b.update(dt)}
 for(const group of ['hitLow','hitMid','hitHigh','combo','miss']){
   a.trigger(group);b.trigger(group)
   assert.equal(a.state().event.name,b.state().event.name)
   for(let i=0;i<70;i++){
     a.update(dt);b.update(dt)
     assert(change(a.state(),b.state(),joints)<1e-7)
     assert.equal(b.state().nearReach,0)
   }
 }
})

