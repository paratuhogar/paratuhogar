import {api,esc,copy,css,whatsapp} from './sales-api.mjs';

export const channels={
 estado:'Estados de WhatsApp',grupo:'Grupos de WhatsApp',chat:'Chat de WhatsApp',
 revolico:'Revolico',telegram:'Telegram',facebook:'Grupos de Facebook',instagram:'Instagram',otro:'Otro canal'
};
const origin='https://paratuhogar.org';
const link=slug=>origin+'/?s='+slug;
const usd=value=>Number(value).toLocaleString('es-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD';
const options=obj=>Object.entries(obj).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
export function fields(studio=false){
 return '<label>Canal<select name="channel" required><option value="">'+(studio?'Sin campaña':'Elige dónde vas a publicar')+'</option>'+options(channels)+'</select></label>'+
  '<label>Nombre de la campaña<input name="campaignName" maxlength="54" placeholder="Ej. Freidoras de enero" required></label>'+
  '<small>Usa el mismo nombre en varios canales para comparar resultados. Si repites nombre y canal, se suman los resultados. El nombre es privado. Evita datos personales.</small>';
}
export function readFields(host){
 const channel=host.querySelector('[name=channel]').value;
 const title=host.querySelector('[name=campaignName]').value.trim().replace(/\s+/g,' ');
 if(!channel||!title)throw Error('Elige el canal y escribe un nombre para tu campaña.');
 return {title,channel};
}
export async function register(actor,details,products){
 const items=products.map(p=>p?{id:String(p.id),name:p.nombre}:null);
 const {slugs}=await api('campaign-create',{...details,items},actor);
 if(!Array.isArray(slugs)||slugs.length!==items.length||slugs.some(s=>!/^[a-z0-9]{7}$/.test(s)))throw Error('No pudimos comprobar los enlaces. Inténtalo otra vez.');
 return slugs;
}
// Never copy a pasted ref, phone, tracking parameter or external destination into the new link.
export async function destination(value,products,resolve,path){
 const invalid=()=>Error('Pega un enlace de producto de paratuhogar.org o elige el equipo en la lista.');
 let url;
 try{url=new URL(value.trim())}catch{throw invalid()}
 const valid=u=>u.protocol==='https:'&&['paratuhogar.org','www.paratuhogar.org'].includes(u.host)&&!u.password&&!u.username;
 if(!valid(url))throw invalid();
 if(url.pathname==='/'&&url.searchParams.has('s')){
  const code=url.searchParams.get('s');
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(code))throw invalid();
  url=new URL((await resolve(code)).url);
  if(!valid(url)||url.searchParams.has('s'))throw invalid();
 }
 const found=products.filter(p=>url.pathname==='/'||url.pathname==='/index.html'
   ?url.searchParams.get('search')===p.nombre
   :path(p)===url.pathname.replace(/\/?$/,'/'));
 if(found.length!==1)throw invalid();
 return found[0];
}
function totals(rows){
 const groups=new Map();
 for(const r of rows){
  if(!groups.has(r.channel))groups.set(r.channel,{channel:r.channel,visits:0,orders:0,delivered:0,gain:0});
  const g=groups.get(r.channel);
  for(const key of ['visits','orders','delivered','gain'])g[key]+=Number(r[key]);
 }
 return [...groups.values()].sort((a,b)=>b.gain-a.gain||b.delivered-a.delivered||b.visits-a.visits);
}
export function mount(body,{account,products,active,message}){
 css('campaigns');
 body.innerHTML=`<section class="campaigns">
  <h3>Campañas de venta</h3>
  <p>Descubre dónde te conviene publicar. Crea un enlace distinto para cada canal y comparte el que corresponde.</p>
  <details class="cp-create" open><summary>Crear un enlace</summary>
   <form>
    <label>Destino<select name="destination"><option value="store">Mi tienda completa</option><option value="pick">Elegir un producto</option><option value="url">Pegar un enlace de producto</option></select></label>
    <label hidden>Producto<select name="product" required disabled><option value="">Selecciona el equipo</option></select></label>
    <label hidden>Enlace del producto<input type="url" name="url" placeholder="https://paratuhogar.org/…" required disabled></label>
    <div class="cp-fields">${fields()}</div>
    <button class="primary" type="submit">Crear enlace de campaña</button>
    <small>El enlace llevará tu cuenta. Tú decides cuándo y dónde publicarlo.</small>
   </form>
   <div class="cp-ready" hidden aria-live="polite"></div>
  </details>
  <div class="cp-head"><h3>Comparar resultados</h3><button type="button" data-refresh>Actualizar</button></div>
  <div class="cp-compare">
   <label>Ver por<select name="group"><option value="channel">Canal</option><option value="name">Campaña y canal</option></select></label>
   <label>Visitas de los últimos<select name="days"><option value="7">7 días</option><option selected value="30">30 días</option><option value="90">90 días</option></select></label>
   <label>Campaña<select name="filter"><option value="">Todas</option></select></label>
  </div>
  <div class="cp-report" aria-live="polite"></div>
  <details class="cp-help"><summary>¿Qué significa cada cifra?</summary>
  <p><b>Visitas.</b> Aperturas del enlace con permiso para medir estadísticas. Una persona puede abrirlo varias veces. El canal indica dónde planeaste publicar, aunque reenvíen el enlace.</p>
  <p><b>Pedidos.</b> Compras verificadas desde esas visitas mediante el recibo de la tienda. Una compra con varios proveedores cuenta una vez. Incluye pedidos que después se cancelaron.</p>
  <p><b>Entregados.</b> Pedidos con al menos una parte entregada. Si un pedido cambia de estado, actualiza el informe para ver el resultado.</p>
  <p><b>Ganancia.</b> Tu comisión en USD por las partes entregadas, incluso si ya la cobraste. Consulta el saldo disponible en Mis comisiones.</p>
  <p>El período se cuenta desde la fecha de la visita. Necesitamos permiso, conexión y un recibo verificable en la misma visita, dentro de las primeras 24 horas. Puede faltar una venta si el cliente cambia de dispositivo, cierra la página o hace el pedido por chat. Esto no cambia tus comisiones.</p>
  </details>
  <p><b>En Magic Studio</b> abre Campaña de venta, elige el canal y escribe el nombre antes de preparar las imágenes. Comparte también el enlace del anuncio.</p>
 </section>`;
 const $=s=>body.querySelector(s),form=$('form'),f=form.elements,ready=$('.cp-ready'),report=$('.cp-report');
 const days=$('[name=days]'),group=$('[name=group]'),filter=$('[name=filter]'),refresh=$('[data-refresh]');
 let rows=[],revision=0;
 const choose=()=>{
  for(const [field,mode] of [[f.product,'pick'],[f.url,'url']])field.disabled=field.parentElement.hidden=f.destination.value!==mode;
  if(!f.product.disabled&&f.product.options.length===1)
   for(const p of [...products].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es')))f.product.add(new Option(p.nombre,p.id));
 };
 f.destination.onchange=choose;
 form.oninput=()=>{ready.hidden=true;message('')};
 const buttons=slug=>'<button type="button" data-copy="'+esc(slug)+'">Copiar enlace</button>';
 function render(){
  const data=rows.filter(r=>!filter.value||filter.value===r.title),byChannel=group.value==='channel';
  const display=byChannel?totals(data):data;
  if(!display.length){report.innerHTML='<p class="cp-empty">Aún no hay campañas en este período. Crea tu primer enlace o amplía el período.</p>';return}
  report.innerHTML='<table><thead><tr><th scope="col">'+(byChannel?'Canal':'Campaña')+'</th><th scope="col">Visitas</th><th scope="col">Pedidos</th><th scope="col">Entregados</th><th scope="col">Ganancia</th></tr></thead><tbody>'+
   display.map(r=>`<tr><th scope="row">${byChannel?esc(channels[r.channel]):esc(r.title)+'<small>'+esc(channels[r.channel])+'</small>'}</th>
    <td data-label="Visitas">${Number(r.visits)}</td><td data-label="Pedidos">${Number(r.orders)}</td><td data-label="Entregados">${Number(r.delivered)}</td><td data-label="Ganancia">${usd(r.gain)}</td></tr>`).join('')+
   '</tbody></table><small>Ordenado por ganancia. Solo se incluyen visitas con permiso y pedidos verificados.</small>'+
   '<details><summary>Volver a compartir enlaces</summary><p>Último enlace de cada campaña y canal. Comprueba la disponibilidad antes de publicarlo otra vez.</p>'+
   data.map(r=>'<article><div><b>'+esc(r.title)+'</b><small>'+esc(channels[r.channel])+' · '+esc(r.product||'Tienda completa')+'</small></div>'+buttons(r.slug)+'</article>').join('')+'</details>';
 }
 async function load(){
  const current=++revision;
  refresh.disabled=group.disabled=filter.disabled=true;
  report.textContent='Consultando tus campañas…';
  try{
   const data=await api('campaign-stats',{days:Number(days.value)},account.id);
   if(!active()||current!==revision)return;
   rows=data.rows;
   const previous=filter.value,names=[...new Set(rows.map(r=>r.title))].sort((a,b)=>a.localeCompare(b,'es'));
   filter.replaceChildren(new Option('Todas',''),...names.map(name=>new Option(name,name)));
   if(names.includes(previous))filter.value=previous;
   render();
  }catch{
   if(active()&&current===revision){
    rows=[];filter.replaceChildren(new Option('Todas',''));
    report.textContent='No pudimos consultar los resultados. Comprueba tu conexión y pulsa Actualizar.';
   }
  }finally{
   if(active()&&current===revision){refresh.disabled=false;group.disabled=filter.disabled=!rows.length}
  }
 }
 refresh.onclick=days.onchange=load;
 group.onchange=filter.onchange=render;
 $('.campaigns').onclick=async e=>{
  if(!active())return;
  const slug=e.target.dataset.copy;
  if(slug){await copy(link(slug));if(active())message('Enlace listo para compartir.')}
  if(e.target.dataset.wa)whatsapp(link(e.target.dataset.wa));
 };
 form.onsubmit=async e=>{
  e.preventDefault();
  if(!active()||form.ariaBusy==='true')return;
  form.ariaBusy='true';ready.hidden=true;message('Preparando tu enlace…');
  const controls=[...form.elements].filter(n=>!n.disabled);
  for(const control of controls)control.disabled=true;
  try{
   const details=readFields(form);
   const p=f.destination.value==='url'?await destination(f.url.value,products,s=>PTHShortLinks.resolve(s),p=>getPermanentProductUrl(p)):
    f.destination.value==='pick'?products.find(p=>String(p.id)===f.product.value):null;
   if(!active())return;
   if(p===undefined)throw Error('Elige un equipo disponible.');
   const [slug]=await register(account.id,details,[p]);
   if(!active())return;
   ready.innerHTML='<b>'+esc(channels[details.channel])+' · '+esc(details.title)+'</b><small>'+esc(p?.nombre||'Tienda completa')+'</small><input readonly aria-label="Enlace de campaña" value="'+link(slug)+'"><div class="tools">'+buttons(slug)+'<button type="button" data-wa="'+slug+'">Abrir WhatsApp</button></div><small>Para medir otro canal, cambia el canal y crea otro enlace.</small>';
   ready.hidden=false;message('');ready.scrollIntoView({block:'nearest'});
   filter.value='';load();
  }catch(err){if(active())message(err.message,true)}
  finally{form.ariaBusy='false';for(const control of controls)control.disabled=false}
 };
 load();
}
