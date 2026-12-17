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
    'uniform float alpha, maskMode, material;',
    'uniform vec4 cue;',
    'uniform float fabric, crossFold;',
    'varying vec2 world;',
    'uniform vec4 elbowAxis, upperRect;',
    'uniform float sourceScale;',

    'uniform vec2 invResolution;',
    'void main(){',
    '  vec4 c=texture2D(atlas,texcoord);',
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
    '      c*=1.-smoothstep(174.-47.*crossFold,177.-43.*crossFold,p.y+.08*(p.x-65.));',
    '    }',
    '  }',
    // When the arm comes forwards, the print and the upper sleeve recede
    // together. Their rear pass stays intact behind the folded forearm.
    '  if(sourceScale>0. && (fabric==1. || fabric==2.)){',
    '    vec2 d=(world-elbowAxis.xy)*sourceScale;',
    '    float across=dot(d,vec2(elbowAxis.w,-elbowAxis.z));',
    '    float along=dot(d,elbowAxis.zw)+.38*across+.006*across*across;',
    '    c*=1.-smoothstep(23.,30.,along);',
    '  }',
    // Small reflected lights on the actual moving iris and the baton facet.
    '  if(material>0. && (material>2. || c.a>.01)){',
    '    vec2 p=(texcoord-upperRect.xy)/upperRect.zw;',
    '    if(material<3.){',
    '      vec2 q=(p-vec2(.5))*(material==1.?vec2(1.95,2.25):vec2(2.15,2.35));',
    '      q+=vec2(cue.w*.105,cue.z*.09);',
    '      float f=1.-smoothstep(.114,.188,length(q-vec2(-.31,-.23)));',
    '      f+=.93*(1.-smoothstep(.04,.105,length(q-vec2(.29,.22))));',
    '      c.rgb=mix(c.rgb,vec3(1.,.98,.96)*c.a,min(1.,f));',
    '    } else {',
    '      vec2 delta=p*vec2(197.,123.)-vec2(11.,10.);',
    '      vec2 dir=normalize(vec2(183.5,110.5));',
    '      float t=dot(delta,dir);float x=dot(delta,vec2(-dir.y,dir.x));',
    '      float radius=mix(5.7,4.0,smoothstep(0.,155.,t));',
    '      float tube=(1.-smoothstep(radius-.38,radius+.38,abs(x)))*(1.-smoothstep(152.,154.,t));',
    '      vec3 metal=vec3(.102,.061,.151)+vec3(.15,.089,.19)*exp(-pow(abs(x+.6)*.42,2.));',
    '      metal+=vec3(.29,.19,.31)*exp(-pow(abs(x+1.5)*1.31,2.));',
    '      float cut=16.5*(1.-abs(t-179.7)/35.1)-abs(x);',
    '      float gem=smoothstep(-.5,.43,cut);',
    '      float c1=smoothstep(-.75,.75,x),c2=smoothstep(178.9,180.1,t+.27*x);',
    '      vec3 foil=mix(mix(vec3(1.,.79,.164),vec3(1.,.888,.316),c2),mix(vec3(.933,.486,.05),vec3(1.,.70,.093),c2),c1);',
    '      float fillet=1.-smoothstep(.05,.95,min(abs(x),abs(t-179.5+.27*x)));',
    '      foil=mix(foil,vec3(1.,.995,.84),fillet*.85);',
    '      foil+=vec3(.25,.205,.142)*exp(-pow(abs(.155*(t-179.-10.*sin(cue.x*2.7))),2.));',
    '      vec3 jewel=mix(vec3(.15,.082,.146),foil,smoothstep(1.7,2.6,cut));',
    '      c=vec4(jewel,1.)*gem+(1.-gem)*vec4(metal,1.)*tube;',
    '    }',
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
  // The editor exposes six registered views on each arm. Its rotations,
  // lower-arm anchors, gesture and cloth controls drive one articulated shape.
  function registerViews(model){
    model.update();
    const d=model.drawables,p=model.parameters,names=d.ids;
    const opacity=new Float32Array(d.count),vertices=d.vertexPositions.slice();
    const arm=[];
    names.forEach((name,i)=>{
      if(!/^(sleeve_|arm_|senzoku_|hand_)/.test(name))return;
      const near=name.includes('_near_')||name.startsWith('senzoku_');
      arm.push([i,near?name.endsWith('_wave'):name.endsWith('_mid'),name.startsWith('hand_near_')]);
    });
    const tips=p.ids.indexOf('ParamTQNearTips');
    function update(){
      opacity.set(d.opacities);
      for(const [i,chosen,isTips] of arm)opacity[i]=chosen?(isTips?p.values[tips]:1):0;
    }
    return {vertices,opacity,update}
  }
  function surface(gl, model, images, views, detail) {
    const d=model.drawables;
    const program=shaderProgram(gl);gl.useProgram(program);
    const u={};for(const name of ['project','atlas','maskTex','alpha','maskMode','invResolution','material','cue','fabric','crossFold','elbowAxis','upperRect','sourceScale'])
      u[name]=gl.getUniformLocation(program,name);
    const location=[gl.getAttribLocation(program,'position'),gl.getAttribLocation(program,'uv')];
    location.forEach(i=>gl.enableVertexAttribArray(i));
    gl.uniform1i(u.atlas,0);gl.uniform1i(u.maskTex,1);
    const upper=d.ids.indexOf('arm_near_upper_wave'),lining=d.ids.indexOf('sleeve_near_lining_wave');
    const badge=[d.ids.indexOf('senzoku_plate_wave'),d.ids.indexOf('senzoku_letters_wave')];
    const backUpper=d.ids.indexOf('arm_far_upper_mid'),backLining=d.ids.indexOf('sleeve_far_lining_mid');
    const mats=['EyeNearIris','EyeFarIris','baton'].map(n=>d.ids.indexOf(n));
    const rects=d.vertexUvs.map(r=>{
      let lo=1,hi=0,top=0,bot=1;
      for(let i=0;i<r.length;i+=2){lo=Math.min(lo,r[i]);hi=Math.max(hi,r[i]);top=Math.max(top,r[i+1]);bot=Math.min(bot,r[i+1]);}
      return [lo,top,hi-lo,bot-top]
    });
    const wardrobe=host.TQBinding.surface(gl,detail);gl.useProgram(program);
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
      gl.uniform1f(u.fabric,i===upper?(back?-1:1):(!back&&badge.includes(i)?2:0));
      gl.uniform4fv(u.upperRect,rects[i]);
      gl.uniform1f(u.material,mats.indexOf(i)+1);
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
      gl.uniform4fv(u.cue,detail.cue);
      // As the raised forearm crosses in front of the upper sleeve,
      // carry the front lip behind it. Keep the rear pass and the elbow seam.
      const r=detail.arms.R;
      const depth=r.studyArc?.raised ? r.studyArc.forward : 0;
      gl.uniform1f(u.crossFold,r.fold);
      gl.uniform1f(u.sourceScale,ppu*depth);
      gl.uniform4f(u.elbowAxis,(r.hinge[0]-info.CanvasOriginX)/ppu,(info.CanvasOriginY-r.hinge[1])/ppu,r.axis[0],-r.axis[1]);
      order.sort((a,b)=>model.renderOrders[a]-model.renderOrders[b]||a-b);
      for(const i of order){
        if(views.opacity[i]<=.001)continue;
        if(i===lining){
          drawMesh(upper,1,0,true);
          if(depth>0)for(const layer of badge)drawMesh(layer,views.opacity[layer],0,true);
        }
        if(i===backLining)drawMesh(backUpper,1,0,true);
        if(wardrobe.pass(i)){gl.useProgram(program);continue;}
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
        drawMesh(i,views.opacity[i],mode);
      }
    }
    function dispose(){
      for(const v of meshes)for(const b of Object.values(v))gl.deleteBuffer(b);
      for(const t of [...atlases,white,mask])gl.deleteTexture(t);
      wardrobe.dispose();gl.deleteFramebuffer(fbo);gl.deleteProgram(program);
    }
    return {draw,dispose};
  }

  async function create(canvas,options) {
    const data=host.TQTempoAssets,core=host.PurismCore;
    if(!data||!core)throw Error('Tempo requires purismcore.js and tempo_assets.js');
    const pigments=new Image();pigments.src=host.TQVelvetMap;await pigments.decode();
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
      const detail=host.TQBinding.bind(model,views,data,pigments);
      const paramIds=new Map(params.ids.map((name,i)=>[name,i]));
      const drawableIds=new Map(model.drawables.ids.map((name,i)=>[name,i]));
      let lost=false,disposed=false,updates=0;
      function draw(){if(!disposed&&!lost)pipeline.draw();}
      function update(values,body){
        if(disposed)throw Error('Tempo renderer has been disposed');
        params.values.set(params.defaultValues);
        if(values)for(const name of Object.keys(values)){
          const i=paramIds.get(name),v=values[name];
          if(i===undefined||!Number.isFinite(v))throw Error('Invalid Tempo parameter: '+name);
          params.values[i]=Math.max(params.minimumValues[i],Math.min(params.maximumValues[i],v));
        }
        model.update();updates++;
        if(model.getLastError()!==0)throw Error('Tempo update error: '+model.getLastError());
        views.update();detail.update(body);draw();
      }
      function anchor(name){
        const projected=detail.at(name);if(projected)return projected;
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
      function onRestored(){pipeline=surface(gl,model,images,views,detail);lost=false;draw();}
      function dispose(){
        if(disposed)return;
        disposed=true;canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);
        pipeline.dispose();model.release();moc._release();
      }
      pipeline=surface(gl,model,images,views,detail);update({});
      canvas.addEventListener('webglcontextlost',onLost);canvas.addEventListener('webglcontextrestored',onRestored);
      return {update,draw,anchor,dispose,model,layout,detail,viewOpacity:views.opacity,get frames(){return updates;},
        info:{runtime:'PurismCore 1.1.0 v6 Web',mocSha256:data.moc.sha256,textureSha256:data.textures.map(t=>t.sha256),
              artSetSha256:data.artSetSha256,
              drawables:model.drawables.count,parameters:params.count,canvasPixels:[canvas.width,canvas.height]}};
    }catch(e){if(pipeline)pipeline.dispose();model.release();moc._release();throw e;}
  }
  host.TQTempoRenderer=Object.freeze({create,layout});
})(window);
