// Only navigate between read-only seller views. Never invoke a control under the pointer.
const pages={
 inicio:['catalogo','','catalogo','resumen'],tienda:['resumen','resumen','resumen','resumen'],
 buscar:Array(4).fill('catalogo'),oferta:Array(4).fill('catalogo'),cliente:['resumen'],
 entrega:Array(4).fill('catalogo'),comparar:['catalogo','catalogo','catalogo'],
 studio:['catalogo'],cotizar:Array(4).fill('resumen'),difusion:Array(3).fill('catalogo'),seguimiento:['catalogo','','','resumen'],
 pedido:['catalogo','catalogo'],historial:Array(4).fill('pedidos'),servicios:['catalogo'],
 garantia:['','pedidos','pedidos','pedidos'],comisiones:['','comisiones','comisiones','comisiones'],
 precios:['precios','precios','precios','catalogo'],ranking:['resumen','resumen','resumen','rendimiento'],
 puntos:['mas','mas'],equipo:['mas','mas'],conexion:['catalogo','mas','conexion','conexion'],ayuda:['mas','mas']
};
const targets={
 inicio:['#tab-cat','#gestor-balance','#qo-more, #tab-dash','#dp-academy'],
 tienda:['#btn-dash-resumen'],
 buscar:['#search-bar','#qo-toolbar [data-categories], #category-list button'],
 entrega:[null,null,'#qo-delivery .qo-fields','#qo-delivery .qo-cost'],
 cotizar:[null,'.sh [name=type]','.sh .sh-pick [data-do^="pick:"]','.sh button[type=submit]'],
 seguimiento:[null,null,null,'.sh [data-do=tab-today]'],
 comparar:[null,'.qo-card:nth-child(2) [data-qa=compare]','#qc-tray [data-c=show]'],
 cliente:['#dp-links [onclick*="openGestorClientView"]'],
 difusion:[null,null,'#qo-sheet [data-target=btn-copy-bulk], #btn-copy-bulk'],
 historial:[null,null,null,'.dp-order [data-order-action=resend]'],
 garantia:[null,null,'.dp-order [data-order-action=warranty]','#search-mi-historial'],
 comisiones:[null,'#commission-overview','#commission-request-button','#commission-filters'],
 precios:[null,null,'#dp-prices-filter select','#tab-cat'],
 ranking:[null,'#gestor-ranking .ranking-personal .grid, #gestor-ranking .ranking-rules summary','#gestor-ranking .ranking-rules summary'],
 conexion:[null,'#dp-connection','#pth-offline-work-title','#pth-offline-help summary'],
 ayuda:[null,'#dp-feedback, #work-feedback-link']
};
const sections={
 inicio:'Catálogo',tienda:'Inicio • Mi tienda',buscar:'Catálogo',cliente:'Tienda del cliente',oferta:'Opciones del equipo',
 entrega:'Calcular mensajería',comparar:'Comparar equipos',studio:'Magic Studio',cotizar:'Cotizar y compartir',
 difusion:'Más • Difusión',seguimiento:'Mis oportunidades',pedido:'Ver pedido',historial:'Pedidos • Opciones',
 servicios:'Servicios',garantia:'Pedidos entregados',comisiones:'Mis comisiones',precios:'Precios',ranking:'Inicio • Clasificación',
 puntos:'Mis puntos',equipo:'Subgestores',conexion:'Conexión y ahorro de datos',ayuda:'Problemas y mejoras'
};
// Synthetic examples for controls that require prior input, another role or a separate page.
const examples={
 oferta:[,,['Copiar oferta','Copiar enlace de afiliado','Descargar foto']],
 cliente:[['Mi tienda','Ver mi tienda','Copiar enlace'],['Más recientes','Más vistos · Más vendidos','Menor precio · Mayor precio'],['Ventilador · 55 USD','Añadir','Ver pedido'],['Datos · Entrega','Revisar pedido','Total con entrega · 63 USD']],
 entrega:[,,['Dirección de entrega','Municipio · Reparto','Mensajería ordinaria'],['Equipo · 55 USD','Total · 63 USD','Mensajería · 8 USD']],
 comparar:[,['Ventilador B','Comparar','1 año de garantía'],['2 equipos elegidos','Comparar y enviar','Quitar selección'],['Modelo A   |   Modelo B','Compartir','Misma zona de entrega']],
 studio:[,['Buscar por modelo','Ventilador · Seleccionar','1 equipo seleccionado'],['1 equipo seleccionado','Diseñar tarjeta','Formato y plantilla'],['Imagen y precio','Vista previa','Descargar · Compartir']],
 cotizar:[,['Cotizar y compartir','Cotización','Colección'],['Mi selección','Añadir equipos','2 unidades'],['Total estimado','Crear enlace','Mis enlaces']],
 difusion:[,,['Difusión','Crear mensaje','Pack de fotos · Catálogo PDF'],['Vista previa','Comprobar precio y enlace','Compartir']],
 seguimiento:[,['Cliente de ejemplo','Ver oportunidad','Última consulta'],['Oportunidad','Recordar','Mañana'],['Mis oportunidades','Hoy','Próximas']],
 pedido:[,['Ventilador × 2','Ver pedido','Subtotal · 110 USD'],['1 de 3 · Datos','Nombre y teléfono','Elegir entrega'],['2 de 3 · Entrega','Municipio y reparto','Revisar pedido'],['3 de 3 · Revisar','Total · 118 USD','Incluye 8 USD de envío']],
 historial:[,['Pedido de ejemplo','Opciones','Estado · Entregado'],['Opciones','Descargar PDF','Compartir PDF'],['Opciones','Reenviar por WhatsApp','Descargar PDF']],
 servicios:[,['Sistemas solares','Refrigeración y clima','Montaje de split'],['Estimado','Tu comisión','Comprueba el trabajo elegido'],['Datos del cliente','Solicitar servicio','Mis pedidos']],
 garantia:[['Entrega','Revisar el equipo','Confirmar con el cliente'],,['Opciones','Reportar garantía','Pedido entregado'],['Pedido de ejemplo','Referencia del caso','Estado de la revisión']],
 comisiones:[['Mi dashboard','Saldo','Comisiones'],['Disponible','Liquidado','Potencial'],['Mis comisiones','Solicitar liquidación','Disponible según saldo y fecha'],['Por cobrar','Liquidadas','En proceso']],
 precios:[,,['Tipo de precio','Precio flexible','Ganancia estimada'],['Equipo de ejemplo','Precio al público','Ver información completa']],
 ranking:[,['Últimos 30 días','Tu puesto','Próxima meta'],['Ranking','Cómo cuenta cada entrega','Estado · Entregado']],
 puntos:[,,['Mis puntos','Movimientos','Disponibles · Reservados']],
 equipo:[,,['Gestionar equipo','Enlace de registro','Invitar'],['Pedidos de subgestores','Solicitudes pendientes','Revisar la comisión']],
 conexion:[,,['Copia de este dispositivo','Última actualización','Actualizar copia'],['Conexión recuperada','Envíos pendientes','Comprobar estado']],
 ayuda:[,,['Antes de adjuntar','Ocultar datos privados','Describir el problema']]
};
export function preview(lesson,index){
 const name=lesson.steps[index][0];
 return {place:sections[lesson.id]||lesson.group,rows:examples[lesson.id]?.[index]||[lesson.group,name,lesson.title]};
}
export function tourNavigation(scope,current){
 const dashboard=document.querySelector('#sec-dashboard');
 const page=()=>dashboard&&!dashboard.classList.contains('hidden')?(dashboard.dataset.panel==='mas'&&dashboard.dataset.destination==='conexion'?'conexion':dashboard.dataset.panel||dashboard.dataset.destination||'resumen'):'catalogo';
 const start=page(),scroll=window.scrollY;
 let moved=false,cleanup;
 function clearPanel(){
  cleanup?.();cleanup=null;
 }
 // A non-modal dialog under the modal Academy is inert. Leave existing panels untouched.
 function present(panel,restore=()=>{}){
  const style=panel.getAttribute('style'),previous=panel.inert;
  cleanup=()=>{
   panel.removeAttribute('open');panel.inert=previous;
   if(style===null)panel.removeAttribute('style');else panel.setAttribute('style',style);
   restore();
  };
  panel.inert=true;
  Object.assign(panel.style,{position:'fixed',inset:'0',zIndex:'2147483000'});
  panel.setAttribute('open','');
  panel.scrollTop=0;
 }
 async function prepare(id,i,alive){
  if(scope)return;
  if((id==='historial'&&i>=2)||(id==='garantia'&&i===2)){
   const action=id==='garantia'?'warranty':i===2?'download':'resend';
   const button=document.querySelector('.dp-order [data-order-action='+action+']');
   const options=button?.closest('.dp-options');
   if(!options?.hidden)return;
   const trigger=options.closest('.dp-order').querySelector('[data-order-action=options]');
   const expanded=trigger.getAttribute('aria-expanded');
   options.hidden=false;trigger.setAttribute('aria-expanded','true');
   cleanup=()=>{options.hidden=true;trigger.setAttribute('aria-expanded',expanded)};
  }
  if(id==='oferta'&&i===2){
   const panel=document.querySelector('#qo-menu:not([open])'),name=document.querySelector('.qo-card h3');
   if(!panel||!name)return;
   const title=panel.querySelector('h2'),previous=title.textContent;
   title.textContent=name.textContent;
   present(panel,()=>{title.textContent=previous});
  }
  if(id==='difusion'&&i===2){
   const panel=document.querySelector('#qo-sheet:not([open])'),html=window.PTHGestorOrder?.moreMenu?.();
   if(!panel||!html)return;
   const children=[...panel.childNodes];
   panel.innerHTML='<header><h2>Más opciones</h2></header><div class="qo-body">'+html+'</div>';
   present(panel,()=>panel.replaceChildren(...children));
  }
  if(id==='entrega'&&i>=2){
   const panel=document.querySelector('#qo-delivery:not([open])');
   const key=document.querySelector('.qo-card [data-qa=delivery]')?.closest('.qo-card').dataset.equipment;
   if(panel&&key&&window.PTHGestorOrder?.practiceDelivery?.(key))present(panel);
  }
  if((id==='cotizar'&&i>0)||(id==='seguimiento'&&i===3)){
   if(document.querySelector('dialog.sh[open]'))return;
   const {practiceOffers}=await import('./sales-hub.mjs?v=20261222-academia3');
   if(!alive())return;
   const panel=practiceOffers();
   document.body.append(panel);present(panel,()=>panel.remove());
   const link=document.querySelector('#sales-hub-css');
   if(link&&!link.sheet)await new Promise(resolve=>{
    link.addEventListener('load',resolve,{once:true});setTimeout(resolve,900);
   });
  }
 }
 function move(to){
  if(scope||!to||!dashboard||!current()||to===page()||!window.showSection)return;
  moved=true;
  if(to==='catalogo')window.showSection('catalogo');
  else if(page()==='catalogo'||!window.PTHDashboard)window.showSection('dashboard',to);
  else window.PTHDashboard.enter(to);
 }
 function nodeFor(lesson,index){
  const own=scope==='studio'?['.ms-top h1, .pth-studio-heading h1','.pth-studio-product-choice','.ms-next, [data-prepare]','[data-preview] canvas']:
    scope==='servicios'?['#navigation [data-page=catalog], #start-order','#directory','#quote .fee','#create button[type=submit]']:null;
  const selector=own?own[index]:targets[lesson.id]?.[index]||lesson.steps[index][2];
  if(!selector)return null;
  return [...document.querySelectorAll(selector)].find(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&n.offsetWidth>0);
 }
 return {
  nodeFor,
  async locate(lesson,index,alive){
   if(!alive())return;
   clearPanel();
   const route=pages[lesson.id]?.[index];
   if(route&&(!nodeFor(lesson,index)||lesson.id==='comisiones'&&index))move(route);
   if(!scope&&route&&route!=='catalogo'&&!window.PTHDashboard){
    for(let n=0;n<60&&alive()&&!window.PTHDashboard;n++)await new Promise(r=>setTimeout(r,40));
   }
   if(!alive())return;
   if(!scope&&route&&route!=='catalogo'&&window.PTHDashboard&&dashboard?.dataset.panel!==(route==='conexion'?'mas':route))
    window.PTHDashboard.enter(route);
   await prepare(lesson.id,index,alive);
   await new Promise(requestAnimationFrame);
   if(!alive())return null;
   const node=nodeFor(lesson,index);
   if(!node)clearPanel();
   return node;
  },
  restore(recover=true){
   clearPanel();
   if(!recover)return;
   if(moved&&current())move(start);
   if(current())window.scrollTo({top:scroll,behavior:'instant'});
   moved=false;
  }
 };
}
