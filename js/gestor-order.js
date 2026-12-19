/* Extra controls for authenticated sellers only. The storefront owns stock,
   cart lines, commissions, draft recovery and checkout. Never keep a second cart. */
(function (root) {
    'use strict';
    if (root.PTHGestorOrder) return;
    const byId = id => document.getElementById(id);
    const html = value => escapeDetailText(String(value ?? ''));
    const key = product => String(product.id || product.nombre);
    const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    const star = icon('M12 2l3.1 6.4 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1z');
    const whatsapp = icon('M3 21l1.4-4.6a9.3 9.3 0 1 1 3.3 3.5L3 21zM8 7l1.4 3-1 1c.8 2 2.2 3.4 4.4 4.3l1.1-1.2 3 1.4q.2 2.2-2.5 2.2c-3.5 0-8-4.7-8-8Q6.4 7.5 8 7z');
    let owner, favorites, recent, grid, toolbar, summary, menu, activeProduct, opener, view = 'all';
    const controls = new Map();
    const currentOwner = () => isGestorCatalogMode() ? String(root.currentUserData?.id || offlineStorefront.current()?.owner || '') : '';
    const storageName = suffix => 'pth_content_studio_' + owner + '_' + suffix;
    function read(suffix) {
        try {
            const data = JSON.parse(localStorage.getItem(storageName(suffix)));
            if (Array.isArray(data)) return data.map(String);
        } catch (_) {}
        return [];
    }
    function write(suffix, ids) {
        if (!owner || owner !== currentOwner()) return;
        try { localStorage.setItem(storageName(suffix), JSON.stringify([...ids])); } catch (_) {}
    }
    function reset() { view = 'all'; }
    function bind(next) {
        if (owner === next) return;
        owner = next;
        reset();
        menu.close();
        menu.querySelector('h2').textContent = '';
        menu.querySelector('a').removeAttribute('href');
        activeProduct = null;
        summary.hidden = true;
        favorites = new Set(owner ? read('favorites') : []);
        recent = owner ? read('recent').slice(0, 50) : [];
    }
    function prepare(list, seller) {
        controls.clear();
        bind(seller ? currentOwner() : '');
        byId('sec-catalogo').classList.toggle('qo-active', seller);
        if (!seller) return list;
        toolbar.querySelectorAll('[data-collection]').forEach(button =>
            button.setAttribute('aria-pressed', String(button.dataset.collection === view)));
        if (view === 'favorites') list = list.filter(p => favorites.has(key(p)));
        if (view === 'recent') {
            const rank = new Map(recent.map((id,i) => [id,i]));
            list = list.filter(p => rank.has(key(p))).sort((a,b) => rank.get(key(a))-rank.get(key(b)));
        }
        if (!list.length) sync();
        return list;
    }
    function card(p, name, price, review, unavailable) {
        const id = key(p), url = html(getPermanentProductUrl(p));
        controls.set(id, p);
        const gain = offlineStorefront.usingCopy() ? 'Disponible al conectar' : '$' + (Number(p.comision) || 0);
        const warranty = p.garantia || 'Garantía por confirmar';
        const delivery = String(p.mensajeria || 'Mensajería por confirmar').replace(/^Mensajer[ií]a por costo adicional$/i,'Envío con costo extra');
        return `<article class="qo-card" data-equipment="${html(id)}">
            <a class="qo-photo" href="${url}" data-qa="detail" aria-label="Ampliar ${name}">
                ${root.PTHProductImages.render(fixDriveUrl(p.thumbnail), p.nombre, 'h-full w-full object-contain', 'list')}
                ${icon('M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5')}
            </a>
            <div class="qo-info">
                <div class="qo-tags">${getCatalogProductBadges(p).replace('Precio flexible','Flexible')}</div>
                <button class="qo-fav" data-qa="favorite" type="button" aria-pressed="${favorites.has(id)}" aria-label="Favorito · ${name}">${star}</button>
                <h3>${name}</h3>
                <p class="qo-category">${html(p.categoria)}</p>
                <div class="qo-price">${html(price).replace(/ USD$/, ' <small>USD</small>')}</div>
                <p class="qo-gain">${icon('M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3')}Tu ganancia <b>${gain}</b></p>
            </div>
            <div class="qo-meta"><span>${icon('M3 5l9-3 9 3v6q-1 7-9 11-8-4-9-11zM8 11l3 3 5-6')}${html(warranty)}</span>
                <span>${icon('M2 17V5h12v12H8m-6 0h2M14 9h5l3 5v3h-2m-4 0h-2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0')}${html(delivery)}</span></div>
            <div class="qo-actions">
                <button type="button" data-qa="add" ${unavailable?'disabled':''} aria-label="Añadir al pedido · ${name}">${unavailable?'No disponible':'+ Añadir al pedido'}</button>
                <div class="qo-step" hidden>
                    <button type="button" data-qa="minus" aria-label="Quitar una unidad de ${name}">−</button>
                    <span><b></b> en pedido</span>
                    <button type="button" data-qa="plus" aria-label="Añadir una unidad de ${name}">+</button>
                </div>
                <button type="button" data-qa="share" aria-label="Compartir ${name} por WhatsApp">${whatsapp}WhatsApp</button>
                <button type="button" data-qa="more" aria-haspopup="dialog" aria-label="Más opciones de ${name}">•••</button>
            </div>
            <div class="qo-details"><span>${html(review)}</span><a data-qa="detail" href="${url}">Ver información completa</a></div>
        </article>`;
    }

    function sync() {
        if (!isGestorCatalogMode() || owner !== currentOwner()) { summary.hidden = true; return; }
        const lines = new Map(cart.map(line => [key(line),line]));
        const units = cart.reduce((sum,line) => sum + Number(line.qty),0);
        const subtotal = cart.reduce((sum,line) => sum + line.qty * line.precio_venta,0);
        summary.hidden = !units;
        if (units) {
            summary.querySelector('small').textContent = 'Subtotal · ' + units + (units===1?' unidad':' unidades');
            summary.querySelector('strong').textContent = '$'+Number(subtotal.toFixed(2)).toLocaleString('en-US')+' USD';
        }
        grid.querySelectorAll('.qo-card').forEach(row => {
            const qty = lines.get(row.dataset.equipment)?.qty || 0;
            if (row.dataset.qty === String(qty)) return;
            row.dataset.qty = qty;
            row.querySelector('[data-qa=add]').hidden = !!qty;
            row.querySelector('.qo-step').hidden = !qty;
            row.querySelector('.qo-step b').textContent = qty;
        });
    }

    function change(p, action) {
        if (!isProductCurrentlyAvailable(p)) return;
        bindNewCartAccount();
        const index = cart.findIndex(line => key(line) === key(p));
        if (index < 0 && cart.some(line => line.nombre === p.nombre)) {
            alert('Ya hay otro equipo con ese nombre en el pedido. Comprueba la referencia antes de añadirlo.');
            return;
        }
        if (index < 0 && action !== 'add') return;
        const before = index < 0 ? 0 : cart[index].qty;
        if (index < 0) {
            // addItemToCart also enforces the wholesale and pending-order locks.
            selectedProduct = p;
            addItemToCart(false, true);
        } else {
            changeQty(index, action === 'minus' ? -1 : 1, true);
        }
        if (!before && cart.some(line => key(line) === key(p))) {
            recent = [key(p), ...recent.filter(id => id !== key(p))].slice(0, 50);
            write('recent', recent);
        }
    }
    function toggleFavorite(p, button) {
        const id = key(p);
        if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
        write('favorites', favorites);
        button.setAttribute('aria-pressed', String(favorites.has(id)));
        if (view === 'favorites') applySort();
    }
    function showOptions(p, button) {
        activeProduct = p;
        opener = button;
        menu.querySelector('h2').textContent = p.nombre;
        menu.querySelector('a').href = '/studio.html?q='+encodeURIComponent(p.nombre);
        menu.showModal();
    }
    async function runOption(event) {
        const action = event.target.closest('button')?.dataset.option;
        if (!action) return;
        const p = activeProduct;
        menu.close();
        if (action === 'close' || !p || currentOwner() !== owner || !productosRaw.includes(p)) return;
        if (action === 'detail') return openDetail(p.nombre);
        if (action === 'story') return generateStoryForProduct(p.nombre);
        if (action === 'offer') return copyProductOffer(p.nombre, opener);
        if (action === 'photo') return downloadProductCardImage(p.nombre, opener);
        if (action === 'link') {
            const account = owner, target = opener;
            try {
                const url = await buildProductOfferText(p, true);
                if (account !== currentOwner() || !url) return;
                await navigator.clipboard.writeText(url);
                target.textContent = '✓';
                setTimeout(() => { target.textContent = '•••'; }, 1600);
            } catch (_) { alert('No se pudo copiar el enlace. Comprueba tu conexión y el permiso del portapapeles.'); }
        }
    }
    function start() {
        const center = byId('gestor-command-center');
        grid = byId('productos-container');
        toolbar = document.createElement('div');
        toolbar.className = 'qo-tabs';
        toolbar.innerHTML = `<button type="button" data-collection="all">${icon('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')}Todos</button>
            <button type="button" data-collection="favorites">${star}Favoritos</button>
            <button type="button" data-collection="recent">${icon('M3 5v6h6m-6 0a9 9 0 1 1 2 7m7-11v5l4 2')}Recientes</button>`;
        center.prepend(toolbar);
        const tools = document.createElement('button');
        tools.type = 'button';
        tools.className = 'qo-tools';
        tools.setAttribute('aria-expanded','false');
        tools.innerHTML = icon('M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z') + 'Filtros y herramientas';
        tools.onclick = () => tools.setAttribute('aria-expanded',String(center.classList.toggle('qo-open')));
        center.querySelector('[role=group]').append(tools);
        toolbar.onclick = event => {
            const collection = event.target.closest('button')?.dataset.collection;
            if (!collection) return;
            view = collection;
            renderProducts();
        };
        summary = document.createElement('div');
        summary.id = 'qo-summary';
        summary.hidden = true;
        summary.innerHTML = '<div aria-live="polite" aria-atomic="true"><small></small><strong></strong></div><button type="button">Ver pedido '+icon('M4 12h16m-6-6 6 6-6 6')+'</button>';
        const review = summary.querySelector('button');
        review.dataset.review = '';
        review.onclick = () => { if (currentOwner() === owner && cart.length) toggleCartModal(true); };
        const find = document.createElement('button');
        find.type = 'button';
        find.setAttribute('aria-label','Buscar otro equipo');
        find.title = 'Buscar otro equipo';
        find.innerHTML = icon('M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0');
        find.onclick = () => {
            const search = byId('search-bar');
            search.focus({preventScroll:true});
            search.select();
            root.scrollTo({top:0,behavior:'instant'});
        };
        review.before(find);
        byId('sec-catalogo').append(summary);
        menu = document.createElement('dialog');
        menu.id = 'qo-menu';
        menu.setAttribute('aria-labelledby','qo-product');
        menu.innerHTML = `<header><h2 id="qo-product"></h2><button type="button" data-option="close" aria-label="Cerrar">×</button></header>
            <a>${icon('M9 4q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8M19 2v6m-3-3h6')}Crear tarjeta en Magic Studio</a>
            <button type="button" data-option="offer">${icon('M7 3h13v14H7zM4 7H2v14h13v-1')}Copiar oferta</button>
            <button type="button" data-option="link">${icon('M10 14l4-4M8 10l-4 4a5 5 0 0 0 7 7l4-4M9 7l4-4a5 5 0 0 1 7 7l-4 4')}Copiar enlace de afiliado</button>
            <button type="button" data-option="story">${icon('M6 2h12v20H6zM11 19h2')}Crear historia rápida</button>
            <button type="button" data-option="photo">${icon('M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5')}Descargar foto</button>
            <button type="button" data-option="detail">${icon('M12 3a9 9 0 1 0 .01 0M12 11v6m0-10v.3')}Ver detalles del producto</button>`;
        document.body.append(menu);
        menu.onclick = event => {
            if (event.target === menu) {
                const rect = menu.getBoundingClientRect();
                if (event.clientY < rect.top || event.clientY > rect.bottom || event.clientX < rect.left || event.clientX > rect.right) menu.close();
                return;
            }
            runOption(event);
        };
        grid.addEventListener('click',event => {
            const button = event.target.closest('[data-qa]');
            if (!button || owner !== currentOwner() || !isGestorCatalogMode()) return;
            const p = controls.get(button.closest('.qo-card')?.dataset.equipment);
            if (!p || !productosRaw.includes(p)) return;
            const action = button.dataset.qa;
            if (action === 'detail') return openProductCard(event,p.nombre);
            if (action === 'favorite') return toggleFavorite(p,button);
            if (action === 'share') return shareProductWhatsApp(p.nombre);
            if (action === 'more') return showOptions(p,button);
            change(p,action);
        });
        new MutationObserver(sync).observe(byId('cart-count'),{childList:true,subtree:true,characterData:true});
        root.addEventListener('pth:session-changed', () => bind(currentOwner()));
        root.PTHGestorOrder.ready = true;
    }
    root.PTHGestorOrder = {start, prepare, card, sync, reset};
})(window);
