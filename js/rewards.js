/* Seller incentives. The gateway owns the rules and the ledger. All caches are per session in memory. */
(function(root){
 'use strict';
 if(root.PTHRewards)return;
 const doc=root.document,byId=id=>doc.getElementById(id);
 const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const pts=n=>Number(n).toLocaleString('es')+(+n===1?' pt':' pts');
 const usd=cents=>new Intl.NumberFormat('es',{style:'currency',currency:'USD'}).format(cents/100);
 const date=value=>new Date(value.length===10?value+'T12:00:00Z':value).toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Havana'});
 const metric={sales:'Ventas validadas',first:'Primera venta del programa',team:'Ventas de comerciales del equipo',product:'Ventas de un producto',creative:'Contenidos aprobados',contest:'Publicaciones destacadas',growth:'Ventas extra frente al período anterior',conversion:'% de pedidos referidos validados (mínimo 5 pedidos)'};
 const states={pending:'En revisión',approved:'Aprobado',rejected:'Rechazado',reserved:'Reservado',ready:'Listo para entregar',cancelled:'Cancelado',delivered:'Entregado'};
 const actions={answer:'Enviar respuesta',dispute:'Enviar reclamación',seen:'Marcar como leído',stock:'Ajustar inventario',settings:'Guardar reglas',prize:'Añadir premio',challenge:'Crear reto',pause_prize:'Disponibilidad del premio',pause_challenge:'Disponibilidad del reto',exchange:'Cambiar reserva',reserve:'Reservar',review:'Revisar contenido',feature:'Galería',conversion:'Bonificar venta',submit:'Enviar a revisión',claim:'Reclamar premio',goal:'Elegir meta'};
 const cache=new Map();
 let session='',badge=null,header,version=0;
 function changed(){root.dispatchEvent(new Event('pth:reward-data'));}
 function reset(){
  version++;cache.clear();session='';badge=null;header?.remove();header=null;changed();
 }
 async function request(op,payload){
  const key=session;
  if(!key||root.navigator.onLine===false)throw Error('Conéctate para consultar tus puntos.');
  const result=await root.PTHSecureData.pointsWallet({operation:'rewards',op,payload});
  if(key!==session)throw Error('La sesión cambió.');
  if(result.error||!result.data)throw Error(result.error?.message||'Vuelve a consultar el saldo.');
  return result.data;
 }
 function read(screen,offset=0,force=false){
  const id=screen+offset,old=cache.get(id);
  if(!force&&old&&Date.now()-old.at<300000)return old.promise;
  const promise=request('read',{screen,offset}).catch(error=>{
   if(cache.get(id)?.promise===promise)cache.delete(id);throw error;
  });
  cache.set(id,{promise,at:Date.now()});return promise;
 }
 // The personal wallet can also supply this button without opening a seller rewards session.
 function showBalance(available,unread=0){
  const balance=byId('gestor-balance');
  if(!balance||!Number.isSafeInteger(available)||root.navigator.onLine===false){
   if(header)header.hidden=true;
   return;
  }
  if(!header){
   header=doc.createElement('button');header.type='button';header.id='rw-open';header.hidden=true;
   header.setAttribute('aria-haspopup','dialog');
   header.innerHTML='<span>Mis puntos</span><strong></strong>';
   header.onclick=()=>root.PTHPointsWallet.open();balance.after(header);
  }
  header.querySelector('strong').textContent='★ '+pts(available);header.classList.toggle('rw-new',unread>0);
  header.title='Mis puntos disponibles · '+pts(available)+(unread===1?' · 1 aviso sin leer':unread?' · '+unread+' avisos sin leer':'');
  header.setAttribute('aria-label',header.title);
  header.hidden=false;
 }
 function paint(){
  if(!badge)return;
  showBalance(badge.available,badge.unread);
  changed();
 }
 async function sync(key){
  if(session!==key){reset();session=key;}
  if(!key||!byId('gestor-balance')||root.navigator.onLine===false)return;
  try{
   const stamp=version,result=await read('badge');
   if(stamp!==version||session!==key||root.navigator.onLine===false||!result.cfg||!Number.isSafeInteger(result.available)||result===badge)return;
   badge=result;paint();
  }catch{if(session===key&&header)header.hidden=true;}
 }
 function value(p){
  if(!badge?.cfg.enabled||!p||root.navigator.onLine===false)return null;
  return badge.rules?.[p.id]??({pequeño:1,pequeno:1,mediano:2,grande:3}[String(p.tamaño_envio).toLowerCase().trim()]??null);
 }
 function label(p){
  const n=value(p);if(n===null)return '';
  return (badge.rules?.[p.id]!=null?'★ ':'')+pts(n)+(badge.cfg.manual?'':' por enlace');
 }
 function sorted(products,sort){
  if(!sort?.startsWith('pts_')||!badge?.cfg.enabled)return products;
  const need=Math.max(0,(badge.goal||0)-badge.available);
  if(sort==='pts_special')products=products.filter(p=>badge.rules?.[p.id]>0);
  if(sort==='pts_goal'&&need)products=products.filter(p=>value(p)>=need);
  const score=p=>sort==='pts_price'?(Number(p.precio)>0?value(p)/Number(p.precio):0):value(p)??-1;
  return [...products].sort((a,b)=>score(b)-score(a)||Number(b.comision)-Number(a.comision));
 }
 const bar=(now,target)=>`<progress max="${target}" value="${Math.min(now,target)}" aria-label="${now} de ${target}"></progress>`;
 const btn=(label,op,id='',state='',disabled=false)=>`<button type="button" data-rw="${op}" data-id="${esc(id)}" data-state="${state}" ${disabled?'disabled':''}>${esc(label)}</button>`;
 const tile=(title,info,extra='')=>`<article><strong>${esc(title)}</strong><p>${esc(info)}</p>${extra}</article>`;
 const grid=html=>`<div class="rw-grid">${html}</div>`;
 const empty=msg=>`<p class="rw-empty">${msg}</p>`;
 const field=(name,title,type='text',value='',extra='')=>`<label>${title}<input name="${name}" type="${type}" value="${esc(value)}" ${extra} ${type==='checkbox'?'':'required'}></label>`;
 const number=(key,title,value='',min=1,step=1)=>field(key,title,'number',value,`min="${min}" step="${step}"`);
 const check=(key,title,on)=>field(key,title,'checkbox','yes',on?'checked':'');
 const form=(op,body)=>`<form data-form="${op}">${body}<button class="rw-primary" type="submit">${actions[op]}</button></form>`;
 const options=values=>Object.entries(values).map(([key,name])=>`<option value="${key}">${name}</option>`).join('');
 const storeLink=c=>c.referral?`<a href="/?ref=${encodeURIComponent(c.referral)}" target="_blank" rel="noopener noreferrer">Tienda del creador ↗</a>`:'';
 const proof=c=>/^https:\/\/[^\s]+$/i.test(c.proof)?`<a href="${esc(c.proof)}" target="_blank" rel="noopener noreferrer">Ver publicación ↗</a>`:`<p>${esc(c.proof)}</p>`;
 function rules(cfg){
  return `<details id="rw-rules"><summary>Cómo sumar puntos</summary>
   <p>${cfg.enabled?'Cada equipo pequeño suma 1 punto, el mediano 2 y el grande 3. Las fichas con estrella tienen una regla especial.':'El programa está en pausa para nuevas ventas.'}</p>
   <p>${cfg.manual?'Cuentan las ventas por enlace, las manuales y las directas asociadas a tu cuenta.':'Solo cuentan los pedidos del cliente desde tu enlace. Los pedidos manuales no suman.'}
   ${cfg.settlement?'Los puntos se confirman tras la entrega y conciliación.':'Se confirman al entregar el pedido.'}
   ${cfg.team?'El comercial del equipo conserva sus puntos y el principal suma el doble.':''}</p>
   <p>Se conserva la regla de cada pedido. Una devolución revierte los puntos y puede cancelar reservas. Las comisiones se mantienen aparte.</p></details>`;
 }

 const sources={sale_credit:'Ventas',team:'Equipo',creative:'Contenido',challenge:'Retos',conversion:'Venta por contenido',visits:'Visitas',manual_credit:'Reconocimientos',reversal:'Reversos'};
 const subjects={sale:'Venta',team:'Equipo',visits:'Visitas',creative:'Contenido',challenge:'Reto',exchange:'Canje',other:'Otro motivo'};
 const replies={open:'En revisión',corrected:'Corregida',explained:'Aclarada',rejected:'Rechazada'};
 const lists={entries:'Movimientos',my_pending:'Por validar',my_exchanges:'Mis canjes',my_creations:'Mis envíos',notices:'Avisos',disputes:'Reclamaciones'};
 const filters={entries:sources,my_pending:{own:'Propias',team:'Equipo'},my_exchanges:{reserved:'Reservado',ready:'Listo',delivered:'Entregado',cancelled:'Cancelado'},
  my_creations:{pending:'En revisión',approved:'Aprobado',rejected:'Rechazado'},notices:{new:'Sin leer',seen:'Leídos'},disputes:replies};
 const linkTo=(screen,label='Ver todos')=>btn(label,'list',screen);
 const catalog=()=>typeof productosRaw==='undefined'?[]:productosRaw;
 const saleable=p=>typeof isProductCurrentlyAvailable==='function'?isProductCurrentlyAvailable(p):p.disponible==='SI';
 function simulator(items){
  const container=byId('cart-items');
  let card=byId('rw-estimate');
  if(!container||!session||!badge?.cfg.enabled||!items?.length||!root.gestorName||root.navigator.onLine===false||root.PTHOfflineStorefront?.usingCopy()){
   card?.remove();return;
  }
  if(!card){
   card=doc.createElement('details');card.id='rw-estimate';container.after(card);
  }
  const products=new Map(catalog().map(p=>[String(p.id),p]));
  let total=0,unknown=false;
  const breakdown=items.map(item=>{
   const n=value(products.get(String(item.id))||item),qty=Number(item.qty);
   if(n==null)unknown=true;else total+=n*qty;
   return `<li>${esc(item.nombre)} · ${qty} × ${n==null?'por confirmar':pts(n)}</li>`;
  }).join('');
  const direct=badge.cfg.manual,remain=badge.goal-badge.available-total;
  const timing=badge.cfg.settlement?'entrega y conciliación':'entrega';
  const result=badge.goal>badge.available&&!unknown?(remain>0?' Faltarían '+pts(remain)+' para tu meta.':' Alcanzarías tu meta.'):'';
  card.innerHTML=`<summary>Simular puntos · ${direct?'Pedido manual':'Por enlace'} · ${unknown?'Desde ':''}${pts(total)}</summary>
    <ul>${breakdown}</ul><p>${direct?'Este pedido podría sumar esos puntos.':'Un pedido manual suma 0 pts. Para sumar, el cliente debe comprar desde tu enlace.'}
    Se validan tras la ${timing}.${result} Las comisiones se calculan aparte.</p>`;
 }
 function suggestions(d){
  const goal=d.prizes.find(p=>p.id===d.goal),missing=goal?.price-d.available;
  if(!(missing>0)||!d.cfg.enabled||!goal.remaining||goal.funded===false)return '';
  const picks=catalog().filter(p=>saleable(p)&&value(p)>0).map(p=>({
   p,units:Math.ceil(missing/value(p)),sold:d.models?.[p.id]||0
  })).sort((a,b)=>Number(b.sold>0)-Number(a.sold>0)||a.units-b.units||b.sold-a.sold||Number(b.p.comision)-Number(a.p.comision)).slice(0,3);
  if(!picks.length)return '';
  return `<h3>Qué vender para llegar a tu meta</h3><p>Faltan ${pts(missing)}. Priorizamos tus ventas validadas de los últimos 90 días y los equipos que requieren menos unidades.${d.cfg.manual?'':' Comparte tu enlace.'}</p>${grid(picks.map(({p,units,sold})=>
   tile(p.nombre,units+(units===1?' unidad':' unidades')+' × '+pts(value(p))+' · '+usd(Math.round(100*Number(p.comision||0)))+' de comisión por unidad'+(sold?' · '+sold+' uds. validadas':''),btn('Ver ficha','product',p.id))).join(''))}`;
 }
 function quarter(d){
  const q=d.quarter;
  if(!q)return '';
  const s=q.self,levels=[['sales',1,'Primera venta'],['sales',10,'Diez ventas'],['team',1,'Equipo activo'],['creative',1,'Creador'],['visits',1,'200 visitas'],['wins',1,'Reto logrado'],['points',100,'100 puntos']];
  return `<section class="rw-quarter"><h3>Ranking trimestral</h3>
    <p>${date(q.start)} – ${date(q.end)} · ${pts(s.points||0)} ganados${q.place?' · Puesto '+q.place+' de '+q.participants:''}</p>
    <p>Los canjes y cobros mantienen tu posición. Se excluyen los créditos revertidos.</p>
    <details><summary>Clasificación y mis insignias</summary>
     <div class="rw-awards">${levels.map(([key,goal,label])=>`<span class="${s[key]>=goal?'rw-won':''}">${s[key]>=goal?'★ ':'☆ '}${label}</span>`).join('')}</div>
     <p>Las insignias reconocen logros del trimestre y no dan puntos adicionales.</p>
     ${q.board.length?q.board.map(r=>`<div class="rw-rank ${r.mine?'rw-mine':''}"><b>${r.pos}</b><span>${r.mine?'Tú':esc(r.alias)}</span><b>${pts(r.points)}</b></div>`).join(''):empty('Aún no hay puntos validados este trimestre.')}
    </details></section>`;
 }
 function countdown(p,today){
  const days=Math.round((Date.parse(p.starts>today?p.starts:p.ends)-Date.parse(today))/86400000);
  if(p.starts>today)return 'Abre en '+days+(days===1?' día':' días');
  return days===0?'Último día':days===1?'Cierra mañana':'Cierra en '+days+' días';
 }
 function calendar(d){
  const list=d.prizes.filter(p=>p.active).sort((a,b)=>a.starts.localeCompare(b.starts));
  if(!list.length)return '';
  return `<details><summary>Calendario de canjes · hora de Cuba</summary>${list.map(p=>`<p><b>${date(p.starts)} – ${date(p.ends)}</b> · ${esc(p.name)} · ${countdown(p,d.today)}${p.funded===false?' · Sin presupuesto':!p.remaining?' · Agotado':''}</p>`).join('')}</details>`;
 }
 function forecast(f){
  if(!f)return '';
  const fixed=f.held_cash*100+f.held_prizes;
  return `<details class="rw-forecast"><summary>Previsión de costos · ${pts(f.free)} disponibles</summary>
   ${grid(tile(usd(fixed),'Comprometido en cobros y equipos pendientes')+tile(usd(100*f.cash),'Máximo de cobros adicionales · '+f.eligible+' cuentas')+tile(pts(f.deficit),'Ajustes pendientes'))}
   <label>Porcentaje de cobros posibles <input type="range" min="0" max="100" step="5" value="100" data-scenario></label>
   <output aria-live="polite">100% · ${usd(fixed+100*f.cash)} en total</output>
   <p>El cálculo suma los compromisos vigentes y la parte elegida de los cobros posibles a 3 pts por USD, redondeados por cuenta. No incluye premios futuros sin reservar. No crea pagos.</p></details>`;
 }
 function disputeForm(){
  return `<details class="rw-dispute"><summary>Reclamar puntos faltantes</summary>
   <p>Indica el número del pedido, el enlace o la fecha del incidente. Evita datos personales del cliente.</p>${form('dispute',
   '<label>Motivo<select name="subject">'+options(subjects)+'</select></label>'+field('reference','Referencia','text','','minlength="2" maxlength="120"')+
   '<label class="rw-full">¿Qué ocurrió?<textarea name="note" minlength="8" maxlength="500" required></textarea></label>')}</details>`;
 }
 function cases(list,admin){
  return list.map(c=>tile((admin?c.nombre+' · ':'')+subjects[c.subject]+' · '+c.reference,date(c.created_at)+' · '+replies[c.state]+' · '+c.note,
   c.reply?`<p><b>Respuesta · ${date(c.answered_at)}</b> ${esc(c.reply)}</p>`:admin?
   btn('Revisar cuenta','account',c.id)+`<details><summary>Responder</summary><p>Si faltan puntos, corrige el movimiento en la cuenta antes de cerrar. Responder no cambia el saldo.</p>${form('answer',
    '<input type="hidden" name="id" value="'+esc(c.id)+'"><label>Resultado<select name="state">'+options({explained:'Aclarada',corrected:'Corrección registrada',rejected:'Rechazada'})+'</select></label>'+
    '<label>Respuesta<textarea name="note" required minlength="5" maxlength="400"></textarea></label>')}</details>`:'')).join('');
 }
 function activity(list,screen,admin,filter,search){
  const choices=admin?{disputes:'Reclamaciones'}:lists;
  const current=list.map(r=>r.id).filter(Boolean);
  const read=screen==='notices'&&list.some(n=>!n.seen_at)?btn('Marcar avisos hasta aquí como leídos','seen',current[0]):'';
  const parts={
   disputes:()=>cases(list,admin),
   entries:()=>list.map(m=>tile((m.points>0?'+':'')+pts(m.points)+' · '+(sources[m.kind]||'Venta restaurada'),date(m.created_at)+' · '+(m.order_reference?m.order_reference+' · ':'')+m.reason)).join(''),
   notices:()=>list.map(n=>tile((n.seen_at?'':'● ')+n.title,date(n.created_at)+' · '+n.detail)).join(''),
   my_pending:()=>list.map(o=>tile(o.order_reference||'Pedido',date(o.original_at)+' · '+o.why+' · '+pts(o.pts))).join(''),
   my_creations:()=>list.map(c=>tile(c.title,date(c.created_at)+' · '+states[c.state]+(c.state==='approved'?' · '+pts(c.points):'')+(c.note?' · '+c.note:''))).join('')
  };
  const html=screen==='my_exchanges'?exchanges(list,false):grid(parts[screen]());
  return `<form data-form="filter" class="rw-filter"><label>Actividad<select name="screen">${options(choices)}</select></label>
   <label>Filtro<select name="filter">${options({'':'Todos',...filters[screen]})}</select></label>
   <label>Buscar<input name="search" type="search" maxlength="120" value="${esc(search)}"></label>
   <button type="submit">Filtrar</button></form>
   ${!admin&&screen==='disputes'?disputeForm():''}${read}${list.length?html:empty('Sin resultados para esta selección.')}`;
 }

 function home(d){
  const g=d.prizes.find(p=>p.id===d.goal),n=d.available,missing=g?Math.max(0,g.price-n):0;
  const goal=g?`<p>${esc(g.name)} · ${pts(g.price)}</p>${bar(n,g.price)}<b>${g.funded===false?'Canje sin presupuesto':!g.remaining?'Premio agotado':missing?'Te faltan '+pts(missing):'Alcanzaste la meta'}</b>`:
   '<p>Elige un equipo para seguir tu avance.</p>';
  const visits=d.cfg.visit_bonus?
   tile('Tu enlace · '+d.clicks+' visitas','Faltan '+(200-d.clicks%200)+' para sumar '+pts(d.cfg.visit_bonus),bar(d.clicks%200,200)+'<p>Cuenta una interacción por conexión y enlace al día. Se excluyen repeticiones y visitas automáticas detectadas.</p>'+btn('Compartir por WhatsApp','share')):'';
  return `<div class="rw-hero"><div><small>DISPONIBLES</small><strong>${pts(n)}</strong>
   <p>${pts(d.reserved||0)} reservados · ${pts(d.redeemed||0)} canjeados</p></div><div>${goal}${btn(g?'Ver mi premio':'Ver premios','go','','prizes')}</div></div>
   ${rules(d.cfg)}
   <div class="rw-actions">${linkTo('notices','Avisos'+(d.unread?' · '+d.unread:''))}${linkTo('disputes','Reclamaciones')}</div>
   ${(d.recent||[]).map(n=>tile(n.title,n.detail)).join('')}
   ${suggestions(d)}${quarter(d)}${grid(visits+tile('Contenido del mes',d.cfg.creative_cap?d.approved+' de '+d.cfg.creative_cap+' aprobaciones · '+pts(d.cfg.creative_bonus)+' por pieza':'Convocatoria en pausa',btn('Ver contenido','go','','creative')))}
   ${d.team.length?'<h3>Tu equipo</h3>'+grid(d.team.map(t=>tile(t.nombre,t.sales+' ventas · '+pts(t.points)+' para ti')).join('')):''}
   <h3>Por validar</h3>${linkTo('my_pending','Ver y filtrar pedidos')}${d.pending_orders.length?grid(d.pending_orders.slice(0,3).map(o=>tile(o.order_reference||'Pedido',o.why+' · '+pts(o.pts))).join('')):empty('No hay pedidos pendientes de puntos.')}`;
 }
 function prizes(d,admin){
  const cards=d.prizes.map(p=>{
   const booked=p.booked||d.exchanges?.some(e=>e.prize===p.id&&['reserved','ready'].includes(e.state));
   const can=d.cfg.enabled&&p.starts<=d.today&&p.remaining>0&&p.funded!==false&&p.price<=d.available&&!booked;
   const extra=admin?btn(p.active?'Pausar':'Reactivar','pause_prize',p.id,String(!p.active))+btn('Ajustar inventario','stock',p.id):
    bar(d.available,p.price)+btn(d.goal===p.id?'Mi meta':'Elegir meta','goal',p.id,'',d.goal===p.id||!p.remaining||p.funded===false)+
    btn(booked?'Ya reservado':p.funded===false?'Sin presupuesto':!p.remaining?'Agotado':p.starts>d.today?'Próximamente':p.price>d.available?'Faltan '+pts(p.price-d.available):'Reservar','reserve',p.id,'',!can);
   return tile(p.name+' · '+pts(p.price),countdown(p,d.today)+' · '+date(p.starts)+' – '+date(p.ends)+' · '+p.remaining+' en inventario'+(p.funded===false?' · Canje sin presupuesto':'')+(admin?' · '+usd(p.cost_cents):''),extra);
  }).join('');
  return `<h3>Premios del trimestre</h3><p>${admin?'Usa fechas del mismo trimestre. El costo en USD se descuenta del presupuesto al reservar.':'Las reservas y los cobros comparten saldo. Elegir una meta no aparta el equipo. Conservas los puntos que no uses.'}</p>
    ${admin?form('prize',field('name','Electrodoméstico','text','','maxlength="90"')+number('price','Precio en puntos')+number('cost_cents','Costo en USD','',0.01,0.01)+number('stock','Unidades')+dates(d.today)):''}
    ${calendar(d)}${cards?grid(cards):empty('No hay premios publicados para estas fechas.')}
    ${admin?'':'<h3>Mis canjes</h3>'+linkTo('my_exchanges','Ver y filtrar canjes')+exchanges(d.exchanges.slice(0,3),false)}`;
 }
 function exchanges(list,admin){
  return list.length?grid(list.map(e=>tile((admin?e.nombre+' · ':'')+e.name+' · '+pts(e.points),date(e.created_at)+' · '+states[e.state]+(e.note?' · '+e.note:''),
    (admin&&e.state==='reserved'?btn('Listo para entregar','exchange',e.id,'ready'):'')+
    (admin&&e.state==='ready'?btn('Confirmar entrega','exchange',e.id,'delivered'):'')+
    (e.state==='reserved'||admin&&e.state==='ready'?btn('Cancelar reserva','exchange',e.id,'cancelled'):''))).join('')):empty('No hay canjes registrados.');
 }
 function dates(today){return field('starts','Desde','date',today)+field('ends','Hasta','date',today);}
 function challenges(d,admin){
  const catalog=admin && typeof productosRaw!=='undefined' ? productosRaw : [];
  const productField=admin?'<label hidden>Producto<input list="rw-products" name="product_id" disabled><datalist id="rw-products">'+
   catalog.map(p=>`<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')+'</datalist></label>':'';
  const cards=d.challenges.map(h=>{
   const left=h.winners-h.claimed,ended=h.ends<d.today;
   const eligible=ended&&left>0&&!h.won&&h.progress>=h.target;
   const status=h.won?'Premio recibido':!left?'Sin cupos':!ended?'En curso':eligible?'Reclamar '+pts(h.bonus):'Meta sin alcanzar';
   return tile(h.title+' · '+pts(h.bonus),metric[h.metric]+(h.product_name?' · '+h.product_name:'')+' · '+(admin?'Meta ':h.progress+' / ')+h.target+' · '+left+' cupos · '+date(h.starts)+' – '+date(h.ends),
    admin?btn(h.active?'Pausar':'Reactivar','pause_challenge',h.id,String(!h.active)):bar(h.progress,h.target)+btn(h.starts>d.today?'Próximamente':status,'claim',h.id,'',!eligible));
  }).join('');
  return `<h3>Retos y concursos</h3><p>Una venta por compra validada. Reclama durante los 30 días posteriores al cierre, hasta agotar los cupos. Se usa la hora de Cuba.</p>
   ${admin?form('challenge',field('title','Nombre del reto','text','','maxlength="100"')+'<label>Tipo<select name="metric">'+options(metric)+'</select></label>'+productField+number('target','Meta',1)+number('bonus','Puntos extra')+number('winners','Cupos',1)+dates(d.today)):''}
   ${cards?grid(cards):empty('No hay retos disponibles.')}`;
 }
 function creative(d,slug){
  const c=d.cfg;
  return `<h3>Comparte tu creatividad</h3>${c.creative_cap&&c.creative_bonus&&c.enabled?`<p>${pts(c.creative_bonus)} por aprobación · ${d.approved} de ${c.creative_cap} este mes. ${c.conversion_bonus?pts(c.conversion_bonus)+' adicionales por compra atribuida y verificada.':''} Incluye el logo, tu contacto y tu enlace personal.</p>${form('submit',
   (slug?'<input type="hidden" name="studio_slug" value="'+slug+'"><strong>Magic Studio · '+slug+'</strong>':'')+
   field('title','Título','text','','maxlength="100"')+'<label>Formato<select name="medium">'+options({video:'Video',historia:'Historia',promoción:'Promoción',...(!slug?{idea:'Idea para realizar'}:{})})+'</select></label>'+
   '<label class="rw-full">Enlace HTTPS de la publicación o descripción de la idea<textarea name="proof" required minlength="6" maxlength="600"></textarea></label>'+
   check('consent','Autorizo a destacar mi publicación en la galería y las redes oficiales.',false))}`:empty('No se reciben nuevos contenidos por ahora.')}
   <h3>Mis envíos</h3>${linkTo('my_creations','Ver y filtrar envíos')}${d.creations.length?grid(d.creations.slice(0,3).map(c=>tile(c.title,states[c.state]+(c.featured?' · Destacado':'')+(c.state==='approved'?' · +'+pts(c.points):'')+(c.note?' · '+c.note:''))).join('')):empty('Aún no has enviado contenido.')}
   <h3>Galería destacada</h3>${d.gallery.length?grid(d.gallery.map(c=>tile(c.title,c.medium,proof(c)+storeLink(c))).join('')):empty('Aquí aparecerán las publicaciones autorizadas.')}`;
 }
 function moderation(rows,cfg){
  return rows.length?grid(rows.map(c=>tile(c.nombre+' · '+c.title,states[c.state]+' · '+c.medium+' · '+pts(c.points)+(c.studio_slug?' · Studio '+c.studio_slug:'')+(c.note?' · '+c.note:''),
   proof(c)+(c.consent?storeLink(c):'')+(c.state==='pending'?btn('Aprobar','review',c.id,'approved')+btn('Rechazar','review',c.id,'rejected'):
   c.state==='approved'&&c.medium!=='idea'?((c.consent?btn(c.featured?'Quitar de galería':'Destacar','feature',c.id,String(!c.featured)):'')+
   (cfg.conversion_bonus?btn('Bonificar venta · '+pts(cfg.conversion_bonus),'conversion',c.id):'')):''))).join('')):empty('Sin contenidos que revisar.');
 }
 function management(d){
  const c=d.cfg;
  return `<h3>Balance del trimestre</h3>${grid(tile(pts(d.issued),'Emitidos netos')+tile(pts(d.committed),'Reservados ahora')+
   tile(usd(d.budget_used)+' de '+usd(c.prize_budget),'Equipos reservados y entregados')+tile(usd(d.prize_cost),'Equipos entregados')+
   tile(usd(d.cash_paid*100),'Efectivo neto')+tile(d.pending+' contenidos · '+d.reserved+' canjes','Pendientes de gestión'))}
   ${forecast(d.forecast)}<h3>Reglas para nuevas operaciones</h3><p>Los pedidos previos conservan sus reglas. Un cero en los bonos o límites pausa esa opción. El cobro en efectivo ${c.cash?'está activo':'está en pausa'} y se gestiona por separado.</p>
   ${form('settings',check('manual','Incluir pedidos manuales y directos asociados',c.manual)+check('settlement','Exigir conciliación tras entregar',c.settlement)+
    check('team','Dar el doble al principal por ventas del comercial del equipo',c.team)+number('visit_bonus','Puntos por 200 visitas válidas',c.visit_bonus,0)+
    number('creative_bonus','Puntos por contenido',c.creative_bonus,0)+number('creative_cap','Aprobaciones por cuenta al mes',c.creative_cap,0)+
    number('conversion_bonus','Bono por venta atribuida',c.conversion_bonus,0)+number('prize_budget','Presupuesto trimestral en USD',c.prize_budget/100,0,0.01))}`;
 }

 function mount(host,{admin=false,history,cash,onChange,openAccount,request:send}){
  const key=session;
  const api=(op,payload)=>send({operation:'rewards',op,payload});
  host.className='rw';
  let slug=!admin&&/^#premiar=([a-z0-9]{7})$/.exec(location.hash)?.[1];
  if(slug)root.history.replaceState(null,'',location.pathname+location.search);
  let tab=admin?'admin':slug?'creative':'home',offset=0,busy=false,revision=0,d,rows=[];
  const tabs=admin?{admin:'Reglas',prizes:'Premios',challenges:'Retos',review:'Contenidos',deliveries:'Entregas',disputes:'Reclamaciones',audit:'Registro'}:
   {home:'Resumen',prizes:'Premios',challenges:'Retos',creative:'Contenido',activity:'Actividad',history:'Historial',cash:'Cobrar'};
  let screen=admin?'disputes':'entries',filter='',search='';
  const isList=()=>tab==='activity'||tab==='disputes';
  const paged=()=>isList()||['review','deliveries','audit'].includes(tab);
  const alive=()=>host.isConnected&&key===session;
  host.innerHTML='<nav aria-label="Recompensas"></nav><p role="status"></p><section class="rw-body"></section>';
  const [nav,status,body]=host.children;
  function draw(){
   nav.innerHTML=Object.entries(tabs).filter(([id])=>id!=='cash'||d.cfg.cash||cash?.childElementCount).map(([id,label])=>
    `<button type="button" data-tab="${id}" aria-pressed="${id===tab}">${label}${id==='disputes'&&d.open_disputes?' · '+d.open_disputes:''}</button>`).join('');
   if(history)history.hidden=tab!=='history';
   if(cash)cash.hidden=tab!=='cash';
   const pages=rows.slice(0,30);
   const render={home:()=>home(d),prizes:()=>prizes(d,admin),challenges:()=>challenges(d,admin),creative:()=>creative(d,slug),
    admin:()=>management(d),review:()=>moderation(pages,d.cfg),deliveries:()=>exchanges(pages,true),
    audit:()=>pages.map(r=>tile(r.nombre+' · '+(actions[r.op]||r.op),date(r.created_at)+' · '+JSON.stringify(r.changes))).join('')||empty('Sin cambios registrados.')};
   body.innerHTML=(isList()?activity(pages,screen,admin,filter,search):render[tab]?.()||'')+(paged()?(offset?btn('Anterior','back'):'')+(rows.length>30?btn('Siguiente','next'):''):'');
   if(isList()){
    const form=body.querySelector('[data-form=filter]');
    form.elements.screen.value=screen;form.elements.filter.value=filter;
   }
  }
  async function refresh(message='',full=true){
   if(!alive())return;
   const ticket=++revision;
   status.textContent='Consultando recompensas…';
   try{
    if(full){
     const data=await api('read',{screen:admin?'admin':'center'});
     if(!alive()||revision!==ticket)return;
     if(!data.cfg){host.hidden=true;return;}
     d=data;
     if(!admin&&badge){
      version++;badge.unread=d.unread;badge.available=d.available;badge.cfg=d.cfg;badge.goal=d.prizes.find(p=>p.id===d.goal)?.price;
      cache.set('badge0',{at:Date.now(),promise:Promise.resolve(badge)});paint();
     }
    }
    if(paged()){
     const list=await api('read',isList()?{screen,offset,filter,search}:{screen:tab,offset});
     if(!alive()||revision!==ticket)return;
     rows=list.rows||[];
    }
    draw();status.textContent=message;
   }catch(error){
    if(!alive()||revision!==ticket||error.stale)return;
    if(header&&!admin)header.hidden=true;
    status.textContent=message+' '+error.message;
    body.innerHTML=btn('Volver a consultar','reload');
    if(history)history.hidden=false;if(cash)cash.hidden=false;
   }
  }
  function select(id){
   if(Object.hasOwn(lists,id)&&!admin){screen=id;id='activity';}
   if(id==='activity'||id==='disputes'){filter='';search='';}
   tab=id;offset=0;revision++;status.textContent='';
   if(paged()){body.replaceChildren();void refresh('',false);}else draw();
   nav.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  // Retries with an unchanged payload use the original operation key.
  const attempts=new Map();
  async function write(op,payload){
   if(busy||!alive())return;
   const serial=JSON.stringify([op,payload]);
   if(!attempts.has(serial))attempts.set(serial,root.crypto.randomUUID());
   busy=true;host.inert=true;status.textContent='Guardando…';
   try{
    const saved=await api(op,{...payload,key:attempts.get(serial)});
    if(saved.ok!==true)throw Error('Actualiza para comprobar el resultado.');
    if(!alive())return;
    attempts.delete(serial);cache.clear();
    if(op==='submit')slug=null;
    if(op==='dispute'||op==='answer'||op==='seen'){filter='';search='';offset=0;}
    if(op==='reserve')tab='prizes';
    if(op==='settings'&&session)void sync(session);
    await refresh('Cambio registrado.');await onChange?.();
   }catch(error){if(alive()&&!error.stale)status.textContent=error.message;}
   finally{host.inert=false;busy=false;}
  }
  host.addEventListener('input',e=>{
   if(!e.target.hasAttribute('data-scenario'))return;
   const f=d.forecast,n=Number(e.target.value);
   body.querySelector('output').textContent=n+'% · '+usd(f.held_cash*100+f.held_prizes+f.cash*n)+' en total';
  });
  host.addEventListener('change',e=>{
   if(e.target.name==='screen'&&!admin)return select(e.target.value);
   if(e.target.name!=='metric')return;
   const input=e.target.form.elements.product_id;
   input.required=e.target.value==='product';input.disabled=input.parentElement.hidden=!input.required;
  });
  host.addEventListener('submit',e=>{
   e.preventDefault();
   const form=e.target,op=form.dataset.form,data=Object.fromEntries(new FormData(form));
   if(op==='filter'){filter=data.filter;search=data.search;offset=0;return void refresh('',false);}
   for(const control of form.elements){
    if(control.type==='checkbox')data[control.name]=control.checked;
    if(control.type==='number')data[control.name]=Number(control.value);
   }
   for(const name of ['cost_cents','prize_budget'])if(name in data)data[name]=Math.round(100*data[name]);
   if(op==='settings')data.revision=d.cfg.revision;
   if(admin&&!root.confirm('¿'+actions[op]+' con estos valores?'))return;
   void write(op,data);
  });
  host.addEventListener('click',e=>{
   const target=e.target.closest('button');
   if(!target||busy||target.type==='submit')return;
   const {tab:next,rw:op,id,state}=target.dataset;
   if(next||op==='go')return select(next||state);
   if(op==='list')return select(id);
   if(op==='seen')return void write(op,{through:id});
   if(op==='account'&&admin){
    const c=rows.find(r=>r.id===id);if(c)openAccount?.({id:c.owner,name:c.nombre});return;
   }
   if(op==='product'){
    const p=catalog().find(p=>String(p.id)===id);
    if(!p||!saleable(p)){status.textContent='El equipo ya no está disponible.';return;}
    host.closest('dialog')?.close();root.openDetail(p.nombre,false,false,p.id);return;
   }
   if(op==='share')return void root.shareGestorStoreLink('wa');
   if(op==='reload')return void refresh();
   if(['next','back'].includes(op)){offset+=op==='next'?30:-30;return void refresh('',false);}
   const data={id};
   if(['feature','pause_challenge','pause_prize'].includes(op))data.active=state==='true';
   if(['review','exchange'].includes(op))data.state=state;
   if(op==='reserve'){
    const p=d.prizes.find(p=>p.id===id);data.price=p.price;
    if(!root.confirm('¿Reservar '+p.name+' por '+pts(p.price)+'? Quedarán '+pts(d.available-p.price)+' disponibles.'))return;
   }else if(op==='stock'){
    const p=d.prizes.find(p=>p.id===id);
    const qty=root.prompt('Unidades totales de '+p.name+', incluidas las reservadas y entregadas',p.stock);
    if(qty===null)return;
    if(!/^\d+$/.test(qty)||Number(qty)>10000){status.textContent='Indica entre 0 y 10 000 unidades.';return;}
    data.previous=p.stock;data.stock=Number(qty);
    if(!root.confirm('¿Cambiar de '+p.stock+' a '+data.stock+' unidades?'))return;
   }else if(op==='conversion'){
    data.reference=root.prompt('Referencia del pedido referido que generó la publicación')?.trim();
    if(!data.reference)return;
   }else if(op!=='goal'&&!root.confirm('¿'+target.textContent+'?'))return;
   if(admin&&(['rejected','cancelled'].includes(state)||op==='conversion')){
    data.note=root.prompt('Indica el motivo o la evidencia verificada')?.trim();if(!data.note)return;
   }
   void write(op,data);
  });
  void refresh();
  return {refresh:()=>refresh()};
 }
 root.addEventListener('pth:reward-data',()=>simulator(typeof cart==='undefined'?[]:cart));
 root.PTHRewards={simulator,mount,reset,sync,showBalance,value,label,sorted,results:()=>read('results'),get badge(){return badge;}};
 root.addEventListener('offline',()=>{cache.clear();badge=null;if(header)header.hidden=true;changed();});
 root.addEventListener('focus',()=>{if(session&&!doc.hidden&&!byId('pth-points-dialog')?.open)void sync(session);});
 root.addEventListener('online',()=>{if(session)void sync(session);});
})(window);
