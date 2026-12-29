import {announce,first} from './aftercare-intro.mjs?v=20261229-posventa4';
import {$,esc,css,copy,thumb,whatsapp,shortStore} from './sales-api.mjs';
import {draft,internal,phone,pickup,productName,createCard} from './aftercare-messages.mjs';

const labels={pending:'Pendiente',happy:'Cliente satisfecho',issue:'Incidencia pendiente',resolved:'Incidencia resuelta',
 sent:'Mensaje enviado',review:'Opinión recibida',photo:'Foto recibida',waiting:'Sin respuesta',later:'Aplazado',exclude:'No contactar'};
const btn=(key,text,style='')=>'<button type="button" data-ac="'+esc(key)+'" class="'+style+'">'+esc(text)+'</button>';
const tools=(...buttons)=>'<div class="ac-tools">'+buttons.join('')+'</div>';
const pending=c=>!c.team&&!c.blocked&&['pending','waiting','later','issue'].includes(c.stage);
const ready=c=>pending(c)&&(!c.due||Date.parse(c.due)<=Date.now());
const credit=orders=>$('#gestor-balance')?.classList.contains('qo-private')?'':(
 '<div class="ac-credit">Comisión generada<b>+'+(orders.reduce((sum,o)=>sum+Math.round(getOrderCommission(o)*100),0)/100).toFixed(2)+' USD</b></div>');
const state=c=>c.blocked?'No contactar':labels[c.stage]+(c.due?' · '+new Date(c.due).toLocaleDateString('es',{day:'numeric',month:'short'}):'');
const reference=o=>o.orden_dia||String(o.id).slice(-6);
const eligible=o=>o.estado==='Entregado'&&getOrderCommission(o)>0;
const units=(n,label)=>n+' '+label+(Number(n)===1?'':'s');
const filters={due:'Por atender',later:'Programados',issue:'Incidencias',done:'Atendidos'};
const group=c=>c.stage==='issue'&&!c.blocked?'issue':ready(c)?'due':pending(c)?'later':'done';

export function createAftercare(account,current,orders){
 const badge=$('#aftercare-alert');
 const introButton=account.canPresent?btn('intro','Ver presentación'):'';
 let cards=[],stats,dialog,timer,signature,disposed=false,serial=0,busy=false,activeId,cardURL;
 const valid=()=>!disposed&&current();
 let source,byId;
 function order(c){
  const rows=orders();
  if(source!==rows){source=rows;byId=new Map(rows.map(o=>[o.id,o]))}
  const o=byId.get(c.id);
  return o&&eligible(o)?o:null;
 }
 const allowed=c=>!c.team&&!c.blocked&&!window.PTHFollowups?.excluded?.(order(c)?.telefono);
 const contactable=c=>allowed(c)&&phone(order(c)?.telefono);
 const hasIssue=c=>cards.some(x=>x.stage==='issue'&&!x.team&&phone(order(x)?.telefono)===phone(order(c)?.telefono));
 async function rpc(action,ids=[],revision=null){
  if(!valid()||!navigator.onLine)throw Error('Sin conexión. Vuelve a intentarlo al conectar.');
  const {data,error}=await supabaseClient.rpc('pth_aftercare',{p_id:account.id,p_token:account.token,p_action:action,p_ids:ids,p_revision:revision});
  if(error||!data||!valid())throw Error('No se pudo confirmar el cambio. Vuelve a abrir Posventa para actualizar.');
  return data;
 }
 function count(){
  if(!valid())return;
  const n=cards.filter(c=>ready(c)&&order(c)&&allowed(c)).length;
  badge.hidden=!n;
  badge.innerHTML=n?'<span aria-hidden="true">♡</span> Posventa pendiente <b>'+n+'</b>':'';
  clearTimeout(timer);
  const next=cards.reduce((min,c)=>pending(c)&&!ready(c)?Math.min(min,Date.parse(c.due)):min,Infinity);
  if(Number.isFinite(next))timer=setTimeout(count,Math.max(1000,next-Date.now()+100));
 }
 async function read(manual){
  const key=orders().filter(eligible).map(o=>o.id).sort().join(',');
  if(!manual&&signature===key){count();schedule();return}
  const ticket=++serial;
  const data=await rpc(manual?'list':'inbox');
  if(ticket!==serial||!valid())return;
  cards=data.cards.filter(c=>order(c));
  signature=key;stats=data.stats;
  if(cards.some(c=>c.fresh))account.saleNotice=true;
  if(cards.length)css('aftercare');
  count();
  if(activeId&&!cards.some(c=>c.id===activeId)&&!manual)dialog?.close();
  if(manual)return;
  await account.initialNotices;
  if(ticket===serial&&valid())schedule();
 }
 let retry,claiming=false;
 function schedule(){
  clearTimeout(retry);
  if(claiming||!valid()||document.hidden||dialog?.open||!cards.some(c=>c.fresh&&order(c)))return;
  if([...document.querySelectorAll('dialog[open],[aria-modal="true"],.fixed.inset-0')].some(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden')
    ||document.activeElement?.matches('input,textarea,[contenteditable=true]')){
   retry=setTimeout(schedule,1200);return;
  }
  const fresh=cards.filter(c=>c.fresh&&order(c)).slice(0,500);
  const ticket=serial;
  // Claim the displayed set atomically. A second device cannot claim the same sale.
  claiming=true;
  rpc('seen',fresh.map(c=>c.id)).then(({ids})=>{
   if(!valid()||ticket!==serial)return;
   for(const c of fresh)c.fresh=false;
   const won=fresh.filter(c=>ids.includes(c.id)&&order(c));
   if(!won.length||dialog?.open)return;
   present(won);
  }).catch(()=>{signature=null}).finally(()=>{claiming=false});
 }
 function visibility(){if(!document.hidden)schedule()}
 document.addEventListener('visibilitychange',visibility);
 function release(){if(cardURL)URL.revokeObjectURL(cardURL);cardURL=null}
 function dispose(){
  disposed=true;serial++;clearTimeout(timer);clearTimeout(retry);release();
  document.removeEventListener('visibilitychange',visibility);
  dialog?.close();badge.hidden=true;badge.replaceChildren();cards=[];
 }
 function show(html,title='Atención posventa'){
  if(!valid())return;
  css('aftercare');
  if(!dialog?.open){
   const box=dialog=document.createElement('dialog');
   box.className='ac';box.setAttribute('aria-label',title);
   box.innerHTML='<header><strong><img src="/log.jpeg" alt="">Para Tu Hogar</strong><button type="button" aria-label="Cerrar" data-ac="close">×</button></header><main></main><footer role="status"></footer>';
   document.body.append(box);box.showModal();
   box.onclick=async e=>{
    const b=e.target.closest('[data-ac]');
    if(!b||!valid())return;
    if(b.dataset.ac==='close'){box.close();return}
    if(busy)return;
    if(b.dataset.ac==='intro')return announce(account,valid,{replay:true});
    busy=true;b.disabled=true;status('');
    try{await action(b.dataset.ac)}catch(error){if(box===dialog&&box.open)status(error.message||'No se pudo completar. Reintenta.')}
    finally{b.disabled=false;busy=false}
   };
   box.onclose=()=>{box.remove();if(box===dialog){release();activeId=null;schedule()}};
  }
  dialog.setAttribute('aria-label',title);
  $('.ac-party',dialog)?.remove();
  $('main',dialog).innerHTML=html;
  status('');dialog.scrollTop=0;
  const h=$('h2',dialog);
  if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
 }
 function status(text){if(dialog?.open)$('footer',dialog).textContent=text}
 function party(){
  const ribbon=document.createElement('div');ribbon.className='ac-party';ribbon.setAttribute('aria-hidden','true');
  for(let i=0;i<23;i++){
   const piece=document.createElement('i');piece.style.left=(i*37%100)+'%';piece.style.animationDelay=i%6*.07+'s';ribbon.append(piece);
  }
  dialog.append(ribbon);setTimeout(()=>ribbon.remove(),2000);
 }
 function present(rows){
  account.saleNotice=true;
  if(rows.length===1)detail(rows[0],true);
  else{
   const n=rows.filter(c=>pending(c)&&allowed(c)).length;
   show('<div class="ac-ok"><i>✓</i> Ventas confirmadas</div><h2>¡Felicidades! Tienes '+rows.length+' ventas exitosas</h2>'+
    credit(rows.map(order))+'<p>'+n+(n===1?' pedido':' pedidos')+' para atender.'+(rows.some(c=>c.team)?' Las ventas de tu equipo las atiende quien realizó la venta.':'')+'</p>'+
    btn('list','Ver posventa','ac-primary')+btn('close','Cerrar','ac-link'),'Ventas exitosas');
  }
  party();
 }
 async function open(){
  if(!valid())return;
  clearTimeout(retry);
  if(account.presentationOnly)return show('<h2>Atención posventa</h2>'+
   '<p>Esta cuenta tiene acceso a la presentación. Los pedidos se consultan desde la cuenta que hizo la venta.</p>'+
   '<p>Antes de escribir, revisa el enlace de la tienda. Si hay un problema, elige Solo atención. Para compartir una opinión o foto, pide permiso.</p>'+introButton);
  show('<h2>Atención posventa</h2><p>Actualizando tus ventas…</p>');
  const box=dialog;
  try{
   await read(true);
   if(!valid()||!box.open)return;
   const unread=cards.filter(c=>c.fresh);
   if(unread.length){box.close();return}
   list();
  }catch{
   if(valid()&&box.open)show('<h2>Posventa sin conexión</h2><p>No pudimos comprobar tus pedidos. Tus pendientes se conservan.</p>'+btn('list','Reintentar','ac-primary')+introButton);
  }
 }
 function list(filter,limit=25){
  activeId=null;
  const all=cards.filter(c=>!c.team&&order(c));
  filter=filter||Object.keys(filters).find(k=>all.some(c=>group(c)===k))||'due';
  const rows=all.filter(c=>group(c)===filter);
  const metrics=stats?[[stats.happy||0,'Satisfechos'],[stats.reviews,'Testimonios'],[all.filter(c=>c.stage==='issue').length,'Incidencias']]:[];
  show('<h2>Atención posventa</h2><small>Últimos 30 días y todos los pendientes</small>'+introButton+
   '<div class="ac-stats">'+metrics.map(([n,label])=>'<div><b>'+n+'</b>'+label+'</div>').join('')+'</div>'+
   (stats?'<small><b>Por recomendación · 30 días</b><br>'+units(stats.visits,'visita')+' · '+units(stats.orders,'pedido')+' · '+units(stats.delivered,'entregado')+'</small>':'')+
   '<div class="ac-filters">'+Object.entries(filters).map(([k,label])=>btn('filter:'+k,label+' ('+all.filter(c=>group(c)===k).length+')').replace('<button','<button aria-pressed="'+(filter===k)+'"')).join('')+'</div>'+
   (rows.slice(0,limit).map(c=>{
    const o=order(c);
    return '<button class="ac-row" data-ac="detail:'+esc(c.id)+'">'+esc(o.cliente||'Cliente')+' · '+esc(reference(o))+'<small>'+esc(productName(o))+'</small><span>'+esc(state(c))+' →</span></button>';
   }).join('')||'<p>No hay pedidos en esta sección.</p>')+
   (rows.length>limit?btn('more:'+filter+':'+(limit+25),'Ver más'):'')+btn('card','Preparar tarjeta para compartir','ac-link'));
 }
 function detail(c,celebrate=false){
  activeId=c.id;
  const o=order(c),name=productName(o);
  const p=productosRaw.find(p=>p.nombre.trim()===name);
  const issue=hasIssue(c);
  const actions=c.team?'<p>Tu equipo se ocupa de este cliente. Solo la cuenta que hizo la venta puede contactarlo.</p>':
   !allowed(c)?'<p>Este cliente pidió no recibir mensajes.</p>':
   (!contactable(c)?'<p>Revisa el teléfono en Mis pedidos antes de escribir.</p>':
    issue?btn('service','Atender por WhatsApp','ac-primary'):
    btn('recommend','Escribir por WhatsApp','ac-primary')+tools(btn('review','Pedir testimonio'),btn('service','Solo atención')))+
   (c.stage==='issue'?tools(btn('warranty','Reportar garantía'),btn('save:resolved','Marcar resuelta')):issue?'<small>Hay una incidencia pendiente con este cliente. Las recomendaciones quedan en pausa.</small>':'')+
   (['review','photo'].includes(c.stage)?btn('editor','Registrar testimonio o foto'):'')+
   tools(btn('outcome','Registrar respuesta','ac-link'),pending(c)&&c.stage!=='issue'?btn('save:later','Recordar mañana','ac-link'):'');
  show('<div class="ac-ok"><i>✓</i> '+(pickup(o)?'Recogida en almacén':'Entrega a domicilio')+' confirmada</div>'+
   '<h2>'+(celebrate?'¡Felicidades por tu venta!':esc(state(c)))+'</h2>'+
   '<p><b>'+esc(o.cliente||'Tu cliente')+'</b> '+(pickup(o)?'recogió':'recibió')+' su pedido satisfactoriamente.</p>'+
   '<section class="ac-ticket"><img src="'+thumb(p)+'" alt=""><div><small>Pedido '+esc(reference(o))+'</small><strong>'+esc(name||'Equipo')+'</strong>'+(o.producto?.includes(' + ')?'<small>y más equipos</small>':'')+'</div>'+credit([o])+'</section>'+
   actions+btn('list','Ver toda la posventa','ac-link')+
   (celebrate?'<small>Un cliente satisfecho puede ser el comienzo de muchas ventas más.</small>':''),'Venta exitosa');
  const start=$('[data-ac=recommend]',dialog);
  if(start&&first(account.id,'recorrido',true))guide(0);
  $('main img',dialog).onerror=e=>{e.target.onerror=null;e.target.src='/icons/product-placeholder.svg'};
 }
 // Explain the real controls without pressing them or changing the order.
 function guide(index){
  const steps=[
   ['recommend','Agradece la compra y revisa el enlace de tu tienda antes de abrir WhatsApp.'],
   ['review','Pide una opinión o foto solo con permiso. Si hay un problema, elige Solo atención.'],
   ['outcome','Al volver, registra la respuesta o programa un recordatorio. Respeta a quien no desea mensajes.']
  ];
  const last=$('[data-ac-step]',dialog);
  last?.remove();
  $('.ac-highlight',dialog)?.classList.remove('ac-highlight');
  if(!steps[index])return;
  const [key,copy]=steps[index],target=$('[data-ac='+key+']',dialog);
  if(!target)return;
  target.classList.add('ac-highlight');
  const tip=document.createElement('aside');
  tip.dataset.acStep=index;
  tip.tabIndex=-1;
  tip.innerHTML='<strong>'+ (index+1)+' de 3 · '+esc(target.textContent)+'</strong><p>'+copy+'</p>'+
   tools(btn('skip','Omitir','ac-link'),btn('step:'+(index+1),index===2?'Listo':'Siguiente'));
  const row=target.closest('.ac-tools')||target;
  row.before(tip);
  if(index){tip.focus({preventScroll:true});tip.scrollIntoView({block:'center'})}
 }
 const link=async()=>{
  const url=await shortStore({id:account.id,nombre:account.name},{aftercare:true});
  if(internal(url)||!/^https:\/\/paratuhogar\.org\/\?s=[\w-]+$/.test(url))throw Error('No se pudo verificar el enlace.');
  return url;
 };
 let messageType,recipient,prepared;
 async function compose(c,type){
  const box=dialog;
  if(!contactable(c)||type!=='service'&&hasIssue(c))return detail(c);
  const url=type==='recommend'?await link():'';
  if(!valid()||box!==dialog||!box.open)return;
  if(!order(c)||!contactable(c))return open();
  recipient=contactable(c);messageType=type;prepared=url;
  show('<h2>'+({recommend:'Agradecer y recomendar',review:'Solicitar testimonio',service:'Atención posventa'})[type]+'</h2>'+
   '<label>Mensaje para '+esc(order(c).cliente||'tu cliente')+'<textarea maxlength="1400" rows="9">'+esc(draft(order(c),type,url))+'</textarea></label>'+
   '<small>Editable. Revisa el texto y envíalo en WhatsApp.</small>'+btn('send','Abrir WhatsApp','ac-primary')+
   (type==='recommend'?btn('card','Preparar tarjeta con QR'):'')+btn('back','Volver','ac-link'));
 }
 function outcome(c){
  show('<h2>¿Cómo fue el contacto?</h2><p>'+esc(order(c).cliente)+'</p>'+
   (c.stage==='issue'?btn('save:resolved','Incidencia resuelta','ac-primary')+btn('warranty','Reportar garantía'):
    btn('save:happy','Cliente satisfecho','ac-primary')+
    tools(btn('save:review','Recibí una opinión'),btn('save:photo','Recibí una foto'),btn('save:issue','Hay un problema'),btn('save:waiting','Aún no responde'))+
    btn('save:sent','Enviado · Cerrar seguimiento')+btn('save:pending','No envié el mensaje'))+
   btn('save:exclude','No desea mensajes','ac-danger')+btn('back','Volver','ac-link'));
 }
 let file,url;
 async function card(){
  const box=dialog;
  const target=await link();
  if(!valid()||box!==dialog||!box.open)return;
  const png=await createCard(window.currentUserData,target);
  if(!valid()||box!==dialog||!box.open)return;
  release();url=target;file=png;cardURL=URL.createObjectURL(file);
  show('<h2>Tu tienda para compartir</h2><img class="ac-card" alt="Tarjeta de Para Tu Hogar con tu contacto y QR" src="'+cardURL+'">'+
   '<small>'+esc(url)+'</small>'+ (navigator.canShare?.({files:[file]})?btn('share','Compartir tarjeta','ac-primary'):'')+
   tools('<a download="Para-Tu-Hogar.png" href="'+cardURL+'">Descargar PNG</a>',btn('copy','Copiar enlace'))+btn('back','Volver','ac-link'));
 }
 async function action(key){
  const [op,arg,n]=key.split(':');
  if(op==='step'||op==='skip'){
   guide(op==='skip'?-1:Number(arg));
   if(!$('[data-ac-step]',dialog))$('[data-ac=recommend]',dialog)?.focus();
   return;
  }
  if(op==='list')return open();
  if(op==='filter'||op==='more')return list(arg,Number(n)||25);
  if(op==='card')return card();
  if(op==='copy'){await copy(url);status('Enlace preparado.');return}
  if(op==='share'){await navigator.share({files:[file],text:'Te recomiendo Para Tu Hogar. '+url});return}
  const c=cards.find(c=>c.id===(op==='detail'?arg:activeId));
  if(!c||!order(c))return open();
  if(op==='detail'||op==='back')return detail(c);
  if(!allowed(c))return detail(c);
  if(['recommend','review','service'].includes(op))return compose(c,op);
  if(op==='send'){
   if(navigator.onLine===false)throw Error('Comprueba la conexión antes de contactar.');
   const text=$('textarea',dialog).value.trim();
   if(!text||internal(text))throw Error('Revisa el mensaje. Evita términos internos o importes de comisión.');
   if(prepared&&!text.includes(prepared))throw Error('Conserva el enlace de tu tienda o elige Solo atención.');
   if(!recipient||recipient!==contactable(c)||messageType!=='service'&&hasIssue(c))return detail(c);
   whatsapp(text,recipient);return outcome(c);
  }
  if(op==='outcome')return outcome(c);
  if(op==='warranty'){dialog.close();return openWarrantyCaseModal(c.id)}
  if(op==='editor'&&hasIssue(c))return detail(c);
  if(op==='editor'){dialog.close();return openSalesHub('reviews',c.id)}
  if(op==='save'){
   if(arg==='exclude'&&!confirm('¿Excluir este teléfono de todos tus próximos contactos?'))return;
   const box=dialog;
   const result=await rpc(arg,[c.id],c.rev);
   Object.assign(c,{stage:arg,rev:result.revision,due:result.due,fresh:false});
   if(arg==='exclude'){
    for(const x of cards)if(phone(order(x)?.telefono)===phone(order(c).telefono))x.blocked=true;
   }
   if(result.agenda)void window.PTHFollowups?.sync?.();
   count();
   if(!box.open||box!==dialog)return;
   if((arg==='review'||arg==='photo')&&!hasIssue(c)){dialog.close();return openSalesHub('reviews',c.id)}
   if(arg==='happy'&&!hasIssue(c))return show('<h2>¡Qué buena noticia!</h2><p>Elige una sola invitación si todavía no se la hiciste.</p>'+btn('recommend','Pedir recomendación','ac-primary')+btn('review','Pedir testimonio')+btn('list','Terminar','ac-link'));
   if(arg==='issue'||arg==='resolved')return detail(c);
   show('<h2>'+esc(state(c))+'</h2><p>'+({waiting:'Te lo recordaremos en dos días.',later:'Lo verás de nuevo mañana.',pending:'El contacto sigue pendiente.',exclude:'No se ofrecerán nuevos mensajes a este teléfono.'}[arg]||'Respuesta guardada.')+'</p>'+btn('list','Ver posventa')+btn('close','Cerrar','ac-link'));
  }
 }
 return {open,refresh:()=>read(false),dispose,
  paused:id=>cards.some(c=>c.id===id&&(!allowed(c)||hasIssue(c)))};
}
