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
    let iframe, controller, deadline, generation = 0, resume = false, disposePanel;
    const guest = () => !entry && location.hash === '#consulta';

    function clear(message, pending = false) {
        generation++;
        controller?.abort();
        controller = null;
        clearTimeout(deadline);
        iframe?.remove();
        iframe = null;
        disposePanel?.();
        disposePanel = null;
        if (entry) {
            entry.hidden = true;
            return;
        }
        lock.hidden = false;
        byId('review-tools').hidden = true;
        byId('review-status').textContent = message;
        byId('review-retry').hidden = pending || guest();
        byId('guest-login').hidden = !guest() || pending;
        byId('guest-link').hidden = guest() || pending;
        byId('vault-link').hidden = guest();
        byId('store-link').hidden = guest();
        byId('guest-code').value = '';
        byId('lock-review').textContent = guest() ? 'Cerrar consulta' : 'Ocultar revisión';
    }

    async function openReview(code, reopen) {
        if (document.hidden) { resume = true; return; }
        resume = false;
        clear('Comprobando el acceso…', true);
        const version = generation;
        try {
            const external = guest();
            if (external && typeof code !== 'string') return clear('Acceso individual de solo lectura');
            const token = external ? null : localStorage.getItem('pth_secure_token');
            if (!external && !token) return clear(login);
            // This hint only avoids extra requests on other vault accounts.
            // The server resolves the bearer and checks both role and membership.
            if (entry && JSON.parse(localStorage.getItem('pth_session') || 'null')?.data?.rol !== 'superadmin') return;
            const started = performance.now();
            const request = new AbortController();
            controller = request;
            const timeout = setTimeout(() => request.abort(), 22000);
            let response, result;
            try {
                response = await fetch(endpoint + (entry ? '?check=1' : external ? '?consulta=1' : ''), {
                    method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error',
                    referrerPolicy: 'no-referrer', signal: request.signal,
                    headers: external ? {apikey:publishable,'content-type':'application/json'} :
                      { apikey: publishable, authorization: 'Bearer ' + token },
                    body: external ? JSON.stringify({code}) : undefined,
                });
                if (response.ok) result = await response.json();
            } finally {
                clearTimeout(timeout);
            }
            if (generation !== version) return;
            controller = null;
            if (document.hidden || (!external && token !== localStorage.getItem('pth_secure_token'))) return clear(closed);
            if (external && response.status === 403) return clear('El código es incorrecto, venció o se revocó.');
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
            if (!external && result.panel && window.PTHInvestmentPanel) {
                const save = async payload => {
                    if (version!==generation || document.hidden || token!==localStorage.getItem('pth_secure_token')) {
                        clear(closed);
                        throw Error(closed);
                    }
                    const r = await fetch(endpoint+'?panel=1', {method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
                        referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000),
                        headers:{apikey:publishable,authorization:'Bearer '+token,'content-type':'application/json'},
                        body:JSON.stringify(payload)});
                    const out=await r.json();
                    if(version!==generation) throw Error(closed);
                    if([401,403].includes(r.status)) {clear(login);throw Error(login);}
                    if(!r.ok) throw Error(out.error || 'No se pudo confirmar. Actualiza la vista antes de repetir.');
                    return out;
                };
                disposePanel = window.PTHInvestmentPanel(result.panel,iframe,save,
                    state=>openReview(undefined,state),reopen);
            }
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
        window.addEventListener('hashchange',()=>openReview());
        byId('guest-form').onsubmit = e => {
            e.preventDefault();
            if (guest()) openReview(byId('guest-code').value.trim());
        };
        byId('review-retry').onclick = openReview;
        byId('lock-review').onclick = () => { resume = false; clear(closed); byId('review-retry').focus(); };
    }
    openReview();
})();
