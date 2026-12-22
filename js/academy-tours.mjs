// Only navigate between read-only seller views. Never invoke a control under the pointer.
const pages={
 inicio:['catalogo','','catalogo','resumen'],tienda:['resumen','resumen','resumen','resumen'],
 buscar:Array(4).fill('catalogo'),oferta:['catalogo','catalogo','','catalogo'],
 entrega:['catalogo','catalogo'],comparar:['catalogo','catalogo','catalogo'],
 studio:['catalogo'],cotizar:['resumen'],difusion:['catalogo','catalogo'],seguimiento:['catalogo'],
 pedido:['catalogo','catalogo'],historial:Array(4).fill('pedidos'),servicios:['catalogo'],
 garantia:['','pedidos','pedidos','pedidos'],comisiones:['','comisiones','comisiones','comisiones'],
 precios:['precios','precios','precios','catalogo'],ranking:['resumen','resumen','resumen','rendimiento'],
 puntos:['mas','mas'],equipo:['mas','mas'],conexion:['catalogo','mas','conexion','conexion'],ayuda:['mas','mas']
};
const targets={
 inicio:['#tab-cat','#gestor-balance','#qo-more, #tab-dash','#dp-academy'],
 tienda:['#btn-dash-resumen'],
 buscar:['#search-bar','#qo-toolbar [data-categories], #category-list button'],
 comparar:[null,'.qo-card:nth-child(2) [data-qa=compare]','#qc-tray [data-c=show]'],
 cliente:['#dp-links [onclick*="openGestorClientView"]'],
 difusion:[null,null,'#qo-sheet [data-target=btn-copy-bulk], #btn-copy-bulk'],
 historial:[null,null,null,'.dp-order [data-order-action=resend]'],
 garantia:[null,null,'.dp-order [data-order-action=warranty]','#search-mi-historial'],
 comisiones:[null,'#commission-overview','#commission-request-button','#commission-filters'],
 precios:[null,null,'#dp-prices-filter select','#tab-cat'],
 ranking:[null,null,'#gestor-ranking .ranking-rules summary'],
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
 let moved=false;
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
   const route=pages[lesson.id]?.[index];
   if(route&&(!nodeFor(lesson,index)||lesson.id==='comisiones'&&index))move(route);
   if(!scope&&route&&route!=='catalogo'&&!window.PTHDashboard){
    for(let n=0;n<60&&alive()&&!window.PTHDashboard;n++)await new Promise(r=>setTimeout(r,40));
   }
   if(!alive())return;
   if(!scope&&route&&route!=='catalogo'&&window.PTHDashboard&&dashboard?.dataset.panel!==(route==='conexion'?'mas':route))
    window.PTHDashboard.enter(route);
   await new Promise(requestAnimationFrame);
   return alive()?nodeFor(lesson,index):null;
  },
  restore(){
   if(moved&&current())move(start);
   if(current())window.scrollTo({top:scroll,behavior:'instant'});
   moved=false;
  }
 };
}
