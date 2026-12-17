/* Tempo • M38 joint studies. Time in seconds, musical positions in quarter beats.
   All poses are absolute. The same query gives the same result after a seek. */
(function(host){
'use strict';
const PI=Math.PI, tau=PI*2, sin=Math.sin, cos=Math.cos;
const limit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=limit(x);return x*x*(3-2*x)};
const mix=(a,b,x)=>a+(b-a)*x;
const wrap=(a,n)=>a-n*Math.floor(a/n);
const pulse=(t,x,w)=>Math.exp(-((t-x)*(t-x))/(w*w));
const gate=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const shift=(t,x,w)=>ease((t-x)/w);

// Piecewise monotone Hermite. A held pose has zero angular velocity.
// The incoming and outgoing tangent agree on passing poses.
function track(keys) {
 const n=keys.length;
 const slopes=keys.map((k,i)=>k.map((v,j)=>{
   if(!j||!i||i===n-1)return 0;
   let a=keys[i-1], b=keys[i+1], l=k[0]-a[0], r=b[0]-k[0];
   if(l<=0||r<=0)throw Error('M38 unordered gesture');
   let u=(v-a[j])/l, w=(b[j]-v)/r;
   return u*w<=0 ? 0 : 3*(l+r)/((2*r+l)/u+(2*l+r)/w);
 }));
 return t=>{
  if(t<=keys[0][0])return keys[0].slice(1);
  if(t>=keys[n-1][0])return keys[n-1].slice(1);
  let i=0;while(keys[i+1][0]<t)i++;
  const a=keys[i],b=keys[i+1],h=b[0]-a[0],v=(t-a[0])/h;
  return a.slice(1).map((x,k)=>mix(x,b[k+1],ease(v))+v*(1-v)*h*((1-v)*slopes[i][k+1]-v*slopes[i+1][k+1]));
 };
}

// Each chain: upper-arm absolute angle, lower-arm absolute angle, glove angle.
// Far is Tempo's LEFT (baton), near is her empty RIGHT.
const still=[20,41,45,-27,-39,-47];
const bindArms=track([
 [0,...still],[.40,20,40,44,-27,-39,-47],
 [.75,17,35,36,-26,-36,-45],[1.25,43,80,80,-29,-42,-49],
 [1.83,80,128,143,-36,-52,-59],[2.15,96,146,156,-39,-57,-62],
 [2.39,94,144,155,-38,-56,-60],[2.7,85,138,149,-37,-55,-59],
 [3.25,36,118,134,-31,-44,-47],[3.54,33,114,128,-30,-42,-46],
 [3.9,32,105,109,-32,-44,-49],[4.28,29,72,69,-55,-87,-99],
 [4.76,16,32,37,-88,-151,-160],[5.05,14,29,33,-81,-132,-138],
 [5.36,15,33,39,-86,-153,-162],[5.64,16,34,38,-80,-137,-143],
 [5.94,16,33,38,-78,-148,-154],[6.2,15,30,34,-73,-130,-140],
 [6.64,14,32,38,-52,-63,-71],[6.88,12,31,35,-33,-12,-21],
 [7.18,12,29,34,-17,51,61],[7.52,13,29,34,-7,102,121],[7.86,13,29,34,-6,121,140],
 [8.13,12,30,34,-5,124,141],[8.68,13,32,36,-5,121,138],
 [9.18,16,38,45,-6,123,137],[9.47,26,66,73,-14,95,109],
 [9.80,39,94,105,-23,35,24],[10.17,63,124,138,-34,-30,-38],
 [10.55,78,138,152,-38,-51,-60],[10.86,46,91,86,-32,-60,-67],
 [11.03,32,58,52,-28,-57,-61],[11.23,29,73,78,-30,-53,-56],
 [11.67,23,48,52,-28,-43,-50],[11.96,...still],[12,...still]
]);
const bindFace=track([
 // time, eye direction XY, head XY, tilt, brow, mouth opening, smile
 [0,.07,.00,0,0,0,.12,.41,.64],[.45,.07,.00,0,0,0,.12,.41,.64],
 [.7,.82,-.54,4,-4,1,.21,.18,.33],[1.29,.82,-.38,12,-5,2,.16,.1,.25],
 [1.68,.82,-.04,15,-1,0,.31,.13,.29],[2.16,.73,.3,15,8,-4,.42,.18,.38],
 [2.36,.7,.31,15,8,-5,.4,.28,.42],[2.86,.72,-.05,15,3,-4,.2,.12,.27],
 [3.1,.64,-.19,13,1,-2,.1,.1,.27],[3.3,.14,-.05,8,-1,0,.1,.07,.26],
 [3.65,-.05,.05,1,1,1,.08,.08,.26],
 [4.02,-.41,.03,-3,0,2,.24,.33,.58],[4.7,-.26,.07,-9,3,5,.49,.73,.89],
 [5.36,-.19,.15,-6,4,3,.64,.8,.95],[6.06,-.11,.03,-5,1,1,.25,.34,.67],
 [6.71,.19,-.15,1,-3,-3,.02,.12,.48],[7.56,.54,.22,6,4,4,.14,.04,.14],
 [8.09,.62,.39,10,6,7,.34,.03,.17],[8.46,.50,.34,10,6,6,.25,.06,.23],
 [8.87,.02,.06,4,2,2,.24,.12,.56],[9.31,.16,.08,6,0,-2,.37,.44,.73],
 [9.83,.55,.06,10,4,-5,.08,.28,.34],[10.57,.64,.39,14,7,-5,.27,.31,.24],
 [10.97,.51,-.23,9,-4,4,-.2,.13,.09],[11.19,.39,-.15,8,-3,2,.13,.32,.47],
 [11.55,.01,.02,1,1,-2,.23,.55,.78],[12,.07,.00,0,0,0,.12,.41,.64]
]);
const bindWeight=track([
  [0,0,0,0],[.73,-1,-.25,.25],[2.14,-4,.31,.02],[3.3,-1,.61,.18],
  [4.0,1,.24,.12],[4.68,3,-.46,.08],[5.3,1,-.62,.22],[6,-1,-.46,.1],
  [7.02,3,.22,.3],[7.94,1,.42,.13],[8.65,0,.39,.1],[9.21,-1,.22,.05],
  [9.94,-3,-.25,.24],[10.56,-5,-.4,0],[11.04,6,.72,.75],[11.28,3,.61,.29],[12,0,0,0]
]);
const idleArms=track([
 [0,...still],[.7,21,44,50,-25,-36,-43],
 [1.7,25,51,58,-22,-30,-37],[2.25,23,51,56,-20,-26,-34],
 [2.64,19,41,42,-17,-24,-29],[3.04,19,45,49,-18,-27,-31],
 [3.67,17,44,50,-18,-26,-33],[4.04,17,40,45,-16,-24,-35],
 [4.73,20,48,55,-17,-22,-29],[5.25,25,66,78,-22,-31,-39],
 [5.69,30,73,86,-26,-36,-44],[5.99,30,67,73,-29,-43,-55],
 [6.28,28,71,81,-34,-53,-62],[6.69,25,55,58,-36,-58,-67],
 [6.99,24,58,66,-35,-55,-63],[7.44,22,46,47,-33,-48,-56],
 [8.03,18,36,40,-30,-38,-48],[8.81,17,35,39,-25,-31,-39],
 [9.57,20,42,47,-27,-39,-47],[10,...still]
]);
const idleFace=track([
 [0,.05,.07,0,0,-1,.06,.3,.55],[.51,.04,.05,0,0,-1,.08,.33,.53],
 [.86,.43,.04,2,1,1,.12,.42,.65],[1.69,.57,.14,10,4,2,.29,.4,.69],
 [2.1,.61,.09,11,3,4,.31,.33,.61],[2.49,.33,-.13,8,-1,2,.02,.13,.46],
 [2.72,.32,-.23,7,-4,3,0,.08,.4],[3.1,.46,.02,9,1,-1,.09,.18,.49],
 [3.74,.48,.11,11,3,-4,.12,.23,.51],[4.04,.53,.09,12,3,-5,.21,.21,.49],
 [4.43,.31,.03,9,1,-2,.02,.1,.44],[4.88,-.41,.03,0,1,2,.23,.26,.57],
 [5.36,-.38,.06,-9,2,5,.49,.53,.84],[5.7,-.23,.12,-10,4,4,.52,.63,.9],
 [6,-.24,-.03,-9,-2,2,.21,.39,.83],[6.29,-.22,.09,-8,4,-1,.34,.59,.91],
 [6.81,-.2,.04,-7,1,-4,.34,.66,.94],[7.38,-.17,.06,-7,1,-3,.21,.37,.83],
 [7.86,-.14,.04,-4,.2,0,.05,.18,.61],[8.32,.21,-.21,2,-3,2,-.03,.06,.39],
 [8.9,.2,-.05,4,-1,1,.04,.19,.46],[9.35,.07,.02,1,.02,-1,.08,.26,.5],[10,.05,.07,0,0,-1,.06,.3,.55]
]);
const idleWeight=track([
 [0,0,-.13,.12],[1.64,2,.57,.03],[2.43,1,.55,.13],[2.68,2.1,.48,.24],
 [3.2,-1,.22,.1],[4.05,-2.8,-.16,.06],[4.8,.1,-.44,.20],[5.58,3,-.62,.055],
 [6,3.6,-.58,.32],[6.36,1.4,-.43,.105],[6.84,-1,-.32,.17],[7.44,-1.5,.11,.11],
 [8.4,1.3,.37,.19],[9.51,-.1,-.1,.13],[10,0,-.13,.12]
]);

// Lateral gesture four: down, gather in, open out, lift. Smaller subdivision
// cues are done at the wrist only, to leave time for the whole-arm prep.
const attacks=[
 [0,18,40,40],[1,21,50,44],[2,26,57,49],[3,30,64,56],
 [4,27,64,57],[5,-11,99,98],[6,53,80,79],[6.5,51,86,84],[7,40,100,104],
 [8,35,71,65],[9,-6,96,93],[10,49,85,86],[11,39,101,101],[11.5,41,106,104],
 [12,25,69,60],[13,-16,107,105],[14,54,85,80],[14.5,51,90,85],[15,40,105,109],
 [16,27,70,64],[17,-10,107,101],[18,52,82,78],[18.5,52,87,84],[19,43,104,109],
 [20,30,57,48],[21,-12,97,94],[22,60,82,82],[23,51,102,102],
 [24,31,64,54],[25,-15,105,102],[26,60,75,77],[26.5,57,83,82],[27,47,86,80],[27.5,41,90,90],
 [28,26,54,46]
];
function conductArcs(){
 let out=[];
 for(let i=0;i<attacks.length;i++){
   const [t,u,l,h]=attacks[i],next=attacks[i+1];out.push([t,u,l,h]);
   if(!next)break;
   const [a,U,L,H]=next, span=a-t, mini=span<1;
   let lift=mini?8:14;
   let dest=[.5*(u+U)+1,Math.max(l,L)+lift*.66,Math.max(h,H)+lift];
   if(a%4===0)dest=a===28?[48,99,108]:a===4?[65,135,147]:a===12?[46,111,119]:a===20?[73,138,148]:[57,122,131];
   if(a%4===2)dest=[20,l+8,h+20];
   if(a%4===1)dest=[.5*(u+U)-2,L+11,H+23];
   if(a%4===3)dest=[u+1,L+6,H+14];
   // Shorten the last upbeat when a pickup note intervenes. Even at 144
   // BPM the hand still gets more than eight 60 Hz frames for the stroke.
   const crest=a%4===0?(mini?.30:.46):mini?.49:.55;
   out.push([t+span*crest,...dest]);
 }
 return track(out.concat([
  [28.38,35,93,101],[28.86,39,102,112],[29.29,37,101,115],
  [29.61,33,107,118],[30,31,88,84],[30.28,30,93,97],[30.7,28,80,83],
  [31.45,21,46,49],[31.77,20,42,44],[32,20,41,45]
 ]))
}
const conductArm=conductArcs();
// A straight wrist over an already turning elbow moves the tip past the
// hand's own extremum. Lead the four different arcs by small fractions
// of a quarter, calibrated using the rendered tip, leaving the metronome
// and everything except this one chain on the original clock.
const tipLead=track([
 [0,0],[1,.010],[2,.008],[3,-.018],
 ...attacks.slice(4).map(([b,u])=>{
  if(b===11.5||b===27.5)return [b,-.012];
  if(b===28||b===27)return [b,.008];
  if(b%1)return [b,.001];
  return [b,[.014,.010-.00085*u,.006,0][b%4]]
 }),
 [30,.008],[32,0]
]);
const freeArm=track([
 [0,-24,-31,-39],[1.58,-19,-29,-37],[2.34,-21,-47,-57],
 [3.36,-32,-130,-145],[3.62,-35,-133,-146],[4.19,-36,-96,-104],[4.68,-39,-99,-107],
 [5.92,-48,-91,-98],[7.22,-29,-48,-54],[7.64,-26,-51,-58],[8.17,-22,-33,-41],
 [9.4,-17,-23,-29],[10.3,-20,-32,-43],[11.49,-36,-148,-157],[11.82,-34,-144,-152],
 [12.17,-27,-116,-119],[12.53,-26,-125,-135],[13.21,-25,-117,-126],
 [14.61,-21,-47,-58],[15.54,-36,-119,-131],[16.09,-28,-97,-102],[16.78,-29,-105,-115],
 [17.93,-34,-67,-77],[18.69,-39,-78,-89],[19.53,-70,-135,-144],
 [20.14,-42,-86,-89],[20.64,-45,-98,-103],[21.74,-39,-112,-117],
 [22.72,-48,-132,-139],[23.55,-52,-151,-159],[24.1,-41,-112,-119],[24.71,-36,-118,-128],
 [25.89,-27,-73,-81],[26.5,-23,-54,-66],[27.25,-29,-97,-104],[27.73,-59,-140,-151],
 [28.19,-47,-93,-99],[28.7,-44,-127,-139],[29.54,-38,-145,-156],
 [30.16,-33,-102,-110],[30.46,-35,-109,-115],[31.6,-25,-41,-51],[32,-27,-39,-47]
]);
const conductFace=track([
 [0,.17,.10,3,0,1,.28,.43,.72],[1.41,.4,.09,7,1,-1,.12,.21,.48],
 [2.53,.61,.08,14,2,0,.08,.16,.29],[3.53,.52,.36,11,6,-3,.51,.57,.44],
 [4.14,.39,-.11,7,-4,4,-.19,.16,.29],[5,.49,.13,10,3,-2,-.09,.16,.24],
 [6.32,.63,.06,13,2,1,.12,.28,.45],[7.53,.31,.31,10,6,-4,.28,.36,.53],
 [8.1,.12,-.06,6,-2,2,.02,.18,.58],[9.55,.19,.02,3,1,0,.12,.25,.65],
 [10.55,.05,.15,4,1,1,.18,.34,.67],[11.42,-.41,.15,-7,5,-4,.36,.46,.68],
 [12.2,-.28,-.06,-8,-3,2,.08,.19,.62],[13.57,-.15,.02,-6,1,4,.02,.14,.49],
 [14.52,.08,.03,-3,2,2,.16,.26,.59],[15.5,.54,.16,9,3,-3,.32,.34,.56],
 [16.12,.64,-.06,14,-2,3,-.1,.13,.27],[17.64,.53,.08,12,2,.4,.02,.26,.33],
 [18.5,.44,.03,7,2,1,.18,.26,.52],[19.51,.38,.39,9,7,-4,.55,.61,.55],
 [20.14,.23,-.17,5,-5,5,-.24,.17,.32],[21.48,.18,.02,5,2,-1,.01,.23,.43],
 [22.69,.4,.15,8,4,1,.27,.49,.78],[23.42,.54,.25,12,6,-3,.43,.67,.88],
 [24.13,.46,-.05,10,-2,2,.08,.42,.8],[25.62,.36,.08,8,2,1,.02,.21,.45],
 [26.41,.3,.07,7,1,1,-.05,.19,.32],[27.72,.46,.30,11,6,-3,.31,.58,.65],
 [28.16,.32,-.10,6,-3,5,.36,.81,.93],[28.98,.1,.18,2,5,-2,.7,.94,.95],
 [29.62,.06,.18,1,6,-3,.65,.8,.96],[30.15,-.13,.02,-4,0,2,.34,.53,.88],
 [31.1,-.08,.05,-4,1,-1,.18,.36,.73],[32,.07,.04,0,0,0,.13,.31,.59]
]);
// The cue is breathed in before each entrance. Leave space in the long
// first note and just ahead of the release, instead of pumping every beat.
const breathIn=track([
 [0,.3],[1.9,.11],[3.45,.92],[4.4,.45],[6.61,.16],[7.5,.58],[9.7,.13],
 [11.41,.79],[12.44,.42],[14.3,.19],[15.51,.6],[17.85,.09],[19.37,1],
 [20.5,.47],[22.45,.25],[23.41,.84],[25.6,.12],[27.51,.91],
 [28.3,.6],[29.57,.68],[30.43,.18],[32,.3]
]);
const blinkAt={
 idle:[[1.07,.18],[2.67,.16],[4.87,.19],[6.69,.34],[8.37,.17]],
 bind:[[.64,.18],[3.61,.18],[5.34,.23],[6.91,.17],[8.67,.17],[10.16,.16]],
 conduct:[[5.63,.15],[10.96,.17],[15.09,.18],[23,.18],[28.28,.35],[30.89,.17]]
};
function eyes(mode,t,bpm){
 let open=1;
 for(const [mark,span] of blinkAt[mode]){
  let z=(t-mark)*(mode==='conduct'?60/bpm:1)/span;
  open*=1-gate(z,-.42,-.08,.045,.58);
 }
 return open
}

let rig;
function getRig(){
 if(rig)return rig;
 rig=host.TQTempoRig._test;
 if(!host.TQTempoMotions.baked)throw Error('M38 requires editor sleeve tracks');
 if(!host.TQTempoMotions.motions.idle_breathe_a.byId)host.TQTempoRig.createController(host.TQTempoMotions)
 return rig
}
function secondary(mode,t,beat,bpm,params){
 const R=getRig(), M=host.TQTempoMotions.motions;
 const sample=(name,time,weight,ids=R.SECONDARY)=>{
  if(weight<=0)return;
  const values=R.clipValues(M[name],time,ids,{});
  for(const k of ids)params[k]=mix(params[k],values[k],limit(weight))
 };
 // Read Cubism's four baked sleeve tracks in their native seconds. Crossfade
 // into the next copy before the seam, keeping the endpoints identical.
 const loop=mode==='idle'?10:mode==='bind'?12:0;
 R.clipValues(M.idle_breathe_a,t,R.SECONDARY,params);
 if(loop)sample('idle_breathe_a',t-loop,shift(t,loop-.68,.42));
 if(mode==='idle'){
  sample('idle_listen_b',t-2,.65*gate(t,2.1,3.5,6.7,8.92));
  sample('hit_low_b',t-2.52,.31*gate(t,2.52,2.61,2.78,2.9),stickCloth);
  sample('hit_mid_b',t-5.86,.25*gate(t,5.86,5.95,6.1,6.24),stickCloth);
  sample('hit_low_b',t-6.48,.28*gate(t,6.48,6.57,6.73,6.86),palmCloth);
 }else if(mode==='bind'){
  sample('clear_salute_b',t-1.98,.36*gate(t,1.98,2.11,2.34,2.68),stickCloth);
  sample('hit_low_b',t-3.13,.43*gate(t,3.13,3.22,3.39,3.51),stickCloth);
  sample('wave_greet_a',t-4,.88*gate(t,3.86,4.69,6.02,6.82));
  sample('combo_accent_a',t-4.49,.42*gate(t,4.49,4.64,4.87,5.09),palmCloth);
  sample('think_read_a',t-7.93,.87*gate(t,7.02,7.98,9.17,10.09));
  sample('hit_high_a',t-10.86,.57*gate(t,10.86,10.94,11.11,11.24));
 }else{
  for(const [a] of attacks){
   let age=(beat-a)*60/bpm+.1;
   if(age<=0||age>=.38)continue;
   const clip=a%4===0?'hit_high_a':a%4===1?'hit_low_b':'hit_mid_b';
   const weight=gate(age,0,.08,.24,.38)*(a<4?.16:a%4===0?.77:.39);
   sample(clip,age,weight,stickCloth);
   sample(clip,age,weight*.46,headCloth);
  }
  for(const a of palmCues){
   const age=(beat-a)*60/bpm+.11;
   if(age<=0||age>=.38)continue;
   sample('hit_mid_b',age,gate(age,0,.10,.25,.38)*(a>=19?.55:.36),palmCloth);
  }
 }
}
const palmCues=[3.36,4.19,8.17,11.49,12.17,14.61,15.54,16.09,19.53,20.14,23.55,24.1,26.5,27.73,28.19,29.54,30.16];
const palmCloth=['ParamTQSleeveNearSwing','ParamTQSleeveNearHem'];
const stickCloth=['ParamTQSleeveFarSwing','ParamTQSleeveFarHem'];
const headCloth=['ParamHairFront','ParamHairSide','ParamHairBack','ParamTQAhoge','ParamTQSash'];

// Lead the gesture at the shoulder. The hand settles last. The short delay
// of the baton has to be small enough to preserve the tip's change of travel
// on each beat, even when seeking directly to a half-beat pickup.
function gesture(track,t,lead,delay,loop=0){
 const get=x=>track(loop?wrap(x,loop):x);
 const upper=get(t+lead),lower=get(t),hand=get(t-delay);
 for(let i=0;i<upper.length;i+=3){lower[i]=upper[i];lower[i+2]=hand[i+2]}
 return lower
}
function at(mode,seconds,bpm=128){
 if(!Object.hasOwn(blinkAt,mode)||!Number.isFinite(seconds)||!(bpm>0&&Number.isFinite(bpm)))throw Error('Invalid Tempo score request');
 const R=getRig(),p={...R.NEUTRAL,hand:'open',expr:'open'};
 const t=mode==='idle'?wrap(seconds,10):seconds;
 const beat=t*bpm/60,x=mode==='conduct'?beat:t;
 const a=mode==='bind'?gesture(bindArms,t,.045,.029):
   mode==='idle'?gesture(idleArms,t,.075,.059,10):
   [...gesture(conductArm,beat+tipLead(beat)[0],.058,.008),...gesture(freeArm,beat,.082,.05)];
 [p.fU,p.fL,p.fH,p.nU,p.nL,p.nH]=a;
 const [gx,gy,hx,hy,tilt,brow,mouth,smile]=(mode==='idle'?idleFace:mode==='bind'?bindFace:conductFace)(x);
 const energy=mode==='conduct'?limit((.15+.39*shift(beat,2.6,1)+.25*shift(beat,17,3)+.21*shift(beat,24,3))*(1-shift(beat,28.25,3.5))):mode==='bind'?.62*pulse(t,11.03,.17):.08;
 let torso,weight,bend;
 if(mode==='conduct'){
  const sw=sin(PI*beat/2-.42),accent=pulse(wrap(beat+2,4)-2,0,.39);
  const pulseY=pulse(wrap(beat+.44,1)-.5,0,.225);
  const drive=gate(beat,1.25,3.75,28.36,30.55);
  torso=(2.3*sw-1.6*cos(PI*(beat-.4)/2)+1.1*pulseY+accent*2.5)*drive;
  weight=(.42*sw+.18*accent+.24*energy)*drive;
  bend=(.15+.21*pulseY+.38*accent)*drive+.08;
 }else [torso,weight,bend]=(mode==='idle'?idleWeight:bindWeight)(x);
 const breathing=mode==='conduct'?breathIn(beat)[0]:.5-.5*cos(tau*t/(mode==='idle'?5:4));
 p.torso=torso;p.x=weight*6;p.y=9*bend-3*breathing;p.pelvis=weight*2;p.breath=breathing;
 p.head=tilt;p.headX=hx;p.headY=hy;p.gazeX=gx;p.gazeY=gy;
 if(mode==='bind')p.turn=1-gate(t,4.02,4.71,5.93,6.69);
 if(mode==='conduct')p.turn=ease(1+(p.nL+60)/86);
 const params=R.parameters(p);
 const open=eyes(mode,x,bpm),thinking=mode==='bind'?gate(x,7.16,7.89,8.62,9.1):0;
 Object.assign(params,{
   ParamEyeLOpen:open*(.995-.22*thinking),ParamEyeROpen:open*(1-.14*thinking),
   ParamTQEyeSmile:ease((smile-.51)/.4)*(1-open),
   ParamBrowLY:brow+.21*thinking,ParamBrowRY:brow-.27*thinking,
   ParamTQBrowTilt:.12+.60*limit((.43-smile)/.4)-.46*smile,
   ParamMouthOpenY:mouth,ParamMouthForm:smile*1.17-.31,
   // Continuous metadata. The registered meshes do not switch drawings.
   ParamTQHandEmptyTurn:p.turn,ParamTQHandEmptyForm:2*thinking,
   ParamTQGripView:ease((-params.ParamTQShoulderGrip-.13)/.16)+ease((-params.ParamTQShoulderGrip-.40)/.16),
   ParamTQNearTips:1
 });
 secondary(mode,t,beat,bpm,params);
 const body={time:t,beat:seconds*bpm/60,energy,weight,bend,smile,lookX:gx,lookY:gy,mode};
 return {pose:p,body,params}
}
host.TQScore=Object.freeze({at,attacks:Object.freeze(attacks.map(k=>k[0]))});
})(typeof window!=='undefined'?window:globalThis)

