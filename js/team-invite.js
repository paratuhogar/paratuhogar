'use strict';
const selectedGroups=new Set();
function localData(key,fallback,value){
 try{
  const name='pth:team:'+currentParent.id+':'+key;
  if(value!==undefined)localStorage.setItem(name,JSON.stringify(value));
  return JSON.parse(localStorage.getItem(name))??fallback;
 }catch{if(value!==undefined)notify('El navegador no permite guardar en este dispositivo.');return fallback;}
}
function campaign(channel){
 const url=new URL($('input-invite-link').value);
 url.searchParams.set('canal',channel==='qr'?channel:channel+'-'+(variant+1)+'-'+($('tone').selectedIndex+1));
 return url.href;
}
const openings={
 estado:'¿Quieres vender electrodomésticos desde tu móvil?',
 facebook:'Busco vendedores para mi equipo de Para Tu Hogar en La Habana.',
 directo:'Pensé en ti para mi equipo de ventas.',
 grupo:'Con permiso del grupo, comparto una oportunidad de venta en La Habana.',
 telegram:'Abro plazas en mi equipo de venta de electrodomésticos.',
 clasificados:'La Habana · Venta por comisión de productos para el hogar.',
 seguimiento:'¿Te quedó alguna duda sobre cómo vender con mi equipo?',
 reactivar:'¿Te gustaría retomar las ventas esta semana? Si ya tienes cuenta, escríbeme para ayudarte.'
};
const pitches=['Comparte tu catálogo sin comprar inventario.','Tendrás tu propio enlace de ventas.','Te acompaño en tu primer pedido.','Puedes empezar con productos que ya conoces.','Te enseño a presentar los productos por WhatsApp.','Puedes organizar tu tiempo y vender desde casa.','Trabaja con un catálogo de productos para el hogar.','Yo te ayudo a revisar los pedidos y coordinar las entregas.'];
let variant=0,adLink='';
let adWidth=0;
window.addEventListener('resize',()=>{
 if(currentParent&&tab==='invitar'&&adWidth!==innerWidth)resizeAd();
});
function resizeAd(){
 adWidth=innerWidth;
 const field=$('message');field.style.height='auto';
 if(field.scrollHeight)field.style.height=field.scrollHeight+4+'px';
 $('length').textContent=field.value.length+' caracteres · Versión '+(variant+1)+' de 8';
}
function replaceAdLink(){
 const next=campaign($('channel').value);
 if(adLink)$('message').value=$('message').value.replace(adLink,next);
 adLink=next;resizeAd();
}
function previewAd(){
 localData('draft',null,null);
 const channel=$('channel').value,tone=$('tone').selectedIndex,emoji=$('emoji').checked;
 adLink=campaign(channel);
 const intro=['¡Hola! Soy '+currentParent.nombre+'. ','Para Tu Hogar · ','','¡Únete a mi equipo! '][tone];
 $('message').value=(emoji?'🏠 ':'')+intro+openings[channel]+'\n\n'+pitches[variant]+' Ganas comisiones por ventas entregadas.\n\n'+(emoji?'📲 ':'')+(tone===2?'Más información':'Conoce el programa y solicita tu acceso')+'\n'+adLink;
 resizeAd();
}
function adText(channel){
 const text=$('message').value.trim();
 const link=channel?campaign(channel):adLink;
 return text.includes(adLink)?text.replace(adLink,link):text+'\n'+link;
}
function rememberAd(key='recent'){
 const value=adText();
 localData(key,[],[value,...localData(key,[]).filter(x=>x!==value)].slice(0,10));
}
$('message').oninput=()=>{
 resizeAd();
 localData('draft',null,{text:$('message').value,link:adLink,variant,channel:$('channel').value,tone:$('tone').selectedIndex,emoji:$('emoji').checked});
};
$('channel').onchange=$('tone').onchange=$('emoji').onchange=$('resetAd').onclick=previewAd;
$('variant').onclick=()=>{variant=(variant+1)%pitches.length;previewAd();};
$('favorite').onclick=()=>{rememberAd('favorites');notify('Guardado en este dispositivo.');};
$('saved').onclick=()=>{
 tool('Mis textos','<p>Favoritos y recientes en este dispositivo</p>');
 for(const key of ['favorites','recent']){
  for(const text of localData(key,[])){
   const b=document.createElement('button');
   b.textContent=(key==='favorites'?'★ ':'')+text.slice(0,88)+'…';
   b.onclick=()=>{$('message').value=text.replace(/https?:\/\/\S+/,adLink);resizeAd();$('tool').close();};
   $('tool-content').append(b);
  }
 }
};
function whatsapp(text){window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener');}
document.querySelectorAll('[data-share]').forEach(b=>b.onclick=()=>guarded(b,async()=>{
 const direct=b.closest('[data-direct]'),url=$(direct?'input-direct-invite-link':'input-invite-link').value;
 const text=(direct?'Solicita acceso a mi equipo de Para Tu Hogar':'Te invito a vender con mi equipo de Para Tu Hogar')+'\n'+url;
 switch(b.dataset.share){
  case 'wa':return whatsapp(text);
  case 'open':return window.open(url,'_blank','noopener');
  case 'ad':rememberAd();return whatsapp(adText());
  case 'native':
   if(navigator.share){try{await navigator.share({text});return;}catch(e){if(e.name==='AbortError')return;}}
   return copyField(direct?'input-direct-invite-link':'input-invite-link','Enlace copiado');
  default:return artwork(direct?url:campaign('qr'),b.dataset.share==='art');
 }
}));
function renderGroups(){
 const term=clean($('group-search').value),mode=$('group-mode').value,info=localData('groups',{});
 let index=0;
 const blocks=Object.entries(whatsappGroupsData).map(([key,list])=>{
  const title=key.replace(/^Paquete #\d+ - /,'');
  const rows=list.map(g=>{
   const id=++index,meta=info[g.url]||{};
   if(!clean(title+' '+g.name).includes(term)||(mode&&!meta[mode]))return '';
   return `<div class="group" data-group="${id}">
    <a target="_blank" rel="noopener noreferrer" href="${escapeText(g.url)}">${escapeText(g.name)}${icon('next')}</a>
    <small>${meta.seen?'Visitado '+date(meta.seen):''} ${meta.posted?' · Publicado '+date(meta.posted):''}</small>
    <div class="actions"><label><input type="checkbox" ${selectedGroups.has(g.url)?'checked':''}> Elegir</label>
    <button data-mark="star" aria-label="Favorito" aria-pressed="${!!meta.star}">${meta.star?'★':'☆'}</button>
    <button data-mark="copy">Copiar anuncio</button><button data-mark="posted">Publicado</button>
    <button data-mark="bad">${meta.bad?'Restaurar':'Por revisar'}</button></div></div>`;
  }).join('');
  return rows?'<section><h4>'+escapeText(title)+'</h4>'+rows+'</section>':'';
 }).join('');
 $('grid-grupos-whatsapp').innerHTML=blocks||'<p>Sin coincidencias.</p>';
}
$('group-mode').onchange=renderGroups;
$('grid-grupos-whatsapp').onclick=async e=>{
 const box=e.target.closest('[data-group]');if(!box)return;
 const link=box.querySelector('a'),url=link.getAttribute('href'),key=e.target.closest('button')?.dataset.mark;
 if(e.target.matches('input')){if(e.target.checked)selectedGroups.add(url);else selectedGroups.delete(url);return;}
 if(key==='copy'){
  const text=adText('grupo'+box.dataset.group);
  try{await navigator.clipboard.writeText(text);notify('Anuncio copiado. Abre el grupo para revisarlo.');}
  catch{tool('Copia este anuncio','<textarea readonly rows="8">'+escapeText(text)+'</textarea>');}
  return;
 }
 const info=localData('groups',{}),meta=info[url]||{};
 if(key)meta[key]=key==='posted'?new Date().toISOString():!meta[key];
 else if(e.target.closest('a'))meta.seen=new Date().toISOString();
 else return;
 info[url]=meta;localData('groups',{},info);
 if(key)renderGroups();else box.querySelector('small').textContent='Visitado '+date(meta.seen);
};
async function artwork(url,art){
 if(!window.qrcode)await new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='js/vendor/qrcode-generator-2.0.4.js';
  script.onload=resolve;script.onerror=()=>reject(Error('No se pudo cargar el generador QR.'));document.head.append(script);
 });
 if(!sameSession())return;
 const qr=qrcode(0,'M');qr.addData(url);qr.make();
 const logo=new Image(),photo=new Image();
 logo.src='assets/icon-logo-96.webp';if(art)photo.src='img_productos/Refrigerador12.2piesCHIQ.jpg';
 const sizes=[[1080,1920],[1080,1080],[1080,1350],[1200,630],[1080,1080]];
 tool(art?'Crear anuncio':'Código QR', (art?`<label>Formato<select id="size"><option>Estado · 9:16</option><option>Cuadrado · 1:1</option><option>Publicación · 4:5</option><option>Horizontal · 1200 × 630</option><option>Tarjeta QR</option></select></label>
 <label>Diseño<select id="design">${['Océano','Bosque','Violeta','Noche'].flatMap(c=>['Clásico','Claro','Contraste'].map(s=>'<option>'+c+' · '+s+'</option>')).join('')}</select></label>
 <label>Titular<input id="headline" maxlength="42" value="Vende desde tu móvil"></label>
 <label><input type="checkbox" id="contact"> Incluir mi WhatsApp</label>`:'')+'<canvas id="poster" aria-label="Vista previa del QR"></canvas><div class="actions"><button class="primary" id="saveImage">Descargar PNG</button><button id="shareImage">Compartir</button></div>');
 const canvas=$('poster'),ctx=canvas.getContext('2d');
 function paint(){
  if(!canvas.isConnected||!currentParent)return;
  const [w,h]=art?sizes[$('size').selectedIndex]:[1080,1080],land=w>h;
  canvas.width=w;canvas.height=h;
  const i=art?$('design').selectedIndex:0,color=['#103b77','#045746','#552f82','#142437'][Math.floor(i/3)],light=i%3===1;
  const ink=light?color:'#ffffff',accent=i%3===2?'#7ef1de':'#ffdb63';
  ctx.fillStyle=light?'#f2f7fc':color;ctx.fillRect(0,0,w,h);
  const label=(t,x,y,size,max,fill=ink)=>{ctx.fillStyle=fill;ctx.font='bold '+size+'px Manrope, sans-serif';ctx.fillText(t,x,y,max);};
  if(logo.naturalWidth)ctx.drawImage(logo,60,47,86,86);
  label('Para Tu Hogar',168,108,52,w-240);
  const side=art&&$('size').selectedIndex!==4?(land?390:452):(art?520:684);
  const x=land?w-side-50:(w-side)/2,y=land?116:h-side-124;
  if(art){
   const width=land?660:w-120;
   label($('headline').value,60,land?235:254,84,width);
   label('Sin comprar inventario',60,land?320:332,43,width,light?color:accent);
   if($('size').selectedIndex!==4)label('Comisiones por ventas entregadas',60,land?382:400,39,width);
   if(h>1200&&photo.naturalHeight){
    const ph=h-1040,pw=ph*photo.naturalWidth/photo.naturalHeight;
    ctx.drawImage(photo,(w-pw)/2,446,pw,ph);
   }
  }
  const n=qr.getModuleCount(),cell=Math.floor(side/(n+8)),pad=Math.floor((side-cell*n)/2);
  ctx.fillStyle='white';ctx.fillRect(x,y,side,side);ctx.fillStyle='#081c33';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))ctx.fillRect(x+pad+c*cell,y+pad+r*cell,cell,cell);
  ctx.fillStyle=accent;ctx.fillRect(0,h-94,w,94);
  label('Únete a '+currentParent.nombre+(art&&$('contact').checked?' · '+currentParent.telefono:''),50,h-33,41,w-100,color);
 }
 $('tool-content').oninput=paint;paint();
 for(const img of [logo,photo])img.onload=paint;
 for(const id of ['saveImage','shareImage'])$(id).onclick=()=>canvas.toBlob(async blob=>{
  if(!blob||!sameSession())return;
  const file=new File([blob],'invitacion.png',{type:'image/png'});
  if(id==='shareImage'&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file],text:url});return;}catch(e){if(e.name==='AbortError')return;}
  }
  download(blob,file.name);
 });
}
$('video').onclick=()=>guarded($('video'),async()=>{
 const {gallery}=await import('./sales-art.mjs?v=2612');
 if(sameSession())await gallery({kind:'invite',account:currentParent,inviteURL:campaign('estado'),context:sameSession,mark:()=>{}});
});

async function getOrGenerateShortLink(gestor, longLink) {
    const cacheKey = 'pth_subgestor_short_links_v1';
    let cache = {};
    try { cache = JSON.parse(localStorage.getItem(cacheKey) || '{}'); } catch (error) {}
    const identity = `${gestor}|${longLink}`;
    const base = new URL('index.html', longLink).href + '?s=';
    if (typeof cache?.[identity] === 'string' && cache[identity].startsWith(base)) return cache[identity];

    try {
        const { data: existing, error: findError } = await supabaseClient
            .from('short_links')
            .select('slug')
            .eq('gestor', gestor)
            .eq('original_url', longLink)
            .limit(1)
            .maybeSingle();
        if (findError) throw findError;

        let slug = existing?.slug || '';
        if (!slug) {
            const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
            for (let attempt = 0; attempt < 3 && !slug; attempt++) {
                const values = new Uint32Array(7);
                window.crypto.getRandomValues(values);
                const candidate = Array.from(values, value => alphabet[value % alphabet.length]).join('');
                const { error } = await supabaseClient.from('short_links').insert([{
                    slug: candidate,
                    original_url: longLink,
                    gestor
                }]);
                if (!error) slug = candidate;
                else if (error.code !== '23505') throw error;
            }
        }

        if (!slug) throw new Error('No se pudo crear el enlace corto.');
        const shortLink = `${window.location.origin}${window.location.pathname.replace('subgestores.html', 'index.html')}?s=${slug}`;
        cache = JSON.parse(localStorage.getItem(cacheKey) || '{}') || {};
        cache[identity] = shortLink;
        const entries = Object.entries(cache).slice(-100);
        localStorage.setItem(cacheKey, JSON.stringify(Object.fromEntries(entries)));
        return shortLink;
    } catch (error) {
        console.error('No se pudo acortar el enlace del subgestor:', error);
        return longLink;
    }
}
const whatsappGroupsData = {
    "Paquete #1 - Compra y Ventas Generales": [
        { num: 3, name: "Timbirichi | Compra - Venta", url: "https://chat.whatsapp.com/J9EvvpDePPeBmSESGx9k9W" },
        { num: 4, name: "La Chopi | Compra - Venta", url: "https://chat.whatsapp.com/H59N9VstsBh5GXNrHWADQf" },
        { num: 5, name: "Anuncios-cu-com | Publicidad", url: "https://chat.whatsapp.com/ChPrAPlQm1NFCg5ulAfBHx" },
        { num: 6, name: "Anuncios-cu | Compra - Venta", url: "https://chat.whatsapp.com/KxEtac4JvoN9Q32lZJC6c1" },
        { num: 7, name: "Merolico | Compra - Venta", url: "https://chat.whatsapp.com/JkV21VGOaZx9kCyhwrCLnw" },
        { num: 8, name: "Ofertas-cu | Compra-Venta", url: "https://chat.whatsapp.com/LjQoRD4sYjM8v2pIDud9DS" },
        { num: 9, name: "Mercado Libre | Ventas", url: "https://chat.whatsapp.com/CvqfQta1Bu70lGftisOfs9" },
        { num: 10, name: "Ultra Ventas | CUBA", url: "https://chat.whatsapp.com/Gl7dDGG7FL3LClPmAKcaXo" },
        { num: 12, name: "MEGA VENTAS | CUBA", url: "https://chat.whatsapp.com/I2zWpb1sSFvJKmoc2Id7o5" },
        { num: 13, name: "Mercado Habana", url: "https://chat.whatsapp.com/GY9FgJzRIz49z1Dv2tYl06" },
        { num: 14, name: "Ventas Online", url: "https://chat.whatsapp.com/LodoBAAEzjT8DRzUH1fOYl" },
        { num: 16, name: "Shopping Habana", url: "https://chat.whatsapp.com/FKCxEfeT9vcJzlF8b5udwn" },
        { num: 17, name: "Timbirichi", url: "https://chat.whatsapp.com/CbCozNDSCR4Lqvoxc2CFQB" },
        { num: 18, name: "Cuba Gangas", url: "https://chat.whatsapp.com/E25YftNdwZpCeDa2kU30Gq" },
        { num: 19, name: "Compra - Venta | Habana", url: "https://chat.whatsapp.com/HtG31mIsEjyG7sSAQsU7b3" },
        { num: 20, name: "Revolico Cuba", url: "https://chat.whatsapp.com/EZevKiJpX2iCmi0m3vBwxy" }
    ],
    "Paquete #3 - Comercio Electrónico": [
        { num: 41, name: "Ventas Online - Cuba", url: "https://chat.whatsapp.com/Gnb0DUSlNhOB9X55E8lwAv" },
        { num: 42, name: "Ventas Habana", url: "https://chat.whatsapp.com/BG0glbBaKTxGfTi3yfqc7U" },
        { num: 43, name: "Ganga Cuba | Ventas", url: "https://chat.whatsapp.com/JRg8keMyIeXGyzuqaaskRn" },
        { num: 44, name: "Compra Venta | Cuba", url: "https://chat.whatsapp.com/IhmWpQ1geQYIKzm2V3id0f" },
        { num: 46, name: "Vendedera de Todo | Cuba", url: "https://chat.whatsapp.com/J0WHLRSZfx0CKI7SLEqcRQ" },
        { num: 47, name: "Habana Supermarket", url: "https://chat.whatsapp.com/E5Hna7kxpsUJmGSQw9TVPx" },
        { num: 48, name: "Anuncios Habana", url: "https://chat.whatsapp.com/HLQJ30iSP8YLOj06XFcXHm" },
        { num: 49, name: "Habana Shopping", url: "https://chat.whatsapp.com/IwccCnDU5lgLmumOosAmeE" },
        { num: 50, name: "E-Commerce", url: "https://chat.whatsapp.com/EmWYtOBHo220weaTp1Whz8" },
        { num: 51, name: "Supermarket", url: "https://chat.whatsapp.com/GPTRJjhpAcxAVUDoWJjRL3" },
        { num: 52, name: "Cuba Store", url: "https://chat.whatsapp.com/F6Yzoj9rkR2085DQYwz8VH" },
        { num: 53, name: "Habana Store", url: "https://chat.whatsapp.com/GUzZQWWbvwKDaosDNnvpJ1" },
        { num: 54, name: "Mercado Online", url: "https://chat.whatsapp.com/LC7ao2WZOuIIXAtHddUE6L" },
        { num: 55, name: "Vende Vende", url: "https://chat.whatsapp.com/BLoyBHI19k01HfizeVJwOO" },
        { num: 56, name: "Compritas", url: "https://chat.whatsapp.com/BUqdqBbb3HA0J9bE3VXtty" },
        { num: 57, name: "Ventas en Cuba", url: "https://chat.whatsapp.com/GZbdLzk1ZvYCu2LLF1gV3s" },
        { num: 58, name: "Compra y Venta Habana", url: "https://chat.whatsapp.com/EG9NCXzoP2U4RyeDWZoxKv" },
        { num: 59, name: "Ventas Revolico Habana", url: "https://chat.whatsapp.com/GxTQd9wrympDyL8ELbY86z" },
        { num: 60, name: "Ventas en WhatsApp", url: "https://chat.whatsapp.com/IAZCo4v93S7Jt8iQiqAL1p" }
    ],
    "Paquete #4 - Todo Habana": [
        { num: 61, name: "Todo Barato | Cuba", url: "https://chat.whatsapp.com/LjyscGGkSM61vAkmu1zgi6" },
        { num: 62, name: "Compra y Vende de To2", url: "https://chat.whatsapp.com/Ja5ow6slO4tItRVi8syMtk" },
        { num: 63, name: "Compra y Venta en Cuba", url: "https://chat.whatsapp.com/HoVX5WF2ObQIwMXTVGZ3AF" },
        { num: 64, name: "Aquí hay de todo Ventas", url: "https://chat.whatsapp.com/LakeEeUi8DFIVqyvEF718r" },
        { num: 65, name: "Revolico en WhatsApp", url: "https://chat.whatsapp.com/DCt8waHZDT3CIFSThA8Vi8" },
        { num: 66, name: "Ventas Libres Cuba", url: "https://chat.whatsapp.com/BPwtlAnQqEgHZDNbMkgkrx" },
        { num: 67, name: "Revolico en Cuba", url: "https://chat.whatsapp.com/CzullqJ4P8r0YBPjcsqBTM" },
        { num: 68, name: "Compra y Venta | La Habana", url: "https://chat.whatsapp.com/CYOKMtTau0w4HttSVX0moR" },
        { num: 69, name: "Habana Ventas Online", url: "https://chat.whatsapp.com/El6nfY2wZYw3XT4BHAnnNS" },
        { num: 70, name: "Todo en La Habana | Ventas", url: "https://chat.whatsapp.com/DsbKmCDvg4aAARcXRLRthi" },
        { num: 72, name: "Timbirichi en WhatsApp", url: "https://chat.whatsapp.com/CF1xRqhNFMOC3hITSAdYZr" },
        { num: 73, name: "Ventas Cuba | Compras", url: "https://chat.whatsapp.com/DiJo2Yj32ag6M9I1sPTbIA" },
        { num: 74, name: "Baratico Habana | Ventas", url: "https://chat.whatsapp.com/Hcag1leLrbsDnVIS4VwyXx" },
        { num: 75, name: "SHOPPING CUBA | VENTAS", url: "https://chat.whatsapp.com/KsXI2QDuiOA51HvxClupZi" },
        { num: 76, name: "Centro Habana | Ventas", url: "https://chat.whatsapp.com/Bi6LuH7ACjM0hfjBwB8VXP" },
        { num: 77, name: "Ventas de to2 | Cuba", url: "https://chat.whatsapp.com/DVVWmYfvg71JJmNMNLOzqF" },
        { num: 78, name: "Revoliqueo Compra y Venta", url: "https://chat.whatsapp.com/GrpPUV6INguABQvQDyOUAg" },
        { num: 79, name: "Vedado | Compra y Venta", url: "https://chat.whatsapp.com/BWDWuJpxdhJ7rBCaLIkmUj" },
        { num: 80, name: "Revolico Online | Habana", url: "https://chat.whatsapp.com/GX8uVpzEx7N30hwSq4lh9u" }
    ],
    "Paquete #5 - Ventas por Municipios": [
        { num: 82, name: "Se Vende en La Habana", url: "https://chat.whatsapp.com/Df5y9ZyryiU5DCdopSkOh2" },
        { num: 83, name: "Ventas Online Habana", url: "https://chat.whatsapp.com/KntfmxnXVl9HiDXyUjY8wg" },
        { num: 84, name: "D´Todo Ventas Cuba", url: "https://chat.whatsapp.com/HhigMzaxKPM4jhuEXobWdr" },
        { num: 85, name: "La Vendedera | Cuba", url: "https://chat.whatsapp.com/IOjZog10AUI9p1jFFQvIZ2" },
        { num: 87, name: "Ofertas en la Habana", url: "https://chat.whatsapp.com/G7gDNJklUrH6zSrXvLZ8WF" },
        { num: 88, name: "Ventas Habana | Gangas", url: "https://chat.whatsapp.com/LGnS9imQkH4KCwsgKlvaCp" },
        { num: 89, name: "CubaGangas | Ventas HOT", url: "https://chat.whatsapp.com/L5UXpwUR8ukLrd0yJXVqcF" },
        { num: 90, name: "RevolicCuba", url: "https://chat.whatsapp.com/BuLArbmwJcDLFV2Ou670de" },
        { num: 91, name: "Cerro | Compra y Venta", url: "https://chat.whatsapp.com/H57y7hiosrXJf27h6ygmTW" },
        { num: 92, name: "10 de Octubre | Compra y Venta", url: "https://chat.whatsapp.com/KlN0Z5epvfY7rS7dwcxZa0" },
        { num: 93, name: "Habana Vieja | Compra y Venta", url: "https://chat.whatsapp.com/D655ZUefkotJIUlnYZcbiM" },
        { num: 94, name: "Regla | Compra y Venta", url: "https://chat.whatsapp.com/KYcz79rQYMXKN2wsAXjJ5T" },
        { num: 95, name: "Playa | Compra y Venta", url: "https://chat.whatsapp.com/ITSLPovyWF71USJA6hLC0h" },
        { num: 96, name: "Plaza | Compra y Venta", url: "https://chat.whatsapp.com/GOjRABPfjhgFKn1l8n6mnQ" },
        { num: 97, name: "La Lisa | Compra y Venta", url: "https://chat.whatsapp.com/BqGZfWPVj0RBOpC6vRJU7z" },
        { num: 98, name: "Marianao | Compra y Venta", url: "https://chat.whatsapp.com/CaOvGj8eUMDBmQWNPixzab" },
        { num: 99, name: "Centro Habana | Compra y Venta", url: "https://chat.whatsapp.com/IL7WCIUWcgFKbjuk2TAH5n" },
        { num: 100, name: "Habana del Este | Compra y Venta", url: "https://chat.whatsapp.com/Gj7sSsl53sFA2NaFZSahuo" }
    ],
    "Paquete #6 - Municipios de Periferia": [
        { num: 103, name: "Cotorro | Compra y Venta", url: "https://chat.whatsapp.com/KpHGQG1g24uHBfEWd7AFec" },
        { num: 104, name: "Arroyo Naranjo | Compra y Venta", url: "https://chat.whatsapp.com/C65VHYgrL96649u8fclgEF" },
        { num: 105, name: "Boyeros | Compra y Venta", url: "https://chat.whatsapp.com/LwARS2fPMMgAZ6uitnTUhv" },
        { num: 106, name: "Merolico", url: "https://chat.whatsapp.com/FhHyQOrMj99H9dU2XVWLal" },
        { num: 107, name: "Porlalivre Ventas", url: "https://chat.whatsapp.com/DgCCO8MSgDV6IxN8HtzoaG" },
        { num: 108, name: "Ventas Revolico", url: "https://chat.whatsapp.com/JRZmZSVcLo4DPujZKewFh6" },
        { num: 109, name: "Timbirichi", url: "https://chat.whatsapp.com/IejxtW4c9EWJxkmLnHsitt" },
        { num: 110, name: "Anuncios-cu Ventas", url: "https://chat.whatsapp.com/GPHh2IimHQrD98xQhVVSKL" },
        { num: 112, name: "Bazar Habana", url: "https://chat.whatsapp.com/ID2PGX8STGHFvJ9S9zkdj2" },
        { num: 113, name: "Ventas de to2 Habana", url: "https://chat.whatsapp.com/GiRkByonIbIIs90ROtFUc6" },
        { num: 114, name: "Ventas al Toque", url: "https://chat.whatsapp.com/KbQ4iMKvwkv9naG0loL0EW" },
        { num: 115, name: "Vende en Cuba", url: "https://chat.whatsapp.com/LKus5j4xkXiEChQufz1iVV" }
    ]
};

function prepareInvites() {
    if (invitations || !sameSession()) return;
    invitations = true;
    for (const [id,path] of [['input-invite-link','vender.html'],['input-direct-invite-link','index.html']]) {
        const link = new URL(path,location.href);
        link.searchParams.set('invitado_por',currentParent.id);
        if(path==='index.html')link.searchParams.set('registro','comercial');
        const input = $(id);
        input.value = link.href;
        getOrGenerateShortLink(currentParent.nombre,link.href).then(short=>{
            if (!sameSession()) return;
            input.value = short;
            if(id==='input-invite-link') replaceAdLink();
        });
    }
    const draft=localData('draft',null);
    if(draft&&typeof draft.text==='string'&&Object.hasOwn(openings,draft.channel)){
        $('channel').value=draft.channel;
        $('tone').selectedIndex=draft.tone;
        $('emoji').checked=!!draft.emoji;
        variant=draft.variant;
        adLink=draft.link;
        $('message').value=draft.text;replaceAdLink();
    }else previewAd();
}
async function copyField(id,message) {
    if (!sameSession()) return;
    const field = $(id);
    if(id==='message'){field.value=adText();resizeAd();rememberAd();}
    if (!field.value) return;
    try { await navigator.clipboard.writeText(field.value); }
    catch {
        field.focus(); field.select();
        try { if (!document.execCommand('copy')) throw Error(); }
        catch { notify('Selecciona el texto y usa Copiar en tu dispositivo.'); return; }
    }
    notify(message);
}
function copiarLinkInvitacion() { copyField('input-invite-link','Página de invitación copiada.'); }
function copiarLinkRegistroDirecto() { copyField('input-direct-invite-link','Registro directo copiado.'); }
function abrirPaginaCaptacion() {
    if (sameSession()) window.open($('input-invite-link').value,'_blank','noopener');
}
$('group-search').oninput = ()=>renderGroups();
$('btn-toggle-grupos-web').onclick = event=>{
    const box = $('container-grupos-web');
    box.hidden = !box.hidden;
    event.currentTarget.setAttribute('aria-expanded',!box.hidden);
    event.currentTarget.textContent = box.hidden?'Ver grupos':'Ocultar grupos';
    if (!box.hidden) renderGroups();
};
function enviarGruposMiWhatsApp() {
    if (!sameSession()) return;
    const groups=Object.entries(whatsappGroupsData).flatMap(([title,rows])=>{
        const chosen=rows.filter(g=>!selectedGroups.size||selectedGroups.has(g.url));
        return chosen.length?['*'+title+'*\n'+chosen.map(g=>g.name+'\n'+g.url).join('\n')]:[];
    }).join('\n\n');
    openWhatsApp(phone(currentParent.telefono),'Mi invitación · '+$('input-invite-link').value+'\n\n'+groups);
}
