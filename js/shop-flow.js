// Optional, progressively enhanced views over the existing catalogue and checkout.
// Pricing, identity, attribution, persistence and order submission stay in core.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const text = escapeDetailText;
  const paths = {
  "grid":"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z","compare":"M2 4h8v16H2zM14 4h8v16h-8z",
  "search": "M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  "down": "M6 9l6 6 6-6",
  "forward": "M4 12h16m-6-6 6 6-6 6",
  "share": "M8 10.5l8-5M8 13.5l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  "check": "M5 12l4 4L19 6",
  "close": "M6 6l12 12M18 6L6 18",
  "cart": "M2 3h3l3 13h11l3-9H6m5 13a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0m9 0a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0",
  "filter": "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  "plus": "M5 12h14M12 5v14",
  "shield": "M3 5l9-3 9 3v6q-1 7-9 11-8-4-9-11zM8 11l3 3 5-6",
  "truck": "M2 17V5h12v12H8m-6 0h2M14 9h5l3 5v3h-2m-4 0h-2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  "wa": "M3 21l1.4-4.6a9.3 9.3 0 1 1 3.3 3.5L3 21zM8 7l1.4 3-1 1c.8 2 2.2 3.4 4.4 4.3l1.1-1.2 3 1.4q.2 2.2-2.5 2.2c-3.5 0-8-4.7-8-8Q6.4 7.5 8 7z",
  "heart": "M12 21S2 14.6 2 8.5a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 14.6 12 21 12 21Z",
  "minus": "M5 12h14",
  "back": "m14.5 5-7 7 7 7",
  "user": "M12 3a4 4 0 1 0 .01 8A4 4 0 0 0 12 3M4 21v-1a8 6 0 0 1 16 0v1",
  "id": "M3 4h18a1 1 0 0 1 1 1v14H2V5a1 1 0 0 1 1-1M7.5 8a1.75 1.75 0 1 1 0 3.5A1.75 1.75 0 0 1 7.5 8M5 15q2.5-4 5 0M14 9h5M14 13h3",
  "pin": "M12 22S4 15 4 9a8 8 0 1 1 16 0c0 6-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  "shop": "M4 10v11h16V10M4 3h16l2 5a3.3 3.3 0 0 1-6.6 0 3.4 3.4 0 0 1-6.8 0A3.3 3.3 0 0 1 2 8l2-5M9 21v-6h6v6",
  "edit": "M14 5l5 5m-3-7 5 5-12 12-6 1 1-6z"
};
  const icon = key => `<svg class="sf-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  const brand = '<img src="/assets/icon-logo-96.webp" alt="" width="34" height="34"><strong>Para Tu Hogar</strong>';
  const money = n => '$' + Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
  const count = () => cart.reduce((n,p) => n+p.qty,0);
  const subtotal = () => cart.reduce((n,p) => n+p.precio_venta*p.qty,0);
  const units = n => n + (n===1?' equipo':' equipos');
  const grid = byId('productos-container'), form = byId('checkout-form'), modal = byId('cart-modal');
  const favKey = 'pth_customer_favorites_v1';
  let saved = new Set(), favorites = false, budget = '', includeShipping=false, client = false;
  try { saved = new Set(JSON.parse(localStorage.getItem(favKey)||'[]')); } catch {}
  const key = p => String(p.id || p.nombre);
  const label = p => text(p.nombre);
  const item = name => productosRaw.find(p => p.nombre===name);
  function favoriteButton(p) {
    return `<button type="button" class="sf-heart" data-shop="heart" aria-label="Guardar ${label(p)} en favoritos" aria-pressed="${saved.has(key(p))}">${icon('heart')}</button>`;
  }
  function quantity(p,qty=cart.find(line=>line.nombre===p.nombre)?.qty || 0) {
    return qty
      ? `<button data-shop="minus" aria-label="Restar una unidad de ${label(p)}">${icon('minus')}</button><b>${qty}</b><button data-shop="add" aria-label="Sumar una unidad de ${label(p)}">${icon('plus')}</button>`
      : `<button data-shop="add" class="sf-add" aria-label="Añadir ${label(p)} al pedido">${icon('plus')} Añadir</button>`;
  }
  function card(p, price) {
    return `<article class="sf-card" data-name="${label(p)}">
      <a href="${text(customerProductPath(p))}" data-shop="detail" aria-label="Ver detalles de ${label(p)}"><span class="sr-only">Ver detalles</span>
        ${window.PTHProductImages.render(fixDriveUrl(p.thumbnail), p.nombre, 'h-full w-full object-contain')}
      </a>
      ${favoriteButton(p)}
      <button type="button" class="sf-share-product" data-shop="share" data-intent="share-product" data-product="${text(p.id)}" aria-label="Compartir ${label(p)}" title="Compartir producto">${icon('share')}</button>
      <small>Disponible</small>
      <h3><button data-shop="detail">${label(p)}</button></h3>
      <strong>${text(price).replace(' USD',' <small>USD</small>')}</strong>
      <button type="button" class="sf-fee" data-shop="zone">${deliveryLabel(p)}</button>
      <div class="sf-row"><div class="sf-qty">${quantity(p)}</div>
      <button class="sf-green" data-shop="ask" aria-label="Consultar por WhatsApp sobre ${label(p)}">${icon('wa')}</button></div>
    </article>`;
  }
  function updateCard(node,p) {
    const control = node.querySelector('.sf-qty');
    const action = document.activeElement?.dataset.shop;
    control.innerHTML = quantity(p);
    if (action==='add'||action==='minus') (control.querySelector('[data-shop="'+action+'"]')||control.firstElementChild).focus({preventScroll:true});
  }
  function changeFavorite(p) {
    const id = key(p);
    if (saved.has(id)) saved.delete(id); else saved.add(id);
    try { localStorage.setItem(favKey, JSON.stringify([...saved])); } catch {}
    if (favorites) applySort();
    else for(const node of grid.querySelectorAll('.sf-card')) {
      if(node.dataset.name===p.nombre) node.querySelector('.sf-heart').setAttribute('aria-pressed',String(saved.has(id)));
    }
    detailFavorite();
  }
  function detailFavorite() {
    const host=byId('sf-favorite-detail');
    if(client && selectedProduct && !byId('detail-modal').classList.contains('hidden')) {
      host.innerHTML=favoriteButton(selectedProduct);
      detailDelivery();
    }
  }
  function bar() {
    const strip=byId('sf-cart'), n=count();
    strip.hidden=!client || !n;
    byId('sf-advisor').hidden=!client||!!n;
    if(!strip.hidden){
      const whole=cart.some(window.PTHCheckoutForm.requiresPickup);
      const cost=whole||(!expressShippingSelected()&&cart.every(window.PTHCheckoutForm.freeDelivery))?0:obtenerCostoMensajeriaGlobal();
      const kind=whole||pickup()?'Recogida':expressShippingSelected()?'Mensajería exprés':'Mensajería';
      strip.querySelector('small').textContent=cost===null?'Subtotal · '+units(n):'Total · '+units(n);
      strip.querySelector('strong').textContent=money(subtotal()+(cost??0))+' USD';
      strip.querySelector('.sf-extra-fee').textContent=cost===null&&!place()?'Mensajería aparte':kind+' '+costLabel(cost);
    }
    document.body.classList.toggle('sf-has-cart',!strip.hidden);
    if(client) for(const node of grid.querySelectorAll('.sf-card')) {
      const p=item(node.dataset.name);
      if (p && Number(node.querySelector('.sf-qty b')?.textContent||0)!==(cart.find(c=>c.nombre===p.nombre)?.qty||0)) updateCard(node,p);
    }
    if(!modal.classList.contains('hidden')) refreshCheckout();
  }
  let community,scheduled=false;
  // The server publishes only product IDs and positions, refreshed hourly.
  let popularity,loadingPopularity;
  const metrics={demandados:'vistas',vendidos:'ventas'};
  function rankProducts(list,sort) {
    const metric=metrics[sort.value],note=byId('sf-ranking-note');
    note.textContent='';
    if(!metric)return list;
    if(!popularity||popularity.expires<=Date.now()){
      note.textContent='Consultando los últimos 30 días…';
      loadingPopularity??=loadPopularity();
      return list;
    }
    const rank=p=>popularity.rows.get(String(p.id))?.[metric]??Number.MAX_SAFE_INTEGER;
    if(!list.some(p=>rank(p)<Number.MAX_SAFE_INTEGER)){
      note.textContent='Sin datos para estos equipos en los últimos 30 días.';
      return list;
    }
    note.textContent=metric==='ventas'?'Por unidades entregadas en los últimos 30 días.':'Por visitas en los últimos 30 días.';
    return list.slice().sort((a,b)=>{
      if(activeCategory==='TODOS'){
        const group=Number(PTHCheckoutForm.isWholesale(a))-Number(PTHCheckoutForm.isWholesale(b));
        if(group)return group;
      }
      return rank(a)-rank(b);
    });
  }
  async function loadPopularity(){
    try{
      const {data,error}=await supabaseClient.rpc('pth_catalog_popularity').abortSignal(AbortSignal.timeout(9000));
      if(error||!Array.isArray(data))throw Error('ranking');
      popularity={expires:Date.now()+15*60*1000,rows:new Map(data.map(row=>[String(row.id),row]))};
    }catch{
      const selector=byId('sort-selector-public');
      if(client&&metrics[selector.value]){
        selector.value='nuevo';
        applySort();
        byId('sf-ranking-note').textContent='No pudimos actualizar el orden. Mostramos los más recientes.';
      }
      return;
    }finally{loadingPopularity=null}
    if(client&&metrics[byId('sort-selector-public').value])applySort();
  }
  function prepare(list,seller) {
    client=!seller;
    if(seller){community?.reset();scheduled=false}
    else if(!scheduled&&productosRaw.length){
      scheduled=true;
      const start=()=>{if(!client)return;
        import('./shop-community.mjs').then(m=>{
          if(!client)return;
          community=m;
          m.start().catch(()=>{scheduled=false});
        }).catch(()=>{scheduled=false});
      };
      if(new URLSearchParams(location.search).has('seleccion'))setTimeout(start,0);
      else requestAnimationFrame(()=>setTimeout(start,window.PTHAffiliate?.checkoutReference?.()?250:2200));
    }
    document.documentElement.removeAttribute('data-shop-opening');
    document.documentElement.removeAttribute('data-shop-ref');
    document.body.classList.toggle('sf-customer', client);
    const affiliate=window.PTHAffiliate?.checkoutReference?.() || window.PTHAffiliate?.read?.();
    document.body.classList.toggle('sf-affiliate',client && Boolean(affiliate));
    if(client) {
      byId('sf-saved').setAttribute('aria-pressed',String(favorites));
      byId('sf-filter').setAttribute('aria-expanded',String(!byId('sf-options').hidden));
      byId('sf-filter').classList.toggle('sf-applied',Boolean(budget));
      byId('sf-max').value=budget;
      byId('sf-search').value=byId('search-bar').value;
      if(!byId('category-list').querySelector('.sf-cat-pic'))decorateCategories();
      if(favorites) list=list.filter(p=>saved.has(key(p)));
      if(budget) list=list.filter(p=>{
        if(!includeShipping)return Number(p.precio)<=Number(budget);
        const fee=rate(p);
        return fee!==null&&Number(p.precio)+fee<=Number(budget);
      });
      byId('sf-budget-note').textContent=!includeShipping?'':place()?'Total por equipo con envío ordinario. La recogida cuesta $0.':'Elige tu zona para incluir equipos con envío de pago. Por ahora solo se muestran los de envío gratis o recogida.';
      const hide=activeCategory!=='TODOS'||!!budget||favorites||!!byId('sf-search').value;
      if(community)list=community.arrange(list,hide,byId('sort-selector-public').value);
      list=rankProducts(list,byId('sort-selector-public'));
      byId('sf-count').textContent=favorites ? 'Favoritos · '+list.length : units(list.length);
      if(hide)byId('sf-promo').hidden=true;else if(byId('sf-promo').hidden&&byId('sf-promo').onclick)decorateCategories();
    }
    queueMicrotask(bar);
    return list;
  }
  function reset() {
    budget=''; favorites=false;includeShipping=false;byId('sf-include').checked=false;
    byId('sf-options').hidden=true;
  }
  function advisor() {
    const name=byId('client-assigned-advisor-name').textContent.replace(/^Te atiende /,'');
    const fallback=name==='Atención personalizada';
    const initials=fallback?'PH':name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
    const status=byId('client-assigned-advisor-status').textContent;
    return `<div class="sf-person"><b>${text(initials)}</b><div><strong>${text(fallback?'Para Tu Hogar':name)}</strong><small>${fallback?'Atención comercial':'Tu comercial en Para Tu Hogar'}${status.includes('Respondo más tarde')?' · Respondo más tarde':''}</small></div></div>`;
  }
  function showAdvisor() {
    updateServiceLinks();
    const photo=byId('floating-agent-contact').querySelector('[data-wa-avatar] img');
    for(const id of ['sf-person','sf-contact','pth-inquiry-person']){
      const slot=byId(id);if(!slot)continue;
      slot.innerHTML=advisor();
      if(photo)slot.querySelector('.sf-person>b').replaceChildren(photo.cloneNode());
    }
  }
  function ask(product,other,area='',message='',inquiry='') {
    if (!client) return;
    const dialog=byId('sf-dialog');
    const about=other?[product,other]:product?[product]:cart;
    const topic=inquiry || about.map(p=>p.nombre).join(', ');
    const questions=['¿Sigue disponible?','¿Cuánto cuesta el envío y cuándo podría recibirlo?', '¿Qué cubre la garantía y cuánto dura?'];
    dialog.innerHTML=`<form method="dialog">
      <div class="sf-row"><h2 id="sf-ask-title">Consultar por WhatsApp</h2><button aria-label="Cerrar consulta" formnovalidate>${icon('close')}</button></div>
      <div id="sf-contact">${advisor()}</div>
      ${product?`<div class="sf-brief">${photo(product)}<div><b>${label(product)}</b><small>${text(getPublicProductPrice(product))}</small></div></div>`:''}
      <div class="sf-row">${['Disponibilidad','Envío','Garantía'].map((s,i)=>`<button type="button" data-question="${i}">${s}</button>`).join('')}</div>
      <label for="sf-message">Mensaje editable</label><textarea id="sf-message" rows="4" required maxlength="3000"></textarea>
      <small>Tu selección se conserva al volver.</small>
      <button value="open" class="sf-primary">${icon('wa')} Abrir WhatsApp</button>
    </form>`;
    const input=byId('sf-message'), options=dialog.querySelectorAll('[data-question]');
    function suggest(i) {
      options.forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
      const question=i===0&&!inquiry&&about.length>1?'¿Siguen disponibles?':questions[i];
      input.value=(inquiry?'Hola, busco '+inquiry:'Hola, estoy viendo '+(topic||'el catálogo')+' en Para Tu Hogar')+'. '+(other&&i===0?'¿Me ayudas a elegir entre los dos equipos?':question)
        +((area||place())&&i===1?' La entrega sería en '+(area||place()+', '+value('municipio'))+'.':'');
    }
    options.forEach((b,i)=>b.onclick=()=>suggest(i));
    suggest(area?1:0);
    if(message){input.value=message;options.forEach(b=>b.setAttribute('aria-pressed','false'))}
    dialog.querySelector('form').onsubmit=e=>{
      if(e.submitter?.value!=='open') return;
      if(!input.value.trim()) {e.preventDefault(); input.focus();return;}
      // The live, verified contact can change after customer recognition.
      const contact=byId('floating-agent-contact').querySelector('a');
      if(contact && /^https:\/\/wa\.me\/\d{8,15}\?/.test(contact.href)) {
        const url=new URL(contact.href);
        url.searchParams.set('text',input.value.trim());
        window.open(url.href,'_blank','noopener');
      } else contactarGestorAtribuido(input.value.trim());
    };
    showAdvisor();dialog.showModal();
  }
  function photo(p) {
    return window.PTHProductImages.render(fixDriveUrl(p.thumbnail), p.nombre,'object-contain','list');
  }

  // A quote for a single product always describes one unit with ordinary service.
  // A basket uses the checkout calculation (incl. quantity, pickup and express).
  const place=()=>value('localidad');
  const costLabel=cost=>cost===null?'Por confirmar':cost===0?'Gratis':money(cost)+' USD';
  function rate(p) {
    if(window.PTHCheckoutForm.requiresPickup(p)||window.PTHCheckoutForm.freeDelivery(p))return 0;
    if(!place())return null;
    return window.PTHCheckoutForm.shipping({lines:[{...p,qty:1}],municipio:value('municipio'),localidad:place(),tariffs:tarifasMensajeria});
  }
  function deliveryLabel(p){
    if(window.PTHCheckoutForm.requiresPickup(p))return 'Solo recogida en almacén';
    if(!place()&&!window.PTHCheckoutForm.freeDelivery(p))return 'Calcular mensajería';
    // Delivery is priced for a single item. Always show its own currency,
    // even when the visitor displays the equipment price in CUP.
    const cost=rate(p),price=Number(p.precio);
    if(cost===null||!Number.isFinite(price)||price<=0)return 'Mensajería por confirmar';
    const fee=cost===0?'Mensajería gratis':'Mensajería +'+money(cost)+' USD';
    return `<span>${fee}</span><span class="sf-landed">Total con entrega<strong>${money(price+cost)} <small>USD</small></strong></span>`;
  }
  function deliveryCard(p){
    const whole=window.PTHCheckoutForm.requiresPickup(p),cost=rate(p);
    return `<div class="sf-row"><b>${icon(whole?'shop':'truck')} ${whole?'Recogida en almacén':'Mensajería ordinaria'}</b>
      ${whole?'':`<button type="button" data-zone>${text(place()||'Elegir zona')} ${icon('down')}</button>`}</div>
      ${cost===null?`<small>${place()?'Tarifa por confirmar. Consulta a tu comercial.':'El precio del equipo no incluye la mensajería. Elige municipio y reparto para calcularla.'}</small>`:
        `<div class="sf-row"><span>${whole?'Recogida':'Envío de 1 unidad'}</span><b>${costLabel(cost)}</b></div>
        <div class="sf-row sf-sum"><b>${whole?'Total al recoger':'Total con entrega'}</b><b>${money(Number(p.precio)+cost)} USD</b></div>`}`;
  }
  function related(p){
    return productosRaw.filter(q=>q.nombre!==p.nombre && q.categoria===p.categoria && isProductCurrentlyAvailable(q)
      && window.PTHCheckoutForm.isWholesale(q)===window.PTHCheckoutForm.isWholesale(p));
  }
  function accessory(p){
    const name=PTHCatalogSearch.normalize(p.nombre);
    const pairs=[
      [/cocina.*induccion/,/calderos.*(para |de )?induccion/],
      [/mousepad/,/mouse gaming|teclado.*mouse/],[/mouse gaming|teclado.*mouse/,/mousepad/],
      [/cocina de gas/,/calderos aluminio/],[/calderos aluminio/,/cocina de gas/],
      [/cafetera/,/tostadora|sandwichera|batidora/],[/sandwichera|batidora|tostadora/,/cafetera/],
      [/arrocera/,/olla de presion|olla reina/],[/olla de presion|olla reina/,/arrocera/],
      [/lavadora/,/plancha de ropa/],[/plancha de ropa/,/lavadora/]
    ];
    const rule=pairs.find(([re])=>re.test(name))?.[1];
    return rule&&productosRaw.find(q=>q.id!==p.id&&isProductCurrentlyAvailable(q)&&!window.PTHCheckoutForm.isWholesale(q)&&
      rule.test(PTHCatalogSearch.normalize(q.nombre))&&!cart.some(item=>item.id===q.id));
  }
  function detailDelivery(){
    const section=byId('sf-detail-cost'),p=selectedProduct;
    if(!section||!client||!p||byId('detail-modal').classList.contains('hidden'))return;
    community?.detail(p);
    const companion=accessory(p);
    section.innerHTML=`<div class="sf-pricebox">${deliveryCard(p)}</div>`+
       (related(p).length?`<button type="button" data-compare class="sf-compare">${icon('compare')} Comparar con otro equipo</button>`:'')+
       (companion?`<button type="button" class="sf-compare" data-companion="${text(companion.id)}">Completa tu compra · ${label(companion)} · ${money(companion.precio)} USD →</button>`:'');
  }
  function updateRates(){
    if(!client)return;
    if(budget&&includeShipping)applySort();
    byId('sf-zone-help').textContent=place()?'Total por unidad con envío ordinario a '+place()+'. El pedido completo se recalcula en el carrito.':'Elige una zona para comparar precios con mensajería incluida.';
    byId('sf-zone-name').textContent=place()?place()+' · '+value('municipio'):'Elegir zona y ver totales';
    const pricesByName=new Map();
    for(const product of productosRaw)if(!pricesByName.has(product.nombre))pricesByName.set(product.nombre,product);
    for(const node of grid.querySelectorAll('.sf-card')){
      const p=pricesByName.get(node.dataset.name);
      if(p)node.querySelector('.sf-fee').innerHTML=deliveryLabel(p);
    }
    detailDelivery();
    bar();
  }
  async function options(mode,p){
    if(!client||seller())return;
    try{
      if(!window.PTHShopOptions)await loadShopFeature('shop-options');
      if(!client||seller()||(mode==='compare'&&(p!==selectedProduct||byId('detail-modal').classList.contains('hidden'))))return;
      window.PTHShopOptions({mode,p,related,icon,text,photo,rate,costLabel,money,field,value,ask,
        setZone:(area,loc)=>{
          if(!client||seller()||window.PTHPendingCheckoutUI?.cartLocked())return;
          if(pickup())field('recogida').click();
          field('shipping-service').value='ordinary';
          setZone(area,loc);
          field('localidad').dispatchEvent(new Event('change',{bubbles:true}));
          updateRates();
        }});
    }catch{
      alert('No se pudo abrir la herramienta. Puedes consultar la mensajería en el paso Entrega.');
    }
  }
  function updateServiceLinks(){
    const ref=customerStoreId();
    const target=new URL('/servicios.html#cliente',location.origin);
    if(ref)target.searchParams.set('ref',ref);
    for(const link of document.querySelectorAll('#sf-service-entry,#sf-services,#customer-services-link,#pth-store-footer a[href*="servicios.html"]')){
      if(link.href!==target.href)link.href=target.href;
    }
  }
  function decorateCategories(){
    if(!client)return;
    const root=byId('category-list'),light=document.documentElement.hasAttribute('data-pth-light');
    const covers=new Map();
    for(const p of productosRaw){
      const cat=String(p.categoria||'VARIOS').toUpperCase().trim();
      if(p.thumbnail&&!covers.has(cat)&&isProductCurrentlyAvailable(p))covers.set(cat,p);
    }
    for(const btn of root.querySelectorAll('[data-category]')){
      const cat=btn.dataset.category,p=covers.get(cat);
      const pic=p&&!light?window.PTHProductImages.thumbnail(fixDriveUrl(p.thumbnail),'object-contain'):icon(cat==='TODOS'?'grid':'shop');
      const cover=document.createElement('i');cover.className='sf-cat-pic';cover.innerHTML=pic;
      btn.querySelector('.sf-cat-pic')?.remove();btn.prepend(cover);
    }
    const all=root.querySelector('[data-category="TODOS"]');
    if(all&&!byId('sf-service-entry')){
      const entry=document.createElement('a');
      entry.id='sf-service-entry';
      entry.title='Solicitar servicios de sistemas solares, refrigeración y clima';
      entry.addEventListener('click',updateServiceLinks);
      entry.innerHTML='<i class="sf-cat-pic">'+byId('gestor-services-link').querySelector('svg').outerHTML+'</i>Servicios';
      entry.querySelector('svg').classList.add('sf-icon');
      all.after(entry);
    }
    updateServiceLinks();
    if(!light)window.PTHMiniPhotos?.watch(root);
    const kitchen=[...covers.keys()].find(c=>c.includes('COCINA'));
    const promo=byId('sf-promo');
    promo.hidden=light||!kitchen||activeCategory!=='TODOS'||!!budget||favorites||!!byId('sf-search').value;
    promo.onclick=()=>filterByCategory(kitchen);
  }
  function deliveryStatus(){
    const el=byId('sf-delivery-status');
    if(!el)return;
    const cost=obtenerCostoMensajeriaGlobal(),service=expressShippingSelected()?'exprés':'ordinaria';
    const title=pickup()?'Recogida en almacén':'Mensajería '+service;
    const free=!pickup()&&!expressShippingSelected()&&cart.length&&cart.every(window.PTHCheckoutForm.freeDelivery);
    const detail=pickup()?'Sin costo de mensajería':free&&!place()?'Elige tu zona de entrega':!place()?'Elige tu zona para calcularla':cost===null?'Revisa el reparto o el servicio':place()+' · '+value('municipio');
    el.innerHTML=`<div><strong>${title}</strong><small>${text(detail)}</small></div><b>${free?'Gratis':!pickup()&&!place()?'Sin calcular':costLabel(cost)}</b>`;
  }

  async function shareCatalogItem(event){
    const button=event.target.closest('button');
    try{
      const shop=await import('./shop-community.mjs');
      if(!client||!button?.isConnected)return;
      shop.start().catch(()=>{scheduled=false});
      await shop.actions(event);
    }catch{alert('No se pudo abrir el menú para compartir. Revisa tu conexión.')}
  }
  function buildStore() {
    const header=byId('cart-count').parentElement;
    document.querySelector('.store-brand-search p').insertAdjacentHTML('afterend','<strong id="sf-brand">Para Tu Hogar</strong>');
    header.setAttribute('aria-label','Ver pedido');
    header.insertAdjacentHTML('beforebegin',`<button id="sf-saved" aria-label="Mis favoritos" title="Mis favoritos">${icon('heart')}</button>`);
    byId('catalog-toolbar-shell').insertAdjacentHTML('afterbegin',`<div id="sf-tools">
      <div class="sf-row sf-location"><button type="button" id="sf-choose" aria-describedby="sf-zone-help">${icon('pin')} <span id="sf-zone-name">Elegir zona y ver totales</span> ${icon('down')}</button><span>${icon('shield')} Pago al recibir</span><div id="sf-zone-help" role="status" class="sr-only">Elige una zona para comparar precios con mensajería incluida.</div></div>
      <div class="sf-row"><label>${icon('search')}<input type="search" id="sf-search" aria-label="Buscar equipos y modelos" placeholder="Buscar equipos"></label>
      <button id="sf-filter" aria-controls="sf-options" aria-label="Filtrar por precio">${icon('filter')}</button>
      <button id="sf-share-store" type="button" data-intent="recommend" aria-label="Compartir tienda" title="Compartir tienda">${icon('share')}</button></div>
      <div id="sf-options" hidden><label>Precio máximo en USD<input type="number" min="0" id="sf-max" inputmode="decimal" placeholder="Sin límite"></label><button id="sf-reset">Limpiar filtros</button>
        <label class="sf-plus"><input type="checkbox" id="sf-include">Incluir mensajería</label>
        <button type="button" id="sf-budget-zone">Elegir zona</button>
        <small id="sf-budget-note" role="status"></small></div>
    </div>`);
    byId('sf-choose').onclick=()=>options('zone');
    byId('sf-share-store').onclick=shareCatalogItem;
    byId('public-filters-bar').insertAdjacentHTML('beforebegin','<button type="button" id="sf-promo" hidden><small>Especial de cocina</small><b>Más sabor en cada comida</b><span>Explorar cocina →</span></button>');
    const sort=byId('sort-selector-public');
    sort.addEventListener('change',()=>{sort.dataset.userOrder='1'});
    const service=byId('customer-services-link');
    if(service){
      const link=document.createElement('a');
      link.id='sf-services';
      link.href=service.href;
      link.innerHTML='<img loading="lazy" decoding="async" alt=""><span>Sistemas solares<br>Refrigeración y clima</span><strong>Solicitar servicios '+icon('forward')+'</strong>';
      grid.after(link);
      // Native lazy loading can start before the product grid has its final height.
      const loadPhoto=()=>{link.querySelector('img').src='assets/services/home.webp';};
      if('IntersectionObserver' in window){
        const observer=new IntersectionObserver(entries=>{
          if(!entries.some(entry=>entry.isIntersecting))return;
          observer.disconnect();
          loadPhoto();
        },{rootMargin:'750px 0px'});
        if(window.PTHStoreReady)observer.observe(link);
        else {
          // The loading placeholder may briefly put the footer inside the margin.
          const ready=new MutationObserver(()=>{
            if(!window.PTHStoreReady)return;
            ready.disconnect();
            observer.observe(link);
          });
          ready.observe(grid,{childList:true});
        }
      }else loadPhoto();
      for(const item of [link,service,byId('pth-store-footer')])item?.addEventListener('click',updateServiceLinks);
    }
    sort.parentElement.before(Object.assign(document.createElement('span'),{id:'sf-count'}));
    byId('public-filters-bar').insertAdjacentHTML('beforeend','<p id="sf-ranking-note" role="status"></p>');
    const titles={nuevo:'Más recientes',demandados:'Más vistos',vendidos:'Más vendidos',precio_asc:'Menor precio',precio_desc:'Mayor precio'};
    for(const opt of sort.options) opt.textContent=titles[opt.value]||opt.textContent;
    sort.prepend(new Option('Relevancia','defecto'));
    const oldSearch=byId('search-bar');
    byId('sf-search').oninput=e=>{oldSearch.value=e.target.value;filterProducts();};
    byId('sf-filter').onclick=()=>{
      const options=byId('sf-options');
      options.hidden=!options.hidden;
      byId('sf-filter').setAttribute('aria-expanded',String(!options.hidden));
      if(!options.hidden) byId('sf-max').focus();
    };
    byId('sf-max').oninput=e=>{budget=e.target.valueAsNumber>=0?e.target.value:'';applySort();};
    byId('sf-include').onchange=e=>{
      includeShipping=e.target.checked;applySort();
      if(includeShipping&&!place())options('zone');
    };
    byId('sf-budget-zone').onclick=()=>options('zone');
    byId('sf-reset').onclick=showAllAvailableCatalogProducts;
    byId('sf-saved').onclick=()=>{
      favorites=!favorites; applySort();
      byId('catalog-toolbar-shell').scrollIntoView({block:'start'});
    };
    byId('detail-shipping').parentElement.parentElement.insertAdjacentHTML('afterend','<section id="sf-detail-cost"></section>');
    byId('sf-detail-cost').onclick=e=>{
      if(e.target.closest('[data-zone]'))options('zone',selectedProduct);
      if(e.target.closest('[data-compare]'))options('compare',selectedProduct);
      const companion=e.target.closest('[data-companion]');
      if(companion){const p=accessory(selectedProduct);if(p&&String(p.id)===companion.dataset.companion)openDetail(p.nombre,false,false,p.id)}
    };
    byId('detail-main-img').parentElement.insertAdjacentHTML('beforeend','<div id="sf-favorite-detail"></div>');
    byId('sf-favorite-detail').onclick=()=>{if(selectedProduct)changeFavorite(selectedProduct);};
    new MutationObserver(detailFavorite).observe(byId('detail-name'),{childList:true,subtree:true});
    new MutationObserver(detailFavorite).observe(byId('detail-modal'),{attributes:true,attributeFilter:['class']});
    document.body.insertAdjacentHTML('beforeend',`<dialog id="sf-dialog" aria-labelledby="sf-ask-title"></dialog>
      <aside id="sf-advisor" hidden><div id="sf-person"></div><button class="sf-green" id="sf-ask">${icon('wa')} Consultar</button></aside>
      <aside id="sf-cart" hidden><div aria-live="polite"><small></small><strong></strong><small class="sf-extra-fee"></small></div><button class="sf-primary">Ver pedido ${icon('forward')}</button><button class="sf-green" aria-label="Consultar el pedido por WhatsApp">${icon('wa')}</button></aside>`);
    byId('sf-ask').onclick=()=>ask();
    byId('sf-cart').querySelector('.sf-green').onclick=()=>ask();
    byId('sf-cart').querySelector('button').onclick=()=>toggleCartModal(true);
    const observer=new MutationObserver(showAdvisor);
    observer.observe(byId('floating-agent-contact'),{childList:true,subtree:true});
    for(const part of ['name','status']) observer.observe(byId('client-assigned-advisor-'+part),{childList:true,subtree:true});
    showAdvisor();
    // The inline contact takes over below the catalogue. Keep the order bar available.
    if('IntersectionObserver' in window){
      const visible=new Set();
      const bottom=new IntersectionObserver(entries=>{
        for(const row of entries) {
          if(row.isIntersecting)visible.add(row.target);
          else visible.delete(row.target);
        }
        document.body.classList.toggle('sf-reading-help',visible.size>0);
      });
      document.querySelectorAll('.pth-advice,.pth-steps,#pth-store-footer').forEach(node=>bottom.observe(node));
    }
    new MutationObserver(bar).observe(byId('cart-count'),{childList:true,subtree:true});
    grid.addEventListener('click',event=>{
      const button=event.target.closest('[data-shop]');
      if (!client || !button || event.ctrlKey || event.metaKey) return;
      const article=button.closest('article'), p=item(article.dataset.name);
      if(!p) return;
      switch(button.dataset.shop){
        case 'detail': openProductCard(event,p.nombre);break;
        case 'ask': ask(p);break;
        case 'zone': if(window.PTHCheckoutForm.requiresPickup(p))openProductCard(event,p.nombre);else options('zone',p);break;
        case 'heart': changeFavorite(p);break;
        case 'share': shareCatalogItem(event);break;
        case 'add': selectedProduct=p;addItemToCart(false,true);break;
        case 'minus': {
          const index=cart.findIndex(c=>c.nombre===p.nombre);
          if(index>=0) changeQty(index,-1,true);
          break;
        }
      }
    });
  }

  const field = name=>byId('check-'+name);
  const value = name=>field(name).value.trim();
  const stepOf = input=>Number(input.closest('[data-stage]')?.dataset.stage||3);
  const pickup = ()=>field('recogida').checked;
  const seller = ()=>isGestorCatalogMode();
  const panel = modal.firstElementChild;
  const submit = byId('final-submit-btn');
  let stage=1, full=false, address=null, useSaved=false, editing=false;
  const legend='<p class="sf-legend">Los campos con <em>*</em> son obligatorios.</p>';
  function mark(node,step) {
    node.dataset.stage=String(step);
    return node;
  }
  function nameField(id,title,step,tag='div',input=field(id)) {
    const group=mark(input.parentElement.closest(tag),step);
    const label=group.querySelector('label');
    label.htmlFor=input.id;
    label.innerHTML=title+' <em aria-hidden="true">*</em>';
    group.classList.add('sf-field');

    return group;
  }
  function extra(group,title) {
    const disclosure=document.createElement('details');
    disclosure.className='sf-extra';
    disclosure.innerHTML='<summary>＋ '+title+'</summary>';
    group.before(disclosure);
    disclosure.append(group);
    return disclosure;
  }
  const checkoutIntro=()=>`<div class="sf-intro">
      <div class="sf-row"><h2>Completa tu pedido</h2><button id="sf-full" type="button">Vista completa</button></div>
      <nav aria-label="Pasos del pedido">${['Datos','Entrega','Revisar'].map((t,i)=>`<button type="button" data-step="${i+1}"><b>${i+1}</b>${t}</button>`).join('')}</nav></div>`;
  const deliveryChoices=()=>`<div data-stage="2" id="sf-delivery"><h3>¿Cómo lo quieres recibir?</h3>
      <div class="sf-row"><button type="button" data-pick="0">${icon('truck')} A domicilio<small></small></button>
      <button type="button" data-pick="1">${icon('shop')} En almacén<small>Recogida gratis</small></button></div>
      <p hidden>Recogida en almacén para pedidos mayoristas.</p>${legend}</div>`;
  function identityFields(source){
    return [['nombre','Nombre y apellidos','Ej. Laura Pérez'],['tel','Teléfono','Ej. 5XXX XXXX'],['ci','Carnet de identidad','11 dígitos']].map(([id,title,hint])=>{
      const input=source(id);
      input.placeholder=hint;
      return nameField(id,title,1,'div',input);
    });
  }
  function buildCheckout(){
    const items=byId('cart-items'), tools=byId('gestor-checkout-tools');
    const oldSteps=byId('checkout-last-step').parentElement;
    const heading=oldSteps.previousElementSibling;
    oldSteps.hidden=true;
    heading.className='sf-head';
    heading.innerHTML=`<button aria-label="Volver" id="sf-back">${icon('back')}</button>${brand}
      <button id="sf-consult">${icon('wa')} Consultar</button><span id="sf-work">Venta</span>`;
    heading.insertAdjacentHTML('afterend',checkoutIntro());
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-label','Completa tu pedido');
    items.insertAdjacentHTML('beforebegin','<button id="sf-edit" class="sf-brief" type="button" aria-controls="cart-items"></button>');
    const info=byId('checkout-confirmation-help').parentElement.parentElement.parentElement;
    mark(info,3);
    const fields=field('nombre').parentElement.parentElement;
    fields.className='sf-fields';
    fields.before(tools);
    mark(tools,1);
    tools.firstElementChild.innerHTML=icon('wa')+' Pegar datos';
    tools.insertAdjacentHTML('afterbegin',`<button type="button" id="sf-find" aria-controls="sf-clients">${icon('search')} Buscar cliente</button>`);
    tools.lastElementChild.id='sf-clients';
    byId('crm-search').placeholder='Nombre o teléfono';
    tools.insertAdjacentHTML('beforebegin',`<div data-stage="1"><div class="sf-row"><h3 id="sf-customer"></h3><button type="button" id="sf-new">Nuevo cliente</button></div>${legend}</div>`);
    const [name,tel,ci]=identityFields(field);
    const pair=ci.parentElement;
    name.after(tel,ci);
    pair.remove();
    ci.insertAdjacentHTML('afterend',`<div data-stage="1" class="sf-info" id="sf-privacy"></div>
      ${deliveryChoices()}`);
    mark(field('recogida').parentElement,2).id='sf-original-pick';
    mark(byId('btn-coordinar-almacen'),2);
    const zone=mark(field('municipio').parentElement.parentElement.parentElement,2);
    zone.id='sf-zone';
    for(const [id,title] of [['municipio','Municipio'],['localidad','Localidad']]){
      const wrap=field(id).parentElement.parentElement;
      wrap.classList.add('sf-field');
      wrap.querySelector('label').htmlFor=field(id).id;
      wrap.querySelector('label').innerHTML=title+' <em aria-hidden="true">*</em>';
    }
    const dir=nameField('dir','Dirección exacta',2);
    dir.id='sf-dir';
    zone.after(dir);
    nameField('houseNumber','Número de casa o vivienda',2);
    mark(byId('check-express-panel'),2).classList.add('sf-field');
    const note=field('notas').parentElement;
    note.querySelector('label').htmlFor='check-notas';
    mark(extra(note,'Añadir una nota'),2).id='sf-notes';
    const pay=mark(field('moneda-pago').parentElement.parentElement,3);
    pay.classList.add('sf-field');
    pay.querySelector('label').textContent='Forma de pago';
    pay.querySelector('label').htmlFor='check-moneda-pago';
    pay.insertAdjacentHTML('beforebegin','<div data-stage="3" id="sf-recap"></div>');
    field('vuelto').parentElement.querySelector('label').htmlFor='check-vuelto';
    mark(extra(field('vuelto').parentElement.parentElement,'Necesito vuelto'),3).id='sf-change';
    function coupon() {
      const entry=byId('pth-coupon-entry');
      if(entry&&!entry.dataset.stage) pay.after(mark(entry,3));
    }
    coupon();
    if(!byId('pth-coupon-entry')){
      const listener=new MutationObserver(()=>{if(byId('pth-coupon-entry')){listener.disconnect();coupon();}});
      listener.observe(form,{childList:true,subtree:true});
    }
    zone.insertAdjacentHTML('afterend','<div id="sf-delivery-status" class="sf-pricebox sf-row" aria-live="polite"></div>');
    form.insertAdjacentHTML('afterbegin',`<section id="sf-estimate" hidden>
      <h3>${icon('truck')} Calcular mensajería</h3>
      <button type="button" class="sf-primary" hidden>Calcular envío a domicilio</button>
    </section>`);
    byId('sf-estimate').querySelector('button').onclick=()=>modal.querySelector('[data-pick="0"]').click();
    const total=mark(byId('resumen-equipos').parentElement.parentElement,3);
    total.id='sf-amounts';
    total.after(info);
    info.insertAdjacentHTML('beforebegin',`<button id="sf-share" type="button" data-stage="3" class="sf-green">${icon('wa')} Compartir resumen con el cliente</button>`);
    const actions=submit.parentElement;
    actions.id='sf-actions';
    submit.insertAdjacentHTML('beforebegin',`<footer id="sf-footer"><div><small></small><strong></strong></div><button id="sf-next" type="button" class="sf-primary"></button></footer>`);
    const footer=byId('sf-footer');
    submit.classList.add('sf-primary');
    form.append(footer);
    footer.append(submit);
    const validation=byId('checkout-validation-summary');
    if(validation) byId('sf-edit').before(validation);
    for(const id of ['resumen-envio','total-convertido','resumen-equipos']) {
      new MutationObserver(refreshCheckout).observe(byId(id),{childList:true,subtree:true,characterData:true});
    }
    byId('sf-back').onclick=()=>stage===1||full?toggleCartModal(false):go(stage-1);
    byId('sf-consult').onclick=()=>ask();
    byId('sf-next').onclick=next;
    byId('sf-share').onclick=share;
    byId('sf-full').onclick=()=>{full=!full;go(stage);};
    byId('sf-edit').onclick=()=>{editing=!editing;refreshCheckout();};
    byId('sf-find').onclick=()=>useClientBook()?openSalesDesk('clients'):searchClients(byId('sf-clients').hidden);
    byId('sf-new').onclick=newCustomer;
    modal.addEventListener('click',event=>{
      const button=event.target.closest('[data-step],[data-pick]');
      if(!button)return;
      if(button.hasAttribute('data-pick')){
        const box=field('recogida');
        if(box.disabled||box.checked===Boolean(+button.dataset.pick))return;
        if(!pickup()) address=['municipio','localidad','dir','houseNumber'].map(value);
        box.click();
        if(!pickup() && address){
          const [area,place,street,number]=address;
          setZone(area,place);
          field('dir').value=street;
          field('houseNumber').value=number;
          address=null;
        }
        refreshCheckout();
      }else {
        const n=Number(button.dataset.step);
        if(n<=stage || validate(n-1)) {full=false;go(n);}
      }
    });
    // Keep the original browser constraints and the single submission handler.
    // Implicit submission from a keyboard must never bypass the review.
    form.addEventListener('keydown',event=>{
      if (!full && stage<3 && event.key==='Enter' && event.target.matches('input:not([type=checkbox])')){
        event.preventDefault();
        if(event.target.id!=='crm-search') next();
      }
    });
    form.addEventListener('submit',event=>{
      if (!full && stage<3 && event.isTrusted && event.submitter===submit){
        event.preventDefault();event.stopImmediatePropagation();next();
      }
    },true);
    form.addEventListener('invalid',event=>{
      const target=event.target;
      const details=target.closest('details');
      if(details)details.open=true;
      if(!full) {
        const first=Array.from(form.elements).find(el=>el.willValidate&&!el.validity.valid);
        if(first===target && stepOf(first)!==stage) go(stepOf(first));
      }
    },true);
    form.addEventListener('input',event=>{
      if(event.target.id==='check-tel'&&useSaved){useSaved=false;refreshCheckout();}
      if(event.target.hasAttribute('data-sf-error')) clearError(event.target);
    },true);
    form.addEventListener('change',e=>{
      // A different zone needs an address review even for a saved customer.
      if(e.target===field('municipio') || e.target===field('localidad')){
        useSaved=false;
        if(seller() && expressShippingSelected() && !checkoutExpressOffer() && !readNewCheckoutOutcome()?.attempt){
          field('shipping-service').value='ordinary';
          recalcularTotalFinal();
        }
      }
      if (e.target===field('recogida')) refreshCheckout();
    });
    form.addEventListener('reset',clearPrivate);
    window.addEventListener('pth:session-changed',clearPrivate);
    modal.classList.add('sf-checkout');
  }

  function searchClients(open) {
    byId('sf-clients').hidden=!open;
    const find=byId('sf-find');
    if(useClientBook()){
      find.setAttribute('aria-haspopup','dialog');
      find.removeAttribute('aria-expanded');
      find.removeAttribute('aria-controls');
      return;
    }
    find.removeAttribute('aria-haspopup');
    find.setAttribute('aria-controls','sf-clients');
    find.setAttribute('aria-expanded',String(open));
    if(open && !full) byId('crm-search').focus();
  }
  function clearPrivate(){
    for(const el of form.querySelectorAll('[data-sf-error]'))clearError(el);
    address=null;useSaved=false;
    byId('sf-recap')?.replaceChildren();
    byId('sf-privacy')?.replaceChildren();
    byId('sf-dialog')?.close();
  }
  function newCustomer(){
    if(!seller() || window.PTHPendingCheckoutUI?.cartLocked())return;
    if(['nombre','tel','ci','dir','notas'].some(value) && !confirm('¿Borrar los datos de este cliente y conservar los equipos?'))return;
    clearAutoSave();
    form.reset();
    renderCart();
    if(!pickup()) toggleRecogidaEnAlmacen();
    byId('crm-search').dispatchEvent(new Event('input',{bubbles:true}));
    byId('customer-owner-status').classList.add('hidden');
    field('tel').dispatchEvent(new Event('input',{bubbles:true}));
    searchClients(false);go(1);field('nombre').focus();
  }
  function setZone(area,place){
    field('municipio').value=area;
    actualizarLocalidades();
    field('localidad').value=place;
    recalcularTotalFinal();
  }
  function chosen(){
    if(!seller() || !byId('sf-clients'))return;
    searchClients(false);
    address=null;
    // A previous delivery note or change request never belongs to a new sale.
    for(const id of ['notas','vuelto']) {
      field(id).value='';
      field(id).dispatchEvent(new Event('input',{bubbles:true}));
    }
    byId('assisted-sale-checkbox').checked=false;
    if(!pickup()){
      const raw=value('dir').split(/\s*\[NOTA:/i)[0];
      const match=raw.match(/\s+\(([^()]+)\)$/);
      const place=match?.[1]||'';
      const areas=Object.keys(tarifasMensajeria).filter(area=>Object.hasOwn(tarifasMensajeria[area],place));
      field('dir').value=/^Recogida (presencial )?en almacén/i.test(raw)?'':raw.slice(0,match?.index);
      field('dir').dispatchEvent(new Event('input',{bubbles:true}));
      setZone(areas.length===1?areas[0]:'',place);
      useSaved=Boolean(value('localidad') && value('dir') && value('houseNumber'));
    }
    verificarDuenioAlEscribir(value('tel'));
    refreshCheckout();
  }
  function clearError(el){
    byId('sf-error-'+el.id)?.remove();
    el.removeAttribute('data-sf-error');
    el.removeAttribute('aria-errormessage');
    el.removeAttribute('aria-invalid');
    el.setCustomValidity('');
  }
  function validate(through) {
    // A jump to review must check identity first, even when the zone is above it.
    const fields=Array.from(form.elements).filter(el=>el.willValidate && stepOf(el)<=through);
    for(const el of fields.sort((a,b)=>stepOf(a)-stepOf(b))) {
      if(el.id==='check-tel' && el.value && (!/^\+?[\d .()-]+$/.test(el.value.trim()) || !/^\d{8,15}$/.test(el.value.replace(/\D/g,'')))) el.setCustomValidity('Revisa el teléfono.');
      if(el.id==='check-houseNumber' && el.required) {
        try {window.PTHCheckoutForm.validateHouseNumber(el.value);}catch{el.setCustomValidity('Escribe el número de casa o S/N.');}
      }
      if(el.required && !el.value.trim()) el.setCustomValidity('Completa este campo.');
      if(!el.validity.valid) {
        if(stepOf(el)!==stage)go(stepOf(el));
        const error=document.createElement('p');
        error.className='pth-checkout-field-error';
        error.id='sf-error-'+el.id;
        error.setAttribute('role','alert');
        error.textContent=el.id==='check-ci'?'Escribe los 11 dígitos del carnet.':el.validity.customError?el.validationMessage:'Completa este campo.';
        clearError(el);
        el.after(error);
        const identity=stepOf(el)===1;
        window.sellerGuideTip?.(error,'pedido',identity?2:3,identity?'Revisar datos del cliente':'Revisar la entrega');
        el.dataset.sfError='true';
        el.setAttribute('aria-invalid','true');
        el.setAttribute('aria-errormessage',error.id);
        el.focus();
        el.scrollIntoView({block:'center'});
        return false;
      }
    }
    return true;
  }
  function next(){
    if(!count()){toggleCartModal(false);return;}
    const n=stage===1 && useSaved?3:stage+1;
    if(validate(n-1))go(n);
  }
  function go(step) {
    stage=step;
    modal.dataset.page=full?'all':String(stage);
    byId('sf-full').textContent=full?'Paso a paso':'Vista completa';
    for(const b of modal.querySelectorAll('nav [data-step]')){
      const i=Number(b.dataset.step);
      b.setAttribute('aria-current',i===stage?'step':'false');
      b.classList.toggle('sf-done',!full&&stage>i);
      b.firstElementChild.innerHTML=!full&&stage>i?icon('check'):String(i);
    }
    searchClients(full && seller());
    editing=full;
    refreshCheckout();
    panel.scrollTop=0;
  }
  function reviewLines(name,identity,collect,delivery,notes){
    const line=(i,key,title,description)=>`<div class="sf-row">${icon(key)}<div><b>${text(title)}</b><small>${text(description)}</small></div><button type="button" data-step="${i}">Editar</button></div>`;
    return '<h3>Revisa tu pedido</h3><section>'+line(1,'user',name,identity)
      +line(2,collect?'shop':'pin',delivery,notes)+'</section>';
  }
  function recap(){
    const identity=value('tel')+(value('ci')?' · CI •••••••'+value('ci').slice(-4):'');
    const street=value('dir')+', '+value('houseNumber');
    const delivery=pickup()?'Recogida en almacén':value('localidad')+' · '+value('municipio');
    const service=field('shipping-service').value==='express'?'Exprés':'Ordinaria';
    byId('sf-recap').innerHTML=reviewLines(value('nombre'),identity,pickup(),delivery,pickup()?'Sin costo de envío':street+' · '+service);
  }
  function share(){
    if(!seller() || !cart.length || !validate(2))return;
    let phone=value('tel').replace(/\D/g,'');
    if(phone.length===8)phone='53'+phone;
    const total=byId('total-convertido').textContent;
    if(!total.startsWith('$'))return alert('Revisa la mensajería antes de compartir.');
    const lines=cart.map(p=>p.qty+' × '+p.nombre+' · '+money(p.precio_venta*p.qty));
    const message=['Para Tu Hogar',...lines,pickup()?'Recogida en almacén':'Mensajería '+byId('resumen-envio').textContent,'Total '+total+' USD','¿Confirmamos tu pedido?'].join('\n');
    window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener');
  }
  function refreshCheckout(){
    if(modal.classList.contains('hidden')||!modal.classList.contains('sf-checkout'))return;
    const review=stage===3||full, work=seller();
    const ship=byId('resumen-envio').textContent, total=byId('total-convertido').textContent;
    const brief=byId('sf-edit'), first=cart[0], n=count();
    const signature=JSON.stringify(cart.map(p=>[p.nombre,p.qty,p.precio_venta]))+editing;
    if(brief.dataset.summary!==signature) {
      brief.dataset.summary=signature;
      brief.innerHTML=first?`${photo(first)}<div><b>${cart.length===1?label(first):units(n)}</b><small>${n} ${n===1?'unidad':'unidades'} · ${money(subtotal())} USD</small></div><span>${editing?'Listo':'Editar'} ${icon('edit')}</span>`:'Tu pedido está vacío';
      if(first)window.PTHMiniPhotos?.watch(brief);
    }
    brief.hidden=stage===2&&!full;
    brief.setAttribute('aria-expanded',String(editing));
    byId('cart-items').hidden=!editing;
    byId('sf-consult').hidden=work;
    byId('sf-work').hidden=!work;
    byId('sf-customer').textContent=work?'Datos del cliente':'Tus datos';
    byId('sf-new').hidden=!work || Boolean(window.PTHPendingCheckoutUI?.localForm());
    byId('sf-share').hidden=!work||full||!n;
    byId('sf-privacy').innerHTML=work
      ? useSaved?`${icon('pin')}<div>${text(value('localidad'))} · ${text(value('municipio'))}<small>${text(value('dir'))}, ${text(value('houseNumber'))}</small></div><button type="button" data-step="2">Cambiar</button>`
        : icon('shield')+'Los datos del cliente no se incluyen al compartir un resumen.'
      : icon('shield')+'<div><b>Sin pago por adelantado</b><small>Tu comercial confirmará la disponibilidad y la entrega por WhatsApp.</small></div>';
    const forced=field('recogida').parentElement.style.display==='none';
    modal.classList.toggle('sf-pickup',pickup());
    modal.querySelector('#sf-delivery .sf-row').hidden=forced;
    const notice=modal.querySelector('#sf-delivery p');
    notice.hidden=!forced;
    if(forced)notice.textContent=cart.some(window.PTHCheckoutForm.pickupOnly)
      ?'Solo recogida en almacén, sin costo.'+(cart.some(p=>!window.PTHCheckoutForm.requiresPickup(p))?' Para recibir los demás equipos a domicilio, haz un pedido separado.':'')
      :'Recogida en almacén para pedidos mayoristas.';
    for(const b of modal.querySelectorAll('[data-pick]')){
      b.setAttribute('aria-pressed',String(pickup()===Boolean(+b.dataset.pick)));
      b.disabled=field('recogida').disabled;
    }
    modal.querySelector('[data-pick="0"] small').textContent=cart.every(window.PTHCheckoutForm.freeDelivery)&&!expressShippingSelected()?'Ordinaria gratis':pickup()||!value('localidad')?'Según la zona':ship;
    if(review && !full)recap();
    else byId('sf-recap').replaceChildren();
    // Reuse the actual delivery controls. Their validation still belongs to step 2.
    const estimate=byId('sf-estimate'), zone=byId('sf-zone'), express=byId('check-express-panel');
    const costBox=byId('sf-delivery-status'), quick=work && stage===1 && !full && n>0;
    estimate.hidden=!quick;
    if(quick){
      estimate.querySelector('h3').hidden=pickup();
      estimate.querySelector('button').hidden=!pickup()||forced;
      if(zone.parentElement!==estimate)estimate.append(zone,costBox,express);
    }else{
      if(zone.parentElement===estimate){
        byId('sf-dir').before(zone);
        byId('sf-notes').before(express);
      }
      const anchor=stage===1&&!full?brief:zone;
      if(costBox.previousElementSibling!==anchor)anchor.after(costBox);
    }
    costBox.hidden=review||!n;
    deliveryStatus();
    const footer=byId('sf-footer'), withShipping=(review||stage===2||useSaved||pickup()||!!place()) && total.startsWith('$');
    footer.querySelector('small').textContent=withShipping?(pickup()?'Total al recoger':'Total con entrega'):'Subtotal';
    footer.querySelector('strong').textContent=(withShipping?total:money(subtotal()))+' USD';
    const next=byId('sf-next');
    next.hidden=review&&n>0;
    const title=n?(stage===1&&!useSaved?'Elegir entrega':'Revisar pedido'):'Ver catálogo';
    if(next.textContent!==title)next.innerHTML=title+icon('forward');
    submit.hidden=!review||!n;
  }
  function checkout(show){
    if(!window.PTHShop.ready)return;
    if(!show){clearPrivate();updateRates();return;}
    if(!byId('sf-footer')) buildCheckout();
    modal.classList.add('sf-checkout');
    full=Boolean(window.PTHPendingCheckoutUI?.localForm()||readNewCheckoutOutcome()?.attempt);
    byId('sf-notes').open=Boolean(value('notas'));
    byId('sf-change').open=Boolean(value('vuelto'));
    go(1);
  }
  function start(){
    buildStore();
    window.PTHShop.ready=true;
    if (!isGestorCatalogMode() && productosRaw.length) applySort();
    else bar();
  }
  window.PTHShop={start,prepare,reset,card,ask,setZone,checkout,practice:{checkoutIntro,deliveryChoices,identityFields,reviewLines,quantity},chosen,decorateCategories,tariffsChanged:updateRates,inSelection:()=>community?.inSelection?.(),orderSelection:()=>community?.orderSelection?.()};
  const style=byId('shop-style');
  if(style?.sheet) start();
  else style?.addEventListener('load',start,{once:true});
})();
