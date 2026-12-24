// Only requested by Mi perfil → Avisos, never on a normal catalogue visit.
import {capability} from './admin-push.mjs?v=20261002-reminders1';
import {adminPushRegistration} from './admin-push-registration.mjs?v=20261006-ready1';
const url='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/seller-push';
const groups=[
 ['Ventas y cobros',[
  ['points','Puntos, metas y premios',true],['referral','Pedidos por mi enlace',true],['delivered','Pedidos entregados',true],
  ['commission','Nuevas comisiones',true],['available','Comisiones por cobrar',true],['paid','Pagos de comisiones',true]]],
 ['Catálogo y oportunidades',[
  ['interest','Vuelven equipos con clientes interesados',true],['new','Equipos nuevos',true],
  ['back','Equipos reactivados',true],['empty','Equipos agotados',true],
  ['drop','Bajadas de precio',true],['raise','Aumentos de comisión',true]]]
];
const messages={points:'Novedades en Mis puntos',referral:'Pedido por tu enlace',delivered:'Pedido entregado',commission:'Comisión generada',available:'Comisión por cobrar',paid:'Comisión pagada',
 interest:'Volvió un equipo con interesados',new:'Nuevo en el catálogo',back:'De nuevo disponible',empty:'Se agotó',drop:'Bajó de precio',raise:'Subió tu comisión'};
function bounded(task,ms=14000){
 let timer;
 return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('La conexión está tardando. Vuelve a intentarlo.')),ms)})]).finally(()=>clearTimeout(timer));
}
function key(value){
 const bytes=Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
 if(bytes.length!==65||bytes[0]!==4)throw Error('Falta la configuración de avisos.');
 return bytes;
}
function ready(worker){
 return new Promise(resolve=>{
  const channel=new MessageChannel();
  const finish=value=>{clearTimeout(timer);channel.port1.close();resolve(value)};
  const timer=setTimeout(()=>finish(false),1800);
  channel.port1.onmessage=e=>finish(e.data===true);
  worker?.postMessage({type:'PTH_SELLER_PUSH_READY'},[channel.port2]);
 });
}
async function registration(){
 const reg=await adminPushRegistration(navigator.serviceWorker);
 if(!await ready(reg.active)){
  await bounded(reg.update());
  const next=reg.waiting||reg.installing;
  next?.postMessage({type:'SKIP_WAITING'});
  if(!await ready(next||reg.active))throw Error('Actualiza la página y vuelve a activar los avisos.');
 }
 return reg;
}
export async function mount(host,owner,current,notice){
 const panel=host.closest('dialog');
 const $=s=>host.querySelector(s);
 const authorized=()=>current()&&window.PTHSecureData.token()===owner.token;
 const labels={401:'Vuelve a iniciar sesión para gestionar tus avisos.',409:'Este dispositivo está vinculado a otra sesión. Cierra la sesión anterior y vuelve a entrar.',410:'El navegador renovó el permiso. Desactiva y activa los avisos otra vez.',429:'Espera un minuto antes de volver a intentarlo.'};
 async function request(op,body={}){
  if(!authorized())throw Error(labels[401]);
  const res=await fetch(url,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(18000),
    headers:{Authorization:'Bearer '+owner.token,'Content-Type':'application/json'},body:JSON.stringify({op,...body})});
  if(!res.ok)throw Error(labels[res.status]||'No se pudo completar la operación. Vuelve a intentarlo.');
  const data=await res.json();
  if(!authorized())throw Error(labels[401]);
  return data;
 }
 host.innerHTML=`
 <style>
 #sp-alerts{padding:16px 24px 22px;--alert-bg:#f2f7ff;--alert-accent:#18569f}
 .dark #sp-alerts{--alert-bg:var(--raised,#f2f7ff);--alert-accent:var(--link,#18569f)}
 #seller-profile #sp-alerts :is(p,small){font-size:13px;line-height:1.48}
 #sp-alerts .ap-banner{display:flex;align-items:center;gap:12px;padding:15px;background:var(--alert-bg);border-radius:16px}
 #sp-alerts .ap-banner svg{flex:none;width:26px;color:var(--alert-accent)}
 #seller-profile #sp-alerts .ap-banner p{margin:3px 0 0;color:var(--sp-muted)}
 #seller-profile #sp-alerts .ap-banner .sp-error{color:#b62727}
 .dark #seller-profile #sp-alerts .ap-banner .sp-error{color:#ffb4ac}
 #sp-alerts .ap-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:18px 0 8px}
 #sp-alerts legend{font-weight:850;font-size:15px;color:var(--sp-blue);padding:0 0 4px}
 #seller-profile #sp-alerts label{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--sp-border);margin:0;min-height:45px;cursor:pointer;line-height:1.3}
 #seller-profile #sp-alerts input{appearance:none;display:block;flex:none;position:relative;width:39px;height:23px;padding:0;margin:0;border:0;border-radius:16px;background:#788599;cursor:pointer}
 #sp-alerts input:before{content:'';position:absolute;left:3px;top:3px;width:17px;height:17px;background:white;border-radius:50%}
 #seller-profile #sp-alerts input:checked{background:#165eae}
 #sp-alerts input:checked:before{transform:translateX(16px)}
 #sp-alerts details{margin:14px 0;border:1px solid var(--sp-border);border-radius:15px;padding:0 14px 2px}
 #sp-alerts summary{cursor:pointer;padding:14px 0;font-weight:800}
 #seller-profile #sp-alerts button{min-height:44px;border:1px solid var(--sp-border);border-radius:12px;padding:8px 14px;line-height:1.3}
 #sp-alerts .ap-actions{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0;padding:8px 0;position:sticky;top:0;background:var(--panel,white);z-index:1}
 #seller-profile #sp-alerts .ap-primary{color:white;background:#184e95;border-color:transparent;flex:1 1 200px;font-size:15px}
 #seller-profile #sp-alerts .ap-stop{border:0;text-decoration:underline;color:var(--sp-muted)}
 #sp-alerts .ap-row{display:flex;align-items:center;gap:8px;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--sp-border)}
 #sp-alerts .ap-row small{display:block;color:var(--sp-muted);margin-bottom:2px}
 #sp-alerts .ap-row button{flex:none}
 @media(max-width:640px){#sp-alerts{padding:12px}#sp-alerts .ap-grid{grid-template-columns:1fr;gap:14px}#sp-alerts .ap-actions button{width:100%}}
 </style>
 <div data-open hidden></div>
 <div class="ap-banner">
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10a7 7 0 0114 0c0 4 2 5 2 7H3c0-2 2-3 2-7ZM10 20a2.5 2.5 0 004 0"/></svg>
 <div><h3>Avisos en este dispositivo</h3><p role="status" aria-live="polite">Comprobando la conexión…</p></div></div>
 <div data-settings hidden>
 <div class="ap-actions"><button type="button" class="ap-primary" data-save>Activar avisos</button><button type="button" data-test hidden>Probar aviso</button></div>
 <p>Los pedidos y las comisiones tienen prioridad. Los cambios del catálogo se agrupan cada 30 minutos, solo si hay novedades.</p>
 <p>Los avisos ocultan los datos de clientes y los importes, incluso con la tienda cerrada.</p>
 <details><summary>Elegir qué recibir</summary><div class="ap-grid">${groups.map(([title,options])=>`<fieldset><legend>${title}</legend>${options.map(([id,name])=>`<label>${name}<input type="checkbox" role="switch" value="${id}"></label>`).join('')}</fieldset>`).join('')}</div>
 <p>El aviso de interesados usa tus seguimientos guardados con el nombre exacto del equipo.</p></details>
 <label>Silencio de 10 p. m. a 8 a. m. · Cuba<input type="checkbox" role="switch" data-quiet checked></label>
 <p>Durante el silencio guardamos las novedades para la mañana. Al cerrar sesión o vencer tu acceso, se desactivan los avisos.</p>
 </div>
 <button type="button" class="ap-stop" data-stop hidden>Desactivar en este dispositivo</button>
 <button type="button" data-retry hidden>Volver a comprobar</button>
 <details data-recent hidden><summary>Avisos de los últimos 7 días</summary><div></div></details>`;
 const save=$('[data-save]'),stop=$('[data-stop]'),test=$('[data-test]'),quiet=$('[data-quiet]'),retry=$('[data-retry]'),status=$('[role=status]');
 const boxes=Array.from(host.querySelectorAll('fieldset input'));
 const selected=()=>boxes.filter(b=>b.checked).map(b=>b.value);
 let sub,active=false,busy=false,config;
 function report(msg,bad=false){status.textContent=msg;status.classList.toggle('sp-error',bad);if(bad)status.scrollIntoView({block:'center'});}
 function controls(value){
  active=value;save.textContent=value?'Guardar preferencias':'Activar avisos';
  stop.hidden=!value;test.hidden=!value;
 }
 function history(node,records){
  node.replaceChildren();
  for(const batch of records||[]){
   const rows=new Map();
   for(const {kind,product} of batch.items||[]){
    if(!Object.hasOwn(messages,kind))continue;
    const id=kind+'|'+(product||'');
    if(rows.has(id))rows.get(id).count++;
    else rows.set(id,{kind,product,count:1});
   }
   for(const {kind,product,count} of rows.values()){
    const item=product&&typeof productosRaw!=='undefined'&&productosRaw.find(p=>String(p.id)===product);
    const sales=['referral','delivered'].includes(kind);
    const row=document.createElement('div');row.className='ap-row';
    const label=document.createElement('div'),time=document.createElement('small');
    time.textContent=new Date(batch.created_at).toLocaleString('es',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    label.append(time,messages[kind]+(item?' · '+item.nombre:count>1?' ('+count+')':''));
    const button=document.createElement('button');button.type='button';
    button.textContent=kind==='points'?'Mis puntos':product?(kind==='interest'?'Ver interesados':'Ver equipo'):sales?'Ver pedidos':'Ver saldo';
    if(product&&!item){button.textContent='Catálogo'}
    button.onclick=()=>{
     if(!authorized())return;
     panel.close();
     if(kind==='points'){window.PTHPointsWallet?.open();return;}
     if(product){
      window.showSection('catalogo');
      if(item&&kind==='interest'&&window.PTHFollowups)window.PTHFollowups.forProduct(item.nombre);
      else if(item)window.openDetail(item.nombre,false,false,item.id);
     }else if(sales){window.showSection('dashboard');window.openGestorOrders()}
     else window.openGestorCommissions();
    };
    row.append(label,button);node.append(row);
   }
  }
  node.hidden=!node.childElementCount;
 }
 function freeze(on){
  busy=on;
  for(const el of host.querySelectorAll('button,input'))el.disabled=on;
  host.setAttribute('aria-busy',String(on));
 }
 function failed(error){
  const msg=error.name==='NotAllowedError'?'El navegador bloqueó los avisos. Revisa sus permisos.':
    error.name==='Error'?error.message:'No se completó la operación. Comprueba tu conexión y vuelve a intentarlo.';
  report(msg,true);retry.hidden=false;
 }
 async function init(){
  if(busy||!authorized())return;
  freeze(true);retry.hidden=true;
  try{
   const reason=capability();
   config=await request('config');
   const reg=await bounded(navigator.serviceWorker?.getRegistration('/'));
   sub=await bounded(reg?.pushManager?.getSubscription());
   const state=sub?await request('status',{endpoint:sub.endpoint}):{};
   controls(Boolean(state.active));
   for(const box of boxes)box.checked=state.topics?state.topics.includes(box.value):true;
   quiet.checked=state.quiet??true;
   $('[data-settings]').hidden=!!reason||!config.enabled;
   if(reason||!config.enabled){
    report(reason||'Los avisos están en pausa. Puedes volver a comprobarlo más tarde.');retry.hidden=false;
   }else report(active?'Activos en este dispositivo. Puedes enviar una prueba.':'Elige qué recibir y activa el permiso cuando te lo pida el navegador.');
   if(!active&&!notice)return;
   const records=(await request('history')).history;
   if(notice&&notice!=='test'){
    const rows=records.filter(x=>x.id===notice);
    history($('[data-open]'),rows.length?rows:(await request('history',{id:notice})).history);
    if($('[data-open]').hidden){$('[data-open]').hidden=false;$('[data-open]').textContent='Este aviso ya no está disponible en esta sesión.';}
   }
   history($('[data-recent] div'),records);
   $('[data-recent]').hidden=$('[data-recent] div').hidden;
  }catch(e){failed(e)}finally{freeze(false)}
 }
 retry.onclick=init;
 host.onchange=()=>{
  if(!busy)report(active?'Pulsa «Guardar preferencias» para aplicar los cambios.':'Pulsa «Activar avisos» para confirmar.');
 };
 save.onclick=async()=>{
  if(!authorized()||busy)return;
  const topics=selected();
  if(!topics.length){report('Elige al menos una categoría de avisos o desactívalos en este dispositivo.',true);return;}
  let created=false;
  freeze(true);retry.hidden=true;
  try{
   if(!active){
    const permission=Notification.permission==='granted'?'granted':await bounded(Notification.requestPermission(),60000);
    if(permission!=='granted')throw Error('No se concedió el permiso. Puedes cambiarlo en los ajustes del navegador.');
    if(!authorized())return;
    const reg=await registration();
    if(!authorized())return;
    sub=await bounded(reg.pushManager.getSubscription());
    if(!sub){
     sub=await bounded(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key(config.publicKey)}),22000);
     created=true;
    }
   }
   const result=await request('save',{subscription:sub.toJSON(),topics,quiet:quiet.checked});
   if(!result.saved)throw Error('No se pudieron guardar tus preferencias.');
   controls(true);report('Avisos activos. Preferencias guardadas en este dispositivo.');panel.scrollTop=0;
  }catch(e){
   if(created&&sub&&authorized())await bounded(sub.unsubscribe()).catch(()=>{});
   failed(e);
  }finally{freeze(false)}
 };
 test.onclick=async()=>{
  if(!active||busy||!authorized())return;
  freeze(true);report('Enviando prueba…');
  try{await request('test',{endpoint:sub.endpoint});report('Prueba enviada. Busca «Para Tu Hogar · Notificaciones» en este dispositivo.')}
  catch(e){failed(e)}finally{freeze(false)}
 };
 stop.onclick=async()=>{
  if(!active||busy||!authorized())return;
  freeze(true);
  try{
   const state=await request('remove',{endpoint:sub.endpoint});
   if(!state.removed)throw Error('No se confirmó la desactivación.');
   controls(false);navigator.serviceWorker?.controller?.postMessage({type:'PTH_CLEAR_SELLER_ALERTS'});
   $('[data-open]').hidden=true;$('[data-recent]').hidden=true;
   if(!state.shared)await bounded(sub.unsubscribe()).catch(()=>{});
   sub=null;report('Avisos desactivados en este dispositivo.');
  }catch(e){failed(e)}finally{freeze(false)}
 };
 await init();
}
