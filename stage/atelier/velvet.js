/* テンポ M38 / 3D bell sections.
 * The base mesh, rotation pivots and four baked tracks come from Tempo.moc3.
 * Each mouth is a pair of projected half-rings: rear silk, hand, front hem.
 * The end of the physical wrist does not move with the free edge.
 */
(function(host){
'use strict';
const vert=`
attribute vec2 point,uv,edge;
varying vec2 q,w,stagePoint;
void main(){
 q=uv;w=edge;stagePoint=point;
 gl_Position=vec4((point.x-512.)/768.,(768.-point.y)/896.,0.,1.);
}`;
const frag=`
precision highp float;
varying vec2 q,w,stagePoint;
uniform vec4 zone; // material, handedness, alpha, projected lower length
uniform vec4 light; // angle of sleeve, bend amount, key, time
uniform sampler2D swatch,velvet;
uniform vec4 arm,axis;
vec3 pigment(float h,float x,float t){
 return texture2D(velvet,vec2((h>0.?.25:.75)+clamp(x,-.995,.995)*.23,clamp(1.-t,.006,.989))).rgb;
}
const vec3 ink=vec3(.116,.067,.177);
const vec3 grape=vec3(.184,.112,.269);
const vec3 blue=vec3(.359,.293,.505);
const vec3 ice=vec3(.47,.9,.98);
float sat(float n){return clamp(n,0.,1.);}
float blur(float x,float r){x/=r;return exp(-x*x);}
float edgeLine(float x,float r){return 1.-smoothstep(r-.48,r+.48,abs(x));}
float fold(float y,float lo,float hi,float r){
 return smoothstep(lo-r,lo+r,y)*(1.-smoothstep(hi-r,hi+r,y));
}
vec3 silk(float x,float t,float transition){
 float h=zone.y;
 float phi=sqrt(max(.0,1.-x*x));
 float y=light.x;
 // A grazing key shifts along the projected ellipsoid as the arm turns.
 float p=x*h;
 float broad=.245+.46*phi+.27*p+.09*(1.-y);
 float lit=sat(broad);
 vec3 c=mix(grape,blue,lit*.88);
 c*=1.-.22*blur(x+.32*h,.27)*smoothstep(.05,.8,t);
 float d=sin(t*4.+.36);
 float sweep=t-.52+.16*p+.08*(1.-p*p);
 float centre=blur(p-.23,.62);
 float foldA=smoothstep(-.13,.04,sweep)*blur(sweep-.065,.15);
 c+=vec3(.084,.062,.126)*foldA*centre;
 c-=vec3(.060,.044,.074)*blur(sweep+.027,.042)*(.75-.25*p);
 float curl=t-.30-.105*p+.055*p*p;
 float top=blur(p-.43,.73)*(1.-smoothstep(.22,.52,t));
 c+=vec3(.088,.069,.11)*blur(curl+.06,.07)*top;
 c-=vec3(.087,.062,.107)*blur(curl,.05)*top;
 float crease=p-.47+.34*sin(t*4.4-1.7);
 float fall=smoothstep(.21,.68,t);
 c+=vec3(.044,.039,.075)*blur(crease,.24)*(1.-fall);
 c+=vec3(.045,.042,.068)*blur(p-.44+.84*(t-.42),.37)*fold(t,.38,.84,.09);
 c-=vec3(.054,.04,.072)*blur(p+.53-.44*t,.19)*fold(t,.09,.75,.18);
 c=mix(c,vec3(.138,.078,.204),.3*sat(1.-t*5.)*(1.-transition));
 c*=.96+.04*phi;
 return c;
}
void main(){
 float mode=zone.x, x=q.x, t=q.y, h=zone.y, len=zone.w;
 float a=zone.z;
 vec2 fromElbow = stagePoint-arm.xy;
 vec2 uvUp=vec2(dot(fromElbow,vec2(-arm.w,arm.z)),dot(fromElbow,arm.zw));
 vec2 uvLow=vec2(dot(fromElbow,vec2(-axis.y,axis.x)),dot(fromElbow,axis.xy));
 float upperRadius=axis.z+.9;
 float upperDistance=length(vec2(uvUp.x,max(0.,uvUp.y)));
 float covering=1.-smoothstep(upperRadius-2.,upperRadius+1.,upperDistance);
 float seat=mix(.215,.394,step(h,0.));
 float sourceU=clamp(uvUp.x/upperRadius,-1.,1.);
 float sourceV=clamp(seat+uvUp.y/(axis.w+len),.01,.75);
 vec3 elbowColor=pigment(h,sourceU,sourceV);
 float crook=smoothstep(.0,.68,light.y);
 if(mode==4.){gl_FragColor=texture2D(swatch,q)*a;return;}
 vec3 col=ink;
 float r=w.x;
 float dist=(1.-abs(x))*r;
 float e=(1.-t)*len;
 float lightDir=sat(.5+.5*x*h);
 if(mode==1.) {
   // back silk and its dark rolled edge, seen between finger and gold lip
   float d=w.y*(1.-t);
   float g=.33+.27*(1.-x*h)+.17*smoothstep(.25,.8,t);
   col=mix(vec3(.219,.06,.18),vec3(.859,.227,.404),g);
   col+=vec3(.112,.047,.052)*blur(x*h+.47,.21)*t;
   col*=.64+.36*smoothstep(.01,.72,t);
   col=mix(col,vec3(.957,.599,.589),.93*edgeLine(d-4.,1.1));
   col=mix(ink,col,smoothstep(2.05,3.25,min(d,dist+1.65)));
 }else if(mode==2.) {
   // Deep upper-arm gusset, tangent to the rounded elbow.
   col=silk(x,t*.28,0.);
   col*=.76+.24*smoothstep(.08,.96,t);
   col+=vec3(.064,.042,.067)*blur(.54-t+x*.24,.13)*(.65-.33*x*h);
   col-=vec3(.062,.055,.075)*blur(.69-t+x*.24,.095);
   col=mix(col,elbowColor,.975);
   col*=.87+.086*smoothstep(.09,.69,t);
   col=mix(ink,col,smoothstep(1.1,2.5,dist));
 }else if(mode==3.){
   float u=max(0.,w.y);
   col=silk(x,t,.55);
   float skinV=clamp(seat+w.y/max(10.,len)*(1.-seat),.0,1.);
   vec3 dye=pigment(h,x,skinV);
   col=mix(col,dye,.865);
   col*=.94+.079*sqrt(max(0.,1.-x*x))+.055*light.z;
   float underfold=t+.069*h*x+.035*sin(x*3.)-.25;
   col*=1.-crook*.19*blur(underfold,.056);
   col+=vec3(.041,.032,.05)*crook*blur(underfold-.075,.035);
   // Some highlights have one crisp edge, like the key drawing.
   float a1=t-.56+.22*x*h-.13*(1.-x*x);
   float facet=fold(a1,.035,.19,.027)*blur(x*h-.35,.72)*smoothstep(-.25,.65,x*h);
   col+=vec3(.039,.03,.049)*facet;
   col-=vec3(.037,.021,.036)*smoothstep(.68,.74,t)*blur(x*h+.58,.14);
   float seam=e-48.+3.5*x*x+2.*x*h;
   col=mix(col,ink,.03*edgeLine(seam,.47));
   col+=vec3(.004,.003,.005)*edgeLine(seam+1.25,.45);
   float edge=blur(dist-4.,3.)*(.65+.19*sin(t*9.));
   vec3 ray=mix(vec3(.99,.347,.515),ice,lightDir);
   col=mix(col,ray,(.23+.22*lightDir)*edge*(1.-covering)*(1.+.24*light.z));
   float high=exp(-pow(abs((x*h-.32)*2.8),2.));
   float goldWidth=7.8+1.35*(1.-abs(x));
   // Gold edging has a thread shadow, a reflected silk stripe and a hot fillet.
   float goldT=sat((e-2.)/goldWidth);
   vec3 gold=mix(vec3(.74,.414,.30),vec3(1.,.878,.673),.31+.45*lightDir+.28*high);
   gold+=vec3(.126,.124,.17)*blur(goldT-.63,.32)+vec3(.14,.125,.133)*high;
   gold=mix(gold,vec3(1.,.998,.945),.86*edgeLine(e-8.,.76)*(.32+.66*high));
   col=mix(col,ink,1.-smoothstep(goldWidth+2.,goldWidth+3.5,e));
   col=mix(col,gold,1.-smoothstep(goldWidth+.65,goldWidth+1.6,e));
   col=mix(ink,col,smoothstep(1.72,3.14,min(dist,e)));
   // The elbow pad meets the short under-sleeve in the same continuous frame.
   float cap=length(vec2(x*r,min(0.,w.y)))-r;
   float contour=1.-smoothstep(-3.2,-1.22,cap);
   float jointTone=1.-smoothstep(-axis.z+2.,14.,uvLow.y);
   float capJoin=1.-smoothstep(-axis.z+1.,22.,uvLow.y);
   float wrap=max(capJoin,1.-smoothstep(0.,24.,w.y+axis.z*sqrt(max(0.,1.-x*x))))*covering;
   float inside=dot(arm.zw,axis.xy);
   col=mix(col,elbowColor*(.925+.045*jointTone),wrap);
   col=mix(ink,col,mix(1.,contour,(1.-covering)*smoothstep(.02,.36,light.y)));
   // Creases converge toward the inside of the joint. Cloth continues over the outside.
   float side=dot(vec2(-arm.w,arm.z),axis.xy);
   float valley=uvLow.y-.39*uvLow.x*side+7.;
   col+=vec3(.063,.047,.079)*blur(valley-12.,6.)*crook*blur(x,.73);
   col*=1.-.15*crook*blur(valley+2.,4.)*blur(x,.85);
 }
 gl_FragColor=vec4(clamp(col,0.,1.)*a,a);
}`;
function attach(gl,art,pigments){
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Velvet: '+gl.getShaderInfoLog(s));
  gl.attachShader(program,s);gl.deleteShader(s);
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Velvet link: '+gl.getProgramInfoLog(program));
 const loc=['point','uv','edge'].map(n=>gl.getAttribLocation(program,n));
 const zone=gl.getUniformLocation(program,'zone'),light=gl.getUniformLocation(program,'light');
 const socket=gl.getUniformLocation(program,'arm'),direction=gl.getUniformLocation(program,'axis');
 const warp=gl.createTexture();gl.useProgram(program);
 gl.uniform1i(gl.getUniformLocation(program,'velvet'),2);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,warp);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pigments);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
 const skin=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,skin);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art.image);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
 const grid=gl.createBuffer(),index=gl.createBuffer();
 const coords=new Float32Array(45*33*6),triangles=new Uint16Array(44*32*6);
 for(let j=0,k=0;j<32;j++)for(let i=0;i<44;i++){
    const a=j*45+i,b=a+45;
    triangles[k++]=a;triangles[k++]=b;triangles[k++]=b+1;
    triangles[k++]=b+1;triangles[k++]=a;triangles[k++]=a+1;
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,grid);
 gl.bufferData(gl.ARRAY_BUFFER,coords.byteLength,gl.DYNAMIC_DRAW);
 let v=0;
 function begin(o){
    gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,skin);
    gl.bindBuffer(gl.ARRAY_BUFFER,grid);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    loc.forEach((slot,k)=>{gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,2,gl.FLOAT,false,24,k*8)});
    gl.uniform4f(light,o.axis[1],o.bend,o.energy,o.t);
    gl.uniform4f(socket,o.hinge[0],o.hinge[1],o.upperDir[0],o.upperDir[1]);
    gl.uniform4f(direction,o.axis[0],o.axis[1],o.baseRadius,o.size-26);
 }
 function put(x,y,u,t,r=0,a=0){
    coords[v++]=x;coords[v++]=y;coords[v++]=u;coords[v++]=t;coords[v++]=r;coords[v++]=a;
 }
 function send(mode,h,alpha,len,rows){
   gl.uniform4f(zone,mode,h,alpha,len);
   gl.bufferSubData(gl.ARRAY_BUFFER,0,coords.subarray(0,v));v=0;
   if(rows>0)gl.drawElements(gl.TRIANGLES,44*rows*6,gl.UNSIGNED_SHORT,0);
   else gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 }
 function plate(name,origin,right,down,a=1){
   if(a<=.001)return;
   const rec=art.parts[name], [x,y,w,h]=rec.box,[l,t,r,b]=rec.uv;
   function corner(i,j,u,v){
     put(origin[0]+i*right[0]+j*down[0],origin[1]+i*right[1]+j*down[1],u,v);
   }
   corner(x,y,l,t);corner(x+w,y,r,t);corner(x,y+h,l,b);corner(x+w,y+h,r,b);
   send(4,0,a,1,0);
 }
 function dispose(){gl.deleteBuffer(grid);gl.deleteBuffer(index);gl.deleteTexture(skin);gl.deleteTexture(warp);gl.deleteProgram(program)}
 return {begin,put,send,plate,dispose}
}
host.TQVelvet={attach}
})(window);
