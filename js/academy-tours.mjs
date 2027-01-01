// Only navigate between read-only seller views. Never invoke a control under the pointer.
const pages={
 inicio:['catalogo','','catalogo','resumen'],tienda:['resumen','resumen','resumen','resumen'],
 buscar:Array(4).fill('catalogo'),oferta:Array(4).fill('catalogo'),cliente:['resumen','catalogo','catalogo','catalogo'],
 entrega:Array(4).fill('catalogo'),comparar:Array(4).fill('catalogo'),
 cartera:['resumen'],gestion:['pedidos'],campanas:['resumen'],studio:['catalogo'],cotizar:Array(4).fill('resumen'),difusion:Array(4).fill('catalogo'),seguimiento:['catalogo','','','resumen'],
 pedido:Array(5).fill('catalogo'),historial:Array(4).fill('pedidos'),servicios:['catalogo'],
 garantia:['catalogo','pedidos','pedidos','pedidos'],comisiones:['','comisiones','comisiones','comisiones'],
 precios:['precios','precios','precios','catalogo'],ranking:['resumen','resumen','resumen','rendimiento'],resultados:Array(5).fill('rendimiento'),
 puntos:['resumen','resumen'],actividad:['resumen','resumen'],equipo:['mas','mas'],conexion:['catalogo','mas','conexion','conexion'],ayuda:['mas','mas']
};
const targets={
 inicio:['#tab-cat','#gestor-balance','#qo-more, #tab-dash','#dp-academy'],
 tienda:['#btn-dash-resumen'],
 buscar:['#search-bar','#qo-toolbar [data-categories], #category-list button'],
 entrega:[null,null,'#qo-delivery .qo-fields','#qo-delivery .qo-cost'],
 cotizar:[null,'.sh [name=type]','.sh .sh-pick [data-do^="pick:"]','.sh button[type=submit]'],
 seguimiento:[null,null,null,'.sh [data-do=tab-today]'],
 comparar:[null,'.qo-card:nth-child(2) [data-qa=compare]','#qc-tray [data-c=show]:enabled','#qc-dialog [data-c=prepare]'],
 cliente:['#dp-links [onclick*="openGestorClientView"]'],
 difusion:[null,null,'#qo-sheet [data-target=btn-copy-bulk], #btn-copy-bulk','#sales-composer-modal [onclick^="shareSalesComposerMessage"]'],
 historial:[null,null,null,'.dp-order [data-order-action=resend]'],
 garantia:['.qo-card .qo-meta > span:first-child',null,'.dp-order [data-order-action=warranty]','#search-mi-historial'],
 comisiones:[null,'#commission-overview','#commission-request-button','#commission-filters'],
 precios:[null,null,'#dp-prices-filter select','#tab-cat'],
 ranking:[null,'#gestor-ranking .ranking-personal .grid, #gestor-ranking .ranking-rules summary','#gestor-ranking .ranking-rules summary'],
 conexion:[null,'#dp-connection','#pth-offline-work-title','#pth-offline-help summary'],
 ayuda:[null,'#dp-feedback, #work-feedback-link']
};
const sections={
 inicio:'Catálogo',tienda:'Inicio • Mi tienda',buscar:'Catálogo',cliente:'Tienda del cliente',oferta:'Opciones del equipo',
 entrega:'Calcular mensajería',comparar:'Comparar equipos',studio:'Magic Studio',cartera:'Mis clientes',gestion:'Pedidos • Opciones',campanas:'Mi tienda y ventas • Campañas',cotizar:'Cotizar y compartir',
 difusion:'Más • Difusión',seguimiento:'Mis oportunidades',pedido:'Ver pedido',historial:'Pedidos • Opciones',
 servicios:'Servicios',garantia:'Pedidos entregados',comisiones:'Mis comisiones',precios:'Precios',ranking:'Inicio • Clasificación',resultados:'Mi dashboard • Resultados',
 puntos:'Mis puntos',actividad:'Actividad de puntos',equipo:'Mi equipo',conexion:'Conexión y ahorro de datos',ayuda:'Problemas y mejoras'
};
// Synthetic examples for controls that require prior input, another role or a separate page.
const examples={
 oferta:[,,['Copiar oferta','Copiar enlace de afiliado','Descargar foto']],
 cliente:[['Mi tienda','Ver como cliente','Copiar enlace'],['Más recientes','Más vistos · Más vendidos','Menor precio · Mayor precio'],['Ventilador · 55 USD','Añadir','Ver pedido'],['Datos · Entrega','Revisar pedido','Total con entrega · 63 USD']],
 entrega:[,,['Dirección de entrega','Municipio · Reparto','Mensajería ordinaria'],['Equipo · 55 USD','Total · 63 USD','Mensajería · 8 USD']],
 comparar:[,['Ventilador B','Comparar','1 año de garantía'],['2 equipos elegidos','Comparar y enviar','Quitar selección'],['Modelo A   |   Modelo B','Compartir','Misma zona de entrega']],
 cartera:[,['Nombre y teléfono','Guardar cliente','Ver ficha'],['Registrar contacto','Equipo consultado','Guardar contacto'],['Cotizaciones enviadas','Vincular cotización','Programar seguimiento'],['Dirección de entrega','Preparar otro pedido','Repetir pedido']],
 gestion:[,['Entregado','Opciones','Repetir pedido'],['Mensajería ordinaria','Nuevo total','Revisar en el carrito'],['Cancelar pedido','Sin existencias','Comprobar estado'],['Historial de cambios','Cancelaciones','Evitables']],
 campanas:[,['Mi tienda completa','Elegir un producto','Pegar un enlace de producto'],['Estados de WhatsApp','Freidoras de enero','Crear enlace de campaña'],['Campaña de venta','Revolico','Freidoras de enero'],['Ejemplo · 30 días','6 visitas · 2 pedidos','1 entregado · 5 USD']],
 studio:[,['Buscar por modelo','Ventilador · Seleccionar','1 equipo seleccionado'],['1 equipo seleccionado','Diseñar tarjeta','Formato y plantilla'],['Imagen y precio','Vista previa','Descargar · Compartir']],
 cotizar:[,['Cotizar y compartir','Cotización','Colección'],['Mi selección','Añadir equipos','2 unidades'],['Total estimado','Crear enlace','Mis enlaces']],
 difusion:[,,['Difusión','Crear mensaje','Pack de fotos · Catálogo PDF'],['Vista previa','Comprobar precio y enlace','Compartir']],
 seguimiento:[,['Cliente de ejemplo','Ver oportunidad','Última consulta'],['Oportunidad','Recordar','Mañana'],['Mis oportunidades','Hoy','Próximas'],['Posventa','Escribir por WhatsApp','Pedir testimonio']],
 pedido:[,['Ventilador × 2','Ver pedido','Subtotal · 110 USD'],['1 de 3 · Datos','Nombre y teléfono','Elegir entrega'],['2 de 3 · Entrega','Municipio y reparto','Revisar pedido'],['3 de 3 · Revisar','Total · 118 USD','Incluye 8 USD de envío']],
 historial:[,['Pedido de ejemplo','Opciones','Estado · Entregado'],['Opciones','Descargar PDF','Compartir PDF'],['Opciones','Reenviar por WhatsApp','Descargar PDF']],
 servicios:[,['Sistemas solares','Refrigeración y clima','Montaje de split'],['Estimado','Tu comisión','Comprueba el trabajo elegido'],['Datos del cliente','Solicitar servicio','Mis pedidos']],
 garantia:[['Entrega','Revisar el equipo','Confirmar con el cliente'],,['Opciones','Reportar garantía','Pedido entregado'],['Pedido de ejemplo','Referencia del caso','Estado de la revisión']],
 comisiones:[['Mi dashboard','Saldo','Comisiones'],['Disponible','Liquidado','Potencial'],['Mis comisiones','Solicitar liquidación','Disponible según saldo y fecha'],['Por cobrar','Liquidadas','En proceso']],
 precios:[,,['Tipo de precio','Precio flexible','Ganancia estimada'],['Equipo de ejemplo','Precio al público','Ver información completa']],
 resultados:[['Resultados','30 días','Fecha de creación en Cuba'],['Ventilador de mesa','3 entregas · 4 unidades','Antes hubo 2 entregas'],['Solo disponibles','Entregados · 3 de 4','1 pedido activo'],['Comisión actual · $5 por unidad','Acumulada · $10*','Una entrega mixta va al total'],['Balance del período','Activos · 1','Pedidos del período']],
 ranking:[,['Últimos 30 días','Tu puesto','Próxima meta'],['Ranking','Cómo cuenta cada entrega','Estado · Entregado']],
 actividad:[,,['Simular puntos','Por enlace · 3 pts','Pedido manual · 0 pts'],['Actividad','Por validar','Buscar referencia'],['Reclamaciones','Referencia del pedido','En revisión']],
 puntos:[,,['Contenido','En revisión','Visitas válidas · 160 de 200'],['Premios','Elegir meta','8 de 12 puntos'],['Mis canjes','Reservado','Historial de movimientos']],
 equipo:[,,['Invitar','Mostrar registro directo','Copiar'],['Por aprobar','Reparto de comisión','Aprobar pedido'],['Nómina por pagar','Por pagar','Marcar como pagado']],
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
 let moved=false,cleanup,practiceTarget;
 function clearPanel(){
  cleanup?.();cleanup=null;practiceTarget=null;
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
 // Render the same controls in an inert, isolated tree. Never copy a live field, draft or handler.
 function practiceControls(root,customer,step){
   const {checkoutIntro,deliveryChoices,identityFields,reviewLines,quantity}=window.PTHShop.practice;
   const byId=id=>document.getElementById(id);
   if(customer){
     const name=document.querySelector('.qo-card h3')?.textContent;
     if(!name&&step===2)return;
     root.innerHTML='<section class="sf-customer"><div class="sf-row"><b>Ordenar productos</b></div></section>';
     const section=root.firstElementChild,sort=byId('sort-selector-public').cloneNode(true);
     sort.removeAttribute('onchange');sort.value='precio_asc';
     section.firstElementChild.append(sort);
     if(step===1)return sort;
     if(step===2){
       section.insertAdjacentHTML('beforeend',`<article class="sf-card"><h3></h3><div class="sf-qty">${quantity({nombre:name},0)}</div></article>`);
       section.querySelector('h3').textContent=name;
       return section.querySelector('[data-shop=add]');
     }
     const review=byId('sf-cart').querySelector('.sf-primary').cloneNode(true);
     section.append(review);
     return review;
   }
   root.innerHTML=`<section class="sf-checkout" data-page="${step}"><div>${checkoutIntro()}<div id="checkout-form"></div></div></section>`;
   const body=root.querySelector('#checkout-form');
   root.querySelector('nav [data-step="'+step+'"]').setAttribute('aria-current','step');
   if(step===1){
     body.append(...identityFields(id=>{
       const group=document.createElement('div'),input=document.createElement('input');
       input.id='check-'+id;input.type=byId(input.id).type;input.required=byId(input.id).required;
       input.readOnly=true;input.autocomplete='off';
       group.append(document.createElement('label'),input);
       return input;
     }));
     return body.querySelector('#check-tel').parentElement;
   }
   if(step===2){
     body.innerHTML=deliveryChoices();
     body.querySelector('[data-pick="0"]').setAttribute('aria-pressed','true');
     return body.querySelector('.sf-row');
   }
   body.innerHTML='<div id="sf-recap">'+reviewLines('Nombre y apellidos','Teléfono · Carnet',false,'Municipio y localidad','Dirección · Mensajería')+'</div>';
   return body.querySelector('#sf-recap');
 }
 // Keep duplicate field ids and controls outside the live storefront and checkout.
 async function shopPanel(customer,step,alive){
  if(!window.PTHShop?.ready)return;
  const panel=document.createElement('dialog'),host=document.createElement('div');
  panel.dataset.practiceShop='';panel.append(host);
  panel.style.cssText='margin:6vh auto auto;width:min(94vw,470px);max-height:84vh;overflow:auto;border:0;border-radius:20px;background:white;padding:0';
  const root=host.attachShadow({mode:'open'});
  const target=practiceControls(root,customer,step);
  if(!target)return;
  const style=document.createElement('style'),link=document.createElement('link');
  style.textContent=`:host{display:block;font:600 15px/1.45 Manrope,system-ui,sans-serif;color:#102747;--panel:white;color-scheme:light}
    *{box-sizing:border-box}button,select,input{font:inherit;color:inherit;border:0;background:white;padding:0}
    h2,h3,p{margin:0}svg{width:20px;height:20px}
    section.sf-customer{display:grid;gap:18px;padding:18px}.sf-customer>.sf-row{flex-wrap:wrap;justify-content:space-between}
    .sf-card{gap:12px}.sf-checkout>div{padding-bottom:18px!important}`;
  link.rel='stylesheet';link.href=document.querySelector('#shop-style').href;
  const ready=new Promise(resolve=>{link.onload=()=>resolve(true);link.onerror=()=>resolve(false);setTimeout(()=>resolve(false),1500)});
  root.prepend(style,link);
  document.body.append(panel);present(panel,()=>panel.remove());
  if(await ready&&alive())practiceTarget=target;
 }
 async function prepare(id,i,alive){
  if(scope)return;
  // The results controls arrive with the lazy panel. Only wait on the first step.
  if(id==='resultados'&&i===0){
   for(let n=0;n<40&&alive()&&!document.getElementById('gr-dates');n++)await new Promise(r=>setTimeout(r,40));
   return;
  }
  if(id==='cliente'&&i>0)return shopPanel(true,i,alive);
  if(id==='pedido'&&i>=2)return shopPanel(false,i-1,alive);
  if(id==='pedido'&&i===1){
   const bar=document.querySelector('#qo-summary[hidden]');
   if(!bar)return;
   const amounts=bar.querySelector('[aria-live]'),hidden=amounts.hidden;
   amounts.hidden=true;bar.hidden=false;
   cleanup=()=>{amounts.hidden=hidden;bar.hidden=!window.PTHGestorOrder?.hasItems?.()};
  }
  if(id==='comparar'&&i>=2){
   const restore=window.PTHGestorOrder?.practiceCompare?.(i);
   if(restore&&i===3)present(document.querySelector('#qc-dialog'),restore);
   else cleanup=restore;
  }
  if(id==='difusion'&&i===3){
   const button=document.querySelector('#btn-copy-bulk');
   if(!button||button.disabled||button.hidden||button.classList.contains('hidden')||button.querySelector('.material-symbols-outlined')?.textContent.trim()==='lock')return;
   await window.PTHAssets?.load('sales');
   if(!alive())return;
   const panel=window.PTHSalesTools?.practiceComposer?.();
   if(panel)present(panel,()=>panel.remove());
  }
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
   const {practiceOffers}=await import('./sales-hub.mjs?v=20261222-academia4');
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
  if(practiceTarget?.isConnected)return practiceTarget;
  const invalid=scope==='context'&&lesson.id==='pedido'&&index>=2
   ?document.querySelector('#cart-modal:not(.hidden) [data-stage="'+(index-1)+'"] [data-sf-error]'):null;
  if(invalid?.getClientRects().length)return invalid.closest('.sf-field')||invalid;
  const own=scope==='context'&&lesson.id==='pedido'?[null,null,'#check-tel','#sf-delivery .sf-row, #sf-zone','#sf-amounts']:
    scope==='studio'?['.ms-top h1, .pth-studio-heading h1','.pth-studio-product-choice','.ms-next, [data-prepare]','[data-preview] canvas']:
    scope==='servicios'?['#navigation [data-page=catalog], #start-order','#directory','#quote .fee',document.querySelector('#create [data-guide-tip]')?'#create .field:has([data-guide-tip])':'#create button[type=submit]']:null;
  const selector=own?own[index]:targets[lesson.id]?.[index]||lesson.steps[index][2];
  if(!selector)return null;
  // A help link inside a modal must never point through that modal to the catalogue.
  const surface=scope==='context'?(document.querySelector('dialog:modal')||document.querySelector('#cart-modal:not(.hidden)')||document):document;
  return [...surface.querySelectorAll(selector)].find(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&n.offsetWidth>0);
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
