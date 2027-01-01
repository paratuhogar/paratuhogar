// Local retrieval only. Phrases are matched against the guides available to this account.
const normalized=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const words=value=>normalized(value).match(/[a-z0-9]{3,}/g)||[];
const noise=new Set(words('como donde cual cuando puedo para del por que los las con una mis quiero necesito hacer hace tiene hay saber sobre desde este esta este aqui ese tiene puedo abrir ayuda debo cual cuales'));
const stem=word=>word.replace(/(ar|er|ir|es|os|as|o|a|s)$/,'');
const intents=[
 [/posventa|venta exitosa|testimonio|pedir recomendacion/,'seguimiento',4],
 [/cobr|liquida|saldo|comision/,'comisiones',2],
 [/pedido.*(cort|conex|duplic|otra vez|dos veces)|duplic|registr.*dos veces/,'pedido',4],
 [/precio.*(menor|bajo)|barat|economic/,'buscar',2],
 [/mas vendid|popular|mas vist|solicitud de compra/,'cliente',1],
 [/favorit/,'buscar',3],
 [/subgest|invit/,'equipo',2],
 [/tienda.*(enlace|link|compart)|(enlace|link|compart).*tienda/,'tienda',3],
 [/enlace.*(equipo|producto)|afiliad/,'oferta',2],
 [/solar|clima|split|instalaci|refrigera|servicio/,'servicios',1],
 [/comision.*(servicio|clima|solar|split)|(servicio|clima|solar|split).*comision/,'servicios',2],
 [/factura|comprobante|reenvi/,'historial',2],
 [/garantia|reclam/,'garantia',2], [/sin (datos|internet|conexion)|desconect/,'conexion',1],
 [/mensajeria|reparto|envio.*(precio|costo)|cuanto.*envio/,'entrega',2],
 [/magic|studio|tarjeta|diseno/,'studio',1], [/cotiza|presupuesto/,'cotizar',1],
 [/ranking|clasifica|puesto/,'ranking',2], [/premio|recompensa|puntos/,'puntos',1],
 [/(?:donde|consultar|ver|veo|encontrar|cuantos|saldo).*puntos|^mis puntos$|puntos disponibles/,'puntos',0],
 [/reto|concurso|meta de puntos/,'puntos',3],
 [/visitas|clics|clicks|bono|contenido/,'puntos',2], [/canje|reservar .*premio|reservar premio|electrodomestico|cobr.*puntos/,'puntos',4],
 [/reclam.*puntos|faltan puntos|puntos.*faltan/,'actividad',4], [/avisos.*puntos|notifica.*puntos|insignias|ranking.*puntos/,'actividad',1],
 [/simul.*puntos/,'actividad',2], [/actividad.*puntos|filtrar.*puntos/,'actividad',3],
 [/comparar|comparacion/,'comparar',0], [/crear.*pedido|armar.*pedido|primer pedido/,'pedido',0],
 [/que (puedo |debo |me conviene )?(vender|ofrecer|promocionar)|mis (productos|equipos) mas vendidos|resultados|estadisticas de (mis )?ventas/,'resultados',1],
 [/comision (por (producto|unidad)|parcial)|entrega(s)? mixta(s)?|que (equipo|producto).*comision/,'resultados',3],
 [/campana|revolico|comparar canales/,'campanas',2],
 [/campana.*(studio|imagen)|(studio|imagen).*campana/,'campanas',3],
 [/(resultado|visita|ganancia|clic|pedido).*campana|campana.*(resultado|visita|ganancia|clic|pedido)|comparar canales/,'campanas',4],
 [/mis clientes|buscar cliente|buscar al cliente|cartera|ficha (del?|de un) cliente/,'cartera',0],
 [/registrar contacto|producto consultado/,'cartera',2], [/vincular cotiza|programar seguimiento/,'cartera',3],
 [/repetir (un |el )?pedido|recompra/,'gestion',1], [/cancelar (un |el )?pedido|motivo de cancelacion/,'gestion',3],
 [/evitables|historial de cambios/,'gestion',4], [/detalle.*comision/,'comisiones',3]
];
export function answer(question,guides){
 const q=normalized(question);
 const wanted=[...new Set(words(q).filter(w=>!noise.has(w)).map(stem).filter(w=>w.length>=3))];
 const intent=intents.filter(([exp])=>exp.test(q)).pop();
 if(intent){
  const guide=guides.find(g=>g.id===intent[1]);
  if(!guide)return null;
  const target=guide.id==='comisiones'&&/saldo|potencial|disponible|liquidado/.test(q)?1:intent[2];
  return {guide,index:Math.min(target,guide.steps.length-1)};
 }
 if(!wanted.length)return null;
 const score=text=>{
  const terms=words(text).map(stem);
  return wanted.filter(w=>terms.includes(w)).length;
 };
 let best=null;
 for(const guide of guides.filter(g=>!g.auto)){
  const base=score(guide.title+' '+guide.keywords);
  guide.steps.forEach(([label,description],index)=>{
   const n=3*score(label)+2*base+score(description);
   if(n>=2&&(!best||n>best.n))best={guide,index,n};
  });
 }
 return best;
}
export const clipNames={
 cartera:'Busca en Mis clientes',gestion:'Repetir un pedido entregado',inicio:'Encontrar la Academia',cliente:'De la tienda al pedido',cotizar:'Preparar una cotización',campanas:'Crea un enlace por canal',seguimiento:'Programar un recordatorio',
 historial:'Descargar una factura',garantia:'Reportar una garantía',precios:'Filtrar precios',ranking:'Entender la clasificación',resultados:'Elegir qué vender',
 puntos:'Ganar puntos y elegir un premio',actividad:'Consultar actividad y reclamar puntos',equipo:'Invitar a un comercial',conexion:'Preparar el trabajo sin conexión',ayuda:'Explicar una incidencia',
 buscar:'Ordenar por precio',favoritos:'Guardar favoritos',oferta:'Copiar el enlace de afiliado',pedido:'Ajustar las unidades',
 comparar:'Comparar dos equipos',entrega:'Consultar tarifas',difusion:'Crear un mensaje',tienda:'Compartir tu tienda',
 comisiones:'Revisar movimientos',studio:'Diseñar una tarjeta',servicios:'Montaje de split',solar:'Instalación solar'
};
export const clipOwner=id=>({favoritos:'buscar',solar:'servicios'})[id]||id;
export const videoIds=(clips,guide)=>Object.keys(clipNames).filter(id=>clips?.[id]&&clipOwner(id)===guide);
export function showVideo({box,screen,exit,clip,key}){
 const steps=clip.steps;
 const $=selector=>box.querySelector(selector);
 screen(`<header><button class="back" data-action="return">← Guía</button>${exit}</header>
 <div class="movie">
  <section class="player"><video playsinline muted preload="none" disablepictureinpicture aria-label="Demostración sin sonido"></video>
   <button class="tap" hidden></button></section>
  <section class="instruction"><small class="eyebrow">Vídeo de práctica · Datos de ejemplo</small>
   <h1 tabindex="-1">${clipNames[key]}</h1><div class="timeline"></div>
   <p role="status"></p><div class="controls">
   <button class="soft" data-rewind>Anterior</button>
   <button class="primary" data-forward>Siguiente</button></div>
   <button data-play class="back">▶ Ver sin pausas</button>
   <button data-action="return" class="back">Volver a los pasos</button>
  </section>
 </div>`);
 const video=$('video'),tap=$('.tap'),prev=$('[data-rewind]'),next=$('[data-forward]'),play=$('[data-play]'),note=$('[role=status]');
 let index=0,uninterrupted=false;
 const duration=2.4,buttons=steps.map((_,i)=>{
  const el=document.createElement('button');el.setAttribute('aria-label','Pulsación '+(i+1));
  el.onclick=()=>seek(i);$('.timeline').append(el);return el;
 });
 function draw(){
  const {caption,rect:[x,y,w,h]}=steps[index];
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i<=index)));
  note.textContent=(index+1)+' / '+steps.length+' · '+caption;
  prev.disabled=index===0;next.textContent=index===steps.length-1?'Terminar':'Siguiente';
  play.textContent=uninterrupted?'Ⅱ Pausar':'▶ Ver sin pausas';
  tap.hidden=uninterrupted;
  tap.setAttribute('aria-label',caption+'. Avanzar sin realizar la acción');
  Object.assign(tap.style,{left:x*100/390+'%',top:y*100/734+'%',width:w*100/390+'%',height:h*100/734+'%'});
 }
 function seek(i){
  if(!video.isConnected)return;
  if(i>=steps.length){$('[data-action=return]').click();return}
  index=Math.max(0,i);uninterrupted=false;
  video.pause();video.currentTime=index*duration;draw();
  // Show one recorded tap, pause before the next scene and wait for the learner.
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   video.play().catch(()=>{});
 }
 video.ontimeupdate=()=>{
  if(!video.isConnected)return;
  if(uninterrupted){
   const current=Math.min(steps.length-1,Math.floor(video.currentTime/duration));
   if(index!==current){index=current;draw()}
  }else if(video.currentTime>=(index+1)*duration-.56){
   video.pause();
   if(video.currentTime>=(index+1)*duration)video.currentTime=index*duration+.4;
  }
 };
 video.onended=()=>{uninterrupted=false;index=steps.length-1;draw();play.textContent='▶ Repetir vídeo'};
 prev.onclick=()=>seek(index-1);tap.onclick=next.onclick=()=>seek(index+1);
 play.onclick=()=>{
  if(uninterrupted){video.pause();uninterrupted=false;draw();return}
  uninterrupted=true;video.currentTime=0;index=0;draw();
  video.play().catch(()=>{uninterrupted=false;draw()});
 };
 video.onloadeddata=()=>seek(0);
 video.onerror=()=>{
  if(!video.isConnected)return;
  $('.player').hidden=true;$('.timeline').hidden=true;$('.controls').hidden=true;play.hidden=true;
  note.textContent='El vídeo no se pudo cargar. Puedes seguir la guía con el puntero.';
 };
 note.textContent='Cargando la demostración…';prev.disabled=true;
 video.preload='auto';
 video.src='/assets/academia/'+key+'.mp4?v='+clip.hash;video.load();
}
export function reportFile(available,done,name){
 const label=String(name||'Comercial').trim().slice(0,72);
 const report={format:'pth-academia-1',label,date:new Date().toISOString(),guides:available.map(g=>[g.id,!!done(g)])};
 return new Blob([JSON.stringify(report)],{type:'application/json'});
}
