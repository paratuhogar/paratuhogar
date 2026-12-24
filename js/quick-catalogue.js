// Read-only first screen. Runs in a private scope with the same anonymous
// catalogue, referral and public-cache helpers as the full store.
(function (root, api) {
  'use strict';
  if (!root.PTHQuickEligible?.()) return;
  const doc = root.document;
  const ref = api.PTHAffiliate;
  const storage = api.PTHLowConnectivity.create(root.localStorage);
  const params = new URLSearchParams(root.location.search);
  const currentRef = () => ref.incoming()?.nombre || ref.read()?.nombre || '';
  const owner = currentRef();
  const box = doc.createElement('section');
  box.id = 'pth-quick';
  box.setAttribute('aria-label','Catálogo en modo ahorro');
  box.innerHTML = `
    <style>
      html[data-pth-quick] body > :not(#pth-quick) {display:none!important}
      html[data-pth-quick],html[data-pth-quick] body {background:#f6f8fc;margin:0}
      #pth-quick {color:#172c47;font:15px/1.4 system-ui,sans-serif;min-height:100vh;background:#f6f8fc}
      #pth-quick * {box-sizing:border-box}
      #pth-quick .qbar {background:#1a4789;color:white;padding:13px 16px 16px}
      #pth-quick .qinner {max-width:1080px;margin:auto}
      #pth-quick .qrow {display:flex;align-items:center;justify-content:space-between;gap:10px}
      #pth-quick .qbrand {font-size:22px;letter-spacing:-.8px;font-weight:800}
      #pth-quick button,#pth-quick input {font:inherit;border:none;border-radius:10px;min-height:42px}
      #pth-quick button {cursor:pointer;font-size:13px;font-weight:700;padding:8px 12px;color:#184887;background:#eaf2fc}
      #pth-quick input {width:100%;background:white;color:#152744;margin-top:10px;padding:12px;font-size:16px}
      #pth-quick .qbody {padding:14px}
      #pth-quick .qstatus {margin:0 0 12px;font-size:13px;color:#425777}
      #pth-quick .qgrid {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,154px),1fr));gap:10px}
      @media(min-width:740px){#pth-quick .qgrid{grid-template-columns:repeat(4,minmax(0,1fr))}}
      #pth-quick article {min-width:0;background:white;border:1px solid #dae4f0;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:9px}
      #pth-quick .qphoto {font-size:13px;color:#506380;height:106px;width:100%;display:flex;align-items:center;justify-content:center;border-radius:10px;overflow:hidden;background:#fff}
      #pth-quick .qphoto:empty {background:#f6f8fc}
      #pth-quick h2 {font:700 15px/1.35 system-ui;margin:0;overflow-wrap:anywhere}
      #pth-quick strong {color:#1a4789;font-size:20px;margin-top:auto}
      #pth-quick small {color:#047953;font-weight:700}
      #pth-quick:not([data-confirmed]) small {color:#855100}
      #pth-quick .qmore {margin-top:14px;width:100%}
      #pth-quick .qnotice {position:sticky;top:0;z-index:1;background:white;padding:14px 16px;border-bottom:1px solid #dae4f0;box-shadow:0 4px 10px #173b6814}
      #pth-quick .qnotice p {font-size:13px;margin:4px 0;color:#425777}
      #pth-quick .qnotice b {display:block;overflow-wrap:anywhere}
      #pth-quick .qnotice button {background:#1a4789;color:white;margin-top:8px}
      #pth-quick button:focus-visible,#pth-quick input:focus-visible {outline:3px solid #e6a61c;outline-offset:2px}
      #pth-quick [hidden] {display:none!important}
    </style>
    <div class="qbar"><div class="qinner">
      <div class="qrow"><span class="qbrand" role="heading" aria-level="1">Para Tu Hogar</span><button type="button" data-full>Tienda completa</button></div>
      <input type="search" autocomplete="off" aria-label="Buscar productos" placeholder="Buscar productos o categorías">
    </div></div>
    <div class="qnotice" role="status" hidden></div>
    <div class="qinner qbody"><p class="qstatus" role="status">Consultando productos…</p>
      <div class="qgrid"></div><button type="button" class="qmore" hidden>Ver más productos</button>
    </div>`;
  const search = box.querySelector('input');
  const status = box.querySelector('.qstatus');
  const notice = box.querySelector('.qnotice');
  const grid = box.querySelector('.qgrid');
  const more = box.querySelector('.qmore');
  search.value = params.get('catalog_q') || '';
  let items = [], count = 16, cached = false, selected = null, done = false;
  let savedTime = "";
  let timer, slow = false, partial = '', displayed = '';
  function close() {
    done = true;
    clearTimeout(timer);
    root.removeEventListener('storage', changed);
    doc.documentElement.removeAttribute('data-pth-quick');
    root.PTHMiniPhotos.stop(grid);
    box.remove();
  }
  function current() {
    try { return !done && root.PTHQuickEligible() && currentRef() === owner; }
    catch (_) { return false; }
  }
  function changed() { if (!current()) close(); }
  function request(product) {
    if (!current()) return close();
    if (slow) {
      notice.hidden = false;
      notice.scrollIntoView({block:'nearest'});
      return;
    }
    selected = product ? {id:product.id, nombre:product.nombre, precio:product.precio} : null;
    notice.replaceChildren();
    const line = (tag, text) => {
      const element = doc.createElement(tag);
      element.textContent = text;
      notice.append(element);
      return element;
    };
    if (product) {
      line('b',product.nombre);
      line('p',[product.categoria, product.garantia && (/^(0(\s*d[ií]as?)?|sin garant[ií]a)$/i.test(product.garantia.trim())?'Sin garantía':'Garantía de '+product.garantia), product.mensajeria].filter(Boolean).join(' · '));
      line('p','Comprobando precio y disponibilidad para abrir la ficha…');
    } else {
      line('b','Preparando la tienda completa…');
      line('p','Puedes seguir buscando mientras se cargan el carrito y las demás opciones.');
    }
    line('button','Seguir buscando').onclick = () => {
      selected = null;
      notice.hidden = true;
      search.focus({preventScroll:true});
    };
    notice.hidden = false;
  }
  function render() {
    const matches = items.filter(api.PTHCatalogSearch.match(search.value));
    more.hidden = count >= matches.length;
    const summary = matches.length ? matches.length+' productos' : 'Sin resultados';
    status.textContent = (cached ? 'Copia guardada · Comprobando precios y existencias · ' + savedTime : 'Ahorro de datos') +
      ' · ' + (partial || summary);
    box.toggleAttribute('data-confirmed',!cached);
    // Keep already decoded pictures and focus when only the total changes.
    const page = matches.slice(0,count);
    const signature = JSON.stringify([cached,page]);
    if (displayed === signature) return;
    displayed = signature;
    const fragment = doc.createDocumentFragment();
    for (const p of page) {
      const row = doc.createElement('article');
      if (p.thumbnail) {
        const photo = doc.createElement('div');
        photo.className = 'qphoto';
        photo.dataset.photoUrl = p.thumbnail;
        row.append(photo);
      }
      const state = doc.createElement('small');
      state.textContent = cached ? 'Por confirmar' : 'Disponible';
      const title = doc.createElement('h2');
      // Preserve the active seller and any pending verification in the normal detail flow.
      title.textContent = p.nombre;
      if (!owner && !cached) {
        const slug = p.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90);
        if (slug) {
          const link = doc.createElement('a');
          link.href = '/producto/'+slug+'/';
          link.textContent = p.nombre;
          link.style.color = 'inherit';
          link.onclick = event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            request(p);
          };
          title.replaceChildren(link);
        }
      }
      const price = doc.createElement('strong');
      price.textContent = '$'+p.precio+' USD';
      const button = doc.createElement('button');
      button.type = 'button';
      button.textContent = 'Ver detalles';
      button.setAttribute('aria-label','Ver detalles de '+p.nombre);
      button.onclick = () => request(p);
      row.append(state,title,price,button);
      fragment.append(row);
    }
    grid.replaceChildren(fragment);
    // Start the first row without waiting for an intersection callback.
    root.PTHMiniPhotos.watch(grid,2);
  }
  function show(products, fromCache) {
    if (!current()) return close();
    cached = fromCache;
    items = products.filter(p => String(p.disponible).trim().toUpperCase() === 'SI')
      .sort(root.PTHMiniPhotos.order);
    render();
  }
  // No base price or cached public rows may flash on a referral. Only the
  // public columns required to locate the pricing owner are requested.
  async function resolvePrices(name) {
    if (!name) return null;
    const find = (field,value) => api.PTHPublicCatalog.lookup('gestores','id,nombre,parent_id',field,value);
    const agents = await find(ref.uuid(name) ? 'id' : 'nombre',name);
    if (!agents.length || new Set(agents.map(a => a.parent_id || null)).size > 1) throw Error('Unresolved referral');
    const agent = agents[0];
    const parent = agent.parent_id ? (await find('id',agent.parent_id))[0] : agent;
    if (!parent?.nombre) throw Error('Missing pricing owner');
    const prices = await api.PTHPublicCatalog.lookup('precios_personalizados',
      'producto_id,nuevo_precio,visible_subgestor','gestor',parent.nombre);
    return {child:Boolean(agent.parent_id), prices:new Map(prices.map(p => [p.producto_id,p]))};
  }
  function present(rows, policy) {
    const products = api.PTHLowConnectivity.publicProducts(rows);
    if (!current()) return close();
    // The full storefront refreshes the offline copy. Never replace it with
    // these partial columns or with personalized prices.
    const visible = [];
    for (const p of products) {
      const custom = policy?.prices.get(p.id);
      if (policy?.child && custom?.visible_subgestor === false) continue;
      const price = parseFloat(custom?.nuevo_precio);
      if (p.precio_flexible === 'SI' && Number.isFinite(price) && price >= p.precio) p.precio = price;
      visible.push(p);
    }
    show(visible,false);
  }
  async function load() {
    const copy = !owner && storage.readPublic();
    if (copy && !copy.stale && copy.products.length) {
      savedTime = 'Guardada el '+new Date(copy.savedAt).toLocaleString('es',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
      show(copy.products,true);
    }
    const initial = root.PTHQuickProducts;
    delete root.PTHQuickProducts;
    const [rows, policy] = await Promise.all([initial,resolvePrices(owner)]);
    if (!current()) return close();
    if (rows && (params.get('catalog_q') || rows.length !== 16)) return present(rows,policy);
    // Start with the newest items. Refresh the whole list so a concurrent
    // inventory change cannot introduce missing or duplicated products.
    if (rows) {
      partial = 'Cargando más productos…';
      present(rows,policy);
    }
    if (!current()) return close();
    const all = await api.PTHPublicCatalog.available();
    partial = '';
    present(all,policy);
  }
  search.oninput = () => { count=16; selected=null; if(!slow) notice.hidden=true; if(items.length || partial)render(); };
  more.onclick = () => { count+=16; render(); };
  box.querySelector('[data-full]').onclick = () => request(null);
  root.addEventListener('storage',changed);
  root.PTHQuick = {
    close,
    finish() {
      if (!current()) { close(); return null; }
      const view = {search:search.value, focus:doc.activeElement === search, selected, count, scroll:root.scrollY};
      close();
      return view;
    }
  };
  (doc.body || doc.documentElement).append(box);
  doc.documentElement.setAttribute('data-pth-quick','');
  timer = setTimeout(() => {
    slow = true;
    selected = null;
    notice.hidden = false;
    notice.textContent = 'La conexión está tardando. ';
    const retry = doc.createElement('button');
    retry.textContent = 'Reintentar';
    retry.onclick = () => root.location.reload();
    notice.append(retry);
  }, 25000);
  load().catch(() => {
    if (done) return;
    if (partial) partial = 'Catálogo parcial · Esperando conexión';
    status.textContent = partial || 'Comprobando el catálogo con la tienda…';
  });
})(globalThis, window);
