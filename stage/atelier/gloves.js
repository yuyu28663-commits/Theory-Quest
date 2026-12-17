/* テンポ • glove plates. Coordinates of the holding hand are relative to the
 * Cubism grip point, in the local frame of the rod. Separate contact surfaces
 * allow the shaft to pass between the fingers without changing drawing. */
(function(host){
'use strict';
function make(){
 const sheet=document.createElement('canvas'),d=sheet.getContext('2d');
 sheet.width=1024;sheet.height=1024;
 const parts={},ink='#281939';
 let x=0,y=0,h=0;
 function plate(name,b,draw){
   const [a,c,w,k]=b,scale=2,W=w*scale,H=k*scale;
   if(x+W+4>1024){x=0;y+=h+8;h=0}
   h=Math.max(h,H);if(y+h>1024)throw Error('Glove texture overflow');
   const l=x+2,t=y+2;
   d.save();d.translate(l,t);d.scale(scale,scale);d.translate(-a,-c);
   d.lineJoin='round';d.lineCap='round';
   d.beginPath();d.rect(a,c,w,k);d.clip();
   draw();d.restore();
   parts[name]={box:b,uv:[l/1024,1-t/1024,(l+W)/1024,1-(t+H)/1024]};
   x+=W+8;
 }
 const grad=(x1,y1,x2,y2,...colors)=>{
  const g=d.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((v,j)=>g.addColorStop(j/(colors.length-1),v));return g
 };
 const path=(s,fill,stroke,width)=>{
  const p=new Path2D(s);
  if(fill){d.fillStyle=fill;d.fill(p)}
  if(stroke){d.strokeStyle=stroke;d.lineWidth=width||2;d.stroke(p)}return p
 };
 const clip=(p,task)=>{d.save();d.clip(p);task();d.restore()};
 const lit='#fffbf8',blush='#f2dfe8',lilac='#ccafc6';
 // The thenar pad is on the near side of the baton. The knuckles and the
 // curved end of the index pass *behind* its axis, not across its tip.
 plate('gripHeel',[-101,-108,137,138],()=>{
  let p=path('M-97 -64L-59 -96Q-44 -89 -30 -79C-18 -68 7 -54 16 -41C21 -31 20 -14 22 -3C18 11 7 18 -10 17L-37 1L-54 -34Z',grad(-65,-73,-14,-11,'#baa4bf',lit,'#ffeff4','#b496ad'),ink,3.2);
  clip(p,()=>{
    path('M-83 -86Q-33 -73 -15 -52Q-7 -36 2 -27Q-14 -23 -46 -48L-59 -23L-81 -34Z','#af8ea766');
    path('M-48 -43Q-28 -39 -14 -18L-27 -12L-59 -27Z','#93729688');
    path('M-15 -36C5 -21 13 -9 15 2L24 -1Q32 -22 8 -55Z','#d8bed0')
  })
 });
 plate('gripIndex',[-36,-83,74,113],()=>{
  let p=path('M-22 -57C-11 -54 2 -50 14 -38C20 -32 19 -30 22 -24Q28 -8 25 0C22 9 15 16 8 17Q-4 21 -9 18C-12 15 -11 9 -6 6L4 0L-14 -28Q-27 -46 -29 -57',grad(-24,-55,21,-10,'#f5e3ed','#fff9ff','#fff6f9','#ddc6d8'),ink,2.75);
  clip(p,()=>{
   path('M-19 -57Q-13 -40 5 -27L20 -12L19 -4Q15 -6 7 -11Q1 -13 -15 -37Z','#b598b380');
   path('M-4 13Q6 8 18 8Q14 16 1 17L-10 20Z',lilac);
   path('M-3 -52Q9 -44 12 -35Q4 -39 -3 -52Z','#ffffff');
   path('M9 -31Q15 -32 17 -27Q13 -29 9 -27Z','#b896b1')
  })
 });
 plate('batonButt',[-77,-60,96,80],()=>{
  path('M-64 -33Q-70 -40 -60 -48L10 -5L4 6Z',grad(-22,-22,-29,-10,'#261735','#926195','#21132e','#52264b'),ink,2.7);
  path('M-51 -41L1 -9L-1 -7Z','#ab81a8')
 });
 plate('support',[-17,-26,38,49],()=>{
  let p=path('M-12 -8C-12 -19 -6 -23 0 -21Q7 -19 8 -11Q9 -4 14 2Q17 7 11 13Q1 19 -7 12Q-13 7 -12 -8Z',grad(-11,-13,9,9,blush,lit,'#f8edf5','#cbb1ca'),ink,2.55);
  clip(p,()=>{
   path('M-9 1Q-5 7 1 6L6 3L12 3Q11 15 0 15L-13 10Z','#b491ae75');
   path('M-9 -9Q-9 -20 -2 -18Q2 -18 3 -13L-1 -10Q-4 -14 -9 -9Z','#fff');
   path('M-11 -4Q-6 -5 -4 -2Q-10 -3 -11 -1Z','#be9aba88');
  })
 });
 plate('gripThumb',[-72,-82,100,95],()=>{
  let p=path('M-54 -57C-48 -67 -37 -78 -26 -75Q-11 -70 -6 -56C-3 -48 -2 -37 3 -29C6 -23 16 -10 14 -5Q13 3 4 2C-5 2 -13 -6 -16 -13C-20 -21 -24 -23 -33 -27Q-48 -33 -54 -44',grad(-46,-61,7,-9,'#d6bbcf','#ffeff4','#fffbfb','#f8e7ef','#fffafa'),ink,2.7);
  clip(p,()=>{
   path('M-55 -57Q-49 -35 -30 -32Q-16 -28 -12 -16Q-7 -7 0 -4L11 -1L6 6L-44 -15Z',grad(-34,-33,-6,-10,'#b798b5','#d4bcd2','#fff0f6'));
   path('M-19 -61Q-6 -50 -7 -41C-9 -38 -12 -43 -14 -49Z','#fff');
   path('M-4 -22Q5 -17 7 -11Q-1 -14 -4 -22Z','#ffffff');
   path('M-31 -38Q-29 -33 -25 -31Q-31 -32 -31 -38Z','#d8b4ca')
  })
 });
 // A palm, a back and five digit plates have distinct depth and hinge points.
 // No picture of an entire hand is rotated to stand in for a turn.
 plate('palm',[-41,-58,83,115],()=>{
  const p=path('M-22 49Q-20 19 -30 2C-37 -11 -36 -28 -33 -36L-19 -34L-8 -38L8 -38L20 -35L29 -37Q34 -29 33 -18C35 -5 36 2 28 14L23 46',grad(-20,-31,27,21,'#e4cede','#fffbfc','#fff6f5','#e1cada'));path('M-22 49Q-20 19 -30 2C-37 -11 -36 -28 -33 -35M31 -26Q34 -23 33 -18C35 -5 36 2 28 14L23 46',null,ink,2.6);
  clip(p,()=>{
   path('M-31 0Q-13 3 -4 12L-16 8Q-22 7 -26 10Z','#d2b1c7');
   path('M-21 -18Q-8 -15 6 -26Q-4 -18 -21 -18Z','#a97d9c');
   path('M2 -12Q17 -14 25 -22Q17 -9 12 5Q10 -10 2 -12Z','#dfc3d3');
   path('M11 4Q16 -14 32 -21Q15 -11 11 4Z','#ab809e');
   path('M19 23Q31 6 34 -9L42 5L33 33Z','#aa92b275')
  })
 });
 plate('back',[-41,-58,83,115],()=>{
  const p=path('M-24 49Q-21 27 -31 4Q-38 -18 -27 -35Q-9 -38 20 -35C33 -34 34 -18 30 -4Q23 19 23 44',grad(-29,-19,13,29,'#c9aec9',lit,'#f9e9f3','#bfa4c1'));path('M-24 49Q-21 27 -31 4Q-38 -18 -27 -35M27 -31Q33 -18 30 -4Q23 19 23 44',null,ink,2.8);
  clip(p,()=>{
   path('M-15 -37Q-8 -20 -5 -15Q-11 -19 -15 -37M6 -27Q10 -25 10 -10Q8 -23 6 -27M22 -25Q25 -20 21 -12Q23 -20 22 -25Z','#dec4d5');
   path('M-18 -8Q-18 7 -2 16Q-21 11 -18 -8Z','#a688a952')
  })
 });
 plate('digit',[-13,-69,27,78],()=>{
  let p=path('M-8 5C-10 -9 -8 -22 -8 -34Q-8 -46 -6 -55C-4 -66 2 -67 6 -59C10 -50 7 -45 8 -32C9 -18 10 -10 8 4',grad(-9,-32,9,-32,'#c6afca','#fff7fa','#fffafb','#e7cfde'),ink,2.45);
  clip(p,()=>{
    path('M-7 -29Q-3 -31 2 -30Q-2 -28 -5 -27Z','#d4b1cb99');
    path('M-7 -45Q-3 -46 0 -44Q-3 -44 -6 -43Z','#bf98b75c');
    path('M-7 -63Q-10 -49 -3 -47Q-8 -42 -6 -28L-13 -38Z','#be9cb78c')
  })
 });
 plate('thumb',[-15,-57,34,71],()=>{
  let p=path('M-9 0Q-6 -13 -9 -26C-12 -37 -8 -53 1 -50C8 -48 8 -38 9 -33Q13 -19 11 -7Q10 3 6 7',grad(-9,-32,15,-10,'#f0e0ed','#fffbf8','#fff6f6','#d4b9cf'),ink,2.7);
  clip(p,()=>{path('M-8 -29Q-1 -32 4 -29Q-2 -30 -7 -27Z','#c9a5c481')})
 });
 return {image:sheet,parts};
}
host.TQGloves={make}
})(window);
