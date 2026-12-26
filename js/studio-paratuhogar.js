/* Official template. Prices, public signature and publication always come from Studio. */
(function(root){
 'use strict';
 const D=root.PTHStudioDesigns,Frame=root.PTHStudioFrame;
 const rooms=['Automático','Encimera de cocina','Sala luminosa','Lavandería','Cocina moderna','Estudio técnico','Terraza del Caribe','Mármol y nogal','Estudio glaciar','Salón de roble'];
 const base='/assets/studio-pth/',cache=new Map(),cuts=new WeakMap();
 function automatic(p){
  const v=D.clean(p.nombre).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(/nevera|refrigerador|congelador|exhibidora|minibar/.test(v))return 4;
  if(/lavadora|secadora|aspiradora|hidrolavadora|juego de bano/.test(v))return 3;
  if(/arrocera|microondas|cafe|cocina|caldero|olla|freidora|licuadora|batidora/.test(v))return 1;
  if(/estacion|bocina|ventilador|lampara|proyector|router|backup/.test(v))return 2;
  if(/silla|mesa |sofa|estanteria/.test(v))return 9;
  return 5;
 }
 function resource(file){
  if(!cache.has(file)){
   const request=file==='masks.json'?fetch(base+file,{signal:AbortSignal.timeout(10000)}).then(r=>r.json()):D.photo(base+file);
   cache.set(file,request.catch(error=>{cache.delete(file);throw error}));
  }
  return cache.get(file);
 }
 // Compare a luminance sample as well as the name and dimensions. Replaced photos
 // must not silently inherit a silhouette of a different appliance.
 async function silhouette(img){
  const list=await resource('masks.json'),name=decodeURIComponent(new URL(img.src).pathname.split('/').pop()).normalize('NFC');
  if(!Object.hasOwn(list,name))return null;
  const [w,h,file,values]=list[name];
  if(w!==img.naturalWidth||h!==img.naturalHeight)return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=8;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,8,8);ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,8,8);
  const pixels=ctx.getImageData(0,0,8,8).data,sample=atob(values);
  let diff=0;
  for(let i=0;i<64;i++){
   const j=4*i;
   diff+=Math.abs(pixels[j]*.213+pixels[j+1]*.715+pixels[j+2]*.072-sample.charCodeAt(i));
  }
  if(diff/64>19)return null;
  const mask=await D.photo(base+'masks/'+file+'.webp');
  const ratio=Math.min(1,1500/Math.max(w,h)),W=canvas.width=Math.round(w*ratio),H=canvas.height=Math.round(h*ratio);
  ctx.drawImage(mask,0,0,W,H);
  const matte=ctx.getImageData(0,0,W,H).data;
  ctx.clearRect(0,0,W,H);ctx.drawImage(img,0,0,W,H);
  const image=ctx.getImageData(0,0,W,H),data=image.data;
  let clear=0,l=W,r=0,t=H,b=0,count=0;
  for(let i=3;i<data.length;i+=16)if(data[i]<10)clear++;
  for(let i=0;i<W*H;i++){
   const j=i*4;
   if(clear<W*H*.012)data[j+3]=Math.min(data[j+3],matte[j]);
   if(data[j+3]<68)continue;
   const x=i%W,y=Math.floor(i/W);
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++;
  }
  if(count<W*H*.017||count>W*H*.985)return null;
  ctx.putImageData(image,0,0);
  return {img:canvas,x:l,y:t,w:r-l+1,h:b-t+1};
 }
 async function subject(img,p,o){
  const frame=Frame.resolve(img,p.id,o.frames);
  if(!o.style.fullPhoto&&frame===Frame.analyze(img).auto){
   if(!cuts.has(img))cuts.set(img,silhouette(img).catch(()=>null));
   const cut=await cuts.get(img);if(cut)return cut;
  }
  return {img,...(o.style.fullPhoto?{x:0,y:0,w:img.naturalWidth,h:img.naturalHeight}:frame)};
 }
 let font;
 async function prepare(products,imgs,o){
  font??=new FontFace('poppins','url(/assets/fonts/studio/poppins.woff2)').load()
   .then(face=>document.fonts.add(face)).catch(()=>{font=null});
  const room=(o.style.room||automatic(products[0]))-1;
  const [brand,sheet,photos]=await Promise.all([
   resource('marca.jpeg'),room===4?null:resource(room>4?'ambientes2.webp':'ambientes.webp'),
   Promise.all(imgs.map((img,i)=>subject(img,products[i],o))),font
  ]);
  return {brand,sheet,photos,room};
 }
 function draw(c,products,o,logo,assets,{layer,drawQR,signature}){
  const {brand,sheet,photos,room}=assets,s=o.style,p=products[0],multi=products.length>1;
  const display=s.font==='manrope'?'poppins':s.font;
  const H=c.canvas.height,navy='#041e59',white='#fff',link=o.publication?.link;
  c.canvas.regions=[];c.look=s;c.header=148;c.imageSmoothingQuality='high';
  const text=(v,x,y,size,width,color=navy,font='poppins',skew=-.2)=>{
   c.save();c.translate(x,y);c.transform(1,0,skew,1,0,0);c.textAlign='center';c.textBaseline='middle';
   c.fillStyle=color;c.font=size+'px '+font+',PTHManrope,sans-serif';c.fillText(D.clean(v),0,0,width);c.restore();
  };
 const grad=(y,h,stops)=>{const g=c.createLinearGradient(0,y,0,y+h);stops.forEach(([a,v])=>g.addColorStop(a,v));return g};
 const box=(x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
 const shine=(x,y,w,h)=>{
  c.save();c.translate(x,y);c.scale(w,h);const g=c.createRadialGradient(0,0,0,0,0,1);
  ['white','#cfffff','#00edff99','#00bcff00'].forEach((v,i)=>g.addColorStop([0,.22,.51,1][i],v));c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
 };
 function plate(x,y,w,h){
  c.save();c.shadowColor='#1118';c.shadowBlur=16;c.shadowOffsetY=9;
  box(x,y,w,h,h/2,grad(y,h,[[0,white],[.17,'#c5d0e8'],[.42,'#515670'],[.62,white],[.85,'#6b727a'],[1,'#182338']]));
  c.restore();
  box(x+5,y+5,w-10,h-10,h/2,white);
  box(x+10,y+10,w-20,h-20,h/2,grad(y,h,[[0,'#0deaff'],[.09,'#007bff'],[.24,'#0045b5'],[.5,'#001951'],[.77,'#00328a'],[.93,'#0077ff'],[1,'#16ffff']]));
  shine(x+w*.51,y+9,w*.26,17);shine(x+w*.4,y+h-10,w*.23,14);
 }
  if(sheet){
   const d=sheet.width/2,index=room>4?room-5:room;
   c.drawImage(sheet,index%2*d+2,Math.floor(index/2)*d+2,d-4,d-4,0,0,1080,H);
  }else box(0,0,1080,H,0,grad(0,H,[[0,'#e1efff'],[.42,white],[1,'#d2e6ff']]));
  box(0,0,1080,270,0,grad(0,270,[[0,'#ffffffed'],[.5,'#ffffffac'],[1,'#ffffff00']]));
  const heading=multi?o.compositionTitle||({compare:'Compara y elige',bundle:'Paquete',multi:'Nuestra selección'})[o.mode]:p.nombre;
  const words=D.clean(heading).split(/\s+/);
  let mid=1;
  for(let i=2;i<words.length;i++)if(Math.abs(words.slice(0,i).join(' ').length-heading.length*.44)<Math.abs(words.slice(0,mid).join(' ').length-heading.length*.44))mid=i;
  const title=words.slice(0,mid).join(' '),model=words.slice(mid).join(' ');
  layer(c,'title',640,15,434,156,()=>{
   text(title,816,model?65:100,Math.min(s.title,56,960/title.length),453,navy,display);
   text(model,787,132,Math.min(s.title,67,1160/Math.max(1,model.length)),530,navy,display);
   c.fillStyle='#055cde';c.fill(new Path2D('M562 194 Q782 139 1014 194 Q782 162 562 194'));
  });
  const warranty=!multi&&o.showWarranty&&D.clean(p.garantia);
  const valid=warranty&&!/^(null|undefined|no|n\/a|por confirmar|sin garant)/i.test(warranty);
  const delivery=!multi&&o.showDelivery?D.conditions(p,{showWarranty:false,showDelivery:true}).join(' '):'';
  const technical=!multi&&room===4&&/panel solar/i.test(p.nombre);
  const side=!multi&&(room===3||technical);
  const shield=room===0&&s.badges&&valid&&warranty.length<12&&photos[0].w/photos[0].h<1.45;
  const total=o.showPrice&&o.mode!=='compare',info=[valid&&!shield?warranty:'',delivery].filter(Boolean);
  const bottom=H-136,priceH=total?136:0,top=213;
  const end=bottom-priceH-(info.length&&!total?43:0)-13;
  function product(pic,x,y,w,h){
   const k=Math.min(w/pic.w,h/pic.h)*s.photoSize/100,dw=pic.w*k,dh=pic.h*k;
   const left=x+(w-dw)/2,upper=y+(h-dh)*.68;
   c.save();c.translate(left+dw/2,upper+dh);c.scale(dw*.58,Math.min(43,dw*.085));
   const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#101320a6');g.addColorStop(1,'#10132000');
   box(-1,-1,2,2,0,g);c.restore();
   c.save();c.shadowColor='#10203a44';c.shadowBlur=14;c.shadowOffsetY=7;c.shadowOffsetX=5;
   c.drawImage(pic.img,pic.x,pic.y,pic.w,pic.h,left,upper,dw,dh);c.restore();
  }
  if(multi){
   const cols=products.length>4&&H<1500?3:2,w=1020/cols,h=(end-top)/Math.ceil(products.length/cols);
   products.forEach((item,i)=>{
    const x=30+i%cols*w,y=top+Math.floor(i/cols)*h;
    layer(c,'item'+i,x,y,w,h,()=>{
     const conditions=D.conditions(item,o).join(' · ');
     const amount=o.showPrice&&!(o.mode==='bundle'&&o.promoPrice)?D.money(item.precio)+' USD':'';
     const ph=h-48-(amount?34:0)-(conditions?26:0);
     product(photos[i],x+13,y,w-26,ph);
     text(item.nombre,x+w/2,y+ph+21,26,w-20);
     if(amount)text(amount,x+w/2,y+ph+55,30,w-20);
     if(conditions)text(conditions,x+w/2,y+h-17,20,w-20);
    });
   });
  }else{
   const w=side?528:shield?689:1000;
   layer(c,'photo',40,top,w,end-top,()=>product(photos[0],40,top,w,end-top));
   if(side){
    const facts=D.facts(p).filter(([key])=>key!=='Garantía');
    if(facts.length)layer(c,'facts',590,top+40,453,Math.min(340,end-top-48),()=>{
     const cy=top+(end-top)/2;
     facts.forEach(([key,value],i)=>{
      const y=cy+(i-(facts.length-1)/2)*58;
      box(590,y-25,453,50,13,'#ffffffcd');text(key+' · '+value,816,y,28,414);
     });
    });
   }
   if(shield)layer(c,'badge',795,top+50,216,228,()=>{
    c.save();c.translate(903,top+164);c.scale(.9,.9);
    const path=new Path2D('M0 -123 L115 -77 Q132 51 0 119 Q-132 51 -115 -77Z');
    c.fillStyle=grad(-120,240,[[0,white],[.33,'#8e9ab0'],[.59,white],[1,'#5a6574']]);c.fill(path);
    c.scale(.88,.88);c.fillStyle=grad(-120,230,[[0,'#029dff'],[.18,'#004bcc'],[.57,'#00154e'],[.9,'#0058d9'],[1,'#00e6ff']]);c.fill(path);
    text('Garantía',0,-40,35,179,white);text(warranty,0,17,55,184,white);shine(0,87,64,9);c.restore();
   });
  }
  const cx=s.qr?465:540;
  if(total)layer(c,'price',cx-355,bottom-priceH,710,priceH,()=>{
   const sum=multi?Number(o.promoPrice)||products.reduce((v,item)=>v+Number(item.precio),0):Number(p.precio);
   plate(cx-355,bottom-priceH,710,priceH);
   text((multi?'Total: ':info.length?'':'Precio: ')+D.money(sum).slice(1)+' USD',cx,bottom-(info.length?82:65),Math.min(s.price,info.length?73:82),620,white,display);
  });
  if(info.length)layer(c,'conditions',cx-307,bottom-51,614,40,()=>{
   const caption=[valid&&!shield?'Garantía: '+warranty:'',delivery].filter(Boolean).join(' · ');
   if(!total)box(cx-320,bottom-51,640,41,16,'#ffffffda');
   text(caption,cx,bottom-33,29,610,total?white:navy);
  });
  // Fixed identity is painted after movable elements, just as in the classic editor.
  c.save();c.scale(1080/1254,1080/1254);c.clip(new Path2D('M0 0H819 C541 28 258 253 0 135 Z'));c.drawImage(brand,0,0,1254,1254);c.restore();
  c.save();c.translate(0,H-124);c.scale(1080/1254,1);
  c.clip(new Path2D('M0 0 Q152 43 274 21 Q624 -4 966 21 Q1120 44 1254 0 V124 H0Z'));
  c.drawImage(brand,0,1126,1254,128,0,0,1254,124);c.restore();
  box(0,H-102,1080,102,0,grad(H-102,102,[[0,'#0049b5'],[1,'#001c54']]));
  const phone=o.showPhone&&o.gestorPhone?String(o.gestorPhone).replace(/[^\d+ ]/g,''):'';
  const line=[signature(s),s.cta,phone].filter(Boolean).join(' · ');
  const width=s.qr?842:1020;
  layer(c,'cta',24,H-101,width,99,()=>{
   const left=logo?117:24,space=width-(left-24);
   if(logo){const k=Math.min(80/logo.width,80/logo.height);c.drawImage(logo,67-logo.width*k/2,H-51-logo.height*k/2,logo.width*k,logo.height*k)}
   text(line,left+space/2,H-72,Math.min(40,s.action),space,white,'PTHManrope',0);
   text(s.affiliate?(link?.slice(8)||'Enlace de afiliado al preparar'):'ParaTuHogar.org',left+space/2,H-28,32,space,white,'PTHManrope',0);
  });
  if(s.qr)layer(c,'qr',885,H-195,184,184,()=>drawQR(c,link,885,H-195,184));
 }
 root.PTHOfficial={rooms,prepare,draw,subject};
})(window);
