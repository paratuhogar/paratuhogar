/* Shared artwork for Magic Studio and on-demand WhatsApp offers. */
(function (root) {
'use strict';
const D = root.PTHStudioDesigns, J = root.PTHStudioJobs;
const { clean, money, box, themes, facts, conditions } = D;
const Frame=root.PTHStudioFrame, recent = new Map();
const faces={manrope:'PTHManrope,sans-serif',system:'system-ui,sans-serif',arial:'Arial,sans-serif',courier:'"Courier New",monospace',georgia:'Georgia,serif',impact:'Impact,Haettenschweiler,sans-serif',trebuchet:'"Trebuchet MS",sans-serif'};
const channels=color=>color.slice(1).match(/../g).map(v=>parseInt(v,16));
function mix(a,b,f){return '#'+channels(a).map((v,i)=>Math.round(v*(1-f)+channels(b)[i]*f).toString(16).padStart(2,'0')).join('')}
function luminance(color){return channels(color).reduce((n,ch,i)=>{const x=ch/255;return n+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)},.05)}
function contrast(bg,fg){
 const b=luminance(bg),dest=b>.18?'#000000':'#ffffff';
 for(let i=0;i<=20;i++){const c=mix(fg,dest,i/20),l=luminance(c);if(Math.max(l/b,b/l)>=4.5)return c}return dest
}
function fontAt(ctx,size,weight){ctx.font=weight+' '+size+'px '+faces[ctx.look.font]}
function text(ctx,value,x,y,size,width,color,weight=800){
 const v=clean(value);if(!v)return;
 ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle=color;fontAt(ctx,size,weight);
 while(ctx.measureText(v).width>width&&size>16)fontAt(ctx,--size,weight);
 ctx.fillText(v,x,y,width);
}
function lines(ctx,value,x,y,size,width,color,max=2,weight=800){
 const words=clean(value).split(' ');let rows;
 do{
  rows=[];fontAt(ctx,size,weight);
  for(const word of words){
   const prev=rows.at(-1);
   if(prev&&ctx.measureText(prev+' '+word).width<=width)rows[rows.length-1]+=' '+word;
   else rows.push(word);
  }
  if(rows.length<=max||size<=16)break;size--;
 }while(true);
 if(rows.length===2 && rows[1].length<=5 && rows[0].includes(' ')){
  const parts=rows[0].split(' '),next=parts.pop()+' '+rows[1];
  if(ctx.measureText(next).width<=width)rows=[parts.join(' '),next];
 }
 if(rows.length>max)rows.push(rows.splice(max-1).join(' '));
 rows.forEach((v,i)=>text(ctx,v,x,y+size*1.2*i,size,width,color,weight));
}
function largePhoto(ctx,img,frame,x,y,w,h,radius){
 const margin=8;
 const scale=Math.min((w-2*margin)/frame.w,(h-2*margin)/frame.h)*ctx.look.photoSize/100;
 const dw=frame.w*scale,dh=frame.h*scale;
 const dx=x+(w-dw)/2,dy=y+(h-dh)/2;
 const safeRadius=3.4*Math.min(dx-x,dy-y);
 const corners=[radius].flat().map(r=>Math.min(safeRadius,r));
 if(!frame.img||frame.img===img)box(ctx,x,y,w,h,corners,Frame.analyze(img).paper||'#ffffff');
 // Round only the background. A product near the edge always stays complete.
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(frame.img||img,frame.x,frame.y,frame.w,frame.h,dx,dy,dw,dh);
}
function centered(ctx,value,x,y,size,width,ink,weight=800){
 const v=clean(value);if(!v)return;
 fontAt(ctx,size,weight);while(ctx.measureText(v).width>width&&size>16)fontAt(ctx,--size,weight);

 ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle=ink;
 const metrics=ctx.measureText(v);
 ctx.fillText(v,x,y+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2,width)
}

function photos(p) {
 return [...new Set([p.thumbnail,p.image1,p.image2,p.image3].filter(v=>clean(v)&&!/^(null|undefined)$/i.test(clean(v))))];
}
function source(p,o){
 const list=photos(p),choice=o.photos?.[p.id];
 return D.imageURL(list.includes(choice)?choice:list[0]);
}
function badges(p,o) {
 const labels=[], age=Date.now()-Date.parse(p.created_at);
 if(age>=0 && age<14*86400000) labels.push('Nuevo');
 if(o.showDelivery && /^(?:envío|envio|entrega|mensajería|mensajeria)?\s*(?:gratis|gratuit[ao]|sin costo)[.!]?$/i.test(clean(p.mensajeria))) labels.push('Envío gratis');
 if(/^ofertas?$/i.test(clean(p.categoria)) || /^oferta\b/i.test(clean(p.nombre))) labels.push('Oferta');
 return labels;
}
async function load(url,signal,preview) {
 const cached=recent.get(url);
 if(preview&&cached&&Date.now()-cached.at<300000)return cached.img;
 let img;
 try{img=await D.photo(url,signal)}
 catch(error){
  if(preview||signal?.aborted||error.name!=='TimeoutError')throw error;
  img=await D.photo(url,signal);
 }
 if(preview) {
  recent.delete(url);recent.set(url,{img,at:Date.now()});
  if(recent.size>7)recent.delete(recent.keys().next().value);
 }
 return img;
}
async function preparePhoto(product,o,signal){
 await Promise.all([load(source(product,o),signal,true),D.font(),o.style.logo?load(o.style.logo,signal,true):null]);
}
function drawQR(ctx,link,x,y,size) {
 box(ctx,x,y,size,size,14,'#ffffff');
 if(!link) return centered(ctx,'QR',x+size/2-26,y+size/2,34,75,'#74819b');
 const code=root.qrcode(0,'M'); code.addData(link);code.make();
 const n=code.getModuleCount(),step=Math.floor(size/(n+8)),pad=Math.floor((size-step*n)/2);
 ctx.fillStyle='#081321';
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(code.isDark(r,c))ctx.fillRect(x+pad+c*step,y+pad+r*step,step,step);
}
// Reserve the upper left for the store, including when applying old drag offsets.
const shopWidth=636;
function position(bounds,offset=[0,0]) {
 const {x,y,w,h,height,header}=bounds;
 const dx=Math.round(Math.min(1080-w-x,Math.max(-x,Number(offset[0])||0)));
 const minY=x+dx<shopWidth?header:0;
 const dy=Math.round(Math.min(height-h-y,Math.max(minY-y,Number(offset[1])||0)));
 return [dx,dy];
}
function signature(style) {
 const value=clean(style.store);
 return /^para\s*tu\s*hogar$/i.test(value)?'':value;
}
function shopHeader(ctx,logo,o){
 const {style:s,theme,publication}=o;
 const top=ctx.header,bar=theme==='essential'||theme==='editorial';
 const paper=bar?s.banner:s.paper,ink=contrast(paper,bar?'#ffffff':themes[theme].ink);
 // Draw last on an opaque background. No editor handles, user logos or saved
 // positions can cover or remove the official mark, even in group layouts.
 ctx.save();
 const start=theme==='technical'?12:0;
 box(ctx,0,start,shopWidth,top-start,0,paper);
 const cy=Math.round((top+start)/2);
 const size=top===116?90:108;
 D.drawLogo(ctx,logo,29,cy-size/2,size);
 ctx.look={...s,font:'manrope'};
 centered(ctx,D.shopName,157,cy-(s.affiliate?20:0),48,462,ink);
 if(s.affiliate)centered(ctx,publication?.link?.slice(8)||'Enlace de afiliado al preparar',157,cy+30,29,462,ink,600);
 ctx.look=s;ctx.restore();
}
function layer(ctx,id,x,y,w,h,draw) {
 const bounds={id,x,y,w,h,height:ctx.canvas.height,header:ctx.header};
 const [dx,dy]=position(bounds,ctx.look.offsets?.[id]);
 ctx.canvas.regions.push({...bounds,dx,dy});
 ctx.save();ctx.translate(dx,dy);draw();ctx.restore();
}
function card(ctx,products,imgs,logo,o,cuts) {
 const {style:s,theme:key,publication:pub}=o, t=themes[key],p=products[0], H=ctx.canvas.height;
 const tall=H===1920, square=H===1080, multi=products.length>1;
 const editorial=key==='editorial', tech=key==='technical', dark=key==='premium';
 const ink=contrast(s.paper,t.ink),fg=contrast(s.banner,'#ffffff'), category=contrast(s.paper,s.category);
 const hero=tall&&!multi;
 const radius=tech?8:editorial?0:34,top=s.qr?185:hero?116:136;
 const head=key==='essential'||editorial;
 const barY=H-(tall?205:166),link=pub?.link;
 ctx.header=top;
 ctx.look=s;ctx.canvas.regions=[];
 box(ctx,0,0,1080,H,0,s.paper);
 if(head)box(ctx,0,0,1080,top,0,s.banner);
 if(tech)box(ctx,0,0,1080,12,0,s.banner);
 if(s.qr)layer(ctx,'qr',882,9,166,166,()=>drawQR(ctx,link,882,9,166));
 const label=multi?({compare:'Comparativa',bundle:'Paquete',multi:'Selección'})[o.mode]:clean(p.categoria);
 const stamps=!multi && s.badges?badges(p,o):[];
 const tag=o.mode==='carousel'?(pub.index+1)+' / '+pub.count:label;
 const tw=s.qr?220:385;
 const tagY=top/2-(stamps.length?27:0);
 layer(ctx,'category',s.qr?648:649,tagY-30,tw,60,()=>{
  const c=contrast(head?s.banner:s.paper,s.category);
  centered(ctx,tag?.toUpperCase(),s.qr?648:649,tagY,27,tw,c);
 });
 const amount=multi?Number(o.promoPrice)||products.reduce((v,item)=>v+Number(item.precio),0):Number(p.precio);
 const total=o.showPrice && o.mode!=='compare';
 const price=money(amount)+' USD',phone=String(o.gestorPhone||'').replace(/[^\d+ ]/g,'').trim();
 const foot=dark || tech?36:0;
 box(ctx,foot,barY,1080-2*foot,H-barY-(foot?26:0),foot?radius:0,s.banner);
 const mid=(barY+H-(foot?26:0))/2;
 if(total)layer(ctx,'price',55,mid-67,497,134,()=>{
  if(multi)centered(ctx,'TOTAL', 60,mid-43,21,460,fg);
  centered(ctx,price,60,mid+(multi?12:0),Math.min(s.price,multi?86:125),483,fg);
 });
 const cx=total?578:62,cw=1080-cx-56,contact=o.showPhone&&phone,alias=signature(s);
 layer(ctx,'cta',cx,mid-65,cw,130,()=>{
  const x=cx+(logo?94:0),space=cw-(x-cx);
  if(logo){
   const scale=Math.min(78/logo.width,78/logo.height);
   ctx.drawImage(logo,cx+39-logo.width*scale/2,mid-logo.height*scale/2,logo.width*scale,logo.height*scale);
  }
  const spacing=alias&&contact?42:48;
  const y=mid+(alias?spacing/2:0)-(contact?spacing/2:0);
  if(alias)centered(ctx,alias,x,y-spacing,26,space,fg,600);
  centered(ctx,s.cta,x,y,s.action,space,fg);
  if(contact)centered(ctx,hero&&/whatsapp/i.test(s.cta)?phone:'WhatsApp  '+phone,x,y+spacing,s.phone,space,fg,hero?800:600);
 });
 if(multi) {
  const name=o.compositionTitle||({compare:'Compara y elige',bundle:'Equipa tu hogar',multi:'Nuestra selección'})[o.mode];
  layer(ctx,'title',46,top+8,990,82,()=>centered(ctx,name,46,top+48,s.title,990,ink));
  const cols=products.length===3&&!tall?3:products.length>4&&!tall?3:2;
  const rows=Math.ceil(products.length/cols),w=Math.floor(1020/cols),h=Math.floor((barY-top-117)/rows);
  products.forEach((item,i)=>{
   const x=39+(i%cols)*w,y=top+98+Math.floor(i/cols)*h,ww=w-18;
   layer(ctx,'item'+i,x,y,ww,h,()=>{
    const details=conditions(item,o), moneyLine=o.showPrice && !(o.mode==='bundle'&&o.promoPrice);
    const height=h-61-(moneyLine?39:0)-(details.length?29:0);
    largePhoto(ctx,imgs[i],cuts?.[i]||Frame.resolve(imgs[i],item.id,o.frames),x,y,ww,height,radius);
    centered(ctx,item.nombre,x,y+height+24,29,ww,ink);
    if(moneyLine)centered(ctx,money(item.precio)+' USD',x,y+height+62,35,ww,category);
    if(details.length)centered(ctx,details.join(' · '),x,y+h-19,21,ww,ink,600);
   });
  });
  return;
 }
 const details=conditions(p,o).filter(d=>!stamps.includes('Envío gratis')||d!==clean(p.mensajeria));
 const features=facts(p).filter(r=>r[0]!=='Garantía').slice(0,tech?4:2);
 const shape=cuts?.[0]||Frame.resolve(imgs[0],p.id,o.frames);
 const wide=square && (tech||editorial||shape.h>shape.w*1.4) && shape.w<=shape.h*1.15;
 const specs=tech && features.length;
 let titleSize=Math.min(s.title,wide?52:tall?78:square?48:59);
 if(hero){
  fontAt(ctx,titleSize,800);
  const fit=Math.floor(titleSize*984/ctx.measureText(clean(p.nombre)).width);
  if(fit>=48)titleSize=Math.min(fit,titleSize);
 }
 fontAt(ctx,titleSize,800);
 const oneRow=ctx.measureText(clean(p.nombre)).width<=985;
 const titleH=oneRow?Math.ceil(titleSize*1.35+15):Math.ceil(titleSize*2.4+6), bottomH=(details.length?60:0)+(!wide&&specs?59:0);
 const atBottom=hero || editorial || dark;
 const yStart=top+(hero?8:18), end=barY-bottomH-(hero?8:18);
 const imageY=yStart+(atBottom||wide?0:titleH),imageH=end-yStart-(wide?0:titleH);
 const imageX=hero?12:tech?34:editorial?0:25, imageW=wide?635:1080-imageX*2;
 layer(ctx,'photo',imageX,imageY,imageW,imageH,()=>largePhoto(ctx,imgs[0],shape,imageX,imageY,imageW,imageH,radius));
 const tx=wide?699:48,ty=wide?top+112:atBottom?end-titleH+(hero?12:19):yStart,twid=wide?340:984;
 layer(ctx,'title',tx,ty,twid,wide?250:titleH,()=>{
  const size=titleSize;
  if(hero&&oneRow){
   fontAt(ctx,size,800);
   centered(ctx,p.nombre,(1080-ctx.measureText(clean(p.nombre)).width)/2,ty+size*.59,size,twid,ink);
  }else lines(ctx,p.nombre,tx,ty,size,twid,ink,wide?4:2);
 });
 if(wide && features.length)layer(ctx,'facts',tx,top+378,twid,240,()=>{
  features.forEach(([name,value],i)=>{
   centered(ctx,name.toUpperCase(),tx,top+390+i*60,19,twid,category);
   centered(ctx,value,tx,top+417+i*60,26,twid,ink);
  });
 });
 if(!wide&&specs)layer(ctx,'facts',45,barY-bottomH,990,55,()=>{
  centered(ctx,features.map(r=>r[1]).join('   ·   '),45,barY-bottomH+24,31,990,category);
 });
 if(stamps.length) {
  const x=648,y=top/2+1,w=Math.min(tw,stamps.join(' · ').length*14+46);
  layer(ctx,'badge',x,y,w,52,()=>{
   box(ctx,x,y,w,52,26,head?fg:s.banner);
   centered(ctx,stamps.join(' · '),x+14,y+26,24,w-28,head?s.banner:fg);
  });
 }
 if(details.length)layer(ctx,'conditions',44,barY-60,992,60,()=>{
  const caption=details.join('   ·   '),size=hero?36:29;
  fontAt(ctx,size,600);
  const x=hero?Math.max(44,(1080-ctx.measureText(caption).width)/2):44;
  centered(ctx,caption,x,barY-33,size,992,ink,600);
 });
}
// Share original photos across the gallery, even for groups larger than the preview cache.
async function galleryPhotos(products,o,signal){
 const [imgs,mark]=await Promise.all([
  Promise.all(products.map(p=>load(source(p,o),signal,true))),
  o.style.logo?load(o.style.logo,signal,true):null,D.font()
 ]);
 return {imgs,mark};
}
async function thumbnail(canvas,products,o,signal,shared){
 const {imgs,mark}=await shared;
 if(signal.aborted)return;
 const assets=await root.PTHOfficial.prepare(products,imgs,o);
 if(signal.aborted)return;
 const ctx=canvas.getContext('2d'),height={story:1920,portrait:1350,square:1080}[o.format];
 ctx.scale(canvas.width/1080,canvas.height/height);
 root.PTHOfficial.draw(ctx,products,o,mark,assets,{layer,drawQR,signature},height);
}
async function paint(canvas,products,o,signal) {
 const preview=o.quick||!!canvas.closest('[data-preview]'),logo=o.style.logo;
 const [imgs,mark,official]=await Promise.all([
  o.batchPhoto?[o.batchPhoto]:Promise.all(products.map(p=>load(source(p,o),signal,preview))), logo?load(logo,signal,true):null,D.shopLogo(),D.font()
 ]);
 if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
 canvas.width=1080;canvas.height={story:1920,portrait:1350,square:1080}[o.format];
 const ctx=canvas.getContext('2d');
 if(Number.isInteger(o.style.room)){
  const assets=await root.PTHOfficial.prepare(products,imgs,o);
  if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
  root.PTHOfficial.draw(ctx,products,o,mark,assets,{layer,drawQR,signature});
  return;
 }
 const cuts=o.style.cutout?await Promise.all(imgs.map((img,i)=>root.PTHOfficial.subject(img,products[i],o))):null;
 if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
 card(ctx,products,imgs,mark,o,cuts);
 shopHeader(ctx,official,o);
}
// A new short code per publication also serves as its analytics identifier.
// The destination is built from the verified account and the refreshed catalogue.
async function register(params,o) {
 const alphabet='abcdefghjkmnpqrstuvwxyz23456789';
 for(let trial=0;trial<3;trial++){
  const slug=Array.from(crypto.getRandomValues(new Uint32Array(7)),n=>alphabet[n%alphabet.length]).join('');
  params.set('ms',slug);
  const original_url=root.PTHShortLinks.target('https://paratuhogar.org/?'+params).href;
  const request=(o.client||root.PTHStudioPage.client).from('short_links').insert([{slug,original_url,gestor:o.gestorName}]);
  const {error}=await request.abortSignal(AbortSignal.timeout(10000));
  if(!error)return slug;
  if(error.code!=='23505')break;
 }
 throw Error('No se pudo crear el enlace del producto. Comprueba la conexión y vuelve a preparar.');
}
async function publish(products,o,index,count) {
 if(!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(o.gestorId))throw Error('Vuelve a iniciar sesión para confirmar tu enlace de afiliado.');
 const params=new URLSearchParams({ref:o.gestorId});
 if(products.length===1)params.set('search',products[0].nombre);
 if(!o.textOnly)await D.shopLogo();
 const id=o.slug||await register(params,o),link='https://paratuhogar.org/?s='+id;
 const copy=root.PTHOffers.compose(products,{...o,link,phone:o.gestorPhone,alias:signature(o.style),compact:count>1});
 return {id,index,count,link,...copy,name:products.length===1?products[0].nombre:(o.compositionTitle||products.map(p=>p.nombre).join(' + ')).slice(0,110)};
}
for(const method of ['single','composition']) {
 const original=D[method];
 D[method]=(canvas,data,options,signal)=>options?.style?paint(canvas,method==='single'?[data]:data,options,signal):original(canvas,data,options,signal);
}
function defaults(theme,format,brand) {
  const t=D.themes[theme];
  return {store:'',cta:'Pídelo por WhatsApp',banner:t.accent,paper:t.paper,category:t.ink,font:'manrope',
   cutout:false,png:false,folders:true,affiliate:true,qr:false,badges:true,photoSize:100,title:format==='story'?70:format==='square'?48:57,
   price:100,phone:format==='story'?40:29,action:37,showPrice:true,showWarranty:true,showDelivery:true,showPhone:true,...brand,offsets:{}};
 }
root.PTHStudioArt={galleryPhotos,thumbnail,publish,photos,position,defaults,source,load,preparePhoto};
})(window);
