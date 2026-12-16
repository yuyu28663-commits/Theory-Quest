// Behavioral geometry checks against the actual sprite rig, not its JSON importer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
class Element {
  constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.parentNode=null;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  appendChild(e){if(e.parentNode)e.parentNode.removeChild(e);this.children.push(e);e.parentNode=this;return e;}
  removeChild(e){const i=this.children.indexOf(e);assert.ok(i>=0);this.children.splice(i,1);e.parentNode=null;return e;}
  get firstChild(){return this.children[0]||null;}
}
function harness(){
  const ctx=vm.createContext({document:{createElementNS:(_,t)=>new Element(t)}});ctx.window=ctx;
  vm.runInContext(fs.readFileSync(path.join(root,'stage/assets/rig/rig.js'),'utf8'),ctx);
  vm.runInContext(fs.readFileSync(path.join(root,'stage/tq_sprite_rig.js'),'utf8'),ctx);
  return {make:()=>ctx.TQSpriteRig.create(new Element('svg')),api:ctx.TQSpriteRig,rig:ctx.TQ_RIG};
}
const apply=(m,p)=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];
const inverse=m=>{const d=m[0]*m[3]-m[1]*m[2];return[m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];};
const wrap=a=>((a+180)%360+360)%360-180;
const angle=h=>Math.atan2(h._world().baton[1],h._world().baton[0])*180/Math.PI;
function feetPlanted(h,rig){for(const side of ['a','b']){const p=rig.parts['foot_'+side].pivot,a=apply(h._world()['foot_'+side],p);assert.ok(Math.hypot(a[0]-p[0],a[1]-p[1])<.02,JSON.stringify({side,target:p,actual:a}));}}
function tick(h,n,energy=0){for(let i=0;i<n;i++)h.update(1/60,(i*104/3600)%1,energy);}

test('ground actions keep both actual ankle anchors planted, including after combo and clear histories',()=>{
  const {make,rig}=harness();
  for(const prior of [null,'combo','clear'])for(const name of ['hitHigh','hitMid','hitLow','miss','crouch']){
    const h=make();if(prior){h.trigger(prior);tick(h,120);}h.trigger(name);
    for(let i=0;i<60;i++){h.update(1/60,(i*104/3600)%1,1);feetPlanted(h,rig);}
  }
});

test('IK uses pelvis-local lengths even under the supported nonuniform root scale',()=>{
  const {make,rig,api}=harness();
  for(const sq of [.99,1.01]){api.POSES.hitLow.sq=sq;const h=make();h.setStatic('hitLow');feetPlanted(h,rig);}
});

test('knees keep the forward branch and bounded flexion through action transitions',()=>{
  const {make,rig}=harness(),h=make();
  for(const name of ['hitLow','combo','hitHigh','miss','hitMid','clear','hitLow']){
    h.trigger(name);
    for(let i=0;i<65;i++){
      h.update(1/60,(i*104/3600)%1,1);const w=h._world(),inv=inverse(w.shorts);
      for(const s of ['a','b']){
        const hip=apply(inv,apply(w['leg_'+s+'_thigh'],rig.parts['leg_'+s+'_thigh'].pivot));
        const knee=apply(inv,apply(w['leg_'+s+'_shin'],rig.parts['leg_'+s+'_shin'].pivot));
        const ankle=apply(inv,apply(w['foot_'+s],rig.parts['foot_'+s].pivot));
        const a=[knee[0]-hip[0],knee[1]-hip[1]],b=[ankle[0]-knee[0],ankle[1]-knee[1]];
        assert.ok(a[0]*b[1]-a[1]*b[0]>=-1e-5,`${name} knee ${s} reversed`);
        const flex=Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1])/(Math.hypot(...a)*Math.hypot(...b)))))*180/Math.PI;
        assert.ok(flex<65,`${name} knee ${s} flex ${flex}`);
      }
      for(const m of Object.values(w))assert.ok(m.every(Number.isFinite));
    }
  }
});

test('a complete held-baton flourish returns without a revolution or rotation through the closed grip',()=>{
  const {make,rig}=harness(),h=make();let prev=angle(h),total=0,min=0,max=0;h.trigger('combo');
  for(let i=0;i<90;i++){
    h.update(1/60,0,0);const a=angle(h);total+=wrap(a-prev);min=Math.min(min,total);max=Math.max(max,total);prev=a;
    const w=h._world(),gp=rig.parts.baton.pivot,g1=apply(w.baton,gp),g2=apply(w.hand_far,gp);
    assert.ok(Math.hypot(g1[0]-g2[0],g1[1]-g2[1])<.001,'grip drift');
    const relative=wrap(a-Math.atan2(w.hand_far[1],w.hand_far[0])*180/Math.PI);
    assert.ok(Math.abs(relative)<45,`baton independently rotated inside hand: ${relative}`);
  }
  assert.ok(Math.abs(total)<.01,`net rotation ${total}`);
  assert.ok(max-min<100,`excess flourish range ${max-min}`);
});

test('interrupting a held-baton flourish preserves bounded heading and angular-velocity changes',()=>{
  for(const at of [4,6,8,10,12,14,16])for(const next of ['hitHigh','hitMid','hitLow','miss','combo']){
    const h=harness().make();h.trigger('combo');let prev=angle(h),lastStep=0;
    for(let f=1;f<=60;f++){
      if(f===at)h.trigger(next);h.update(1/60,0,0);const a=angle(h),step=wrap(a-prev);
      if(f>=at&&f<at+8){assert.ok(Math.abs(step)<60,`${at}/${next}/${f}: ${step}`);assert.ok(Math.abs(step-lastStep)<60,`${at}/${next}/${f}: velocity step ${step-lastStep}`);}
      prev=a;lastStep=step;
    }
  }
});

test('clear prepares on the floor, rises, lands, and cannot remain suspended during closing',()=>{
  const {make,rig}=harness(),h=make();h.trigger('clear');const y=[];
  for(let i=0;i<120;i++){h.update(1/60,0,0);y.push(h._world().root[5]);if(i<5||i>65)feetPlanted(h,rig);}
  assert.ok(Math.max(...y.slice(0,7))>3,'missing preparatory dip');
  assert.ok(Math.min(...y.slice(7,32))<-30,'missing short hop');
  assert.ok(Math.max(...y.slice(30,45))>1,'missing soft landing');
  assert.ok(Math.abs(y.at(-1))<.01,'did not return to ground');
});

test('result cheer keeps its joy expression through regular updates',()=>{
  const h=harness().make();h.setStatic('cheer');tick(h,60,1);
  const heads=h.root.children[2].children.filter(e=>/head_/.test(e.attrs.href||''));
  assert.equal(heads.length,1);assert.equal(heads[0].attrs.href,'assets/rig/head_joy.png');
});
