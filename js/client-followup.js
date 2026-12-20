(function () {
    'use strict';

    const SYNC_INTERVAL = 15 * 60 * 1000;
    const CLOSED_STATES = new Set(['vendido', 'no_interesado', 'cerrado']);
    const STATE_LABELS = {
        nuevo: 'Nuevo',
        interesado: 'Interesado',
        esperando_pago: 'Esperando pago',
        vendido: 'Vendido',
        no_interesado: 'No interesado',
        cerrado: 'Cerrado',
    };

    let session = null;
    let owner = '';
    let storageKey = '';
    let items = [];
    let lastSync = 0;

    let activeFilter = 'hoy';
    let root = null;

    function normalize(value) {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '');
    }

    function createId() {
        if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
            const random = (Math.random() * 16) | 0;
            const value = char === 'x' ? random : (random & 0x3) | 0x8;
            return value.toString(16);
        });
    }

    function escapeHtml(value) {
        return String(value ?? '').replace(
            /[&<>"']/g,
            (char) =>
                ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#039;',
                })[char],
        );
    }

    function readJSON(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value ?? fallback;
        } catch (_) {
            return fallback;
        }
    }

    function loadLocal() {
        const cache = readJSON(storageKey, {});
        items = Array.isArray(cache.items) ? cache.items : [];
        lastSync = Number(cache.lastSync) || 0;
    }
    let syncing,
        dirty,
        syncError = '',
        summary = {},
        searchProduct = '',
        guided = false;
    const phoneKey = (value) => {
        const n = String(value || '').replace(/\D/g, '');
        return n.length === 8 ? '53' + n : n;
    };
    const nowISO = () => new Date().toISOString();
    const after = (days) => {
        const d = new Date();
        d.setDate(d.getDate() + days);
        d.setHours(10, 0, 0, 0);
        return d.toISOString();
    };
    function saveLocal() {
        try {
            localStorage.setItem(storageKey, JSON.stringify({ items, lastSync }));
        } catch {
            syncError = 'Sin espacio local. Mantén abierta la web hasta sincronizar.';
        }
    }
    async function rpc(args) {
        const { data, error } = await supabaseClient.rpc('pth_opportunities', {
            p_id: session.data.id,
            p_token: window.PTHSecureData.token(),
            ...args,
        });
        if (error) throw error;
        return data;
    }
    // Serialize requests. Only clear the exact revision acknowledged by the server.
    function sync(force = false) {
        if (syncing) {
            dirty = dirty || force;
            return syncing;
        }
        if (!storageKey) return;
        if (
            !force &&
            summary.contacts != null &&
            lastSync &&
            Date.now() - lastSync < SYNC_INTERVAL &&
            !items.some((x) => x._pending)
        )
            return;
        syncing = reconcile()
            .catch((e) => {
                syncError =
                    e.code === 'PGRST202'
                        ? 'Falta activar la actualización en Supabase'
                        : e.message?.includes('conflict')
                          ? 'Cambio en otro dispositivo. Revisa la copia antes de reintentar.'
                          : 'Sin sincronizar · reintenta con Actualizar';
            })
            .finally(() => {
                syncing = null;
                saveLocal();
                render();
                if (dirty) {
                    dirty = false;
                    return sync(true);
                }
            });
        return syncing;
    }
    async function reconcile() {
        syncError = '';
        const pending = items.filter((x) => x._pending);
        for (let i = 0; i < pending.length; i += 50) {
            const batch = pending.slice(i, i + 50).map(({ _pending, ...x }) => x);
            const result = await rpc({ p_rows: batch });
            for (const ack of result.saved) {
                const local = items.find((x) => x.id === ack.id);
                local.rev = ack.rev;
                if (local.updated_at === ack.updated_at) delete local._pending;
            }
            saveLocal();
        }
        const remote = new Map();
        let cursor = null;
        do {
            const page = await rpc({ p_after: cursor });
            if (!cursor) summary = page.summary || {};
            for (const row of page.rows) remote.set(row.id, row);
            cursor = page.rows.length === 200 ? page.rows.at(-1).id : null;
        } while (cursor);
        for (const row of items) if (row._pending) remote.set(row.id, row);
        items = [...remote.values()];
        lastSync = Date.now();
        saveLocal();
    }
    function persistNew(item) {
        items.unshift(item);
        return persistUpdate(item.id, {});
    }
    function persistUpdate(id, patch) {
        const x = items.find((row) => row.id === id);
        if (!x) return;
        const updated_at = new Date(Math.max(Date.now(), (Date.parse(x.updated_at) || 0) + 1)).toISOString();
        Object.assign(x, patch, { updated_at, _pending: true });
        saveLocal();
        render();
        return sync(true);
    }
    function dayStart(date = new Date()) {
        const result = new Date(date);
        result.setHours(0, 0, 0, 0);
        return result;
    }

    function dayEnd(date = new Date()) {
        const result = new Date(date);
        result.setHours(23, 59, 59, 999);
        return result;
    }

    function dueTime(item) {
        if (signal(item) && ['manual', 'consulta', 'precio'].includes(item.stage) && !item.ultimo_contacto)
            return catalogState[clean(item.producto)].ts;
        return item.proximo_contacto ? new Date(item.proximo_contacto).getTime() : Infinity;
    }

    function isClosed(item) {
        return item.optout || CLOSED_STATES.has(item.estado);
    }

    function getStats() {
        const start = dayStart().getTime();
        const end = dayEnd().getTime();
        return {
            overdue: items.filter((item) => !isClosed(item) && dueTime(item) < start).length,
            today: items.filter((item) => !isClosed(item) && dueTime(item) >= start && dueTime(item) <= end)
                .length,
            interested: items.filter(
                (item) =>
                    !isClosed(item) &&
                    !postSale(item) &&
                    ['interesado', 'esperando_pago'].includes(item.estado),
            ).length,
        };
    }

    function filteredItems() {
        const start = dayStart().getTime();
        const end = dayEnd().getTime();
        const list = items.filter((item) => {
            const due = dueTime(item);
            if (searchProduct)
                return !isClosed(item) && !postSale(item) && clean(item.producto) === clean(searchProduct);
            if (guided) return !isClosed(item) && due <= Date.now();
            if (activeFilter === 'hoy') return !isClosed(item) && due <= end;
            if (activeFilter === 'atrasados') return !isClosed(item) && due < start;
            if (activeFilter === 'proximos') return !isClosed(item) && due > end;
            if (activeFilter === 'interesados')
                return (
                    !isClosed(item) &&
                    !postSale(item) &&
                    ['interesado', 'esperando_pago'].includes(item.estado)
                );
            if (activeFilter === 'cerrados') return isClosed(item);
            return true;
        });
        return list.sort(
            (a, b) =>
                Number(dueTime(a) > Date.now()) - Number(dueTime(b) > Date.now()) ||
                score(b) - score(a) ||
                dueTime(a) - dueTime(b),
        );
    }

    function initials(name) {
        return String(name || '?')
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0] || '')
            .join('')
            .toUpperCase();
    }

    function dueLabel(item) {
        if (!item.proximo_contacto) return 'Sin fecha';
        const due = new Date(item.proximo_contacto);
        const start = dayStart().getTime();
        const end = dayEnd().getTime();
        if (due.getTime() < start) return 'Atrasado';
        if (due.getTime() <= end) return due.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
        return due.toLocaleDateString('es', { day: '2-digit', month: 'short' });
    }

    function statusOptions(selected) {
        return Object.entries(STATE_LABELS)
            .map(
                ([value, label]) =>
                    `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`,
            )
            .join('');
    }

    function cardHTML(item) {
        const overdue = !isClosed(item) && dueTime(item) < dayStart().getTime();
        return `
            <article class="pth-followup-card ${overdue ? 'is-overdue' : ''}" data-id="${escapeHtml(item.id)}">
                <div class="pth-followup-card-head">
                    <div class="pth-followup-avatar">${escapeHtml(initials(item.cliente))}</div>
                    <div class="pth-followup-card-copy">
                        <h4 class="pth-followup-name">${escapeHtml(item.cliente)}</h4>
                        <p class="pth-followup-product">${escapeHtml(item.producto || item.telefono)}</p>
                    </div>
                    <span class="pth-followup-due">${escapeHtml(dueLabel(item))}</span>
                </div>
                ${context(item)}
                ${item.nota_corta ? '<p class="pth-followup-note">' + escapeHtml(item.nota_corta) + '</p>' : ''}
                <div class="pth-followup-card-actions">
                ${isClosed(item) ? '' : '<button class="is-whatsapp" data-action="whatsapp">WhatsApp</button><button data-action="snooze" data-days="1">Mañana</button><button data-action="snooze" data-days="3">+3 días</button>'}
                ${item.optout ? '' : button('edit', 'Editar')}${button('more', 'Historial y ofertas')}
                </div>
                ${item._pending ? '<p class="pth-followup-mode">Pendiente de sincronizar · guardado en este dispositivo</p>' : ''}
            </article>`;
    }

    function render() {
        if (!root) return;
        const stats = getStats();
        const list = filteredItems();
        const overdue = root.querySelector('[data-stat="overdue"]');
        const today = root.querySelector('[data-stat="today"]');
        const interested = root.querySelector('[data-stat="interested"]');
        if (overdue) overdue.textContent = stats.overdue;
        if (today) today.textContent = stats.today;
        if (interested) interested.textContent = stats.interested;

        const listNode = root.querySelector('.pth-followup-list');
        if (listNode) {
            listNode.innerHTML =
                workHeader(list) +
                (list.length
                    ? (guided ? list.slice(0, 1) : list).map(cardHTML).join('')
                    : '<div class="pth-followup-empty">' +
                      (syncError
                          ? 'Revisa la sincronización'
                          : guided
                            ? 'No quedan contactos para ahora'
                            : 'Sin oportunidades en esta sección') +
                      '</div>');
        }
        root.querySelectorAll('.pth-followup-tab').forEach((button) => {
            button.classList.toggle('is-active', button.dataset.filter === activeFilter);
        });
        updateLauncherBadge(stats.overdue + stats.today);
        setSyncLabel(
            syncError ||
                (items.some((x) => x._pending)
                    ? 'Cambios pendientes'
                    : lastSync
                      ? 'Sincronizado ' + relativeTime(lastSync)
                      : 'Preparando…'),
        );
        window.dispatchEvent(
            new CustomEvent('pth:followups-updated', {
                detail: { stats: { ...stats } },
            }),
        );
    }

    function relativeTime(timestamp) {
        const minutes = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
        if (minutes < 2) return 'ahora';
        if (minutes < 60) return `hace ${minutes} min`;
        return `hace ${Math.round(minutes / 60)} h`;
    }

    function setSyncLabel(text) {
        const label = root?.querySelector('.pth-followup-sync');
        if (label) label.textContent = text;
    }

    function updateLauncherBadge(count) {
        const badge = document.getElementById('pth-followup-launcher-badge');
        if (!badge) return;
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.style.display = count ? 'grid' : 'none';
    }

    function existingOrders() {
        try {
            if (typeof myOrdersData !== 'undefined' && Array.isArray(myOrdersData)) {
                return myOrdersData;
            }
        } catch (_) {}
        return [];
    }

    function formHTML(item = null) {
        const orders = summary.unique_name ? existingOrders() : [];
        const next = item?.proximo_contacto
            ? new Date(new Date(item.proximo_contacto).getTime() - new Date().getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16)
            : new Date(Date.now() + 24 * 60 * 60 * 1000 - new Date().getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16);
        const orderOptions = orders
            .map(
                (order) =>
                    `<option value="${escapeHtml(order.id)}">${escapeHtml(order.cliente)} · ${escapeHtml(String(order.producto || '').slice(0, 42))}</option>`,
            )
            .join('');

        return `
            <form class="pth-followup-form" data-pedido-id="${escapeHtml(item?.pedido_id || '')}" data-edit-id="${escapeHtml(item?.id || '')}">
                <div class="pth-followup-topline">
                    <div>
                        <p class="pth-followup-kicker">Acción comercial</p>
                        <h3>${item ? 'Editar seguimiento' : 'Nuevo seguimiento'}</h3>
                    </div>
                    <button type="button" class="pth-followup-icon-btn" data-action="close-form">✕</button>
                </div>
                ${
                    orders.length && !item
                        ? `
                    <label class="pth-followup-field">
                        <span>Completar desde un pedido</span>
                        <select name="source_order"><option value="">Seleccionar cliente…</option>${orderOptions}</select>
                    </label>`
                        : ''
                }
                <div class="pth-followup-form-grid">
                    <label class="pth-followup-field"><span>Cliente</span><input name="cliente" required maxlength="100" value="${escapeHtml(item?.cliente || '')}"></label>
                    <label class="pth-followup-field"><span>Teléfono</span><input name="telefono" ${item?.sale ? 'readonly' : ''} required maxlength="30" inputmode="tel" value="${escapeHtml(item?.telefono || '')}"></label>
                </div>
                ${!item ? '<label class="pth-followup-field"><span>Motivo del recordatorio</span><select name="reason"><option value="manual">Elegir fecha</option><option value="consulta">Consulta · 3 horas</option><option value="precio">Pidió precio · 24 horas</option><option value="pago">Pago · 24 horas</option></select></label>' : ''}
                <label class="pth-followup-field"><span>Producto de interés</span><input name="producto" maxlength="160" value="${escapeHtml(item?.producto || '')}"></label>
                <div class="pth-followup-form-grid">
                    <label class="pth-followup-field"><span>Próximo contacto</span><input type="datetime-local" name="proximo_contacto" required value="${next}"></label>
                    <label class="pth-followup-field"><span>Estado</span><select name="estado">${statusOptions(item?.estado || 'nuevo')}</select></label>
                </div>
                <label class="pth-followup-field"><span>Nota breve</span><textarea name="nota_corta" maxlength="300" placeholder="Qué necesita, objeción o próximo paso…">${escapeHtml(item?.nota_corta || '')}</textarea></label>
                <div class="pth-followup-actions">
                    <button type="submit" class="pth-followup-primary">${item ? 'Guardar cambios' : 'Crear recordatorio'}</button>
                    ${item?.id ? '<button type="button" class="pth-followup-primary is-whatsapp" data-action="whatsapp-form">Contactar por WhatsApp</button>' : ''}
                    <button type="button" class="pth-followup-secondary" data-action="close-form">Cancelar</button>
                </div>
                <p class="pth-followup-mode">Solo se guardan datos comerciales mínimos. No incluye comisión, CI ni dirección.</p>
            </form>`;
    }

    function openForm(item = null) {
        const wrap = root.querySelector('.pth-followup-form-wrap');
        wrap.innerHTML = formHTML(item);
        wrap.classList.add('is-open');
    }

    function closeForm() {
        const wrap = root.querySelector('.pth-followup-form-wrap');
        wrap.classList.remove('is-open');
        wrap.innerHTML = '';
    }

    function fillFromOrder(select) {
        const order = existingOrders().find((row) => String(row.id) === String(select.value));
        if (!order) return;
        const form = select.closest('form');
        form.elements.cliente.value = order.cliente || '';
        form.elements.telefono.value = order.telefono || '';
        form.elements.producto.value = order.producto || '';
        form.dataset.pedidoId = order.id || '';
    }

    async function submitForm(form) {
        const editId = form.dataset.editId;
        const payload = {
            cliente: form.elements.cliente.value.trim(),
            telefono: form.elements.telefono.value.trim(),
            producto: form.elements.producto.value.trim(),
            estado: form.elements.estado.value,
            proximo_contacto: new Date(form.elements.proximo_contacto.value).toISOString(),
            nota_corta: form.elements.nota_corta.value.trim().slice(0, 300),
            pedido_id: form.dataset.pedidoId || null,
        };
        if (!payload.cliente || !payload.telefono || !payload.proximo_contacto) return;

        if (blocked(payload)) return alert('Este teléfono está excluido.');
        if (!phoneKey(payload.telefono)) return alert('Escribe un teléfono válido.');
        if (
            !CLOSED_STATES.has(payload.estado) &&
            items.some(
                (x) => x.id !== editId && !isClosed(x) && phoneKey(x.telefono) === phoneKey(payload.telefono),
            )
        )
            return alert('Ya tienes una oportunidad abierta para este teléfono.');
        const prev = items.find((x) => x.id === editId);
        payload.stage =
            form.elements.reason?.value ||
            (prev?.estado === payload.estado ? prev.stage : 'cita') ||
            'manual';
        if (!prev && payload.stage !== 'manual') {
            payload.estado = payload.stage === 'pago' ? 'esperando_pago' : 'interesado';
            payload.proximo_contacto = new Date(
                Date.now() + (payload.stage === 'consulta' ? 3 : 24) * 3600000,
            ).toISOString();
        }
        if (prev && prev.proximo_contacto?.slice(0, 16) !== payload.proximo_contacto.slice(0, 16))
            payload.stage = 'cita';
        if (editId) {
            await persistUpdate(editId, payload);
        } else {
            const now = new Date().toISOString();
            await persistNew({
                id: createId(),
                gestor: owner,
                subgestor: session.data?.parent_id ? owner : null,
                ...payload,
                ultimo_contacto: null,
                created_at: now,
                updated_at: now,
            });
        }
        closeForm();
    }

    const logs = (x) => x.history || [];
    const blocked = (x) => items.some((y) => y.optout && phoneKey(y.telefono) === phoneKey(x.telefono));
    const postSale = (x) =>
        x.stage === 'posventa' || (!x.stage && /^(Posventa:|Cliente protegido importado)/.test(x.nota_corta));
    const clean = (s) =>
        normalize(
            String(s || '')
                .replace(/^\d+x\s*/i, '')
                .replace(/\[USD\]/gi, ''),
        );
    let products = new Map();
    function refreshCatalog() {
        if (typeof productosRaw === 'undefined' || !productosRaw.length) return;
        products = new Map(productosRaw.map((p) => [clean(p.nombre), p]));
        const prev = readJSON(storageKey + '_catalog', {});
        const next = {};
        for (const [key, p] of products) {
            const old = prev[key];
            const price = Number(p.precio),
                available = isProductCurrentlyAvailable(p);
            let alert = old?.alert,
                ts = old?.ts;
            if (available && old && (!old.available || (price > 0 && price < old.price))) {
                alert = !old.available ? 'De nuevo disponible' : 'Bajó de precio';
                ts = Date.now();
            }
            next[key] = { price, available, alert, ts };
        }
        catalogState = next;
        try {
            localStorage.setItem(storageKey + '_catalog', JSON.stringify(next));
        } catch {}
    }
    let catalogState = {};
    const product = (x) => products.get(clean(x.producto));
    const available = (p) => !!p && isProductCurrentlyAvailable(p);
    function signal(x) {
        const c = catalogState[clean(x.producto)];
        return c?.available &&
            c.ts > Math.max(Date.now() - 7 * 86400000, Date.parse(x.updated_at) || 0) &&
            !postSale(x)
            ? c.alert
            : '';
    }
    function score(x) {
        return (
            (x.estado === 'esperando_pago' ? 50 : postSale(x) ? 0 : x.estado === 'interesado' ? 30 : 10) +
            (signal(x) ? 25 : 0) +
            (x.stage === 'cita' ? 20 : 0) -
            (x.attempts || 0) * 10
        );
    }
    const money = (v) => '$' + Number(v || 0).toFixed(2) + ' USD';
    function context(x) {
        const p = product(x);
        const reason =
            signal(x) ||
            (x.optout
                ? 'No contactar'
                : isClosed(x)
                  ? STATE_LABELS[x.estado]
                  : x.stage === 'cita'
                    ? 'Cita acordada'
                    : postSale(x)
                      ? 'Posventa'
                      : x.stage === 'recompra'
                        ? 'Recompra'
                        : STATE_LABELS[x.estado]);
        return (
            '<p class="op-reason">' +
            escapeHtml(reason) +
            (available(p) && !postSale(x) && !isClosed(x)
                ? ' · ' + money(p.precio) + ' · Comisión estimada ' + money(p.comision)
                : p && !available(p)
                  ? ' · Agotado'
                  : '') +
            '</p>'
        );
    }
    function panel(x, html) {
        const wrap = root.querySelector('.pth-followup-form-wrap');
        wrap.innerHTML =
            '<div class="pth-followup-form op-sheet" data-id="' +
            escapeHtml(x.id) +
            '"><h3>' +
            escapeHtml(x.cliente) +
            '</h3>' +
            html +
            '</div>';
        wrap.classList.add('is-open');
        wrap.scrollTop = 0;
    }
    function message(x, p) {
        const first = String(x.cliente || '')
            .trim()
            .split(' ')[0];
        const name = /\d|^cliente$/i.test(first) ? '' : ' ' + first;
        const title = x.producto || 'el producto';
        let body = '¿Sigues buscando ' + title + '? Puedo comprobar precio y entrega para tu zona.';
        if (postSale(x))
            body = x.delivery
                ? '¿Cómo te fue con ' + (x.producto || 'tu compra') + '? ¿Todo funciona bien?'
                : '¿Ya recibiste tu pedido de ' +
                  (x.producto || 'ParaTuHogar') +
                  '? ¿Necesitas ayuda con algo?';
        if (x.stage === 'recompra')
            body = 'Tenemos novedades para el hogar. ¿Te gustaría que te enviara algunas opciones?';
        if (x.estado === 'esperando_pago') body = '¿Necesitas ayuda para completar el pago de ' + title + '?';
        if (available(p)) {
            const url = new URL(getPermanentProductUrl(p, true));
            url.searchParams.set('ref', owner);
            url.searchParams.set('contact', String(getAgentPhone() || '').replace(/\D/g, ''));
            body =
                (signal(x) && p === product(x) ? signal(x) + '. ' : '') +
                p.nombre +
                ' está disponible por ' +
                money(p.precio) +
                '. ¿Te confirmo la entrega?\n' +
                url;
        }
        return 'Hola' + name + ', soy ' + owner + ' de ParaTuHogar. ' + body;
    }
    function whatsapp(x, p) {
        if (blocked(x)) return alert('Este cliente pidió no recibir mensajes.');
        const phone = phoneKey(x.telefono);
        if (!/^[1-9]\d{8,14}$/.test(phone)) return alert('Revisa el teléfono y su código de país.');
        if (!p && !postSale(x) && x.estado === 'interesado' && x.stage !== 'recompra') p = product(x);
        window.open(
            'https://wa.me/' + phone + '?text=' + encodeURIComponent(message(x, p)),
            '_blank',
            'noopener',
        );
        sessionStorage.setItem(storageKey + '_return', x.id);
        outcome(x);
    }
    const choices = {
        enviado: 'Enviado · esperar respuesta',
        interesado: 'Le interesa',
        pago: 'Pendiente de pago',
        cita: 'Acordar fecha',
        vendido: 'Vincular venta',
        satisfecho: 'Cliente satisfecho',
        silencio: 'No respondió',
        no: 'No le interesa',
        excluir: 'No volver a contactar',
        cancelar: 'No envié el mensaje',
    };
    const button = (action, text, value = '') =>
        '<button type="button" data-action="' +
        action +
        '" data-value="' +
        escapeHtml(value) +
        '">' +
        escapeHtml(text) +
        '</button>';
    function outcome(x) {
        panel(
            x,
            '<p>¿Qué pasó en WhatsApp?</p><div class="op-grid">' +
                Object.entries(choices)
                    .map(([k, v]) => button('outcome', v, k))
                    .join('') +
                '</div>',
        );
    }
    function ordersFor(x) {
        if (!summary.unique_name) return [];
        return existingOrders().filter(
            (o) => phoneKey(o.telefono) === phoneKey(x.telefono) && o.estado !== 'Cancelado',
        );
    }
    function finish(x, key, value) {
        if (key === 'cancelar') {
            sessionStorage.removeItem(storageKey + '_return');
            closeForm();
            return;
        }
        if (blocked(x)) return;
        if (key === 'cita' && !value)
            return panel(
                x,
                '<p>Fecha acordada</p><input type="datetime-local" aria-label="Fecha acordada">' +
                    button('date', 'Guardar cita') +
                    button('back', 'Volver'),
            );
        if (key === 'vendido' && !value) {
            const orders = ordersFor(x).filter((o) => !items.some((y) => y.sale === String(o.id)));
            return panel(
                x,
                '<p>Selecciona el pedido. Solo cuentan entregas posteriores a un contacto registrado.</p>' +
                    orders
                        .map((o) =>
                            button(
                                'sale',
                                o.producto +
                                    ' · ' +
                                    o.estado +
                                    ' · ' +
                                    (o.fecha || o.created_at || '').slice(0, 10),
                                o.id,
                            ),
                        )
                        .join('') +
                    (orders.length ? '' : 'Sin pedidos disponibles.') +
                    button('back', 'Volver'),
            );
        }
        if (key === 'excluir' && !confirm('¿Excluir este teléfono de todos los próximos contactos?')) return;
        const at = nowISO(),
            attempts = key === 'silencio' ? (x.attempts || 0) + 1 : 0;
        const estado =
            {
                vendido: 'vendido',
                no: 'no_interesado',
                excluir: 'cerrado',
                pago: 'esperando_pago',
                satisfecho: 'nuevo',
            }[key] || (attempts >= 2 ? 'cerrado' : 'interesado');
        const patch = {
            estado,
            stage: key === 'satisfecho' ? 'recompra' : key,
            attempts,
            ultimo_contacto: at,
            history: [...logs(x), { at, key }],
            optout: key === 'excluir',
            proximo_contacto: key === 'cita' ? value : after(key === 'satisfecho' ? 30 : attempts ? 3 : 1),
        };
        if (key === 'vendido') patch.sale = value;
        if (patch.optout)
            for (const y of items)
                if (phoneKey(y.telefono) === phoneKey(x.telefono)) {
                    Object.assign(y, { optout: true, estado: 'cerrado', _pending: true, updated_at: at });
                }
        sessionStorage.removeItem(storageKey + '_return');
        closeForm();
        persistUpdate(x.id, patch);
        if (typeof window.renewCustomerProtection === 'function' && !patch.optout)
            window.renewCustomerProtection(x.telefono, owner, 'seguimiento_confirmado');
        root.querySelector('.pth-followup-list').scrollTop = 0;
    }
    function more(x) {
        const p = product(x);
        const related = p
            ? [...products.values()]
                  .filter((y) => y !== p && y.categoria === p.categoria && available(y))
                  .slice(0, 3)
            : [];
        panel(
            x,
            button('close-form', 'Volver') +
                context(x) +
                (available(p) && !blocked(x)
                    ? button('offer', 'Compartir oferta', p.nombre) +
                      button('cart', 'Preparar pedido') +
                      button('studio', 'Crear en Studio')
                    : '') +
                (related.length && !blocked(x)
                    ? '<p>Otras opciones de la categoría · enviar por WhatsApp</p>' +
                      related
                          .map((y) => button('offer', y.nombre + ' · ' + money(y.precio), y.nombre))
                          .join('')
                    : '') +
                '<p>Historial de contactos</p>' +
                logs(x)
                    .slice()
                    .reverse()
                    .map(
                        (l) =>
                            '<div>' +
                            escapeHtml(new Date(l.at).toLocaleDateString('es') + ' · ' + choices[l.key]) +
                            '</div>',
                    )
                    .join('') +
                '<p>Pedidos cargados</p>' +
                ordersFor(x)
                    .map((o) => '<div>' + escapeHtml(o.producto + ' · ' + o.estado) + '</div>')
                    .join(''),
        );
    }
    function extraAction(action, node, x) {
        const v = node.dataset.value,
            p = product(x);
        if (action === 'more') more(x);
        if (action === 'back') outcome(x);
        if (action === 'outcome') finish(x, v);
        if (action === 'sale') finish(x, 'vendido', v);
        if (action === 'date') {
            const d = new Date(node.parentElement.querySelector('input').value);
            if (!(d > Date.now())) return alert('Elige una fecha futura.');
            finish(x, 'cita', d.toISOString());
        }
        if (action === 'offer') whatsapp(x, products.get(clean(v)));
        if (action === 'studio' && available(p)) window.location.assign('/studio.html?q='+encodeURIComponent(p.nombre));
        if (action === 'cart' && available(p) && !blocked(x)) {
            if (
                cart.length ||
                document.getElementById('check-ci').value ||
                document.getElementById('check-nombre').value ||
                document.getElementById('check-tel').value
            )
                return alert('Termina o vacía el pedido anterior antes de preparar otro.');
            close();
            selectedProduct = p;
            addItemToCart();
            document.getElementById('check-nombre').value = x.cliente;
            document.getElementById('check-tel').value = x.telefono;
            verificarDuenioAlEscribir(x.telefono);
        }
    }
    function workHeader(list) {
        const done = items.filter((x) => logs(x).some((l) => Date.parse(l.at) >= dayStart())).length;
        const due = items.filter((x) => !isClosed(x) && dueTime(x) <= Date.now()).length;
        const total = done + due;
        const controls =
            (syncError.includes('otro dispositivo') ? button('recover', 'Guardar copia y recargar') : '') +
            button('guide', guided ? 'Ver lista' : 'Empezar a vender') +
            button('results', 'Resultados') +
            button('alerts', 'Avisos');
        const estimate = list
            .filter((x) => !isClosed(x) && !postSale(x) && available(product(x)))
            .reduce((n, x) => n + (Number(product(x).comision) || 0), 0);
        return (
            '<div class="op-day">' +
            (estimate
                ? '<p class="op-reason">Comisión potencial de esta lista · ' + money(estimate) + '</p>'
                : '') +
            '<strong>' +
            done +
            ' atendidos hoy · ' +
            due +
            ' por atender ahora</strong><progress value="' +
            done +
            '" max="' +
            (total || 1) +
            '"></progress><div>' +
            controls +
            '</div></div>' +
            (searchProduct ? '<p class="op-reason">' + escapeHtml(searchProduct) + '</p>' : '')
        );
    }
    function showResults() {
        panel(
            { cliente: 'Últimos 30 días' },
            '<p>Resultados sincronizados</p>' +
                (summary.contacts != null
                    ? '<strong>' +
                      summary.contacts +
                      ' clientes atendidos · ' +
                      summary.responses +
                      ' respuestas · ' +
                      summary.sales +
                      ' entregas vinculadas</strong><p>' +
                      money(summary.commission) +
                      ' en comisiones de pedidos vinculados</p><p>Reto de recompra · ' +
                      summary.repeat +
                      ' de 5 entregas con compra previa</p><progress max="5" value="' +
                      summary.repeat +
                      '"></progress><p>' +
                      summary.points +
                      ' puntos de reto sin valor de canje</p><p>20 por la primera entrega vinculada del período y 10 por cada recompra. Solo se cuentan pedidos creados hasta 14 días después de un contacto registrado.</p>'
                    : 'Actualiza para consultar tus resultados.') +
                button('close-form', 'Volver'),
        );
    }
    function notifyDue() {
        if (
            !('Notification' in window) ||
            Notification.permission !== 'granted' ||
            !localStorage.getItem(storageKey + '_alerts')
        )
            return;
        const due = items.filter((x) => !isClosed(x) && dueTime(x) <= Date.now()).length;
        const today = new Date().toDateString();
        if (!due || localStorage.getItem(storageKey + '_sent') === today) return;
        try {
            new Notification('ParaTuHogar', { body: 'Tienes ' + due + ' oportunidades para atender.' });
            localStorage.setItem(storageKey + '_sent', today);
        } catch {}
    }
    async function alerts() {
        const key = storageKey + '_alerts';
        if (localStorage.getItem(key)) {
            localStorage.removeItem(key);
            return alert('Avisos desactivados.');
        }
        if (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
            return alert('Este navegador no permite avisos.');
        localStorage.setItem(key, '1');
        alert('Recibirás un resumen diario mientras la web esté abierta en este dispositivo.');
        notifyDue();
    }
    async function scheduleProtectedCustomer({ cliente, telefono, producto, pedido_id }) {
        if (!phoneKey(telefono) || !storageKey) return;
        await sync();
        if (
            syncError ||
            items.some((x) => phoneKey(x.telefono) === phoneKey(telefono) && (!isClosed(x) || x.optout))
        )
            return;
        const at = nowISO();
        return persistNew({
            id: createId(),
            cliente,
            telefono,
            producto,
            pedido_id,
            gestor: owner,
            estado: 'nuevo',
            stage: 'posventa',
            proximo_contacto: after(7),
            nota_corta: 'Posventa: confirmar entrega antes de escribir.',
            created_at: at,
            updated_at: at,
        });
    }
    async function importProtectedCustomers(customers = []) {
        if (!customers.length || !storageKey) return;
        await sync();
        if (syncError || !lastSync || !summary.unique_name) return;
        const known = new Set(items.map((x) => phoneKey(x.telefono)));
        let imported = 0;
        for (const c of customers) {
            const key = phoneKey(c.telefono);
            if (!key || known.has(key)) continue;
            known.add(key);
            const at = nowISO();
            items.push({
                id: createId(),
                cliente: c.cliente || 'Cliente',
                telefono: c.telefono,
                producto: c.producto,
                pedido_id: c.pedido_id,
                gestor: owner,
                estado: 'nuevo',
                stage: 'posventa',
                nota_corta: 'Posventa: comprobar satisfacción.',
                proximo_contacto: after(1 + Math.floor(imported++ / 5)),
                created_at: at,
                updated_at: at,
                _pending: true,
            });
        }
        if (imported) {
            saveLocal();
            render();
            await sync(true);
        }
        return { imported };
    }

    function snooze(item, days) {
        persistUpdate(item.id, { proximo_contacto: after(Number(days)) });
    }
    function openCustomer(phone) {
        if (!root) return;
        const normalizedPhone = phoneKey(phone);
        const item = items.find((row) => phoneKey(row.telefono) === normalizedPhone);
        root?.classList.add('is-open');
        document.body.style.overflow = 'hidden';
        if (item?.optout) return more(item);
        if (item) openForm(item);
        else {
            openForm();
            const form = root?.querySelector('.pth-followup-form');
            if (form?.elements?.telefono) form.elements.telefono.value = phone;
        }
    }

    function exportBackup() {
        const blob = new Blob(
            [JSON.stringify({ owner, exportedAt: new Date().toISOString(), items }, null, 2)],
            {
                type: 'application/json',
            },
        );
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `seguimientos_${normalize(owner)}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    function handleClick(event) {
        const actionNode = event.target.closest('[data-action]');
        if (!actionNode) return;
        const action = actionNode.dataset.action;
        if (
            action === 'recover' &&
            confirm(
                'Se descargará una copia de los cambios pendientes y se recuperará la versión del servidor. ¿Continuar?',
            )
        ) {
            exportBackup();
            items = items.filter((x) => !x._pending);
            return sync(true);
        }
        if (action === 'guide') {
            guided = !guided;
            searchProduct = '';
            activeFilter = 'hoy';
            render();
            return;
        }
        if (action === 'results') return showResults();
        if (action === 'alerts') return alerts();
        if (action === 'close') return close();
        if (action === 'new') {
            openForm();
            if (searchProduct) root.querySelector('[name=producto]').value = searchProduct;
            return;
        }
        if (action === 'close-form') return closeForm();
        if (action === 'sync') return sync(true);
        if (action === 'export') return exportBackup();
        if (action === 'dismiss-help') {
            const guide = root.querySelector('.op-guide');
            guide.open = false;
            guide.querySelector('summary').focus();
            return;
        }
        if (action === 'whatsapp-form') {
            const editId = actionNode.closest('form')?.dataset.editId;
            const formItem = items.find((row) => row.id === editId);
            if (formItem) whatsapp(formItem);
            return;
        }
        const card = actionNode.closest('[data-id]');
        const item = items.find((row) => row.id === card?.dataset.id);
        if (!item) return;
        extraAction(action, actionNode, item);
        if (action === 'whatsapp') whatsapp(item);
        if (action === 'snooze') snooze(item, actionNode.dataset.days);
        if (action === 'edit') openForm(item);
    }

    function buildUI() {
        root = document.createElement('div');
        root.className = 'pth-followup-overlay';
        root.innerHTML = `
            <section class="pth-followup-panel" role="dialog" aria-modal="true" aria-label="Mis oportunidades">
                <header class="pth-followup-header">
                    <div class="pth-followup-topline">
                        <div><p class="pth-followup-kicker">ParaTuHogar · Ventas</p><h2 class="pth-followup-title">Mis oportunidades</h2></div>
                        <button class="pth-followup-icon-btn" data-action="close" aria-label="Cerrar">✕</button>
                    </div>
                    <div class="pth-followup-stats">
                        <div class="pth-followup-stat is-overdue"><small>Atrasados</small><strong data-stat="overdue">0</strong></div>
                        <div class="pth-followup-stat is-today"><small>Para hoy</small><strong data-stat="today">0</strong></div>
                        <div class="pth-followup-stat is-interest"><small>Interesados</small><strong data-stat="interested">0</strong></div>
                    </div>
                </header>
                <details class="op-guide">
                    <summary>¿Cómo usar Mis oportunidades?</summary>
                    <div class="op-guide-body" tabindex="0">
                        <p>Usa esta agenda para recordar qué quería cada cliente, cuándo volver a escribirle y qué ventas conseguiste.</p>
                        <h3>1. Añade una consulta</h3>
                        <p>Aquí pueden aparecer clientes de compras anteriores. Si te preguntan por WhatsApp o Facebook, toca <b>+ Nuevo</b>. La agenda no lee tus chats.</p>
                        <p>Por ejemplo, Ana pregunta por una cafetera. Escribe su nombre, teléfono y producto. Elige <b>Pidió precio</b> para volver en 24 horas o elige una fecha. Anota «Quiere saber cuánto cuesta la entrega» y pulsa <b>Crear recordatorio</b>.</p>
                        <h3>2. Decide a quién escribir</h3>
                        <p>En <b>Hoy</b> verás las citas del día y los contactos atrasados. Pulsa <b>Empezar a vender</b> para atender de uno en uno a quienes ya les toca. En <b>Próximos</b> puedes revisar las citas de otros días.</p>
                        <h3>3. Personaliza el mensaje</h3>
                        <p>Pulsa <b>WhatsApp</b>. Revisa el texto y envíalo tú. Por ejemplo, «Hola, Ana. ¿Quieres que te confirme cuánto cuesta llevarte la cafetera?».</p>
                        <h3>4. Al volver, elige qué pasó</h3>
                        <ul>
                            <li><b>Acordar fecha.</b> Si cobra el viernes, pregúntale a qué hora le viene bien y guarda la cita.</li>
                            <li><b>Le interesa</b> o <b>Pendiente de pago.</b> Se programa un recordatorio para mañana.</li>
                            <li><b>No respondió.</b> Reintenta en tres días. Tras dos intentos seguidos sin respuesta se cierra la ficha.</li>
                            <li><b>No envié el mensaje.</b> La tarea sigue pendiente y no se registra un contacto.</li>
                            <li><b>No le interesa.</b> Cierra esta oportunidad. Si pide que no le escribas más, elige <b>No volver a contactar</b>.</li>
                        </ul>
                        <h3>5. Aprovecha cada venta</h3>
                        <p>Si Ana compra, elige <b>Vincular venta</b> y selecciona su pedido. En <b>Resultados</b> revisa las entregas vinculadas y las comisiones de los últimos 30 días. Solo cuentan pedidos creados hasta 14 días después de un contacto registrado.</p>
                        <p>Después de la entrega, pregunta cómo le fue. Si eliges <b>Cliente satisfecho</b>, tendrás un recordatorio en 30 días. En <b>Historial y ofertas</b> busca opciones que le sirvan y pregúntale si quiere recibirlas.</p>
                        <button type="button" class="pth-followup-primary" data-action="dismiss-help">Cerrar guía y volver a mi agenda</button>
                    </div>
                </details>
                <div class="pth-followup-toolbar">
                    <div class="pth-followup-actions">
                        <button class="pth-followup-primary" data-action="new">+ Nuevo</button>
                        <button class="pth-followup-secondary" data-action="sync">Actualizar</button>
                        <button class="pth-followup-secondary" data-action="export">Copia</button>
                        <span class="pth-followup-sync">Preparando…</span>
                    </div>
                    <nav class="pth-followup-tabs">
                        <button class="pth-followup-tab is-active" data-filter="hoy">Hoy</button>
                        <button class="pth-followup-tab" data-filter="atrasados">Atrasados</button>
                        <button class="pth-followup-tab" data-filter="proximos">Próximos</button>
                        <button class="pth-followup-tab" data-filter="interesados">Interesados</button>
                        <button class="pth-followup-tab" data-filter="cerrados">Cerrados</button>
                    </nav>
                </div>
                <main class="pth-followup-list"></main>
                <div class="pth-followup-form-wrap"></div>
            </section>`;
        document.body.appendChild(root);
        const guide = root.querySelector('.op-guide');
        guide.addEventListener('toggle', () => {
            guide.querySelector('.op-guide-body').scrollTop = 0;
            if (guide.open) guide.closest('.pth-followup-panel').scrollTop = 0;
        });

        root.addEventListener('click', handleClick);
        root.addEventListener('click', (event) => {
            const tab = event.target.closest('[data-filter]');
            if (tab) {
                guided = false;
                searchProduct = '';
                activeFilter = tab.dataset.filter;
                render();
            } else if (event.target === root) {
                close();
            }
        });
        root.addEventListener('change', (event) => {
            if (event.target.name === 'source_order') fillFromOrder(event.target);
            if (event.target.name === 'reason') {
                const form = event.target.form;
                const reason = event.target.value;
                if (reason !== 'manual') {
                    form.elements.estado.value = reason === 'pago' ? 'esperando_pago' : 'interesado';
                    const when = new Date(Date.now() + (reason === 'consulta' ? 3 : 24) * 3600000);
                    form.elements.proximo_contacto.value = new Date(+when - when.getTimezoneOffset() * 60000)
                        .toISOString()
                        .slice(0, 16);
                }
            }
            if (
                ['estado', 'proximo_contacto'].includes(event.target.name) &&
                event.target.form.elements.reason
            )
                event.target.form.elements.reason.value = 'manual';
        });
        root.addEventListener('submit', (event) => {
            event.preventDefault();
            submitForm(event.target);
        });
    }

    function buildLauncher() {
        const reference = document.getElementById('btn-magic-studio');
        if (!reference || document.getElementById('btn-client-followup')) return;
        const button = document.createElement('button');
        button.id = 'btn-client-followup';
        button.className =
            'pth-followup-launcher h-10 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white border border-indigo-400 flex items-center justify-center gap-2 shadow-lg whitespace-nowrap';
        button.title = 'Mis oportunidades';
        button.innerHTML = `<span class="material-symbols-outlined text-xl">notification_important</span><span class="text-xs font-black">Mis oportunidades</span><span id="pth-followup-launcher-badge" class="pth-followup-badge">0</span>`;
        button.addEventListener('click', open);
        reference.insertAdjacentElement('afterend', button);
    }

    function open(filter, name = '') {
        if (!root) init();
        if (!root) return alert('Entra en la vista de gestor para abrir tu agenda.');
        guided = false;
        searchProduct = name;
        refreshCatalog();
        if (session?.data?.id && typeof supabaseClient !== 'undefined') rpc({ p_open: true }).catch(() => {});
        if (!root) return;
        root.querySelector('.op-guide').open = false;
        root.querySelector('.pth-followup-panel').scrollTop=0;
        if (['hoy', 'atrasados', 'proximos', 'interesados', 'cerrados'].includes(filter)) {
            activeFilter = filter;
            render();
        }
        root.classList.add('is-open');
        render();
        const pending = items.find((x) => x.id === sessionStorage.getItem(storageKey + '_return'));
        if (pending) outcome(pending);
        document.body.style.overflow = 'hidden';
        sync(false);
    }

    function close() {
        root.classList.remove('is-open');
        closeForm();
        document.body.style.overflow = '';
    }

    function init() {
        if (root) return;
        session = readJSON('pth_session', null);
        if (!session?.name || !session.data?.id || (session.isAdmin && window.isAdmin !== false)) return;
        owner = String(session.name);
        storageKey = `pth_followups_v2_${session.data.id}`;
        loadLocal();
        refreshCatalog();
        window.addEventListener('online', () => sync(true));
        setInterval(() => {
            refreshCatalog();
            render();
            notifyDue();
            sync();
        }, 60000);
        const detail=document.getElementById('detail-name');
        if(detail && !document.getElementById('op-product')){
            const button=document.createElement('button');
            button.id='op-product';
            button.className='mb-3 rounded-xl bg-blue-50 px-4 py-3 text-xs font-bold text-blue-800';
            button.textContent='Buscar clientes interesados';
            button.onclick=()=>open('interesados',selectedProduct.nombre);
            detail.before(button);
        }
        buildLauncher();
        buildUI();
        render();
        sync(false);
    }

    window.PTHFollowups = {
        excluded: telefono => blocked({telefono}),
        catalogChanges: () => [...products].filter(([key])=>catalogState[key]?.alert && catalogState[key].ts>Date.now()-7*86400000).map(([,p])=>String(p.id)),
        getStats: () => ({ ...getStats() }),
        open,
        forProduct: (name) => open('interesados', name),
        sync: () => sync(true),
        scheduleProtectedCustomer,
        importProtectedCustomers,
        openCustomer,
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
