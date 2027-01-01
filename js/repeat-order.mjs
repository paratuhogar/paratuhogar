// Historic names are a fallback for orders without a verified product snapshot.
export function matchLines(orders,catalog,available){
 const grouped=new Map(),missing=[];
 for(const o of orders){
  const rows=o.lines?.length?o.lines:String(o.product||'').split(/\s+\+\s+(?=\d+x\s+)/i).map(raw=>{
   const match=raw.trim().match(/^(?:(\d+)x\s+)?(.+?)(?:\s+\[(?:USD|CUP)\])?$/i);
   return {name:match?.[2]?.trim(),qty:Number(match?.[1]||1)};
  });
  for(const row of rows){
   const found=catalog.filter(p=>row.id?String(p.id)===String(row.id):p.nombre===row.name);
   const p=found[0],qty=Number(row.qty);
   if(found.length!==1||!available(p)||!(Number(p.precio)>0)||!Number.isFinite(Number(p.precio))||!Number.isSafeInteger(qty)||qty<1){
    missing.push(row.name||'Artículo sin identificar');continue;
   }
   const key=String(p.id),sum=qty+(grouped.get(key)?.qty||0);
   grouped.set(key,{product:p,qty:sum});
  }
 }
 if(missing.length)throw Error('No pudimos confirmar estos equipos con el catálogo actual. Revisa la disponibilidad o prepara el pedido manualmente. '+missing.join(' · '));
 if(!grouped.size)throw Error('Faltan los equipos de este pedido.');
 return [...grouped.values()];
}
export function addressOf(order,form){
 const text=String(order?.address||order?.direccion||'').split(/\s*\[NOTA:/i)[0].trim();
 const locality=text.match(/\s+\(([^()]*)\)$/);
 const {number,address}=form.splitHouseNumber(locality?text.slice(0,locality.index):text);
 return {pickup:order?.municipio==='Almacén',municipio:order?.municipio||'',localidad:locality?.[1]||'',number,address};
}
function unlocked(){
 if(navigator.onLine===false||offlineStorefront.usingCopy())throw Error('Conéctate para comprobar los precios y la entrega.');
 if(window.PTHPendingCheckoutUI?.active()||window.PTHPendingCheckoutUI?.cartLocked()||readNewCheckoutOutcome()?.attempt||checkoutSubmitGuard.token())
  throw Error('Hay un intento de compra pendiente. Comprueba su estado antes de preparar otro pedido.');
 if(window.PTHCoupons?.code())throw Error('Quita el cupón del pedido actual antes de preparar otro.');
}
export async function plan(orders,current){
 unlocked();
 const [catalog,tariffs]=await Promise.all([loadProducts(true),loadTarifasMensajeria()]);
 if(!current())return;
 if(!catalog||!tariffs||offlineStorefront.usingCopy())throw Error('No se pudo actualizar el catálogo o la mensajería. Reintenta con conexión.');
 const form=window.PTHCheckoutForm;
 const lines=matchLines(orders,productosRaw,isProductCurrentlyAvailable).map(({product,qty})=>newCartLine(product,qty));
 if(new Set(lines.map(form.isWholesale)).size>1)throw Error('Prepara por separado los equipos mayoristas y los demás.');
 const delivery=addressOf(orders[0],form);
 if(lines.some(form.requiresPickup))delivery.pickup=true;
 const terms={...delivery,lines,tariffs:tarifasMensajeria};
 const estimate=form.estimate(terms);
 delivery.wasExpress=orders[0].service==='express';
 delivery.express=delivery.wasExpress&&form.expressOffer(terms);
 if(delivery.express){
  estimate.shipping=delivery.express.price;
  estimate.total=estimate.equipment+estimate.shipping;
 }
 const snapshot=productosRaw,zones=tarifasMensajeria;
 const apply=()=>{
  if(snapshot!==productosRaw||zones!==tarifasMensajeria)throw Error('El catálogo o la mensajería cambió. Vuelve a preparar el pedido.');
  return fill(orders[0],delivery,lines);
 };
 return {lines,delivery,estimate,apply};
}
export function fill(person,delivery,lines=null){
 unlocked();
 const form=window.PTHCheckoutForm,el=id=>document.getElementById('check-'+id);
 const previous=form.readForm(document);
 if((lines&&cart.length)||previous.nombre||previous.tel||previous.ci||previous.dir||previous.notas||previous.houseNumber||previous.vuelto){
  if(!confirm((lines?'Sustituirás el carrito y los datos de entrega.':'Conservarás los productos y sustituirás los datos del cliente.')+' ¿Quieres continuar?'))return false;
 }
 if(lines){
  cart=lines;volatileCheckoutIntent=null;newCheckoutShippingOverride=null;newCartRevision=null;
  document.getElementById('cart-count').textContent=String(cart.reduce((s,p)=>s+p.qty,0));
 }
 clearAutoSave();
 el('notas').value='';el('shipping-service').value='ordinary';
 document.getElementById('assisted-sale-checkbox').checked=false;
 const pickup=delivery.pickup||cart.some(form.requiresPickup);
 delete el('recogida').dataset.forced;
 el('recogida').checked=pickup;toggleRecogidaEnAlmacen();
 el('tel').value=person.phone;el('nombre').value=person.name;
 if(!pickup){
  let area=delivery.municipio;
  if(!area&&delivery.localidad){
   const matches=Object.keys(tarifasMensajeria).filter(zone=>Object.hasOwn(tarifasMensajeria[zone],delivery.localidad));
   if(matches.length===1)area=matches[0];
  }
  el('municipio').value=area;actualizarLocalidades();
  el('localidad').value=delivery.localidad;
  el('dir').value=delivery.address;el('houseNumber').value=delivery.number;
 }
 if(delivery.express&&!pickup)el('shipping-service').value='express';
 if(lines||cart.length){
  toggleCartModal(true);recalcularTotalFinal();persistNewCartDraft();
  window.PTHCheckoutForm.refreshValidationFeedback(document);
 }else{
  showSection('catalogo');
  alert('Cliente seleccionado. Añade los productos y revisa sus datos en el carrito antes de confirmar.');
 }
 return true;
}
