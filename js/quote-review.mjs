import {$,esc,money,thumb,valid} from './sales-api.mjs';
import {warranty} from './sales-messages.mjs';
import {quoteEstimate} from './quote-estimate.mjs';

function options(map,value,label){
 return '<option value="">'+label+'</option>'+Object.keys(map||{}).sort().map(k=>
  '<option '+(k===value?'selected':'')+'>'+esc(k)+'</option>').join('');
}

function summary(t){
 const delivery=t.pickup?'Solo recogida en almacén':t.free?'Envío ordinario gratis':
  t.shipping==null?'Mensajería por confirmar':'Mensajería ordinaria · '+money(t.shipping);
 return '<small>Equipos · '+money(t.equipment)+' · '+delivery+'</small>'+
  (t.total==null?'':'<strong>Total estimado · '+money(t.total)+'</strong>');
}

export function review(box,proposal,active,accept){
 const main=$('main',box),area=$('#check-municipio'),place=$('#check-localidad');
 const original=()=>new Map(proposal.items.map(i=>[i.id,i.qty]));
 const initial=()=>proposal.delivery_zone||{municipio:area.value,localidad:place.value};
 let chosen=original(),zone=initial(),displayed;
 box.classList.add('quote-review');
 box.setAttribute('aria-label','Revisar cotización');
 box.insertAdjacentHTML('beforeend','<footer><div aria-live="polite"></div><p role="status"></p><button class="primary"></button></footer>');
 const submit=$('footer button',box);
 const notify=text=>$('footer p',box).textContent=text;
 function calculate(){
  const lines=[],missing=[],merged=cart.slice(),included=[];
  let error='';
  for(const [id,qty] of chosen){
   const p=productosRaw.find(p=>String(p.id)===id);
   if(!valid(p)||!Number.isFinite(Number(p.precio))||Number(p.precio)<=0){
    missing.push({id,name:p?.nombre||'Equipo retirado'});continue;
   }
   lines.push({...p,qty});
   const index=cart.findIndex(row=>String(row.id)===id);
   if(cart.some(row=>row.id==null&&row.nombre===p.nombre)){
    error='Revisa primero el equipo sin referencia de tu carrito.';continue;
   }
   const line=newCartLine(p,Math.max(qty,cart[index]?.qty||0));
   if(index<0)merged.push(line);else merged[index]=line;
   included.push(line);
  }
  if(new Set(merged.map(PTHCheckoutForm.isWholesale)).size>1)error='Separa los pedidos mayoristas y minoristas.';
  if(merged.length>100)error='Revisa el tamaño de tu carrito antes de continuar.';
  const estimate=rows=>quoteEstimate(rows,zone,tarifasMensajeria);
  const offer=estimate(lines),combined=estimate(merged);
  const stamp=JSON.stringify([lines.map(p=>[p.id,p.qty,p.precio,p.garantia]),missing,offer,combined,error,
   merged.map(p=>[p.id,p.qty,p.precio_venta])]);
  return {lines,missing,merged,included,offer,combined,error,stamp};
 }
 function render(note=''){
  const {lines,missing,combined,offer,error,stamp}=calculate();
  displayed=stamp;
  const focus=box.contains(document.activeElement)?document.activeElement.id:'';
  const zoneNeeded=lines.length&&!(combined.pickup||combined.free);
  const rates=tarifasMensajeria||{};
  const selectors=zoneNeeded?'<div class="tools"><select id="quote-area" aria-label="Municipio">'+
   options(rates,zone.municipio,'Municipio')+'</select><select id="quote-place" aria-label="Reparto">'+
   options(rates[zone.municipio],zone.localidad,'Reparto')+'</select></div>':'';
  main.innerHTML='<h3>'+esc(proposal.title)+'</h3><small>Precios actuales · Pago al recibir</small>'+
   lines.map((p,i)=>'<article><img alt="" loading="lazy" src="'+thumb(p)+'"><div><b>'+esc(p.nombre)+'</b>'+
    '<small>'+esc(warranty(p.garantia))+' · '+money(p.precio)+' por unidad</small>'+
    '<strong>'+money(p.qty*p.precio)+'</strong><div class="tools">'+
    [-1,1,0].map(d=>'<button id="qty-'+i+'-'+d+'" data-id="'+esc(p.id)+'" data-step="'+d+
     '" aria-label="'+(d===1?'Aumentar ':d?'Reducir ':'Quitar ')+esc(p.nombre)+'" '+
     (d&& (p.qty+d<1||p.qty+d>20)?'disabled':'')+'>'+(d===1?'+':d?'−':'Quitar')+'</button>'+
     (d===-1?'<b>'+p.qty+'</b>':'')).join('')+'</div></div></article>').join('')+
   missing.map(m=>'<p class="unavailable">'+esc(m.name)+' · No disponible. Quedará fuera del pedido.</p>').join('')+
   (!chosen.size?'<p>Has quitado todos los equipos.</p>':'')+
   '<button id="restore-quote">Restaurar propuesta</button>'+selectors+
   (zoneNeeded&&zone.localidad&&!rates[zone.municipio]?.[zone.localidad]?'<p>Comprueba la zona. No encontramos la tarifa.</p>':'')+
   (cart.length&&lines.length?'<h3>Tu selección</h3>'+summary(offer)+
    '<p>El pedido incluye tu carrito anterior. Si un equipo se repite se conserva la cantidad mayor.</p>':'')+
   '<h3>Consultar al comercial</h3><div class="tools">'+
   ['Busco algo más económico','Tengo dudas sobre la entrega','Quiero consultar la garantía','Necesito otro equipo']
    .map(q=>'<button data-ask="'+q+'">'+q+'</button>').join('')+'</div>';
  $('footer div',box).innerHTML=lines.length&&!error?(cart.length?'<b>Pedido completo</b>':'')+summary(combined):'';
  submit.textContent=missing.length?'Continuar solo con los disponibles':'Añadir y revisar pedido';
  submit.disabled=!lines.length||!!error;
  notify(error||note);
  if(focus)document.getElementById(focus)?.focus({preventScroll:true});
 }
 main.onchange=e=>{
  if(e.target.id==='quote-area')zone={municipio:e.target.value,localidad:''};
  else if(e.target.id==='quote-place')zone={...zone,localidad:e.target.value};
  render();
 };
 main.onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn||!active())return;
  const {id,step,ask}=btn.dataset;
  if(ask){
   const names=proposal.items.filter(i=>chosen.has(i.id)).map(i=>productosRaw.find(p=>String(p.id)===i.id)?.nombre).filter(Boolean);
   const topic='«'+proposal.title+'»'+(names.length?' ('+names.join(', ').slice(0,1100)+')':'');
   const location=[zone.localidad,zone.municipio].filter(Boolean).join(', ');
   PTHShop.ask(null,null,location,'Hola, '+ask.toLowerCase()+'. ¿Me ayudas con mi cotización de '+topic+'?'+(location?' Zona: '+location+'.':''),'información sobre '+topic);
   return;
  }
  if(btn.id==='restore-quote'){chosen=original();zone=initial()}
  else if(id){if(step==='0')chosen.delete(id);else chosen.set(id,chosen.get(id)+Number(step))}
  render();
 };
 submit.onclick=()=>{
  if(!active()||!box.open||isGestorCatalogMode()||window.PTHPendingCheckoutUI?.cartLocked()){
   notify('Comprueba el estado del pedido antes de continuar.');return;
  }
  const next=calculate();
  if(next.stamp!==displayed||next.error||!next.lines.length){
   render('La propuesta cambió. Revisa los importes antes de continuar.');return;
  }
  const useZone=!next.combined.pickup&&!next.combined.free&&next.combined.shipping!=null&&zone.localidad;
  if(useZone&&(area.value||place.value)&&(zone.municipio!==area.value||zone.localidad!==place.value)
    &&!confirm('¿Cambiar la zona del pedido a '+zone.localidad+', '+zone.municipio+'?'))return;
  submit.disabled=true;
  cart=next.merged;
  accept(next.included);
  $('#cart-count').innerText=cart.reduce((n,p)=>n+p.qty,0);
  window.PTHAnalytics?.event('add_to_cart');
  if(typeof captureGhostLead==='function')captureGhostLead();
  box.close();
  toggleCartModal(true);
  if(useZone){
   PTHShop.setZone(zone.municipio,zone.localidad);
  }
 };
 render();
 if(!Object.keys(tarifasMensajeria||{}).length)loadTarifasMensajeria().then(()=>{
  if(active()&&box.open)render();
 }).catch(()=>{if(box.open)notify('No se pudo comprobar la mensajería.')});
}
