(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const entry = byId('private-review-entry');
    const lock = byId('review-lock');
    if (!entry && !lock) return;
    const endpoint = 'https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/investment-review';
    const publishable = 'sb_publishable_DAuFcu0JjUo15yLDAev3MQ_9x5GIVXt';
    const login = 'Inicia sesión en la tienda con tu cuenta autorizada. Vuelve aquí y pulsa «Comprobar acceso».';
    const closed = 'La revisión está oculta. Comprueba de nuevo tu acceso para abrirla.';
    const failed = 'No se pudo verificar la sesión. Comprueba la conexión e inténtalo otra vez.';
    let iframe, controller, deadline, generation = 0, resume = false;

    function clear(message, pending = false) {
        generation++;
        controller?.abort();
        controller = null;
        clearTimeout(deadline);
        iframe?.remove();
        iframe = null;
        if (entry) {
            entry.hidden = true;
            return;
        }
        lock.hidden = false;
        byId('review-tools').hidden = true;
        byId('review-status').textContent = message;
        byId('review-retry').hidden = pending;
    }

    async function openReview() {
        if (document.hidden) { resume = true; return; }
        resume = false;
        clear('Comprobando el acceso…', true);
        const version = generation;
        try {
            const token = localStorage.getItem('pth_secure_token');
            if (!token) return clear(login);
            // This hint only avoids extra requests on other vault accounts.
            // The server resolves the bearer and checks both role and membership.
            if (entry && JSON.parse(localStorage.getItem('pth_session') || 'null')?.data?.rol !== 'superadmin') return;
            const started = performance.now();
            const request = new AbortController();
            controller = request;
            const timeout = setTimeout(() => request.abort(), 15000);
            let response, result;
            try {
                response = await fetch(endpoint + (entry ? '?check=1' : ''), {
                    method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error',
                    referrerPolicy: 'no-referrer', signal: request.signal,
                    headers: { apikey: publishable, authorization: 'Bearer ' + token },
                });
                if (response.ok) result = await response.json();
            } finally {
                clearTimeout(timeout);
            }
            if (generation !== version) return;
            controller = null;
            if (document.hidden || token !== localStorage.getItem('pth_secure_token')) return clear(closed);
            if (response.status === 401) return clear(login);
            if (response.status === 403) return clear('Tu cuenta no tiene acceso a esta revisión.');
            const remaining = result?.ttl - (performance.now() - started);
            if (!response.ok || !Number.isFinite(remaining) || remaining <= 0) return clear(failed);
            deadline = setTimeout(() => clear(closed), Math.min(remaining, 900000));
            if (entry) {
                entry.hidden = false;
                return;
            }
            if (typeof result.documentHTML !== 'string' || !result.documentHTML) return clear(failed);
            // The review contains no executable code. Keep it isolated even from
            // the parent document and never persist it in history or web storage.
            iframe = document.createElement('iframe');
            iframe.title = 'Inversiones · Revisión de solo lectura';
            iframe.setAttribute('sandbox', '');
            iframe.referrerPolicy = 'no-referrer';
            iframe.srcdoc = result.documentHTML;
            document.body.append(iframe);
            lock.hidden = true;
            byId('review-tools').hidden = false;
        } catch {
            if (generation === version) clear(failed);
        }
    }

    function suspend() {
        resume = resume || !!controller || !!iframe || !!entry;
        clear(closed);
    }
    function restore() { if (resume && !document.hidden) openReview(); }
    function sessionChanged() {
        resume = false;
        clear(closed);
        if (entry) openReview();
    }
    window.addEventListener('storage', event => {
        if (!event.key || event.key === 'pth_secure_token' || event.key === 'pth_session') sessionChanged();
    });
    window.addEventListener('pth:session-changed', sessionChanged);
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', restore);
    window.addEventListener('offline', () => { resume = false; clear(failed); });
    if (entry) window.addEventListener('online', openReview);
    document.addEventListener('visibilitychange', () => document.hidden ? suspend() : restore());
    if (lock) {
        byId('review-retry').onclick = openReview;
        byId('lock-review').onclick = () => { resume = false; clear(closed); byId('review-retry').focus(); };
    }
    openReview();
})();
