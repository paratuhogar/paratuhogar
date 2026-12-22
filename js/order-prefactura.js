/* On-demand, customer-facing document. Keep personal data in memory only. */
(function(root){
'use strict';
const store='https://paratuhogar.org/';
const clean=v=>String(v??'').normalize('NFC').replace(/[\u2010-\u2015]/g,'-').replace(/[“”″]/g,'"').replace(/[^\x20-\x7e\xa0-\xff]/g,' ').replace(/\s+/g,' ').trim();
const cents=v=>Math.round(Number(v)*100);
const money=n=>'$'+(n/100).toLocaleString('en-US',{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2});
const digits=v=>String(v||'').replace(/\D/g,'');
function phone(value){
 const n=digits(value);
 return n.length===8?'53'+n:/^\d{9,15}$/.test(n)?n:'';
}
const displayPhone=n=>/^53\d{8}$/.test(n)?'+53 '+n.slice(2,6)+' '+n.slice(6):'+'+n;
const limited=(pending,ms)=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Tiempo agotado')),ms);
 Promise.resolve(pending).then(resolve,reject).finally(()=>clearTimeout(timer));
});

// A history row belongs to the original seller, even when opened by an administrator.
async function contact(order,lookup){
 const key=order.sellerKey;
 const direct=!key||key==='Venta Directa';
 const info={name:'Atención al cliente',phone:direct?'5356071095':'',url:'',suffix:'',direct};
 if(direct)return info;
 try{
  const seller=order.seller||await limited(lookup(key),5000);
  if(!root.PTHAffiliate.uuid(seller?.id)||seller.estado&&seller.estado.toLowerCase()!=='activo')return info;
  if(root.PTHAffiliate.uuid(key)?seller.id!==key:seller.nombre!==key)return info;
  info.phone=phone(seller.telefono);
  info.name=root.PTHAffiliate.publicName(seller,'Asesor de ventas');
  const target=root.PTHAffiliate.link(store,seller);
  const url=await limited(root.PTHShortLinks.shorten(target,{gestor:seller.nombre,expectedRef:seller.id}),9500);
  if(!/^https:\/\/paratuhogar\.org\/\?s=[a-zA-Z0-9_-]{1,128}$/.test(url))return info;
  info.url=url;
  info.suffix=url.slice(store.length);
 }catch(_){ /* A failed lookup must not replace the assigned sales account. */ }
 return info;
}

function prepare(order){
 const total=cents(order.totalUSD),fee=cents(order.mensajeria??0),discount=cents(order.descuento??0);
 const gross=total-fee+discount;
 if(![total,fee,discount,gross].every(n=>Number.isSafeInteger(n)&&n>=0)||!order.items?.length)throw Error('Totales no disponibles');
 const items=order.items.map(item=>({...item,qty:Number(item.qty),unit:cents(item.price)}));
 // An old order may only have a confirmed aggregate. Never allocate it equally
 // among unrelated items, or print today's prices when they no longer reconcile.
 if(items.some(x=>!Number.isSafeInteger(x.qty)||x.qty<1))throw Error('Cantidad no válida');
 const detailed=items.every(x=>Number.isSafeInteger(x.unit)&&x.unit>=0)&&items.reduce((n,x)=>n+x.unit*x.qty,0)===gross;
 if(!detailed&&items.length===1&&gross%items[0].qty===0)items[0].unit=gross/items[0].qty;
 const refs=[...new Set((order.referencias||[]).map(clean).filter(Boolean))];
 const date=new Date(order.fecha||Date.now());
 return {...order,total,fee,discount,gross,items,refs,
  detailed:detailed||(items.length===1&&gross%items[0].qty===0),
  date:Number.isFinite(date.getTime())?date.toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Havana'}):'Fecha por confirmar'};
}

function photoURLs(file){
 if(!file)return [];
 const url=String(file);
 let name;
 try{name=decodeURIComponent(url.split('/').pop().split('?')[0]);}catch{return []}
 const mini=root.PTH_IMAGE_VARIANTS?.[name]?.webp360;
 const urls=[];
 if(/^\/img_productos\/optimized\/[a-f0-9]{16}-360\.webp$/.test(mini))urls.push(mini);
 if(/^https:\/\/raw\.githubusercontent\.com\/paratuhogar\/paratuhogar-fotos\/main\/img_productos\/[^/?#]+\.(jpe?g|png|webp|avif)$/i.test(url))urls.push(url);
 return urls;
}
async function photo(paths,signal){
 for(const url of paths){
  if(signal.aborted)return null;
  try{
   const image=new Image();
   image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
   const ok=await new Promise(resolve=>{
    function stop(){finish(false);image.removeAttribute('src')}
    function finish(value){clearTimeout(timer);signal.removeEventListener('abort',stop);image.onload=image.onerror=null;resolve(value)}
    const timer=setTimeout(stop,3000);
    signal.addEventListener('abort',stop,{once:true});
    image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src=url;
   });
   if(!ok||signal.aborted||!image.naturalWidth)continue;
   const icon=url==='/icons/brand-whatsapp.svg',side=icon?76:210,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   canvas.width=canvas.height=side;
   if(!icon){ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side)}
   const k=side/Math.max(image.naturalWidth,image.naturalHeight);
   const w=image.naturalWidth*k,h=image.naturalHeight*k;
   ctx.drawImage(image,(side-w)/2,(side-h)/2,w,h);
   if(icon){
    ctx.globalCompositeOperation='source-in';ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side);
    ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#007653';ctx.fillRect(0,0,side,side);
   }
   return canvas.toDataURL('image/jpeg',.88);
  }catch(_){ /* Unavailable photos do not block the document. */ }
 }
 return null;
}
async function pictures(items){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6200);
 const result=new Map(),jobs=[['logo',['/icons/icon-192.png']],['wa',['/icons/brand-whatsapp.svg']]];
 for(const file of new Set(items.map(i=>i.photo).filter(Boolean)))jobs.push([file,photoURLs(file)]);
 async function worker(){
  while(jobs.length&&!controller.signal.aborted){
   const [id,paths]=jobs.shift();
   result.set(id,await photo(paths,controller.signal));
  }
 }
 try{await Promise.all([worker(),worker(),worker(),worker()]);return result}
 finally{clearTimeout(timer)}
}

const navy='#071A2C',gold='#E9AA32',muted='#51677A',blue='#1058A3',white='#FFFFFF',edge='#DCE5EA';
function draw(doc,order,seller,images=new Map()){
 const left=26,right=569,width=543;
 const font=(size,bold)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size)};
 function text(value,x,y,size=13,bold=false,color=navy,align='left',max=0){
  const label=clean(value);font(size,bold);
  if(max&&doc.getTextWidth(label)>max)font(size*max/doc.getTextWidth(label),bold);
  doc.setTextColor(color);doc.text(label,x,y,{align});
 }
 function split(value,max,size,bold=false){font(size,bold);return doc.splitTextToSize(clean(value),max)}
 function block(lines,x,y,step,size,bold=false,color=navy){lines.forEach((line,i)=>text(line,x,y+i*step,size,bold,color))}
 function box(x,y,w,h,color,r=0){doc.setFillColor(color);if(r)doc.roundedRect(x,y,w,h,r,r,'F');else doc.rect(x,y,w,h,'F')}
 function line(x,y,x2,y2,color=edge,weight=1){doc.setDrawColor(color);doc.setLineWidth(weight);doc.line(x,y,x2,y2)}
 function arrow(x,y,color=blue){line(x,y,x+9,y-9,color,1.6);line(x+2,y-9,x+9,y-9,color,1.6);line(x+9,y-9,x+9,y-2,color,1.6)}
 function link(url,x,y,w,h){if(url)doc.link(x,y,w,h,{url})}
 function picture(key,x,y,size){
  const jpeg=images.get(key);
  if(!jpeg)return false;
  try{doc.addImage(jpeg,'JPEG',x,y,size,size);return true}catch{return false}
 }
 const name=clean(order.cliente)||'Cliente';
 const destination=clean(order.direccion)||'Por coordinar';
 const pickup=order.recogida;
 const refs=order.refs;
 const wa=seller.phone?'https://wa.me/'+seller.phone+'?text='+encodeURIComponent('Hola, quisiera consultar mi prefactura'+(refs.length?' '+refs.join(', '):'')+'.'):'';
 const clientLines=split(name,161,15,true);
 const addressLines=split(destination,335,13.5,true);
 const referenceLines=split(refs.map(r=>'#'+r).join('  ·  '),230,13.5,true);
 const refHeight=Math.max(0,referenceLines.length-1)*16;
 const compact=order.items.length>1&&(addressLines.length>1||clientLines.length>1||refHeight>0||
  order.items.some(item=>split(item.nombre,238,14.7,true).length>1));
 const customerHeight=Math.max(60,42+Math.max(clientLines.length,addressLines.length)*16);
 let pages=0,y=0;
 function start(){
  if(pages++)doc.addPage();
  const height=(compact?97:106)+refHeight;
  box(0,0,596,height,navy);box(0,height,596,4,gold);
  const logo=picture('logo',left,compact?12:17,72),brand=logo?110:left;
  text('ParaTuHogar',brand,39,21,true,white);
  text(seller.name,brand,62,13,true,'#CDDBE6','left',205);
  if(seller.phone){
   const label=displayPhone(seller.phone);
   text(label,brand,83,14,true,white);
   line(brand,86,brand+doc.getTextWidth(label),86,'#AAC0CF',.7);
   link('tel:+'+seller.phone,brand,65,186,30);
  }
  if(logo)link(seller.url,left,14,74,78);
  link(seller.url,brand,12,202,49);
  text('PREFACTURA',right,39,24,true,white,'right');
  referenceLines.forEach((v,i)=>text(v,right,61+i*16,13.5,true,'#F7C15A','right'));
  text(order.date,right,83+refHeight,12.6,false,white,'right');
  y=height+(compact?12:15);
  if(pages>1 && customerHeight>100)return;
  box(left,y,width,customerHeight,'#F0F5F7',8);
  text('CLIENTE',40,y+21,11.5,true,muted);
  block(clientLines,40,y+44,16,15,true);
  line(209,y+11,209,y+customerHeight-11,'#CFDDE4');
  text(pickup?'RECOGIDA EN ALMACÉN':order.express?'ENTREGA EXPRÉS':'ENTREGA A DOMICILIO',222,y+21,11.5,true,muted);
  block(addressLines,222,y+44,16,13.5,true);
  y+=customerHeight+(compact?8:12);
 }
 function table(){
  box(left,y,width,32,navy);
  text('EQUIPO',40,y+21,11.5,true,white);
  text('CANT.',375,y+21,11,true,white,'center');
  text('UNITARIO',460,y+21,11,true,white,'right');
  text('IMPORTE',555,y+21,11,true,white,'right');
  y+=32;
 }
 function next(){text('Continúa en la página siguiente',right,797,11.5,true,muted,'right');start()}
 start();table();
 for(const item of order.items){
  const title=split(item.nombre,238,14.7,true);
  const warranty=clean(item.garantia);
  const desc=split(!warranty||warranty==='Por confirmar'?'Garantía por confirmar':/garant[ií]a/i.test(warranty)?warranty:'Garantía de '+warranty,235,12);
  const url=seller.suffix&&/^\/producto\/[a-z0-9-]+\/$/.test(item.path)?store.slice(0,-1)+item.path+seller.suffix:'';
  const h=(compact?39:48)+title.length*16+desc.length*14;
  if(y+h>773){next();table()}
  const size=compact?60:68;
  if(!picture(item.photo,left+38-size/2,y+(h-size)/2,size)){
   box(left+4,y+(h-58)/2,60,58,'#F0F5F7',7);text('Sin foto',left+34,y+h/2+4,11,true,muted,'center');
  }
  block(title,108,y+21,16,14.7,true);
  block(desc,108,y+24+title.length*16,14,12,false,muted);
  if(url){text('Ver ficha',108,y+h-11,13.5,true,blue);arrow(173,y+h-12);link(url,left,y,width,h)}
  const base=y+h/2+4;
  text(item.qty,375,base,14,true,navy,'center',38);
  text(order.detailed?money(item.unit):'-',460,base,14,false,navy,'right',62);
  text(order.detailed?money(item.unit*item.qty):order.items.length===1?money(order.gross):'-',555,base,15,true,navy,'right',83);
  y+=h;line(left,y,right,y);
 }
 const cash=!order.pago||/^(?:USD|efectivo)$|USD.*efectivo|efectivo.*USD/i.test(order.pago.trim());
 const summaryHeight=Math.max(cash?86:64,(order.discount?84:65)+(!order.detailed?15:0));
 // Keep the entire total, notices and actions on one page.
 if(y+summaryHeight+65+198+66>799)next();
 text(pickup?'Pago al recoger':'Pago al recibir',left+3,y+23,14.7,true);
 text(order.pago||'Según lo acordado con el gestor',left+3,y+41,12.5,false,muted,'left',255);
 if(cash)block(['Si pagas en efectivo en USD, entrega','billetes sin roturas ni manchas.'],left+3,y+58,14,12,true,'#774400');
 let iy=y+23;
 function subtotal(key,value){
  text(key,305,iy,12.5,true,muted,'left',163);text(value,555,iy,14,true,navy,'right',80);iy+=19;
 }
 subtotal('Equipos',money(order.gross));
 if(!order.detailed){text('Importe conjunto',305,iy-2,11,false,muted);iy+=15}
 if(order.discount)subtotal('DESCUENTO ('+clean(order.cupon)+')','-'+money(order.discount));
 subtotal(pickup?'Recogida':'Mensajería',money(order.fee));
 y+=summaryHeight;
 box(left,y,width,54,navy,8);
 text(pickup?'Total al recoger':'Total con entrega',43,y+34,19,true,'#F7C15A');
 text(money(order.total),501,y+37,32,true,white,'right',232);text('USD',553,y+34,16,true,white,'right');
 y+=65;
 box(left,y,width,187,'#FFF4D8',9);
 doc.setFillColor(gold);doc.circle(51,y+23,12,'F');text('!',51,y+29,17,true,navy,'center');
 text('REVISA EL PRODUCTO ANTES DE PAGAR',72,y+29,17.5,true);
 const staff=pickup?'al personal del almacén':'al mensajero';
 block(['Comprueba que el equipo te sirve y revisa el color, el tamaño y el material.',
  'Si hay daños visibles o algo no coincide con tu pedido, avisa '+staff,
  'y al gestor de inmediato. No firmes ni pagues hasta aclararlo.'],41,y+52,17,12.8);
 block([pickup?'Una vez que salgas del almacén, no se aceptarán cambios porque prefieras':'Una vez que se retire el mensajero, no se aceptarán cambios porque prefieras',
  'otro color, tamaño o material, o necesites un equipo para un uso diferente.'],41,y+109,17,12.45,true);
 line(41,y+137,554,y+137,'#E5C982');
 block(['Al firmar y pagar, aceptas el producto entregado, su estado visible',
  'y las condiciones de la garantía.'],41,y+158,18,14,true);
 y+=198;
 if(wa){
  const w=seller.url?230:width;
  box(left,y,w,49,'#007653',9);
  const icon=picture('wa',left+w/2-104,y+13,23);
  text('Consultar por WhatsApp',left+w/2+(icon?13:0),y+30,15,true,white,'center');
  link(wa,left,y,w,49);
 }
 if(seller.url){
  const x=wa?268:left;
  box(x,y,right-x,49,'#EAF2FB',9);
  text('Entra y compra en nuestra tienda',x+(right-x)/2-10,y+30,15,true,blue,'center');
  arrow(right-29,y+29);link(seller.url,x,y,right-x,49);
 }
 if(!wa&&!seller.url)text('Consulta a tu gestor para coordinar la entrega.',left,y+28,13,true);
 text('La garantía por defectos de fábrica sigue vigente según las condiciones de cada equipo.',left,y+66,11.6,true,navy,'left',width);
 for(let i=1;i<=pages;i++){
  doc.setPage(i);line(left,808,right,808);
  text('Esta prefactura no acredita el pago.',left,825,11,false,muted);
  text(i+' de '+pages,right,825,11,false,muted,'right');
 }
}

function download(file){
 const url=URL.createObjectURL(file),a=document.createElement('a');
 a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function present(result,valid){
 const {file,seller,order}=result;
 document.getElementById('pth-prefactura')?.close();
 const dialog=document.createElement('dialog');
 dialog.id='pth-prefactura';dialog.setAttribute('aria-labelledby','prefactura-title');
 dialog.style.cssText='width:min(410px,calc(100% - 24px));border:0;border-radius:20px;padding:0;margin:auto;max-height:90dvh;overflow:auto;color:#071a2c;background:#fff;box-shadow:0 12px 80px #071a2c42;font:15px/1.45 Manrope,sans-serif';
 dialog.innerHTML='<header style="display:flex;align-items:center;justify-content:space-between;padding:12px 12px 12px 20px;background:#071a2c;color:#fff;border-bottom:3px solid #e9aa32"><h2 id="prefactura-title" style="font-size:19px;font-weight:800">Prefactura lista</h2><button type="button" aria-label="Cerrar" style="height:44px;width:44px;font-size:24px;color:white">×</button></header>'+
  '<div style="padding:20px;display:grid;gap:12px;overflow-wrap:anywhere"><strong></strong><p></p><div role="status"></div><button type="button" data-share>Compartir PDF</button><button type="button" data-save>Descargar PDF</button></div>';
 const status=dialog.querySelector('[role=status]'),share=dialog.querySelector('[data-share]'),save=dialog.querySelector('[data-save]');
 const can=canSend(file);
 const missing=!seller.url&&!seller.direct;
 const hint=missing?'No se pudo verificar el enlace del gestor. Este PDF no incluye enlaces a la tienda. Cierra y reintenta con conexión.':
  can?'Elige WhatsApp y el chat del cliente. Revisa el archivo antes de enviarlo.':'Adjunta el PDF en WhatsApp como documento para conservar sus enlaces.';
 dialog.querySelector('strong').textContent=clean(order.cliente)+' · '+money(order.total)+' USD';
 dialog.querySelector('p').textContent='PDF · '+Math.ceil(file.size/1024)+' KB · '+seller.name;
 status.textContent=hint;
 for(const btn of [share,save]){
  const main=btn===share||!can;
  btn.style.cssText='font-weight:800;min-height:50px;border:0;border-radius:12px;padding:10px 12px;cursor:pointer;background:'+(main?'#007653;color:white':'#eaf2fb;color:#1058a3');
 }
 share.hidden=!can;
 const close=()=>dialog.close();
 dialog.querySelector('[aria-label="Cerrar"]').onclick=close;
 save.onclick=()=>{if(!valid())return close();download(file);status.textContent='Adjunta el archivo en WhatsApp como documento.'};
 share.onclick=async()=>{
  if(!valid())return close();
  share.disabled=true;share.textContent='Abriendo…';
  try{await navigator.share({files:[file]});if(valid())status.textContent='Revisa el chat para comprobar el envío.'}
  catch(error){status.textContent=error.name==='AbortError'?hint:'Descarga el PDF y adjúntalo en WhatsApp como documento.'}
  finally{share.disabled=false;share.textContent='Compartir PDF'}
 };
 dialog.onclose=()=>{dialog.remove();root.removeEventListener('pth:session-changed',close);root.removeEventListener('pagehide',close)};
 root.addEventListener('pth:session-changed',close);
 root.addEventListener('pagehide',close);
 document.body.append(dialog);dialog.showModal();
}
function canSend(file){try{return !!(navigator.share&&navigator.canShare?.({files:[file]}))}catch{return false}}
const jobs=new WeakMap();
async function build(data,lookup){
 const order=prepare(data);
 const [seller,images]=await Promise.all([contact(order,lookup),pictures(order.items)]);
 const doc=new root.jspdf.jsPDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true});
 doc.setProperties({title:'Prefactura · ParaTuHogar',author:'ParaTuHogar'});
 draw(doc,order,seller,images);
 const ref=order.refs.join('_').replace(/[^0-9a-z_-]/gi,'').slice(0,60);
 const file=new File([doc.output('blob')],'Prefactura_'+(ref||'ParaTuHogar')+'.pdf',{type:'application/pdf'});
 return {file,seller,order};
}
async function issue(data,action,lookup,valid){
 if(!jobs.has(data))jobs.set(data,build(data,lookup));
 const promise=jobs.get(data);
 let result;
 try{result=await promise}finally{
  if(!result?.seller.url&&jobs.get(data)===promise)jobs.delete(data);
 }
 if(!valid())return;
 if(action==='compartir')present(result,valid);
 else download(result.file);
}
root.PTHOrderDocument={issue,prepare,draw,contact,build};
})(window);
