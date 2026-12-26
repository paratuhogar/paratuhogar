import {warranty} from './sales-messages.mjs';
import {$,panel,shortStore,shortInvite,money,copy,valid,api,esc} from './sales-api.mjs';
export async function mask(file,host){
 if(file.size>10000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Elige JPG, PNG o WebP de hasta 10 MB.');
 const bitmap=await createImageBitmap(file),scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
 const c=document.createElement('canvas');c.width=Math.round(bitmap.width*scale);c.height=Math.round(bitmap.height*scale);
 const g=c.getContext('2d'),zones=[];
 const paint=()=>{g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(bitmap,0,0,c.width,c.height);g.fillStyle='#101827';for(const z of zones)g.fillRect(...z)};
 const point=e=>{const b=c.getBoundingClientRect();return [(e.clientX-b.left)*c.width/b.width,(e.clientY-b.top)*c.height/b.height]};
 let start;
 c.onpointerdown=e=>{start=point(e);c.setPointerCapture(e.pointerId);zones.push([...start,2,2])};
 c.onpointermove=e=>{if(!start)return;const [x,y]=point(e);zones[zones.length-1]=[...start,x-start[0],y-start[1]];paint()};
 c.onpointercancel=c.onpointerup=()=>{start=null};
 host.innerHTML='<p>Arrastra sobre la foto para cubrir datos privados. Comprueba el resultado antes de enviarlo.</p><button type="button">Deshacer última máscara</button>';host.append(c);
 $('button',host).onclick=()=>{zones.pop();paint()};paint();
 return ()=>{
  for(const quality of [.84,.74,.64,.54,.44]){
   const str=c.toDataURL('image/jpeg',quality);
   if(str.length<530000)return str;
  }
  throw Error('La imagen sigue siendo demasiado grande. Elige una foto más pequeña.');
 };
}
async function bitmap(url){
 const img=new Image();img.crossOrigin='anonymous';img.src=url;await img.decode();return img;
}
function wrap(g,value,x,y,w,line,limit=7){
 const lines=[];
 for(const token of value.split(/\s+/)){
  let word=token;
  if(lines.length&&g.measureText(lines.at(-1)+' '+word).width<=w){lines[lines.length-1]+=' '+word;continue}
  while(g.measureText(word).width>w){
   let j=1;while(j<word.length&&g.measureText(word.slice(0,j+1)).width<w)j++;
   lines.push(word.slice(0,j));word=word.slice(j);
  }
  lines.push(word);
 }
 if(lines.length>limit)lines[limit-1]=lines[limit-1].slice(0,-2)+'…';
 lines.slice(0,limit).forEach((s,i)=>g.fillText(s,x,y+i*line,w));
}
async function qr(){
 if(!window.qrcode)await new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='/js/vendor/qrcode-generator-2.0.4.js';s.onload=resolve;s.onerror=reject;document.head.append(s);
 });
}
function stamp(g,url){
 const code=window.qrcode(0,'M');code.addData(url);code.make();
 const count=code.getModuleCount(),u=Math.floor(184/count),size=count*u;
 g.fillStyle='white';g.fillRect(480,1024,208,208);g.fillStyle='#132541';
 for(let i=0;i<count;i++)for(let j=0;j<count;j++)if(code.isDark(i,j))g.fillRect(584-size/2+j*u,1128-size/2+i*u,u,u);
}
export async function gallery({kind,review,account,products,context,mark,inviteURL}){
 if(!context())return;
 const model=review&&products.find(p=>String(p.id)===review.product);
 const invite=kind==='invite';
 const pages=invite?[{title:'Tu tienda, tu enlace',text:'Comparte equipos desde tu teléfono sin comprar inventario.'},{title:'Diseña tus ofertas',text:'Personaliza tus tarjetas y compártelas por WhatsApp.'},{title:'Empieza hoy',text:'Escanea el código para probar tu tienda y solicitar tu cuenta.'}]:
  [...(kind==='daily'?[{title:'Selección de hoy',text:'Equipos para tu hogar. Consulta el envío a tu zona y paga al recibir.'},...products.filter(valid).slice(0,5).map(p=>({p}))]:[]),
   ...(review?[{review}]:[]),...(kind==='daily'?[{title:'¿Te ayudo a elegir?',text:'Escanea el código para ver los modelos y consultar conmigo.'}]:[])];
 const modal=panel('Magic Studio · Publicaciones');
 modal.innerHTML='<header><h2>Magic Studio · '+(invite?'Invitación':review&&kind==='review'?'Testimonio':'Estados de hoy')+'</h2><button aria-label="Cerrar">✕</button></header><main><p>Preparando tus tarjetas…</p><div class="tools"><button id="prev">← Anterior</button><b id="pos"></b><button id="next">Siguiente →</button></div><canvas class="sh-art" width="720" height="1280"></canvas><div class="tools"><button class="primary" id="share">Compartir</button><a class="download" id="download">Descargar</a><button id="link">Copiar enlace</button></div></main><footer role="status"></footer>';
 const c=$('canvas',modal),g=c.getContext('2d'),status=$('footer',modal),files=new Map();
 if(pages.length===1)$('#pos',modal).parentElement.hidden=true;
 const cancel=()=>{if(!context())modal.close()};
 window.addEventListener('pth:session-changed',cancel);window.addEventListener('storage',cancel);
 $('header button',modal).onclick=()=>modal.close();
 modal.onclose=()=>{window.removeEventListener('pth:session-changed',cancel);window.removeEventListener('storage',cancel);for(const f of files.values())URL.revokeObjectURL(f.url)};
 let logo,index=0,file;
 const active=()=>modal.open&&context();
 async function draw(i){
  const {p,title,text,review}=pages[i];
  const pictured=p||(review&&review.quote.length<=165&&model);
  let image;
  if(pictured?.thumbnail){
   try{image=await bitmap(typeof fixDriveUrl==='function'?fixDriveUrl(pictured.thumbnail):PTHStudioDesigns.imageURL(pictured.thumbnail))}catch{}
  }
  if(!active())return;
  g.fillStyle='#123b72';g.fillRect(0,0,720,1280);
  g.fillStyle='#205391';g.beginPath();g.arc(700,15,280,0,7);g.fill();
  g.fillStyle='white';g.fillRect(48,48,90,90);g.drawImage(logo,48,48,90,90);
  g.font='800 48px Manrope, sans-serif';g.fillText('Para Tu Hogar',161,111);
  g.fillStyle='#f4f8ff';g.beginPath();g.roundRect(32,185,656,795,32);g.fill();
  g.fillStyle='#153968';
  const selected=p||(review&&model&&valid(model)?model:null);
  const target=await (invite?inviteURL||shortInvite(account):shortStore(account,{search:selected?.nombre}));
  if(!active())return;
  if(p){
   g.font='800 44px Manrope,sans-serif';wrap(g,p.nombre,65,260,590,52,3);
   if(image){const s=Math.min(575/image.width,415/image.height);g.drawImage(image,360-image.width*s/2,590-image.height*s/2,image.width*s,image.height*s)}
   g.font='800 57px Manrope,sans-serif';g.fillText(money(p.precio),65,872,590);
   g.font='600 24px Manrope,sans-serif';g.fillText(warranty(p.garantia)+' · '+(p.mensajeria||'Envío según zona'),65,932,590);
  }else if(review){
   g.fillStyle='#096b56';g.font='800 30px Manrope,sans-serif';g.fillText('✓ Compra verificada',70,259);
   g.fillStyle='#153968';
   const short=review.quote.length<=78,compact=review.quote.length<=165;
   if(image){
    const h=short?337:220,scale=Math.min(530/image.width,h/image.height);
    g.drawImage(image,360-image.width*scale/2,286+(h-image.height*scale)/2,image.width*scale,image.height*scale);
    g.font='800 28px Manrope,sans-serif';g.fillText(model.nombre,70,326+h,580);
   }
   const font=image?(short?42:31):(short?57:compact?42:32);
   g.font='italic '+font+'px Georgia,serif';
   wrap(g,'“'+review.quote+'”',70,image?(short?731:600):(short?510:compact?430:333),577,font+6,image?(short?4:8):(short?6:compact?10:15));
   g.fillStyle='#096b56';g.font='800 30px Manrope,sans-serif';g.fillText(review.alias,70,939,570);
  }else{
   g.font='800 65px Manrope,sans-serif';wrap(g,title,67,372,590,81,3);
   g.font='600 39px Manrope,sans-serif';wrap(g,text,67,653,590,55,5);
  }
  g.fillStyle='white';g.font='700 34px Manrope,sans-serif';g.fillText(inviteURL?(account.nombre_publico||account.nombre):PTHAffiliate.publicName(account),50,1099,402);
  g.font='600 26px Manrope,sans-serif';g.fillText(invite?'Crea tu tienda gratis':'Pregúntame por WhatsApp',50,1152,400);
  g.fillText(invite?'Escanea mi invitación →':'Pago al recibir',50,1199,402);
  stamp(g,target);
  return target;
 }
 function lock(on){for(const b of modal.querySelectorAll('main button'))b.disabled=on;$('#download',modal).hidden=on}
 async function render(){
  lock(true);status.textContent='';
  try{
   const target=await draw(index);if(!active())return;
   if(!files.has(index)){
    const blob=await new Promise(done=>c.toBlob(done,'image/jpeg',.86));
    if(!active())return;
    files.set(index,{target,file:new File([blob],'Para-Tu-Hogar-'+(index+1)+'.jpg',{type:'image/jpeg'}),url:URL.createObjectURL(blob)});
   }
   const item=files.get(index);file=item.file;
   const a=$('#download',modal);a.href=item.url;a.download=file.name;
   $('#link',modal).onclick=()=>{if(active())copy(item.target)};
   $('#pos',modal).textContent=(index+1)+' de '+pages.length;
   $('p',modal).textContent='Descarga o comparte cada tarjeta junto a su enlace personal.';
   mark('created');
   lock(false);
  }catch{
   if(!active())return;
   status.textContent='No se pudo preparar la tarjeta y su enlace corto. ';
   const retry=document.createElement('button');retry.textContent='Reintentar';
   retry.onclick=render;status.append(retry);
  }
 }
 lock(true);
 try{[logo]=await Promise.all([bitmap('/assets/icon-logo-96.webp'),qr()]);await render()}
 catch{status.textContent='No se pudo cargar el logo o el código. Reintenta con conexión.';return}
 function navigate(step){
  index=(index+step+pages.length)%pages.length;
  render().catch(()=>{status.textContent='No se pudo cargar la tarjeta. Prueba otra vez.';lock(true)});
 }
 $('#next',modal).onclick=()=>navigate(1);
 $('#prev',modal).onclick=()=>navigate(-1);
 $('#share',modal).onclick=async()=>{
  if(!active())return;
  try{
   if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],text:files.get(index).target});mark('shared')}
   else{status.textContent='Descarga la imagen y copia el enlace para adjuntarlos en WhatsApp.';$('#download',modal).click()}
  }catch(e){if(e.name!=='AbortError')status.textContent='Usa Descargar y Copiar enlace.'}
 };
 if(invite&&window.MediaRecorder&&c.captureStream){
  const video=document.createElement('button');video.textContent='Crear video de 9 s';$('#link',modal).after(video);
  video.onclick=async()=>{
   let stream;
   try{
    lock(true);status.textContent='Preparando video… Mantén abierta esta ventana.';
    const mimeType=['video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mimeType)throw Error();
    stream=c.captureStream(12);const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:550000}),chunks=[];
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    const done=new Promise((ok,fail)=>{rec.onstop=ok;rec.onerror=fail});
    rec.start();
    for(let i=0;i<3&&active();i++){
     await draw(i);
     for(let j=0;j<30&&active();j++){g.fillStyle='#80ecc5';g.fillRect(0,1268,(i*30+j+1)*8,12);await new Promise(ok=>setTimeout(ok,100))}
    }
    rec.stop();await done;if(!active())return;
    const a=document.createElement('a');a.download='Invitacion-Para-Tu-Hogar.'+(mimeType.includes('mp4')?'mp4':'webm');
    a.href=URL.createObjectURL(new Blob(chunks,{type:mimeType}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    await render();
   }catch{status.textContent='Este dispositivo permite descargar las tarjetas por separado.'}
   finally{lock(false);stream?.getTracks().forEach(t=>t.stop())}
  }
 }
}

export async function fromStudio(studio){
 const account=studio.profile,token=window.PTHSecureData?.token();
 const context=()=>!studio.expired&&studio.profile?.id===account.id&&token===PTHSecureData.token()&&account.id===PTHSecureData.accountId();
 if(!account||!token||!context())throw Error('Inicia sesión para consultar tus testimonios.');
 const picker=panel('Testimonios para compartir');
 picker.innerHTML='<header><h2>Testimonios para compartir</h2><button aria-label="Cerrar">✕</button></header><main>Cargando…</main><footer role="status"></footer>';
 const end=()=>{if(!context())picker.close()};
 window.addEventListener('storage',end);window.addEventListener('pth:session-changed',end);
 picker.onclose=()=>{window.removeEventListener('storage',end);window.removeEventListener('pth:session-changed',end)};
 $('header button',picker).onclick=()=>picker.close();
 const list=$('main',picker);
 try{
  const data=await api('mine',{},account.id);
  if(!picker.open||!context())return;
  const rows=data.reviews.filter(r=>r.kind==='product'&&r.status==='approved'&&r.share);
  list.innerHTML=rows.map((r,i)=>'<article><div><b>'+esc(r.alias)+'</b><p>'+esc(r.quote)+'</p></div><button class="primary" data-index="'+i+'">Crear tarjeta</button></article>').join('')||
   '<p>Añade un testimonio desde Mi tienda y ventas. Aquí aparecen los aprobados con autorización para redes.</p>';
  list.onclick=async e=>{
   const b=e.target.closest('[data-index]');if(!b||!context())return;
   b.disabled=true;
   try{
    const chosen=rows[Number(b.dataset.index)];
    const review=(await api('mine',{},account.id)).reviews.find(r=>r.id===chosen.id&&r.share&&r.status==='approved');
    if(!review)throw Error('Este testimonio ya no está autorizado para redes.');
    if(!picker.open||!context())return;
    picker.close();
    await gallery({kind:'review',review,account,products:studio.products,context,mark:step=>{
     try{localStorage.setItem('pth_sales_'+account.id+'_'+step,'1')}catch{}
    }});
   }catch(error){$('footer',picker).textContent=error.message;b.disabled=false}
  };
 }catch(error){list.textContent=error.message}
}
