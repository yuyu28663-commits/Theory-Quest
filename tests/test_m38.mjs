// M38 package-local tests. No dependencies beyond Node and the shipped core.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import crypto from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {runtimeFiles} from '../tools/runtime_files.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const read=f=>fs.readFileSync(root+f)
const hash=x=>crypto.createHash('sha256').update(x).digest('hex')
const ctx={console,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,atob,btoa,setTimeout,clearTimeout,performance}
ctx.window=ctx.self=ctx
vm.createContext(ctx)
for(const n of ['tempo07/purismcore','tempo07/tempo_assets','tempo07/tempo_motions','tempo07/tq_tempo_rig','atelier/binding','atelier/score'])
  vm.runInContext(String(read('stage/'+n+'.js')),ctx)
const {TQTempoAssets:art,TQTempoMotions:motions,TQTempoRig:rig,TQScore:score,TQBinding:binding,PurismCore:pc}=ctx
rig.createController(motions)
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
test('the portable device and patch agree and contain no absolute workstation path',()=>{
 const b=read('TheoryQuest_Stage.amxd'),patch=JSON.parse(read('TheoryQuest_Stage.maxpat'))
 assert.ok(patch.patcher.title.endsWith('M38'));assert.equal(b.readUInt32LE(28),b.length-32)
 assert.deepEqual(JSON.parse(b.subarray(32).toString().replace(/\0+$/,'').trim()),patch)
 assert.ok(!b.includes('/Users/'))
 for(const dep of patch.patcher.dependency_cache){
   assert.equal(dep.bootpath,'.');assert.equal(dep.patcherrelativepath,'.')
 }
 const pack=runtimeFiles(root)
 for(const n of ['gloves.js','binding.js','velvet.js','score.js','dye.js','depth.js','depth.css'])assert.ok(pack.includes('stage/atelier/'+n))
 for(const n of pack)assert.ok(read(n).length,n)
})
test('both M38 UV maps, the original MOC and the native external data match',()=>{
 assert.equal(art.drawableIds.length,102)
 assert.equal(art.parameterIds.length,36)
 assert.equal(Object.keys(motions.motions).length,23)
 assert.equal(motions.mocSha256,art.moc.sha256)
 assert.equal(motions.baked,true)
 for(const t of [...art.textures,art.moc])assert.equal(hash(Buffer.from(t.data,'base64')),t.sha256)
 assert.equal(hash(art.textures.map(x=>x.sha256).join('\n')),art.artSetSha256)
})
test('ten-second rests and 32-beat passages are repeatable and resolve all 36 parameters',()=>{
 assert.equal(score.attacks.length,35)
 for(const [name,bpm,duration] of [['idle',96,10],['conduct',80,24],['conduct',128,15],['conduct',144,32*60/144],['bind',128,12]]){
   const start=score.at(name,0,bpm).params,last=score.at(name,duration,bpm).params
   // Only sustained or study loops share endpoints. Conduct is a single
   // pickup and coda. The actual controller joins it to the idle rest below.
   if(name!=='conduct'){
    for(const key of art.parameterIds)assert.ok(Math.abs(start[key]-last[key])<1e-4,name+' '+key)
   }else{
    assert.deepEqual(score.at(name,duration,bpm).params,last)
    const c=rig.createController(motions);c.setStatic('idle')
    let mode,previous,ends=[]
    for(let j=0;j<=Math.ceil((10+duration)*60)+5;j++){
      const now=c.update(1/60,{beat:j*bpm/3600,tempo:bpm,running:true,title:true,recital:true,amount:1})
      const next=c.liveBody()?.mode
      if(mode&&next!==mode){
        for(const key of art.parameterIds)assert.ok(Math.abs(now[key]-previous[key])<.01,key+' boundary at '+bpm)
        ends.push([j,next])
      }
      mode=next;previous=now
    }
    assert.deepEqual(ends.map(a=>a[1]),['conduct','idle'])
    assert.equal(ends[0][0],600)
    assert.ok(Math.abs(ends[1][0]-600-duration*60)<=1.01)
   }
   for(let i=0;i<=64;i++){
     const a=score.at(name,duration*i/64,bpm).params
     assert.ok(art.parameterIds.every(k=>Number.isFinite(a[k])))
   }
 }
})
test('the title performs then returns to idle, disabled in reduced and playing modes',()=>{
 for(const [title,recital] of [[true,true],[true,false],[false,false]]){
   const ctl=rig.createController(motions);ctl.setStatic('wave')
   const seen=[]
   for(let i=0;i<1800;i++){
    ctl.update(1/60,{title,recital,beat:0,amount:0,running:false,tempo:108})
    const mode=ctl.liveBody()?.mode
    if(mode&&mode!==seen.at(-1))seen.push(mode)
   }
   assert.deepEqual(seen,recital?['idle','conduct','idle']:[])
   ctl.setSceneBase('think')
   ctl.update(1/60,{title:false,recital:false,beat:0,amount:0,running:false,tempo:108})
   assert.equal(ctl.liveBody(),null)
 }
})
test('both sleeve layers share a continuous ring through real gestures, with the shaft between finger plates',()=>{
 const raw=Uint8Array.from(Buffer.from(art.moc.data,'base64'))
 const moc=pc.Moc.fromArrayBuffer(raw.buffer),model=pc.Model.fromMoc(moc)
 try{
  model.update();const d=model.drawables,p=model.parameters
  const skin=binding.bind(model,{vertices:d.vertexPositions},art,null)
  const id=n=>d.ids.indexOf(n)
  const index=new Map(p.ids.map((n,i)=>[n,i]))
  const layers=['sleeve_far_lining_mid','baton','hand_far_tips_mid','sleeve_far_mid','sleeve_near_lining_wave','hand_near_tips_wave','sleeve_near_wave']
  let points=[],mesh={},plates=[],side
  ctx.TQGloves={make:()=>({})}
  ctx.TQVelvet={attach:()=>({
    begin:a=>{side=a.near?'R':'L'},
    put:(...values)=>{if(!values.every(Number.isFinite))throw Error('Invalid vertex');points.push(values)},
    send:(pass,h,alpha,len,rows)=>{
      assert.equal(points.length,45*(rows+1));mesh[side+pass]=points;points=[]
    },
    plate:(name,origin,X,Y,a=1)=>{
     assert.ok([...origin,...X,...Y,a].every(Number.isFinite))
     assert.ok(X[0]*Y[1]-X[1]*Y[0]>.24,'reflected or collapsed '+name)
     plates.push(name)
    }
  })}
  const garment=binding.surface(null,skin)
  for(const [name,frames] of [['bind',144],['idle',120],['conduct',180]]){
    for(let i=0;i<=frames;i++){
     const q=score.at(name,i/12,name==='idle'?96:128)
     p.values.set(p.defaultValues)
     for(const [key,v] of Object.entries(q.params)){
      const k=index.get(key);p.values[k]=Math.max(p.minimumValues[k],Math.min(p.maximumValues[k],v))
     }
     model.update();assert.equal(model.getLastError(),0);skin.update(q.body)
     plates=[];mesh={}
     for(const n of layers)if(!garment.pass(id(n)))plates.push(n)
     assert.deepEqual(plates.slice(0,8),['gripHeel','gripIndex','batonButt','baton','support','support','support','gripThumb'])
     if(name==='bind'&&i===57){assert.equal(plates.filter(n=>n==='digit').length,4);assert.equal(plates.filter(n=>n==='thumb').length,1);assert.ok(plates.includes('palm'))}
     if(name==='bind'&&i===97)assert.equal(plates.length,8,'tucked behind the cuff')
     for(const side of ['R','L']){
       const inner=mesh[side+'1'],end=mesh[side+'3'].slice(-45),A=skin.arms[side]
       for(let j=0;j<45;j++){
         const [x,y,k]=binding.section(A,end[j][2],Math.cos((j/44-.5)*Math.PI))
         assert.ok(dist(end[j],[x-A.rimF[0]*k,y-A.rimF[1]*k])<1e-6)
         const overlap=dist(inner[j],end[j])
         assert.ok(overlap<=2.500001)
         if(j===0||j===44)assert.ok(overlap<1e-6)
         else assert.ok((end[j][0]-inner[j][0])*A.rimF[0]+(end[j][1]-inner[j][1])*A.rimF[1]>0)
       }
       assert.ok(dist(end[0],end[44])>130)
     }
    }
  }
 }finally{model.release();moc._release()}
})

