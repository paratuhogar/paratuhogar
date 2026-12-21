/* Photo coordinates always refer to the original catalogue image. */
(function(root){
 'use strict';
 const cache=new WeakMap(), volatile=new Map();
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 const full=img=>({x:0,y:0,w:img.naturalWidth,h:img.naturalHeight});
 const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
 function analyze(img){
  if(cache.has(img))return cache.get(img);
  const result={auto:full(img)};
  cache.set(img,result);
  const scale=Math.min(1,512/Math.max(img.naturalWidth,img.naturalHeight));
  const sample=document.createElement('canvas');
  const w=sample.width=Math.ceil(img.naturalWidth*scale),h=sample.height=Math.ceil(img.naturalHeight*scale);
  if(Math.min(w,h)<24)return result;
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  if(!ctx)return result;
  let pixels;
  try{
   ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h);
   pixels=ctx.getImageData(0,0,w,h).data;
  }catch{return result}
  finally{sample.width=sample.height=1}
  // Estimate the paper from all four sides. Keep textured scenes intact.
  const rim=[];
  for(let x=1;x<w-1;x++){rim.push(w+x,(h-2)*w+x)}
  for(let y=2;y<h-2;y++){rim.push(y*w+1,y*w+w-2)}
  const transparent=rim.filter(i=>pixels[4*i+3]<20).length>rim.length*.90;
  const bg=[0,1,2].map(c=>median(rim.map(i=>pixels[i*4+c])));
  const distance=i=>Math.max(Math.abs(pixels[4*i]-bg[0]),Math.abs(pixels[4*i+1]-bg[1]),Math.abs(pixels[4*i+2]-bg[2]));
  if(!transparent&&(Math.min(...bg)<222||Math.max(...bg)-Math.min(...bg)>18||
    rim.filter(i=>distance(i)>11||pixels[4*i+3]<230).length>rim.length*.10))return result;
  if(!transparent)result.paper='rgb('+bg.join(',')+')';
  const mask=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){
   const alpha=pixels[4*i+3];
   if(alpha<20)continue;
   const d=distance(i);
   // Count pale but well-defined edges (white appliances), not diffuse shadows.
   if(transparent||d>44||d>9&&(
    Math.max(pixels[i*4],pixels[i*4+1],pixels[i*4+2])-Math.min(pixels[i*4],pixels[i*4+1],pixels[i*4+2])>12||
    i%w>0&&i%w<w-1&&Math.abs(distance(i-1)-distance(i+1))>8||
    i>=w&&i<w*(h-1)&&Math.abs(distance(i-w)-distance(i+w))>8
   ))mask[i]=1;
  }
  let left=w,top=h,right=-1,bottom=-1,area=0;
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
   if(!mask[i])continue;
   // A JPEG speck is not a product. Preserve thin vertical and horizontal parts.
   const neighbours=(x?mask[i-1]:0)+(x<w-1?mask[i+1]:0)+(y?mask[i-w]:0)+(y<h-1?mask[i+w]:0);
   if(neighbours<2)continue;
   area++;
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(area<w*h*.001||right-left<4||bottom-top<4)return result;
  const pad=Math.max(2,Math.ceil(Math.max(right-left,bottom-top)*.009));
  const sx=img.naturalWidth/w,sy=img.naturalHeight/h;
  const x=Math.floor(Math.max(0,left-pad)*sx),y=Math.floor(Math.max(0,top-pad)*sy);
  result.auto={x,y,w:Math.min(img.naturalWidth,Math.ceil((right+1+pad)*sx))-x,
   h:Math.min(img.naturalHeight,Math.ceil((bottom+1+pad)*sy))-y};
  // Suggest a side only when a long vertical gap separates two substantial objects.
  // Never discard either of them without an explicit choice.
  const width=right-left+1,height=bottom-top+1;
  // Ignore floor shadows and feet near the bottom when looking for the gap.
  const cols=new Uint16Array(w);
  for(let y=top;y<top+height*.68;y++)for(let x=left;x<=right;x++)cols[x]+=mask[y*w+x];
  let gap=0,start=0;
  for(let i=left+Math.ceil(width*.24);i<right-width*.24;i++){
   if(cols[i]>height*.13)continue;
   const a=i;
   while(i<right-width*.24&&cols[i]<=height*.13)i++;
   if(i-a>gap&&cols.slice(Math.max(left,a-5),a).some(n=>n>height*.37)&&cols.slice(i,i+5).some(n=>n>height*.37)){
    start=a;gap=i-a;
   }
  }
  if(gap>=Math.max(3,width*.012)&&cols.slice(left,start).some(n=>n>=height*.45)&&cols.slice(start+gap,right).some(n=>n>=height*.45)){
   result.split=Math.ceil(start*sx);
  }
  return result;
 }
 const key=(id,img)=>JSON.stringify([String(id),img.src,img.naturalWidth,img.naturalHeight]);
 function read(account){
  if(!account)return {};
  const name='pth_frames_v1_'+account;
  if(volatile.has(name))return volatile.get(name);
  try{
   const saved=JSON.parse(localStorage.getItem(name));
   if(saved&&typeof saved==='object'&&!Array.isArray(saved))return saved;
  }catch{}
  return {};
 }
 function save(account,id,img,rect){
  const name='pth_frames_v1_'+account,items={...read(account)},k=key(id,img);
  delete items[k];
  if(rect)items[k]=rect;
  try{localStorage.setItem(name,JSON.stringify(items));volatile.delete(name)}
  catch{volatile.set(name,items)}
 }
 function resolve(img,id,frames){
  const r=frames?.[key(id,img)];
  if(r&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&
   r.x+r.w<=img.naturalWidth&&r.y+r.h<=img.naturalHeight)return r;
  return analyze(img).auto;
 }
 // The same editor works over the sales dialog and on the standalone Studio page.
 const sessions=new WeakMap();
 function close(owner){sessions.get(owner)?.abort()}
 async function edit(owner,product,options,apply){
  const account=options.gestorId,token=owner.token;
  if(!product||!account||owner.expired||!token)return;
  close(owner);
  const controller=new AbortController(),{signal}=controller;
  sessions.set(owner,controller);
  const d=document.createElement('dialog');
  d.className='pth-frame';d.setAttribute('aria-labelledby','frame-title');
  d.innerHTML=`<div class="pf-heading"><h2 id="frame-title">Ajustar encuadre</h2><button type="button" data-cancel aria-label="Cerrar">×</button></div>
   <p class="pf-name"></p><p data-wait role="status">Abriendo la foto…</p>
   <div data-controls hidden>
    <div class="pf-stage"><div class="pf-picture"><canvas></canvas><div class="pf-area"></div></div></div>
    <p>Arrastra los bordes para recortar o el centro para mover el marco.</p>
    <div class="pf-presets"><button data-preset="auto">Automático</button><button data-preset="full">Foto completa</button>
     <button data-preset="left">Lado izquierdo</button><button data-preset="right">Lado derecho</button></div>
    <div class="pf-fine"><select aria-label="Borde para ajustar"></select><button data-less aria-label="Mover hacia arriba o la izquierda">−</button><button data-more aria-label="Mover hacia abajo o la derecha">+</button></div>
    <p>Se recuerda para esta foto en este dispositivo.</p>
    <div class="pf-actions"><button data-cancel>Cancelar</button><button data-apply>Aplicar encuadre</button></div>
   </div>`;
  const $=sel=>d.querySelector(sel);
  $('.pf-name').textContent=product.nombre;
  signal.onabort=()=>{if(d.open)d.close();d.remove();sessions.delete(owner)};
  d.oncancel=e=>{e.preventDefault();controller.abort()};
  d.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>controller.abort());
  document.body.append(d);d.showModal();
  try{
   const art=root.PTHStudioArt;
   const img=await art.load(art.source(product,options),signal,true);
   if(signal.aborted)return;
   const {auto,split}=analyze(img),whole=full(img),{w:W,h:H}=whole;
   const presets={auto,full:whole};
   if(split){
    presets.left={...auto,w:split-auto.x};
    presets.right={...auto,x:split,w:auto.x+auto.w-split};
   }
   let rect={...resolve(img,product.id,options.frames)},drag;
   const area=$('.pf-area'),photo=$('.pf-picture'),select=$('select'),canvas=$('canvas');
   const scale=Math.min(1,1100/Math.max(W,H));
   canvas.width=Math.max(1,Math.round(W*scale));canvas.height=Math.max(1,Math.round(H*scale));
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   photo.style.setProperty('--ratio',W/H);
   const buttons=d.querySelectorAll('[data-preset]');
   function update(){
    const {x,y,w,h}=rect;
    Object.assign(area.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%'});
    for(const b of buttons){
     const preset=presets[b.dataset.preset];
     b.hidden=!preset;
     b.setAttribute('aria-pressed',String(!!preset&&['x','y','w','h'].every(k=>preset[k]===rect[k])));
    }
   }
   for(const b of buttons)b.onclick=()=>{rect={...presets[b.dataset.preset]};update()};
   const minW=Math.min(auto.w,Math.ceil(W*.05)),minH=Math.min(auto.h,Math.ceil(H*.05));
   function move(edge,r,dx,dy){
    const right=r.x+r.w,bottom=r.y+r.h;
    if(edge==='left'){rect.x=clamp(r.x+dx,0,right-minW);rect.w=right-rect.x}
    else if(edge==='top'){rect.y=clamp(r.y+dy,0,bottom-minH);rect.h=bottom-rect.y}
    else if(edge==='right')rect.w=clamp(r.w+dx,minW,W-r.x);
    else if(edge==='bottom')rect.h=clamp(r.h+dy,minH,H-r.y);
    else{rect.x=clamp(r.x+dx,0,W-r.w);rect.y=clamp(r.y+dy,0,H-r.h)}
    update();
   }
   for(const [edge,label] of Object.entries({left:'Borde izquierdo',right:'Borde derecho',top:'Borde superior',bottom:'Borde inferior'})){
    select.add(new Option(label,edge));
    const handle=document.createElement('button');handle.dataset.edge=edge;
    handle.setAttribute('aria-label',label);handle.onfocus=()=>select.value=edge;area.append(handle);
    handle.onkeydown=e=>{
     const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
     if(!arrows[e.key])return;
     e.preventDefault();move(edge,rect,...arrows[e.key].map(n=>n*(e.shiftKey?10:1)));
    };
   }
   $('[data-less]').onclick=()=>move(select.value,rect,-1,-1);
   $('[data-more]').onclick=()=>move(select.value,rect,1,1);
   area.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    const edge=e.target.dataset.edge;
    if(edge)select.value=edge;
    drag={edge,rect:{...rect},x:e.clientX,y:e.clientY,id:e.pointerId,bounds:photo.getBoundingClientRect()};
    area.setPointerCapture(e.pointerId);e.preventDefault();
   };
   area.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const {edge,rect:r,x,y,bounds}=drag;
    move(edge,r,Math.round((e.clientX-x)*W/bounds.width),Math.round((e.clientY-y)*H/bounds.height));
   };
   area.onlostpointercapture=()=>{drag=null};
   $('[data-apply]').onclick=()=>{
    const allowed=!owner.expired&&owner.profile?.id===account&&token===root.PTHStudioJobs.scope();
    const automatic=$('[data-preset=auto]').getAttribute('aria-pressed')==='true';
    controller.abort();
    if(!allowed)return;
    save(account,product.id,img,automatic?null:rect);
    apply();
   };
   update();$('[data-wait]').hidden=true;$('[data-controls]').hidden=false;
  }catch(err){if(!signal.aborted)$('[data-wait]').textContent=err.message}
 }
 root.PTHStudioFrame={analyze,read,resolve,edit,close};
})(window);
