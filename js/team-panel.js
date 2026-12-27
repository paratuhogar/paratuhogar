'use strict';
let snapshot={}, pageKey='', pageRequest=0, debounce, reportRequest=0;
const modern=()=>currentParent?.teamVersion===2;
const reportCache=new Map();
const age=value=>(Date.now()-Date.parse(value))/86400000;
const notesByMember=new Map();
const noteFor=g=>notesByMember.get(g.id)||{};
const stage=g=>noteFor(g).stage||'Nueva';
const orderCount=record=>record.orders.length+Number(record.summary?.orders||0);
const sum=(rows,key)=>rows.reduce((v,r)=>v+Math.round(100*Number(r[key]||0)),0)/100;
const stats=values=>'<div class="metrics">'+Object.entries(values).map(([label,value])=>'<div>'+escapeText(label)+'<b>'+escapeText(value)+'</b></div>').join('')+'</div>';
const full=()=>!failed.size&&!loading;
function clearTeam(){
 snapshot={};reportCache.clear();notesByMember.clear();invalidatePages();reportRequest++;
 $('tool-content').replaceChildren();
}
async function teamCall(operation,params={}){
 if(!sameSession())throw Error('Sesión cerrada.');
 const {data,error}=await PTHSecureData.team({operation,...params});
 if(!sameSession()||error)throw Error(error?.message||'Actualiza el panel.');
 return data;
}
function tool(title,html){
 $('tool-content').oninput=null;
 $('tool-heading').textContent=title;$('tool-alert').textContent='';
 $('tool-content').innerHTML=html;
 if(!$('tool').open)$('tool').showModal();
 $('tool').scrollTop=0;
}
async function guarded(button,fn){
 if(button.disabled||!sameSession())return;
 button.disabled=true;
 try{await fn();}
 catch(e){if($('tool').open)$('tool-alert').textContent=e.message;else notify(e.message);}
 finally{button.disabled=false;}
}
function invalidatePages(){
 clearTimeout(debounce);pageKey='';pageRequest++;
}
function pageReady(){
 const query=$('query').value.trim().replace(/^#/,'');
 const filter=$('filter').value,key=JSON.stringify([page,query,filter]);
 if(pageKey===key)return true;
 invalidatePages();
 const request=pageRequest;
 $('items').textContent='Consultando entregas…';$('detail').replaceChildren();$('pages').hidden=true;
 $('panel-title').textContent='Nómina';$('count').textContent='';
 if(loading)return false;
 debounce=setTimeout(async()=>{
  try{
   const rows=await teamCall('payroll',{offset:page*pageSize,filter,query});
   if(request!==pageRequest)return;
   if(!rows.length&&page>0)return goPage(page-1);
   lists.nominas=nominasList=rows;pageKey=key;render();
  }catch(e){
   if(request===pageRequest&&currentParent){
    $('items').innerHTML='<button onclick="render()">Reintentar consulta</button>';notify(e.message);
   }
  }
 },query?220:0);
 return false;
}
function mergeTotals(){
 notesByMember.clear();
 for(const n of snapshot.notes||[])notesByMember.set(n.member_id,n);
 for(const row of snapshot.totals||[]){
  const record=sales.get(row.member_id);
  if(!record)continue;
  record.summary=row;record.delivered=Number(row.delivered);record.pending+=Number(row.pending);
 }
 for(const [id,r] of sales){
  const delivered=r.orders.filter(p=>p.estado==='Entregado');
  r.due=Number(r.summary?.due??sum(delivered.filter(p=>p.pago_subgestor!=='Pagado'),'comision_subgestor'));
  r.last=[r.summary?.last_order,...r.orders.map(p=>p.fecha||p.created_at)].filter(Boolean).sort().at(-1);
 }
}
function teamMatch(g,f){
 const r=sales.get(g.id);
 if(!f||f==='best')return true;
 if(f==='new')return age(g.created_at)<=7;
 if(f==='none')return !r.delivered;
 if(f==='due')return r.due>0;
 if(f==='7'||f==='30')return g.estado==='activo'&&age(r.last||g.created_at)>=Number(f);
 return f===g.estado;
}
function updateTools(){
 const payroll=tab==='nominas'&&modern(), waiting=lists.solicitudes.filter(g=>stage(g)!=='Archivada'&&age(g.created_at)>=1).length;
 $('batch').hidden=$('receipts').hidden=!payroll;
 $('batch').disabled=!full()||!snapshot.due;
 $('attention').textContent=waiting?waiting+(waiting===1?' solicitud':' solicitudes')+' con más de 24 h':'';
 $('suggest').hidden=!waiting||tab==='solicitudes';
 $('suggest').onclick=()=>switchTab('solicitudes');
 updateAlerts();
 if(tab==='invitar')$('funnel').innerHTML=full()?funnel():'';
 if(!$('report').hidden)report(Number($('period')?.value||30));
}
function funnel(){
 const visits=snapshot.visits||{}, active=lists.equipo.filter(g=>g.estado==='activo');
 const bySource=new Map();
 for(const g of miembros){
  if(!g.team_source)continue;
  const counts=bySource.get(g.team_source)||[0,0,0];
  counts[0]++;if(g.estado==='activo')counts[1]++;if(sales.get(g.id)?.delivered)counts[2]++;
  bySource.set(g.team_source,counts);
 }
 return '<h3>Captación acumulada</h3>'+stats({...modern()&&{'Visitas registradas':Object.values(visits).reduce((a,b)=>a+Number(b),0)},'Registros':miembros.length,'Activos':active.length,'Aprobados':lists.equipo.length,'Con entregas':lists.equipo.filter(g=>sales.get(g.id).delivered).length,'Recurrentes':lists.equipo.filter(g=>sales.get(g.id).delivered>1).length})+
 [...new Set([...Object.keys(visits),...bySource.keys()])].map(c=>{
   const [joined,active,sold]=bySource.get(c)||[0,0,0];
   const [channel,version,tone]=c.split('-');
   const label=channel.replace(/^grupo(\d+)$/,'Grupo $1')+(version?' · Anuncio '+version+' · '+['Cercano','Profesional','Breve','Entusiasta'][tone-1]:'');
   return '<p><b>'+escapeText(label)+'</b><br>'+Number(visits[c]||0)+' visitas · '+joined+' registros · '+active+' activos · '+sold+' con entregas</p>';
  }).join('');
}
function reviewHints(r){
 const h=Math.max(0,Math.floor(age(r.created_at)*24));
 return '<p class="hint">'+(Number.isFinite(h)?(h||'Menos de 1')+' h en espera. ':'')+(r.duplicate?'Revisa si está duplicado. Coinciden teléfono y producto. ':'')+(!r.telefono||!r.direccion?'Faltan datos de entrega.':'')+'</p>';
}
function memberExtras(g,applicant){
 const n=noteFor(g),r=sales.get(g.id);
 let html='<div class="actions">'+(applicant?action('contact','Contactar','chat','green'):action('shop','Ver tienda')+action('coach','Acompañar'))+
 (modern()?action('notes',applicant?'Seguimiento':'Notas y objetivos')+(!applicant&&g.estado==='activo'?action('recover','Recuperar acceso'):''):'')+'</div>';
 if(applicant&&modern()&&stage(g)==='Archivada')html+=action('remove','Eliminar definitivamente',null,'danger');
 if(applicant)html+='<p>'+escapeText(stage(g))+' · '+escapeText(g.team_source||'Sin canal registrado')+(age(g.created_at)>=1?' · Más de 24 h':'')+'</p>';
 else if(full()){
  const s=r.summary||{},d=r.orders.filter(o=>o.estado==='Entregado'),earned=s.earned??sum(d,'comision_subgestor');
  html+=stats({'Ventas':usd(s.volume??sum(d,'total')),'Tu parte':usd(s.gain??(sum(d,'comision_total')-earned)),'Pagado':earned<r.due?'Sin confirmar':usd(earned-r.due),'Por pagar':usd(r.due),'Entregas':r.delivered+' / '+orderCount(r),'Último pedido':date(r.last),'Primera entrega':date(s.first_sale||d.at(-1)?.fecha),'Comisiones':usd(earned),'Venta media':r.delivered?usd((s.volume??sum(d,'total'))/r.delivered):'—'})+
   '<p>Entrega efectiva · '+(orderCount(r)?Math.round(100*r.delivered/orderCount(r))+' %':'Aún sin pedidos')+' · Entregas sobre pedidos totales, incluidos pendientes y cancelados.</p>'+
   (n.goal?'<p>Objetivo de entregas · '+r.delivered+' de '+n.goal+'</p>':'');
 }
 return html+(n.note?'<p class="hint">'+escapeText(n.note)+'</p>':'');
}
const steps=['Cuenta creada','Entró al catálogo','Obtuvo su enlace','Compartió un producto','Registró un pedido'];
function editMember(g,archive=false){
 const n=noteFor(g), applicant=g.estado==='pendiente_subgestor';
 const choices=applicant?['Nueva','Contactado','Pospuesta','Archivada']:['Formación','En seguimiento'];
 tool(archive?'Archivar solicitud':g.nombre,`<form id="follow"><label>Estado<select id="stage">${choices.map(c=>'<option>'+c+'</option>').join('')}</select></label>
 <label>Notas privadas o motivo del archivo<textarea id="note" rows="4" maxlength="800">${escapeText(n.note)}</textarea></label>
 ${applicant?'<p>Archivar retira la solicitud de pendientes. Puedes recuperarla con el filtro Archivadas.</p>':
 '<label>Meta de entregas acumuladas<input type="number" id="goal" min="0" max="100000" value="'+(n.goal||0)+'"></label><h3>Primeros pasos confirmados</h3>'+steps.map((s,i)=>'<label><input type="checkbox" name="step" '+((n.steps??1)&(1<<i)?'checked':'')+'> '+s+'</label>').join('')}
 <button class="primary">Guardar seguimiento</button></form>`);
 $('stage').value=archive?'Archivada':choices.includes(n.stage)?n.stage:choices[0];
 $('follow').onsubmit=e=>{
  e.preventDefault();
  guarded(e.submitter,async()=>{
   const stage=$('stage').value,note=$('note').value.trim();
   if(stage==='Archivada'&&!note)throw Error('Indica el motivo para archivar.');
   await teamCall('notes',{member:g.id,stage,note,goal:Number($('goal')?.value||0),steps:[...document.querySelectorAll('[name=step]')].reduce((v,x,i)=>v+(x.checked?1<<i:0),0)});
   $('tool').close();await loadData('team');
  });
 };
}
async function memberAction(g,cmd){
 const number=phone(g.telefono);
 if(cmd==='remove'&&stage(g)==='Archivada')return updateAccount(g,'decline');
 if(cmd==='notes')return editMember(g);
 if(cmd==='contact')return openWhatsApp(number,'Hola, '+g.nombre+'. Recibí tu solicitud en Para Tu Hogar. ¿Quieres que repasemos cómo se vende y cuándo se cobra?');
 if(cmd==='shop'){
  const url=new URL('index.html',location.href);url.searchParams.set('ref',g.id);url.searchParams.set('contact',number);
  url.searchParams.set('vista','cliente');
  return window.open(url.href,'_blank','noopener,noreferrer');
 }
 if(cmd==='recover'&&confirm('¿Crear un enlace de un solo uso para el teléfono registrado de '+g.nombre+'? Vence en 15 minutos.')){
  const data=await teamCall('recover',{member:g.id});
  openWhatsApp(phone(data.phone),'Cambia tu contraseña en Para Tu Hogar. Este enlace es privado y vence en 15 minutos. '+new URL('recuperar-equipo.html#'+data.token,location.href));
 }
 if(cmd==='coach'){
  const texts=['Entra con tu teléfono y contraseña y abre el catálogo. Te ayudo si tienes dudas.','Abre un producto disponible, pulsa Compartir y envía tu enlace personal.','¿Te ayudo a preparar tu primera venta? Podemos revisar juntos un pedido.','¡Felicidades por tu primera entrega!','¿Quieres retomar las ventas esta semana? Te ayudo a elegir productos.','¡Felicidades por alcanzar tu objetivo de ventas!'];
  tool('Acompañar a '+g.nombre,texts.map((t,i)=>'<button data-coach="'+i+'">'+t+'</button>').join(''));
  document.querySelectorAll('[data-coach]').forEach(b=>b.onclick=()=>openWhatsApp(number,'Hola, '+g.nombre+'. '+b.textContent));
 }
}
$('overview').onclick=()=>{
 const open=$('report').hidden;
 $('report').hidden=!open;$('overview').setAttribute('aria-expanded',open);if(open)report();
};
async function report(days=30){
 const request=++reportRequest, box=$('report');
 if(!full()){box.textContent='Espera a que se completen los datos del equipo.';return;}
 box.innerHTML='<div class="topline"><h2>Resultados</h2><select aria-label="Período" id="period">'+[7,30,90,365].map(n=>'<option value="'+n+'">'+n+' días</option>').join('')+'</select></div><div id="numbers">Calculando…</div>';
 $('period').value=days;$('period').onchange=e=>report(Number(e.target.value));
 try{
  const data=modern()?(reportCache.get(days)||await teamCall('report',{days})):{rows:historial.filter(p=>age(p.fecha)<days*2).map(p=>{
   const ok=p.estado==='Entregado';
   return {...p,orders:1,recent:age(p.fecha)<days,delivered:+ok,cancelled:+(p.estado==='Cancelado'),volume:ok?p.total:0,earned:ok?p.comision_subgestor:0,gain:ok?p.comision_total-p.comision_subgestor:0,paid:ok&&p.pago_subgestor==='Pagado'?p.comision_subgestor:0};
  })};
  if(request!==reportRequest)return;
  if(modern())reportCache.set(days,data);
  const rows=data.rows.filter(r=>r.recent),previous=sum(data.rows.filter(r=>!r.recent),'volume');
  const volume=sum(rows,'volume'),orders=sum(rows,'orders'),delivered=sum(rows,'delivered');
  const top=new Map();
  for(const r of rows)if(r.subgestor_nombre)top.set(r.subgestor_nombre,(top.get(r.subgestor_nombre)||0)+Number(r.delivered));
  const max=Math.max(1,...(data.days||[]).map(d=>d.volume));
  $('numbers').innerHTML=stats({'Ventas entregadas':usd(volume),'Tu ganancia':usd(sum(rows,'gain')),'Total del equipo':usd(sum(rows,'earned')),'Ya liquidado':usd(sum(rows,'paid')),'Por liquidar':usd(sum(rows,'earned')-sum(rows,'paid')),'Pedidos':orders,'Cancelados':sum(rows,'cancelled'),'Entregados':delivered,'Tasa de entrega':orders?Math.round(100*delivered/orders)+'%':'—','Venta media':delivered?usd(volume/delivered):'—'})+
  '<p>Por fecha de pedido · Período anterior '+usd(previous)+' · Diferencia '+usd(volume-previous)+'</p>'+
  '<div class="trend">'+(data.days||[]).map(d=>'<button style="height:'+Math.max(6,100*d.volume/max)+'%" title="'+escapeText(d.day+' · '+usd(d.volume))+'" onclick="this.parentElement.nextElementSibling.textContent=this.title"></button>').join('')+'</div><small>Ventas por día con entregas</small>'+
  '<div class="recruit"><div><h3>Entregas por vendedor</h3>'+[...top].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([name,n])=>'<p>'+escapeText(name)+' · '+n+'</p>').join('')+'</div><div><h3>Productos destacados</h3>'+(data.products||[]).map(r=>'<p>'+escapeText(r.producto)+' · '+r.qty+'</p>').join('')+'</div></div>'+funnel();
 }catch(e){if(request===reportRequest)box.textContent=e.message;}
}
$('batch').onclick=()=>guarded($('batch'),()=>batch());
async function batch(row){
 const members=lists.equipo.filter(g=>sales.get(g.id).due>0||g.id===row?.member_id);
 if(row&&!members.some(g=>g.id===row.member_id))throw Error('Vendedor sin identificación única. Consulta a administración.');
 tool('Registrar liquidación','<label>Subgestor<select id="recipient"></select></label><div id="payment"></div>');
 const select=$('recipient');
 members.forEach(g=>select.add(new Option(g.nombre+' · '+usd(sales.get(g.id).due),g.id)));
 if(row){select.value=row.member_id;select.disabled=true;}
 async function refresh(){
  const member=select.value;
  $('payment').textContent='Consultando comisiones…';
  if(!member)throw Error('No hay saldos identificados. Revisa los pedidos sin vendedor único.');
  const rows=row?[row]:await teamCall('due',{member});
  if(!select.isConnected||member!==select.value)return;
  $('payment').innerHTML=`<form id="settle"><p>Solo después de transferir. Hasta 100 pedidos por operación.</p>
  <label><input type="checkbox" id="allPay" checked> Seleccionar todos</label><div class="scroll-list">
  ${rows.map(p=>'<label><input name="paid" type="checkbox" checked> #'+escapeText(p.orden_dia)+' · '+date(p.fecha)+' · '+usd(p.comision_subgestor)+'</label>').join('')}</div>
  <label>Fecha de pago<input id="paidDate" type="date" required></label>
  <label>Método<select id="method"><option>Transferencia</option><option>Efectivo</option><option>Otro</option></select></label>
  <label>Referencia del comprobante<input id="reference" maxlength="100"></label>
  <label>Comprobante privado (opcional)<input id="proof" type="file" accept="image/*"></label><p>Recorta los datos bancarios innecesarios antes de adjuntar.</p>
  <label>Observaciones<textarea id="payNote" maxlength="300"></textarea></label>
  <button class="primary"></button></form>`;
  const form=$('settle'),boxes=[...form.querySelectorAll('[name=paid]')],submit=form.querySelector('button');
  const today=new Date();today.setMinutes(today.getMinutes()-today.getTimezoneOffset());
  $('paidDate').value=$('paidDate').max=today.toISOString().slice(0,10);
  const selected=()=>rows.filter((_,i)=>boxes[i].checked);
  function sync(){
   const list=selected();submit.disabled=!list.length;
   $('allPay').checked=list.length===rows.length;
   submit.textContent='Registrar pago de '+usd(sum(list,'comision_subgestor'))+' USD';
  }
  $('allPay').onchange=e=>boxes.forEach(box=>box.checked=e.target.checked);
  form.onchange=sync;sync();
  form.onsubmit=e=>{
   e.preventDefault();
   if(writing||!confirm('¿Ya transferiste '+usd(sum(selected(),'comision_subgestor'))+' USD a '+members.find(g=>g.id===member).nombre+'?'))return;
   const list=selected();
   guarded(submit,async()=>{
    writing=true;select.disabled=true;
    try{
     const payload={member,ids:list.map(p=>p.id),amount:sum(list,'comision_subgestor'),method:$('method').value,reference:$('reference').value,note:$('payNote').value,date:$('paidDate').value};
     if($('proof').files.length)payload.proof=await compressProof($('proof').files[0]);
     if(!form.isConnected||!$('tool').open)return;
     const receipt=await teamCall('pay',payload);
     if(form.isConnected&&$('tool').open)showReceipt(receipt);
     await loadData('orders');
    }finally{writing=false;select.disabled=!!row;}
   });
  };
 }
 select.onchange=()=>refresh().catch(e=>$('tool-alert').textContent=e.message);
 await refresh();
}
async function compressProof(file){
 if(file.size>12*1024*1024)throw Error('Elige una imagen de menos de 12 MB.');
 const bitmap=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  for(const size of [1280,960,720,540]){
   const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
   canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
   const jpeg=canvas.toDataURL('image/jpeg',0.76);
   if(jpeg.length<=110000)return jpeg;
  }
  throw Error('Recorta la imagen para reducir el tamaño.');
 }finally{bitmap.close();}
}
function download(blob,name){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function showReceipt(r){
 const d=r.details;
 const text=['Para Tu Hogar · Recibo '+r.id,'Comercial · '+d.owner,'Vendedor · '+d.seller,d.date+' · '+d.method+' · '+d.reference,...r.items.map(i=>'#'+(i.ref||i.id)+' · '+usd(i.cut)),(r.reversed?'Anulado · '+r.reversed+' · ':'Pagado · ')+usd(r.amount)+' USD'].join('\n');
 tool('Recibo de comisiones','<pre>'+escapeText(text)+'</pre><div class="actions"><button id="print">Imprimir / PDF</button><button id="csv">CSV</button><button class="green" id="sendReceipt">WhatsApp</button></div><p>'+escapeText(d.note)+'</p>');
 if(!r.reversed){
  const btn=document.createElement('button');btn.textContent='Corregir registro de pago';btn.className='danger';
  btn.onclick=()=>guarded(btn,async()=>{
   const reason=prompt('¿Por qué necesitas anular el registro completo? El recibo y el motivo permanecerán en el historial.');
   if(reason===null)return;
   if(reason.trim().length<4||reason.length>300)throw Error('Indica un motivo de 4 a 300 caracteres.');
   if(!confirm('¿Volver a dejar pendientes '+usd(r.amount)+' USD de '+d.seller+'? Esto no revierte la transferencia bancaria.'))return;
   await teamCall('reverse',{receipt:r.id,reason});
   $('tool').close();await loadData('orders');
  });
  $('tool-content').append(btn);
 }
 if(d.proof){
  const btn=document.createElement('button');btn.textContent='Ver comprobante privado';
  btn.onclick=()=>guarded(btn,async()=>{
   const src=await teamCall('proof',{receipt:r.id});
   if(!src?.startsWith('data:image/jpeg;base64,'))throw Error('Comprobante no disponible.');
   const img=new Image();img.src=src;img.alt='Comprobante privado';img.style.width='100%';img.className='proof';btn.replaceWith(img);
  });
  $('tool-content').append(btn);
 }
 $('print').onclick=()=>window.print();
 $('csv').onclick=()=>download(new Blob(['\ufeffRecibo,Pedido,USD\r\n'+r.items.map(i=>r.id+',"#'+String(i.ref||i.id).replaceAll('"','""')+'",'+Number(i.cut).toFixed(2)).join('\r\n')],{type:'text/csv'}),'recibo-'+r.id+'.csv');
 $('sendReceipt').onclick=()=>openWhatsApp(phone(miembros.find(g=>g.id===r.member_id)?.telefono),text);
}
async function receipts(offset=0){
 const rows=await teamCall('receipts',{offset});
 tool('Recibos del equipo',rows.map((r,i)=>'<button data-slip="'+i+'">'+escapeText((r.reversed?'Anulado · ':'')+r.details.date+' · '+r.details.seller+' · '+usd(r.amount))+'</button>').join('')||'<p>Sin más recibos.</p>');
 document.querySelectorAll('[data-slip]').forEach(b=>b.onclick=()=>showReceipt(rows[b.dataset.slip]));
 if(rows.length===20)$('tool-content').insertAdjacentHTML('beforeend','<button id="moreSlips">Siguientes</button>');
 if($('moreSlips'))$('moreSlips').onclick=()=>guarded($('moreSlips'),()=>receipts(offset+20));
}
$('receipts').onclick=()=>guarded($('receipts'),()=>receipts());

// Recheck applications after returning from another app. Never poll a background tab.
let hiddenAt=0;
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden){hiddenAt=Date.now();return;}
 if(!hiddenAt||Date.now()-hiddenAt<60000||!currentParent||!full()||writing||parentReviewBusy||
    document.querySelector('dialog[open]')||!['solicitudes','invitar'].includes(tab))return;
 hiddenAt=0;
 const known=new Set(lists.solicitudes.map(g=>g.id));
 await loadData('team');
 if(full()&&sameSession()&&lists.solicitudes.some(g=>!known.has(g.id)))notify('Tienes nuevas solicitudes de ingreso.');
});

let inviteEditor;
function loadInviteEditor(){
 const box=$('tour-recruitment-box');
 const panels=box.querySelectorAll('.recruit,.groups,.quick-invite');
 panels.forEach(el=>el.inert=true);
 box.setAttribute('aria-busy','true');
 inviteEditor??=new Promise((ok,fail)=>{
  const script=document.createElement('script');
  script.src='js/team-invite.js?v=venta1';
  script.onload=ok;script.onerror=fail;
  document.head.append(script);
 });
 inviteEditor.then(()=>{
  if(!sameSession())return;
  prepareInvites();resizeAd();
  panels.forEach(el=>el.inert=false);box.setAttribute('aria-busy','false');
 },()=>{
  inviteEditor=null;
  if(currentParent)notify('No hay conexión. Toca Invitar para reintentar.');
 });
}
let alerts=[];
function updateAlerts(){
 $('dock').hidden=false;
 for(const b of $('dock').children){
  b.setAttribute('aria-pressed',tab===b.dataset.tab);
  b.onclick=()=>{
   switchTab(b.dataset.tab);
   if(tab!=='invitar')$('parent-dashboard-content').scrollIntoView();
  };
 }
 if(!full()){$('alerts').disabled=true;return;}
 $('alerts').disabled=false;
 alerts=[];
 const add=(label,section,filter='',member=null)=>alerts.push({label,section,filter,member});
 const applicants=lists.solicitudes.filter(g=>stage(g)!=='Archivada');
 if(applicants.length)add('Solicitudes pendientes · '+applicants.length,'solicitudes');
 if(pedidosPendientes.length)add('Pedidos para revisar · '+pedidosPendientes.length,'aprobaciones','old');
 if(Number(snapshot.unassigned)>0)add('Requiere conciliación · '+usd(snapshot.unassigned)+' sin vendedor identificado. Consulta a administración.','nominas','pendiente');
 if(nominasList.some(o=>o.pago_subgestor!=='Pagado')||snapshot.due>0)add('Comisiones pendientes · '+$('counter-nominas').textContent,'nominas','pendiente');
 const inactive=lists.equipo.filter(g=>teamMatch(g,'7'));
 if(inactive.length)add('Sin pedidos durante 7 días · '+inactive.length,'equipo','7');
 for(const g of lists.equipo){
  const record=sales.get(g.id),goal=noteFor(g).goal;
  if(g.estado!=='activo')continue;
  if(goal&&record.delivered>=goal)add(g.nombre+' alcanzó su objetivo de '+goal+' entregas','equipo','',g);
  else if(record.delivered===1&&age(record.summary?.first_sale)<7)add(g.nombre+' consiguió su primera entrega','equipo','',g);
 }
 $('alerts').textContent='Avisos · '+alerts.length;
}
$('alerts').onclick=()=>{
 tool('Seguimiento del equipo',alerts.length?'':'<p>Estás al día.</p>');
 for(const a of alerts){
  const b=document.createElement('button');b.textContent=a.label;
  b.onclick=()=>{
   $('tool').close();switchTab(a.section);
   $('filter').value=a.filter;
   if(a.member)$('query').value=a.member.telefono||a.member.nombre;
   render();$('desk').scrollIntoView();
  };
  $('tool-content').append(b);
 }
};
window.addEventListener('online',()=>{
 if(!currentParent||loading||writing||parentReviewBusy||document.hidden||document.querySelector('dialog[open]'))return;
 if(failed.size)loadData();
 if(tab==='invitar'&&!inviteEditor)loadInviteEditor();
});
