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
    let stock = {dates:{}}, stockVersion, request = 0;
    function refreshRestocks() {
        const revision = catalogLastSyncAt, scope = owner;
        if (!scope || stockVersion === revision || offlineStorefront.usingCopy()) return;
        stockVersion = revision;
        if (revision && stock.revision === revision) return;
        const generation = ++request;
        const current = () => generation === request && scope === currentOwner() && revision === catalogLastSyncAt;
        // Start after the first render. Neither browsing nor submitting waits for
        // the history. Keep manual sorting, selection and the current page intact.
        requestAnimationFrame(async () => {
            try {
                const dates = Object.create(null);
                const ids = new Set(productosRaw.map(key));
                for (let offset = 0; current(); offset += 500) {
                    const query = supabaseClient.from('inventario_eventos')
                        .select('producto_id,ocurrido_en')
                        .eq('tipo','reposicion').eq('confiable',true)
                        .order('ocurrido_en',{ascending:false}).order('id',{ascending:false});
                    const {data,error} = await (offset ? query.range(offset,offset+499) : query.limit(500));
                    if (error || !current() || !Array.isArray(data)) return;
                    for (const row of data) {
                        const id = String(row.producto_id), at = Date.parse(row.ocurrido_en);
                        if (ids.has(id) && at > (dates[id] || 0)) dates[id] = at;
                    }
                    if (data.length < 500 || Object.keys(dates).length === ids.size) break;
                }
                if (!current()) return;
                const changed = [...ids].some(id => dates[id] !== stock.dates[id]);
                stock = {revision,dates};
                try { localStorage.setItem(root.PTHStockDates.storageKey(scope), JSON.stringify(stock)); } catch {}
                if (changed && settings().sort === 'nuevo' && !grid.contains(document.activeElement)) applySort();
            } catch { /* Keep creation dates and any previously confirmed restocks. */ }
        });
    }
    function reset() { view = 'all'; }
    function bind(next) {
        if (owner === next) return;
        owner = next;
        request++;
        stockVersion = undefined;
        stock = owner ? root.PTHStockDates.read(owner) : {dates:{}};
        reset();
        menu.close();
        sheet.close();
        menu.querySelector('h2').textContent = '';
        menu.querySelector('a').removeAttribute('href');
        activeProduct = null;
        summary.hidden = true;
        favorites = new Set(owner ? read('favorites') : []);
        recent = owner ? read('recent').slice(0, 50) : [];
    }
    const paths = {
        search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
        grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
        recent: 'M3 5v6h6m-6 0a9 9 0 1 1 2 7m7-11v5l4 2',
        down: 'M6 9l6 6 6-6',
        right: 'M9 6l6 6-6 6',
        check: 'M5 12l4 4L19 6',
        close: 'M6 6l12 12M18 6L6 18',
        refs: 'M4 4h7l2 3h8v13H3V4zM7 12h10m-10 4h6',
        eye: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
        hide: 'M3 3l18 18M5 7l-3 5q5 8 13 6m5-3 2-3q-4-7-12-6',
        filter: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
        sort: 'M6 20V4M2 8l4-4 4 4m8-4v16m-4-4 4 4 4-4',
        spark: 'M9 4q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8M19 2v6m-3-3h6m-2 11v5m-2.5-2.5h5',
        bell: 'M5 14V9a7 7 0 0 1 14 0v5l2 4H3zM10 21q2 2 4 0',
        more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
        lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
        shield: 'M3 5l9-3 9 3v6q-1 7-9 11-8-4-9-11zM8 11l3 3 5-6',
        list: 'M3 6h.2M8 6h13M3 12h.2M8 12h13M3 18h.2M8 18h13',
        photo: 'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M17 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
        flash: 'M14 2 4 14h7l-1 8 10-12h-7z',
        msg: 'M4 3h16v15H9l-5 4zM8 8h8m-8 5h6',
        file: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 5h6',
        stats: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
        tools: 'M14 4a6 6 0 0 0-4 7l-7 7 3 3 7-7a6 6 0 0 0 7-8l-4 4-3-3 3-4z',
        moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
        sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
        wifi: 'M2 8q10-9 20 0M5 12q7-6 14 0m-11 4q4-3 8 0m-4 4h.1'
    };
    const glyph = name => icon(paths[name]);
    const sorts = {defecto:'Relevancia', comision_desc:'Mayor ganancia', precio_asc:'Menor precio', nuevo:'Nuevos y reactivados'};
    const smallScreen = root.matchMedia('(max-width:767px)');
    const section = byId('sec-catalogo');
    let sheet, nav, searchHome, searchPlaceholder, shortcuts, more, draft, mobile = false;
    const equipment = n => n + (n === 1 ? ' equipo' : ' equipos');
    const categoryName = cat => cat === 'TODOS' ? 'Categorías' : cat === 'MUNDO FRIO' ? 'Mundo frío'
        : cat.slice(0,1) + cat.slice(1).toLowerCase().replace(/\bb2b\b/g,'B2B');

    function collection(list, sort) {
        if (view === 'favorites') return list.filter(p => favorites.has(key(p)));
        if (view !== 'recent') return list;
        const rank = new Map(recent.map((id,i) => [id,i]));
        const selected = list.filter(p => rank.has(key(p)));
        if (sort === 'defecto' || sort === 'nuevo') selected.sort((a,b) => rank.get(key(a))-rank.get(key(b)));
        return selected;
    }
    function settings() {
        const online = !offlineStorefront.usingCopy();
        const sort = byId('sort-selector').value;
        return {
            filter:gestorCatalogFilter === 'nuevos' ? 'nuevos' : 'disponibles',
            high:online && (byId('filter-high-comm').checked || gestorCatalogFilter === 'comision'),
            sort:!online && sort === 'comision_desc' ? 'defecto' : sort,
            layout:gestorCatalogView
        };
    }
    function prepare(list, seller) {
        controls.clear();
        bind(seller ? currentOwner() : '');
        section.classList.toggle('qo-active', seller);
        updateLayout();
        if (!seller) return list;
        refreshRestocks();
        const applied = settings();
        if (applied.sort === 'nuevo' && view !== 'recent') root.PTHStockDates.newest(list, stock.dates);
        list = collection(list, applied.sort);
        toolbar.querySelectorAll('[data-collection]').forEach(button =>
            button.setAttribute('aria-pressed', String(button.dataset.collection === view)));
        byId('qo-category').textContent = categoryName(activeCategory);
        const count = Number(applied.high) + Number(applied.filter === 'nuevos');
        byId('qo-filter-count').textContent = count || '';
        byId('qo-sort').textContent = sorts[applied.sort];
        byId('qo-total').textContent = equipment(list.length) + (list.length === 1 ? ' disponible' : ' disponibles');
        byId('qo-chips').innerHTML = (applied.filter === 'nuevos' ? chip('news','Nuevos · 7 días') : '')
            + (applied.high ? chip('high','Ganancia > $10') : '');
        if (sheet.open && draft) {
            if (offlineStorefront.usingCopy() !== sheet.querySelector('[name=high]').disabled) filters();
            else preview();
        }
        if (!list.length) sync();
        return list;
    }
    function chip(field, label) {
        return `<button type="button" data-clear="${field}" aria-label="Quitar filtro ${label}">${label}${glyph('close')}</button>`;
    }
    function apply(next) {
        gestorCatalogFilter = next.filter;
        byId('filter-high-comm').checked = next.high && !offlineStorefront.usingCopy();
        byId('sort-selector').value = offlineStorefront.usingCopy() && next.sort === 'comision_desc' ? 'defecto' : next.sort;
        catalogVisibleCount = CATALOG_PAGE_SIZE;
        setGestorCatalogView(next.layout);
        firstResults();
    }
    function firstResults() {
        if (!mobile) return;
        const offset = byId('qo-results').getBoundingClientRect().top - toolbar.offsetHeight;
        if (offset < 0) root.scrollBy({top:offset,behavior:'instant'});
    }
    function preview() {
        const count = collection(getFilteredCatalogProducts(draft)).length;
        byId('qo-apply').textContent = 'Ver ' + equipment(count);
    }
    function showSheet(title, body, footer = '') {
        if (!footer) draft = null;
        sheet.innerHTML = `<header><h2 id="qo-title">${html(title)}</h2><button type="button" aria-label="Cerrar" data-close>${glyph('close')}</button></header>
            <div class="qo-body">${body}</div>${footer}`;
        if (!sheet.open) sheet.showModal();
    }
    function filters(next = settings()) {
        draft = next;
        const offline = offlineStorefront.usingCopy();
        const choice = (field,value,label,disabled=false) => `<button type="button" data-field="${field}" data-value="${value}" aria-pressed="${draft[field] === value}" ${disabled?'disabled':''}>${label}${field === 'sort' ? glyph('check') : ''}</button>`;
        showSheet('Filtros', `
            <label>Nuevos en los últimos 7 días<input type="checkbox" role="switch" name="news" ${draft.filter === 'nuevos'?'checked':''}></label>
            <label>Ganancia mayor de $10<input type="checkbox" role="switch" name="high" ${draft.high?'checked':''} ${offline?'disabled':''}></label>
            ${offline ? '<p>Conéctate para filtrar y ordenar por ganancia.</p>' : ''}
            <h3>Ordenar por</h3>
            <div class="qo-sorts">${Object.entries(sorts).map(([value,label])=> choice('sort',value,label,offline && value==='comision_desc')).join('')}</div>
            <h3>Vista del catálogo</h3>
            <div class="qo-pair">${choice('layout','grid',glyph('grid')+'Tarjetas')}${choice('layout','list',glyph('list')+'Lista')}</div>`,
            '<footer><button type="button" data-reset>Limpiar</button><button type="button" id="qo-apply" aria-live="polite">Ver equipos</button></footer>');
        preview();
    }
    function categories() {
        const counts = new Map([['TODOS',0]]);
        for (const btn of byId('category-list').querySelectorAll('[data-category]')) counts.set(btn.dataset.category,0);
        const matches = collection(getFilteredCatalogProducts({categoryFilter:'TODOS'}));
        counts.set('TODOS',matches.length);
        for (const product of matches) {
            const cat = String(product.categoria || '').trim().toUpperCase() || 'VARIOS';
            counts.set(cat,(counts.get(cat)||0)+1);
        }
        showSheet('Categorías', [...counts]
            .map(([cat,n])=>`<button type="button" class="qo-row" data-category="${html(cat)}" aria-pressed="${cat===activeCategory}">${cat==='TODOS'?'Todas las categorías':html(categoryName(cat))}<span>${n}</span></button>`).join(''));
    }

    // Reuse the authorized controls and their handlers, including locked tools.
    const targets = {
        flash:()=>byId('container-flash-btn').querySelector('button'),
        connection:()=>byId('store-header').querySelector('button[onclick*="dashboard"]')
    };
    function available(id) {
        const el = targets[id] ? targets[id]() : byId(id);
        if (!el || el.hidden || el.classList.contains('hidden') || el.style.display === 'none') return null;
        return el;
    }
    function moreOptions() {
        function option(id, name, symbol, short = false) {
            const el = available(id);
            if (!el) return '';
            const locked = el.querySelector('.material-symbols-outlined')?.textContent.trim() === 'lock';
            return `<button type="button" data-target="${id}" class="${short?'':'qo-row'}" ${el.disabled?'disabled':''}>${glyph(locked?'lock':symbol)}${html(name)}${short?'':glyph('right')}</button>`;
        }
        const tools = option('btn-copy-bulk','Crear mensaje','msg',true) + option('flash','Respuesta Flash','flash',true)
            + option('btn-zip-bulk','Pack de fotos','photo',true) + option('btn-pdf-bulk','Catálogo PDF','file',true);
        const management = (mobile ? option('tab-dash','Mi dashboard','stats')
            + option('gestor-services-link',byId('gestor-services-link').textContent.trim().replace(/\s+/g,' '),'tools')
            + option('pth-saved-receipts-link','Reenviar por WhatsApp','refs') : '')
            + option('btn-radar-riesgos','Radar de riesgos','shield')
            + (mobile ? option('work-feedback-link','Problemas y mejoras','msg') : '');
        const dark = document.documentElement.classList.contains('dark');
        const account = mobile ? option('pth-theme',dark?'Modo claro':'Modo nocturno',dark?'sun':'moon')
            + option('connection','Conexión y ahorro de datos','wifi')
            + option('btn-open-gen','Configuración','tools') + option('btn-sales-to-admin','Volver al panel administrativo','shield')
            + option('btn-master-vault','Bóveda','lock') + option('btn-logout','Cerrar sesión','right') : '';
        showSheet('Más opciones', (tools ? `<h3>Difusión · ${activeCategory === 'TODOS'?'Todo el catálogo':html(categoryName(activeCategory))}</h3><div class="qo-pair">${tools}</div>` : '')
            + (management?'<h3>Gestión</h3>'+management:'') + (account?'<h3>Cuenta</h3>'+account:''));
    }
    function handleSheet(event) {
        if (!owner || owner !== currentOwner()) return sheet.close();
        const button = event.target.closest('button');
        if (!button) {
            if (event.target === sheet) {
                const rect = sheet.getBoundingClientRect();
                if (event.clientY < rect.top || event.clientX < rect.left || event.clientX > rect.right || event.clientY > rect.bottom) sheet.close();
            }
            return;
        }
        const {field,value,target,category} = button.dataset;
        if (button.hasAttribute('data-reset')) return filters({filter:'disponibles',high:false,sort:'nuevo',layout:'grid'});
        if (field) {
            draft[field] = value;
            button.parentNode.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
            return;
        }
        sheet.close();
        if (button.id === 'qo-apply') apply(draft);
        if (target) available(target)?.click();
        if (category) { filterByCategory(category); firstResults(); }
    }
    function card(p, name, price, review, unavailable) {
        const id = key(p), url = html(getPermanentProductUrl(p));
        controls.set(id, p);
        const restocked = Number(stock.dates[id]);
        const returned = restocked > (Date.parse(p.created_at || p.fecha) || 0)
            && restocked >= Date.now()-7*86400000 && restocked <= Date.now();
        let badges = getCatalogProductBadges(p).replace('Precio flexible','Flexible');
        if (returned && !unavailable) badges = badges.replace('Disponible','Reactivado').replace(/<span[^>]*>Nuevo<\/span>/,'');
        const gain = offlineStorefront.usingCopy() ? 'Disponible al conectar' : '$' + (Number(p.comision) || 0);
        const warranty = window.PTHCheckoutForm.warrantyLabel(p.garantia);
        const delivery = window.PTHCheckoutForm.pickupOnly(p) ? 'Solo recogida en almacén' : window.PTHCheckoutForm.freeDelivery(p) ? 'Envío ordinario gratis' : String(p.mensajeria || 'Mensajería por confirmar').replace(/^Mensajer[ií]a por costo adicional$/i,'Envío con costo extra');
        return `<article class="qo-card" data-equipment="${html(id)}">
            <a class="qo-photo" href="${url}" data-qa="detail" aria-label="Ampliar ${name}">
                ${root.PTHProductImages.render(fixDriveUrl(p.thumbnail), p.nombre, 'h-full w-full object-contain', 'list')}
                ${icon('M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5')}
            </a>
            <div class="qo-info">
                <div class="qo-tags">${badges}</div>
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
    function restoreScroll() {
        if (!mobile || document.body.style.overflowY !== 'auto') return;
        if (document.body.style.overflowX === 'auto') document.body.style.overflowX = '';
        document.body.style.overflowY = '';
    }
    function updateLayout() {
        const active = section.classList.contains('qo-active') && section.style.display !== 'none'
            && isGestorCatalogMode() && !nav.classList.contains('hidden');
        const compact = active && smallScreen.matches;
        if (!active) { sheet.close(); menu.close(); }
        if (compact === mobile) return;
        mobile = compact;
        restoreScroll();
        sheet.close();
        document.body.classList.toggle('qo-mobile',mobile);
        const input = byId('search-bar');
        const focused = input === document.activeElement;
        const studio = byId('btn-magic-studio'), follow = byId('btn-client-followup');
        if (mobile) {
            searchPlaceholder = input.placeholder;
            input.placeholder = 'Buscar producto o modelo';
            byId('qo-search').append(input);
            nav.append(studio,follow,more);
        } else {
            searchHome.append(input);
            input.placeholder = searchPlaceholder;
            shortcuts.append(studio,follow,more);
        }
        if (focused) input.focus({preventScroll:true});
    }

    function start() {
        grid = byId('productos-container');
        nav = byId('admin-nav');
        shortcuts = section.querySelector('.pth-sales-shortcuts');
        const input = byId('search-bar');
        searchHome = input.parentNode;
        input.addEventListener('input',firstResults);
        byId('store-header').querySelector('.store-brand-search img').insertAdjacentHTML('afterend','<span class="qo-brand">Para Tu Hogar</span>');
        more = document.createElement('button');
        more.type = 'button';
        more.id = 'qo-more';
        more.setAttribute('aria-haspopup','dialog');
        more.innerHTML = glyph('more')+'<span>Más</span>';
        more.onclick = moreOptions;
        shortcuts.append(more);
        const privacy = document.createElement('button');
        privacy.type = 'button';
        privacy.id = 'qo-privacy';
        function balanceVisibility(hide) {
            byId('gestor-balance').classList.toggle('qo-private',hide);
            privacy.setAttribute('aria-label',hide?'Mostrar saldo':'Ocultar saldo');
            privacy.innerHTML = glyph(hide?'hide':'eye');
        }
        balanceVisibility(false);
        privacy.onclick = () => balanceVisibility(!byId('gestor-balance').classList.contains('qo-private'));
        byId('gestor-balance').after(privacy);
        toolbar = document.createElement('div');
        toolbar.id = 'qo-toolbar';
        toolbar.innerHTML = `<div class="qo-tabs">
            <button type="button" data-categories aria-haspopup="dialog"><span id="qo-category">Categorías</span>${glyph('down')}</button>
            <button type="button" data-collection="favorites">${star}Favoritos</button>
            <button type="button" data-collection="recent">${glyph('recent')}Recientes</button></div>
            <div class="qo-search-line"><label id="qo-search">${glyph('search')}</label>
                <button type="button" class="qo-tools" data-filters aria-haspopup="dialog">${glyph('filter')}Filtros<b id="qo-filter-count"></b></button>
            </div>`;
        const result = document.createElement('div');
        result.id = 'qo-results';
        result.innerHTML = `<div id="qo-chips"></div><div><span id="qo-total" role="status"></span>
            <button type="button" data-filters aria-haspopup="dialog">${glyph('sort')}<span id="qo-sort"></span>${glyph('down')}</button></div>`;
        byId('catalog-toolbar-shell').after(toolbar,result);
        if (byId('pth-low-data-panel')) toolbar.before(byId('pth-low-data-panel'));
        sheet = document.createElement('dialog');
        sheet.id = 'qo-sheet';
        sheet.setAttribute('aria-labelledby','qo-title');
        document.body.append(sheet);
        sheet.onclick = handleSheet;
        sheet.onchange = event => {
            const {name,checked} = event.target;
            if (name === 'news') draft.filter = checked?'nuevos':'disponibles';
            if (name === 'high') draft.high = checked;
            preview();
        };
        sheet.onclose = () => { if (!sheet.open) draft = null; };
        toolbar.onclick = result.onclick = event => {
            const button = event.target.closest('button');
            if (!button || owner !== currentOwner()) return;
            const {collection,clear} = button.dataset;
            if (button.hasAttribute('data-categories')) return categories();
            if (button.hasAttribute('data-filters')) return filters();
            if (clear) return apply({...settings(),...(clear==='high'?{high:false}:{filter:'disponibles'})});
            if (collection) {
                view = view === collection ? 'all' : collection;
                renderProducts();
                firstResults();
            }
        };
        // Some legacy views restore scrolling with overflow:auto on the body.
        // Keep a single viewport scroll container so the search stays sticky.
        new MutationObserver(restoreScroll).observe(document.body,{attributes:true,attributeFilter:['style']});
        const layoutObserver = new MutationObserver(updateLayout);
        layoutObserver.observe(section,{attributes:true,attributeFilter:['style']});
        layoutObserver.observe(nav,{attributes:true,attributeFilter:['class']});
        smallScreen.addEventListener('change',updateLayout);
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
        root.addEventListener('pth:session-changed', () => { bind(currentOwner()); updateLayout(); });
        root.PTHGestorOrder.ready = true;
    }
    root.PTHGestorOrder = {start, prepare, card, sync, reset, collection};
})(window);
