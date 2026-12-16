// m4l_06 で加えた演技調整の回帰テスト（実際の tq_sprite_rig.js を VM で動かす）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),process.env.RIG_ROOT||'..');
class Element{constructor(t){this.tag=t;this.attrs={};this.children=[];this.parentNode=null;}
  setAttribute(k,v){this.attrs[k]=String(v);} appendChild(e){if(e.parentNode)e.parentNode.removeChild(e);this.children.push(e);e.parentNode=this;return e;}
  removeChild(e){this.children.splice(this.children.indexOf(e),1);e.parentNode=null;return e;} get firstChild(){return this.children[0]||null;}}
function harness(){const ctx=vm.createContext({document:{createElementNS:(_,t)=>new Element(t)}});ctx.window=ctx;
  vm.runInContext(fs.readFileSync(path.join(root,'stage/assets/rig/rig.js'),'utf8'),ctx);
  vm.runInContext(fs.readFileSync(path.join(root,'stage/tq_sprite_rig.js'),'utf8'),ctx);
  return {make:()=>{const svg=new Element('svg');const h=ctx.TQSpriteRig.create(svg);h._svg=svg;return h;},rig:ctx.TQ_RIG};}
const apply=(m,p)=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];
function face(h){const inner=h._svg.children[0].children[2];const im=inner.children.find(c=>/head_/.test(c.attrs.href||''));return im.attrs.href.replace(/.*head_|\.png/g,'');}
function headCenter(h,rig){const P=rig.parts.head_open;return apply(h._world().head,[P.off[0]+P.size[0]/2,P.off[1]+P.size[1]/2]);}
const step=(h,t)=>h.update(1/60,(t*104/60)%1,1);

test('8th-note hits (0.29 s apart at 104 BPM) never flash the default face between hits',()=>{
  const {make}=harness(),h=make();let t=0;const seq=[[.30,'hitHigh'],[.59,'hitMid'],[.88,'hitLow'],[1.17,'hitHigh']];
  const faces=[];
  for(let i=0;i<90;i++){t=i/60;for(const [at,n] of seq)if(Math.abs(at-t)<1/120)h.trigger(n);step(h,t);if(t>.31&&t<1.3)faces.push(face(h));}
  assert.deepEqual([...new Set(faces)],['focus']);
});
test('the face still returns to the base expression after the linger window',()=>{
  const {make}=harness(),h=make();h.trigger('hitMid');for(let i=0;i<40;i++)step(h,i/60);assert.equal(face(h),'open');
  h.setBase('think');h.trigger('miss');for(let i=0;i<60;i++)step(h,i/60);assert.equal(face(h),'think');
});
test('combo spin keeps the baton tip clear of the head centre for the whole revolution',()=>{
  const {make,rig}=harness(),h=make(),B=rig.parts.baton;h.trigger('combo');let min=1e9;
  const tipLocal=[950,893];
  for(let i=0;i<30;i++){step(h,i/60);const c=headCenter(h,rig),tp=apply(h._world().baton,tipLocal);min=Math.min(min,Math.hypot(tp[0]-c[0],tp[1]-c[1]));}
  console.log('combo min tip-head distance (canvas px):',min.toFixed(1));
  assert.ok(min>Number(process.env.HEAD_CLEAR||260),`baton tip came within ${min.toFixed(1)} px of the head centre`);
});
test('hitLow reads differently from idle: hand in front of the hip and tip in front of the near knee',()=>{
  const {make,rig}=harness(),h=make();
  h.setStatic('idle');const idleHand=apply(h._world().hand_far,rig.parts.hand_far.pivot);
  h.setStatic('hitLow');const w=h._world(),hand=apply(w.hand_far,rig.parts.hand_far.pivot),tip=apply(w.baton,[950,893]),knee=apply(w.leg_b_shin,rig.parts.leg_b_shin.pivot);
  console.log('idle hand',idleHand.map(Math.round),'hitLow hand',hand.map(Math.round),'tip',tip.map(Math.round),'knee b',knee.map(Math.round));
  assert.ok(hand[0]-idleHand[0]>80,'hitLow hand not forward of idle hand');
  assert.ok(tip[0]>knee[0]+100&&tip[1]>hand[1],'baton tip not down-forward of the knee');
});
