/* Real-time renderer for the original Tempo 07 model. Coordinates stay in its original canvas. */
(function (host) {
  'use strict';
  const view = [-256, -128, 1280, 1664];
  const layout = Object.freeze({x:-152.2, y:-326.6, width:307.2, height:358.4});
  const vertex = [
    'attribute vec2 position, uv;',
    'varying vec2 world;',
    'uniform vec4 project;',
    'varying vec2 texcoord;',
    'void main(){gl_Position=vec4(position*project.xy+project.zw,0.,1.);texcoord=uv;world=position;}'
  ].join('\n');
  const fragment = [
    'precision highp float;',
    'varying vec2 texcoord;',
    'uniform sampler2D atlas, maskTex;',
    'uniform float alpha, maskMode, fold;',
    'uniform vec4 gloveRect;',
    'uniform float fabric, crossFold;',
    'varying vec2 world;',
    'uniform vec4 elbowAxis, upperRect;',
    'uniform float sourceScale;',

    // In the cropped glove, t runs from palm to fingers and w runs across
    // them. The six landmarks bracket the three gaps. Move gaps together
    // without scaling each digit down with the spread. All knots stay ordered.
    'float toSource(float x,float lo,float hi,float a,float b){',
    '  return (b-a)*clamp((x-lo)/(hi-lo),0.,1.);',
    '}',
    'vec4 gloveSample(){',
    '  vec2 q=(texcoord-gloveRect.xy)/gloveRect.zw*vec2(138.,120.)-vec2(74.,47.);',
    '  vec2 axis=vec2(-.6,.8), crossAxis=vec2(.8,.6);',
    '  float t=dot(q,axis), w=dot(q,crossAxis);',
    '  t+=9.*fold*(1.-smoothstep(-40.,-15.,w))*(1.-smoothstep(14.,35.,t));',
    '  t+=max(t-10.,0.)*(1./(1.-.29*fold)-1.);',
    '  float f=fold*smoothstep(20.,43.,t);',
    '  float d=max(t-41.,0.);',
    '  float curl=3.*smoothstep(40.,85.,t);',
    '  vec3 a=vec3(-22.,-20.,-6.)-d*vec3(.47,.12,.12);',
    '  vec3 b=vec3(-3.,13.,15.)+d*vec3(.02,.02,.30);',
    '  vec3 c=mix(a,vec3(-21.,-20.,-5.)+curl,f);',
    '  vec3 e=mix(b,vec3(-4.,12.,13.)+curl,f);',
    '  float src=a.x+min(w-c.x,0.)+max(w-e.z,0.);',
    '  src+=toSource(w,c.x,c.y,a.x,a.y)+toSource(w,c.y,c.z,a.y,a.z);',
    '  src+=toSource(w,c.z,e.x,a.z,b.x)+toSource(w,e.x,e.y,b.x,b.y)+toSource(w,e.y,e.z,b.y,b.z);',
    '  src+=min(src+22.,0.)*fold*.85*(1.-smoothstep(0.,22.,t));',
    '  vec2 uv=(axis*t+crossAxis*src+vec2(74.,47.))/vec2(138.,120.);',
    '  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.);',
    '  return texture2D(atlas,gloveRect.xy+gloveRect.zw*uv);',
    '}',
    'uniform vec2 invResolution;',
    'void main(){',
    '  vec4 c=fold>0.?gloveSample():texture2D(atlas,texcoord);',
    // The 171 × 169 pink upper sleeve has a transparent opening. Its rear
    // pass carries a fitted dark lining. The front lip recedes as the forearm
    // comes forward. Both passes use the same moving upper-arm vertices.
    '  if(abs(fabric)==1.){',
    '    vec2 p=(texcoord-upperRect.xy)/upperRect.zw*vec2(171.,169.);',
    '    if(fabric<0.){',
    '      vec2 q=p-vec2(66.,131.);',
    '      float r=length(vec2(dot(q,vec2(.88,.475))/62.,dot(q,vec2(-.475,.88))/24.));',
    '      float a=1.-smoothstep(.95,1.,r);',
    '      c+=vec4(.14,.095,.19,1.)*a*(1.-c.a);',
    '    }else{',
    '      c*=1.-smoothstep(174.-100.*crossFold,177.-100.*crossFold,p.y+.22*(p.x-65.));',
    '    }',
    '  }',
    // Round only the excess fabric behind the elbow. The outline widens
    // along the measured cuff axis so the loose gold edge stays visible.
    '  if(fabric==2.){',
    '    vec2 q=(world-elbowAxis.xy)*sourceScale*vec2(1.,-1.);',
    '    vec2 u=elbowAxis.zw;',
    '    float t=dot(q,u);',
    '    float d=length(q-u*max(0.,t))-mix(44.,51.,crossFold)-(.5*(t+sqrt(t*t+64.)))*.26;',
    '    float edge=smoothstep(-5.,-2.,d);',
    '    c.rgb=mix(c.rgb,vec3(.14,.09,.20)*c.a,edge);',
    '    c*=1.-smoothstep(-2.,0.,d);',
    '  }',
    '  float coverage=1.;',
    '  if(maskMode!=0.){coverage=texture2D(maskTex,gl_FragCoord.xy*invResolution).a;',
    '    if(maskMode<0.)coverage=1.-coverage;}',
    '  gl_FragColor=c*(alpha*coverage);',
    '}'
  ].join('\n');

  function shaderProgram(gl) {
    const shaders = [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]].map(([type,source])=>{
      const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Tempo shader: '+gl.getShaderInfoLog(s));
      return s;
    });
    const p=gl.createProgram();
    shaders.forEach(s=>gl.attachShader(p,s));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Tempo program: '+gl.getProgramInfoLog(p));
    shaders.forEach(s=>gl.deleteShader(s));return p;
  }
  function bytes(entry) {
    const data=atob(entry.data), result=new Uint8Array(data.length);
    for(let i=0;i<data.length;i++)result[i]=data.charCodeAt(i);
    return result;
  }
  async function verifyBytes(entry, data) {
    if(!host.crypto || !host.crypto.subtle)return;
    const digest=new Uint8Array(await host.crypto.subtle.digest('SHA-256',data));
    const hex=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
    if(hex!==entry.sha256)throw Error('Tempo SHA-256 mismatch: '+entry.file);
  }
  async function atlasImage(entry) {
    const data=bytes(entry);await verifyBytes(entry,data);
    const url=URL.createObjectURL(new Blob([data],{type:'image/png'}));
    try{
      const image=new Image();
      await new Promise((resolve,reject)=>{
        image.onload=resolve;image.onerror=()=>reject(Error('Tempo texture decode: '+entry.file));image.src=url;
      });
      return image;
    }finally{URL.revokeObjectURL(url);}
  }
  // Keep a single painted surface through the strike and recovery. The
  // registered cuff positions still describe the changing forearm angle.
  // Only the free cloth exaggerates the existing baked secondary movement.
  function registerViews(model,data){
    const d=model.drawables,p=model.parameters,c=model.canvasinfo;
    const opacity=new Float32Array(d.count),vertices=d.vertexPositions.slice();
    const index=new Map(d.ids.map((id,i)=>[id,i]));
    function corePoint(a){
      const xy=vertices[index.get(a.drawableId)];
      const axis=k=>a.vertexIndices.reduce((sum,j,i)=>sum+xy[2*j+k]*a.barycentricWeights[i],0);
      return [axis(0),axis(1)];
    }
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    let fold=0,cross=0;
    const nearCuff=data.anchors.anchors.sleeveMouthNear.byView.wave;
    function sideRig(side){
      const near=side==='near',key=near?'sleeveMouthNear':'sleeveMouthFar';
      const axes=near?{ShoulderEmpty:1,ElbowEmpty:1,WristEmpty:.18,ShoulderGrip:.15}:
        {ShoulderGrip:1,ElbowGrip:.32,WristGrip:.1,ElbowEmpty:.08,ShoulderEmpty:.04};
      const joints=Object.keys(axes).map(id=>({id:'ParamTQ'+id,i:p.ids.indexOf('ParamTQ'+id),weight:axes[id]}));
      // Elbow pivots in the registered 1024 × 1536 source, shared with the
      // native rotation deformers. Store offsets in the forearm frame.
      const pivot=near?[290,605]:[650,650];
      const views=Object.entries(data.views[side]).map(([name,ref])=>{
        const cuff=data.anchors.anchors[key].byView[name],lining=index.get(cuff.drawableId);
        const [x,y]=ref.root,dx=cuff.restSourcePx[0]-x,dy=cuff.restSourcePx[1]-y;
        const layers=[];
        d.ids.forEach((id,i)=>{
          if(!id.endsWith('_'+name) || !(id.includes('_'+side+'_') || (near&&id.startsWith('senzoku_'))))return;
          const cloth=id.startsWith('sleeve_'),hand=near&&id.startsWith('hand_');
          // Only the empty glove follows the cuff. Keep the grip on the baton.
          let influence=null,along=null,across=null,seam=null;
          if(cloth||hand){
            const xy=d.vertexPositions[i];
            vertices[i]=new Float32Array(xy.length);
            influence=new Float32Array(xy.length/2);
            along=new Float32Array(influence.length);across=new Float32Array(influence.length);
            seam=new Float32Array(xy.length);
            for(let j=0;j<influence.length;j++){
              const u=c.CanvasOriginX+c.PixelsPerUnit*xy[2*j]-x;
              const v=c.CanvasOriginY-c.PixelsPerUnit*xy[2*j+1]-y;
              seam[2*j]=u+x-pivot[0];seam[2*j+1]=v+y-pivot[1];
              along[j]=(u*dx+v*dy)/(dx*dx+dy*dy);
              across[j]=(v*dx-u*dy)/Math.hypot(dx,dy);
              influence[j]=hand?1:smooth((along[j]-.16)/.6);
            }
          }
          layers.push({i,influence,along,across,seam,hand,tips:id.startsWith("hand_"+side+"_tips_")});
        });
        return {name,ref,cuff,lining,layers,length:Math.hypot(dx,dy),angle:Math.atan2(dy,dx)};
      });
      const get=id=>{const i=p.ids.indexOf(id);return ()=>p.values[i];};
      const arm=near?'Empty':'Grip',prefix='ParamTQSleeve'+(near?'Near':'Far');
      const shoulder=get('ParamTQShoulder'+arm),elbow=get('ParamTQElbow'+arm),body=get('ParamBodyAngleZ');
      const swing=get(prefix+'Swing'),hem=get(prefix+'Hem'),tips=get('ParamTQNearTips');
      const active=views.find(v=>v.name===(near?'wave':'mid'));
      const ppu=c.PixelsPerUnit;
      return function align(){
        let sx=0,sy=0,total=0;
        for(const v of views){
          // The native meshes already include any baked Swing and Hem motion.
          vertices[v.lining].set(d.vertexPositions[v.lining]);
          v.point=corePoint(v.cuff);
          let dist=0;
          for(const j of joints)dist+=j.weight*(p.values[j.i]-v.ref.joints[j.id])**2;
          // The folded thinking view has a longer painted cuff. Its original
          // anchor would cover the grip with the continuous baton sleeve.
          if(!near&&v.name==='think')continue;
          const w=1/Math.max(1e-15,dist*dist);
          sx+=w*v.point[0];sy+=w*v.point[1];total+=w;
        }
        // Other views supply registration points only. A single continuous
        // drawing follows the joints through the full greeting arc.
        const dx=sx/total-active.point[0],dy=sy/total-active.point[1];
        const angle=active.angle+(body()+150*shoulder()+145*elbow())*Math.PI/180;
        const ux=Math.cos(angle),uy=Math.sin(angle);
        const open=smooth((shoulder()+.97*elbow()-.12)/.39);
        if(near)fold=1-open;
        const ca=Math.cos(active.angle),sa=Math.sin(active.angle);
        const turn=angle-active.angle,cs=Math.cos(turn),sn=Math.sin(turn);
        const joint=near?'ParamTQElbowEmpty':'ParamTQElbowGrip';
        const deep=smooth((-elbow()-.10)/.67);
        if(near)cross=smooth((-elbow()-.39)/.49);
        const bend=(near?1-smooth((-elbow()-.06)/.48):1)*Math.max(-.68,Math.min(near?1.8:.68,(active.ref.joints[joint]-elbow())*145*Math.PI/180));
        // The relaxed cross-section only applies while the arm hangs.
        // Release it as the elbow folds across the chest.
        const relaxed=(1-deep)*fold*(1-smooth((bend-.84)/.66));
        const tuck=smooth((-elbow()-.14)/.35);
        const reach=smooth((elbow()-.14)/.34);
        const raised=smooth(shoulder()/.31);
        const drag=(near?19:15)*Math.tanh(hem()*(near?9:4));
        const bow=(near?12:10)*Math.tanh(swing()*(near?11:5));
        // Let the unpinned corner hang below the wrist as the baked cloth bends.
        const drop=(near?17:12)*Math.tanh(Math.hypot(swing(),hem())*(near?10:4));
        for(const v of views)for(const {i,influence,along,across,seam,hand,tips:isTips} of v.layers){
          opacity[i]=v===active?(near&&isTips?tips():1):0;
          if(!opacity[i]||!influence)continue;
          const src=d.vertexPositions[i],dst=vertices[i];
          for(let j=0;j<influence.length;j++){
            const t=along[j],sideways=across[j],w=influence[j];
            let axial=0,lateral=0,px=0,py=0;
            if(hand){
              lateral=drag;
              py=drop*.55;
              axial=-47*fold-25*deep-29*cross;
            }else{
              const edge=smooth((t-.42)/.55);
              const middle=4*w*(1-w);
              lateral=bow*middle+drag*edge*(near?1:.48);
              axial=drag*edge*sideways/106;
              const lower=smooth(.5+ux*sideways/150);
              py=drop*edge*(.24+.8*lower);
              // Turn the sewn end with the upper arm, fading the rotation
              // radially around the elbow before reaching the loose hem.
              const ex=seam[2*j],ey=seam[2*j+1],radius=Math.hypot(ex,ey);
              const twist=bend*(1-smooth((radius-10)/214))*(1-smooth((t-.69)/.23));
              const ct=Math.cos(twist)-1,st=Math.sin(twist);
              const rx=ct*ex-st*ey,ry=st*ex+ct*ey;
              px+=cs*rx-sn*ry;py+=sn*rx+cs*ry;
              // Insert the sewn end into the upper opening when the elbow
              // closes across the torso. Leave the loose end unpinned.
              if(near){
                const seat=(1-deep)*(1-smooth((radius-35)/125));
                px+=seat*(10-10*raised+20*tuck);
                // When the elbow opens out, lift the sewn end into the
                // outside corner of the lining. The cuff stays free.
                py+=seat*(-5+8*tuck-12*reach);
                // Straighten the bend painted into the waving sleeve before
                // bringing it across the chest. Keep the cuff rim oblique.
                const root=1-smooth((t+.18)/.79);
                axial+=deep*(18*root+.46*sideways*smooth((t-.24)/.69))-25*cross;
                lateral+=deep*(42*(1-smooth((t-.35)/.60))-52*root);
                const h=t+(ca*rx+sa*ry)/active.length;
                const offset=sideways+ca*ry-sa*rx;
                const taper=smooth((h-.04)/.31)*(1-smooth((h-.48)/.38));
                lateral+=relaxed*taper*(-5-.24*offset);
                axial+=relaxed*.29*sideways*smooth((t-.47)/.5);
              }
            }
            dst[2*j]=src[2*j]+dx*w+(px+ux*axial-uy*lateral)/ppu;
            dst[2*j+1]=src[2*j+1]+dy*w-(py+uy*axial+ux*lateral)/ppu;
          }
        }
      };
    }
    model.update(); // Read the rest mesh once to pin each sewn edge.
    const near=sideRig('near'),far=sideRig('far');
    return {opacity,vertices,get fold(){return fold;},get cross(){return cross;},cuffPoint(){return corePoint(nearCuff);},update(){opacity.set(d.opacities);near();far();}};
  }
  function surface(gl, model, images, views) {
    const d=model.drawables;
    const program=shaderProgram(gl);gl.useProgram(program);
    const u={};for(const name of ['project','atlas','maskTex','alpha','maskMode','invResolution','fold','gloveRect','fabric','crossFold','elbowAxis','upperRect','sourceScale'])
      u[name]=gl.getUniformLocation(program,name);
    const location=[gl.getAttribLocation(program,'position'),gl.getAttribLocation(program,'uv')];
    location.forEach(i=>gl.enableVertexAttribArray(i));
    gl.uniform1i(u.atlas,0);gl.uniform1i(u.maskTex,1);
    const glove=d.ids.indexOf('hand_near_tips_wave'),uv=d.vertexUvs[glove];
    gl.uniform4f(u.gloveRect,uv[0],uv[1],uv[2]-uv[0],uv[5]-uv[1]);
    const cloth=d.ids.indexOf('sleeve_near_wave'),upper=d.ids.indexOf('arm_near_upper_wave'),lining=d.ids.indexOf('sleeve_near_lining_wave');
    const rect=d.vertexUvs[upper];
    gl.uniform4f(u.upperRect,rect[0],rect[1],rect[2]-rect[0],rect[5]-rect[1]);
    gl.uniform1f(u.sourceScale,model.canvasinfo.PixelsPerUnit);
    const info=model.canvasinfo, span=[view[2]-view[0],view[3]-view[1]], ppu=info.PixelsPerUnit;
    gl.uniform4f(u.project,2*ppu/span[0],2*ppu/span[1],
        2*(info.CanvasOriginX-view[0])/span[0]-1,1-2*(info.CanvasOriginY-view[1])/span[1]);
    function texture() {
      const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      return t;
    }
    const atlases=images.map(img=>{
      const t=texture();
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      return t;
    });
    const white=texture();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    const fbo=gl.createFramebuffer(),mask=texture();
    function buffer(target,data,hint){
      const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,hint);return b;
    }
    const meshes=d.ids.map((_,i)=>({
      vertices:buffer(gl.ARRAY_BUFFER,d.vertexPositions[i].byteLength,gl.DYNAMIC_DRAW),
      uv:buffer(gl.ARRAY_BUFFER,d.vertexUvs[i],gl.STATIC_DRAW),
      index:buffer(gl.ELEMENT_ARRAY_BUFFER,d.indices[i],gl.STATIC_DRAW)
    }));
    const order=d.ids.map((_,i)=>i);
    let w=0,h=0;
    function drawMesh(i,opacity,maskMode,back=false) {
      if(!d.indexCounts[i])return;
      const b=meshes[i];
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlases[d.textureIndices[i]]);
      gl.bindBuffer(gl.ARRAY_BUFFER,b.vertices);gl.vertexAttribPointer(location[0],2,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,b.uv);gl.vertexAttribPointer(location[1],2,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.index);
      gl.uniform1f(u.fabric,i===upper?(back?-1:1):(i===lining||i===cloth?2:0));
      gl.uniform1f(u.fold,i===glove?views.fold:0);
      gl.uniform1f(u.alpha,opacity);gl.uniform1f(u.maskMode,maskMode);
      gl.drawElements(gl.TRIANGLES,d.indexCounts[i],gl.UNSIGNED_SHORT,0);
    }
    function draw(){
      gl.useProgram(program);
      if(w!==gl.drawingBufferWidth||h!==gl.drawingBufferHeight){
        w=gl.drawingBufferWidth;h=gl.drawingBufferHeight;
        gl.viewport(0,0,w,h);gl.uniform2f(u.invResolution,1/w,1/h);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mask);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mask,0);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Tempo mask framebuffer incomplete');
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      for(let i=0;i<meshes.length;i++){
        gl.bindBuffer(gl.ARRAY_BUFFER,meshes[i].vertices);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,views.vertices[i]);
      }
      // Interpolate on the upper quad in its own moving frame.
      const a=views.vertices[upper];
      const ex=a[0]+(.35-.11*views.cross)*(a[2]-a[0])+.87*(a[4]-a[0]);
      const ey=a[1]+(.35-.11*views.cross)*(a[3]-a[1])+.87*(a[5]-a[1]);
      const cuff=views.cuffPoint(),x=cuff[0]-ex,y=ey-cuff[1];
      const length=Math.hypot(x,y);
      gl.uniform4f(u.elbowAxis,ex,ey,x/length,y/length);
      gl.uniform1f(u.crossFold,views.cross);
      order.sort((a,b)=>model.renderOrders[a]-model.renderOrders[b]||a-b);
      for(const i of order){
        if(views.opacity[i]<=.001)continue;
        let mode=0;const ids=d.masks[i];
        if(ids.length){
          gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,white);
          gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.clear(gl.COLOR_BUFFER_BIT);
          // Union of source alpha masks, including both pieces around the inner elbow.
          for(const src of ids)drawMesh(src,1,0);
          gl.bindFramebuffer(gl.FRAMEBUFFER,null);
          gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mask);
          mode=(d.constantFlags[i]&8)?-1:1;
        }else{
          gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,white);
        }
        if(i===lining)drawMesh(upper,1,0,true);
        drawMesh(i,views.opacity[i],mode);
      }
    }
    function dispose(){
      for(const v of meshes)for(const b of Object.values(v))gl.deleteBuffer(b);
      for(const t of [...atlases,white,mask])gl.deleteTexture(t);
      gl.deleteFramebuffer(fbo);gl.deleteProgram(program);
    }
    return {draw,dispose};
  }

  async function create(canvas,options) {
    const data=host.TQTempoAssets,core=host.PurismCore;
    if(!data||!core)throw Error('Tempo requires purismcore.js and tempo_assets.js');
    const raw=bytes(data.moc);
    await verifyBytes(data.moc,raw);
    const images=await Promise.all(data.textures.map(atlasImage));
    const moc=core.Moc.fromArrayBuffer(raw.buffer);
    if(!moc)throw Error('Tempo MOC rejected: '+data.moc.file);
    const model=core.Model.fromMoc(moc);
    if(!model){moc._release();throw Error('Tempo MOC initialization failed: '+data.moc.file);}
    let pipeline=null;
    try{
      const matches = (actual, expected) => Array.isArray(expected) && actual.count===expected.length &&
        expected.every(id=>actual.ids.includes(id));
      if(!matches(model.drawables,data.drawableIds) || !matches(model.parameters,data.parameterIds) || model.offscreens.count!==0)
        throw Error('Unexpected Tempo 07 drawable, parameter or offscreen count');
      const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:false,stencil:false,premultipliedAlpha:true,
        preserveDrawingBuffer:!!(options&&options.preserveDrawingBuffer)});
      if(!gl)throw Error('WebGL unavailable for the Tempo 07 stage');
      canvas.width=(options&&options.width)||768;canvas.height=(options&&options.height)||896;
      const params=model.parameters,refs=data.anchors,views=registerViews(model,data);
      const paramIds=new Map(params.ids.map((name,i)=>[name,i]));
      const drawableIds=new Map(model.drawables.ids.map((name,i)=>[name,i]));
      let lost=false,disposed=false,updates=0;
      function draw(){if(!disposed&&!lost)pipeline.draw();}
      function update(values){
        if(disposed)throw Error('Tempo renderer has been disposed');
        params.values.set(params.defaultValues);
        if(values)for(const name of Object.keys(values)){
          const i=paramIds.get(name),v=values[name];
          if(i===undefined||!Number.isFinite(v))throw Error('Invalid Tempo parameter: '+name);
          params.values[i]=Math.max(params.minimumValues[i],Math.min(params.maximumValues[i],v));
        }
        model.update();updates++;
        if(model.getLastError()!==0)throw Error('Tempo update error: '+model.getLastError());
        views.update();draw();
      }
      function anchor(name){
        const a=refs.anchors[name];if(!a)throw Error('Unknown Tempo anchor: '+name);
        if(!a.byView)return position(a);
        // Follow the same registered mesh and visibility used for drawing.
        let x=0,y=0,total=0;
        for(const variant of Object.values(a.byView)){
          const alpha=views.opacity[drawableIds.get(variant.drawableId)];
          if(!(alpha>0))continue;
          const point=position(variant);
          x+=point.x*alpha;y+=point.y*alpha;total+=alpha;
        }
        if(!total)throw Error('No visible cuff for '+name);
        return {x:x/total,y:y/total};
      }
      function position(a){
        const points=views.vertices[drawableIds.get(a.drawableId)];
        let vx=0,vy=0;
        for(let j=0;j<3;j++){
          const k=2*a.vertexIndices[j],weight=a.barycentricWeights[j];
          vx+=points[k]*weight;vy+=points[k+1]*weight;
        }
        const c=model.canvasinfo;
        return {x:(c.CanvasOriginX+c.PixelsPerUnit*vx-refs.restStageGroundOriginPx[0])*refs.logicPixelsPerSourcePixel,
                y:(c.CanvasOriginY-c.PixelsPerUnit*vy-refs.restStageGroundOriginPx[1])*refs.logicPixelsPerSourcePixel};
      }
      function onLost(e){e.preventDefault();lost=true;}
      function onRestored(){pipeline=surface(gl,model,images,views);lost=false;draw();}
      function dispose(){
        if(disposed)return;
        disposed=true;canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);
        pipeline.dispose();model.release();moc._release();
      }
      pipeline=surface(gl,model,images,views);update({});
      canvas.addEventListener('webglcontextlost',onLost);canvas.addEventListener('webglcontextrestored',onRestored);
      return {update,draw,anchor,dispose,model,layout,viewOpacity:views.opacity,get frames(){return updates;},
        info:{runtime:'PurismCore 1.1.0 v6 Web',mocSha256:data.moc.sha256,textureSha256:data.textures.map(t=>t.sha256),
              artSetSha256:data.artSetSha256,
              drawables:model.drawables.count,parameters:params.count,canvasPixels:[canvas.width,canvas.height]}};
    }catch(e){if(pipeline)pipeline.dispose();model.release();moc._release();throw e;}
  }
  host.TQTempoRenderer=Object.freeze({create,layout});
})(window);
