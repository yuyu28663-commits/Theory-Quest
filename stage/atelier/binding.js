/* M38. Local poses live in the original 1024 x 1536 authoring frame.
 * R = the character's right (near/free), L = left (far/baton).
 * Evaluate the anatomical joints first. Never use a swinging cuff as a wrist.
 */
(function (host){
'use strict';
const {sin,cos,sqrt,hypot,atan2,PI,tanh,abs,max,min}=Math;
const rad=PI/180,clamp=x=>min(1,max(0,x)),smooth=x=>{const y=clamp(x);return y*y*(3-2*y)};
const ease=(a,b,v)=>smooth((v-a)/(b-a));
const vec=(a,b)=>[a[0]-b[0],a[1]-b[1]],scale=(a,s)=>[a[0]*s,a[1]*s];
const perp=a=>[-a[1],a[0]],length=v=>hypot(v[0],v[1]),unit=v=>scale(v,1/(length(v)||1));
const rot=(a,f)=>[a[0]*cos(f)-a[1]*sin(f),a[1]*cos(f)+a[0]*sin(f)];
const move=(p,v,a=1,w=[0,0],b=0)=>[p[0]+a*v[0]+b*w[0],p[1]+a*v[1]+b*w[1]];
const mix=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
const sections=Array.from({length:45},(_,j)=>{
 const phi=(j/44-.5)*PI;return [sin(phi),cos(phi)]
});
function bind(model,views,data,pigments){
 const C=model.canvasinfo,ppu=C.PixelsPerUnit,d=model.drawables,p=model.parameters;
 const param=Object.fromEntries(p.ids.map((v,i)=>[v,i])),get=k=>p.values[param[k]];
 const lookup=new Map(d.ids.map((id,i)=>[id,i])),id=k=>lookup.get(k);
 const rest=d.vertexPositions.map(x=>Float32Array.from(x,(v,i)=>i%2?C.CanvasOriginY-ppu*v:C.CanvasOriginX+ppu*v));
 const quad=(name,x,y)=>{
   const i=id(name),r=rest[i],a=views.vertices[i],c=(x-r[0])/(r[2]-r[0]),b=(y-r[1])/(r[5]-r[1]);
   return [C.CanvasOriginX+ppu*(a[0]+c*(a[2]-a[0])+b*(a[4]-a[0])),
           C.CanvasOriginY-ppu*(a[1]+c*(a[3]-a[1])+b*(a[5]-a[1]))]
 };
 const arms={};
 const cue=new Float32Array(4);
 let mixPose={};
 function side(near,reach=0,studyHand=0,studyArc=null){
   const arm=near?'Empty':'Grip',field='ParamTQSleeve'+(near?'Near':'Far');
   const upper=near?'arm_near_upper_wave':'arm_far_upper_mid';
   const elbowJoint=get('ParamTQElbow'+arm),wristJoint=get('ParamTQWrist'+arm);
   const upperAngle=get('ParamBodyAngleZ')+150*get('ParamTQShoulder'+arm);
   const turn=(upperAngle+145*elbowJoint+(studyArc?studyArc.shift:0))*rad;
   const h=near?1:-1;
   const shoulder=near?quad(upper,355,480):quad(upper,603,519);
   const opening=near?quad(upper,317,565):quad(upper,613,589);
   const hinge=near?quad(upper,290,605):quad(upper,650,650);
   const upperDir=unit(vec(hinge,opening));
   const reed=unit(vec(quad('baton',961.5,900.5),quad('baton',778,790)));
   const handAxis=rot(reed,-atan2(110.5,183.5));
   const G=quad('baton',778,790);
   // Shorten the projected wrist and sleeve together as the free elbow
   // turns towards the camera. Widen the visible lining on that same arc.
   const yaw=(studyArc?.raised ? .62:1.12)*reach,project=cos(yaw);
   const W=near?move(hinge,rot([-85,105],turn),project):move(G,handAxis,-60,perp(handAxis),-61);
   const axis=near?rot(unit([-139,181]),turn):unit(vec(W,hinge));
   const up=ease(.52,-.82,axis[1]);
   const fold=near?ease(.35,.91,-elbowJoint):0;
   const bend=ease(.09,.65,abs(elbowJoint));
   const lengthAim=near?(224-14*up-4*fold)*project:0;
   const mouth=near?move(hinge,axis,lengthAim):mix(W,G,.48);
   mouth[1]-=14*fold;
   const stretch=length(vec(mouth,hinge));
   const F=unit(vec(mouth,hinge)),B=perp(F);
   const swing=get(field+'Swing'),hem=get(field+'Hem');
   // Four signed Editor outputs. No second physics pass. A lining follows
   // the same sectional frame as the gold binding, including under reversal.
   const bow=(near?10.4:8.8)*tanh(swing*(near?9:6));
   const travel=(near?14:11)*tanh(hem*(near?9:5.8));
   const released=(near?26:21)*up+12*abs(F[0])+(near?5:3)*abs(tanh(hem*7));
   const baseRadius=near?45.5:42.8,cuffRadius=(near?94:86)-6*up-10*fold;
   const depth=(near?28:25)+3*up+28*sin(yaw);
   const center=move(mouth,B,travel*.48);
   center[1]+=released*.32;
   const roll=(near?-.03:-.02)+.135*tanh(hem*7)+.068*wristJoint;
   const rimB=rot(B,roll),rimF=rot(F,roll);
   const posed=(upperAngle+145*elbowJoint);
   const greet=near?ease(36,98,posed):0;
   const seam=move(opening,upperDir,-26);
   const size=length(vec(hinge,seam));
   const capRadius=baseRadius+1.2*bend;
   return {near,arm,upper,h,reach,studyHand,studyArc,shoulder,opening,hinge,upperDir,upperAngle,elbowJoint,wristJoint,turn,
           G,W,reed,handAxis,up,bend,fold,axis:F,B,stretch,swing,hem,bow,travel,released,baseRadius,
           cuffRadius,depth,mouth,center,rimB,rimF,greet,seam,size,capRadius,energy:cue[1],t:cue[0],
           tips:near?get('ParamTQNearTips'):1}
 }
 function update(body={}){
   const smile=body.smile??get('ParamMouthForm'),energy=body.energy??0;
   cue.set([body.time||0,energy,body.lookY??get('ParamEyeBallY'),body.lookX??get('ParamEyeBallX')]);
   arms.R=side(true,body.nearReach,body.studyHand,body.studyArc);arms.L=side(false);mixPose={smile,energy};
 }
 function at(name){
   const a=name==='sleeveMouthNear'?arms.R:name==='sleeveMouthFar'?arms.L:null;
   if(!a)return null;
   return {x:(a.center[0]-data.anchors.restStageGroundOriginPx[0])*data.anchors.logicPixelsPerSourcePixel,
    y:(a.center[1]-data.anchors.restStageGroundOriginPx[1])*data.anchors.logicPixelsPerSourcePixel};
 }
 return {views,rest,id,pigments,arms,update,cue,at,get expression(){return mixPose},get raw(){return model}};
}
// The rolled contour is evaluated once for both sides. The behind-hand silk
// and front gold fillet share *the same* end vertices at x = ±1.
function section(o,x,z){
 const drop=o.released*(.22+.78*x*x+o.B[1]*x*.63);
 const tx=o.travel*(.48+.5*x*x),r=o.cuffRadius;
 // Two hem corners fall to different heights; loosely sewn cloth does not
 // project to the symmetric opening of a rigid cylinder.
 const bias=(o.near?1:-1)*x;
 const wrap=(4.4*sin(3.6*bias)+2.7*sin(5.1*bias+.8))*(.64+.17*o.up);
 const a=o.rimB[0]*r*x+o.B[0]*tx+o.rimF[0]*wrap;
 const b=o.rimB[1]*r*x+o.B[1]*tx+drop+o.rimF[1]*wrap;
 return [o.mouth[0]+a,o.mouth[1]+b,o.depth*z];
}
function seam(g,o){
 const N=perp(o.upperDir),A=o.upperDir,h=o.h;
 // The top of the gusset sits inside the cuff, on the shoulder side of
 // the visible opening. The other end passes the pivot into the elbow.
 for(let j=0;j<=9;j++){
   const f=j/9;
   const r=o.near?o.baseRadius+(1-f)*(-3)+3*sin(f*PI):17+15*ease(-.03,.225,f)+10.8*ease(.19,.62,f);
   for(const [x,z] of sections){
     const s=f*(o.size+o.capRadius*z);
     const axis=o.near?N:rot(N,.24*(1-ease(.25,.75,f)));
     g.put(o.seam[0]+A[0]*s+axis[0]*x*r,o.seam[1]+A[1]*s+axis[1]*x*r,x,f,r,s)
   }
 }
 g.send(2,h,1,o.size,9)
}
function inner(g,o){
 for(let j=0;j<=5;j++){
   let f=j/5;
   for(const [x,z] of sections){
    const [u,v,k]=section(o,x,z),r=(2*f-1)*k-z*(1-f)*2.5;
    g.put(u+o.rimF[0]*r,v+o.rimF[1]*r,x,f,o.cuffRadius,2*k)
   }
 }
 g.send(1,o.h,1,o.stretch,5)
}
function velvet(g,o){
 const F=o.axis,B=o.B,E=o.hinge;
 for(let j=0;j<=30;j++){
   const f=j/30;
   const r=o.baseRadius+(o.cuffRadius-o.baseRadius)*f*(.22+.78*f)+4.8*sin(f*PI)+2.7*sin(f*PI*3.85)*sin(PI*f);
   const cling=f*f*(3-2*f);
   const hang=4*f*(1-f);
   const bow=hang*(o.bow+5.8*o.B[1]-8*o.h*o.bend+2*sin(PI*3*f));
   for(const [x,z] of sections){
    const [u,v,k]=section(o,x,z);
    const e=-o.capRadius*z;
    const s=(1-f)*e+o.stretch*f;
    const pointX=E[0]+F[0]*s+B[0]*(x*r+bow);
    const pointY=E[1]+F[1]*s+B[1]*(x*r+bow)+hang*(2.8+6.4*o.up);
    const correctX=u-o.rimF[0]*k-o.mouth[0]-B[0]*x*o.cuffRadius;
    const correctY=v-o.rimF[1]*k-o.mouth[1]-B[1]*x*o.cuffRadius;
    // Pin the last ring directly instead of recomputing an equivalent sum.
    if(j===30)g.put(u-o.rimF[0]*k,v-o.rimF[1]*k,x,f,r,s)
    else g.put(pointX+correctX*cling,pointY+correctY*cling,x,f,r,s)
   }
 }
 g.send(3,o.h,1,o.stretch,30)
}
function grip(g,o,behind){
 const G=o.G,X=o.handAxis,Y=perp(X),t=o.up;
 function put(name,u,v,rotang=0,sx=1,sy=1){
    const r=rot(X,rotang);g.plate(name,move(G,X,u,Y,v),scale(r,sx),scale(perp(r),sy))
 }
 if(behind){
    put('gripHeel',-2,-3,0,.82,.93);
    put('gripIndex',-3,-2,-.075*t,.91-.09*t,.99+.018*t);
    put('batonButt',0,0);
 }else{
    put('support',-40+2.6*t,-13+3*t,.07-.14*t,.77,.79);
    put('support',-29+2*t,-7+2.1*t,-.013-.08*t,.85,.87);
    put('support',-16+2*t,-1+1.6*t,-.139+.04*t,.89,.9);
    put('gripThumb',-1.2-2*t,-.4+1.4*t,.03*t,.96,.97);
 }
}
function free(g,o){
 // The interval lesson keeps the glove visible. The outer sleeve is
 // drawn last and covers the wrist physically through the turn.
 const study=smooth(o.studyHand);
 const a=o.tips*(1-(1-study)*ease(.53,.94,o.fold+1.45*o.reach));
 if(a<.001)return;
 const open=o.studyArc?o.studyArc.palm:o.greet;
 const fold=study*o.fold,reach=study*o.reach;
 const twist=clamp(.12+open*(1.11-.23*study));
 const turn=PI*(1-twist),flat=cos(turn);
 const arc=sin(turn),front=ease(-.34,.39,flat),edge=arc**3;
 const profile=study*edge;
 const F=rot(o.axis,.44*o.wristJoint-.038*open-.09*profile);
 const X=perp(F),Y=scale(F,-1);
 const normal=-54+56.5*o.greet-52*o.fold-35*edge-66*ease(.08,.565,o.reach);
 const offset=-19+21.5*open+5*o.fold-5*o.reach;
 const origin=move(o.mouth,F,normal+(offset-normal)*study,X,6-6*open+o.travel*.10+6*fold);
 function put(name,x,y,r,sx,sy,alpha=1){
   const V=rot(X,r),W=perp(V);
   g.plate(name,move(origin,X,x,Y,y),scale(V,sx),scale(W,sy),alpha*a)
 }
 const fingers=[];
 for(let j=0;j<4;j++){
   // Distal curl in camera depth. Foreshortening, Z ordering and spread
   // all change before exposing the palm. The thumb has its own metacarpal.
   const u=[-24,-8,8,23][j],v=[-30,-36,-36,-30][j];
   const fan=[-.52,-.202,.085,.31][j],rest=[.095,-.016,-.22,-.23][j];
   const curve=[-8.5,-3,3.4,9][j];
   const depth=-u*arc+curve*flat;
   const length=[.67,.93,1,.90][j]*(.97+.03*open);
   const curl=fold*[.37,.51,.49,.01][j]+reach*.18;
   fingers.push({j,depth,x:u*flat*(.9+.10*open)+arc*curve*(1-study)+profile*[-8,0,5,5][j]+fold*[-4,-2,0,1][j],
                 y:v+7*(1-open)-1.15*arc*j+edge*[5,2,-2,-1][j]+profile*[-3,1,3,-1][j]-fold*[3,2,2,7][j],
                 r:rest*(1-open)+fan*open+.066*arc+edge*[-.054,-.013,.10,.05][j]+fold*[-.16,.004,.26,.19][j]+profile*[.055,.038,.005,-.16][j],
                 sy:length*(1-.115*arc)*(1-curl)})
 }
 fingers.sort((a,b)=>a.depth-b.depth||a.j-b.j);
 const thumb=(alpha=1)=>put('thumb',23*flat+arc*1.8+6*edge+5*profile-3*fold,-1-open*2+edge*7-5*fold,.5*flat+.54*open-.13*edge-.064*fold,.95,.81+.33*open-.14*arc,alpha);
 const thumbFace=study?ease(.33,.84,flat):+(front>=.5);
 if(thumbFace<1)thumb();
 for(const f of fingers)put('digit',f.x,f.y,f.r,.90+.023*f.j,f.sy);
 const wide=.94-.22*arc-.175*profile;
 if(front<1)put('back',0,0,0,wide,1);
 if(front>0)put('palm',0,0,0,wide,1,front);
 if(thumbFace>0)thumb(thumbFace)
}
function surface(gl,skin){
 const art=host.TQGloves.make(),g=host.TQVelvet.attach(gl,art,skin.pigments);
 const id=skin.id,marks={};
 function name(k,tag){marks[id(k)]=tag}
 name('sleeve_near_lining_wave','Rinside');name('hand_near_tips_wave','Rhand');name('sleeve_near_wave','Routside');
 name('sleeve_far_lining_mid','Linside');name('hand_far_tips_mid','Lhand');name('sleeve_far_mid','Loutside');
 function pass(i){
   const tag=marks[i];if(!tag)return false;
   const arm=skin.arms[tag[0]];g.begin(arm);
   if(tag.endsWith('inside')){
     seam(g,arm);inner(g,arm);
     if(!arm.near)grip(g,arm,true)
   }else if(tag.endsWith('hand')){
     if(arm.near)free(g,arm);else grip(g,arm,false);
   }else velvet(g,arm);
   return true
 }
 return {pass,dispose:g.dispose,art}
}
host.TQBinding={bind,surface,section}
})(window);
