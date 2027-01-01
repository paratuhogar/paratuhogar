import {api,panel,css,esc,whatsapp} from './sales-api.mjs?v=20270101-ventas2';
import {channels} from './campaigns.mjs';
import {addressOf,fill,plan} from './repeat-order.mjs?v=20270101-ventas2';

const reasons=['Sin existencias','Error comercial','Decisión del cliente','Duplicado','Precio','Mensajería','Demora','Sin respuesta','Otra oferta','Otro'];
const usd=n=>n==null||!Number.isFinite(+n)?'Por confirmar':Number(n).toFixed(2)+' USD';
const date=t=>!t?'Sin registrar':/^\d{4}-\d\d-\d\d$/.test(t)?t.split('-').reverse().join('/'):
 new Date(t).toLocaleString('es-CU',{timeZone:'America/Havana',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const ref=o=>o.orden_dia?'#'+o.orden_dia:'Pedido '+String(o.id).slice(-7);
const button=(key,label,style='')=>'<button type="button" class="'+style+'" data-desk="'+esc(key)+'">'+esc(label)+'</button>';
const note=t=>'<p>'+esc(t)+'</p>';
const line=(label,value)=>'<div class="sd-line"><span>'+esc(label)+'</span><b>'+esc(value)+'</b></div>';
const options=rows=>rows.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('');
const tools=html=>'<div class="tools">'+html+'</div>';
const block=(heading,body,open=false)=>'<details '+(open?'open':'')+'><summary>'+esc(heading)+'</summary>'+body+'</details>';
const nameFields=name=>'<label>Nombre<input name="name" required maxlength="90" value="'+esc(name)+'"></label><label class="sd-check"><input type="checkbox" required> Tengo permiso para guardar este contacto.</label>';
let live;
export async function open(kind,order,actor,token,onCancelSubmit){
 const account=window.currentUserData;
 const same=()=>actor&&token&&actor===account?.id&&actor===PTHSecureData.accountId()&&token===PTHSecureData.token();
 if(!same()||live?.open)return;
 css('sales-desk');
 const box=live=panel('Herramientas de venta');
 box.classList.add('sd');
 box.innerHTML='<header><h2></h2>'+button('close','Cerrar')+'</header><main></main><footer role="status"></footer>';
 const $=q=>box.querySelector(q),body=$('main'),status=$('footer');
 const current=()=>same()&&box.open;
 const end=()=>{if(!same())box.close()};
 window.addEventListener('pth:session-changed',end);window.addEventListener('storage',end);
 box.addEventListener('close',()=>{window.removeEventListener('storage',end);window.removeEventListener('pth:session-changed',end);box.replaceChildren()},{once:true});
 const request=async(op,data={})=>{
  if(!current())throw Error('La sesión cambió.');
  const result=await api('desk-'+op,data,actor);
  if(!current())throw Error('La sesión cambió.');
  return result;
 };
 let busy=false,actions={},query='',offset=0,card=null;
 const run=async fn=>{
  if(!current()||busy)return;
  busy=true;body.inert=true;status.className='';status.textContent='Un momento…';
  try{await fn();if(status.textContent==='Un momento…')status.textContent=''}
  catch(e){if(current()){status.className='warn';status.textContent=e.name==='AbortError'||e.name==='TimeoutError'||e instanceof TypeError?'No se pudo comprobar el resultado. Revisa la conexión y actualiza antes de reintentar.':e.message}}
  finally{busy=false;body.inert=false}
 };
 function show(title,html,events){
  if(!current())return;
  $('h2').textContent=title;box.setAttribute('aria-label',title);
  body.innerHTML=html;body.scrollTop=0;actions=events;
 }
 box.onclick=e=>{
  const btn=e.target.closest('[data-desk]');if(!btn)return;
  const [key,param]=btn.dataset.desk.split(':');
  if(key==='close'){box.close();return}
  if(actions[key])run(()=>actions[key](param));
 };
 box.onsubmit=e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target));
  run(()=>actions[e.target.dataset.form](data));
 };
 const back=()=>card?button('back','Volver a la ficha'):'';
 const goBack=()=>profile(card);
 const jump=page=>{offset=Math.max(0,offset+Number(page));return clients()};
 async function clients(){
  card=null;
  show('Mis clientes',note('Cargando contactos…'),{});
  let rows;
  try{({rows}=await request('clients',{query,offset}))}
  catch(e){
   show('Mis clientes',note('No se pudieron cargar los contactos. Comprueba tu conexión y vuelve a intentarlo.')+
    (query?line('Búsqueda',query):'')+button('retry','Reintentar','primary')+(query||offset?button('all','Ver todos'):''),{
     retry:clients,all:()=>{query='';offset=0;return clients()}
    });
   throw e;
  }
  show('Mis clientes',note('Busca por nombre, con o sin tildes, o por teléfono en tus pedidos, oportunidades y contactos guardados. Se agrupan por teléfono. Si varias personas usan el mismo número, comprueba el nombre y la dirección.')+
   '<form data-form="find" class="tools"><input type="search" aria-label="Nombre o teléfono" name="query" placeholder="Nombre o teléfono" maxlength="90" value="'+esc(query)+'"><button class="primary">Buscar</button></form>'+
   tools(button('all','Ver todos')+button('add','Nuevo cliente')+button('report','Cancelaciones'))+
   note(rows.length?(offset+1)+'–'+(offset+rows.length)+' de '+rows[0].matches+' contactos':'No hay coincidencias.')+
   rows.map((r,i)=>'<article><div><b>'+esc(r.name||'Sin nombre')+'</b><small>'+esc(r.phone)+' · '+r.orders+' pedidos</small><small>'+r.delivered+' entregados · '+usd(r.amount)+'</small></div>'+button('view:'+i,'Ver ficha')+'</article>').join('')+
   tools((offset?button('page:-40','Anterior'):'')+(rows[0]?.matches>offset+40?button('page:40','Siguiente'):'')),{
    find:f=>{query=f.query;offset=0;return clients()},all:()=>{query='';offset=0;return clients()},page:jump,
    view:async i=>profile(await request('card',{phone:rows[i].phone})),report:()=>report(true),
    add:()=>show('Nuevo cliente',button('list','Volver')+note('Si el teléfono ya existe, se actualiza el nombre de la ficha. Las facturas anteriores se conservan. Evita anotar documentos de identidad.')+
     '<form data-form="save"><label>Teléfono<input name="phone" type="tel" required maxlength="32"></label>'+nameFields('')+'<button class="primary">Guardar cliente</button></form>',
     {list:clients,save:async f=>profile(await request('save',{...f,permission:true}))})
   });
 }
 function profile(data){
  card=data;
  const {orders,phone,blocked}=card,delivered=orders.filter(o=>o.estado==='Entregado');
  const unique=new Map();
  for(const entry of [...orders.filter(o=>o.municipio!=='Almacén'&&o.direccion).map(o=>addressOf(o,window.PTHCheckoutForm)),...card.addresses]){
   const label=[entry.address,entry.number?'N.º '+entry.number:'',entry.localidad,entry.municipio].filter(Boolean).join(' · ');
   unique.set(label,{...entry,label});
  }
  const addresses=[...unique.values()];
  const rows=orders.map((o,i)=>'<section><b>'+esc(ref(o))+' · '+esc(o.estado)+'</b>'+note(o.cliente+' · '+date(o.fecha))+note(o.producto)+line('Total del pedido',usd(o.total))+
   tools(button('history:'+i,'Historial de cambios')+(o.estado==='Entregado'?button('repeat:'+i,'Repetir pedido','primary'):o.estado==='Pendiente'?button('cancel:'+i,'Cancelar pedido','sd-danger'):''))+'</section>').join('');
  const warranties=delivered.map(o=>'<section><b>'+esc(ref(o))+'</b>'+note(o.garantia_venta||(o.garantia_dias!=null?o.garantia_dias+' días':'Consulta la factura para confirmar el plazo.'))+
   (o.cases||[]).map(c=>line(c.status,c.until?'Hasta '+date(c.until):'Sin fecha final')).join('')+'</section>').join('');
  const names=new Map(productosRaw.map(p=>[String(p.id),p.nombre]));
  const quoteText=q=>(q.items||[]).map(x=>x.qty+' × '+(names.get(String(x.id))||'Producto fuera del catálogo')).join(' · ');
  const save=async(op,payload={})=>{profile(await request(op,{phone,...payload}));if(op==='follow')window.dispatchEvent(new Event('pth:quotes-updated'));status.textContent='Ficha actualizada.'};
  show('Ficha del cliente',button('list','Mis clientes')+'<h3>'+esc(card.name)+'</h3>'+note(phone)+
   '<div class="sd-metrics">'+line('Pedidos',orders.length)+line('Entregados',delivered.length)+line('Total entregado con mensajería',usd(delivered.reduce((n,o)=>n+Number(o.total||0),0)))+'</div>'+
   line('Último contacto registrado',date(card.last))+line('Próximo seguimiento',blocked?'Contacto excluido':date(card.due))+
   (blocked?note('Esta persona pidió que no la contacten. Respeta su decisión.'):tools(button('wa','Abrir WhatsApp')+button('contact','Registrar contacto')))+
   block('Preparar otro pedido',note('Elige la dirección. Se rellenarán los datos de entrega para que los revises. Pide el carnet de nuevo al confirmar.')+
    '<form data-form="prepare"><label>Dirección de entrega<select name="address">'+options(addresses.map((o,i)=>[i,o.label]))+'<option value="">Nueva dirección</option></select></label><button class="primary">Preparar otro pedido</button></form>',true)+
   block('Datos de contacto','<form data-form="edit">'+nameFields(card.name)+'<button>Actualizar nombre</button></form>'+note('Para otro teléfono, crea una ficha aparte. Los pedidos anteriores permanecen en la original.'))+
   block('Direcciones de entrega',note('Las direcciones de compras anteriores se conservan en sus facturas. Puedes quitar las que guardaste a mano.')+
    addresses.map((o,i)=>note(o.label)+(o.id?button('remove:'+i,'Quitar dirección guardada'):'')).join('')+(blocked?'':button('addAddress','Añadir dirección')))+
   (!blocked?block('Programar seguimiento',note('Se actualizará el recordatorio activo en Mis oportunidades. Elige la hora de tu dispositivo. La ficha muestra la hora de Cuba.')+
    '<form data-form="schedule"><label>Fecha y hora<input type="datetime-local" name="when" required></label><button>Guardar seguimiento</button></form>'):'')+
   block('Productos consultados',card.products.map(note).join('')||note('Registra un contacto con el producto o anótalo en Mis oportunidades.'))+
   block('Cotizaciones enviadas',note('Vincula solo cotizaciones que ya enviaste a este cliente. La tienda no lee tus mensajes de WhatsApp.')+
    (blocked?'':button('link','Vincular cotización'))+card.quotes.map(q=>'<section><b>'+esc(q.title)+'</b>'+note(date(q.at))+note(quoteText(q))+'</section>').join(''))+
   block('Garantías',warranties||note('Se muestran al entregar el pedido. Para reportar una garantía entra en Pedidos → Opciones.'))+
   block('Historial de compras',rows||note('Aún no hay compras.'),true),{
    list:clients,edit:f=>save('save',{...f,permission:true}),wa:()=>whatsapp('Hola, '+card.name+'. Te escribo de Para Tu Hogar.',phone),
    schedule:f=>save('follow',{due:new Date(f.when).toISOString()}),
    contact:()=>show('Registrar contacto',back()+note('Guarda la fecha de ahora cuando hayas hablado con el cliente. Abrir WhatsApp por sí solo no confirma el contacto.')+
     '<form data-form="record"><label>Equipo consultado<select name="product"><option value="">Solo registrar el contacto</option>'+options([...names])+'</select></label><button class="primary">Guardar contacto</button></form>',
     {back:goBack,record:f=>save('contact',f)}),
    link:async()=>{
     const {rows}=await request('quotes',{offset:0});
     show('Cotización enviada',back()+note('Comprueba el cliente y el equipo. Registrar el envío no manda ningún mensaje.')+
      (rows.map((q,i)=>'<section><b>'+esc(q.title)+'</b>'+note(date(q.created))+note(quoteText(q))+button('attach:'+i,'Ya se la envié')+'</section>').join('')||note('Crea una cotización en Mi tienda y ventas → Cotizar y compartir.')),
      {back:goBack,attach:i=>{if(confirm('¿Confirmas que enviaste «'+rows[i].title+'» a '+card.name+'?'))return save('quote',{quote:rows[i].id,sent:true})}});
    },
    remove:i=>{if(confirm('¿Quitar esta dirección guardada de la ficha?'))return save('remove-address',{id:addresses[i].id})},
    addAddress:async()=>{
     if(!await loadTarifasMensajeria()||!current())throw Error('Comprueba tu conexión para consultar las zonas.');
     const zones=Object.entries(tarifasMensajeria).flatMap(([municipality,areas])=>Object.keys(areas).map(locality=>({municipality,locality})));
     show('Añadir dirección',back()+note('Guarda solo la información de entrega. Evita anotar datos de identidad.')+
      '<form data-form="address"><label>Municipio y reparto<select name="zone" required><option value="">Elige la zona</option>'+options(zones.map((z,i)=>[i,z.municipality+' · '+z.locality]))+'</select></label>'+
      '<label>Dirección exacta<input name="address" required maxlength="230"></label><label>Número de vivienda o S/N<input name="house" maxlength="32" required></label>'+
      '<label class="sd-check"><input type="checkbox" required> Tengo permiso para guardar la dirección.</label><button class="primary">Guardar dirección</button></form>',
      {back:goBack,address:f=>save('address',{...zones[f.zone],house:f.house,address:f.address,permission:true})});
    },
    prepare:f=>{if(fill(card,addresses[f.address]||addressOf(null,window.PTHCheckoutForm)))box.close()},
    history:i=>history(orders[i]),repeat:i=>repeat(orders[i]),cancel:i=>cancel(orders[i])
   });
 }
 async function repeat(o){
  const {orders}=await request('repeat',{order:o.id});
  const result=await plan(orders,current);if(!result||!current())return;
  const {delivery,estimate,lines}=result;
  show('Repetir pedido',back()+note(orders.map(r=>'#'+(r.reference||r.id)).join(' · ')+' · '+orders[0].name+' · '+orders[0].phone)+
   note('Incluimos las partes entregadas de esta compra. Revisa los precios actuales. Los cupones y las notas del pedido anterior no se copian.')+
   lines.map(p=>line(p.qty+' × '+p.nombre,usd(p.qty*p.precio_venta))).join('')+
   line('Total anterior',usd(orders.reduce((sum,r)=>sum+Number(r.total),0)))+
   line('Productos hoy',usd(estimate.equipment))+note(delivery.pickup?'Recogida en almacén':[delivery.municipio,delivery.localidad,delivery.address,delivery.number].filter(Boolean).join(' · '))+
   (delivery.wasExpress&&!delivery.express?note('El servicio exprés anterior ya no está disponible. Comprueba la nueva modalidad.'):'')+
   line(delivery.express?'Mensajería exprés':delivery.pickup?'Recogida':'Mensajería ordinaria',usd(estimate.shipping))+line('Nuevo total',usd(estimate.total))+
   note(estimate.shipping===null?'Falta confirmar la zona o la tarifa. Selecciona una entrega válida en el carrito para poder enviar.':'Revisa el servicio de entrega en el carrito antes de confirmar.')+
   note('Se abrirá un borrador. Completa el carnet y confirma el total con el cliente antes de enviar el pedido.')+button('apply','Revisar en el carrito','primary'),
   {back:goBack,apply:()=>{if(result.apply())box.close()}});
 }
 async function commission(o){
  const c=o.awaitingReview?{product:o.producto,date:o.fecha,amount:o.comision_total,total:o.total,source:'En revisión',status:'Pendiente de aprobación',reference:o.orden_dia,delivery:o.costo_mensajeria}:await request('commission',{order:o.id});
  const p=c.payment,paid=c.paid==='Pagado',active=['pendiente','procesando'].includes(p?.status);
  const state=['Cancelado','Rechazado'].includes(c.status)?'Sin comisión':c.status!=='Entregado'?'En proceso':paid?'Liquidada':active?'Solicitada':'Por cobrar';
  show('Detalle de comisión',line('Pedido',c.reference?'#'+c.reference:ref(o))+note(c.product)+
   line('Fecha del pedido',date(c.date))+line('Estado del pedido',c.status)+line('Origen',c.source==='Subgestor'?'Venta del equipo':c.source||'Sin registrar')+
   (c.campaign?line('Campaña',c.campaign+' · '+channels[c.channel]):'')+
   (c.delivered?line('Entrega',date(c.delivered)):'')+line('Total con mensajería',usd(c.total))+line('Mensajería',usd(c.delivery))+
   '<div class="sd-metrics">'+line('Estado de la comisión',state)+line(c.team!=null?'Comisión total':'Tu comisión',usd(c.amount))+
   (c.team!=null?line('Parte del comercial del equipo',usd(c.team))+line('Tu parte',usd(c.amount-c.team)):'')+'</div>'+
   note(c.team!=null?'La tienda liquida la comisión completa al comercial principal. La parte del equipo se paga por separado desde Mi equipo.':
   account.parent_id?'Aquí aparece únicamente tu parte. Tu comercial principal registra el pago.':'La comisión se genera con la entrega. Una solicitud activa reserva ese importe hasta que se resuelva.')+
   (p?block('Datos del cobro',line('Referencia del registro',String(p.id).slice(-8).toUpperCase())+line('Estado',p.status)+
    (p.requested?line('Solicitud',date(p.requested)):'')+(p.scheduled?line('Fecha prevista',date(p.scheduled)):'')+
    (p.paid?line('Fecha de pago',date(p.paid)):'')+(p.method?line('Método',({efectivo_usd:'Efectivo USD',transferencia_cup:'Transferencia CUP'})[p.method]||p.method):'')+
    (p.amount!=null?line('Importe de este pedido',usd(p.amount)):'')+note('El importe corresponde a esta venta. Consulta la liquidación completa para ver anticipos y descuentos.'),true):note(paid?'Pago marcado como liquidado sin recibo vinculado.':'Aún no hay un cobro vinculado.'))+
   (o.awaitingReview?'':button('history','Historial de cambios')),{history:()=>history(o)});
 }
 async function history(o){
  const h=await request('history',{order:o.id,queue:!!o.awaitingReview});
  show('Historial de cambios',back()+line(ref(o),h.status)+line('Creación',date(h.created))+
   (h.events.map(x=>'<section><b>'+esc(x.from+' → '+x.to)+'</b>'+note(date(x.at)+' · '+(x.by||'Autor sin registrar'))+(x.reason?line('Motivo',x.reason):'')+'</section>').join('')||note('Este pedido no tiene cambios registrados desde que empezó el historial.'))+
   (h.reason&&!h.events.some(x=>x.reason)?line('Motivo registrado',h.reason):'')+button('report','Ver cancelaciones'),{back:goBack,report:()=>report(false)});
 }
 async function report(list=false){
  const {rows}=await request('report');
  const ratio=(n,total)=>n+' de '+total+' · '+(100*n/total).toFixed(1)+' %';
  show('Cancelaciones',(list?button('list','Mis clientes'):'')+note('Pedidos creados en los últimos 30 días. Se consideran evitables los errores comerciales y duplicados. La falta de inventario y las decisiones del cliente se muestran aparte.')+
   (rows.map(r=>'<section><b>'+esc(r.seller)+(r.principal?' · Equipo de '+esc(r.principal):'')+'</b>'+line('Cancelados',ratio(r.cancelled,r.total))+line('Evitables',ratio(r.avoidable,r.total))+line('Sin existencias',r.stock)+line('Decisión del cliente',r.customer)+line('Otros motivos',r.cancelled-r.avoidable-r.stock-r.customer-r.unknown)+line('Sin clasificar',r.unknown)+'</section>').join('')||note('Sin pedidos en este período.')),{list:clients});
 }
 function cancel(o){
  const correction=o.estado==='Entregado'&&!o.awaitingReview;
  const queue=!!o.awaitingReview;
  const refresh=async message=>{
   const phone=card?.phone;
   show('Pedido cancelado',line(ref(o),queue?'Rechazado':'Cancelado')+note(message)+
    button('refresh',phone?'Actualizar ficha':'Actualizar historial','primary'),{refresh:()=>refresh(message)});
   try{
    if(window.isAdmin)await loadAdminData();
    else {await loadProDashboard(account.nombre);if(current())void loadMyPayoutRequests()}
    if(!current())return;
    if(phone)profile(await request('card',{phone}));else await history(o);
    status.textContent=message;
   }catch{
    if(current())throw Error('No se pudo actualizar la vista. Reintenta la consulta sin volver a cancelar.');
   }
  };
  const verify=async reason=>{
   show('Comprobar pedido',note('Se perdió la respuesta. Comprueba el estado antes de volver a cancelar.')+
    button('verify','Comprobar estado','primary'),{verify:()=>verify(reason)});
   const h=await request('history',{order:o.id,queue});
   if(h.status===(queue?'Rechazado':'Cancelado'))return refresh(queue?'El pedido figura como rechazado.':'El pedido figura como cancelado.');
   if(h.status!==(queue?'Pendiente Aprobacion':o.estado)){
    card=null;
    return history(o);
   }
   cancel(o);
   $('[name=reason]').value=reason;
   throw Error(correction?'El pedido sigue entregado. Revisa el motivo antes de volver a confirmar.':'El pedido sigue pendiente. Revisa el motivo antes de volver a confirmar.');
  };
  show(correction?'Corregir entrega':'Cancelar pedido',back()+(o.awaitingReview?note('Al retirarlo antes de la aprobación aparecerá como Rechazado en la cola del equipo.'):'' )+line(ref(o),o.estado)+note(o.cliente+' · '+o.producto)+note('El pedido quedará en el historial junto con el motivo, tu nombre y la fecha. Esta acción es definitiva.')+
   (onCancelSubmit?note('Al confirmar, se descartarán los demás cambios sin guardar de la edición.'):'')+
   '<form data-form="cancel"><label>Motivo obligatorio<select name="reason" required><option value="">Elige el motivo</option>'+options(reasons.map(r=>[r,r]))+'</select></label>'+
   (correction?'<label class="sd-check"><input type="checkbox" required> Confirmo que la venta se marcó por error y no se concretó. El pedido quedará cancelado.</label>':
   note('Elige Sin existencias si faltó inventario. Usa Error comercial si hubo una equivocación al registrar la venta. Solo el error comercial y el duplicado cuentan como evitables.'))+
   tools(button('close','Conservar pedido')+'<button class="sd-danger">Confirmar cancelación</button>')+'</form>',{
    back:goBack,cancel:async f=>{
     onCancelSubmit?.();
     try{await request('status',{order:o.id,status:'Cancelado',expected:o.estado,reason:f.reason,queue})}
     catch(e){
      if(correction&&e.httpStatus===400)throw Error('No se corrigió la entrega. Actualiza el historial y revisa si hay cobros, pagos o conciliación.');
      if(!current()||e.httpStatus<500)throw e;
      return verify(f.reason);
     }
     return refresh('Pedido cancelado. El motivo quedó registrado.');
    }
   });
 }
 await run(()=>({clients,report,commission,repeat,history,cancel})[kind](order));
}
