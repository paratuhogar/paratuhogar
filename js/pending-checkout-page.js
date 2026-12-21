/* The normal checkout fields with an explicitly saved account-only device copy. */
(() => {
  'use strict';
  let storage,idb;try{storage=localStorage;idb=indexedDB;}catch(_){}
  const api=window.PTHPendingCheckout,queueStore=api.indexedStore(idb),queue=api.create(queueStore),copyApi=window.PTHOfflineCheckoutCopy,copies=copyApi.create(idb),shared=window.PTHCheckoutForm;
  const owner=api.localOwner(storage)||PTHSecureData.expiredCheckoutOwner?.(),form=document.getElementById('checkout-form'),workspace=document.getElementById('checkout-workspace'),status=document.getElementById('pending-status');
  const selection=new Map();let products=[],tariffs=[],savedCopy=null,fields=null,records=[],busy=false,departing=false,generation=0,saveIntent=null,copyStamp=null,purgePromise=null;
  copyApi.bindLifecycle(window,storage,copies);
  const cleanupPending=()=>typeof PTHSecureData.pendingPrivatePurgeOwners!=='function'||PTHSecureData.pendingPrivatePurgeOwners().length>0||PTHSecureData.hasPendingPrivatePurge?.(owner)===true||PTHSecureData.privatePurgePersistenceFailed?.()===true;
  const inScope=token=>!cleanupPending()&&api.localOwner(storage)===owner&&(token===undefined||PTHSecureData.token()===token);
  const localSessionValid=()=>{const expiry=PTHSecureData.expiresAt?.();return inScope()&&Number.isFinite(expiry)&&expiry>Date.now();};
  const normal=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
  const labels={queued:'Esperando conexión para enviar.',sending:'Comprobando y enviando. Espera la confirmación de la tienda.',uncertain:'Comprobaremos si la tienda lo recibió antes de reintentar.',blocked:'Necesita revisión. Abre tu cuenta con conexión para comprobarlo.',paused:'Los reintentos están detenidos. Comprueba si la tienda lo recibió.',expired:'El pedido venció. Revisa tus pedidos antes de preparar otro.',confirmed:'La tienda confirmó que recibió este pedido.'};
  const pendingCopy=count=>count===1?'Pedido guardado en este teléfono. Sal a buscar señal y mantén esta página abierta. Cuando recuperes conexión, enviaremos tu pedido automáticamente. Te avisaremos cuando la tienda confirme que lo recibió.':count+' pedidos guardados en este teléfono. Sal a buscar señal y mantén esta página abierta. Cuando recuperes conexión, enviaremos tus pedidos automáticamente. Te avisaremos cuando la tienda confirme que recibió cada uno.';
  function button(parent,label,callback,kind=''){const node=document.createElement('button');node.type='button';node.textContent=label;node.className=kind;node.onclick=async()=>{node.disabled=true;try{await callback();}catch(error){if(inScope())status.textContent=error.code==='BUSY'?'Se está comprobando este pedido. Espera antes de cambiarlo.':'No se pudo completar la operación. El estado anterior se conserva.';}finally{node.disabled=false;}};parent.append(node);}
  function fullLines(){return [...selection.values()].map(line=>({...products.find(product=>product.id===line.id),...line,precio_venta:line.price}));}
  function recalculate(){const values=shared.readForm(document),estimate=shared.estimate({...values,lines:fullLines(),tariffs});document.getElementById('resumen-equipos').textContent=estimate.equipment===null?'Por revisar':'$'+estimate.equipment.toFixed(2);document.getElementById('resumen-envio').textContent=estimate.shipping===null?'Elige la zona de entrega':estimate.shipping===0?(values.pickup?'Recogida: $0':'GRATIS'):'$'+estimate.shipping.toFixed(2);document.getElementById('total-convertido').textContent=estimate.total===null?'Por completar':'$'+estimate.total.toFixed(2)+' USD';return estimate;}
  function renderSelection(){const wholesale=fullLines().some(shared.isWholesale),required=fullLines().some(shared.requiresPickup),pickup=document.getElementById('check-recogida'),pickupContainer=pickup.parentElement,addressContainer=document.getElementById('check-dir').parentElement;if(required){pickup.checked=true;fields?.togglePickup();pickupContainer.style.display='none';addressContainer.style.display='none';if(wholesale)document.getElementById('check-dir').value='Almacén Inbond (Mayorista B2B)';}else{pickupContainer.style.display='flex';addressContainer.style.display='block';}const cart=document.getElementById('cart-items');cart.replaceChildren();for(const line of selection.values()){const product=products.find(p=>p.id===line.id);const node=document.createElement('p');node.textContent=line.qty+' × '+(product?.nombre||'Producto guardado')+' · $'+line.price.toFixed(2);cart.append(node);}document.getElementById('pending-selection').textContent=[...selection.values()].reduce((sum,line)=>sum+line.qty,0)+' equipos seleccionados. '+(required?'Solo recogida en almacén.':'La selección se mantiene al buscar.');recalculate();}
  function renderProducts(){const container=document.getElementById('pending-products');container.replaceChildren();const terms=normal(document.getElementById('pending-search').value).split(' ').filter(Boolean),rows=products.filter(p=>p.disponible==='SI'&&terms.every(term=>normal(p.nombre).includes(term)));for(const product of rows.slice(0,30)){const row=document.createElement('div');row.className='product';const name=document.createElement('span');name.textContent=product.nombre+' · $'+product.precio.toFixed(2)+' USD';const quantity=document.createElement('input');quantity.type='number';quantity.min='0';quantity.max='10000';quantity.step='1';quantity.value=selection.get(product.id)?.qty||0;quantity.setAttribute('aria-label','Cantidad de '+product.nombre);quantity.oninput=()=>{const qty=Number(quantity.value);if(qty>0){const wholesale=shared.isWholesale(product),different=[...selection.values()].some(line=>shared.isWholesale(products.find(p=>p.id===line.id))!==wholesale);if(different){status.textContent='Los productos mayoristas se piden por separado. Termina o vacía la selección actual antes de añadir este producto.';quantity.value=selection.get(product.id)?.qty||0;return;}selection.set(product.id,{id:product.id,qty,price:product.precio});}else selection.delete(product.id);renderSelection();};row.append(name,quantity);container.append(row);}if(rows.length>30){const note=document.createElement('p');note.textContent='Busca un modelo para ver más resultados.';container.append(note);}renderSelection();}
  function clearPrivateView(){window.PTHPaste?.clear();records=[];products=[];tariffs=[];savedCopy=null;copyStamp=null;fields?.destroy();fields=null;selection.clear();saveIntent=null;form.reset();workspace.hidden=true;document.getElementById('pending-products').replaceChildren();document.getElementById('cart-items').replaceChildren();document.getElementById('crm-datalist').replaceChildren();document.getElementById('pending-summary').hidden=true;document.getElementById('pending-summary-text').replaceChildren();document.getElementById('pending-actions').replaceChildren();document.getElementById('pending-detail').textContent='';}
  const cleanupActions=document.createElement('div');cleanupActions.className='actions';cleanupActions.hidden=true;status.after(cleanupActions);
  const cleanupRetry=document.createElement('button');cleanupRetry.type='button';cleanupRetry.textContent='Volver a comprobar';cleanupRetry.onclick=async()=>{cleanupRetry.disabled=true;try{await refresh();await reconnect();}finally{cleanupRetry.disabled=false;}};cleanupActions.append(cleanupRetry);
  const cleanupMessage='No se pudo completar el borrado de los datos locales. Mantén esta página abierta y vuelve a comprobar. No mostraremos ni enviaremos pedidos hasta terminar la limpieza.';
  function showCleanupBlocked(){clearPrivateView();cleanupActions.hidden=false;status.textContent=cleanupMessage;document.getElementById('copy-status').textContent='Los datos guardados necesitan limpieza antes de usar este dispositivo.';}
  async function drainPrivatePurges(){
    if(purgePromise)return purgePromise;
    const secure=PTHSecureData;
    if(typeof secure.pendingPrivatePurgeOwners!=='function'||typeof secure.completePrivatePurge!=='function'||typeof secure.hasPendingPrivatePurge!=='function'){showCleanupBlocked();return false;}
    const accounts=secure.pendingPrivatePurgeOwners();
    if(!accounts.length){if(secure.privatePurgePersistenceFailed?.()){showCleanupBlocked();return false;}cleanupActions.hidden=true;return true;}
    // A durable IDs-only marker is acknowledged only after both private stores
    // were cleared. Never restore a marked account's old form while retrying.
    ++generation;clearPrivateView();
    purgePromise=(async()=>{
      let complete=true;
      for(const account of accounts){
        try{
          if(!PTHSecureData.preserveOfflineOrders?.(account))await queue.logout(account);
          await copies.clear(account);
          if(secure.hasPendingPrivatePurge(account)&&!secure.completePrivatePurge(account))throw Error('Cleanup marker retained');
          if(secure.hasPendingPrivatePurge(account))throw Error('Cleanup marker still pending');
        }catch(_){complete=false;}
      }
      if(cleanupPending())complete=false;
      if(!complete)showCleanupBlocked();else cleanupActions.hidden=true;
      return complete;
    })();
    try{return await purgePromise;}finally{purgePromise=null;}
  }
  function saveWithSessionGuard(data,intent,expectedToken){
    const guarded=api.create({update(account,mutate){
      return queueStore.update(account,rows=>{
        const expiry=PTHSecureData.expiresAt?.();
        if(account!==owner||!inScope(expectedToken)||!Number.isFinite(expiry)||expiry<=Date.now())throw Object.assign(Error('SESSION_CHANGED'),{code:'SESSION_CHANGED'});
        return mutate(rows);
      });
    }});
    return guarded.save(owner,data,intent);
  }
  async function checkReceipt(current){
    if(!await drainPrivatePurges()||!inScope())return;const token=PTHSecureData.token(),receipt=await PTHSecureData.checkout({operation:'receipt',attempt:current.outcome?.attempt||current.attempt});
    if(!inScope(token))return;
    if(receipt.error){status.textContent='No se pudo comprobar la recepción. Conservamos la clave del intento; revisa tus pedidos antes de preparar otro igual.';return;}
    if(receipt.data.complete){await queue.confirmed(owner,current.id,receipt.data.confirmed);if(inScope(token))await refresh();}
    else if(current.form)status.textContent='La tienda aún no confirma el envío completo. Reintenta desde tu misma cuenta.';
    else if(!receipt.data.confirmed.length){await queue.patch(owner,current.id,{attempt:null,state:'paused',priorAttempts:[...new Set([...(current.priorAttempts||[]),current.attempt].filter(Boolean))]});if(inScope(token)){await refresh();status.textContent='La tienda no confirma este intento. Conservamos su clave para evitar un duplicado si llega una respuesta tardía.';}}
    else status.textContent='La tienda confirma parte del pedido. Revísalo en tu cuenta; no se reenviará automáticamente.';
  }
  function renderRecords(){const section=document.getElementById('pending-summary'),container=document.getElementById('pending-summary-text');container.replaceChildren();section.hidden=!records.length;for(const current of records){const card=document.createElement('article');card.className='saved-order';card.dataset.orderId=current.id;const title=document.createElement('h3');title.textContent=current.form?'Pedido para '+current.form.nombre:'Pedido guardado';const state=document.createElement('p');state.textContent=labels[current.state]||labels.blocked;state.setAttribute('role','status');card.append(title,state);
    if(current.form){const address=document.createElement('p');address.textContent=current.form.pickup?'Recogida en el almacén':shared.checkoutAddress({address:current.form.dir,number:current.form.houseNumber,required:false})+' · '+current.form.localidad+', '+current.form.municipio;card.append(address);for(const line of current.lines){const node=document.createElement('p');node.textContent=line.qty+' × '+(products.find(p=>p.id===line.id)?.nombre||'Producto guardado')+' · $'+line.price.toFixed(2);card.append(node);}if(current.estimate?.total!==null&&Number.isFinite(current.estimate?.total)){const total=document.createElement('p');total.textContent='Total guardado: $'+current.estimate.total.toFixed(2)+' USD';card.append(total);}}
    if(current.message){const note=document.createElement('p');note.textContent=current.message;card.append(note);}if(current.state==='confirmed'){const receipt=document.createElement('p');receipt.className='receipt';receipt.textContent='Referencia de la tienda: '+(current.receipts||[]).map(row=>row.reference).filter(Boolean).join(', ');card.append(receipt);}
    const actions=document.createElement('div');actions.className='actions';card.append(actions);
    if(current.form)button(actions,current.outcome?.attempt?'Detener reintentos':'Cancelar pendiente',async()=>{if(!inScope())return;const token=PTHSecureData.token();await queue.cancel(owner,current.id);if(inScope(token))await refresh();},'danger');
    if(current.form&&['blocked','paused'].includes(current.state)){const link=document.createElement('a');link.href='/?pending_order=1';link.textContent='Revisar con conexión';link.className='secondary';actions.append(link);button(actions,'Reintentar con mi cuenta',async()=>{if(!inScope())return;const token=PTHSecureData.token();await queue.retry(owner,current.id);if(inScope(token)){await refresh();await reconnect();}});}
    if(current.attempt||current.outcome?.attempt)button(actions,'Comprobar recepción',()=>checkReceipt(current));container.append(card);
  }}
  async function refresh(){
    ++generation;
    if(!await drainPrivatePurges())return;
    const currentGeneration=++generation;
    const token=PTHSecureData.token();
    if(!owner||!localSessionValid()){clearPrivateView();status.textContent='Entra en tu misma cuenta con conexión. No enviaremos pedidos hasta comprobar tu sesión.';document.getElementById('copy-status').textContent='La copia de clientes no está disponible sin una sesión válida.';return;}
    let rows,copy;try{[rows,copy]=await Promise.all([queue.list(owner),copies.read(owner,{profile:copyApi.localProfile(storage)})]);}catch(_){if(currentGeneration===generation&&inScope(token)){status.textContent='No se pudo abrir el almacenamiento. Conserva tus datos y vuelve a intentarlo.';workspace.hidden=true;}return;}
    if(currentGeneration!==generation||!inScope(token))return;records=rows||[];savedCopy=copy;
    if(copy){if(copyStamp!==copy.savedAt){fields?.destroy();copyStamp=copy.savedAt;products=copy.products;tariffs=copy.tariffs;fields=shared.bind(document,{clients:copy.clients,tariffs,onChange:recalculate});renderProducts();}workspace.hidden=false;document.getElementById('copy-status').textContent='Copia de tu cuenta: '+copy.clients.length+' clientes · '+copy.products.length+' productos · tarifas de '+new Set(copy.tariffs.map(t=>t.municipio)).size+' municipios. Guardada '+new Date(copy.savedAt).toLocaleString('es-CU')+'.';}
    else{workspace.hidden=true;fields?.destroy();fields=null;copyStamp=null;products=[];tariffs=[];selection.clear();form.reset();document.getElementById('crm-datalist').replaceChildren();document.getElementById('pending-products').replaceChildren();document.getElementById('cart-items').replaceChildren();document.getElementById('copy-status').textContent='Abre tu cuenta con conexión y pulsa Guardar datos para usar sin conexión. Así tendrás tus productos, clientes y tarifas en este teléfono.';}
    renderRecords();const waiting=records.filter(row=>row.form&&['queued','sending','uncertain'].includes(row.state)),blocked=records.filter(row=>row.form&&['blocked','paused'].includes(row.state));
    status.textContent=waiting.length?pendingCopy(waiting.length):blocked.length?'Hay '+blocked.length+' pedido'+(blocked.length===1?'':'s')+' que necesita'+(blocked.length===1?'':'n')+' revisión. Abre tu misma cuenta con conexión y usa Revisar con conexión.':records.some(row=>row.state==='confirmed')?'La tienda recibió los pedidos confirmados. Puedes preparar otro.':'Completa los datos y confirma para guardar el pedido en este teléfono.';
    document.getElementById('pending-detail').textContent=waiting.length&&blocked.length?'También hay '+blocked.length+' pedido'+(blocked.length===1?'':'s')+' pendiente'+(blocked.length===1?'':'s')+' de revisión.':'';
  }
  async function reconnect(){if(!await drainPrivatePurges())return;if(busy||departing||navigator.onLine===false||!owner||!localSessionValid())return;busy=true;const token=PTHSecureData.token();try{const rows=await queue.list(owner);if(!inScope(token)||!rows.some(row=>row.form&&['queued','uncertain','sending'].includes(row.state)))return;const profile=await (PTHSecureData.refresh?.()||PTHSecureData.restore());if(!inScope(token))return;if(profile?.id!==owner){status.textContent='Vuelve a la misma cuenta que preparó los pedidos para enviarlos.';return;}departing=true;location.replace('/?pending_order=1');}catch(error){if(inScope(token)&&error.code!=='NETWORK_ERROR')status.textContent='Vuelve a entrar en tu misma cuenta con conexión para enviar los pedidos guardados.';}finally{busy=false;}}
  form.onsubmit=async event=>{event.preventDefault();if(!form.reportValidity())return;const submit=document.getElementById('final-submit-btn');
    if(submit.disabled)return;
    const label=submit.textContent.trim(),live=document.getElementById('checkout-action-status');
    submit.disabled=true;submit.setAttribute('aria-busy','true');
    submit.textContent=live.textContent='Guardando pendiente…';
    const token=PTHSecureData.token();try{if(!await drainPrivatePurges())return;if(!owner||!localSessionValid()||!savedCopy||Date.now()>=savedCopy.expiresAt)throw Object.assign(Error('ACCOUNT'),{code:'ACCOUNT'});const estimate=recalculate();if(estimate.shipping===null||estimate.total===null)throw Object.assign(Error('DELIVERY'),{code:'DELIVERY'});if(!saveIntent)saveIntent={intentId:Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join(''),savedAt:Date.now()};await saveWithSessionGuard({lines:[...selection.values()],form:shared.readForm(document),estimate,identityRequired:true,houseNumberRequired:true},saveIntent,token);if(!inScope(token))return;submit.textContent=live.textContent='✓ Guardado en este teléfono';saveIntent=null;selection.clear();form.reset();fields.togglePickup();document.getElementById('pending-search').value='';renderProducts();await refresh();await reconnect();}catch(error){if(cleanupPending()){showCleanupBlocked();}else if(inScope(token))status.textContent=['CI_REQUIRED','HOUSE_NUMBER_REQUIRED'].includes(error.code)?error.safeMessage:error.code==='INVALID'?'Selecciona productos con cantidades válidas y completa el nombre, el teléfono y la entrega.':error.code==='DELIVERY'?'Elige una zona con tarifa guardada o recogida en el almacén. No hemos guardado el pedido.':error.code==='LIMIT'?'Este teléfono ya tiene el máximo de pedidos pendientes. Envía o cancela alguno antes de preparar otro.':['ACCOUNT','SESSION_CHANGED'].includes(error.code)?'Tu sesión o la copia guardada venció. Conserva los datos y vuelve a entrar con conexión.':'No se pudo guardar el pedido. Mantén la página abierta y conserva los datos para reintentar.';}finally{
      submit.disabled=false;submit.setAttribute('aria-busy','false');submit.textContent=label;
      live.textContent='';
    }
  };
  form.addEventListener('input',()=>recalculate());document.getElementById('pending-search').oninput=renderProducts;
  // Clipboard access is a manual browser action; submitted text remains plain data.
  let pasteVersion=0;
  form.querySelector('#gestor-checkout-tools button').onclick=async()=>{
    const token=PTHSecureData.token(), stamp=copyStamp, version=++pasteVersion;
    const current=()=>inScope(token)&&version===pasteVersion&&copyStamp===stamp&&!workspace.hidden&&!busy;
    let message='';
    try{message=await navigator.clipboard.readText();}catch{}
    if(!current())return;
    if(!window.PTHPaste){status.textContent='El lector no está disponible. Completa los datos a mano.';return;}
    window.PTHPaste.open({message,current,tariffs:shared.tariffMap(tariffs),changed:recalculate});
  };
  window.addEventListener('storage',()=>{if(!inScope())clearPrivateView();void refresh();});window.addEventListener('pth:session-changed',()=>{clearPrivateView();void refresh();});
  window.addEventListener('online',()=>void reconnect());window.addEventListener('focus',()=>{void refresh();void reconnect();});setInterval(()=>{void refresh();void reconnect();},15000);void refresh().then(reconnect);
})();
