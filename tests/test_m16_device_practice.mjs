// Execute the real Max adapter in a VM. This verifies bridge behaviour, not a running Max host.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function adapter(){
 let now=100000;
 const outputs=[],posts=[];
 function ClockDate(){this.getTime=()=>now;}
 const c=vm.createContext({Date:ClockDate,outlet:(...a)=>outputs.push(a),post:(...a)=>posts.push(a)});
 c.include=n=>vm.runInContext(fs.readFileSync(path.join(root,n),'utf8'),c);
 vm.runInContext(fs.readFileSync(path.join(root,'tq_device.js'),'utf8'),c);
 const events=()=>outputs.filter(x=>x[0]===0&&x[1]==='ev').map(x=>JSON.parse(x[2]));
 return {c,outputs,posts,events,wall(seconds){now=100000+seconds*1000;},at(seconds){now=100000+seconds*1000;c.tick();}};
}
test('Max adapter accepts an untimed S5 answer while transport is stopped and labels the phase in Japanese',()=>{
 const h=adapter();h.c.ui('select','s5');h.c.ui('challenge');
 assert.equal(h.c.core.state().phase,'practice');
 assert.ok(h.outputs.some(x=>x[0]===1&&x[1]==='s1'&&x[2].includes('自分のペース')));
 h.c.note(78,100);h.c.note(78,0);
 const a=h.events().filter(e=>e.t==='practiceAnswer');
 assert.equal(a.length,1);assert.equal(a[0].practice.pitchOk,true);
 assert.equal(h.c.core.state().score,1000);
 assert.ok(h.events().some(e=>e.t==='key'&&e.m===78&&e.v===0));
 assert.deepEqual(h.posts,[]);
});
test('Max metro continues the three-second explanation while stopped; hello does not restart its deadline',()=>{
 const h=adapter();h.c.ui('select','s5');h.c.ui('challenge');h.c.note(78,100);h.c.note(78,0);
 h.at(2);h.c.ui('hello');
 const snap=h.events().filter(e=>e.t==='snapshot').at(-1);
 assert.equal(snap.phase,'practice');assert.equal(snap.practice.idx,0);
 h.at(2.999);assert.equal(h.events().filter(e=>e.t==='practiceQ').length,1);
 h.at(3);assert.equal(h.events().filter(e=>e.t==='practiceQ').length,2);
 assert.equal(h.events().filter(e=>e.t==='practiceQ').at(-1).practice.idx,1);
 assert.equal(h.c.core.clock().run,false);
});
test('Transport stop, seek, tempo and calibration messages cannot expire or replace the waiting S5 question',()=>{
 const h=adapter();h.c.ui('select','s5');h.c.ui('challenge');
 const before=JSON.stringify(h.c.core.snapshot().quiz);
 h.c.st(1);h.c.tk(480*500);h.c.tp(260);h.c.calib(150);h.at(120);
 h.c.st(0);h.c.tk(0);h.c.tp(40);h.c.calib(-150);h.at(600);
 assert.equal(h.c.core.state().phase,'practice');
 assert.equal(JSON.stringify(h.c.core.snapshot().quiz),before);
 assert.equal(h.events().filter(e=>e.t==='practiceQ').length,1);
 assert.equal(h.events().filter(e=>e.t==='judge'||e.t==='practiceAnswer').length,0);
 assert.equal(h.c.core.state().stats.mis,0);
 assert.ok(h.outputs.some(x=>x[1]==='s2'&&x[2].includes('40 BPM')));
});
test('A note-on that synchronizes the clock at the explanation deadline cannot answer an unseen next question',()=>{
 const h=adapter();h.c.ui('select','s5');h.c.ui('challenge');h.c.note(78,100);h.c.note(78,0);
 h.wall(3.01);h.c.note(70,100); // Real adapter calls tick immediately before noteOn.
 assert.equal(h.events().filter(e=>e.t==='practiceAnswer').length,1);
 assert.equal(h.events().filter(e=>e.t==='practiceQ').length,1);
 h.c.tick();
 const p=h.c.core.snapshot().practice;
 assert.equal(p.idx,1);assert.equal(p.needsRelease,true);
 h.c.note(70,100);assert.equal(h.events().filter(e=>e.t==='practiceAnswer').length,1);
 h.c.note(70,0);h.c.note(70,100);h.c.note(70,0);
 assert.equal(h.events().filter(e=>e.t==='practiceAnswer').length,2);
 assert.equal(h.c.core.state().score,2000);
});
