import {$,esc,money,api,photo,panel,css,copy,whatsapp,shortStore,shortInvite,thumb,valid} from './sales-api.mjs';
import {quoteEstimate} from './quote-estimate.mjs';
import {offerMessages} from './sales-messages.mjs';
const sellerTabs={store:'Mi tienda',campaigns:'Campañas',reviews:'Testimonios',offers:'Cotizar y compartir',today:'Hoy',stats:'Resultados',invite:'Invitar'};
const layouts={vitrina:'Vitrina',lista:'Lista rápida',destacado:'Destacado',ofertas:'Ofertas',premium:'Premium'};
const tones={azul:'#164883',verde:'#096b56',violeta:'#6142a1',vino:'#983154',grafito:'#324256'};
const reasons=['Error comercial','Decisión del cliente','Precio','Mensajería','Demora','Sin existencias','Sin respuesta','Otra oferta','Duplicado','Otro'];
const people={product:'Testimonio',story:'Historia comercial',portrait:'Foto de perfil'};
const states={approved:'Aprobado',rejected:'Requiere cambios',pending:'En revisión'};
const product=id=>productosRaw.find(p=>String(p.id)===id)||(typeof inventoryRawAdmin!=='undefined'&&inventoryRawAdmin?.find(p=>String(p.id)===id));
const button=(key,label,cls='')=>'<button type="button" class="'+cls+'" data-do="'+esc(key)+'">'+esc(label)+'</button>';
const options=(items,current)=>Object.entries(items).map(([key,v])=>'<option value="'+esc(key)+'" '+(String(key)===String(current)?'selected':'')+'>'+esc(v)+'</option>').join('');
const opts=list=>Object.fromEntries(list.map(k=>[k,k]));
const bold=(s,note='')=>'<h3>'+esc(s)+'</h3>'+(note?'<p>'+esc(note)+'</p>':'');
const line=(title,sub,body='')=>'<article><div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div>'+body+'</article>';
function offersMarkup(all,draft,sets){
  const categories=[...new Set(all.map(p=>p.categoria))];
  return bold('Cotizaciones y colecciones','Elige equipos para una selección de tu tienda o un pedido preparado. Solo tu cliente puede confirmar la compra.')+
   '<form><div class="tools"><select aria-label="Tipo de enlace" name="type"><option value="quote">Cotización</option><option value="collection">Colección</option></select><input name="title" aria-label="Título" required maxlength="62" value="Mi selección"></div>'+
   '<div class="tools"><input name="term" type="search" placeholder="Buscar equipo" aria-label="Buscar equipo"><select aria-label="Filtrar categoría" name="cat">'+options({'':'Todas las categorías',...opts(categories)})+'</select></div>'+
   '<div class="tools">'+button('budget','Menos de $100')+button('picks','Recomendados')+(draft.length?button('cart','Usar mi carrito'):'')+button('clear','Limpiar')+'</div><div class="sh-pick"></div>'+
   '<div class="delivery"><p>Mensajería estimada · Opcional</p><div class="tools"><select name="area" aria-label="Municipio"></select><select name="place" aria-label="Reparto"></select></div><label class="check"><input type="checkbox" name="includeZone"> Incluir la zona en el enlace. Quien lo tenga podrá verla.</label></div>'+
   '<p id="set-total"></p><small>Al crear una cotización tendrás un recordatorio para mañana en Mis oportunidades. Puedes cambiarlo o quitarlo en Recordar.</small><div class="tools"><button type="submit" class="primary">Crear enlace</button>'+button('studio','Diseñar en Magic Studio')+'</div></form>'+
   '<div id="set-link"></div>'+bold('Mis enlaces','Al retirar un enlace, la selección deja de estar disponible.')+
   sets.map(s=>line(s.title,(s.kind==='quote'?'Cotización':'Colección')+' · '+s.items.length+' equipos','<div class="tools">'+button('share:'+s.id,'Compartir')+(s.kind==='quote'?button('duplicate:'+s.id,'Duplicar')+button('remind:'+s.id,'Recordar'):'')+button('drop:'+s.id,'Retirar')+'</div>')).join('');
}
function pickMarkup(p,count,quote,photo=thumb(p)){
    const id=esc(p.id);
    return '<div class="tools"><button type="button" data-do="pick:'+id+'" aria-pressed="'+!!count+'"><img alt="" loading="lazy" src="'+photo+'"><span>'+esc(p.nombre)+' · '+money(p.precio)+'</span><b>'+(count?'✓':'＋')+'</b></button>'+
     (count&&quote?'<input type="number" aria-label="Cantidad de '+esc(p.nombre)+'" data-qty="'+id+'" min="1" max="20" required value="'+count+'">':'')+'</div>';
}
// Same form and catalogue as the sales panel. No session requests, links or submit handlers.
export function practiceOffers(){
 css();
 const items=productosRaw.filter(valid).slice(0,3);
 const box=document.createElement('dialog');
 box.className='sh';box.inert=true;
 box.innerHTML='<header><h2>Mi tienda y ventas</h2></header><nav>'+
  Object.entries(sellerTabs).map(([k,v])=>button('tab-'+k,v,k==='offers'?'selected':'')).join('')+
  '</nav><main>'+offersMarkup(items,[],[])+'</main>';
 $('.sh-pick',box).innerHTML=items.map(p=>pickMarkup(p,0,true,'/icons/product-placeholder.svg')).join('');
 $('form',box).onsubmit=e=>e.preventDefault();
 return box;
}
let live;
export async function open(initial='store',orderId){
 if(live?.open)return;
 const account=window.currentUserData,actor=window.PTHSecureData?.accountId(),session=window.PTHSecureData?.token();
 if(!session||!actor||account?.id!==actor){alert('Vuelve a iniciar sesión.');return}
 const preferredTV=initial==='sala'?orderId:null;
 if(preferredTV)orderId=null;
 const recordingReason=initial==='reason';
 if(recordingReason&&(!orderId||account.parent_id||!['admin','superadmin'].includes(account.rol)))return;
 const title=recordingReason?'Motivo de cancelación':'Mi tienda y ventas';
 const box=live=panel(title);
 box.innerHTML='<header><h2>'+esc(title)+'</h2><button aria-label="Cerrar">✕</button></header><nav></nav><main></main><footer role="status"></footer>';
 const body=$('main',box),nav=$('nav',box),status=$('footer',box);
 $('header button',box).onclick=()=>box.close();
 let daily=null,replay=null;
 let page=initial,me,original,design,adminData,revision=0,busy=false;
 const context=()=>box.open&&PTHSecureData.accountId()===actor&&PTHSecureData.token()===session;
 function end(){if(!context())box.close()}
 window.addEventListener('pth:session-changed',end);
 window.addEventListener('storage',end);
 box.addEventListener('close',()=>{window.removeEventListener('storage',end);window.removeEventListener('pth:session-changed',end)});
 const send=(op,data={})=>{if(!context())throw Error('La sesión cambió.');return api(op,data,actor).then(result=>{
  if(context()&&(op==='follow'||op==='drop'||op==='set'&&data.kind==='quote'))window.dispatchEvent(new Event('pth:quotes-updated'));
  return result
 })};
 const available=()=>productosRaw.filter(valid);
 const close=$('header button',box);
 if(!recordingReason&&initial!=='admin'){
  close.insertAdjacentHTML('beforebegin',button('tab-sala','Vende en 3D','tv-tools'));
  close.previousElementSibling.onclick=()=>run(()=>{orderId=null;return go('sala')});
 }
 async function copyStore(){
  const url=await shortStore(account);
  if(!context())return;
  await copy(url);mark('link');message('Enlace corto preparado.');
 }
 const message=(msg,error=false)=>{
  status.textContent=msg;status.classList.toggle('warn',error);
  if(!error||initial==='admin')return;
  const help={offers:['cotizar',2,'Revisar la selección'],store:['tienda',1,'Configurar mi tienda'],today:['seguimiento',3,'Revisar recordatorios']}[page];
  if(help)window.sellerGuideTip?.(status,...help);
 };
 async function run(work){
  if(busy||!context())return;
  busy=true;box.setAttribute('aria-busy','true');message('');
  try{await work()}catch(err){message(err.message||'No se pudo realizar la acción.',true)}
  finally{busy=false;box.removeAttribute('aria-busy');end()}
 }
 function go(where){page=where;return display()}
 async function display(){
  if(!context())return;
  const tabs=initial==='admin'?{admin:'Revisión'}:{...sellerTabs,...(me.admin?{admin:'Revisión'}:{})};
  nav.innerHTML=Object.entries(tabs).map(([k,v])=>button('tab-'+k,v,page===k?'selected':'')).join('');
  $('nav .selected',box)?.scrollIntoView({block:'nearest',inline:'nearest'});
  body.replaceChildren();body.onsubmit=body.onclick=body.onchange=body.oninput=null;
  $('header .tv-tools',box)?.setAttribute('aria-pressed',String(page==='sala'));
  const ticket=++revision;
  if(page==='campaigns'){
   body.scrollTop=0;
   const {mount}=await import('./campaigns.mjs');
   const active=()=>context()&&revision===ticket;
   if(active())mount(body,{account,products:available(),active,message});
   return;
  }
  if(page==='sala'){
   body.scrollTop=0;
   const {mount}=await import('./sala-sales.mjs?v=gestor1');
   const active=()=>context()&&revision===ticket;
   if(active())mount(body,{account,client:supabaseClient,products:available(),active,preferred:preferredTV});
   return;
  }
  const f={store,admin,reviews,today,stats,invite,offers}[page]||store;
  if(page==='today'||page==='stats'){
   try{daily=await send('daily')}catch{daily=null}
   if(!context()||revision!==ticket)return;
  }
  body.scrollTop=0;
  return f();
 }
 nav.onclick=e=>{const key=e.target.closest('button')?.dataset.do;if(key)run(()=>{orderId=null;return go(key.slice(4))})};
 async function reload(tab=page){
  message('Cargando tu tienda…');
  const data=await send('mine');if(!context())return;
  message('');
  me=data;
  original=me.settings||{theme:'vitrina',color:'azul',intro:'',picks:[],categories:[],group:'',channel:''};
  design=structuredClone(original);
  page=tab;await display();
 }
 function use(actions){
  body.onclick=e=>{
   const b=e.target.closest('[data-do]');if(!b||!body.contains(b))return;
   const [name,key]=b.dataset.do.split(':');
   if(actions[name])run(()=>actions[name](key,b));
  };
 }
 function form(save){body.onsubmit=e=>{e.preventDefault();run(()=>save(e.target))}}
 function mark(step){try{localStorage.setItem('pth_sales_'+actor+'_'+step,'1')}catch{}}
 function studio(ids,automatic=false){
  const url=new URL('/studio.html',location.origin);
  ids.forEach(id=>url.searchParams.append('equipo',id));
  if(automatic&&ids.length){
   try{
    const key=crypto.randomUUID();
    localStorage.setItem('pth_daily_'+actor,JSON.stringify({key,at:Date.now(),ids:ids.map(String)}));
    url.searchParams.set('hoy',key);
   }catch{message('Selecciona Preparar en Magic Studio.')}
  }
  window.open(url.href,'_blank','noopener,noreferrer');
 }
 function aftercare(){box.close();openAftercare()}
 function store(){
  const cats=[...new Set(available().map(p=>p.categoria).filter(Boolean))];
  body.innerHTML='<form class="sh-design"><div><h3>Personaliza tu enlace</h3><p>Tu logo y el nombre Para Tu Hogar siempre estarán visibles.</p><div class="sh-themes">'+Object.entries(layouts).map(([k,v])=>button('layout:'+k,v)).join('')+'</div>'+
   '<div class="sh-inks">'+Object.entries(tones).map(([k,v])=>'<button type="button" data-do="tone:'+k+'" aria-label="'+k+'" style="background:'+v+'"></button>').join('')+'</div>'+
   '<label>Bienvenida<input name="intro" maxlength="108" placeholder="¿En qué te puedo ayudar hoy?" value="'+esc(design.intro)+'"></label>'+
   '<details><summary>Grupo, canal y foto</summary><p>Solo añade enlaces que quieras mostrar públicamente.</p>'+
   '<label>Grupo de WhatsApp<input name="group" type="url" value="'+esc(design.group)+'" placeholder="https://chat.whatsapp.com/…"></label>'+
   '<label>Canal de WhatsApp<input name="channel" type="url" value="'+esc(design.channel)+'" placeholder="https://whatsapp.com/channel/…"></label>'+button('portrait','Enviar foto a revisión')+'</details>'+
   '<details><summary>Categorías prioritarias · hasta 4</summary>'+cats.map(c=>'<label class="check"><input type="checkbox" name="cat" value="'+esc(c)+'" '+(design.categories.includes(c)?'checked':'')+'>'+esc(c)+'</label>').join('')+'</details></div>'+
   '<div class="preview"></div><div class="wide">'+bold('Mis recomendados','Elige hasta seis. El primero será el protagonista de Destacado.')+
   '<input type="search" name="search" aria-label="Buscar mis recomendados" placeholder="Buscar equipo"><div class="sh-pick"></div></div>'+
   '<div class="wide tools"><button class="primary" type="submit">Guardar diseño</button>'+button('view','Ver como cliente')+(account.parent_id||window.isAdmin?'':button('team','Ver como mi equipo'))+button('link','Copiar enlace')+button('aftercare','Posventa')+'</div></form>';
  function preview(){
   for(const b of body.querySelectorAll('[data-do^="layout:"],[data-do^="tone:"]'))b.setAttribute('aria-pressed',[design.theme,design.color].includes(b.dataset.do.split(':')[1]));
   const pane=$('.preview',body);pane.dataset.theme=design.theme;pane.style.setProperty('--accent',tones[design.color]);
   const top=design.picks.map(product).filter(valid);
   const list=top.concat(available().filter(p=>!top.includes(p)).sort((a,b)=>{
    const rank=p=>design.categories.includes(p.categoria)?design.categories.indexOf(p.categoria):design.theme==='ofertas'&&p.precio<100?9:10;
    return rank(a)-rank(b);
   })).slice(0,design.theme==='destacado'?3:2);
   pane.innerHTML='<small>Vista previa · '+layouts[design.theme]+'</small><div class="brand"><img src="/assets/icon-logo-96.webp" alt="">Para Tu Hogar</div><b>'+esc(PTHAffiliate.publicName(account))+' · Tu comercial</b><p>'+esc(design.intro||'Pago al recibir')+'</p><div class="sh-samples">'+list.map(p=>'<div><img src="'+thumb(p)+'" alt=""><b>'+esc(p.nombre)+'</b><strong>'+money(p.precio)+'</strong></div>').join('')+'</div>';
   for(const b of body.querySelectorAll('[data-do^="pick:"]')){
    const i=design.picks.indexOf(b.dataset.do.slice(5));b.setAttribute('aria-pressed',i>=0);b.lastChild.textContent=i>=0?'✓ '+(i+1):'＋';
   }
  }
  function list(){
   const matches=window.PTHCatalogSearch.match($('[name=search]',body).value);
   $('.sh-pick',body).innerHTML=available().filter(matches).map(p=>'<button type="button" data-do="pick:'+esc(p.id)+'"><img loading="lazy" alt="" src="'+thumb(p)+'"><span>'+esc(p.nombre)+'</span><b>＋</b></button>').join('');
   preview();
  }
  design.picks=design.picks.filter(id=>valid(product(id)));
  list();
  body.oninput=e=>{
   const f=e.target;
   if(f.name==='search'){list();return}
   if(f.name==='cat'){
    const checked=[...body.querySelectorAll('[name=cat]:checked')];if(checked.length>4){f.checked=false;message('Elige hasta cuatro categorías.',true);return}
    design.categories=checked.map(n=>n.value);
   }else if(['intro','channel','group'].includes(f.name))design[f.name]=f.value.trim();
   preview();
  };
  use({aftercare,layout:k=>{design.theme=k;preview()},tone:k=>{design.color=k;preview()},
   pick:id=>{if(design.picks.includes(id))design.picks=design.picks.filter(k=>k!==id);
    else if(design.picks.length<6)design.picks.push(id);else message('Ya tienes seis. Quita uno para añadir otro.',true);preview()},
   portrait:()=>editor('portrait'),view:()=>openGestorClientView(),team:()=>openTeamPreview(),
   link:copyStore});
  form(async()=>{await send('save',{settings:design});await reload();message('Diseño guardado en tu cuenta. Pulsa Ver como cliente para comprobarlo.')});
 }
 function verified(){
  return me.orders.map(r=>({...r,p:product(r.product),order:myOrdersData.find(o=>String(o.id)===r.order_key)}));
 }
 function reviews(){
  const list=verified();
  if(orderId&&list.some(r=>r.order_key===orderId)){const selected=orderId;orderId=null;return editor('product',selected)}
  body.innerHTML=bold('Experiencias de tus clientes','Solo se aceptan pedidos entregados. Pide permiso antes de publicar.')+
   '<div class="tools">'+button('aftercare','Posventa')+(list.length?button('add','＋ Añadir testimonio','primary')+button('ask','Solicitar opinión'):'<p>Cuando tengas una entrega que coincida con el catálogo podrás añadir una opinión.</p>')+'</div>'+
   me.reviews.map(r=>line(people[r.kind]+' · '+states[r.status],[r.alias,r.quote,r.note].filter(Boolean).join(' · '),
   '<div class="tools">'+(r.share&&r.status==='approved'?button('card:'+r.id,'Crear tarjeta'):'')+button('withdraw:'+r.id,'Retirar')+'</div>')).join('');
  use({aftercare,add:()=>editor('product'),ask:()=>editor('product',null,true),withdraw:async id=>{
   if(!confirm('¿Retirar la publicación y su imagen?'))return;await send('withdraw',{id});await reload();message('Publicación retirada.')
  },card:async id=>cards('review',me.reviews.find(r=>r.id===id))});
 }
 function editor(kind,order,ask=false){
  const rows=verified(),testimonial=kind==='product',portrait=kind==='portrait';
  const select=rows.map(({p,order:o,order_key:k,product},i)=>'<option value="'+i+'" '+(order===k?'selected':'')+'>'+esc((o?.cliente?.split(' ')[0]||'Pedido')+' · '+(o?.orden_dia||k.slice(-6))+' · '+(p?.nombre||o?.producto||product))+'</option>').join('');
  body.innerHTML=button('back','← Volver')+bold(ask?'Pedir una opinión':people[kind])+'<form>'+
   (testimonial?'<label>Pedido entregado *<select name="delivery">'+select+'</select></label>':'')+
   (ask?'<label>Mensaje para revisar<textarea name="text" rows="6"></textarea></label><button class="primary">Preparar en WhatsApp</button>':
    '<label>Nombre público o iniciales *<input name="alias" maxlength="32" required placeholder="Ej. L. M." value="'+(testimonial?'':esc(PTHAffiliate.publicName(account)))+'"></label>'+
    (!portrait?'<label>'+(testimonial?'Palabras del cliente':'Tu experiencia como comercial')+' *<textarea name="quote" minlength="8" maxlength="360" rows="4" required></textarea></label>':'')+
    '<label>Foto o captura '+(portrait?'*':'opcional')+'<input name="file" type="file" '+(portrait?'required':'')+' accept="image/jpeg,image/png,image/webp"></label>'+
    '<div class="mask"></div><p>Oculta nombres completos, teléfonos, direcciones, rostros y números de pedido antes de enviarla.</p>'+
    '<label class="check"><input type="checkbox" name="permission" required>'+(testimonial?'El cliente autorizó el texto y las imágenes en mi tienda.':portrait?'Autorizo esta foto en mi tienda.':'Autorizo mi historia en la página de captación.')+'</label>'+
    (testimonial?'<label class="check"><input type="checkbox" name="main">También autorizó la tienda principal.</label><label class="check"><input type="checkbox" name="share">También autorizó compartir su frase y nombre público en redes.</label>':'')+
    '<button class="primary" type="submit">Enviar a revisión</button>')+'</form>';
  use({back:()=>go(page)});
  const f=$('form',body),fields=f.elements;
  const selected=()=>rows[+fields.delivery.value];
  if(ask){
   fields.delivery.onchange=()=>{const r=selected();fields.text.value='¡Hola! ¿Cómo te fue con '+(r.p?.nombre||'tu compra')+'? Si quieres, puedes enviarme una opinión o foto. ¿Me autorizas a mostrarla en mi tienda sin datos personales? Indícame por separado si también puedo publicarla en Para Tu Hogar o compartir la frase en redes. Es totalmente opcional.'};
   fields.delivery.onchange();
   form(()=>{const phone=selected().order?.telefono;if(!phone)throw Error('Busca el teléfono en Mis pedidos.');
    if(/gestor|comisi[oó]n/i.test(fields.text.value))throw Error('Quita los términos internos del mensaje.');
    if(typeof commissionAccount!=='undefined'&&commissionAccount?.aftercare?.paused(selected().order_key))throw Error('Revisa la incidencia o la exclusión en Posventa antes de pedir una opinión.');
    if(window.PTHFollowups?.excluded?.(phone))throw Error('Este cliente pidió no recibir mensajes.');
    whatsapp(fields.text.value,phone)});
   return;
  }
  let image;
  fields.file.onchange=()=>run(async()=>{image=null;$('.mask',f).replaceChildren();const file=fields.file.files[0];if(file)image=await (await import('./sales-art.mjs')).mask(file,$('.mask',f))});
  form(async()=>{
   if(fields.file.files[0]&&!image)throw Error('Espera a que se cargue la imagen.');
   const r=testimonial?selected():{};
   await send('review',{kind,order:r.order_key,product:r.product,alias:fields.alias.value,quote:fields.quote?.value||'',permission:fields.permission.checked,main:fields.main?.checked||kind==='story',share:!!fields.share?.checked,file:image?.()});
   await reload('reviews');message('En revisión. Nada será público hasta que se apruebe.');
  });
 } async function offers(){
  const chosen=new Map(),all=available();
  const draft=cart.filter(c=>valid(product(String(c.id))));
  body.innerHTML=offersMarkup(all,draft,me.sets);
  const f=$('form',body).elements,holder=$('.sh-pick',body);
  const lines=()=>[...chosen].map(([id,qty])=>({...product(id),qty}));
  const estimate=()=>quoteEstimate(lines(),{municipio:f.area.value,localidad:f.place.value},tarifasMensajeria);
  function total(){
   const q=f.type.value==='quote';
   const pickup=lines().some(PTHCheckoutForm.requiresPickup),free=chosen.size&&lines().every(PTHCheckoutForm.freeDelivery);
   $('.delivery',body).hidden=!q||pickup||free;
   const {equipment,shipping,total}=estimate();
   $('#set-total',body).textContent=chosen.size+' de 24 equipos'+(q?' · '+money(equipment)+(pickup?' · Solo recogida en almacén':free?' · Envío ordinario gratis':f.place.value&&shipping!==null&&total!==null?' + '+money(shipping)+' de envío · Total estimado '+money(total):' · Mensajería por confirmar'):'');
  }
  function render(){
   const matches=window.PTHCatalogSearch.match(f.term.value);
   const order=all.slice().sort((a,b)=>Number(chosen.has(String(b.id)))-Number(chosen.has(String(a.id))));
   holder.innerHTML=order.filter(p=>(!f.cat.value||p.categoria===f.cat.value)&&matches(p)).map(p=>{
    return pickMarkup(p,chosen.get(String(p.id)),f.type.value==='quote');
   }).join('');total();
  }
  function populate(list){
   chosen.clear();for(const p of list.slice(0,24))chosen.set(String(p.id),Math.min(20,p.qty||1));f.term.value=f.cat.value='';render();
  }
  async function present(s,shipping=null){
   if(!context()||!s)return;
   const host=$('#set-link',body);
   host.textContent='Preparando el enlace corto…';
   host.scrollIntoView({block:'nearest'});
   let url;
   try{
    url=await shortStore(account,{seleccion:s.id});
   }catch{
    if(!context()||!host.isConnected)return;
    host.innerHTML='<p role="alert">Tu selección está guardada. No se pudo generar el enlace corto. Comprueba la conexión.</p><button type="button">Reintentar enlace</button>';
    $('button',host).onclick=()=>run(()=>present(s,shipping));
    host.scrollIntoView({block:'nearest'});return;
   }
   if(!context()||!host.isConnected)return;
   if(s.delivery_zone){
    await rates;
    if(!context()||!host.isConnected)return;
    const rows=s.items.map(({id,qty})=>({...product(id),qty}));
    shipping=quoteEstimate(rows,s.delivery_zone,tarifasMensajeria).shipping;
   }
   const drafts=offerMessages(s,product,url,shipping);
   const formats={short:'Mensaje corto',detailed:'Mensaje detallado',link:'Solo enlace'};
   host.innerHTML=bold('Compartir por WhatsApp')+
    '<div class="sh-formats" role="group" aria-label="Formato del mensaje">'+Object.entries(formats).map(([key,label])=>'<button type="button" data-format="'+key+'">'+label+'</button>').join('')+'</div>'+
    '<label><span></span><textarea></textarea></label><div class="tools"><button class="send primary">WhatsApp</button><button class="copy-text">Copiar mensaje</button><button class="copy">Copiar enlace</button></div>';
   const field=$('textarea',host),buttons=host.querySelectorAll('[data-format]');
   let current;
   function select(key){
    if(current&&current!=='link')drafts[current]=field.value;
    current=key;
    for(const b of buttons){
     const active=b.dataset.format===key;
     b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));
    }
    const only=key==='link';
    $('label span',host).textContent=only?'Enlace corto':'Texto editable para el cliente';
    field.readOnly=only;field.rows=only?2:14;field.value=drafts[key];field.scrollTop=0;
    $('.copy-text',host).hidden=only;
   }
   for(const b of buttons)b.onclick=()=>select(b.dataset.format);
   select(s.kind==='quote'?'detailed':'short');
   function text(){
    const value=field.value.trim();
    if(!value)throw Error('Escribe un mensaje antes de compartir.');
    return value;
   }
   $('.send',host).onclick=()=>run(()=>whatsapp(text()));
   $('.copy-text',host).onclick=()=>run(async()=>{await copy(text());message('Mensaje preparado.')});
   $('.copy',host).onclick=()=>run(async()=>{await copy(url);message('Enlace preparado.')});
   host.scrollIntoView({block:'start'});
  }
  function zones(){
   f.area.innerHTML=options({'':'Municipio',...opts(Object.keys(tarifasMensajeria||{}).sort())});
   f.area.onchange=()=>{f.place.innerHTML=options({'':'Reparto',...opts(Object.keys(tarifasMensajeria?.[f.area.value]||{}).sort())});total()};
   f.area.onchange();f.place.onchange=total;
  }
  zones();
  const rates=Object.keys(tarifasMensajeria||{}).length?Promise.resolve():loadTarifasMensajeria().then(()=>{if(holder.isConnected)zones()}).catch(()=>{});
  if(orderId){
   replay=me.sets.find(s=>s.kind==='quote'&&s.id===orderId);
   orderId=null;
   if(!replay)message('Esta cotización ya no está disponible.',true);
  }
  if(replay){const offered=replay;replay=null;await present(offered)}
  f.term.oninput=f.cat.onchange=f.type.onchange=render;
  holder.oninput=e=>{if(e.target.dataset.qty){chosen.set(e.target.dataset.qty,Number(e.target.value));total()}};
  render();
  use({pick:id=>{if(chosen.has(id))chosen.delete(id);else if(chosen.size<24)chosen.set(id,1);else throw Error('Elige hasta 24 equipos.');render()},
   cart:()=>populate(draft),picks:()=>populate(original.picks.map(product).filter(valid)),budget:()=>{f.title.value='Equipos por menos de $100';f.type.value='collection';populate(all.filter(p=>p.precio<100))},clear:()=>populate([]),
   studio:()=>{if(!chosen.size)throw Error('Selecciona al menos un equipo.');studio([...chosen.keys()])},
   duplicate:async id=>{
    const s=me.sets.find(x=>x.id===id&&x.kind==='quote');
    if(!s||chosen.size&&!confirm('¿Reemplazar la selección en preparación?'))return;
    await rates;
    if(!context()||!holder.isConnected)return;
    const rows=s.items.map(({id,qty})=>({...all.find(p=>String(p.id)===id),qty})).filter(valid);
    if(!rows.length)throw Error('Ya no quedan equipos disponibles en esta propuesta.');
    if(rows.length<s.items.length&&!confirm('Hay equipos agotados. ¿Duplicar solo los disponibles?'))return;
    f.type.value='quote';f.title.value=s.title;
    f.area.value=s.delivery_zone?.municipio||'';f.area.onchange();
    f.place.value=s.delivery_zone?.localidad||'';f.includeZone.checked=!!f.place.value;
    populate(rows);$('#set-link',body).replaceChildren();f.title.focus();
    message('Copia editable. Revisa los precios y la zona antes de crear otro enlace.');
   },
   remind:id=>reminder(id),
   share:id=>present(me.sets.find(s=>s.id===id)),
   drop:async id=>{if(confirm('¿Retirar este enlace?')){await send('drop',{id});await reload()}}});
  form(async()=>{
   if(!chosen.size)throw Error('Selecciona al menos un equipo.');
   if(f.type.value==='quote'&&new Set(lines().map(p=>PTHCheckoutForm.isWholesale(p))).size>1)throw Error('Separa los equipos mayoristas para esta cotización.');
   if(f.includeZone.checked&&!$('.delivery',body).hidden&&(!f.area.value||!f.place.value)){
    throw Error('Selecciona municipio y reparto o desmarca Incluir la zona.');
   }
   const set={kind:f.type.value,title:f.title.value.trim(),items:[...chosen].map(([id,qty])=>({id,qty}))};
   const withZone=set.kind==='quote'&&!$('.delivery',body).hidden&&f.area.value&&f.place.value;
   if(withZone&&f.includeZone.checked)set.delivery_zone={municipio:f.area.value,localidad:f.place.value};
   const shipping=withZone?estimate().shipping:null;
   const {id}=await send('set',set);await reload('offers');await present({...set,id},shipping);
  });
 }
 function requests(data){
  return data.map(x=>{
   const p=product(x.product);return line(x.request,(x.product?(valid(p)?'Volvió a estar disponible · ':'Revisar existencias · '):'Solicitud · ')+new Date(x.permission_at).toLocaleDateString('es')+' · +'+x.phone,
    '<div class="tools">'+button('reply:'+x.id,'Responder')+button('done:'+x.id,'Cerrar y borrar')+'</div>');
  }).join('');
 }
 function replies(rows){return {
  reply:id=>{
   const r=rows.find(x=>x.id===id),p=product(r.product);
   if(window.PTHFollowups?.excluded?.(r.phone))throw Error('Este cliente pidió no recibir mensajes.');
   const text=prompt('Revisa el mensaje para el cliente','Hola, recibí tu consulta sobre '+r.request+'. '+(valid(p)?'Está disponible por '+money(p.precio)+'. ¿Te confirmo el envío?':'¿Te ayudo a buscar opciones?'));
   if(text?.trim())whatsapp(text,r.phone)
  },
  done:async id=>{if(confirm('¿Cerrar y borrar esta solicitud?')){await send('done',{id});await reload()}}
 }}
 function recommendations(){
  const all=available(),recent=all.filter(p=>isRecentCatalogProduct(p)),best=all.slice().sort((a,b)=>b.comision-a.comision);
  const popular=all.map(p=>({p,n:myOrdersData.filter(o=>o.estado==='Entregado'&&Date.now()-Date.parse(o.fecha)<30*864e5&&o.producto?.includes(p.nombre+' [USD]')).length})).filter(r=>r.n).sort((a,b)=>b.n-a.n);
  const changes=[...(daily?.changes||[]).map(r=>r.id),...(window.PTHFollowups?.catalogChanges?.()||[])];
  const unique=new Map();
  function group(values,label,n=2){for(const p of values){if(!valid(p)||unique.has(p.id))continue;unique.set(p.id,{p,label});if(!--n)break}}
  const history=new Map();
  for(const sale of me.orders)history.set(sale.product,(history.get(sale.product)||0)+1);
  group([...history].sort((a,b)=>b[1]-a[1]).map(([k])=>product(k)),'Según tus entregas anteriores',2);
  group(popular.map(r=>r.p),'Con más entregas tuyas en 30 días',2);
  group(changes.map(product),'Bajó de precio o volvió al catálogo');
  group(recent,'Novedad');group(best,'Mayor comisión',3);
  return [...unique.values()].slice(0,5);
 }
 async function cards(kind,review){
  const art=await import('./sales-art.mjs');
  if(!context())return;
  const products=kind==='daily'?recommendations().map(i=>i.p):[];
  if(review){
   review=(await send('mine')).reviews.find(r=>r.id===review.id&&r.status==='approved'&&r.share);
   if(!review&&kind==='review')throw Error('Este testimonio ya no está autorizado para redes.');
   if(review&&product(review.product)&&!products.includes(product(review.product)))products.push(product(review.product));
  }
  await art.gallery({kind,review,account,products,context,mark});
 }
 async function reminder(id){
  const s=me.sets.find(s=>s.id===id&&s.kind==='quote');
  if(!s)return;
  daily=await send('daily');if(!context())return;
  const date=daily.due?.[id]||new Date(Date.parse(daily.today)+86400000).toISOString().slice(0,10);
  body.innerHTML=bold('Recordar cotización',s.title)+'<form><label>Fecha del aviso en Hoy<input type="date" name="due" required value="'+esc(date)+'"></label><div class="tools"><button class="primary">Guardar recordatorio</button>'+
   (daily.due?.[id]?button('clear','Marcar como atendida'):'')+button('back','Volver')+'</div></form>';
  const save=async due=>{await send('follow',{id,due});await go('today');message(due?'Recordatorio guardado en Hoy.':'Seguimiento completado.')};
  form(f=>save(f.elements.due.value));use({clear:()=>save(null),back:()=>go(page)});
 }
 function briefing(hot,todo){
  const name=String(account.nombre||'').trim().split(/\s+/)[0];
  const hour=Number(new Date().toLocaleString('en-GB',{hour:'2-digit',timeZone:'America/Havana',hourCycle:'h23'}));
  const hello=hour<12?'Buenos días':hour<19?'Buenas tardes':'Buenas noches';
  const changed=kind=>(daily?.changes||[]).filter(c=>c.kind===kind&&valid(product(c.id)));
  const due=me.sets.filter(s=>daily?.due?.[s.id]).sort((a,b)=>daily.due[a.id].localeCompare(daily.due[b.id]));
  const pending=due.filter(s=>daily.due[s.id]<=daily.today);
  const verified=commissionAccount?.ordersReady&&commissionPayoutDetailsLoaded&&commissionAccount.id===actor;
  const totals=verified?getCommissionCenterData():null;
  const metric=(n,title)=>'<div><strong>'+esc(n)+'</strong><span>'+esc(title)+'</span></div>';
  const today=daily?.today;
  const monday=today&&new Date(Date.parse(today)-((new Date(today).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);
  const earned=from=>totals?.delivered.reduce((sum,o)=>{
   const date=new Date(o.fecha_entrega||o.fecha);
   const d=Number.isFinite(+date)?date.toLocaleDateString('sv-SE',{timeZone:'America/Havana'}):'';
   return sum+(d>=from&&d<=today?getOrderCommission(o):0);
  },0);
  const goal=(key,title,from)=>{
   const value=daily.goals?.[key]||0,n=earned(from);
   return '<label>'+title+' · USD<input name="'+key+'" type="number" min="0" max="1000000" step="1" value="'+value+'"></label>'+
    (n!=null&&value?'<progress max="'+value+'" value="'+Math.min(value,n)+'"></progress><small>'+money(n)+' de '+money(value)+'</small>':'');
  };
  return '<section class="sh-brief">'+bold(hello+(name?', '+name:'')+' 👋','Tu día de ventas · Hora de Cuba')+
   '<div class="sh-metrics">'+metric(daily?changed('reposicion').length:'—','Volvieron hoy')+metric(hot.length,'Para publicar')+metric(todo.today+todo.overdue,'Seguimientos')+
   metric(daily?changed('precio').length:'—','Bajaron de precio')+metric(pending.length,'Cotizaciones por revisar')+
   metric(totals?money(totals.pendingTotal):'—','Comisiones pendientes')+'</div>'+
   (hot.length?button('prepare','Preparar mis publicaciones de hoy','primary')+'<small>Magic Studio preparará una tarjeta por equipo con tu estilo guardado y tu enlace. Tú decides qué compartir.</small>':'')+'</section>'+
   (!daily?button('retry','Reintentar el resumen de hoy'):due.map(s=>line(s.title,(daily.due[s.id]<=today?'Revisar · ':'Próxima · ')+daily.due[s.id],button('remind:'+s.id,'Seguimiento')+button('repeat:'+s.id,'Ver cotización'))).join('')+
    '<details><summary>Mis metas de comisiones</summary><form>'+goal('week','Semana desde el lunes',monday)+goal('month','Mes en curso',today.slice(0,7)+'01')+
    '<small>Comisiones de entregas en el período. Usa 0 para quitar una meta.</small><button class="primary">Guardar metas</button></form></details>'+
    ['reposicion','precio'].map(k=>changed(k).length?'<details><summary>'+(k==='precio'?'Bajaron de precio':'De nuevo disponibles')+'</summary>'+changed(k).map(c=>line(product(c.id).nombre,money(product(c.id).precio),button('one:'+c.id,'Diseñar'))).join('')+'</details>':'').join(''));
 }
 async function repeat(id){
  const set=me.sets.find(s=>s.id===id);
  if(!set)return;
  replay=set;
  await go('offers');
 }
 function today(){
  const todo=getGestorFollowupStats(),hot=recommendations(),has=key=>localStorage.getItem('pth_sales_'+actor+'_'+key)==='1';
  const ready=verified().filter(v=>v.order&&!me.reviews.some(r=>r.order_key===v.order_key&&r.product===v.product));
  const checklist=[[account.nombre_publico&&account.telefono,'Completar mi perfil','profile'],[me.settings,'Personalizar mi tienda','store'],[has('link'),'Copiar mi enlace','copy'],[has('created'),'Crear mi primera publicación','cards'],[has('shared'),'Compartir una publicación','cards'],[myOrdersData.some(o=>o.estado==='Entregado'),'Primera entrega','orders']];
  const n=checklist.filter(r=>r[0]).length;
  body.innerHTML=briefing(hot,todo)+
   requests(me.requests)+line('Atención posventa','Entregas, opiniones y recomendaciones',button('aftercare','Posventa'))+line(todo.today+' seguimientos para ahora',todo.overdue+' por revisar · '+todo.interested+' interesados',button('follow','Atender'))+
   (ready.length?line(ready.length+' entregas sin testimonio','Pide una opinión con permiso del cliente.',button('ask','Pedir opinión')):'')+
   '<details '+(n<6?'open':'')+'><summary>Mi primera venta · '+n+' de 6</summary><progress value="'+n+'" max="6"></progress>'+
   checklist.map(([done,label,key])=>button(key,(done?'✓ ':'○ ')+label)).join('')+'<small>Las acciones de compartir y copiar se recuerdan en este dispositivo.</small></details>'+
   bold('¿Qué publico hoy?','Selección de equipos disponibles. Puedes cambiar los modelos en Magic Studio.')+
   hot.map(({p,label})=>line(p.nombre,label+' · '+money(p.precio),button('one:'+p.id,'Diseñar'))).join('')+
   '<div class="tools">'+button('cards','Preparar estados','primary')+button('studio','Abrir selección en Magic Studio')+'</div>';
  form(async f=>{daily=await send('goals',{week:Number(f.elements.week.value),month:Number(f.elements.month.value)});if(context()){today();message('Metas guardadas en tu cuenta.')}});
  use({aftercare,prepare:()=>studio(hot.map(r=>r.p.id),true),remind:reminder,retry:()=>go('today'),repeat,...replies(me.requests),follow:()=>{box.close();openGestorFollowups('hoy')},ask:()=>editor('product',ready[0].order_key,true),
   studio:()=>studio(hot.map(r=>r.p.id)),one:id=>studio([id]),cards:()=>cards('daily',me.reviews.find(r=>r.kind==='product'&&r.status==='approved'&&r.share)),
   store:()=>go('store'),copy:async()=>{await copyStore();if(context())today()},orders:()=>{box.close();PTHDashboard.enter('pedidos')},
   profile:()=>{box.close();document.getElementById('gestor-profile-open')?.click()}});
 }
 function stats(){
  const total=k=>me.metrics.filter(m=>m.event===k).reduce((s,v)=>s+Number(v.n),0);
  const top=me.metrics.filter(m=>m.event==='view'&&product(m.product)).sort((a,b)=>b.n-a.n).slice(0,6);
  const delivered=me.sales.delivered,orders=me.sales.orders;
  body.innerHTML=bold('Tu tienda · Últimos 30 días','Los clics son señales de interés. Abrir WhatsApp no confirma el envío de un mensaje.')+
   '<div class="sh-metrics">'+[['Visitas',total('visit')],['Fichas abiertas',total('view')],['Aperturas de WhatsApp',total('ask')],['Añadidos al carrito',total('cart')],['Pedidos por enlace',orders],['Entregados',delivered]].map(([label,n])=>'<div><small>'+label+'</small><strong>'+n+'</strong></div>').join('')+'</div>'+
   bold('De pedido a entrega',orders?Math.round(100*delivered/orders)+' % de los pedidos creados por enlace ya se entregaron.':'Todavía no hay pedidos por enlace.')+
   bold('Equipos más consultados')+(top.map(t=>line(product(t.product).nombre,t.n+' aperturas',button('offer:'+t.product,'Publicar'))).join('')||'<p>Aquí verás las fichas que abran tus visitantes.</p>');
  const best=me.sets.filter(s=>s.kind==='collection').sort((a,b)=>(daily?.wins?.[b.id]||0)-(daily?.wins?.[a.id]||0));
  body.insertAdjacentHTML('beforeend',bold('Ventas por colección','Últimos 30 días. Cada pedido cuenta una vez al entregar al menos un equipo de la colección desde su enlace. El registro comienza al activar esta función.')+
   (daily?best.map(s=>line(s.title,(daily.wins[s.id]||0)+' ventas entregadas',button('repeat:'+s.id,'Repetir oferta'))).join('')||'<p>Aún no tienes colecciones.</p>':button('retry','Reintentar')));
  use({offer:id=>studio([id]),repeat,retry:()=>go('stats')});
 }
 async function invite(){
  body.textContent='Preparando tu invitación…';
  let url;
  try{url=await shortInvite(account)}catch{
   if(!context())return;
   body.innerHTML=bold('No se pudo preparar la invitación')+button('retry','Reintentar enlace');
   use({retry:invite});return;
  }
  if(!context())return;
  body.innerHTML=bold('Invita a vender con Para Tu Hogar',account.parent_id?'Comparte la página general del programa.':'Este enlace conserva tu invitación para solicitar acceso a tu equipo.')+
   '<textarea rows="5" aria-label="Mensaje de invitación"></textarea><div class="tools">'+button('wa','Preparar WhatsApp','primary')+button('design','Tarjeta y video')+button('link','Copiar enlace')+'</div>'+
   bold('Tu historia puede ayudar a otros','Cuenta cómo conseguiste tu primera venta. No incluyas datos de clientes.')+button('write','Contar mi experiencia');
  $('textarea',body).value='¿Te gustaría vender sin comprar mercancía? En Para Tu Hogar tienes una tienda con tu enlace, productos y herramientas para compartir. Prueba tu tienda y calcula tus posibles comisiones.\n'+url;
  use({wa:()=>whatsapp($('textarea',body).value),link:()=>copy(url),design:()=>cards('invite'),write:()=>editor('story')});
 }
 function reason(){
  body.innerHTML=bold('El pedido ya se canceló','Para pedidos antiguos sin clasificar, elige el motivo una sola vez. Consulta los demás en Historial de cambios.')+reasons.map((r,i)=>button('reason:'+i,r)).join(' ');
  use({reason:async i=>{await send('reason',{order:orderId,reason:reasons[i]});if(context())box.close()}});
 }
 async function admin(){
  adminData=await send('admin');if(!context())return;
  body.innerHTML=bold('Moderación','Antes de aprobar, comprueba el permiso y que el archivo no revele datos privados.')+
   (adminData.reviews.map(r=>'<section class="moderation">'+line(people[r.kind]+' · '+states[r.status],r.alias+' · '+(product(r.product)?.nombre||''))+
    '<blockquote>'+esc(r.quote)+'</blockquote><small>'+(r.main?'Publicación general':'Solo en su tienda')+(r.share?' · Incluye redes':'')+'</small>'+
    (r.photo?'<div class="proof">'+button('image:'+r.id,'Ver imagen')+'</div>':'')+
    (r.own?'<p>Otra cuenta debe revisar tu publicación.</p>':'<div class="tools">'+(r.status!=='approved'?button('approve:'+r.id,'Aprobar','primary'):'')+button('reject:'+r.id,'Rechazar o retirar')+'</div>')+'</section>').join('')||'<p>Nada pendiente.</p>')+
   bold('Solicitudes a la tienda principal')+(requests(adminData.requests)||'<p>No hay consultas pendientes.</p>')+
   bold('Cancelaciones · Últimos 30 días')+button('report','Ver por comercial')+Object.entries(adminData.reasons).map(([reason,n])=>line(reason,n+' pedidos')).join('');
  const seen=new Set();
  async function moderate(id,approved){
   const row=adminData.reviews.find(x=>x.id===id);
   if(approved&&row.photo&&!seen.has(id))throw Error('Abre la imagen y revisa sus datos antes de aprobar.');
   const note=approved?'':prompt('Motivo para el autor','Revisa los datos visibles');
   if(note===null)return;
   if(approved&&!confirm('¿Confirmas que revisaste el permiso y los datos visibles?'))return;
   await send('moderate',{id,status:approved?'approved':'rejected',note});await admin();message(approved?'Publicación aprobada.':'Publicación retirada.');
  }
  use({report:()=>openSalesDesk('report'),...replies(adminData.requests),image:async(id,b)=>{photo(b.parentElement,await send('image',{id}));seen.add(id)},approve:id=>moderate(id,true),reject:id=>moderate(id,false)});
 }
 // La lista de motivos no necesita cargar la tienda ni los informes de ventas.
 if(recordingReason){reason();return}
 await run(()=>reload());
}
