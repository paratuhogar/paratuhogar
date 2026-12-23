(() => {
    'use strict';

    const byId = id => document.getElementById(id);
    const secure = window.PTHSecureData;
    const search = byId('risk-search');
    const report = byId('report');
    const form = byId('form-report');
    const country = byId('r-pais');
    const phone = byId('r-tel');
    const category = byId('r-tipo');
    const reason = byId('r-motivo');
    const submit = form.querySelector('[type=submit]');
    const detail = byId('detail');
    const exporter = byId('export-dialog');
    const fields = 'telefono,tipo,motivo,reportado_por,created_at';
    const pageSize = 12;
    const rules = {
        '53': { length: 8, flag: '🇨🇺' },
        '1': { length: 10, flag: '🇺🇸' },
        '34': { length: 9, flag: '🇪🇸' },
        '52': { length: 10, flag: '🇲🇽' }
    };
    const dateOptions = { timeZone: 'America/Havana', day: 'numeric', month: 'short', year: 'numeric' };
    const shortDate = new Intl.DateTimeFormat('es-CU', dateOptions);
    const fullDate = new Intl.DateTimeFormat('es-CU', { ...dateOptions, hour: '2-digit', minute: '2-digit' });
    const digits = value => String(value ?? '').replace(/\D/g, '');
    // Copied phone numbers from messaging apps can include invisible direction marks.
    const clean = value => String(value ?? '').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
        .trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const isPhone = value => /^[+()\s.\d-]+$/.test(value) && !!digits(value);
    const canonical = value => {
        const number = digits(value);
        return number.length === 8 ? '53' + number : number;
    };
    const prefixOf = number => Object.keys(rules).find(p => number.startsWith(p) && number.length === p.length + rules[p].length);
    function format(number) {
        const prefix = prefixOf(number);
        if (prefix === '53') return `+53 ${number.slice(2, 6)} ${number.slice(6)}`;
        return prefix ? `+${prefix} ${number.slice(prefix.length)}` : '+' + number;
    }

    function normalizePhone() {
        const prefix = country.value;
        const rule = rules[prefix];
        const input = clean(phone.value);
        const number = digits(input);
        if (!/^\+?[\d\s().-]+$/.test(input) || !number) {
            throw Error('Escribe un número de teléfono sin letras ni extensiones.');
        }
        if (!rule) {
            if (number.length === 8) throw Error('La tienda reconoce los 8 dígitos como un teléfono de Cuba. Revisa el código del país.');
            if (!/^[1-9]\d{8,14}$/.test(number)) throw Error('Incluye el código del país y el número completo, hasta 15 dígitos.');
            return number;
        }
        if (prefixOf(number) === prefix) return number;
        if (input.startsWith('+') || number.length !== rule.length) {
            throw Error(`Revisa el prefijo. Para +${prefix} escribe ${rule.length} dígitos después del código de país.`);
        }
        return prefix + number;
    }

    // Keep the original storage format for checkout. Index the legacy Cuban form as +53 too.
    function indexRow(row) {
        const number = canonical(row.telefono);
        const author = row.reportado_por || 'Sin identificar';
        const reason = row.motivo || 'Sin motivo';
        // Realtime and REST can use different UTC offsets for the same instant.
        const time = Date.parse(row.created_at);
        return {
            number, author, reason, type: row.tipo || 'Sin clasificar',
            label: format(number), text: clean(reason + ' ' + author),
            time, key: number + '|' + time
        };
    }

    let client, token, reporter, channel, toastTimer;
    let entries = [], filtered = [], page = 1, type = '';
    let loading = false, ready = false, saving = false, pending = null;
    let incoming = [];
    let currentReport = null;
    let exportSets;

    function toast(text) {
        clearTimeout(toastTimer);
        byId('toast-region').textContent = text;
        toastTimer = setTimeout(() => { byId('toast-region').textContent = ''; }, 4300);
    }
    function badge(node, type) {
        const high = type === 'Estafador';
        node.classList.toggle('danger', high);
        node.querySelector('use').setAttribute('href', high ? '#alert' : '#caution');
        node.querySelector('span').textContent = type;
    }
    function renderRow(entry) {
        const item = byId('row').content.firstElementChild.cloneNode(true);
        const flag = item.querySelector('.flag');
        flag.textContent = rules[prefixOf(entry.number)]?.flag || '🌐';
        item.querySelector('b').textContent = entry.label;
        item.querySelector('.reason').textContent = entry.reason;
        item.querySelector('.author').textContent = entry.author;
        item.querySelector('time').textContent = Number.isFinite(entry.time) ? shortDate.format(entry.time) : 'Sin fecha';
        badge(item.querySelector('.badge'), entry.type);
        const copy = item.querySelector('.copy');
        copy.setAttribute('aria-label', 'Copiar ' + entry.label);
        copy.addEventListener('click', async event => {
            event.stopPropagation();
            if (!active()) return;
            try {
                await navigator.clipboard.writeText('+' + entry.number);
                toast('Teléfono copiado.');
            } catch {
                openDetail(entry);
                const range = document.createRange();
                range.selectNodeContents(byId('detail-phone'));
                window.getSelection().removeAllRanges();
                window.getSelection().addRange(range);
            }
        });
        item.querySelector('.view').setAttribute('aria-label', 'Ver reporte de ' + entry.label);
        item.addEventListener('click', () => openDetail(entry));
        return item;
    }

    function renderPage() {
        const pages = Math.ceil(filtered.length / pageSize);
        page = Math.max(1, Math.min(page, pages));
        const start = (page - 1) * pageSize;
        const slice = filtered.slice(start, start + pageSize);
        byId('reports').replaceChildren(...slice.map(renderRow));
        byId('empty').hidden = !!slice.length;
        document.querySelector('.columns').hidden = !slice.length;
        document.querySelector('.register footer').hidden = !slice.length;
        if (!slice.length) {
            const empty = entries.length === 0;
            byId('empty').querySelector('h2').textContent = empty ? 'Aún no hay reportes' : 'Sin coincidencias';
            byId('empty').querySelector('p').textContent = empty
                ? 'Usa Reportar número para registrar el primer caso.'
                : type ? 'Prueba con Todos o cambia la búsqueda.' : 'Revisa el teléfono o prueba con otro término.';
            byId('reset').hidden = empty && !type && !search.value;
        }
        byId('total-count').textContent = filtered.length === 1 ? '1 reporte'
            : `${start + 1}–${start + slice.length} de ${filtered.length} reportes`;
        document.querySelector('.register nav').hidden = pages < 2;
        byId('page').textContent = `${page} / ${pages}`;
        byId('prev').disabled = page === 1;
        byId('forward').disabled = page === pages;
    }

    function filterList(reset = true) {
        if (reset) page = 1;
        const query = clean(search.value);
        const number = isPhone(query) ? digits(query) : '';
        const found = !query ? entries : entries.filter(entry =>
            (number && entry.number.includes(number)) || entry.text.includes(query));
        const counts = new Map();
        for (const entry of found) counts.set(entry.type, (counts.get(entry.type) || 0) + 1);
        for (const button of byId('risk-filter').children) {
            const key = button.dataset.type;
            button.setAttribute('aria-pressed', String(type === key));
            button.querySelector('span').textContent = key ? counts.get(key) || 0 : found.length;
        }
        filtered = type ? found.filter(entry => entry.type === type) : found.slice();
        if (byId('order').value === 'asc') filtered.reverse();
        byId('clear').hidden = !search.value;
        byId('export').disabled = !entries.length;
        renderPage();
    }

    search.addEventListener('input', () => filterList());
    byId('clear').onclick = () => {
        search.value = '';
        filterList();
        search.focus();
    };
    byId('reset').onclick = () => {
        type = '';
        byId('clear').click();
    };
    byId('risk-filter').onclick = event => {
        const button = event.target.closest('button');
        if (!button) return;
        type = button.dataset.type;
        filterList();
    };
    byId('order').onchange = () => filterList();
    function turnPage(delta) {
        page += delta;
        renderPage();
        byId('reports').querySelector('.view')?.focus({preventScroll: true});
        byId('results').scrollIntoView({block: 'start'});
    }
    byId('prev').onclick = () => turnPage(-1);
    byId('forward').onclick = () => turnPage(1);

    function updateShare() {
        const entry = currentReport;
        const note = byId('share-reason').checked ? '\nMotivo: ' + entry.reason : '';
        const message = `*Radar de riesgos · Para Tu Hogar*\nNúmero bloqueado: ${entry.label}\nTipo: ${entry.type}${note}\nConsulta el reporte en la lista negra.`;
        byId('share-link').href = 'https://wa.me/?text=' + encodeURIComponent(message);
    }
    byId('share-reason').onchange = updateShare;
    function openDetail(entry) {
        if (!active()) return;
        currentReport = entry;
        byId('detail-phone').textContent = entry.label;
        badge(byId('detail-type'), entry.type);
        detail.querySelector('.full-reason').textContent = entry.reason;
        byId('detail-author').textContent = entry.author;
        byId('detail-date').textContent = Number.isFinite(entry.time) ? fullDate.format(entry.time) : 'Sin fecha';
        byId('share-reason').checked = false;
        updateShare();
        detail.showModal();
    }
    detail.onclose = () => {
        currentReport = null;
        byId('share-link').removeAttribute('href');
    };
    for (const button of document.querySelectorAll('.close')) {
        button.onclick = () => button.closest('dialog').close();
    }

    function escapeNote(value) {
        return value.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[;,]/g, '\\$&');
    }
    function vCard(entry, notes) {
        const symbol = entry.type === 'Estafador' ? '🛑' : '⚠️';
        const name = escapeNote(`${symbol} ${entry.type.toUpperCase()} PTH ${entry.number.slice(-4)}`);
        const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N;CHARSET=UTF-8:;${name};;;`, `FN;CHARSET=UTF-8:${name}`,
            'TEL;TYPE=CELL:+' + entry.number];
        if (notes) lines.push('NOTE;CHARSET=UTF-8:' + escapeNote(`${entry.reason} (Reportado por ${entry.author})`));
        return lines.join('\r\n') + '\r\nEND:VCARD\r\n';
    }
    function contacts(rows) {
        const seen = new Set();
        return rows.filter(({ number }) => {
            if (!number || seen.has(number)) return false;
            seen.add(number);
            return true;
        });
    }
    byId('export').onclick = () => {
        if (!active()) return;
        // Freeze the selection so a live alert cannot change the confirmed download.
        exportSets = { all: contacts(entries), filtered: contacts(filtered) };
        const [selected, all] = exporter.querySelectorAll('input[name=range]');
        selected.parentElement.hidden = !filtered.length || filtered.length === entries.length;
        selected.nextElementSibling.textContent = `Resultados actuales (${exportSets.filtered.length})`;
        all.nextElementSibling.textContent = `Lista completa (${exportSets.all.length})`;
        (selected.parentElement.hidden ? all : selected).checked = true;
        byId('export-notes').checked = false;
        exporter.showModal();
    };
    exporter.onclose = () => { exportSets = null; };
    byId('download-vcf').onclick = async () => {
        if (!active()) return;
        const rows = exportSets[exporter.querySelector('input[name=range]:checked').value];
        const notes = byId('export-notes').checked;
        const fileName = `Lista_Negra_PTH_${new Date().toISOString().slice(0, 10)}.vcf`;
        const file = new File(rows.map(entry => vCard(entry, notes)), fileName, { type: 'text/vcard' });
        try {
            if (navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file], title: 'Radar de riesgos' });
                exporter.close();
                return;
            }
        } catch (error) {
            if (error.name === 'AbortError') return;
        }
        if (!active() || !exporter.open) return;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = fileName;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        exporter.close();
        toast('Abre el archivo VCF para importar los contactos.');
    };

    function updateHint() {
        const rule = rules[country.value];
        phone.placeholder = rule ? `${rule.length} dígitos` : 'Código y número';
    }
    function showReview(draft) {
        pending = draft;
        form.classList.toggle('review', !!draft);
        byId('confirmation').hidden = byId('edit').hidden = !draft;
        byId('report-title').textContent = draft ? 'Revisar reporte' : 'Reportar número';
        form.querySelector('.error').textContent = '';
        submit.textContent = draft ? 'Confirmar bloqueo' : 'Revisar reporte';
        if (draft) {
            byId('confirm-phone').textContent = format(draft.telefono);
            byId('confirm-type').textContent = draft.tipo;
            form.querySelector('.full-reason').textContent = draft.motivo;
            byId('edit').focus();
        } else phone.focus();
    }
    country.onchange = updateHint;
    form.oninput = () => { form.querySelector('.error').textContent = ''; };
    phone.onchange = () => {
        const number = digits(phone.value);
        if (isPhone(clean(phone.value)) && prefixOf(number) === country.value) {
            phone.value = number.slice(country.value.length);
        }
    };
    byId('new-report').onclick = () => {
        if (!active()) return;
        form.reset();
        const value = clean(search.value);
        if (isPhone(value)) {
            const number = canonical(value);
            const prefix = prefixOf(number);
            if (prefix || (value.startsWith('+') && number.length >= 8)) {
                country.value = prefix || 'otro';
                phone.value = number.slice(prefix?.length || 0);
            }
        }
        updateHint();
        showReview(null);
        report.showModal();
    };
    byId('edit').onclick = () => showReview(null);
    report.oncancel = event => { if (saving) event.preventDefault(); };

    function formError(text, target) {
        form.querySelector('.error').textContent = text;
        target?.focus();
    }
    function duplicate() {
        showReview(null);
        formError('Este teléfono ya está en la lista negra. Puedes consultar el reporte desde el buscador.', phone);
    }
    function review() {
        let number;
        try { number = normalizePhone(); }
        catch (error) { return formError(error.message, phone); }
        if (entries.some(entry => entry.number === canonical(number))) return duplicate();
        if (!category.value) return formError('Selecciona el tipo de reporte.', category);
        if (!reason.value.trim()) return formError('Explica qué sucedió antes de continuar.', reason);
        showReview({ telefono: number, tipo: category.value, motivo: reason.value.trim(), reportado_por: reporter });
    }
    form.onsubmit = async event => {
        event.preventDefault();
        if (saving || !active()) return;
        if (!pending) return review();
        saving = true;
        submit.disabled = byId('edit').disabled = report.querySelector('.close').disabled = true;
        submit.textContent = 'Comprobando…';
        form.querySelector('.error').textContent = '';
        const draft = pending;
        const number = canonical(draft.telefono);
        const candidates = prefixOf(number) === '53' ? [number, number.slice(2)] : [number];
        try {
            const check = await client.from('blacklist').select(fields).in('telefono', candidates).limit(1)
                .abortSignal(AbortSignal.timeout(15000));
            if (!active()) return;
            if (check.error || !check.data) return formError('No se pudo verificar el teléfono. Revisa tu conexión e inténtalo de nuevo.');
            if (check.data.length) {
                addEntry(check.data[0]);
                return duplicate();
            }
            submit.textContent = 'Guardando…';
            const { data, error } = await client.from('blacklist').insert([draft]).select(fields)
                .abortSignal(AbortSignal.timeout(20000)).single();
            if (!active()) return;
            if (error?.code === '23505') return duplicate();
            if (error || !data) throw Error();
            report.close();
            form.reset();
            type = '';
            search.value = '';
            byId('order').value = 'desc';
            page = 1;
            if (!addEntry(data)) filterList();
            toast(`${format(number)} se añadió a la lista negra.`);
        } catch {
            if (active()) formError('No se pudo confirmar el bloqueo. Actualiza la lista antes de volver a intentarlo.');
        } finally {
            saving = false;
            submit.disabled = byId('edit').disabled = report.querySelector('.close').disabled = false;
            if (pending) submit.textContent = 'Confirmar bloqueo';
        }
    };

    function status(title, info = '', login = false, retry = false) {
        byId('status-title').textContent = title;
        byId('status-info').textContent = info;
        byId('login').hidden = !login;
        byId('retry').hidden = !retry;
        byId('status').hidden = !title;
        byId('actions').hidden = byId('results').hidden = !!title;
    }
    function lock() {
        token = null;
        ready = false;
        if (channel) client.removeChannel(channel);
        channel = null;
        byId('connection').hidden = byId('refresh-list').hidden = true;
        for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
        entries = [];
        filtered = [];
        incoming = [];
        currentReport = pending = exportSets = null;
        search.value = '';
        form.reset();
        byId('reports').replaceChildren();
        byId('share-link').removeAttribute('href');
        for (const node of document.querySelectorAll('.full-reason,#detail-phone,#detail-author,#confirm-phone,#toast-region')) node.textContent = '';
        status('Inicia sesión en la tienda', 'Abre el Radar de riesgos desde tu cuenta para consultar o reportar un número.', true);
    }
    function active() {
        if (token && token === secure.token() && (!secure.expiresAt() || secure.expiresAt() > Date.now())) return true;
        lock();
        return false;
    }
    window.addEventListener('storage', event => {
        if (token && (event.key === 'pth_secure_token' || event.key === null)) active();
    });
    window.addEventListener('pth:session-changed', () => { if (token) active(); });
    window.addEventListener('pageshow', event => { if (event.persisted && token && active()) load(); });

    function addEntry(row) {
        const entry = indexRow(row);
        if (loading) incoming.push(entry);
        if (!ready || entries.some(other => other.key === entry.key)) return false;
        const index = entries.findIndex(other => other.time <= entry.time);
        entries.splice(index < 0 ? entries.length : index, 0, entry);
        filterList(false);
        return true;
    }
    function connect() {
        const connection = byId('connection');
        let interrupted = false;
        connection.hidden = byId('refresh-list').hidden = false;
        channel = client.channel('blacklist-alerts')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'blacklist' }, ({ new: row }) => {
                if (!token || !active() || !row?.telefono || !row.created_at) return;
                if (addEntry(row) && row.reportado_por !== reporter) toast(`Nuevo reporte de ${format(canonical(row.telefono))}.`);
            })
            .subscribe(state => {
                if (!token) return;
                const live = state === 'SUBSCRIBED';
                connection.classList.toggle('live', live);
                connection.textContent = live ? 'En vivo' : 'Sin alertas';
                connection.title = live ? 'Alertas en tiempo real' : 'Alertas en pausa. Actualiza la lista manualmente.';
                if (live && interrupted && ready) load();
                interrupted = !live;
            });
    }

    async function load() {
        if (loading || saving || !active()) return;
        loading = true;
        incoming = [];
        byId('refresh-list').disabled = true;
        document.querySelector('.lookup').classList.add('scanning');
        if (!ready) status('Cargando reportes…');
        const rows = new Map();
        try {
            // A server row limit must never turn a later match into "Sin coincidencias".
            let offset = 0, total;
            do {
                const { data, count, error } = await client.from('blacklist')
                    .select(fields, offset ? {} : { count: 'exact' })
                    .order('created_at', {ascending: false}).order('telefono')
                    .range(offset, offset + 999).abortSignal(AbortSignal.timeout(20000));
                if (!active()) return;
                if (error || !data || (!data.length && (offset || count))) throw Error();
                if (!offset) total = count ?? data.length;
                for (const row of data) {
                    const entry = indexRow(row);
                    rows.set(entry.key, entry);
                }
                offset += data.length;
            } while (offset < total);
            for (const entry of incoming) rows.set(entry.key, entry);
            entries = [...rows.values()].sort((a, b) => b.time - a.time);
            ready = true;
            filterList(false);
            status('');
        } catch {
            if (!active()) return;
            ready = false;
            status('No se pudo actualizar la lista', 'Comprueba tu conexión y vuelve a intentarlo.', false, true);
        } finally {
            incoming = [];
            loading = false;
            byId('refresh-list').disabled = false;
            document.querySelector('.lookup').classList.remove('scanning');
        }
    }

    async function start() {
        status('Comprobando tu sesión…');
        try {
            if (!secure.token()) return lock();
            const profile = await secure.restore();
            if (!profile?.id || !profile.nombre || profile.estado !== 'activo' || profile.activo === false || profile.rol === 'mensajero') return lock();
            token = secure.token();
            if (!active()) return;
            reporter = profile.nombre.slice(0, 80);
            client = window.supabase.createClient('https://ljqwaovevfatkiigirhf.supabase.co',
                'sb_publishable_DAuFcu0JjUo15yLDAev3MQ_9x5GIVXt');
            connect();
            await load();
        } catch {
            if (secure && !secure.token()) return lock();
            status('No se pudo abrir el radar', 'Comprueba tu conexión y vuelve a intentarlo.', false, true);
        }
    }
    byId('retry').onclick = () => channel ? load() : start();
    byId('refresh-list').onclick = load;
    byId('close-radar').onclick = event => {
        if (window.opener && !window.opener.closed) {
            event.preventDefault();
            window.close();
        } else if (document.referrer.startsWith(location.origin + '/') && history.length > 1) {
            event.preventDefault();
            history.back();
        }
    };
    start();
})();
