// A remembered seller may start a new cart while the full store downloads.
// The normal checkout remains the only place to enter customer data or submit.
(function (root) {
  'use strict';
  const auth = root.PTHSecureData;
  const token = auth.token();
  if (!token || navigator.onLine === false) return;
  const session = auth.restore().then(profile => ({profile}), error => ({error}));
  const drafts = root.PTHLowConnectivity.create(localStorage);
  const lines = new Map();
  let profile, grid, search, panel, timer, photoTimer, revision, closed = false, checkout = false;
  const adminRoles = ['admin','administrador','superadmin','logistica'];
  function current() {
    if (closed || !profile || token !== auth.token() || profile.id !== auth.accountId()
        || auth.expiresAt() <= Date.now() || profile.estado !== 'activo' || profile.activo === false) return false;
    const role = String(profile.rol).toLowerCase();
    if (!profile.parent_id && adminRoles.includes(role) && localStorage.getItem('pth_work_view:'+profile.id) !== 'gestor') return false;
    return (profile.parent_id || role === 'gestor' || adminRoles.includes(role))
      && JSON.parse(localStorage.getItem('pth_session'))?.data?.id === profile.id;
  }
  function close() {
    closed = true;
    clearTimeout(timer);
    clearTimeout(photoTimer);
    root.removeEventListener('storage', check);
    root.removeEventListener('pth:session-changed', check);
    root.removeEventListener('pageshow', check);
    if (grid) root.PTHMiniPhotos.stop(grid);
    panel?.remove();
    document.documentElement.removeAttribute('data-sales-start');
    lines.clear();
    delete root.PTHSalesStart;
  }
  function check() {
    try { if (current()) return true; } catch (_) {}
    close();
    return false;
  }
  function unchanged() {
    return drafts.readDraft(profile.id)?.intentId === revision && !drafts.wasSent(profile.id,revision);
  }
  root.PTHSalesStart = {
    session, close,
    hasItems: () => lines.size > 0,
    take() {
      try {
        if (!panel || !check() || !unchanged()) return null;
        return {search:search.value, focus:document.activeElement===search, checkout, revision,
          lines:Array.from(lines.values())};
      } finally { close(); }
    }
  };
  const wholesale = p => /MAYORISTA|B2B|MIPYME/i.test(p.categoria || '');
  const money = n => '$'+Number(n.toFixed(2))+' USD';
  async function open() {
    ({profile} = await session);
    if (!profile || !check() || root.PTHStoreReady || !profile.nombre) return;
    const owner = profile.parent_id ? profile.parent_nombre : profile.nombre;
    // Never overwrite an existing draft. The full store owns its recovery.
    if (!owner || drafts.readDraft(profile.id)) return;
    root.addEventListener('storage',check);
    root.addEventListener('pth:session-changed',check);
    root.addEventListener('pageshow',check);
    const client = auth.install({from(){},rpc(){}});
    const {dates}=root.PTHStockDates.read(profile.id);
    const withRestocks=Object.keys(dates).length>0;
    const [stock, pricing] = await Promise.all([
      client.from('productos').select('id,nombre,precio,comision,precio_flexible,disponible,categoria,thumbnail'+(withRestocks?',created_at':''))
        .eq('disponible','SI').order('created_at',{ascending:false}).order('nombre',{ascending:true}).forSession(token),
      client.from('precios_personalizados').select('producto_id,nuevo_precio,comision_subgestor,visible_subgestor')
        .eq('gestor',owner).forSession(token)
    ]);
    if (!check() || root.PTHStoreReady || stock.error || pricing.error ||
        !Array.isArray(stock.data) || !Array.isArray(pricing.data) ||
        stock.data.length>=1000 || pricing.data.length>=1000) return;
    const prices = new Map(), conflicts = new Set();
    for (const row of pricing.data) {
      if (prices.has(row.producto_id)) conflicts.add(row.producto_id);
      prices.set(row.producto_id,row);
    }
    const products = [];
    for (const p of stock.data) {
      if (!p.id || !p.nombre || p.disponible!=='SI' || conflicts.has(p.id)) continue;
      const price = prices.get(p.id);
      if (profile.parent_id && price?.visible_subgestor===false) continue;
      const base = Number(p.precio), custom = parseFloat(price?.nuevo_precio);
      const amount = p.precio_flexible==='SI' && custom>=base ? custom : base;
      const gain = profile.parent_id ? Number(price?.comision_subgestor || 0) : Number(p.comision || 0)+(amount-base);
      if (amount>0 && Number.isFinite(amount) && Number.isFinite(gain))
        products.push({...p,amount,gain:Number(gain.toFixed(2))});
    }
    if (!products.length || !unchanged()) return;
    if(withRestocks)root.PTHStockDates.newest(products,dates);
    show(products);
  }
  function show(products) {
    panel=document.createElement('section');
    panel.id='pth-sales-start';
    panel.setAttribute('aria-label','Catálogo de ventas');
    panel.innerHTML=`
      <style>
        html[data-sales-start] body>:not(#pth-sales-start){display:none!important}
        html[data-sales-start],html[data-sales-start] body{margin:0;background:#f5f8fc}
        #pth-sales-start{color:#112846;background:#f5f8fc;font:15px/1.35 system-ui,sans-serif;min-height:100vh}
        #pth-sales-start *{box-sizing:border-box}
        #pth-sales-start [hidden]{display:none!important}
        #pth-sales-start .ss-head{background:#1a4789;color:white;padding:12px 16px;position:sticky;top:0;z-index:2}
        #pth-sales-start .ss-inner{max-width:1050px;margin:auto}
        #pth-sales-start .ss-row{display:flex;justify-content:space-between;align-items:center;gap:10px}
        #pth-sales-start b{font-size:21px;letter-spacing:-.7px}
        #pth-sales-start input,#pth-sales-start button{font:inherit;color:#143c71;border:none;border-radius:10px;min-height:44px;background:white;width:100%}
        #pth-sales-start input{padding:10px 14px;font-size:16px;margin-top:10px}
        #pth-sales-start button{cursor:pointer;font-size:14px;font-weight:700;padding:8px;background:#1a4789;color:white}
        #pth-sales-start button:focus-visible,#pth-sales-start input:focus-visible{outline:3px solid #efb017;outline-offset:1px}
        #pth-sales-start button[data-checkout]{width:auto;padding:0 14px;background:#ffe069;color:#12345f}
        #pth-sales-start .ss-main{padding:14px}
        #pth-sales-start .ss-info{color:#48617d;font-size:13px;margin:0 0 10px}
        #pth-sales-start .ss-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        @media(min-width:720px){#pth-sales-start .ss-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
        #pth-sales-start article{display:flex;flex-direction:column;gap:7px;background:white;border:1px solid #dce6f1;border-radius:15px;padding:12px;overflow-wrap:anywhere}
        #pth-sales-start .ss-photo{height:92px;width:100%;overflow:hidden}
        #pth-sales-start h3{font:700 15px/1.3 system-ui;margin:0 0 auto}
        #pth-sales-start strong{font-size:18px;color:#174784}
        #pth-sales-start small{color:#047353;font-size:13px;font-weight:650}
        #pth-sales-start .ss-minus{background:#e7eff9;color:#174784;max-width:44px;font-size:18px}
        #pth-sales-start [data-more]{background:#e3ecf8;color:#18447b;margin-top:12px}
      </style>
      <div class="ss-head"><div class="ss-inner">
        <div class="ss-row"><b>paratuhogar</b><button type="button" data-checkout>Pedido · <span data-count>0</span></button></div>
        <input type="search" aria-label="Buscar productos" placeholder="Buscar producto o categoría" autocomplete="off">
      </div></div>
      <div class="ss-inner ss-main">
        <p class="ss-info" role="status"></p>
        <div class="ss-grid"></div>
        <button type="button" data-more>Ver más productos</button>
      </div>`;
    grid=panel.querySelector('.ss-grid');
    search=panel.querySelector('input');
    const more=panel.querySelector('[data-more]'), status=panel.querySelector('[role=status]');
    let limit=16;
    const summary=()=> {
      let count=0,total=0;
      for(const item of lines.values()){count+=item.qty;total+=item.qty*item.amount;}
      panel.querySelector('[data-count]').textContent=String(count);
      if(!count)checkout=false;
      status.textContent=count ? 'Subtotal '+money(total)+' · '+(checkout?'Abriendo el formulario…':'Pulsa Pedido para continuar')
        : products.length+' disponibles · Puedes empezar tu pedido';
    };
    function change(p,delta,controls) {
      if (!check()) return;
      if (!unchanged()) {status.textContent='Tu carrito cambió en otra pestaña. Espera a que abra la tienda.';return;}
      const first=lines.values().next().value;
      if (first && wholesale(first)!==wholesale(p)) {status.textContent='Separa los productos mayoristas en otro pedido.';return;}
      const qty=(lines.get(p.id)?.qty||0)+delta;
      if (qty<0 || qty>10000 || (!lines.has(p.id) && lines.size>=100)) {
        status.textContent='Alcanzaste el límite del carrito.';return;
      }
      if (qty) lines.set(p.id,{id:p.id,qty,amount:p.amount,gain:p.gain,categoria:p.categoria});
      else lines.delete(p.id);
      const saved=drafts.saveDraft(profile.id,Array.from(lines.values()));
      revision=drafts.readDraft(profile.id)?.intentId;
      controls(qty);
      summary();
      if(!saved)status.textContent+=' · Mantén abierta esta pestaña.';
    }
    function render(){
      if(!check())return;
      const q=search.value.trim().toLowerCase();
      const results=products.filter(p=>(p.nombre+' '+(p.categoria||'')).toLowerCase().includes(q));
      const fragment=document.createDocumentFragment();
      if(!results.length)fragment.append('No encontramos ese producto.');
      for(const p of results.slice(0,limit)) {
        const row=document.createElement('article');
        const put=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;row.append(el);return el;};
        if(p.thumbnail)put('div','','qphoto ss-photo').dataset.photoUrl=p.thumbnail;
        put('h3',p.nombre);put('strong',money(p.amount));put('small','Ganas '+money(p.gain));
        const controls=put('div','','ss-row');
        const minus=document.createElement('button'), add=document.createElement('button');
        minus.type=add.type='button';minus.textContent='−';minus.className='ss-minus';
        minus.setAttribute('aria-label','Quitar una unidad de '+p.nombre);
        add.setAttribute('data-add','');add.setAttribute('aria-label','Añadir '+p.nombre+' al pedido');
        const update=qty=>{minus.hidden=!qty;add.textContent=qty?'Añadir · '+qty:'Añadir al pedido';};
        update(lines.get(p.id)?.qty||0);
        minus.onclick=()=>change(p,-1,update);add.onclick=()=>change(p,1,update);
        controls.append(minus,add);fragment.append(row);
      }
      grid.replaceChildren(fragment);
      more.hidden=limit>=results.length;
      // Filter text immediately. Avoid fetching batches for half-typed
      // searches or a catalogue already handing the cart to checkout.
      clearTimeout(photoTimer);
      if (q && document.documentElement.hasAttribute('data-pth-light')) {
        root.PTHMiniPhotos.stop(grid);
        photoTimer=setTimeout(()=>{if(!closed)root.PTHMiniPhotos.watch(grid,2);},160);
      } else root.PTHMiniPhotos.watch(grid,2);
    }
    search.oninput=()=>{limit=16;render();};
    more.onclick=()=>{limit+=16;render();};
    panel.querySelector('[data-checkout]').onclick=()=>{
      if (!check()) return;
      if (!lines.size) {status.textContent='Añade un producto para empezar.';return;}
      checkout=true;summary();
      clearTimeout(photoTimer);
      root.PTHMiniPhotos.stop(grid);
    };
    (document.body||document.documentElement).append(panel);
    document.documentElement.setAttribute('data-sales-start','');
    summary();render();
    timer=setTimeout(()=>{
      status.textContent='El formulario está tardando. Puedes seguir buscando.';
      const retry=document.createElement('button');
      retry.type='button';retry.textContent='Reintentar conexión';retry.onclick=()=>location.reload();
      status.after(retry);
    },30000);
  }
  open().catch(()=>{ if(!panel) return; close(); });
})(window);
