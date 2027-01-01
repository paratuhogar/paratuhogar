/* Explicit account-scoped local orders use the existing validated checkout. */
(() => {
  'use strict';
  const api = window.PTHPendingCheckout;
  if (!api) return;
  let storage, idb;
  try { storage = localStorage; idb = indexedDB; } catch (_) {}
  const queueStore = api.indexedStore(idb);
  const queue = api.create(queueStore);
  const copyApi = window.PTHOfflineCheckoutCopy;
  const copies = copyApi?.create(idb);
  if (copies) copyApi.bindLifecycle(window, storage, copies);
  const form = document.getElementById('checkout-form');
  const modal = document.getElementById('cart-modal');
  const confirmationHelp = document.getElementById('checkout-confirmation-help');
  const onlineConfirmationHelp = confirmationHelp?.textContent || '';
  const lastStep = document.getElementById('checkout-last-step');
  const owner = () => window.PTHSecureData.accountId?.() || null;
  const token = () => window.PTHSecureData.token();
  const offlineMode = () => navigator.onLine === false || window.PTHOfflineStorefront?.usingCopy?.() === true || !token() && Boolean(window.PTHSecureData.offlineProfile?.());
  const sameSession = (account, expectedToken) => api.localOwner(storage) === account && (!owner() || owner() === account) && token() === expectedToken;
  const pendingStates = ['queued', 'sending', 'uncertain', 'blocked', 'paused'];
  const labels = {
    queued: 'Guardado. Esperando conexión con el servidor.',
    sending: 'Comprobando y enviando al servidor…',
    uncertain: 'Comprobando si la tienda recibió el pedido. Conservamos el mismo intento.',
    blocked: 'Necesita revisión antes de enviarse.',
    paused: 'Reintentos detenidos. Comprueba la recepción antes de preparar el mismo pedido.',
    expired: 'El pendiente venció. Revisa tus pedidos antes de iniciar otro.',
    confirmed: 'La tienda confirmó que recibió este pedido.'
  };
  let active = null, busy = false, panel = null, receiptsLink = null;
  let renderGeneration = 0, reviewing = null, preparing = false, saveIntent = null;
  let latestTariffs = [], copying = false, preparedToken = null;
  let retryAt = 0, retryDelay = 15000;
  function invalidatePreparation() {
    preparedToken = null;
    retryAt = 0;
    retryDelay = 15000;
  }
  function deferPreparation() {
    retryAt = Date.now() + retryDelay;
    retryDelay = Math.min(retryDelay * 2, 300000);
  }
  let catalogRevision = '', verifiedCopy = null, staleAt = null;
  const revision = products => JSON.stringify(products.map(p => [
    p.id, p.precio, p.disponible, p.nombre, p.updated_at, p.tamaño_envio,
    p.proveedor, p.mensajeria, p.precio_flexible, p.garantia, p.categoria
  ]));
  const deliveryRevision = rows => JSON.stringify(rows.map(r => [
    r.municipio, r.localidad, r.precio_pequeno, r.precio_mediano, r.precio_grande
  ]));
  function observeCopy(account, copy) {
    const savedAt = copy?.savedAt;
    if (verifiedCopy?.account !== account || verifiedCopy.savedAt !== savedAt) {
      verifiedCopy = {account, savedAt};
      window.renderLowConnectivityPanel?.();
    }
    if (!copy) return false;
    if (copy.checkedAmounts !== true && copy.products.some(p => p.precio === 0)) return true;
    if (!catalogRevision || offlineMode()) return staleAt === copy.savedAt;
    // Stored fields are normalized by the private copy reader.
    const current = new Map(copy.products.map(p => [p.id, p]));
    const stale = productosRaw.length !== current.size || productosRaw.some(p => {
      const old = current.get(String(p.id));
      return !old || p.precio == null || !String(p.precio).trim() ||
        old.precio !== Number(p.precio) || old.disponible !== String(p.disponible ?? '');
    });
    staleAt = stale ? savedAt : null;
    return stale;
  }
  const shellVersion = 'pth-public-static-2027-01-01-campanas1';
  let readinessGeneration=0, copyGeneration=0, copyOutcome=null;
  function readiness(text) {
    const account=localAccount();
    let node=document.getElementById('pth-device-readiness');
    if(!node){
      node=document.createElement('aside');node.id='pth-device-readiness';node.className='pth-connectivity-card';node.setAttribute('role','status');node.setAttribute('aria-live','polite');
      const summary=document.createElement('p');summary.id='pth-device-readiness-summary';
      const result=document.createElement('p');result.id='pth-device-copy-result';
      const retry=document.createElement('button');retry.type='button';retry.id='pth-device-retry';retry.className='pth-connectivity-action';retry.onclick=()=>void prepareDevice(true);
      node.append(summary,result,retry);document.getElementById('pth-offline-options')?.append(node);
    }
    node.querySelector('#pth-device-readiness-summary').textContent=text;
    const result=document.getElementById('pth-device-copy-result');result.textContent=copyOutcome?.account===account?copyOutcome.text:'';result.hidden=!result.textContent;
    // Keep redundant copy details in Help. The readiness warning and save failures stay by Retry.
    const helpContent=document.getElementById('pth-offline-help-content');
    const optional=copyOutcome?.account===account&&copyOutcome.dataSaved&&(copyOutcome.ready||!copyOutcome.copyNotice)&&helpContent;
    if(optional){if(result.parentElement!==helpContent)helpContent.append(result);}
    else if(result.parentElement!==node)node.insertBefore(result,node.querySelector('#pth-device-retry'));
    const retry=node.querySelector('#pth-device-retry');retry.disabled=Boolean(copying||preparing||active);retry.textContent=copying?'Preparando…':'Actualizar copia de trabajo';
    node.hidden=!account;
  }
  function copyResult(account,text,{dataSaved=false,copyNotice='',ready=false}={}) {
    if(account!==localAccount())return;
    copyOutcome={account,text,dataSaved,copyNotice,ready};message(text);
    const summary=document.getElementById('pth-device-readiness-summary')?.textContent||'Comprueba la preparación de este teléfono.';
    readiness(summary);
  }
  function requestOfflineShell(repair=false) {
    return new Promise(resolve=>{
      let channel,finished=false;
      const cleanups=[];
      const finish=value=>{if(finished)return;finished=true;clearTimeout(timeout);channel?.port1.close();cleanups.forEach(clean=>clean());resolve(value);};
      const timeout=setTimeout(()=>finish({ready:false,reason:'timeout'}),repair?25000:10000);
      if(!navigator.serviceWorker){finish({ready:false,reason:'unavailable'});return;}
      const serviceWorker=navigator.serviceWorker;
      const waitFor=(target,event,condition)=>new Promise(done=>{
        const check=()=>{if(condition()){target.removeEventListener(event,check);done();}};
        target.addEventListener(event,check);cleanups.push(()=>target.removeEventListener(event,check));check();
      });
      const query=(worker,type)=>new Promise(done=>{
        channel?.port1.close();channel=new MessageChannel();channel.port1.onmessage=event=>done(event.data||{});
        worker.postMessage({type},[channel.port2]);
      });
      const registrationReady=async()=>{
        if(repair&&!serviceWorker.controller&&navigator.onLine!==false&&serviceWorker.getRegistration){
          const registration=await serviceWorker.getRegistration('/');
          if(!finished&&!registration)await window.PTHRegisterPwa?.();
        }
        return serviceWorker.ready;
      };
      registrationReady().then(async registration=>{
        if(finished)return;
        if(!serviceWorker.controller)await waitFor(serviceWorker,'controllerchange',()=>Boolean(serviceWorker.controller));
        if(finished)return;
        let reply=await query(serviceWorker.controller,'PTH_CHECK_OFFLINE_SHELL');
        if(finished)return;
        if(repair&&reply.version!==shellVersion&&navigator.onLine!==false){
          await registration.update();
          if(finished)return;
          const installing=registration.installing;
          if(installing)await waitFor(installing,'statechange',()=>['installed','redundant'].includes(installing.state));
          if(finished)return;
          const waiting=registration.waiting;
          if(waiting){
            const candidate=await query(waiting,'PTH_CHECK_OFFLINE_SHELL');
            if(finished)return;
            // Activate only a complete public shell compatible with this page.
            // No reload: keep the open form, local copy and pending queue.
            if(candidate.ready===true&&candidate.version===shellVersion){
              waiting.postMessage({type:'SKIP_WAITING'});
              await waitFor(serviceWorker,'controllerchange',()=>serviceWorker.controller===waiting);
              if(finished)return;
              reply=await query(serviceWorker.controller,'PTH_CHECK_OFFLINE_SHELL');
            }
          }
        }
        if(finished)return;
        if(repair&&reply.version===shellVersion&&!reply.ready)reply=await query(serviceWorker.controller,'PTH_REPAIR_OFFLINE_SHELL');
        finish({...reply,ready:reply.ready===true&&reply.version===shellVersion,reason:reply.version!==shellVersion?'update':reply.reason,updatePending:Boolean(registration.waiting)});
      }).catch(()=>finish({ready:false,reason:'unavailable'}));
    });
  }
  async function checkReadiness({repair=false,guard=()=>true}={}){
    if(copying&&!repair)return false;
    const epoch=++readinessGeneration,account=localAccount(),profile=PTHSecureData.offlineProfile?.();
    if(!account||!profile){document.getElementById('pth-device-readiness')?.remove();document.getElementById('pth-device-copy-result')?.remove();return false;}
    try{
      const copy=await copies?.read(account,{profile});
      if(!guard()||epoch!==readinessGeneration||account!==localAccount())return false;
      let shell=await requestOfflineShell();
      if(!guard()||epoch!==readinessGeneration||account!==localAccount())return false;
      if(repair&&!shell.ready&&navigator.onLine!==false){
        readiness('Comprobando los datos guardados. Recuperando los archivos públicos que faltan para abrir la app sin conexión…');
        shell=await requestOfflineShell(true);
      }
      if(!guard()||epoch!==readinessGeneration||account!==localAccount())return false;
      const stale=observeCopy(account,copy);
      const complete=Boolean(copy&&shell.ready&&!stale);
      if(stale){
        preparedToken=null;
        copyOutcome=null;
        readiness('La copia guardada es anterior al catálogo actual. Actualiza la copia con Internet antes de salir. Tus pendientes se conservan.');
        return false;
      }
      if(!copy)preparedToken=null;
      if(copyOutcome?.account===account&&copyOutcome.dataSaved){copyOutcome.ready=complete;copyOutcome.text=(complete?'Copia guardada en este teléfono. Datos y archivos de la app comprobados para trabajar sin conexión.':'Copia de datos guardada en este teléfono. La preparación offline de la app aún está incompleta; revisa el aviso y reintenta con Internet.')+(copyOutcome.copyNotice||'');}
      let notice=complete?'Listo para trabajar sin conexión.':copy?'Datos guardados. Faltan archivos de la app o aún no se han verificado. Todavía no puedes abrirla sin conexión.':shell.ready?'Archivos de la app disponibles. Falta guardar la copia de datos de tu cuenta.':'Este teléfono aún no está listo sin conexión. Falta completar los datos y los archivos de la app.';
      if(copy&&shell.quoteOnly)notice='El catálogo y el carrito están guardados. Falta completar la cotización rápida.';
      if(!token())notice+=' Tu sesión necesita renovarse con conexión antes de enviar pedidos.';
      if(!shell.ready&&shell.reason==='update')notice+=shell.updatePending?' Hay una actualización de la app pendiente: pulsa Actualizar ahora en su aviso.':' Conéctate para completar la actualización de la app.';
      else if(!shell.ready)notice+=navigator.onLine===false?' Reintenta cuando tengas Internet.':' Mantén Internet y pulsa Actualizar copia de trabajo para reintentar.';
      readiness(notice);
      return complete;
    }catch(_){if(guard()&&epoch===readinessGeneration&&account===localAccount())readiness('No se pudieron comprobar los datos guardados. Este teléfono aún no está listo sin conexión. Comprueba el almacenamiento y reintenta con Internet.');return false;}
  }
  let purgePromise = null;
  const savedGuidance = count => count === 1
    ? 'Pedido guardado en este teléfono, todavía sin confirmar en la web. Mantén esta página abierta y el formulario cerrado. Comprobaremos la conexión con el servidor y te avisaremos cuando confirme su recepción. Si ya lo hiciste desde otro dispositivo, revisa ese pedido antes de repetirlo.'
    : 'Pedidos guardados en este teléfono, todavía sin confirmar en la web. Mantén esta página abierta y el formulario cerrado. Comprobaremos la conexión con el servidor y te avisaremos cuando confirme su recepción. Si ya los hiciste desde otro dispositivo, revisa esos pedidos antes de repetirlos.';
  function localAccount() {
    const local = api.localOwner(storage);
    const account = owner() && owner() !== local ? null : owner() || local;
    return window.PTHSecureData.hasPendingPrivatePurge?.(account) ? null : account;
  }
  function saveWithSessionGuard(account, data, intent, expectedToken) {
    const guarded = api.create({update(target, mutate) {
      return queueStore.update(target, rows => {
        const expires = window.PTHSecureData.expiresAt?.();
        if (target !== account || !sameSession(account, expectedToken) || window.PTHSecureData.hasPendingPrivatePurge?.(account) || (!Number.isFinite(expires) || expires <= Date.now()) && !window.PTHSecureData.hasOfflineContext?.(account)) {
          throw Object.assign(Error('SESSION_CHANGED'), {code: 'SESSION_CHANGED', safeMessage: 'La sesión cambió o venció antes de guardar el pedido. Conserva los datos y vuelve a entrar con conexión.'});
        }
        return mutate(rows);
      });
    }});
    return guarded.save(account, data, intent);
  }
  async function drainPrivatePurges() {
    if (purgePromise) return purgePromise;
    const secure = window.PTHSecureData;
    const accounts = secure.pendingPrivatePurgeOwners?.() || [];
    if (!accounts.length) return true;
    purgePromise = (async () => {
      let complete = true;
      for (const account of accounts) {
        try {
          if (!copies) throw Error('Private copy storage unavailable');
          if (!PTHSecureData.preserveOfflineOrders?.(account)) await queue.logout(account);
          await copies.clear(account);
          if (secure.hasPendingPrivatePurge?.(account) && !secure.completePrivatePurge?.(account)) throw Error('Private purge marker retained');
        } catch (_) { complete = false; }
      }
      if (!complete) message('No se pudo completar el borrado de los datos locales. Mantén esta página abierta y vuelve a comprobar; los pedidos pendientes de limpieza no se enviarán.');
      return complete;
    })();
    try { return await purgePromise; } finally { purgePromise = null; }
  }
  function message(value) {
    const target = document.getElementById('pth-pending-message');
    if (target) target.textContent = value;
  }
  function hide(node, hidden) {
    node.hidden = hidden;
    // The existing connectivity card/action classes use display:flex, which
    // otherwise overrides the browser's native [hidden] display rule.
    node.style.display = hidden ? 'none' : '';
  }
  function snapshot() {
    const values = {};
    for (const field of ['nombre', 'ci', 'tel', 'municipio', 'localidad', 'dir', 'houseNumber', 'notas', 'vuelto']) values[field] = document.getElementById('check-' + field)?.value || '';
    values.moneda = document.getElementById('check-moneda-pago').value;
    values.pickup = document.getElementById('check-recogida').checked;
    values.assisted = Boolean(document.getElementById('assisted-sale-checkbox')?.checked);
    const estimate = window.PTHCheckoutForm?.estimate({lines: cart, ...values, tariffs: window.PTHOfflineStorefront?.current?.()?.tariffs || (latestTariffs.length ? latestTariffs : tarifasMensajeriaAdminRaw)});
    if (!estimate || !Number.isFinite(estimate.shipping) || !Number.isFinite(estimate.total)) throw Object.assign(Error('DELIVERY_UNAVAILABLE'), {code: 'DELIVERY_UNAVAILABLE', safeMessage: 'Falta una tarifa de entrega válida. Conéctate para actualizarla o elige recogida en almacén.'});
    if (newCheckoutShippingOverride && newCheckoutShippingOverride.fingerprint === window.PTHLowConnectivity.fingerprint(cart) && newCheckoutShippingOverride.municipio === values.municipio && newCheckoutShippingOverride.localidad === values.localidad && Boolean(newCheckoutShippingOverride.pickup) === values.pickup) {
      estimate.shipping = Number(newCheckoutShippingOverride.cost);
      estimate.total = estimate.equipment + estimate.shipping;
    }
    return {lines: cart.map(product => ({id: product.id, qty: product.qty, price: product.precio_venta})), form: values, estimate,identityRequired:reviewing?reviewing.identityRequired:true,houseNumberRequired:!reviewing?.immutable};
  }
  function lockReviewFields(locked) {
    for (const input of form.querySelectorAll('input,select,textarea')) {
      if (input.tagName === 'SELECT' || ['checkbox', 'radio'].includes(input.type)) {
        if (locked) { input.dataset.pthPendingDisabled = String(input.disabled); input.disabled = true; }
        else if (input.dataset.pthPendingDisabled !== undefined) { input.disabled = input.dataset.pthPendingDisabled === 'true'; delete input.dataset.pthPendingDisabled; }
      } else input.readOnly = locked;
    }
  }
  function captureLiveForm() {
    return {
      cart: cart.map(product => ({...product})), revision: newCartRevision,
      shipping: newCheckoutShippingOverride, intent: volatileCheckoutIntent,
      modalClass: modal.className, inert: modal.inert,
      identityPattern:document.getElementById('check-ci').pattern,
      houseHidden:document.getElementById('check-house-number-field')?.hidden,
      controls: [...form.querySelectorAll('input,select,textarea,button')].map(node => ({
        node, value: node.value, checked: node.checked, disabled: node.disabled,
        readOnly: node.readOnly, required: node.required, text: node.tagName === 'BUTTON' && !node.childElementCount ? node.textContent : null,
        options: node.tagName === 'SELECT' ? [...node.children].map(option => option.cloneNode(true)) : null
      }))
    };
  }
  function restoreLiveForm(saved, account, expectedToken) {
    if (!saved || owner() !== account || !sameSession(account, expectedToken)) return;
    cart = saved.cart; newCartRevision = saved.revision;
    newCheckoutShippingOverride = saved.shipping; volatileCheckoutIntent = saved.intent;
    // localForm() still holds the pending context here; the unrelated account
    // draft and customer ghost leads must remain untouched while rendering.
    renderCart();
    for (const value of saved.controls) {
      const input = value.node;
      if (value.options) input.replaceChildren(...value.options);
      input.value = value.value; input.checked = value.checked;
      input.disabled = value.disabled; input.readOnly = value.readOnly; input.required = value.required;
      if (value.text !== null) input.textContent = value.text;
    }
    document.getElementById('cart-count').textContent = String(cart.reduce((sum, product) => sum + product.qty, 0));
    modal.className = saved.modalClass; modal.inert = saved.inert;
    document.getElementById('check-ci').pattern=saved.identityPattern;
    const houseField=document.getElementById('check-house-number-field');
    if(houseField)houseField.hidden=saved.houseHidden;
    window.PTHCheckoutForm.refreshValidationFeedback?.(document);
  }
  function bindForm(row) {
    const shippingService = document.getElementById('check-shipping-service');
    if (shippingService) shippingService.value = 'ordinary';
    window.PTHCheckoutForm.setIdentityRequired(document,row.identityRequired===true);
    const house=document.getElementById('check-houseNumber');
    if(house)house.value=row.form.houseNumber||'';
    window.PTHCheckoutForm.setHouseNumberRequired(document,{pickup:row.form.pickup,required:!row.outcome?.attempt});
    if (row.lines.some(line => !productosRaw.some(product => product.id === line.id))) throw Object.assign(Error('PRODUCT_UNAVAILABLE'), {code: 'PRODUCT_UNAVAILABLE', safeMessage: 'Un producto no está disponible. Revisa el pendiente.'});
    cart = row.lines.map(line => {
      const product = productosRaw.find(item => item.id === line.id);
      return {...product, qty: line.qty, precio_venta: line.price, comision_actual: Number(product.comision || 0), comision_original_pool: Number(product.comision_original_pool || product.comision || 0), shipping_linea: 0};
    });
    newCartRevision = row.intentId || row.id; newCheckoutShippingOverride = null;
    for (const field of ['nombre', 'ci', 'tel', 'dir', 'notas', 'vuelto']) document.getElementById('check-' + field).value = row.form[field];
    document.getElementById('check-moneda-pago').value = row.form.moneda;
    document.getElementById('check-recogida').checked = row.form.pickup;
    toggleRecogidaEnAlmacen();
    if (!row.form.pickup) {
      if (!Object.keys(tarifasMensajeria).length) throw Object.assign(Error('Tariffs not loaded'), {code: 'NETWORK_ERROR'});
      const municipality = document.getElementById('check-municipio'); municipality.value = row.form.municipio;
      if (municipality.value !== row.form.municipio) throw Object.assign(Error('DELIVERY_UNAVAILABLE'), {code: 'DELIVERY_UNAVAILABLE', safeMessage: 'La zona de entrega necesita revisión.'});
      actualizarLocalidades(); document.getElementById('check-localidad').value = row.form.localidad;
      document.getElementById('check-dir').value = row.form.dir;
      if (document.getElementById('check-localidad').value !== row.form.localidad) throw Object.assign(Error('DELIVERY_UNAVAILABLE'), {code: 'DELIVERY_UNAVAILABLE', safeMessage: 'La localidad de entrega necesita revisión.'});
    }
    const assisted = document.getElementById('assisted-sale-checkbox'); if (assisted) assisted.checked = row.form.assisted;
    // Sending uses the amount explicitly saved/accepted for this order. The
    // mandatory fresh quote below must still match it before any submission.
    const approvedShipping = reviewing ? row.reviewEstimate?.shipping : row.estimate?.shipping;
    if (Number.isFinite(approvedShipping)) newCheckoutShippingOverride = {fingerprint: window.PTHLowConnectivity.fingerprint(cart), municipio: row.form.municipio, localidad: row.form.localidad, pickup: row.form.pickup, cost: approvedShipping};
    document.getElementById('cart-count').textContent = String(cart.reduce((sum, product) => sum + product.qty, 0));
    renderCart(); recalcularTotalFinal();
    window.PTHCheckoutForm.refreshValidationFeedback?.(document);
  }
  function leaveReview() {
    if (!reviewing || active) return;
    const review = reviewing;
    lockReviewFields(false);
    restoreLiveForm(review.previous, review.owner, review.token);
    reviewing = null; recalcularTotalFinal(); void render();
  }
  async function openReview(row, account) {
    if (busy || preparing || owner() !== account || api.localOwner(storage) !== account) return;
    const expectedToken = token(), previous = captureLiveForm();
    try {
      reviewing = {id: row.id, owner: account, token: expectedToken, previous, identityRequired:row.identityRequired===true,immutable: Boolean(row.outcome?.attempt),duplicateChallenge:row.code==='POSSIBLE_DUPLICATE'?row.duplicateChallenge:null,duplicateReferences:row.duplicateReferences||[]};
      bindForm(row); toggleCartModal(true); lockReviewFields(reviewing.immutable);
      message(reviewing.immutable ? 'Revisa el total. Este intento conserva sus datos originales. Para cambiar el cliente o los productos, detén los reintentos y comprueba primero la recepción.' : 'Revisa los datos, los productos y el total. Pulsa Guardar revisión y enviar pendiente para aceptar las condiciones actuales.');
    } catch (error) { leaveReview(); message(error.safeMessage || 'No se pudo abrir el pendiente. Actualiza el catálogo y vuelve a revisarlo.'); }
    await render();
  }
  const submitLabel = () => reviewing ? 'Guardar revisión y enviar pendiente' :
    localAccount() && offlineMode() ? 'Guardar pedido pendiente' : '';
  async function render(snapshot) {
    window.PTHCheckoutConfirmation?.restore();
    const generation = ++renderGeneration, account = localAccount();
    if (receiptsLink && (!account || receiptsLink.dataset.owner !== account)) hide(receiptsLink, true);
    hide(queueButton, !account); hide(copyButton, true);
    hide(help, !account); hide(copyHelp, !account);
    hide(exitReview, !reviewing);
    const submit = document.getElementById('final-submit-btn');
    if (confirmationHelp) confirmationHelp.textContent = account && offlineMode() || reviewing ? 'Guardaremos el pedido pendiente en este teléfono. Con esta página abierta y tu misma cuenta, comprobaremos los datos y lo enviaremos al recuperar conexión. Verás la confirmación cuando la tienda lo reciba.' : onlineConfirmationHelp;
    if (lastStep?.lastChild?.nodeType === 3) lastStep.lastChild.textContent = account && offlineMode() || reviewing ? 'Confirmación' : 'WhatsApp';
    if (submit && !active && !preparing && !submit.disabled) refreshCheckoutButton();
    if (!account) {
      if (panel) { hide(panel, true); panel.replaceChildren(); }
      return;
    }
    if (panel && panel.dataset.owner !== account) { hide(panel, true); panel.replaceChildren(); }
    let rows;
    try { rows = snapshot?.account === account ? snapshot.rows : await queue.list(account); }
    catch (_) { message('Este navegador no pudo abrir el almacenamiento. El pedido no está guardado.'); return; }
    if (generation !== renderGeneration || api.localOwner(storage) !== account || owner() && owner() !== account) return;
    if (reviewing && !rows.some(row => row.id === reviewing.id && row.form)) leaveReview();
    if (!panel) {
      const catalog = document.getElementById('sec-catalogo'); if (!catalog) return;
      panel = document.createElement('details'); panel.id = 'pth-pending-order-panel'; panel.className = 'pth-connectivity-card pth-pending-card'; panel.style.margin = '24px'; catalog.before(panel);
    }
    // Receipt history remains in the queue; only its large notification is hidden.
    const onlyReceipts = rows.length > 0 && rows.every(row => row.state === 'confirmed' && !row.form
      && Array.isArray(row.receipts) && row.receipts.length > 0
      && row.receipts.every(receipt => typeof receipt.reference === 'string' && receipt.reference.trim()));
    if (!receiptsLink) {
      receiptsLink = document.createElement('button'); receiptsLink.id = 'pth-saved-receipts-link';
      receiptsLink.type = 'button'; receiptsLink.textContent = 'Reenviar por WhatsApp';
      receiptsLink.style.cssText = 'margin:12px 24px;padding:8px 0;font-size:13px;line-height:44px;text-decoration:underline';
      panel.after(receiptsLink);
    }
    const confirmed = rows.filter(row=>row.state==='confirmed' && !row.form && row.receipts?.length && row.receipts.every(r=>typeof r.reference==='string' && r.reference.trim()));
    const available = confirmed.length || window.PTHCheckoutConfirmation?.recent?.(account).length;
    receiptsLink.dataset.owner = account; hide(receiptsLink, !available);
    if (available) receiptsLink.style.display = 'inline-block';
    receiptsLink.onclick = async event=>{
      event.preventDefault();
      const session=token();
      if(!session||account!==localAccount()||account!==owner())return;
      try{
        await window.PTHAssets.load('resend');
        if(session===token()&&account===localAccount()&&account===owner())window.PTHOrderWhatsApp.open(account,confirmed);
      }catch(_){
        if(account===localAccount())alert('Conéctate y vuelve a pulsar Reenviar por WhatsApp. No hagas otro pedido.');
      }
    };
    panel.replaceChildren(); panel.dataset.owner = account; hide(panel, !rows.length || onlyReceipts);
    if (!rows.length || onlyReceipts) return;
    const pending = rows.filter(row => row.form && pendingStates.includes(row.state));
    const ready = pending.filter(row => ['queued', 'sending', 'uncertain'].includes(row.state));
    const heading = document.createElement('summary'); heading.textContent = pending.length === 1 ? '1 pedido pendiente en este teléfono' : pending.length ? pending.length + ' pedidos pendientes en este teléfono' : 'Estado de los pedidos guardados';
    heading.textContent += ' · Revisar';
    panel.append(heading);
    if (ready.length) {
      const guidance = document.createElement('p'); guidance.className = 'pth-pending-guidance'; guidance.textContent = savedGuidance(ready.length); panel.append(guidance);
    }
    for (const row of rows) {
      const item = document.createElement('section'); item.dataset.pendingId = row.id;
      const title = document.createElement('h4'); title.textContent = row.form ? row.form.nombre : row.state === 'confirmed' ? 'Pedido recibido' : 'Pedido detenido';
      const status = document.createElement('p'); status.setAttribute('role', 'status'); status.textContent = labels[row.state] || labels.blocked;
      const detail = document.createElement('p'); detail.textContent = row.state === 'confirmed' ? 'Referencia: ' + (row.receipts || []).map(receipt => receipt.reference).join(', ') : row.message || (row.form && row.estimate ? 'Total guardado: $' + row.estimate.total + ' USD. Se volverá a comprobar antes de enviarse.' : 'Los datos del cliente se borran al confirmar recepción.');
      item.append(title, status, detail);
      if (row.form && row.state === 'blocked') {
        const review = document.createElement('button'); review.type = 'button'; review.className = 'pth-connectivity-action'; review.textContent = 'Revisar pendiente'; review.disabled = busy || preparing; review.onclick = () => void openReview(row, account); item.append(review);
      }
      panel.append(item);
    }
    const review = document.createElement('a'); review.href = '/offline-order.html'; review.textContent = 'Ver o cancelar pedidos pendientes'; review.className = 'pth-connectivity-action'; panel.append(review);
  }
  function verifyEstimate(quote) {
    if (!active || quote.complete) return;
    const saved = active.row.estimate, terms = quote.terms || [];
    const shipping = terms.reduce((sum, term) => sum + Number(term.costo_mensajeria), 0);
    const total = terms.reduce((sum, term) => sum + Number(term.total), 0), equipment = total - shipping;
    if (!saved || ![shipping, total, equipment].every(Number.isFinite) || ['equipment', 'shipping', 'total'].some(field => Math.abs(Number(saved[field]) - ({equipment, shipping, total})[field]) > 0.001)) {
      if ([shipping, total, equipment].every(Number.isFinite)) active.reviewEstimate = {equipment, shipping, total};
      throw Object.assign(Error('DELIVERY_REVIEW'), {code: 'DELIVERY_REVIEW', safeMessage: saved ? 'Cambió el total o el coste de entrega. Revisa el pedido y acepta el importe actual antes de enviarlo.' : 'Este pedido antiguo no guardó el coste de entrega. Revisa y acepta el total actual antes de enviarlo.'});
    }
  }
  async function tick() {
    await drainPrivatePurges();
    if (window.PTHSecureData.hasPendingPrivatePurge?.(owner())) return render();
    if (busy || preparing || reviewing || !token() || !owner() || api.localOwner(storage) !== owner() || navigator.onLine === false || !productosRaw.length || !modal.classList.contains('hidden')) return render();
    busy = true;
    const account = owner();
    let unchanged;
    try {
      // Drain each currently runnable row once. A network failure retries on a
      // later tick; a blocked row cannot prevent the next customer's order.
      const rows = await queue.list(account);
      const runnable = rows.filter(item => item.form && ['queued', 'uncertain', 'sending'].includes(item.state));
      if (!runnable.length) unchanged = {account, rows};
      for (const row of runnable) {
        if (owner() !== account || api.localOwner(storage) !== account || navigator.onLine === false || !modal.classList.contains('hidden')) break;
        let previous = null, expectedToken = null;
        try {
          await queue.run(account, async context => {
            expectedToken = token();
            if (!expectedToken || owner() !== account || !sameSession(account, expectedToken)) throw Object.assign(Error('SESSION_CHANGED'), {code: 'SESSION_CHANGED', safeMessage: 'Inicia sesión de nuevo con esta misma cuenta para enviar el pedido.'});
            const verified = await PTHSecureData.refresh();
            if (!verified || verified.id !== account || owner() !== account || !sameSession(account, expectedToken)) throw Object.assign(Error('SESSION_CHANGED'), {code: 'SESSION_CHANGED'});
            for (const attempt of context.row.priorAttempts || []) {
              const result = await PTHSecureData.checkout({operation: 'receipt', attempt}); if (result.error) throw result.error;
              if (owner() !== account || !sameSession(account, expectedToken)) throw Object.assign(Error('SESSION_CHANGED'), {code: 'SESSION_CHANGED'});
              if (result.data.confirmed.length) throw Object.assign(Error('Previous order received'), {code: 'REVIEW', safeMessage: 'El intento anterior fue recibido: ' + result.data.confirmed.map(receipt => receipt.reference).join(', ') + '. Este pendiente no se ha enviado. Revisa tus pedidos antes de continuar.'});
            }
            if (!modal.classList.contains('hidden')) throw Object.assign(Error('Editing another order'), {code: 'NETWORK_ERROR'});
            previous = captureLiveForm(); modal.inert = true;
            active = context; active.expectedToken = expectedToken;
            bindForm(context.row);
            await form.onsubmit({preventDefault() {}});
            if (context.row.state === 'confirmed') return;
            if (active.reviewEstimate) await context.save({reviewEstimate: active.reviewEstimate});
            if (active.failure) throw active.failure;
            await context.save({state: 'blocked', lines: cart.map(product => ({id: product.id, qty: product.qty, price: product.precio_venta})), message: active.message || 'Revisa el pedido antes de reintentar.', lease: null});
          }, row.id);
        } finally {
          restoreLiveForm(previous, account, expectedToken);
          active = null;
          if (previous) {
            modal.inert = owner() === account && sameSession(account, expectedToken) ? previous.inert : false;
            if (sameSession(account, expectedToken)) recalcularTotalFinal();
          }
        }
      }
    } catch (_) { message('No se pudo guardar el estado de los pendientes. Mantén la página abierta y vuelve a comprobar.'); }
    finally { active = null; busy = false; await render(unchanged); }
  }
  async function savePending() {
    if (preparing || active || reviewing) return;
    if (document.getElementById('check-shipping-service')?.value === 'express') {
      message('Exprés requiere confirmar en línea. Para guardar un pendiente, elige Ordinaria.');
      return;
    }
    const account = localAccount();
    if (!account) { message('Vuelve a tu cuenta para guardar un pendiente.'); return; }
    if (!form.reportValidity()) return;
    if (readNewCheckoutOutcome()) { message('Hay un envío anterior sin confirmar en este carrito. Recupera conexión y comprueba su recepción antes de guardarlo como otro pedido.'); return; }
    preparing = true; queueButton.disabled = true;
    checkoutButton('Guardando pendiente…');
    queueButton.textContent = 'Guardando…';
    queueButton.setAttribute('aria-busy','true');
    const expectedToken = token();
    let data;
    try {
      if (offlineMode()) { const profile=PTHSecureData.offlineProfile?.(); if (!profile || !await copies?.read(account,{profile})) throw Object.assign(Error('COPY_MISSING'),{safeMessage:'La copia de trabajo está incompleta o ya no está guardada. Conserva el formulario y conecta para preparar este teléfono.'}); }
      data = snapshot();
      const key = JSON.stringify(data);
      if (!saveIntent || saveIntent.key !== key || saveIntent.owner !== account) saveIntent = {owner: account, key, intentId: Array.from(crypto.getRandomValues(new Uint8Array(32)), value => value.toString(16).padStart(2, '0')).join(''), savedAt: Date.now()};
      await saveWithSessionGuard(account, data, saveIntent, expectedToken);
      if (!sameSession(account, expectedToken)) return;
      // A late IndexedDB response cannot erase another account's inputs.
      for (const field of ['nombre', 'ci', 'tel', 'dir', 'houseNumber', 'vuelto']) {
        try { const key = checkoutAutosaveKey('check-' + field, account); if (key && JSON.parse(storage.getItem(key)||'null')?.value === data.form[field]) storage.removeItem(key); } catch (_) {}
      }
      lowConnectivity.clearDraft(account);
      cart = []; newCartRevision = null; newCheckoutShippingOverride = null; volatileCheckoutIntent = null;
      form.reset(); toggleRecogidaEnAlmacen(); renderCart(); document.getElementById('cart-count').textContent = '0';
      saveIntent = null; message(savedGuidance(1)); toggleCartModal(false);
    } catch (error) {
      message(error.safeMessage || (error.code === 'LIMIT' ? 'Este teléfono ya tiene 25 pedidos pendientes. Envía o cancela alguno antes de guardar otro.' : error.code === 'INVALID' ? 'Completa los datos del cliente, la entrega y los productos.' : 'No se pudo guardar el pedido. No cierres esta pantalla; el pedido sigue en el formulario.'));
    } finally {
      queueButton.disabled = false; queueButton.textContent = 'Guardar como pendiente';
      queueButton.setAttribute('aria-busy','false');
      preparing = false; refreshCheckoutButton(); await render();
    }
    void tick();
  }
  async function saveReview() {
    if (!reviewing || active || preparing) return;
    const review = reviewing, expectedToken = token();
    if(review.duplicateChallenge&&!window.confirm('Ya existe un pedido reciente parecido: '+review.duplicateReferences.join(', ')+'. Si es el mismo, no lo envíes de nuevo. ¿Confirmas que es otra compra distinta?'))return;
    preparing = true;
    checkoutButton('Guardando revisión…');
    try {
      if (owner() !== review.owner || !sameSession(review.owner, expectedToken)) return;
      const data = api.clean(snapshot()), row = await queue.read(review.owner, review.id);
      if (owner() !== review.owner || !sameSession(review.owner, expectedToken) || row?.id !== review.id) return;
      await queue.revise(review.owner, review.id, data);
      if(review.duplicateChallenge&&sameSession(review.owner,expectedToken))await queue.patch(review.owner,review.id,{duplicateReview:review.duplicateChallenge});
      if (owner() !== review.owner || !sameSession(review.owner, expectedToken)) return;
      lockReviewFields(false); restoreLiveForm(review.previous, review.owner, expectedToken);
      reviewing = null; recalcularTotalFinal(); message(savedGuidance(1));
    } catch (error) { message(error.safeMessage || (error.code === 'SIGNED_CHANGE' ? 'Este intento conserva sus datos originales. Detén los reintentos y comprueba el recibo antes de cambiarlo.' : 'No se pudo guardar la revisión. El pendiente anterior se conserva.')); }
    finally { preparing = false; refreshCheckoutButton(); await render(); }
    void tick();
  }
  window.PTHPendingCheckoutUI = {
    active: () => active, cartLocked: () => Boolean(active || preparing || reviewing?.immutable),
    localForm: () => Boolean(active || reviewing || preparing), houseNumberRequired: () => reviewing ? !reviewing.immutable : !active?.row.outcome?.attempt,
    outcome: () => active?.row.outcome || null,
    intent: () => active ? {intentId: active.row.intentId || active.row.id, savedAt: active.row.createdAt} : null,
    async markOutcome(value) { if (active) await active.save({outcome: value}); },
    async reviewDuplicates(quote) {
      if(!active||!quote.duplicates?.length)return null;
      const references=quote.duplicates.map(row=>row.reference);
      await active.save({duplicateChallenge:quote.duplicateReview,duplicateReferences:references});
      if(active.row.duplicateReview)return active.row.duplicateReview;
      throw Object.assign(Error('POSSIBLE_DUPLICATE'),{code:'POSSIBLE_DUPLICATE',safeMessage:'Ya existe un pedido reciente parecido: '+references.join(', ')+'. Pulsa Revisar pendiente para comprobarlo. No se enviará automáticamente otra compra.'});
    },
    async confirmed(receipts) { if (active) { await active.confirmed(receipts); await render(); } else void render(); },
    message(value) { if (active) { active.message = value; return true; } return false; },
    failure(error, value) { if (active) active.failure = Object.assign(Error(error.code || 'REVIEW'), {code: error.code || 'REVIEW', safeMessage: error.safeMessage || value}); },
    guard() { return Boolean(active && (owner() !== active.row.owner || !sameSession(active.row.owner, active.expectedToken))); },
    shouldIntercept: () => !active && Boolean(reviewing || preparing || localAccount() && offlineMode()),
    async interceptSubmit() { if (active) return false; if (reviewing) await saveReview(); else if (offlineMode()) await savePending(); return true; },
    verifyEstimate,
    savedCopy: () => verifiedCopy?.account === localAccount() && verifiedCopy.savedAt ? verifiedCopy : null,
    async catalogReady() {
      if (!offlineMode() && localAccount()) {
        const next = revision(productosRaw);
        if (next !== catalogRevision) invalidatePreparation();
        catalogRevision = next;
        void prepareDevice();
      }
      await tick();
    },
    saveDeliveryZones(rows) {
      const next = Array.isArray(rows) ? rows : [];
      if (deliveryRevision(next) !== deliveryRevision(latestTariffs)) invalidatePreparation();
      latestTariffs = next;
      if (catalogRevision && !offlineMode()) void prepareDevice();
    },
    saving: () => preparing, submitLabel, render, tick, leaveReview, drainPrivatePurges
  };
  const queueButton = document.createElement('button'); queueButton.type = 'button'; queueButton.id = 'pth-queue-order'; queueButton.className = 'pth-connectivity-action'; queueButton.textContent = 'Guardar como pendiente'; queueButton.hidden = true;
  const help = document.createElement('p'); help.className = 'pth-cart-draft-note'; help.textContent = 'Puedes guardar varios pedidos en este teléfono. Se envían con esta página abierta y tu misma cuenta al recuperar conexión. Al vencer la sesión se conservan para volver a entrar. Al cerrar sesión quedan aislados para esta cuenta. Los datos del cliente se borran al confirmar o cancelar. Si pasan 7 días, se borran al volver a abrir la cola.';
  const copyButton = document.createElement('button'); copyButton.type = 'button'; copyButton.id = 'pth-save-offline-copy'; copyButton.className = 'pth-connectivity-action'; copyButton.textContent = 'Actualizar copia de trabajo'; copyButton.hidden = true;
  const copyHelp = document.createElement('p'); copyHelp.className = 'pth-cart-draft-note'; copyHelp.textContent = 'Usa un teléfono personal. Al entrar con Internet se guardan tus clientes recientes, productos y tarifas. La copia dura hasta 7 días y se borra al cerrar sesión. Los pedidos quedan reservados para tu cuenta.';
  const exitReview = document.createElement('button'); exitReview.type = 'button'; exitReview.id = 'pth-leave-pending-review'; exitReview.className = 'pth-connectivity-action'; exitReview.textContent = 'Volver a mi carrito'; exitReview.hidden = true; exitReview.onclick = leaveReview;
  const status = document.createElement('p'); status.id = 'pth-pending-message'; status.setAttribute('role', 'status');
  document.getElementById('final-submit-btn').before(queueButton, help, exitReview, status);
  document.getElementById('pth-offline-options')?.append(copyButton);
  document.getElementById('pth-offline-help-content')?.append(copyHelp);
  queueButton.onclick = () => { if (!document.getElementById('final-submit-btn').disabled) void savePending(); };
  async function prepareDevice(force=false) {
    if(copying)return;
    if(preparing||active){if(force)copyResult(localAccount(),'Espera a que termine el pedido en curso para actualizar la copia de trabajo.');return;}
    if(!force&&(!catalogRevision||preparedToken===token()||Date.now()<retryAt))return;
    const account = localAccount(), expectedToken = token(), helper = window.PTHOfflineCheckoutCopy;
    if(!account)return;
    if(navigator.onLine===false){copyResult(account,'Sin conexión: no se actualizó la copia ni se descargaron archivos. La copia anterior vigente y tus pendientes se conservan. Reintenta con Internet.');await checkReadiness();return;}
    if(!helper){copyResult(account,'No se pudo abrir la copia para trabajar sin conexión. Recarga la página con Internet; tus pendientes se conservan.');return;}
    const sessionUntil = PTHSecureData.expiresAt?.();
    if(!expectedToken||!Number.isFinite(sessionUntil)||sessionUntil<=Date.now()){copyResult(account,'Renueva tu sesión con conexión antes de actualizar los datos. Tu copia anterior vigente y los pendientes se conservan.');return;}
    const revisionAtStart=catalogRevision, zonesAtStart=latestTariffs;
    const changed=()=>revisionAtStart!==catalogRevision||zonesAtStart!==latestTariffs&&deliveryRevision(zonesAtStart)!==deliveryRevision(latestTariffs);
    const generation=++copyGeneration;let stopped=false,deadline;
    const current=()=>!stopped&&!changed()&&generation===copyGeneration&&account===localAccount()&&sameSession(account,expectedToken);
    copying=true;copyOutcome=null;copyButton.disabled=true;copyButton.textContent='Preparando…';readiness('Guardando los datos de tu cuenta para trabajar sin conexión…');
    const attempt=(async()=>{
      let dataSaved=false,dataProblem=null,copyNotice='';
      try{
        const profile=await PTHSecureData.restore();
        if(!current())return;
        if(!profile||profile.id!==account)throw Object.assign(Error('ACCOUNT'),{code:'ACCOUNT'});
        const zones=await supabaseClient.from('tarifas_mensajeria').select('*').order('municipio',{ascending:true});
        if(!current())return;
        if(zones.error||!zones.data?.length)throw Object.assign(Error('TARIFFS_MISSING'),{code:zones.error?.code||'TARIFFS_MISSING'});
        // Manual offline downloads include all details. A background refresh
        // can reuse descriptions from this account for unchanged products.
        let products=productosRaw;
        if(force && typeof ensureProductDescriptions==='function') {
          await ensureProductDescriptions(products);
        } else if(copies) {
          const previous=await copies.read(account,{profile}).catch(()=>null);
          if(previous?.products) {
            const saved=new Map(previous.products.map(p=>[p.id,p]));
            products=products.map(p=>{
              const old=saved.get(p.id);
              return !Object.hasOwn(p,'descripcion') && p.updated_at && old?.updated_at===p.updated_at && old.descripcion
                ? {...p,descripcion:old.descripcion} : p;
            });
          }
        }
        if(!current())return;
        const payload=await helper.capture({client:supabaseClient,profile,products,tariffs:zones.data,storage,token:expectedToken,sessionUntil});
        if(!current())return;
        const saved=await (copies||helper.create(idb)).save(account,payload,{profile,consent:true,sessionUntil,localUntil:Date.now()+helper.AGE,guard:current});
        if(!current())return;
        retryAt=0;retryDelay=15000;
        dataSaved=true;PTHSecureData.rememberOfflineProfile(saved.expiresAt);preparedToken=expectedToken;
        if(saved.omittedDescriptions)copyNotice=' Descripciones largas disponibles con conexión: '+saved.omittedDescriptions+'. Se conservaron todos los productos, precios y tarifas. Las descripciones originales siguen guardadas en la tienda.';
      }catch(error){
        if(!current())return;
        const reasons={INVALID:'Hay datos que no cumplen los límites del guardado local. Reintentar no cambia esos datos.',CLIENT_SCOPE_AMBIGUOUS:'La cuenta necesita revisión antes de guardar clientes en este teléfono.',TARIFFS_MISSING:'No se pudieron obtener tarifas de entrega válidas.',NETWORK_ERROR:'No se pudo conectar para obtener los datos.',STORAGE:'El navegador no pudo guardar los datos. Comprueba que tenga espacio disponible.'};
        dataProblem=dataSaved?'Los datos se guardaron, pero no se pudo completar su preparación local. Comprueba el almacenamiento y reintenta.':'No se actualizó la copia de datos. '+(reasons[error.code]||'No se pudo completar el guardado; comprueba tu conexión y el almacenamiento.')+' La copia anterior vigente y tus pendientes se conservan.';
        deferPreparation();
        copyResult(account,dataProblem);
      }
      if(!current())return;
      readiness('Comprobando los datos guardados y los archivos de la app para abrirla sin conexión…');
      const complete=await checkReadiness({repair:true,guard:current});
      if(!current())return;
      if(!dataProblem)copyResult(account,(complete?'Copia guardada en este teléfono. Datos y archivos de la app comprobados para trabajar sin conexión.':'Copia de datos guardada en este teléfono. La preparación offline de la app aún está incompleta; revisa el aviso y reintenta con Internet.')+copyNotice,{dataSaved:true,copyNotice,ready:complete});
    })();
    try{await Promise.race([attempt,new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('PREPARATION_TIMEOUT')),45000);})]);}
    catch(_){if(current()){deferPreparation();stopped=true;++readinessGeneration;copyResult(account,'La preparación no terminó a tiempo. No se confirmó que el teléfono esté listo sin conexión. Los datos ya guardados y tus pendientes se conservan; puedes reintentar.');readiness('Preparación interrumpida. Reintenta con Internet para comprobar los datos y los archivos de la app.');}}
    finally{
      stopped=true;
      clearTimeout(deadline);
      if(generation===copyGeneration){
        copying=false;
        copyButton.disabled=false;
        copyButton.textContent='Actualizar copia de trabajo';
        const summary=document.getElementById('pth-device-readiness-summary')?.textContent;
        if(summary)readiness(summary);
        if(changed()&&!offlineMode())void prepareDevice(force);
      }
    }
  }
  copyButton.onclick=()=>void prepareDevice(true);
  window.addEventListener('pth:session-changed', event => {
    const next = owner();
    verifiedCopy=null;staleAt=null;catalogRevision='';latestTariffs=[];
    invalidatePreparation();copyOutcome=null;++copyGeneration;copying=false;copyButton.disabled=false;copyButton.textContent='Actualizar copia de trabajo';++readinessGeneration;void checkReadiness();
    reviewing = null; saveIntent = null; lockReviewFields(false);
    if (!next && event.reason === 'expired') message('Tu sesión venció. Los reintentos se detuvieron. Tus pedidos guardados se conservan; vuelve a entrar con la misma cuenta para enviarlos.');
    if (window.PTHSecureData.privatePurgePersistenceFailed?.()) message('El navegador no pudo guardar la limpieza pendiente. Mantén esta página abierta hasta que se borren los datos locales.');
    void drainPrivatePurges().then(complete => {
      if (complete && !owner() && event.reason === 'expired') message('Tu sesión venció. Tus pedidos guardados se conservan. Vuelve a entrar con la misma cuenta al recuperar conexión para enviarlos.');
      return render();
    });
    void render(); if (next) void tick();
  });
  window.addEventListener('online', () => { retryAt=0; void tick(); });
  window.addEventListener('offline', () => void render());
  window.addEventListener('storage', event => {
    if (['pth_session', 'pth_secure_token'].includes(event.key) && api.localOwner(storage) !== owner()) {
      form.reset(); if (panel) { hide(panel, true); panel.replaceChildren(); }
      reviewing = null; saveIntent = null; lockReviewFields(false);
    }
  });
  window.addEventListener('focus', () => { void tick(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { void checkReadiness(); void tick(); } });
  setInterval(() => {
    if (!document.hidden) {
      void checkReadiness();
      if (!offlineMode()) void prepareDevice();
    }
    void tick();
  }, 15000);
  void drainPrivatePurges().then(render);
  navigator.serviceWorker?.addEventListener('controllerchange',()=>void checkReadiness());
  void checkReadiness();
  void render();
})();
