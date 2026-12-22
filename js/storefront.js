// Resource URLs carry their versions; opening the store never reloads the page.
    // === 2. CÓDIGO DE LIMPIEZA DE EMERGENCIA ===
    (function() {
        const urlParams = new URLSearchParams(window.location.search);
        // Si la URL tiene ?limpiar=true, borramos todo
        if (urlParams.get('limpiar') === 'true') {
            localStorage.removeItem('pth_referrer');
            localStorage.removeItem('pth_referrer_smart');
            localStorage.removeItem('pth_session');
            alert("✅ MEMORIA RESETEADA: Se ha borrado el rastro anterior.");
            // Recargar la página limpia
            window.location.href = window.location.origin + window.location.pathname;
        }
    })();

        // === CÓDIGO DE LIMPIEZA DE EMERGENCIA ===
(function() {
    const urlParams = new URLSearchParams(window.location.search);
    // Si la URL tiene ?limpiar=true, borramos todo
    if (urlParams.get('limpiar') === 'true') {
        localStorage.removeItem('pth_referrer');
        localStorage.removeItem('pth_referrer_smart');
        localStorage.removeItem('pth_session');
        alert("✅ MEMORIA RESETEADA: Se ha borrado el rastro del comercial anterior. Ahora la web está limpia.");
        // Recargar la página limpia
        window.location.href = window.location.origin + window.location.pathname;
    }
})();
// =========================================


    // The shared SDK and public revision start in catalogue-start.js.
    let sellerAlerts = null;
    function syncSellerAlerts() {
        if (!window.PTHSecureData.token() || !window.PTHSecureData.accountId() || offlineStorefront.usingCopy()) {
            if (sellerAlerts) supabaseClient.removeChannel(sellerAlerts);
            sellerAlerts = null;
            return;
        }
        if (sellerAlerts) return;
    // Alertas del Radar para gestores conectados en cualquier sección de la tienda.
    sellerAlerts = supabaseClient
        .channel('global-blacklist-alerts')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'blacklist' }, payload => {
            let activeSession = null;
            try {
                activeSession = JSON.parse(localStorage.getItem('pth_session') || 'null');
            } catch (error) {
                console.warn('No se pudo leer la sesión para la alerta del Radar.', error);
            }
            if (!activeSession) return;

            const reportedBy = payload.new?.reportado_por || 'Otro gestor';
            if (reportedBy === activeSession.name) return;

            const phoneDigits = String(payload.new?.telefono || '').replace(/\D/g, '');
            const phoneLabel = phoneDigits.length === 8 ? `+53 ${phoneDigits}` : `+${phoneDigits}`;
            const alertBox = document.createElement('div');
            alertBox.setAttribute('role', 'alert');
            alertBox.className = 'fixed bottom-4 left-4 right-4 md:left-auto md:w-96 z-[1000] rounded-2xl border border-red-400 bg-red-950 px-5 py-4 text-white shadow-2xl';

            const title = document.createElement('p');
            title.className = 'font-black uppercase tracking-wide text-sm';
            title.textContent = '🚨 Nuevo número problemático';
            const detail = document.createElement('p');
            detail.className = 'mt-1 text-xs font-bold text-red-100';
            detail.textContent = `${reportedBy} reportó ${phoneLabel}. Ya quedó bloqueado para comprar.`;
            alertBox.append(title, detail);
            document.body.appendChild(alertBox);
            setTimeout(() => alertBox.remove(), 9000);
        })
        .subscribe(status => {
            if (status === 'CHANNEL_ERROR') console.warn('Las alertas del Radar en tiempo real no están disponibles.');
        });
    }
    window.addEventListener('pth:session-changed', () => {
        if (sellerAlerts) supabaseClient.removeChannel(sellerAlerts);
        sellerAlerts = null;
    });

async function checkShortLinks() {
    const slug = new URLSearchParams(window.location.search).get('s');
    if (!slug) { sessionStorage.removeItem('pth_redirecting'); return false; }
    try {
        sessionStorage.setItem('pth_redirecting', 'true');
        if (!window.PTHShortLinks) throw Error('Enlaces no disponibles.');
        const resolved = await window.PTHShortLinks.resolve(slug);
        const target = new URL(resolved.url);
        // Original UUID wins over labels and remembered parent/customer ownership.
        if (!target.searchParams.has('invitado_por') && !window.PTHAffiliate.incoming(target.search) && resolved.row.gestor && target.origin === 'https://paratuhogar.org') {
            target.searchParams.set('ref', resolved.row.gestor);
        }
        window.location.replace(target.href);
    } catch (_) {
        sessionStorage.removeItem('pth_redirecting');
        document.getElementById('pth-short-link-error')?.remove();
        const panel = document.createElement('section');
        panel.id = 'pth-short-link-error'; panel.setAttribute('role', 'alert');
        panel.style.cssText = 'position:fixed;inset:0;z-index:20000;background:#f8fafc;display:grid;place-content:center;padding:24px;text-align:center;color:#102b4e';
        const title = document.createElement('h1'); title.textContent = 'No pudimos abrir este enlace';
        const detail = document.createElement('p'); detail.textContent = 'Comprueba la conexión y reintenta. No se cambiará el comercial de este enlace.';
        const retry = document.createElement('button'); retry.textContent = 'Reintentar'; retry.onclick = () => window.location.reload();
        panel.append(title, detail, retry); document.body.append(panel);
    }
    // An unresolved referral cannot fall through into an anonymous checkout.
    return true;
}

// The startup handler resolves short links once before attribution/catalogue.


    const MASTER_KEY = "HOGAR2025";
    const ADMIN_SECRET_KEY = "ANGEL_ORO"; // <--- Esta línea corrige el ReferenceError

    const _0xaf21 = "NTIwMl9OSU1EQV9PUlA=";
    const getAccess = () => atob(_0xaf21).split('').reverse().join('');


    let productosRaw = [], catalogSourceProducts = [], cart = [], selectedProduct = null;
    let catalogLastSyncAt = null;
    let comparisonProductIds = [];
    let detailRelatedProducts = [];
    let cupRate = 450, showInCUP = false, activeCategory = 'TODOS';

    const lowConnectivityStorage = (() => { try { return localStorage; } catch (_) { return null; } })();
    const lowConnectivity = window.PTHLowConnectivity.create(lowConnectivityStorage);
    const offlineStorefront = window.PTHOfflineStorefrontAdapter.create({
        root: window, publicCopy: () => lowConnectivity.readPublic(),
        onClear: () => {
            productosRaw = []; catalogSourceProducts = []; selectedProduct = null; crmClients = []; checkoutClientChoices?.destroy(); checkoutClientChoices = null; crmLoadVersion++;
            tarifasMensajeria = {}; tarifasMensajeriaAdminRaw = [];
            tariffAdminReady = false; ++tariffLoadVersion;
            const addZone = document.getElementById('add-tariff-zone');
            if (addZone) addZone.disabled = true;
            document.getElementById('list-gestor-precios')?.replaceChildren();
            window.currentUserData = null; window.gestorName = null; window.isAdmin = false;
            document.getElementById('crm-datalist')?.replaceChildren();
            document.getElementById('checkout-form')?.reset();
            document.getElementById('cart-modal')?.classList.add('hidden');
            document.getElementById('detail-modal')?.classList.add('hidden');
            document.getElementById('sec-admin-master')?.classList.add('hidden');
            document.getElementById('sec-dashboard')?.classList.add('hidden');
            document.getElementById('gestor-command-center')?.classList.add('hidden');
            document.getElementById('productos-container')?.replaceChildren();
            document.getElementById('category-list')?.replaceChildren();
        }
    });
    window.PTHOfflineStorefront = offlineStorefront;
    const reconnectOfflineStorefront = () => offlineStorefront.reconnect(async () => {
        await loadProducts();
        if (!offlineStorefront.usingCopy()) {
            if (!window.isAdmin && window.currentUserData?.id && !commissionAccount) {
                setCommissionAccount(window.currentUserData);
                void loadMyPayoutRequests(true);
            }
            await loadTarifasMensajeria();
            if (!document.getElementById('cart-modal')?.classList.contains('hidden')) await loadClientCRM();
        }
    });
    window.addEventListener('online', reconnectOfflineStorefront);
    window.addEventListener('focus', reconnectOfflineStorefront);
    window.addEventListener('offline', () => { void loadProducts(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void reconnectOfflineStorefront(); });
    setInterval(() => { if (!document.hidden) void reconnectOfflineStorefront(); }, 15000);
    let newCartOwner = null;
    let newCartOwnerBound = false;
    let newCartRevision = null;
    let publicCatalogueRefresh = null;
    let volatileCheckoutIntent = null;
    let newCheckoutShippingOverride = null;
    let dataSavingEnabled = Boolean(lowConnectivity.saving(navigator.connection));
    window.PTHDataSaving = { enabled: () => dataSavingEnabled };

    function currentNewCartOwner() { return window.PTHSecureData.accountId() || null; }
    function bindNewCartAccount(event) {
        const owner = currentNewCartOwner();
        if (newCartOwnerBound && owner !== newCartOwner) {
            cart = [];
            newCartRevision = null;
            document.getElementById('cart-count').textContent = '0';
            // Logout removes the departing account's local draft. Other accounts
            // are never restored by name or copied into the visitor cart.
            // The departing account's draft stays isolated until that account returns.
            document.getElementById('cart-modal')?.classList.add('hidden');
            document.getElementById('checkout-form')?.reset();
        }
        const accountChanged = owner !== newCartOwner;
        newCartOwner = owner;
        newCartOwnerBound = true;
        if (accountChanged) restoreAccountFormDraft(owner);
    }
    window.addEventListener('pth:session-changed', bindNewCartAccount);
    function persistNewCartDraft() {
        if (window.PTHPendingCheckoutUI?.localForm()) return;
        bindNewCartAccount();
        if (lowConnectivity.wasSent(newCartOwner,newCartRevision)) {
            cart = []; newCartRevision = null;
            document.getElementById('cart-count').textContent = '0';
        }
        const ok = lowConnectivity.saveDraft(newCartOwner, cart);
        newCartRevision = lowConnectivity.readDraft(newCartOwner)?.intentId || null;
        const note = document.getElementById('pth-cart-draft-note');
        if (note) note.textContent = ok
            ? 'El carrito guarda solo productos y cantidades en este dispositivo. No es un pedido enviado.'
            : 'No se pudo guardar el carrito en este dispositivo. Mantén esta pestaña abierta.';
    }
    function resumeSalesStart(view) {
        if (!view || catalogLoadError || offlineStorefront.usingCopy()) return;
        const input = document.getElementById('search-bar');
        if (input && view.search) {
            input.value = view.search;
            activeCategory = 'TODOS';
            renderProducts();
            if (view.focus) input.focus({preventScroll:true});
        }
        if (!view.lines.length) return;
        bindNewCartAccount();
        if (cart.length || window.PTHPendingCheckoutUI?.cartLocked() || window.PTHPendingCheckoutUI?.localForm()
            || readNewCheckoutOutcome()?.attempt) return;
        // Keep the draft recoverable if any item changed. The full catalogue
        // supplies all commercial fields, shipping and the commission pool.
        const confirmed = [];
        for (const line of view.lines) {
            const p = productosRaw.find(product => product.id === line.id);
            if (!isProductCurrentlyAvailable(p) || Number(p.precio) !== line.amount
                || Math.abs(Number(p.comision || 0) - line.gain) > .005 || p.categoria !== line.categoria) {
                renderLowConnectivityPanel();
                alert('Cambió la disponibilidad, el precio o la comisión. Revisa los productos del borrador antes de continuar.');
                return;
            }
            const pool = Number(p.comision_original_pool || p.comision || 0);
            confirmed.push({...p, qty:line.qty, precio_venta:Number(p.precio), comision_actual:Number(p.comision || 0),
                comision_original_pool:pool, comision_original_pool_base:pool,
                shipping_linea:(parseFloat(p.mensajeria) || 0) * line.qty, cup_extra:p.cup_extra || 0});
        }
        cart = confirmed;
        newCartRevision = view.revision;
        document.getElementById('cart-count').textContent = String(cart.reduce((n,line) => n + line.qty,0));
        persistNewCartDraft();
        renderLowConnectivityPanel();
        if (view.checkout) toggleCartModal(true);
    }
    function recoverNewCartDraft() {
        bindNewCartAccount();
        const draft = lowConnectivity.readDraft(newCartOwner);
        if (!draft || cart.length) return;
        newCartRevision = draft.intentId;
        const missing = draft.lines.filter(line => !productosRaw.some(p => p.id === line.id && isProductCurrentlyAvailable(p)));
        if (missing.length) { alert('Algunos productos del borrador ya no están disponibles. Actualiza el catálogo antes de recuperarlo.'); return; }
        cart = draft.lines.map(line => {
            const product = productosRaw.find(p => p.id === line.id);
            return { ...product, qty: line.qty, precio_venta: Number(product.precio), comision_actual: Number(product.comision || 0), comision_original_pool: Number(product.comision_original_pool || product.comision || 0), shipping_linea: 0 };
        });
        document.getElementById('cart-count').textContent = String(cart.reduce((sum,line) => sum + line.qty,0));
        renderLowConnectivityPanel(); toggleCartModal(true);
    }
    window.addEventListener('storage', event => {
        if (event.key?.startsWith('pth_new_cart_sent_v1:') && lowConnectivity.wasSent(newCartOwner,newCartRevision)) {
            cart = []; newCartRevision = null; document.getElementById('cart-count').textContent = '0';
            document.getElementById('cart-modal')?.classList.add('hidden');
            renderLowConnectivityPanel();
        }
    });
    function renderLowConnectivityPanel() {
        const grid = document.getElementById('productos-container');
        if (!grid) return;
        bindNewCartAccount();
        let panel = document.getElementById('pth-low-data-panel');
        if (!panel) { panel = document.createElement('aside'); panel.id = 'pth-low-data-panel'; panel.className = 'pth-low-data-panel'; grid.before(panel); }
        const focusId = document.getElementById('pth-offline-options')?.contains(document.activeElement) ? document.activeElement.id : '';
        panel.replaceChildren();
        const cards = document.createElement('div'); cards.className = 'pth-connectivity-cards';
        const savingCard = document.createElement('section'); savingCard.className = 'pth-connectivity-card';
        savingCard.setAttribute('aria-labelledby', 'pth-data-saving-heading');
        const heading = document.createElement('div'); heading.className = 'pth-connectivity-heading';
        const title = document.createElement('h3'); title.id = 'pth-data-saving-heading'; title.textContent = 'Ahorro de datos';
        const state = document.createElement('span'); state.className = 'pth-data-saving-state';
        state.dataset.enabled = String(dataSavingEnabled); state.setAttribute('role', 'status');
        state.textContent = dataSavingEnabled ? 'Activado' : 'Desactivado';
        heading.append(title, state);
        const explanation = document.createElement('p'); explanation.id = 'pth-data-saving-description';
        explanation.textContent = dataSavingEnabled
            ? 'Verás miniaturas ligeras. Las fotos en alta calidad solo se cargan al tocarlas.'
            : 'Las fotos de los productos se cargan automáticamente al recorrer el catálogo.';
        const toggle = document.createElement('button'); toggle.type = 'button'; toggle.id = 'pth-data-saving-toggle';
        toggle.className = 'pth-connectivity-action pth-data-saving-action';
        toggle.setAttribute('aria-label', 'Ahorro de datos'); toggle.setAttribute('aria-pressed', String(dataSavingEnabled));
        toggle.setAttribute('aria-describedby', explanation.id);
        toggle.textContent = dataSavingEnabled ? 'Desactivar ahorro' : 'Activar ahorro';
        toggle.onclick = async () => {
            if (dataSavingEnabled && window.PTHLoadPhotoMap) {
                toggle.disabled = true;
                await window.PTHLoadPhotoMap();
                if (!toggle.isConnected) return;
            }
            if (dataSavingEnabled) window.PTHShowHomePicture?.();
            dataSavingEnabled = !dataSavingEnabled; lowConnectivity.setSaving(dataSavingEnabled);
            document.documentElement.toggleAttribute('data-pth-light',dataSavingEnabled);
            renderLowConnectivityPanel(); renderProducts();
        };
        savingCard.append(heading, toggle);
        const savedCard = document.createElement('section'); savedCard.className = 'pth-connectivity-card';
        savedCard.setAttribute('aria-labelledby', 'pth-saved-catalog-heading');
        const savedTitle = document.createElement('h3'); savedTitle.id = 'pth-saved-catalog-heading'; savedTitle.textContent = 'Tu web sin conexión';
        const localCopy = window.PTHOfflineStorefront?.current();
        const copy = localCopy || lowConnectivity.readPublic(), copyDate = document.createElement('p');
        copyDate.id = 'pth-saved-catalog-date'; copyDate.className = 'pth-saved-catalog-date';
        if (copy) {
            const date = document.createElement('time'); date.dateTime = new Date(copy.savedAt).toISOString();
            date.textContent = new Date(copy.savedAt).toLocaleString('es-CU', {timeZone:'America/Havana',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
            copyDate.append('Datos guardados: ', date);
        } else copyDate.textContent = 'Conéctate una vez para preparar este teléfono.';
        const copyHelp = document.createElement('p'); copyHelp.id = 'pth-saved-catalog-description';
        copyHelp.textContent = currentNewCartOwner()
            ? 'Este teléfono prepara automáticamente tus productos, clientes propios y entregas después de entrar con conexión. Comprueba el aviso de preparación antes de salir sin señal.'
            : 'Este catálogo se abre aquí con los productos previamente descargados. Para preparar pedidos sin conexión, entra primero en tu cuenta y guarda tus datos de trabajo.';
        const warning = document.createElement('p'); warning.id = 'pth-saved-catalog-warning'; warning.className = 'pth-saved-catalog-warning';
        warning.textContent = 'La tienda comprueba precios, disponibilidad y mensajería al recibir el pedido. Sin conexión se verán las fotos ya guardadas en este dispositivo.';
        savedCard.append(savedTitle, copyDate);
        cards.append(savingCard, savedCard);
        const helpContent = document.getElementById('pth-offline-help-content');
        if (helpContent) {
            let explanations = document.getElementById('pth-connectivity-explanations');
            if (!explanations) { explanations = document.createElement('div'); explanations.id = 'pth-connectivity-explanations'; helpContent.append(explanations); }
            explanations.replaceChildren(explanation, copyHelp, warning);
        }
        // Keep existing manual receipt/cart actions separate from the copy's date.
        const status = document.createElement('p'); status.setAttribute('role', 'status'); status.className = 'pth-connectivity-status';
        document.getElementById('pth-offline-options')?.querySelector('.pth-connectivity-cards')?.remove();
        document.getElementById('pth-offline-options')?.append(cards);
        panel.append(status);
        const expiredOwner = window.PTHSecureData.expiredCheckoutOwner?.();
        if (expiredOwner && !currentNewCartOwner()) {
            let pending; try { pending = JSON.parse(checkoutStorage?.getItem('pth_checkout_submission_token:' + expiredOwner + ':outcome') || 'null'); } catch (_) {}
            if (pending?.attempt) {
                const check = document.createElement('button'); check.type = 'button'; check.textContent = 'Comprobar mi envío pendiente';
                check.onclick = async () => { check.disabled = true; try {
                    const result = await window.PTHSecureData.checkout({operation:'receipt',attempt:pending.attempt});
                    if (result.error) status.textContent = getCheckoutFailureMessage(result.error);
                    else status.textContent = result.data.complete ? 'Envío confirmado: ' + result.data.confirmed.map(row=>row.reference).join(', ') : 'Todavía no se confirmó todo el envío. Vuelve a entrar en tu cuenta antes de reintentar.';
                } catch (_) { status.textContent = 'No se pudo comprobar el recibo. Reintenta cuando tengas conexión.'; } finally { check.disabled = false; } };
                panel.appendChild(check);
            }
        }
        const savedDraft = !cart.length && lowConnectivity.readDraft(newCartOwner);
        if (savedDraft) {
            const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Recuperar mi carrito'; button.onclick = recoverNewCartDraft;
            button.dataset.draftUnits = String(savedDraft.lines.reduce((n, line) => n + Number(line.qty), 0));
            panel.appendChild(button);
        }
        if (focusId) document.getElementById(focusId)?.focus({preventScroll:true});
    }
    function cachePublicCatalogue(rows, anonymousSource, savedAt) {
        if (anonymousSource) { lowConnectivity.savePublic(rows, savedAt); renderLowConnectivityPanel(); return; }
        const existing = lowConnectivity.readPublic();
        if (existing && !existing.stale || publicCatalogueRefresh) return;
        publicCatalogueRefresh = window.PTHPublicCatalog.fetch().then(rows => {
            lowConnectivity.savePublic(rows); renderLowConnectivityPanel();
        }).catch(() => {}).finally(() => { publicCatalogueRefresh = null; });
    }



    const urlParams = new URLSearchParams(window.location.search);
    const gestorName = urlParams.get('ref') || urlParams.get('gestor');
    const gestorTel = urlParams.get('contact') || urlParams.get('tel');
    const isAdmin = urlParams.get('admin') === 'true';

    // ==========================================
    // SENSOR DE ORIGEN DE TRÁFICO (INDETECTABLE)
    // ==========================================
    (function detectarOrigenOrganico() {
        // Usamos sessionStorage para que se borre si cierran el navegador
        if (!sessionStorage.getItem('pth_origen_trafico')) {
            const ref = document.referrer.toLowerCase();
            let origen = 'directo'; // Por defecto asumimos que escribió la URL a mano

            if (ref.includes('facebook') || ref.includes('fb.') || ref.includes('instagram') || ref.includes('ig.')) {
                origen = 'social'; // Viene de redes sociales
            } else if (ref.includes('google') || ref.includes('bing') || ref.includes('yahoo')) {
                origen = 'buscador'; // Viene buscando en Google
            } else if (ref.includes('whatsapp') || ref.includes('wa.me') || ref.includes('android-app://com.whatsapp')) {
                origen = 'whatsapp'; // Viene de un chat de WhatsApp
            }

            sessionStorage.setItem('pth_origen_trafico', origen);
        }
    })();
    // ==========================================

    // --- LÓGICA DE INICIO Y RECUPERACIÓN DE SESIÓN ---
   window.addEventListener('DOMContentLoaded', async () => {

    // === INICIO LÓGICA SPLASH SCREEN ===
    // --- CAPTURAR INVITACIÓN DE SUBGESTOR ---
        const urlParamsInvite = new URLSearchParams(window.location.search);


    // ... aquí sigue tu código original (await checkShortLinks(); etc...)
    // 1. Procesar identificación (Link corto y Referral) primero
    if (await checkShortLinks()) { window.PTHStartupView?.finish(); return; }
    if (navigator.onLine !== false) await initSmartReferral();

    // The early cart and identity checks never wait for optional presentation files.
    if (document.documentElement?.hasAttribute('data-pth-work-loading') && !window.PTHSalesStart?.hasItems()) {
        requestAnimationFrame(loadGestorOrder);
    }

    try {
        if (navigator.onLine === false || !window.PTHSecureData.token() && window.PTHSecureData.offlineProfile?.()) {
            if (!await offlineStorefront.fallback()) throw Object.assign(Error('Conecta una vez para guardar el catálogo de esta cuenta. Si ya lo guardaste, comprueba que tu sesión sigue vigente.'), {code:'OFFLINE_COPY_MISSING'});
        } else {
            const early = await window.PTHSalesStart?.session;
            if (early?.error) throw early.error;
            await window.PTHSecureData.restore();
            if (!window.PTHSecureData.token() && window.PTHSecureData.offlineProfile?.()) await offlineStorefront.fallback();
        }
    }
    catch (error) {
        if (!await offlineStorefront.fallback(error)) {
            catalogLoadError = { error, reload: true };
            showCatalogLoadError(error, true);
            renderLowConnectivityPanel();
            window.PTHStartupView?.finish();
            return;
        }
    }
    const savedSession = localStorage.getItem('pth_session') || (offlineStorefront.current()?.profile ? JSON.stringify({name:offlineStorefront.current().profile.nombre,isAdmin:false,data:offlineStorefront.current().profile}) : null);
    const needsSessionLogin = navigator.onLine !== false && !window.PTHSecureData.token()
        && (window.PTHSecureData.expiredCheckoutOwner?.() || window.PTHSecureData.sessionExpired?.());
    if (savedSession) {
        // Solo los usuarios internos necesitan gráficas, Excel, editor, ZIP y PDF.
        // La sesión puede continuar aunque una herramienta secundaria no cargue.
        const s = JSON.parse(savedSession);
        window.currentUserData = s.data || {};
        // Preserve parallel startup; the pending view follows rendering, not authorization.
        Promise.resolve(setupSession(s.name, s.isAdmin)).then(
            () => window.PTHStartupView?.finish(),
            // Optional report failures must not hide the verified work area.
            () => window.PTHStartupView?.finish()
        );
        loadInternalAssets();
    } else {
        const overlay = document.getElementById('login-overlay');
        if (overlay && !needsSessionLogin) {
            if(urlParamsInvite.get('registro')==='gestor'){
                overlay.classList.remove('hidden');
                toggleLoginMode('register');
            }else overlay.classList.add('hidden');
        }
        window.gestorName = null;
        window.isAdmin = false;
        window.currentUserData = null;
        loadProducts();
        window.PTHStartupView?.finish();
    }
    if (needsSessionLogin) openLoginModal('Tu sesión venció. Vuelve a entrar para continuar. Tus pedidos pendientes se conservan en este teléfono.');

    initAutoSaveSystem();
    bindNewCartAccount();
    initAgentFloatingButton();

    // --- SENSOR DE INICIO DE SESIÓN CON BLOQUEO DE DUPLICADOS ---
    // Si ya enviamos el rastro en esta pestaña, no lo repetimos
    if (!sessionStorage.getItem('pth_entry_logged')) {
        sessionStorage.setItem('pth_entry_logged', 'true');
        const scheduleTracking = () => trackSpy('INICIO_SESION', 'Cliente entró a la tienda');
        if ('requestIdleCallback' in window) requestIdleCallback(scheduleTracking, { timeout: 4000 });
        else setTimeout(scheduleTracking, 1200);
    }
});

    // --- SISTEMA DE ATRIBUCIÓN (ÚLTIMO CLIC GANA) ---
    let referrerData = null;

    function initReferralSystem() {
        const incoming = window.PTHAffiliate.incoming();
        referrerData = incoming ? window.PTHAffiliate.remember(incoming) : window.PTHAffiliate.read();
    }
// Función para abrir la ventana de inicio de sesión manualmente
function openLoginModal(message = '') {
    const loginOverlay = document.getElementById('login-overlay');
    if (loginOverlay) {
        let notice = document.getElementById('pth-session-login-notice');
        if (message && !notice) {
            notice = document.createElement('p');
            notice.id = 'pth-session-login-notice';
            notice.className = 'text-sm font-bold text-amber-700 bg-amber-50 p-4 rounded-xl';
            notice.setAttribute('role', 'status');
            loginOverlay.prepend(notice);
        }
        if (notice) { notice.textContent = message; notice.hidden = !message; }
        loginOverlay.classList.remove('hidden');
        // Asegurarnos de que inicie en la pestaña de "Entrar" y no "Registrarme"
        if(typeof toggleLoginMode === 'function') toggleLoginMode('login');
    } else {
        console.error("Error: No se encontró el elemento login-overlay en el HTML");
    }
}
window.addEventListener('pth:session-changed', event => {
    if (event.reason === 'expired' && navigator.onLine !== false) {
        openLoginModal('Tu sesión venció. Vuelve a entrar para continuar. Tus pedidos pendientes se conservan en este teléfono.');
    }
});


    // Ejecutar inmediatamente al cargar el script
    initReferralSystem();



    // Función para Clientes (Botón "Entrar como Cliente")
    function enterAsClient() {
    document.getElementById('login-overlay').classList.add('hidden');
    // Si no se habían cargado los productos, los cargamos
    if (productosRaw.length === 0) loadProducts();
}

    // --- 1. LÓGICA DE ACCESO (LOGIN/REGISTRO) ---

    function toggleLoginMode(mode) {
    // 1. Obtener todos los formularios
    const fLogin = document.getElementById('form-login');
    const fRegister = document.getElementById('form-register');
    const fRecover = document.getElementById('form-recover'); // Este es el nuevo
    const fSuccess = document.getElementById('reg-success');

    // 2. Obtener los botones de las pestañas
    const btnTabLogin = document.getElementById('tab-login-btn');
    const btnTabRegister = document.getElementById('tab-register-btn');

    // 3. OCULTAR TODO POR DEFECTO (Reseteo)
    if(fLogin) fLogin.classList.add('hidden');
    if(fRegister) fRegister.classList.add('hidden');
    if(fRecover) fRecover.classList.add('hidden');
    if(fSuccess) fSuccess.classList.add('hidden');

    // 4. RESETEAR ESTILOS DE PESTAÑAS (Ponerlas grises)
    // Usamos border-transparent para que no se vea la línea azul
    const estiloInactivo = "flex-1 pb-2 font-black text-xs uppercase text-gray-400 border-b-2 border-transparent";
    const estiloActivo = "flex-1 pb-2 font-black text-xs uppercase text-primary border-b-2 border-primary";

    if(btnTabLogin) btnTabLogin.className = estiloInactivo;
    if(btnTabRegister) btnTabRegister.className = estiloInactivo;

    // 5. LÓGICA DE ACTIVACIÓN
    if (mode === 'login') {
        if(fLogin) fLogin.classList.remove('hidden');
        if(btnTabLogin) btnTabLogin.className = estiloActivo;
    }
    else if (mode === 'register') {
        if(fRegister) fRegister.classList.remove('hidden');
        const questionnaire=document.getElementById('gestor-questionnaire');
        if(questionnaire)questionnaire.hidden=!!window.PTHGestorInvitation?.current();
        showRegistrationInvitation();
        window.PTHQuestionnaire?.sync(document);
        window.PTHRegistrationSteps?.init();
        if(btnTabRegister) btnTabRegister.className = estiloActivo;
    }
    else if (mode === 'application-sent') {
        if(fSuccess) fSuccess.classList.remove('hidden');
    }
    else if (mode === 'recover') {
        // AQUÍ ESTÁ EL ARREGLO: Mostramos el form de recuperar y dejamos las pestañas apagadas
        if(fRecover) {
            fRecover.classList.remove('hidden');
        } else {
            console.error("Error: No encuentro el div con id='form-recover' en el HTML");
            alert("Error del sistema: Falta el formulario de recuperación.");
        }
    }
}

async function processRecovery() {
    alert("Para proteger tu cuenta, contacta con tu comercial o un administrador para verificar y restablecer tu acceso.");
}

    // REGISTRO DE NUEVO GESTOR
    // ==============================================================
// REGISTRO AUTOMÁTICO, ONBOARDING Y AUTO-LOGIN VIP (FRICCIÓN CERO)
// ==============================================================
// ==============================================================
// REGISTRO SEGURO (FILTRO ANTI-CLIENTES CURIOSOS)
// ==============================================================
async function showRegistrationInvitation(){
    const note=document.getElementById('reg-invitation');
    if(!note)return;
    note.hidden=!window.PTHGestorInvitation?.current();
    if(note.hidden)return;
    note.textContent='Comprobando tu invitación…';
    try{
        const parent=await window.PTHGestorInvitation.verify(supabaseClient);
        note.textContent=`Te invita ${parent.nombre}. Tu solicitud de subgestor quedará pendiente de su aprobación.`;
    }catch(error){note.textContent=error.message;}
}
let registrationBusy=false;
let registrationAttempt=null;
async function processRegister() {
    if(registrationBusy)return;
    const btn = document.getElementById('reg-submit');
    const status=document.getElementById('reg-status');
    let parentId=null;
    let questionnaire;
    if(status)status.textContent='';
    const nombre = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const tel = document.getElementById('reg-tel').value.trim();
    const pass = document.getElementById('reg-pass').value.trim();

    if(!nombre || !pass || !tel) return alert("Nombre, Teléfono y Contraseña son obligatorios.");

    btn.disabled = true;
    const originalText = btn.innerText;
    btn.innerText = "PROCESANDO REGISTRO...";
    registrationBusy=true;
    if(!registrationAttempt)registrationAttempt=crypto.randomUUID();

    try {
        if(!window.PTHGestorInvitation)throw Error('No se pudo cargar la validación de la invitación. Actualiza la página antes de registrarte.');
        const parent=await window.PTHGestorInvitation.verify(supabaseClient);
        parentId=parent?.id||null;
        if(!parentId)questionnaire=PTHQuestionnaire.read(document);
        // 1. VERIFICAR SI YA EXISTE EL TELÉFONO
        const { data: existe, error: lookupError } = await supabaseClient.from('gestores').select('id, estado').eq('telefono', tel).limit(1).maybeSingle();
        if(lookupError)throw lookupError;
        if (existe && !questionnaire) {
            alert("⚠️ Este número ya está registrado. Ve a la pestaña de ENTRAR.");
            btn.disabled = false;
            btn.innerText = originalText;
            return;
        }

        // Determinar si viene invitado por un Gestor Principal
        // Invitation scope is unchanged; direct applications include the questionnaire.

        // 2. INSERTAR EN LA BASE DE DATOS (MÉTODO PENDIENTE SUBGESTOR)
        const { error } = await supabaseClient
            .from('gestores')
            .insert([{
                nombre: nombre,
                email: email,
                telefono: tel,
                password: pass,
                estado: parentId ? 'pendiente_subgestor' : 'pendiente', // Los subgestores esperan al padre; los directos esperan al admin
                parent_id: parentId,
                ...(questionnaire?{questionnaire,application_token:registrationAttempt}:{})
            }]);

        if (error) throw error;

        registrationAttempt=null;
        // 3. MOSTRAR PANTALLA DE SOLICITUD ENVIADA SI ES SUBGESTOR
        if (parentId) {
            const formContainer = document.getElementById('form-register');
            if (formContainer) {
                formContainer.innerHTML = `
                    <div class="space-y-4 text-center py-4 animate-pop-in">
                        <div class="w-16 h-16 bg-amber-100 dark:bg-amber-900/20 rounded-full flex items-center justify-center mx-auto text-amber-600 dark:text-amber-400 border border-amber-200">
                            <span class="material-symbols-outlined text-3xl animate-pulse">hourglass_empty</span>
                        </div>
                        <h3 class="text-lg font-black text-slate-800 dark:text-white uppercase leading-tight">¡Solicitud Enviada!</h3>
                        <p class="text-xs text-gray-500 dark:text-gray-400 font-medium">Tu registro como subgestor ha sido enviado con éxito.</p>
                        <p class="text-[11px] text-slate-600 dark:text-gray-400 font-medium leading-relaxed">Tu Gestor Principal revisará tu solicitud y se pondrá en contacto contigo a través de WhatsApp para explicarte la metodología y activarte la cuenta.</p>

                        <button onclick="location.reload()" class="w-full bg-slate-900 hover:bg-black text-white py-3.5 rounded-xl font-black uppercase text-xs">
                            Volver a la Tienda
                        </button>
                    </div>
                `;
            }
        } else {
            const message = `Hola, soy ${nombre}. Quiero ser gestor de ParaTuHogar. Mi teléfono es ${tel}. Mi solicitud ya quedó registrada en la web y está pendiente de revisión.`;
            document.getElementById('reg-whatsapp').href = `https://wa.me/5356071095?text=${encodeURIComponent(message)}`;
            document.getElementById('reg-pass').value = '';
            toggleLoginMode('application-sent');
        }

    } catch (e) {
        if(status)status.textContent=['PT409','COMMERCIAL_PHONE_EXISTS','COMMERCIAL_PHONE_INVALID'].includes(e.code) ? e.message : "No se pudo confirmar la solicitud. Tus respuestas siguen aquí; vuelve a intentar. "+e.message;
    } finally {
        registrationBusy=false;
        btn.disabled = false;
        btn.innerText = originalText;
    }
}



    // INICIO DE SESIÓN


    // Función auxiliar para guardar en el navegador
    function saveSessionToMemory(name, isAdmin, data) {
        const session = {
            name: name,
            isAdmin: isAdmin,
            data: data
        };
        localStorage.setItem('pth_session', JSON.stringify(session));
        window.PTHAnalytics?.excludeInternal();
    }

    function closeLogin() { document.getElementById('login-overlay').classList.add('hidden'); }
    function enterAsClient() { closeLogin(); loadProducts(); }

    async function setupSession(name, adminMode) {
    const setupVersion = window.PTHWorkView.beginSetup();
    const presentationOwner = window.currentUserData?.id;
    const presentationToken = window.PTHSecureData?.token?.();
    try { await window.PTHAssets?.load('workStyles'); }
    catch (error) { console.warn('Los estilos de trabajo se pueden reintentar:', error.message); }
    if (!window.PTHWorkView.isCurrentSetup(setupVersion) || presentationOwner !== window.currentUserData?.id || presentationToken !== window.PTHSecureData?.token?.()) return;
    const localDisplay = offlineStorefront.usingCopy();
    window.syncSellerAlerts?.();
    let welcomeNotice = Promise.resolve();
    adminMode = !localDisplay && window.PTHWorkView.isAdminView(window.currentUserData);
    let requestedAdminTab = null;
    if (!localDisplay) try { requestedAdminTab = await window.PTHPushLinks?.resolve(); } catch (_) { /* Login/service errors keep the existing verified view. */ }
    if (!window.PTHWorkView.isCurrentSetup(setupVersion) || presentationOwner !== window.currentUserData?.id || presentationToken !== window.PTHSecureData?.token?.()) return;
    if (requestedAdminTab) adminMode = true;
    window.gestorName = name;
    window.isAdmin = adminMode;
    if (!adminMode && typeof stopTrafficDashboard === 'function') stopTrafficDashboard();
    // Remove the previous view before rendering the new one. The role/token stay intact.
    document.getElementById('sec-admin-master')?.classList.toggle('hidden', !adminMode);
    document.getElementById('sec-dashboard')?.classList.add('hidden');
    document.getElementById('gestor-command-center')?.classList.toggle('hidden', adminMode);
    window.PTHWorkView.syncButtons(window.currentUserData, adminMode);

    // Forzar limpieza del buscador para eliminar el autocompletado del navegador
    const searchBar = document.getElementById('search-bar');
    if (searchBar) {
        searchBar.value = '';
        if (!adminMode) searchBar.placeholder = 'Buscar';
    }

    const noticeAccount = setCommissionAccount(!adminMode && !localDisplay ? window.currentUserData : null);
    const label = document.getElementById('gestor-label');
    if (label) label.innerText = adminMode ? 'ADMINISTRADOR' : localDisplay ? `AGENTE: ${name.toUpperCase()}` : '';

    const adminNav = document.getElementById('admin-nav');
    if(adminNav) adminNav.classList.remove('hidden');

    if (adminMode) {
        // MODO ADMINISTRADOR (Logística)
        document.getElementById('sec-admin-master').classList.remove('hidden');
        document.getElementById('sec-catalogo').style.display = 'none';
        if(adminNav) adminNav.classList.add('hidden');
        loadAdminData();
        if (requestedAdminTab) changeAdminTab(requestedAdminTab);
        else if (document.getElementById('cnt-activacion')?.classList.contains('hidden') === false)
            changeAdminTab(document.getElementById('tab-activacion').style.display === 'none' ? 'logistica' : 'activacion');
        else if (!document.getElementById('cnt-trafico')?.classList.contains('hidden') && typeof initTrafficDashboard === 'function') initTrafficDashboard();
    } else {
        // MODO GESTOR o SUBGESTOR (Ventas)
        const commandCenter = document.getElementById('gestor-command-center');
        if (commandCenter) commandCenter.classList.remove('hidden');

        const publicFilters = document.getElementById('public-filters-bar');
        if (publicFilters) publicFilters.classList.add('hidden');
        document.querySelectorAll('.client-only-section').forEach(section => section.classList.add('hidden'));

        if (typeof applyLockedFeatures === "function") applyLockedFeatures();
        if (typeof renderFlashButton === "function") renderFlashButton();
        if (!localDisplay && typeof checkGamificationStatus === "function") {
            checkGamificationStatus();
            welcomeNotice = showAgentWelcomeModal(name);
        }

        // Session verification already returned the parent for current accounts.
        // Keep the lookup for legacy profiles. loadProducts rechecks pricing scope.
        if (!localDisplay && (!window.currentUserData?.id || !Object.hasOwn(window.currentUserData,'parent_id')
            || window.currentUserData.parent_id && !window.currentUserData.parent_nombre)) try {
            let hierarchyQuery = supabaseClient
                .from('gestores')
                .select('id, parent_id');
            hierarchyQuery = window.currentUserData?.id ? hierarchyQuery.eq('id', window.currentUserData.id) : hierarchyQuery.eq('nombre', name);
            const { data: dbGestor } = await hierarchyQuery.single();

            if (!window.PTHWorkView.isCurrentSetup(setupVersion)) return;
            if (dbGestor) {
                window.currentUserData = window.currentUserData || {};
                window.currentUserData.id = dbGestor.id;
                window.currentUserData.parent_id = dbGestor.parent_id;

                if (dbGestor.parent_id) {
                    // Es subgestor -> Descargar datos de contacto de su Gestor Principal
                    const { data: parentData } = await supabaseClient
                        .from('gestores')
                        .select('nombre, telefono')
                        .eq('id', dbGestor.parent_id)
                        .maybeSingle();

                    if (!window.PTHWorkView.isCurrentSetup(setupVersion)) return;
                    if (parentData) {
                        window.currentUserData.parent_nombre = parentData.nombre;
                        window.currentUserData.parent_telefono = parentData.telefono;
                    }
                }
            }
        } catch (err) {
            console.error("Error sincronizando rol de subgestor:", err);
        }
        if (!window.PTHWorkView.isCurrentSetup(setupVersion)) return;

        // --- ENMASCARAR BOTÓN RED DE SUBGESTORES AL SUBGESTOR ---
        const isSubgestor = window.currentUserData && window.currentUserData.parent_id;
        const btnSub = document.getElementById('btn-open-subgestores');
        const btnPrices = document.getElementById('btn-dash-precios');
        const btnAutoAssign = document.getElementById('btn-auto-assign-subcommissions');
        if (btnPrices) {
            btnPrices.textContent = isSubgestor ? '🏷️ Precios asignados' : '🏷️ Mis Precios (Config)';
        }
        if (btnAutoAssign) {
            btnAutoAssign.classList.toggle('hidden', Boolean(isSubgestor));
        }
        if (btnSub) {
            if (isSubgestor) {
                btnSub.classList.add('hidden');
                btnSub.style.display = 'none';
                console.log("🔒 Botón 'Red de Subgestores' ocultado para el subgestor:", name);
            } else {
                btnSub.classList.remove('hidden');
                btnSub.style.display = 'inline-flex';
            }
        }
        // Sales must be usable even when the order history or reports are slow.
        await loadProducts();
        const stillCurrent = () => window.PTHWorkView.isCurrentSetup(setupVersion)
            && presentationOwner === window.currentUserData?.id && presentationToken === window.PTHSecureData?.token?.();
        if (!stillCurrent()) return;
        showSection('catalogo');
        if (!localDisplay) {
            if (window.PTHSalesStart) {
                resumeSalesStart(window.PTHSalesStart.take());
                window.dispatchEvent(new Event('pth:catalogue-ready'));
            }
            void Promise.resolve(loadProDashboard(name)).then(() => {
                if (stillCurrent() && typeof loadAnalyticsPro === 'function') return loadAnalyticsPro(name);
            }).catch(error => console.warn('No se pudo actualizar el panel', error));
            window.PTHRanking?.load();
            void loadMyPayoutRequests();
        }
        const initialNotices = Promise.resolve(welcomeNotice).then(() => {
            if (!localDisplay && window.PTHWorkView.isCurrentSetup(setupVersion)) return window.PTHFeedbackAnnouncement?.show();
        }).catch(() => {});
        if (noticeAccount) noticeAccount.initialNotices = initialNotices;
    }

    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
        btnLogout.classList.remove('hidden');
        btnLogout.style.display = 'inline-flex';
    }

    // CRM loads when checkout opens.

    const waBtn = document.getElementById('floating-agent-contact');
    if (waBtn) waBtn.classList.add('hidden');

    // ============================================================
    // 🛡️ LÓGICA DE BOTÓN MAESTRO (FINANCIERO) (RESTAURADA)
    // ============================================================
    const userData = window.currentUserData || {};
    const VAULT_ADMIN_IDS = new Set([
        'a5cd1515-47dc-4379-a392-cb09459b3686', // Jomil
        '19db1f25-8615-418c-b092-1548e8f92abd'  // Beatriz Barrero
    ]);
    const esSuperAdmin = userData.rol === 'superadmin'
        || name === 'Administrador'
        || name === 'Marcel Montano'
        || (userData.rol === 'admin' && VAULT_ADMIN_IDS.has(String(userData.id || '')));

    if (esSuperAdmin) {
        // Localizamos el contenedor de los botones del header al lado del botón de salida
        const headerContainer = btnLogout ? btnLogout.parentElement : document.querySelector('header div.flex.items-center');

        if (headerContainer && !document.getElementById('btn-master-vault')) {
            const btnMaster = document.createElement('button');
            btnMaster.id = 'btn-master-vault';
            btnMaster.innerHTML = `<span class="material-symbols-outlined text-amber-900 font-bold">shield</span>`;

            // Estilos: Dorado, con sombra, pulso suave para destacar
            btnMaster.className = "flex items-center justify-center rounded-lg h-10 w-10 bg-amber-400 hover:bg-amber-300 text-amber-900 transition-all shadow-lg shadow-amber-500/50 border-2 border-amber-200 animate-pulse ml-2";
            btnMaster.title = "ACCESO A BÓVEDA FINANCIERA";
            btnMaster.onclick = () => window.location.href = 'master.html';

            headerContainer.insertBefore(btnMaster, btnLogout);
        }
    }

    setTimeout(() => {
        if (!localDisplay && !adminMode && window.PTHWorkView.isCurrentSetup(setupVersion)) {
            showRadarIntro();
        }
    }, 2000);
}


    // --- 2. LÓGICA DASHBOARD PRO (Ranking + Enlaces) ---

    // Variable global para guardar los pedidos del gestor y poder filtrar
let myOrdersData = [];

async function readGestorOrders(nombreGestor) {
    // --- DETECTAR ROL EN TIEMPO REAL ---
    const esSubgestor = window.currentUserData && window.currentUserData.parent_id;

    const token = window.PTHSecureData.token();
    const readHistory = (table, seller, date) => window.PTHAdminData.pages(() =>
        supabaseClient.from(table).select('*').eq(seller, nombreGestor)
            .order(date, {ascending:false}).order('id').forSession(token), {size:1000});
    let misVentas = [];

    if (esSubgestor) {
        // 1. Obtener pedidos aprobados (de la tabla 'pedidos')
        const aprobados = await readHistory('pedidos', 'subgestor_nombre', 'fecha');

        // 2. Obtener pedidos pendientes de aprobación (de 'pedidos_subgestores')
        const pendientes = await readHistory('pedidos_subgestores', 'subgestor_nombre', 'created_at');

        // Adaptar campos de aprobados y pendientes para unificar la visualización
        const listaAprobados = (aprobados || []).map(p => ({
            ...p,
            comision_total: p.comision_subgestor, // Mapeamos su comisión real
            pago_gestor: p.pago_subgestor // Mapeamos el estado de su pago
        }));

        const listaPendientes = (pendientes || []).map(p => ({
            ...p,
            fecha: p.created_at,
            estado: p.estado === 'Rechazado' ? 'Rechazado' : 'Pendiente',
            comision_total: p.comision_subgestor,
            pago_gestor: 'Pendiente',
            origen: 'Manual (Panel)'
        }));

        // Combinar ambas listas para su historial unificado
        misVentas = [...listaPendientes, ...listaAprobados];
    } else {
        // Comportamiento original para Gestores Principales
        misVentas = await readHistory('pedidos', 'gestor', 'fecha');
    }
    return misVentas;
}

// Deferred with the dashboard, after the catalogue is usable. Never show
// or acknowledge an ID absent from this session's own order history.
async function loadReferralNotices(account) {
    if (!isCommissionAccountCurrent(account) || account.noticesStarted || !account.ordersReady) return;
    account.noticesStarted = true;
    const current = () => isCommissionAccountCurrent(account);
    const request = async (seen,welcomeSeen=false) => {
        if (!current()) return {purchases:[]};
        const res = await fetch('https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/order-notices', {
            method:'POST', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(12000),
            headers:{Authorization:'Bearer '+account.token,'Content-Type':'application/json'},
            body:JSON.stringify(welcomeSeen ? {seen,welcomeSeen} : {seen})
        });
        if (!res.ok) throw Error('Avisos no disponibles');
        const {purchases,welcome} = await res.json();
        if (!Array.isArray(purchases)) throw Error('Avisos no disponibles');
        return {purchases,welcome};
    };
    const welcome = () => {
        if (!current()) return;
        const popup = document.createElement('dialog');
        popup.id = 'referral-welcome';
        popup.setAttribute('aria-labelledby','rw-title');
        popup.setAttribute('aria-describedby','rw-info rw-promise');
        popup.innerHTML = `
          <header>
            <div class="rw-brand"><img src="/log.jpeg" width="34" height="34" alt="">Para Tu Hogar</div>
            <button type="button" data-close aria-label="Cerrar mensaje de afiliación">×</button>
            <h2 id="rw-title" tabindex="-1">Tu enlace te trae clientes <em>de por vida</em></h2>
            <p class="rw-kicker"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3 8 8 11 5-3 8-6 8-11V5Z"/><path d="m8 12 3 3 5-6"/></svg> Afiliación protegida al 100 %</p>
          </header>
          <div class="rw-actions">
            <p id="rw-info">Si un cliente compra hoy por tu enlace, <strong>la comisión es tuya.</strong><br>Si vuelve a comprar por tu enlace <mark>dentro de 10 años, también.</mark></p>
            <p id="rw-promise">En Para Tu Hogar respetamos al 100 % tu afiliación desde la primera compra.<br><strong>El cliente es tuyo. Nosotros protegemos esa relación.</strong></p>
            <p class="rw-invite">Comparte tu enlace en tus grupos y canales. Cada cliente nuevo puede convertirse en una fuente de ingresos durante años.</p>
            <button type="button" data-share><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17a10 10 0 1 1 3 3L2 22Z"/><path d="M8 7c-.7 0-1.5 1.1-1.5 2.2 0 2.8 4.7 7.7 8 7.7 1.2 0 2.7-.8 2.7-2.4l-3-1.5-1.2 1.3c-1.5-.6-3-2-3.6-3.6l1.3-1.2L9.4 7Z" stroke-width="1.2" fill="currentColor"/></svg>Compartir por WhatsApp</button>
            <button type="button" data-copy><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></svg>Copiar mi enlace</button>
            <button type="button" data-skip>Ahora no</button>
          </div>`;
        let timer, acknowledged = false;
        const close = () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange',open);
            if (popup.open) popup.close();
            popup.remove();
        };
        const acknowledge = () => {
            if (!current() || acknowledged) return;
            acknowledged = true;
            void request([],true).catch(() => { acknowledged = false; });
        };
        const open = () => {
            clearTimeout(timer);
            if (!current()) return close();
            if (document.hidden || popup.open) return;
            // Do not take focus from a restored cart, product or a checkout in progress.
            if (['cart-modal','detail-modal','sec-dashboard'].some(id =>
                document.getElementById(id)?.getClientRects().length)) return close();
            if (Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"], .fixed.inset-0'))
                .some(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden')) {
                timer = setTimeout(open,500);
                return;
            }
            document.body.append(popup);
            popup.showModal();
            popup.querySelector('h2').focus({preventScroll:true});
            acknowledge();
        };
        popup.addEventListener('cancel',event=>{event.preventDefault();acknowledge();close();});
        popup.onclick = event => {
            const button=event.target.closest('button');
            if (!current() || !button) return;
            acknowledge();
            if (button.hasAttribute('data-share')) void shareGestorStoreLink('wa');
            else if (button.hasAttribute('data-copy')) void copyGestorStoreLink();
            close();
        };
        account.removeWelcome = close;
        document.addEventListener('visibilitychange',open);
        open();
    };
    const render = purchases => {
        if (!current()) return;
        const known = new Set(myOrdersData.map(row => row.id));
        const matches = purchases.filter(group => Array.isArray(group) && group.some(id => known.has(id)));
        const ids = matches.flat().filter(id => known.has(id));
        const banner = document.getElementById('referral-notice');
        banner.hidden = !matches.length;
        banner.onclick = null;
        if (!matches.length) return;
        const title = banner.querySelector('strong');
        const one = matches.length === 1;
        title.textContent = one ? 'Nuevo pedido por tu enlace' : matches.length+' pedidos nuevos por tu enlace';
        const view = banner.querySelector('[data-view]');
        view.textContent = one ? 'Ver pedido' : 'Ver pedidos';
        const controls = banner.querySelectorAll('button');
        controls.forEach(b => b.disabled = false);
        banner.onclick = async event => {
            const action = event.target.closest('button');
            if (!action || action.disabled || !current()) return;
            controls.forEach(b => b.disabled = true);
            try {
                if (action === view) {
                    if (!window.PTHDashboard) await loadShopFeature('gestor-panel');
                    if (!current()) return;
                    showSection('dashboard','pedidos');
                    window.PTHDashboard.orders();
                    account.linkedOrderIds = new Set(ids);
                    setMyOrdersFilter('NUEVOS_ENLACE',null);
                    const list = document.getElementById('list-mis-pedidos');
                    list.scrollTop = 0;
                    list.scrollIntoView({block:'center'});
                }
                render((await request(ids)).purchases);
            } catch (error) {
                if (!current()) return;
                console.warn('No se pudo abrir o marcar el aviso de pedido.',error.name);
                controls.forEach(b => b.disabled = false);
                title.textContent = 'El aviso sigue pendiente. Vuelve a intentarlo.';
            }
        };
    };
    try {
        const payload = await request([]);
        render(payload.purchases);
        if (payload.welcome === true) {
            await account.initialNotices;
            welcome();
        }
    }
    catch { account.noticesStarted = false; }
}

async function loadProDashboard(nombreGestor) {
    const account = commissionAccount;
    if (!isCommissionAccountCurrent(account) || account.name !== nombreGestor) return;
    const revision = ++account.ordersRevision;
    let misVentas;
    try {
        misVentas = await readGestorOrders(nombreGestor);
    } catch (error) {
        if (!isCommissionAccountCurrent(account) || revision !== account.ordersRevision) return;
        account.ordersReady = false;
        renderCommissionCenter();
        console.warn('No se pudieron actualizar los pedidos del gestor.', error.message);
        return;
    }
    if (!isCommissionAccountCurrent(account) || revision !== account.ordersRevision) return;
    account.ordersReady = true;
    myOrdersData = misVentas;
    void loadReferralNotices(account);

    // 2. Cálculos Financieros
    const misEntregados = misVentas.filter(p => p.estado === 'Entregado');
    const misPendientes = misVentas.filter(p => !['Entregado','Cancelado','Rechazado'].includes(p.estado));

    const porCobrar = misEntregados
        .filter(p => p.pago_gestor === 'Pendiente' || !p.pago_gestor)
        .reduce((acc, curr) => acc + getOrderCommission(curr), 0);

    const cobrado = misEntregados
        .filter(p => p.pago_gestor === 'Pagado')
        .reduce((acc, curr) => acc + getOrderCommission(curr), 0);

    renderGestorHome({
        ventas: misVentas,
        entregados: misEntregados,
        pendientes: misPendientes,
        porCobrar,
        cobrado
    });
    // 3. RENDERIZAR TABLA DE MIS PEDIDOS
    renderMyOrdersList(misVentas);

    // 4. GRÁFICA DE FUENTES
    renderSourceChart(misVentas);

    // These widgets are independent of each other and of the rendered totals.
    await Promise.all([
        loadGestorWarrantyCases(),
        injectLinksSection(nombreGestor),
        window.PTHRanking?.load()
    ]);
}

function timeAgo(dateString) {
    if (!dateString) return "";

    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000); // Diferencia en segundos

    // Lógica de tiempo relativo
    if (seconds < 60) return "Hace un momento";

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `Hace ${minutes} min`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Hace ${hours}h`;

    const days = Math.floor(hours / 24);
    if (days === 1) return "Ayer";
    if (days < 7) return `Hace ${days} días`;

    // Si es muy antiguo, mostramos la fecha
    return date.toLocaleDateString();
}

// Renderizador del Podio High-End
// Renderizador del Podio "Pricing Style"
function renderHighEndPodium(user, rank, meName) {
    const isMe = user.name === meName;
    const nameDisplay = isMe ? 'TÚ' : user.name.split(' ')[0].substring(0, 8).toUpperCase();
    const moneyDisplay = isMe ? `$${user.total.toFixed(0)}` : '???';

    const config = {
        1: {
            grad: 'grad-rank-1',
            icon: 'military_tech',
            title: 'LÍDER',
            height: 'h-64 md:h-96', // Menos altura en móvil
            scale: 'scale-105 z-20',
            barColor: 'bg-[#2d2d2d]',
            msg: 'DOMINANDO'
        },
        2: {
            grad: 'grad-rank-2',
            icon: 'lightbulb',
            title: 'RETADOR',
            height: 'h-56 md:h-80',
            scale: 'scale-100 z-10',
            barColor: 'bg-[#333333]',
            msg: 'MUY CERCA'
        },
        3: {
            grad: 'grad-rank-3',
            icon: 'favorite',
            title: 'ÉLITE',
            height: 'h-56 md:h-80',
            scale: 'scale-100 z-10',
            barColor: 'bg-[#333333]',
            msg: 'EN EL TOP'
        }
    };

    const c = config[rank];
    const borderMe = isMe ? 'border-2 md:border-4 border-blue-500 transform translate-y-[-5px]' : '';

    // ETIQUETA CORREGIDA: Texto en una línea y más pequeña
    const topTag = rank === 1
        ? `<div class="absolute -top-6 left-0 right-0 bg-[#2d2d2d] text-white text-center py-1 text-[8px] md:text-xs font-bold uppercase tracking-widest rounded-t-lg shadow-lg whitespace-nowrap z-30">
             👑 LÍDER ACTUAL
             <div class="triangle-down"></div>
           </div>`
        : '';

    return `
    <div class="relative flex flex-col ${c.height} flex-1 min-w-[90px] max-w-[180px] pricing-shadow rounded-lg transition-all duration-300 ${c.scale} ${borderMe} bg-white">

        ${topTag}

        <!-- 1. CABECERA -->
        <div class="flex-1 ${c.grad} flex flex-col items-center justify-center p-1 text-white rounded-t-lg relative overflow-hidden">
            <div class="absolute top-0 left-0 w-full h-full bg-white/10" style="clip-path: polygon(0 0, 100% 0, 100% 20%, 0 80%);"></div>

            <span class="material-symbols-outlined text-4xl md:text-7xl mb-1 drop-shadow-md">${c.icon}</span>
            <h3 class="text-sm md:text-2xl font-black uppercase tracking-tighter leading-none text-center drop-shadow-sm">
                ${c.title}
            </h3>
        </div>

        <!-- 2. BARRA PRECIO -->
        <div class="${c.barColor} py-2 md:py-4 text-center relative z-10">
            <p class="text-xl md:text-4xl font-black text-white tracking-tight leading-none">
                ${moneyDisplay}
            </p>
            <p class="text-[8px] md:text-[10px] text-gray-400 uppercase tracking-widest mt-0.5">Ventas</p>
        </div>

        <!-- 3. CUERPO -->
        <div class="bg-white flex flex-col items-center justify-center py-2 md:py-4 rounded-b-lg gap-1 md:gap-2">

            <p class="text-sm md:text-xl font-black text-slate-800 uppercase text-center w-full px-1 leading-tight truncate">
                ${nameDisplay}
            </p>

            <div class="space-y-0.5 md:space-y-1 w-full px-1 opacity-70 flex flex-col items-center">
                <div class="flex items-center gap-1 justify-center">
                    <span class="material-symbols-outlined text-green-500 text-[10px] md:text-sm font-bold">check</span>
                    <span class="text-[8px] md:text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap">Activo Hoy</span>
                </div>
                <div class="flex items-center gap-1 justify-center">
                    <span class="material-symbols-outlined text-green-500 text-[10px] md:text-sm font-bold">check</span>
                    <span class="text-[8px] md:text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap">${c.msg}</span>
                </div>
            </div>

            <!-- Botón falso -->
            <div class="mt-1 md:mt-2 w-4/5 h-6 md:h-8 ${c.grad} rounded flex items-center justify-center opacity-80 shadow-sm">
                 <span class="text-white text-[8px] md:text-[10px] font-black uppercase tracking-widest">#${rank} Ranking</span>
            </div>
        </div>
    </div>`;
}

// Función auxiliar para renderizar el Podio
function renderPodiumItem(user, rank, meName) {
    const isMe = user.name === meName;
    const nameDisplay = isMe ? 'TÚ' : user.name.substring(0, 3);
    const moneyDisplay = isMe ? `$${user.total.toFixed(0)}` : '🏆'; // Ocultamos dinero ajeno

    // Colores y Alturas
    const styles = {
        1: { class: 'rank-1 order-2 w-1/3 z-20', color: 'bg-yellow-400', icon: '🥇' },
        2: { class: 'rank-2 order-1 w-1/4 z-10 opacity-90', color: 'bg-gray-400', icon: '🥈' },
        3: { class: 'rank-3 order-3 w-1/4 z-10 opacity-90', color: 'bg-orange-400', icon: '🥉' }
    };

    const s = styles[rank];
    const borderClass = isMe ? 'ring-2 ring-blue-500 ring-offset-2' : '';

    return `
    <div class="podium-card ${s.class} ${borderClass}">
        <div class="absolute -top-6 flex flex-col items-center">
            <div class="avatar-circle ${s.color}">${nameDisplay.substring(0,1)}</div>
            <span class="text-lg drop-shadow-md">${s.icon}</span>
        </div>

        <div class="text-center mt-auto pb-2">
            <p class="text-[10px] font-black uppercase text-gray-600 mb-1">${nameDisplay}</p>
            <p class="text-xs font-black text-[#1a4789] bg-white/50 px-2 rounded-full backdrop-blur-sm">
                ${moneyDisplay}
            </p>
        </div>
    </div>`;
}

// Inicializar el Ticker (opcional si quieres que rote automáticamente cada X tiempo sin recargar)
// Nota: La animación CSS ya hace el trabajo visual.

// --- NUEVA FUNCIÓN: RENDERIZAR LISTA DE MIS PEDIDOS ---
// --- FUNCIÓN ACTUALIZADA: RENDERIZAR LISTA DE MIS PEDIDOS CON WHATSAPP ---
let currentMyOrdersFilter = 'TODOS';



// Variable global para almacenar tus pedidos (asegúrate que esta variable exista al inicio del script)
// let myOrdersData = []; <--- Ya debería estar declarada arriba en tu código

// 1. FUNCIÓN DE CAMBIO DE FILTRO (Corregida)
function setMyOrdersFilter(status, btn) {
    currentMyOrdersFilter = status;

    // Actualizar UI de botones (Tabs)
    document.querySelectorAll('#my-orders-tabs button').forEach(b => {
        b.setAttribute('aria-pressed',String(b===btn));
        b.classList.remove('active', 'bg-[#1a4789]', 'text-white', 'shadow-md');
        b.classList.add('bg-gray-100', 'text-gray-500');
    });

    // Activar botón actual
    btn?.classList.remove('bg-gray-100', 'text-gray-500');
    btn?.classList.add('active', 'bg-[#1a4789]', 'text-white', 'shadow-md');

    // Re-renderizar usando la variable global 'myOrdersData'
    renderMyOrdersList(myOrdersData);
}

// Status and search are applied together, including after a background refresh.
function renderMyOrdersList(lista) {
    const container = document.getElementById('list-mis-pedidos');
    if (!container) return;
    const normalize = v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    const query=normalize(document.getElementById('search-mi-historial')?.value).replace(/^#\s*/,'');
    const rows=(lista||[]).filter(p=>(currentMyOrdersFilter==='TODOS'||p.estado===currentMyOrdersFilter
        ||(currentMyOrdersFilter==='NUEVOS_ENLACE'&&commissionAccount?.linkedOrderIds?.has(p.id))
        ||(currentMyOrdersFilter==='ACTIVOS'&&!['Entregado','Cancelado'].includes(p.estado)))
        && (!query||normalize([p.cliente,p.telefono,p.producto,p.orden_dia].join(' ')).includes(query)));
    const text=escapeDetailText;
    const amount=n=>n!=null&&String(n).trim()&&Number.isFinite(Number(n))
        ? '$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2})+' USD':'Por confirmar';
    const byLink=p=>p.origen==='Enlace Compartido'||commissionAccount?.linkedOrderIds?.has(p.id);
    const linked=rows.filter(byLink).length;
    const notice=linked?`<p class="dp-origin">${linked} ${linked===1?'pedido por enlace':'pedidos por enlace'}</p>`:'';
    const button=(action,label)=>`<button type="button" data-order-action="${action}">${label}</button>`;
    container.innerHTML=notice+(rows.length?rows.map((p,i)=>{
        const date=new Date(p.fecha||p.created_at);
        const when=Number.isFinite(date.getTime())?date.toLocaleDateString('es-CU',{timeZone:'America/Havana',day:'numeric',month:'short',year:'numeric'}):'Fecha pendiente';
        const phone=String(p.telefono||'').replace(/\D/g,'');
        const to=phone.length===8?'53'+phone:phone;
        const name=String(p.cliente||'').trim();
        const message=encodeURIComponent('Hola '+name.split(' ')[0]+', te escribo desde Para Tu Hogar sobre tu pedido.');
        const source=byLink(p)?'Enlace':p.origen==='Manual (Panel)'?'Manual':'Web';
        const delivered=p.estado==='Entregado';
        const paid=delivered?(p.pago_gestor==='Pagado'?'Pagada':'Por cobrar'):'';
        return `<article class="dp-order p-4 bg-white text-slate-900" data-order-row="${i}">
          <div class="dp-row"><small>${p.orden_dia ? text(getCommissionOrderReference(p)) + ' · ' : ''}${text(when)} · ${source}</small><b class="dp-state" data-state="${text(p.estado)}">${text(p.estado||'Sin estado')}</b></div>
          <h4>${text(name||'Cliente sin nombre')}</h4><p>${text(p.producto||'Equipo sin especificar')}</p>
          <div class="dp-cost"><div><small>Total del pedido</small><b>${amount(p.total)}</b></div>
          <div><small>Comisión${paid?' · '+paid:''}</small><b>${amount(p.comision_total)}</b></div></div>
          <div class="dp-controls">
          ${/^\d{8,15}$/.test(to)?`<a href="https://wa.me/${to}?text=${message}" rel="noopener" target="_blank">WhatsApp</a>`:''}
          ${p.estado==='Pendiente'?button('edit','Corregir'):''}
          <button type="button" data-order-action="options" aria-expanded="false">Opciones ▾</button></div>
          <div class="dp-controls dp-options" hidden>
            ${button('download','Descargar PDF')}${button('share','Compartir PDF')}
            ${button('resend','Reenviar por WhatsApp')}
            ${delivered?button('review','Testimonio')+button('warranty','Reportar garantía'):''}
            ${p.estado==='Pendiente'?button('delete','Eliminar pedido'):''}
          </div></article>`;
    }).join(''):'<p class="p-5 text-center text-sm">'+(query?'No hay coincidencias en este estado.':'No hay pedidos en esta sección.')+'</p>');
    container.onclick=event=>{
        const el=event.target.closest('[data-order-action]');
        if(!el)return;
        const row=el.closest('[data-order-row]'),order=rows[Number(row.dataset.orderRow)];
        if(!order)return;
        switch(el.dataset.orderAction){
            case 'review':if(order.estado==='Entregado')openSalesHub('reviews',String(order.id));break;
            case 'options':{
                const options=row.querySelector('.dp-options');
                options.hidden=!options.hidden;el.setAttribute('aria-expanded',String(!options.hidden));break;
            }
            case 'edit':if(order.estado==='Pendiente')openGestorEdit(order.id);break;
            case 'delete':if(order.estado==='Pendiente')deleteMyOrder(order.id);break;
            case 'warranty':if(order.estado==='Entregado')openWarrantyCaseModal(order.id);break;
            case 'download':prepararPDFDesdeHistorial(order.id,'descargar',el);break;
            case 'share':prepararPDFDesdeHistorial(order.id,'compartir',el);break;
            case 'resend':reenviarPedidoAdmin(order.id);break;
        }
    };
}


    async function injectLinksSection(nombre) {
    // 1. Eliminar si ya existe para evitar duplicados
    if(document.getElementById('sec-links-gestor')) document.getElementById('sec-links-gestor').remove();

    const userData = window.currentUserData || {};
    const linkSession = window.PTHSecureData.token();
    const baseUrl = window.location.origin + window.location.pathname;

    // --- BYPASS MODO DIOS (Marcel siempre Nivel 5) ---
    let sales = 0;
    if (nombre === "Marcel Montano" || nombre === "Diana") {
    sales = 800;
} else {
        // CORRECCIÓN: Contar TODAS las ventas entregadas sin límite de 30 días
        // Esto asegura que el botón VIP lea el historial correcto (Ej: las 8 ventas de Elías)
        const { count } = await supabaseClient
            .from('pedidos')
            .select('id', { count: 'exact', head: true })
            .eq('gestor', nombre)
            .eq('estado', 'Entregado');
        sales = count || 0;
    }

    if (window.currentUserData?.id !== userData.id || window.PTHSecureData.token() !== linkSession) return;
    window.gestorSalesCount = sales;
    const lvlData = getLevelData(sales);

    // Si es 365 días o más, mostramos "1 AÑO" para que se vea más poderoso
    let diasDuracion = lvlData.duration / 24;
    if (diasDuracion >= 365) diasDuracion = "1 AÑO";

    const myLongLink = window.PTHAffiliate.link(baseUrl, userData);
    let linkParaMostrar = '';
    try { linkParaMostrar = await getOrGenerateShortLink(nombre, myLongLink); }
    catch (_) { /* Keep the dashboard usable; copying retries without a long fallback. */ }
    if (window.currentUserData?.id !== userData.id || window.PTHSecureData.token() !== linkSession) return;

    // CAMBIO VISUAL: Quitamos mt-6 (margen arriba) y pusimos mb-8 (margen abajo)
    const html = `
    <div id="sec-links-gestor" class="bg-white dark:bg-gray-800 p-6 rounded-3xl border border-gray-100 shadow-sm mb-8 relative overflow-hidden">

        <!-- Decoración Sutil de Fondo -->
        <div class="absolute -right-4 -top-4 opacity-5 pointer-events-none">
            <span class="material-symbols-outlined text-[100px] text-primary">link</span>
        </div>

        <div class="relative z-10">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-sm font-black uppercase text-primary italic">🔗 Mi Enlace Inteligente</h3>
                <span class="text-[10px] font-bold text-emerald-500 uppercase bg-emerald-50 px-2 py-1 rounded-md border border-emerald-100">
                    ⚡ LINK PRO ACTIVO
                </span>
            </div>
            <p class="text-xs text-gray-400 mb-4">
                Tu enlace no tiene fecha de vencimiento mientras la cuenta esté activa. El navegador recuerda el último enlace abierto hasta que el cliente abra otro o borre los datos; no se conserva al cambiar de navegador o dispositivo.
            </p>

            <div class="flex gap-2 mb-4">
                <input type="text" id="my-link-input" value="${linkParaMostrar}" placeholder="Comprueba la conexión y pulsa Copiar para reintentar" readonly class="w-full bg-gray-50 dark:bg-gray-900 text-xs p-3 rounded-xl border-gray-200 font-bold text-gray-500 shadow-inner focus:ring-0">
                <button onclick="copyGestorStoreLink()" class="bg-primary hover:bg-[#2c6fb5] text-white px-6 rounded-xl font-black text-xs uppercase shadow-md transition-colors active:scale-95">Copiar</button>
            </div>

            <div class="grid grid-cols-2 gap-3">
                <button onclick="shareGestorStoreLink('wa')" class="py-3 bg-[#25D366] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm hover:scale-[1.02] transition-transform">
                    <i class="fab fa-whatsapp text-lg"></i> Enviar por WhatsApp
                </button>
                <button onclick="shareGestorStoreLink('fb')" class="py-3 bg-[#1877F2] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm hover:scale-[1.02] transition-transform">
                    <i class="fab fa-facebook text-lg"></i> Compartir Facebook
                </button>
            </div>
        </div>
    </div>`;

    // ============================================================
    // CAMBIO MAESTRO: INSERCIÓN AL PRINCIPIO DEL DASHBOARD
    // ============================================================
    // Buscamos el contenedor principal de la vista de resumen
    const dashboardTop = document.getElementById('sub-dash-resumen');

    if(dashboardTop) {
        // 'afterbegin' lo inserta como el PRIMER hijo de ese div
        dashboardTop.insertAdjacentHTML('afterbegin', html);
    } else {
        // Fallback de seguridad
        const fallbackDiv = document.getElementById('sec-dashboard');
        if(fallbackDiv) fallbackDiv.insertAdjacentHTML('afterbegin', html);
    }
    window.PTHPublicNameEditor?.mount(document.getElementById('gestor-public-name'), userData);
}



    // 2. CARGA DE PRODUCTOS
// Public sections are in their final HTML order before the first paint.

    // 2. CARGA DE PRODUCTOS Y CATEGORÍAS AUTOMÁTICAS
// --- FUNCIÓN MAESTRA DE CARGA Y FUSIÓN DE PRECIOS ---
// =====================================================
// CARGA DE PRODUCTOS CON CACHE BUSTING INTELIGENTE
// =====================================================
// =====================================================
// CARGA DE PRODUCTOS CON CACHE BUSTING INTELIGENTE (CORREGIDO)
// =====================================================
let productsLoadInProgress = false;
let catalogLoadError = null;

function showCatalogLoadError(error, reload = false) {
    window.PTHStoreReady = true;
    window.PTHQuick?.close();
    const container = document.getElementById('productos-container');
    if (!container) return;
    container.innerHTML = `<div class="col-span-full py-10 text-center" role="alert">
        <p class="font-bold text-gray-700">No se pudo actualizar el catálogo</p>
        <p data-catalog-error-message class="text-gray-500 mt-2"></p>
        <button type="button" data-catalog-retry class="mt-4 px-4 py-2 bg-primary text-white rounded-xl">Reintentar catálogo</button>
    </div>`;
    // Server messages are text, never executable HTML.
    const notice = error?.message || 'Comprueba tu conexión y vuelve a intentar.';
    container.querySelector('[data-catalog-error-message]').textContent = window.gestorName ? notice
        : String(notice).replace(/\b(?:sub)?gestor(?:es|as)\b/gi,'comerciales').replace(/\b(?:sub)?gestora?\b/gi,'comercial');
    const invalidSession = error?.code === 'SESSION_INVALID' || error?.status === 401;
    const button = container.querySelector('[data-catalog-retry]');
    if (invalidSession) button.textContent = 'Volver a entrar';
    button.addEventListener('click', () => invalidSession ? openLoginModal() : reload ? window.location.reload() : loadProducts());
    renderLowConnectivityPanel();
    const categories = document.getElementById('category-list');
    if (categories) categories.textContent = 'Catálogo pendiente de actualizar';
}

const salesHierarchyCache = new Map();

async function resolveSalesHierarchy(agentName, catalogOnly = false) {
    const cleanName = String(agentName || '').trim();
    if (!cleanName || cleanName === 'Venta Directa') return null;
    const self = window.currentUserData;
    const ownId = window.PTHSecureData.token() && (self?.nombre === cleanName || self?.id === cleanName) ? self.id : null;
    const referenceId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanName) ? cleanName : null;
    const scopeKey = `${window.PTHSecureData.cacheSuffix()}:${ownId || cleanName}:${catalogOnly}`;
    if (salesHierarchyCache.has(scopeKey)) return salesHierarchyCache.get(scopeKey);

    let query = supabaseClient
        .from('gestores')
        .select('id, nombre, nombre_publico, telefono, estado, parent_id');
    query = ownId || referenceId ? query.eq('id', ownId || referenceId).maybeSingle() : query.eq('nombre', cleanName);
    if (!ownId && !referenceId && !catalogOnly) query = query.maybeSingle();
    const { data, error } = await query;

    if (error) {
        if (!catalogOnly && !ownId && error.code === 'PGRST116') {
            throw Object.assign(new Error('El enlace de atención necesita revisión.'), { code: 'SELLER_IDENTITY_AMBIGUOUS' });
        }
        throw Object.assign(new Error(error.message), error);
    }
    // Public catalogue links name the pricing owner. Repeated names may share
    // that owner, but never choose one account when their hierarchies disagree.
    const matches = Array.isArray(data) ? data : data ? [data] : [];
    if (matches.length > 1 && new Set(matches.map(row => row.parent_id || null)).size > 1) {
        throw new Error('Este enlace necesita revisión: hay cuentas con el mismo nombre y diferentes equipos.');
    }
    const agent = matches.length > 1 ? { nombre: cleanName, parent_id: matches[0].parent_id } : matches[0];
    if (!agent) {
        if (!catalogOnly) throw Object.assign(new Error('No encontramos la cuenta de atención de este enlace.'), { code: 'SELLER_NOT_FOUND' });
        return null;
    }

    let parent = null;
    if (agent.parent_id) {
        const { data: parentData, error: parentError } = await supabaseClient
            .from('gestores')
            .select('id, nombre, telefono, estado, parent_id')
            .eq('id', agent.parent_id)
            .maybeSingle();
        if (parentError) throw Object.assign(new Error(parentError.message), parentError);
        if (!parentData) {
            throw new Error('Este enlace no tiene un comercial principal válido.');
        }
        parent = parentData;
    }

    const hierarchy = {
        agent,
        parent,
        isSubgestor: Boolean(parent),
        pricingOwnerName: parent?.nombre || agent.nombre
    };
    salesHierarchyCache.set(scopeKey, hierarchy);
    return hierarchy;
}

// Description hydration has no persistent cache and never replaces commercial fields.
let descriptionCatalogGeneration = 0;
let descriptionLoader;
function ensureProductDescriptions(products) {
    if (!descriptionLoader) descriptionLoader = window.PTHProductDescriptions.create({
        getScope: () => `${window.PTHSecureData.token() || 'public'}:${descriptionCatalogGeneration}`,
        fetchRows: async ids => {
            const { data, error } = await supabaseClient.from('productos').select('id, descripcion').in('id', ids);
            if (error) throw error;
            return data || [];
        }
    });
    return descriptionLoader.hydrate(products);
}
function loadDetailDescription(product) {
    const container = document.getElementById('detail-desc');
    if (Object.prototype.hasOwnProperty.call(product, 'descripcion')) return renderDetailDescription(product.descripcion);
    container.textContent = 'Cargando descripción…';
    ensureProductDescriptions([product]).then(() => {
        if (selectedProduct === product) renderDetailDescription(product.descripcion);
    }).catch(() => {
        if (selectedProduct !== product) return;
        container.textContent = 'No se pudo cargar la descripción. ';
        const retry = document.createElement('button');
        retry.type = 'button'; retry.className = 'min-h-11 px-3 font-bold text-primary underline';
        retry.textContent = 'Reintentar'; retry.onclick = () => loadDetailDescription(product);
        container.appendChild(retry);
    });
}

async function displaySavedStorefront(error) {
    const copy = navigator.onLine === false && offlineStorefront.current() || await offlineStorefront.fallback(error);
    if (!copy) return false;
    window.PTHStoreReady = true;
    window.PTHQuick?.close();
    if (commissionAccount) setCommissionAccount(null);
    if (copy.profile) {
        window.currentUserData = copy.profile;
        window.gestorName = copy.profile.nombre;
    }
    catalogLoadError = null;
    catalogSourceProducts = copy.products.map(product => ({...product}));
    productosRaw = copy.products.map(product => ({...product}));
    catalogLastSyncAt = new Date(copy.savedAt).toISOString();
    document.getElementById('filter-high-comm').checked = false;
    if (gestorCatalogFilter === 'comision') gestorCatalogFilter = 'disponibles';
    const sorting = document.getElementById('sort-selector');
    if (sorting?.value === 'comision_desc') sorting.value = 'nuevo';
    await loadTarifasMensajeria();
    await loadClientCRM();
    restoreInitialCatalogueView();
    await renderCategories();
    renderProducts();
    completeCatalogueRestore();
    renderLowConnectivityPanel();
    offlineStorefront.status();
    const urlParams = new URLSearchParams(window.location.search);
    const shared = urlParams.get('search');
    const slug = /^\/producto\/([^/]+)\/?$/.exec(window.location.pathname)?.[1];
    const requested = shared ? productosRaw.find(product => product.nombre === shared)
        : slug ? productosRaw.find(product => createStableProductSlug(product) === decodeURIComponent(slug)) : null;
    if (requested) openSharedProduct(requested, urlParams);
    void window.PTHPendingCheckoutUI?.catalogReady();
    return true;
}

// Both sales and public browsing use the same fields. The signed gateway
// scopes prices and commissions, and details load their own rich HTML.
function initialCatalogueColumns() {
    return 'id,nombre,precio,comision,thumbnail,image1,image2,image3,categoria,mensajeria,disponible,garantia,pagos,vistas,created_at,updated_at,proveedor,precio_flexible,cup_extra,tamaño_envio,ficha_pdf,ficha_pdf_nombre,ficha_pdf_idioma,inventario_actualizado_en,slug,seo_title,seo_description';
}

async function loadProducts() {
    const urlParams = new URLSearchParams(window.location.search);
    const slug = urlParams.get('s');
    let urlGestor = urlParams.get('ref') || urlParams.get('gestor');
    const sessionGestor = window.gestorName;

    // --- RECUPERAR GESTOR DESDE MEMORIA (SANEADO) ---
    let memoriaGestor = null;
    // Evita que varios eventos de inicio reconstruyan el catálogo al mismo tiempo.
    if (productsLoadInProgress) return;
    productsLoadInProgress = true;
    descriptionCatalogGeneration++;

    try {
        catalogLoadError = null;
        if (navigator.onLine === false) {
            if (await displaySavedStorefront({code:'NETWORK_ERROR'})) return;
            throw Object.assign(Error('Conecta una vez para guardar el catálogo de esta cuenta. Si ya lo guardaste, comprueba que tu sesión sigue vigente.'), {code:'OFFLINE_COPY_MISSING'});
        }

        try {
            const stored = window.PTHAffiliate.read();
            if (stored && stored.nombre) {
                memoriaGestor = stored.nombre;
            }
        } catch(e) {}

        // Declarar activeGestor con prioridad de sesión, URL o memoria
        const activeGestor = sessionGestor || urlGestor || memoriaGestor;
        if (slug) { await checkShortLinks(); return; }
        const readRevision = () => supabaseClient.from('control_sistema')
            .select('valor').eq('clave','ultimo_cambio_productos').maybeSingle();
        const revision = window.PTHInitialRevision?.();
        const [salesHierarchy, {data:ctrlData}] = await Promise.all([
            resolveSalesHierarchy(activeGestor, true),
            revision ? revision.then(result => result && !result.error ? result : readRevision()) : readRevision()
        ]);
        window.activeSalesHierarchy = salesHierarchy;
        if (!sessionGestor) registrarRastroIP(urlGestor ? salesHierarchy?.agent?.nombre || urlGestor : 'Directo');

        // =========================================================
        // VERIFICACIÓN RÁPIDA DE VERSIÓN DE INVENTARIO
        // =========================================================
        let productos = [];
        await window.PTHSecureData.restore();
        const catalogueScope = window.PTHSecureData.cacheSuffix();
        const catalogueRequestToken = window.PTHSecureData.token();
        const anonymousCatalogueSource = catalogueScope === ':public' && !catalogueRequestToken;
        const cacheKey = 'pth_catalogo_cache' + window.PTHSecureData.cacheSuffix();
        const cacheTimeKey = 'pth_catalogo_cache_time' + window.PTHSecureData.cacheSuffix();
        const cacheLocalKey = 'pth_ultimo_cambio_productos' + window.PTHSecureData.cacheSuffix();
        const catalogSchemaKey = 'pth_catalogo_schema_version';
        const catalogSchemaVersion = 'catalogue-sale-details-v4';

        // Fuerza una sola actualización cuando la estructura del catálogo incorpora
        // campos nuevos, sin aumentar las consultas en las visitas posteriores.
        if (localStorage.getItem(catalogSchemaKey) !== catalogSchemaVersion) {
            localStorage.removeItem(cacheKey);
            localStorage.removeItem(cacheTimeKey);
            try { localStorage.setItem(catalogSchemaKey, catalogSchemaVersion); } catch (_) {}
        }

        let catalogoCacheado = localStorage.getItem(cacheKey);
        let cachedProducts;
        if (catalogoCacheado) {
            try {
                cachedProducts = JSON.parse(catalogoCacheado);
                if (!Array.isArray(cachedProducts) || !cachedProducts.length || cachedProducts.some(row => !row || typeof row !== 'object' || !row.id || !row.nombre)) throw Error('Invalid catalogue cache');
            } catch (_) {
                localStorage.removeItem(cacheKey);
                localStorage.removeItem(cacheTimeKey);
                catalogoCacheado = null;
            }
        }
        const cacheTime = localStorage.getItem(cacheTimeKey);
        const ultimoCambioLocal = localStorage.getItem(cacheLocalKey);

        // 1. Consulta de control ultra ligera (descarga pocos bytes)
        const ultimoCambioNube = ctrlData ? ctrlData.valor : null;
        const CACHE_EXPIRATION_MS = 2 * 60 * 60 * 1000; // 2 horas de respaldo automático

        // Si la marca de tiempo de la base de datos es diferente a la local, se fuerza la descarga
        const hayNuevaVersion = ultimoCambioNube && (ultimoCambioNube !== ultimoCambioLocal);
        const cacheAge = Date.now() - Number(cacheTime);
        const cacheExpirada = !cacheTime || !Number.isFinite(cacheAge) || cacheAge < 0 || cacheAge > CACHE_EXPIRATION_MS;

        // Personalized prices and assigned shares can change independently of inventory.
        const necesitaDescargar = window.PTHSalesStart?.hasItems() || Boolean(window.currentUserData?.parent_id) || !catalogoCacheado || hayNuevaVersion || cacheExpirada;

        // Only start reads after the seller hierarchy is resolved. Wait for
        // BOTH before publishing any rows, even if the product cache is warm.
        const gestorConsultar = salesHierarchy?.pricingOwnerName || activeGestor;
        const [catalogue, pricing] = await Promise.all([
            necesitaDescargar ? supabaseClient.from('productos')
                .select(initialCatalogueColumns())
                .order('nombre', { ascending: true })
                .forSession(catalogueRequestToken) : {data:cachedProducts},
            activeGestor ? supabaseClient.from('precios_personalizados')
                .select('producto_id, nuevo_precio, comision_subgestor, visible_subgestor')
                .eq('gestor', gestorConsultar)
                .forSession(catalogueRequestToken) : {data:[]}
        ]);
        if (catalogueRequestToken !== window.PTHSecureData.token() || catalogueScope !== window.PTHSecureData.cacheSuffix())
            throw Object.assign(new Error('La sesión cambió mientras cargaba el catálogo. Vuelve a entrar.'),{code:'SESSION_CHANGED'});
        if (catalogue.error) throw catalogue.error;
        if (pricing.error) throw pricing.error;
        productos = catalogue.data;
        if (!Array.isArray(productos)) throw new Error('El servidor no devolvió un catálogo válido. Reintenta la carga.');
        if (necesitaDescargar) {
            // Guardar en caché y actualizar marcas de tiempo
            // Cache is optional. A full device must not hide a valid catalogue.
            try {
                localStorage.setItem(cacheKey, JSON.stringify(productos));
                localStorage.setItem(cacheTimeKey, Date.now().toString());
                if (ultimoCambioNube) localStorage.setItem(cacheLocalKey, ultimoCambioNube);
            } catch (_) {
                localStorage.removeItem(cacheKey);
                localStorage.removeItem(cacheTimeKey);
            }
            console.log("☁️ Catálogo actualizado desde Supabase (Nueva versión detectada)");
        }

        // La copia oficial nunca recibe precios o comisiones personalizados.
        // Es la referencia de disponibilidad, frescura e historial comercial.
        catalogSourceProducts = productos.map(product => ({ ...product }));
        productosRaw = productos.map(product => ({ ...product }));
        catalogLastSyncAt = ultimoCambioNube || (cacheTime ? new Date(Number(cacheTime)).toISOString() : new Date().toISOString());
        // =========================================================

        // Fusionar precios personalizados de gestores (Se mantiene intacto)
        if (activeGestor) {
            const esSubgestor = Boolean(salesHierarchy?.isSubgestor);
            const preciosCustom = pricing.data;
            if (preciosCustom && preciosCustom.length > 0) {
                productosRaw = productosRaw.filter(p => {
                    const custom = preciosCustom.find(c => c.producto_id === p.id);
                    if (esSubgestor && custom && custom.visible_subgestor === false) {
                        return false;
                    }
                    return true;
                });

                productosRaw.forEach(p => {
            p.comision_original_base = parseFloat(p.comision) || 0; // Guardamos comisión original base de la DB
            const custom = preciosCustom.find(c => c.producto_id === p.id);
            if (custom) {
                const precioBase = parseFloat(p.precio);
                const precioNuevo = parseFloat(custom.nuevo_precio);

                if (p.precio_flexible === 'SI') {
                    if (precioNuevo >= precioBase) p.precio = precioNuevo;
                }

                if (esSubgestor) {
                    // Calculamos la comisión total real del producto para el gestor principal (base + sobreprecio)
                    const extraParent = (p.precio_flexible === 'SI' && precioNuevo >= precioBase) ? (precioNuevo - precioBase) : 0;
                    p.comision_original_pool = p.comision_original_base + extraParent;

                    p.comision = (parseFloat(custom.comision_subgestor) || 0).toFixed(2);
                } else {
                    if (p.precio_flexible === 'SI' && precioNuevo >= precioBase) {
                       const extra = precioNuevo - precioBase;
                       p.comision = (parseFloat(p.comision) + extra).toFixed(2);
                    }
                    p.comision_original_pool = parseFloat(p.comision);
                }
                p.is_custom = true;
            } else {
                p.comision_original_pool = p.comision_original_base;
                if (esSubgestor) {
                    p.comision = "0.00";
                }
            }
        });
            } else if (esSubgestor) {
                productosRaw.forEach(p => { p.comision = "0.00"; });
            }
        }

        // Restaurar el contexto de un mensaje compartido antes de dibujar.
        offlineStorefront.live();
        const sharedQuery = urlParams.get('catalog_q');
        restoreInitialCatalogueView();
        const sharedSearchInput = document.getElementById('search-bar');
        const quickView = window.PTHQuick?.finish();
        window.PTHStoreReady = true;
        if (sharedSearchInput && (quickView || sharedQuery)) sharedSearchInput.value = quickView?.search ?? sharedQuery;
        if (quickView) {
            activeCategory = 'TODOS';
            catalogueRestoreCount = Math.max(CATALOG_PAGE_SIZE, quickView.count);
            storeCatalogueView({category:activeCategory, count:catalogueRestoreCount, scroll:quickView.scroll});
        }

        renderCategories();
        renderProducts();
        completeCatalogueRestore();
        if (quickView?.focus) (document.getElementById('sf-search') || sharedSearchInput)?.focus({preventScroll:true});
        if (quickView?.selected) {
            const confirmed = productosRaw.find(p => p.id === quickView.selected.id && p.nombre === quickView.selected.nombre);
            if (confirmed && isProductCurrentlyAvailable(confirmed)) {
                openDetail(confirmed.nombre, false, false, confirmed.id);
            } else showUnavailableSharedOffer(quickView.selected);
        }
        updateGestorSalesPulse();
        renderLowConnectivityPanel();
        // Internal data is never the source of the new public offline copy.
        // Public cache refresh is shared and uses an explicitly anonymous read.
        cachePublicCatalogue(productos, anonymousCatalogueSource, necesitaDescargar ? Date.now() : Number(cacheTime));
        void window.PTHPendingCheckoutUI?.catalogReady();

        const searchParam = urlParams.get('search');
        if (searchParam) {
            const existe = productosRaw.find(p => p.nombre === searchParam);
            if (isProductCurrentlyAvailable(existe)) {
                setTimeout(() => { openSharedProduct(existe, urlParams); }, 500);
            } else if (existe) {
                setTimeout(() => showUnavailableSharedOffer(existe), 350);
            }
        }

    } catch (e) {
        if (await displaySavedStorefront(e)) return;
        console.error("Error cargando catálogo:", e);
        catalogLoadError = { error: e, reload: false };
        showCatalogLoadError(e);
    } finally {
        productsLoadInProgress = false;
    }
}

// --- FUNCIONES DE APOYO PARA EL RASTREO IP ---

// --- PEGAR ESTO EN index.html (Reemplaza la función antigua) ---

async function registrarRastroIP(nombreGestor) {
    if (!nombreGestor) return;

    // == EXCLUSIÓN DE GESTORES Y ADMINS ==
    if (localStorage.getItem('pth_session')) {
        console.log("ℹ️ Sesión activa detectada. No se registra tráfico interno.");
        return;
    }

    let ip = "";
    let pais = "Desconocido";

    try {
        // INTENTO MEJORADO: Usar ipwho.is (Gratis, sin API Key, devuelve País)
        const res = await fetch('https://ipwho.is/');
        if (res.ok) {
            const data = await res.json();
            if (data.success) {
                ip = data.ip;
                pais = data.country || "Desconocido"; // Capturamos el país real
            } else {
                // Fallback a ipify si falla
                const res2 = await fetch('https://api.ipify.org?format=json');
                const data2 = await res2.json();
                ip = data2.ip;
            }
        }
    } catch (e) {
        console.error("Error obteniendo IP:", e);
        return;
    }

    try {
        // 1. Huella Digital
        const fingerprint = navigator.userAgent + "|" + screen.width;
        // 2. Cooldown (30 min)
        const margenTiempo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

        // 3. Verificar duplicado
        const { data: existente } = await supabaseClient
            .from('link_analytics')
            .select('id')
            .eq('agent_name', nombreGestor)
            .eq('ip_address', ip)
            .gte('timestamp', margenTiempo)
            .limit(1);

        // 4. Guardar si es nuevo
        if (!existente || existente.length === 0) {
            const ua = navigator.userAgent;
            const tipoDispositivo = /Mobi|Android/i.test(ua) ? 'Móvil' : 'Escritorio';
            const sistemaOperativo = ua.includes("Win") ? "Windows" : ua.includes("Mac") ? "MacOS" : "Móvil";

            await supabaseClient.from('link_analytics').insert([{
                agent_name: nombreGestor,
                ip_address: ip,
                pais: pais, // <--- AHORA SÍ SE GUARDARÁ EL PAÍS REAL
                device_type: tipoDispositivo,
                os: sistemaOperativo,
                browser: fingerprint,
                timestamp: new Date().toISOString()
            }]);
            console.log(`📍 Rastro registrado: ${ip} (${pais})`);
        }
    } catch (e) {
        console.error("Error guardando rastro:", e);
    }
}

async function buscarDuenoPorIP() {
    try {
        const res = await fetch('https://api.ipify.org?format=json');
        const { ip } = await res.json();

        // Buscamos el último rastro dejado por esta IP en las últimas 48 horas
        const hace48Horas = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

        const { data } = await supabaseClient
            .from('link_analytics')
            .select('agent_name')
            .eq('ip_address', ip)
            .gte('timestamp', hace48Horas)
            .order('timestamp', { ascending: false })
            .limit(1)
            .single();

        return data ? data.agent_name : null;
    } catch (e) { return null; }
}

function prefacturaProduct(product, garantia) {
    const photo = product?.thumbnail || product?.image1 || product?.image2 || product?.image3;
    return {
        path:product ? getPermanentProductUrl(product) : '',
        photo:photo ? fixDriveUrl(photo) : '',
        garantia:window.PTHCheckoutForm.warrantyLabel(garantia)
    };
}

function prepararPDFDesdeHistorial(pedidoId, accion, button) {
    // Si estamos en el panel admin, usamos pedidosRawAdmin. Si estamos en gestor, usamos myOrdersData
    const p = myOrdersData.find(item => item.id === pedidoId) ||
              (window.isAdmin && pedidosRawAdmin.find(item => item.id === pedidoId));

    if (!p) return alert("Error: No se encontró el registro del pedido.");

    const totalVentaRegistrado = Number(p.total);
    const mensajeria = Number(p.costo_mensajeria || 0);
    const couponSnapshot = window.PTHCouponEconomics?.snapshot(p);
    const totalEquiposEnPedido = couponSnapshot?.gross ?? totalVentaRegistrado - mensajeria;

    const partes = String(p.producto||'Equipos').split(/\s+\+\s+(?=\d+x\s+)/i);
    const warranties = String(p.garantia_venta||'').split(' | ');
    const catalog = window.isAdmin && inventoryRawAdmin?.length ? inventoryRawAdmin : productosRaw;
    const itemsProcesados = [];
    let esPedidoB2B = false; // Bandera para saber qué PDF generar

    partes.forEach(parte => {
        let qty = 1;
        const qtyMatch = parte.match(/^(\d+)x/);
        if (qtyMatch) qty = parseInt(qtyMatch[1]);

        let nombreLimpio = parte.replace(/^\d+x\s+/, '').split('[')[0].trim();

        const productoEnCatalogo = catalog.find(prod => prod.nombre === nombreLimpio);
        const savedTerm = warranties.find(v => v.startsWith(nombreLimpio + ': '));
        const warranty = savedTerm?.slice(nombreLimpio.length+2) ||
            (p.garantia_dias != null ? String(p.garantia_dias)+' días' : 'Por confirmar');
        let precioUnitario = 0;

        if (productoEnCatalogo) {
            precioUnitario = Number(productoEnCatalogo.precio);
            // Comprobar si pertenece a categoría B2B
            const cat = (productoEnCatalogo.categoria || "").toUpperCase();
            if (cat.includes('MAYORISTA') || cat.includes('B2B') || cat.includes('MIPYME')) {
                esPedidoB2B = true;
            }
        } else {
            const totalUnidades = partes.reduce((acc, cur) => {
                const m = cur.match(/^(\d+)x/);
                return acc + (m ? parseInt(m[1]) : 1);
            }, 0);
            precioUnitario = totalEquiposEnPedido / totalUnidades;

            // Fallback: Si el producto fue borrado, buscamos por el nombre
            if(nombreLimpio.toUpperCase().includes('LOTE') || nombreLimpio.toUpperCase().includes('MAYORISTA')) {
                esPedidoB2B = true;
            }
        }

        itemsProcesados.push({
            nombre: nombreLimpio,
            qty: qty,
            price: precioUnitario,
            total: precioUnitario * qty,
            ...prefacturaProduct(productoEnCatalogo, warranty),
            knownPrice: Boolean(productoEnCatalogo)
        });
    });

    if (couponSnapshot && esPedidoB2B) itemsProcesados.splice(0,itemsProcesados.length,{nombre:p.producto,qty:1,price:couponSnapshot.gross,total:couponSnapshot.gross});
    const datosParaPDF = {
        cliente: p.cliente,
        ci: p.ci || "---",
        telefono: p.telefono,
        direccion: p.direccion,
        totalUSD: totalVentaRegistrado,
        mensajeria: mensajeria,
        descuento: couponSnapshot?.discount || 0,
        cupon: couponSnapshot?.code || null,
        items: itemsProcesados
    };

    // === ELEGIR EL GENERADOR CORRECTO ===
    if (esPedidoB2B) {
        generarComprobanteB2B(datosParaPDF, accion);
    } else {
        const address = String(p.direccion||'');
        const pickup = /^almac[eé]n$/i.test(p.municipio||'') || /^recogida (?:en )?almac[eé]n/i.test(address) || p.estado==='Recogida Almacén';
        const sellerKey = p.subgestor_id || p.subgestor_nombre || p.gestor_id || p.gestor;
        return generarComprobanteVenta({
            ...datosParaPDF,
            items:itemsProcesados.map(item=>({...item,price:item.knownPrice ? item.price : undefined})),
            direccion:[address.split(/\s*\[NOTA:/i)[0],p.municipio].filter(Boolean).join(', '),
            fecha:p.fecha||p.created_at,
            recogida:pickup,
            express:p.servicio_mensajeria==='express',
            pago:address.match(/\[PAGO:\s*([^\]]+)\]/i)?.[1]||'',
            referencias:p.orden_dia?[String(p.orden_dia)]:[],
            sellerKey
        },accion,button);
    }
}

    // Variable global para guardar las categorías de la tienda
let categoriasPúblicas = [];

// REEMPLAZAR LA ACTUAL renderCategories() POR ESTA:
async function renderCategories() {
    // 1. Cargamos el orden oficial del Jefe desde la Base de Datos
    let categoriasOficiales = [];
    if (!offlineStorefront.usingCopy()) try {
        const { data } = await supabaseClient
            .from('categorias')
            .select('nombre')
            .order('orden', { ascending: true });
        if (data) {
            categoriasOficiales = data.map(c => c.nombre.toUpperCase().trim());
        }
    } catch(e) { console.error("Error cargando categorías oficiales"); }

    // 2. Extraemos TODAS las categorías que tienen tus productos actualmente (Modo rescate)
    const categoriasEnProductos = [...new Set(productosRaw.map(p => p.categoria ? p.categoria.toUpperCase().trim() : 'VARIOS'))];

    // 3. FUSIONAMOS: Ponemos primero las del Jefe (en su orden), y al final las "Huerfanas" (si hay alguna)
    const categoriasFinales = [...categoriasOficiales];
    categoriasEnProductos.forEach(cat => {
        if (!categoriasFinales.includes(cat)) {
            categoriasFinales.push(cat); // Si hay una nueva, se añade al final automáticamente
        }
    });

    // 4. Dibujamos el menú
    const allCats = ['TODOS', ...categoriasFinales];
    const container = document.getElementById('category-list');
    if (!container) return;

    container.innerHTML = allCats.map(cat => {
        const isActive = activeCategory === cat;
        const encodedCategory = encodeURIComponent(cat).replace(/'/g, '%27');
        const categoryLabel = escapeDetailText(cat);

        // --- 🚀 LA MAGIA AQUÍ: Detectar si es la categoría Mayorista ---
        const esMayorista = cat.toUpperCase().includes('MAYORISTA') || cat.toUpperCase().includes('B2B') || cat.toUpperCase().includes('MIPYME');

        if (esMayorista) {
            // DISEÑO VIP EXCLUSIVO PARA MAYORISTA
            const bgClass = isActive
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-900 shadow-[0_0_15px_rgba(245,158,11,0.6)]' // Activo: Dorado brillante
                : 'bg-slate-900 text-amber-400 border border-amber-500 shadow-md hover:bg-slate-800'; // Inactivo: Negro elegante con borde dorado

            const iconColor = isActive ? 'text-slate-900' : 'text-amber-400';

            return `
            <div class="py-2 px-1 flex items-center"> <!-- Contenedor para alinear con el resto -->
                <button data-category="${categoryLabel}" onclick="filterByCategory(decodeURIComponent('${encodedCategory}'))" class="relative group flex items-center gap-2 px-4 py-2 rounded-xl font-black text-xs md:text-sm transition-all transform hover:scale-105 active:scale-95 ${bgClass}">
                    <span class="material-symbols-outlined ${iconColor} text-lg">local_shipping</span>
                    ${categoryLabel}
                    <!-- Etiqueta flotante HOT que rebota -->
                    <span class="absolute -top-2 -right-2 bg-red-600 text-white text-[8px] px-1.5 py-0.5 rounded-full font-black animate-bounce shadow-lg border border-white">B2B</span>
                </button>
            </div>`;
        }

        // --- DISEÑO NORMAL PARA LAS DEMÁS CATEGORÍAS ---
        const styleClass = isActive
            ? "category-tab active py-4 text-sm font-black border-b-4 border-primary text-primary transition-all px-2"
            : "category-tab py-4 text-sm font-bold text-gray-400 hover:text-primary transition-all px-2 border-b-4 border-transparent hover:border-gray-200";

        return `<button data-category="${categoryLabel}" onclick="filterByCategory(decodeURIComponent('${encodedCategory}'))" class="${styleClass}">${categoryLabel}</button>`;
    }).join('');
    window.PTHShop?.decorateCategories?.();
}

let gestorCatalogView = 'grid';
let gestorCatalogFilter = 'disponibles';

function isGestorCatalogMode() {
    return Boolean(window.gestorName) && (Boolean(localStorage.getItem('pth_session')) || Boolean(offlineStorefront.current()?.owner));
}

function isRecentCatalogProduct(product) {
    const created = new Date(product.created_at || product.fecha || 0).getTime();
    const age = Date.now() - created;
    return created > 0 && age >= 0 && age <= 7 * 24 * 60 * 60 * 1000;
}

function hasHighCatalogCommission(product) {
    const commission = Number(product.comision);
    return Number.isFinite(commission) && commission > 10;
}

function matchesGestorCatalogFilter(product, filter = gestorCatalogFilter, seller = isGestorCatalogMode()) {
    if (!isProductCurrentlyAvailable(product)) return false;
    if (!seller || filter === 'todos') return true;
    if (filter === 'nuevos') return isRecentCatalogProduct(product);
    if (filter === 'comision' && !offlineStorefront.usingCopy()) return hasHighCatalogCommission(product);
    return true;
}

function catalogSearchText(value) {
    return window.PTHCatalogSearch.normalize(value);
}

// The sheet previews the same collection used for rendering, before pagination.
function getFilteredCatalogProducts({
    filter = gestorCatalogFilter, categoryFilter = activeCategory,
    high = document.getElementById('filter-high-comm')?.checked
} = {}) {
    const seller = isGestorCatalogMode();
    const query = (document.getElementById('search-bar')?.value || '').trim().toLowerCase();
    const matches = (seller && window.PTHGestorOrder?.match?.(query)) || window.PTHCatalogSearch.match(query);
    const filterHighComm = seller && high && !offlineStorefront.usingCopy();
    return productosRaw.filter(product => {
        const category = String(product.categoria || '');
        if (categoryFilter !== 'TODOS' && (seller
            ? (category.trim().toUpperCase() || 'VARIOS') !== categoryFilter
            : !category.toUpperCase().includes(categoryFilter))) return false;
        if (!matches(product)) return false;
        return (!filterHighComm || hasHighCatalogCommission(product)) && matchesGestorCatalogFilter(product, filter, seller);
    });
}

function renderGestorCatalogSummary(visibleCount) {
    if (!isGestorCatalogMode()) return;
    const available = productosRaw.filter(isProductCurrentlyAvailable);
    const values = {
        'gestor-catalog-available': available.length,
        'gestor-catalog-new': available.filter(isRecentCatalogProduct).length,
        'gestor-catalog-high-commission': offlineStorefront.usingCopy() ? '—' : available.filter(hasHighCatalogCommission).length
    };
    Object.entries(values).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    });
    const result = document.getElementById('gestor-catalog-result-label');
    if (result) result.textContent = `${visibleCount} ${visibleCount === 1 ? 'producto visible' : 'productos visibles'} · ${activeCategory === 'TODOS' ? 'Todas las categorías' : activeCategory}`;

    document.querySelectorAll('[data-gestor-catalog-filter]').forEach(button => {
        const active = button.dataset.gestorCatalogFilter === gestorCatalogFilter;
        button.classList.toggle('ring-2', active);
        button.classList.toggle('ring-[#1a4789]', active);
        button.setAttribute('aria-pressed', String(active));
    });
}

function setGestorCatalogFilter(filter) {
    if (filter === 'comision' && offlineStorefront.usingCopy()) { offlineStorefront.status('Las ganancias se consultan al conectar.'); return; }
    gestorCatalogFilter = ['todos', 'disponibles', 'nuevos', 'comision'].includes(filter)
        ? filter
        : 'disponibles';
    applySort();
}

function showAllAvailableCatalogProducts() {
    window.PTHGestorOrder?.reset();
    window.PTHShop?.reset();
    const search = document.getElementById('search-bar');
    const commission = document.getElementById('filter-high-comm');
    if (search) search.value = '';
    if (commission) commission.checked = false;
    gestorCatalogFilter = 'disponibles';
    filterByCategory('TODOS');
}

function setGestorCatalogView(view) {
    gestorCatalogView = view === 'list' ? 'list' : 'grid';
    const gridButton = document.getElementById('gestor-view-grid');
    const listButton = document.getElementById('gestor-view-list');
    [gridButton, listButton].forEach(button => button?.classList.remove('bg-white', 'text-[#1a4789]', 'shadow-sm'));
    const activeButton = gestorCatalogView === 'grid' ? gridButton : listButton;
    activeButton?.classList.add('bg-white', 'text-[#1a4789]', 'shadow-sm');
    applySort();
}

function getCatalogProductBadges(product) {
    const badges = [];
    if (!isProductCurrentlyAvailable(product)) badges.push('<span class="rounded-full bg-rose-50 px-2 py-1 text-[8px] font-black uppercase text-rose-700">Agotado</span>');
    else badges.push('<span class="rounded-full bg-emerald-50 px-2 py-1 text-[8px] font-black uppercase text-emerald-700">Disponible</span>');
    if (isRecentCatalogProduct(product)) badges.push('<span class="rounded-full bg-blue-50 px-2 py-1 text-[8px] font-black uppercase text-blue-700">Nuevo</span>');
    if (product.precio_flexible === 'SI') badges.push('<span class="rounded-full bg-violet-50 px-2 py-1 text-[8px] font-black uppercase text-violet-700">Precio flexible</span>');
    return badges.join('');
}

function getPublicProductPrice(product) {
    const usd = Number(product?.precio) || 0;
    if (!showInCUP) return `$${usd} USD`;
    const cup = calculateProductCUP(usd, null, product?.cup_extra);
    return cup
        ? `CUP ${cup.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
        : `$${usd} USD`;
}

function createStableProductSlug(productOrName) {
    const product = typeof productOrName === 'object' && productOrName !== null ? productOrName : null;
    const storedSlug = String(product?.slug || '').trim();
    if (storedSlug) {
        return storedSlug
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 90);
    }
    const name = String(product?.nombre || productOrName || 'producto');
    return name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 90) || 'producto';
}

function getPermanentProductUrl(productOrName, absolute = false) {
    const slug = createStableProductSlug(productOrName);
    const path = `/producto/${encodeURIComponent(slug)}/`;
    return absolute ? `${window.location.origin}${path}` : path;
}

// An explicit store in this tab takes precedence over a different tab's history.
function customerStoreId() {
    const account = window.PTHAffiliate;
    const incoming = account?.checkoutReference?.();
    if (account?.uuid(incoming)) return incoming;
    const id = account?.current?.()?.id;
    return account?.uuid(id) ? id : null;
}

// A remembered store by itself must never generate a fresh checkout referral.
function customerProductPath(product) {
    const path = getPermanentProductUrl(product), id = customerStoreId();
    if (!id) return path;
    return path + '?ref=' + encodeURIComponent(id) + (id === window.PTHAffiliate.checkoutReference() ? '' : '&_pth_ref=memory');
}


function openProductCard(event, productName) {
    if (event) event.preventDefault();
    openDetail(productName);
}

// Per-tab public navigation only: never persist customers, cart or commercial data.
const catalogueViewKey = 'pth_catalogue_view_v1';
let catalogueViewInitialized = false, catalogueRestoreCount = null, catalogueReturnView = null;
let productTraversalPending = false, catalogueCloseRequested = false;
let productHistoryActive = Boolean(history.state?.pthProductView);
function cleanCatalogueView(value) {
    if (!value || typeof value.category !== 'string' || !value.category || value.category.length > 120) return null;
    return {
        category: value.category.toUpperCase(),
        scroll: Number.isFinite(value.scroll) ? Math.max(0, Math.min(10000000, value.scroll)) : 0,
        count: Number.isInteger(value.count) ? Math.max(24, Math.min(480, value.count)) : 24
    };
}
function storeCatalogueView(view) {
    catalogueReturnView = cleanCatalogueView(view);
    try { sessionStorage.setItem(catalogueViewKey, JSON.stringify(catalogueReturnView)); } catch (_) {}
}
function restoreInitialCatalogueView() {
    if (catalogueViewInitialized) return;
    catalogueViewInitialized = true;
    let saved = cleanCatalogueView(history.state?.pthCatalogView);
    if (!saved) try { saved = cleanCatalogueView(JSON.parse(sessionStorage.getItem(catalogueViewKey))); } catch (_) {}
    const explicitCategory = new URLSearchParams(location.search).get('catalog_category');
    if (explicitCategory && saved?.category !== explicitCategory.toUpperCase()) saved = cleanCatalogueView({category:explicitCategory, scroll:0, count:24});
    if (!saved) return;
    if (saved.category !== 'TODOS' && !productosRaw.some(p => String(p.categoria || '').toUpperCase().includes(saved.category))) saved.category = 'TODOS';
    activeCategory = saved.category;
    catalogueRestoreCount = saved.count;
    storeCatalogueView(saved);
}
function rememberCatalogueView() {
    const section = document.getElementById('sec-catalogo');
    if (!section?.getClientRects().length || !document.getElementById('detail-modal')?.classList.contains('hidden')) return;
    storeCatalogueView({category:activeCategory, scroll:window.scrollY, count:catalogVisibleCount});
    if (location.protocol !== 'file:') history.replaceState({...history.state, pthCatalogView:catalogueReturnView, pthProductView:null}, '');
}
function completeCatalogueRestore() {
    if (catalogueRestoreCount === null) return;
    if (catalogVisibleCount !== catalogueRestoreCount) {
        catalogVisibleCount = catalogueRestoreCount;
        applySort();
    }
    catalogueRestoreCount = null;
    restoreCatalogueScroll();
}
function restoreCatalogueScroll() {
    const view = catalogueReturnView;
    if (!view) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
        if (catalogueReturnView !== view || !document.getElementById('sec-catalogo')?.getClientRects().length
            || !document.getElementById('detail-modal')?.classList.contains('hidden')
            || !document.getElementById('cart-modal')?.classList.contains('hidden')) return;
        window.scrollTo({top:view.scroll, left:0, behavior:'instant'});
    }));
}
function restoreCatalogueView(value = catalogueReturnView) {
    const view = cleanCatalogueView(value);
    if (!view) return;
    storeCatalogueView(view);
    activeCategory = view.category;
    catalogVisibleCount = view.count;
    renderCategories();
    applySort();
    restoreCatalogueScroll();
}
function pushProductView(layer, product) {
    if (location.protocol === 'file:') return;
    if (layer === 'detail') rememberCatalogueView();
    const previous = history.state?.pthProductView;
    productHistoryActive = true;
    const detailURL=new URL(document.body.classList.contains('sf-customer')?customerProductPath(product):getPermanentProductUrl(product),location.href);
    const invitation=window.PTHGestorInvitation?.current();
    if(invitation)detailURL.searchParams.set('invitado_por',invitation);
    history.pushState({...history.state, pthCatalogView:catalogueReturnView,
        pthProductView:{layer, name:product.nombre, depth:(previous?.depth || 0) + 1, image:detailGalleryIndex}
    }, '', layer === 'detail' ? detailURL.href : location.href);
}
window.addEventListener('popstate', event => {
    const view = event.state?.pthProductView;
    if (!productHistoryActive && !view) return;
    productTraversalPending = false;
    productHistoryActive = Boolean(view);
    if (catalogueCloseRequested) {
        catalogueCloseRequested = false;
        closeDetail();
        return;
    }
    const product = view && productosRaw.find(p => p.nombre === view.name);
    if (product && ['detail','image'].includes(view.layer)) {
        if (selectedProduct !== product || document.getElementById('detail-modal').classList.contains('hidden')) openDetail(product.nombre, false, true);
        closeDetailImagePreview(true);
        if (view.layer === 'image') {
            selectDetailImage(Number.isInteger(view.image) ? view.image : 0);
            openDetailImagePreview(true);
        }
    } else {
        closeDetail(true);
        restoreCatalogueView(event.state?.pthCatalogView || catalogueReturnView);
    }
});
window.addEventListener('pagehide', rememberCatalogueView);

let detailGalleryImages = [];
let detailGalleryIndex = 0;

function selectDetailImage(index) {
    if (!detailGalleryImages.length) return;
    detailGalleryIndex = Math.max(0, Math.min(index, detailGalleryImages.length - 1));
    const image = document.getElementById('detail-main-img');
    const counter = document.getElementById('detail-image-counter');
    if (image) void window.PTHProductImages.detail(image,detailGalleryImages[detailGalleryIndex]);
    document.getElementById('detail-load-photo')?.remove();
    if (counter) counter.textContent = `${detailGalleryIndex + 1} / ${detailGalleryImages.length}`;
    document.querySelectorAll('[data-detail-thumbnail]').forEach((thumb, thumbIndex) => {
        thumb.classList.toggle('border-[#1a4789]', thumbIndex === detailGalleryIndex);
        thumb.classList.toggle('ring-2', thumbIndex === detailGalleryIndex);
        thumb.classList.toggle('ring-blue-100', thumbIndex === detailGalleryIndex);
        thumb.classList.toggle('border-slate-200', thumbIndex !== detailGalleryIndex);
    });
}

function openDetailImagePreview(fromHistory = false) {
    if (!fromHistory && productTraversalPending) return;
    if (!detailGalleryImages.length) return;
    let preview = document.getElementById('detail-image-preview');
    if (!preview) {
        preview = document.createElement('div');
        preview.id = 'detail-image-preview';
        preview.className = 'fixed inset-0 z-[180] hidden items-center justify-center bg-slate-950/95 p-4';
        preview.innerHTML = `
            <button type="button" onclick="closeDetailImagePreview()" class="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white" aria-label="Cerrar imagen ampliada">
                <span class="material-symbols-outlined">close</span>
            </button>
            <img id="detail-image-preview-img" class="max-h-[88vh] max-w-full object-contain" alt="Vista ampliada del producto">`;
        preview.addEventListener('click', event => {
            if (event.target === preview) closeDetailImagePreview();
        });
        document.body.appendChild(preview);
    }
    const enlarged = document.getElementById('detail-image-preview-img');
    const original = detailGalleryImages[detailGalleryIndex];
    const source = window.PTHProductImages.detailSource(original);
    enlarged.dataset.detailFile = document.getElementById('detail-main-img').dataset.detailFile;
    enlarged.onerror = source === original ? null : () => { enlarged.onerror = null; enlarged.src = original; };
    enlarged.src = source;
    if (!fromHistory && preview.classList.contains('hidden') && selectedProduct) pushProductView('image', selectedProduct);
    preview.classList.remove('hidden');
    preview.classList.add('flex');
}

function closeDetailImagePreview(fromHistory = false) {
    const preview = document.getElementById('detail-image-preview');
    if (!preview) return;
    preview.classList.add('hidden');
    preview.classList.remove('flex');
    if (!fromHistory && !productTraversalPending && history.state?.pthProductView?.layer === 'image') {
        productTraversalPending = true;
        history.back();
    }
}

function escapeDetailText(value) {
    return String(value || '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

function renderDetailDescription(description) {
    const container = document.getElementById('detail-desc');
    if (!container) return;
    const raw = String(description || '').trim();
    if (!raw) {
        container.innerHTML = '<p class="rounded-xl bg-slate-50 p-3 text-xs font-medium text-slate-500">Consulta con tu asesor para conocer todas las especificaciones de este equipo.</p>';
        return;
    }
    if (/<[a-z][\s\S]*>/i.test(raw)) {
        container.innerHTML = raw;
        return;
    }

    const lines = raw.split(/\n+|[•·]\s*/).map(line => line.trim()).filter(Boolean);
    if (lines.length <= 1) {
        container.innerHTML = `<p>${escapeDetailText(raw)}</p>`;
        return;
    }
    container.innerHTML = `<ul class="grid gap-2">${lines.map(line => `
        <li class="flex gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
            <span class="material-symbols-outlined mt-0.5 text-sm text-blue-600">check_circle</span>
            <span class="min-w-0">${escapeDetailText(line)}</span>
        </li>`).join('')}</ul>`;
}

function normalizeTechnicalSheetUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    let parsed;
    try { parsed = new URL(raw); } catch (error) { return ''; }
    if (parsed.protocol !== 'https:') return '';

    if (parsed.hostname === 'github.com') {
        const parts = parsed.pathname.split('/').filter(Boolean);
        const blobIndex = parts.indexOf('blob');
        if (blobIndex === 2 && parts.length > 4) {
            parsed = new URL(`https://raw.githubusercontent.com/${parts[0]}/${parts[1]}/${parts[3]}/${parts.slice(4).join('/')}`);
        }
    }
    if (!parsed.pathname.toLowerCase().endsWith('.pdf')) return '';
    return parsed.href;
}

function renderDetailTechnicalSheet(product) {
    const section = document.getElementById('detail-technical-sheet');
    const actions = document.getElementById('detail-technical-sheet-actions');
    const name = document.getElementById('detail-technical-sheet-name');
    const meta = document.getElementById('detail-technical-sheet-meta');
    if (!section || !actions || !name || !meta) return;

    const pdfUrl = normalizeTechnicalSheetUrl(product?.ficha_pdf);
    if (!pdfUrl) {
        section.classList.add('hidden');
        actions.innerHTML = '';
        return;
    }

    const internal = Boolean(localStorage.getItem('pth_session'));
    name.textContent = product.ficha_pdf_nombre || 'Ficha técnica';
    meta.textContent = `Documento PDF · ${product.ficha_pdf_idioma || 'ES'}`;
    const encodedUrl = encodeURIComponent(pdfUrl).replace(/'/g, '%27');
    const encodedProduct = encodeURIComponent(product.nombre || 'Producto').replace(/'/g, '%27');
    actions.innerHTML = internal ? `
        <button type="button" onclick="openTechnicalSheet('${encodedUrl}')" class="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1a4789] text-[10px] font-black uppercase text-white shadow-sm">
            <span class="material-symbols-outlined text-lg">visibility</span> Ver ficha técnica
        </button>
        <div class="mt-2 grid grid-cols-3 gap-2">
            <button type="button" onclick="copyTechnicalSheetLink('${encodedUrl}', this)" class="flex min-h-10 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-[9px] font-black text-slate-600">
                <span class="material-symbols-outlined text-base">link</span> Copiar
            </button>
            <button type="button" onclick="shareTechnicalSheetWhatsApp('${encodedUrl}', '${encodedProduct}')" class="flex min-h-10 items-center justify-center gap-1 rounded-xl bg-[#25D366] text-[9px] font-black text-white">
                <i class="fab fa-whatsapp"></i> WhatsApp
            </button>
            <button type="button" onclick="downloadTechnicalSheet('${encodedUrl}', '${encodedProduct}', this)" class="flex min-h-10 items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50 text-[9px] font-black text-blue-700">
                <span class="material-symbols-outlined text-base">download</span> Descargar
            </button>
        </div>` : `
        <button type="button" onclick="openTechnicalSheet('${encodedUrl}')" class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1a4789] text-xs font-black text-white shadow-md">
            <span class="material-symbols-outlined">description</span> Consultar ficha técnica
            <span class="material-symbols-outlined text-base">open_in_new</span>
        </button>`;
    section.classList.remove('hidden');
}

function openTechnicalSheet(encodedUrl) {
    const url = normalizeTechnicalSheetUrl(decodeURIComponent(encodedUrl || ''));
    if (!url) return alert('La ficha técnica no tiene un enlace válido.');
    window.open(url, '_blank', 'noopener,noreferrer');
}

async function copyTechnicalSheetLink(encodedUrl, button) {
    const url = normalizeTechnicalSheetUrl(decodeURIComponent(encodedUrl || ''));
    if (!url) return alert('La ficha técnica no tiene un enlace válido.');
    let shareUrl = '';
    try {
        const manager = window.gestorName || 'ParaTuHogar';
        shareUrl = await getOrGenerateShortLink(manager, url);
        await navigator.clipboard.writeText(shareUrl);
        const original = button?.innerHTML;
        if (button) button.innerHTML = '<span class="material-symbols-outlined text-base">check</span> Copiado';
        setTimeout(() => { if (button && original) button.innerHTML = original; }, 1600);
    } catch (error) {
        if (shareUrl) window.prompt('Copia el enlace de la ficha técnica:', shareUrl);
        else alert('No se pudo preparar el enlace corto. Comprueba la conexión y vuelve a intentar.');
    }
}

async function shareTechnicalSheetWhatsApp(encodedUrl, encodedProduct) {
    const url = normalizeTechnicalSheetUrl(decodeURIComponent(encodedUrl || ''));
    const productName = decodeURIComponent(encodedProduct || 'Producto');
    if (!url) return alert('La ficha técnica no tiene un enlace válido.');
    const shareWindow = window.open('about:blank', '_blank');
    const manager = window.gestorName || 'ParaTuHogar';
    let shortUrl;
    try { shortUrl = await getOrGenerateShortLink(manager, url); }
    catch (error) { shareWindow?.close(); return alert(error.message); }
    const message = `Te comparto la ficha técnica de *${productName}*:\n${shortUrl}\n\nSi tienes alguna duda, puedo ayudarte a revisar sus características.`;
    const destination = `https://wa.me/?text=${encodeURIComponent(message)}`;
    if (shareWindow) shareWindow.location.replace(destination);
    else window.location.href = destination;
}

async function downloadTechnicalSheet(encodedUrl, encodedProduct, button) {
    const url = normalizeTechnicalSheetUrl(decodeURIComponent(encodedUrl || ''));
    const productName = decodeURIComponent(encodedProduct || 'ficha-tecnica');
    if (!url) return alert('La ficha técnica no tiene un enlace válido.');
    const original = button?.innerHTML;
    if (button) {
        button.disabled = true;
        button.innerHTML = '<span class="material-symbols-outlined animate-spin text-base">progress_activity</span>';
    }
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('No se pudo descargar el PDF');
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = `${productName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ficha-tecnica'}.pdf`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
        window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
        if (button) {
            button.disabled = false;
            button.innerHTML = original;
        }
    }
}

function testTechnicalSheetAdmin() {
    const input = document.getElementById('p-ficha-pdf');
    const normalized = normalizeTechnicalSheetUrl(input?.value);
    if (!input?.value.trim()) return alert('Primero pega el enlace público del PDF.');
    if (!normalized) return alert('El enlace debe comenzar con https:// y terminar en .pdf.');
    input.value = normalized;
    window.open(normalized, '_blank', 'noopener,noreferrer');
}

function renderDetailRelatedProducts(product) {
    const section = document.getElementById('detail-related-section');
    const container = document.getElementById('detail-related-products');
    if (!section || !container || !product) return;

    const normalizeCategory = value => String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9]+/gi, ' ')
        .trim()
        .toUpperCase();
    const category = normalizeCategory(product.categoria);
    const currentPrice = Number(product.precio) || 0;
    const available = productosRaw.filter(item =>
        isProductCurrentlyAvailable(item) && item.nombre !== product.nombre);
    const sameCategory = available.filter(item => {
        const itemCategory = normalizeCategory(item.categoria);
        return itemCategory === category
            || (category.length > 3 && itemCategory.includes(category))
            || (itemCategory.length > 3 && category.includes(itemCategory));
    });
    if (window.PTHGestorOrder?.detail?.(product, sameCategory)) return;
    const pool = sameCategory.length >= 3 ? sameCategory : [
        ...sameCategory,
        ...available.filter(item => !sameCategory.includes(item))
    ];
    const alternatives = pool
        .sort((a, b) => Math.abs((Number(a.precio) || 0) - currentPrice)
            - Math.abs((Number(b.precio) || 0) - currentPrice))
        .slice(0, 3);

    if (!alternatives.length) {
        container.innerHTML = '';
        section.classList.add('hidden');
        return;
    }

    container.innerHTML = alternatives.map(item => {
        const safeName = encodeURIComponent(String(item.nombre || '')).replace(/'/g, '%27');
        return `
            <button onclick="openDetail(decodeURIComponent('${safeName}'))" class="group min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-blue-300 hover:shadow-md">
                <div class="aspect-square overflow-hidden bg-slate-50 p-2">
                    ${window.PTHProductImages.render(fixDriveUrl(item.thumbnail), item.nombre, 'h-full w-full object-contain transition duration-300 group-hover:scale-105')}
                </div>
                <div class="p-2">
                    <p class="line-clamp-2 min-h-[2rem] text-[10px] font-black leading-tight text-slate-700">${escapeDetailText(item.nombre)}</p>
                    <p class="mt-1 truncate text-xs font-black text-[#1a4789]">${getPublicProductPrice(item)}</p>
                </div>
            </button>`;
    }).join('');
    window.PTHMiniPhotos?.watch(container);
    section.classList.remove('hidden');
}

function applyDetailAudienceMode(product) {
    const internal = Boolean(localStorage.getItem('pth_session'));
    [
        'detail-client-availability',
        'detail-client-benefits',
        'detail-client-consult'
    ].forEach(id => document.getElementById(id)?.classList.toggle('hidden', internal));

    const actions = document.getElementById('detail-primary-actions');
    if (actions) {
        actions.classList.toggle('grid-cols-[0.8fr_1.2fr]', !internal);
        actions.classList.toggle('grid-cols-1', internal);
    }
    const relatedEyebrow = document.getElementById('detail-related-eyebrow');
    const relatedTitle = document.getElementById('detail-related-title');
    if (relatedEyebrow) relatedEyebrow.textContent = internal ? 'Opciones para cerrar la venta' : 'Recomendados para ti';
    if (relatedTitle) relatedTitle.textContent = internal ? 'Alternativas para ofrecer' : 'También podría interesarte';

    const updated = document.getElementById('detail-manager-updated');
    const updatedText = document.getElementById('detail-manager-updated-text');
    updated?.classList.toggle('hidden', !internal);
    updated?.classList.toggle('flex', internal);
    if (internal && updatedText) {
        const dateValue = product?.inventario_actualizado_en || product?.updated_at || product?.created_at;
        updatedText.textContent = dateValue
            ? `Producto actualizado el ${new Date(dateValue).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })}`
            : 'Este producto no tiene fecha de actualización registrada';
    }
}

// Enhance only the authenticated catalogue. Its normal cards, checkout and
// offline fallback remain usable even if either optional file is unavailable.
let gestorOrderLoading = false;
function loadGestorOrder() {
    if (gestorOrderLoading || window.PTHGestorOrder) return;
    gestorOrderLoading = true;
    const section = document.getElementById('sec-catalogo');
    section.classList.add('qo-pending');
    // Keep the ordinary filters accessible if either optional asset fails.
    const fallback = () => section.classList.remove('qo-pending');
    const timer = setTimeout(fallback, 5000);
    const css = document.createElement('link'), script = document.createElement('script');
    css.fetchPriority = script.fetchPriority = 'low';
    css.rel = 'stylesheet';
    css.href = '/css/gestor-order.css?v=20261222-academia4';
    script.src = '/js/gestor-order.js?v=20261222-academia4';
    let loaded = 0;
    css.onerror = script.onerror = fallback;
    css.onload = script.onload = () => {
        if (++loaded !== 2 || !window.PTHGestorOrder) return;
        clearTimeout(timer);
        fallback();
        window.PTHGestorOrder.loaded = true;
        if (isGestorCatalogMode() && productosRaw.length) applySort();
    };
    document.head.append(css, script);
}

function renderCatalogProducts(list) {
    if (catalogLoadError) {
        showCatalogLoadError(catalogLoadError.error, catalogLoadError.reload);
        return;
    }
    const container = document.getElementById('productos-container');
    if (!container) return;
    const seller = isGestorCatalogMode();
    if (seller) {
        loadGestorOrder();
        if (window.PTHGestorOrder?.loaded && !window.PTHGestorOrder.ready) window.PTHGestorOrder.start();
    }
    const quick = window.PTHGestorOrder?.ready && window.PTHGestorOrder;
    if (quick) list = quick.prepare(list, seller);
    if (window.PTHShop?.ready) list = window.PTHShop.prepare(list, seller);
    const isList = seller && gestorCatalogView === 'list';
    container.className = isList
        ? 'px-4 md:px-6 py-6 grid grid-cols-1 gap-3'
        : 'px-4 md:px-6 py-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6';

    renderGestorCatalogSummary(list.length);
    const publicResult = document.getElementById('public-catalog-result-label');
    if (publicResult && !seller) {
        const categoryLabel = activeCategory === 'TODOS' ? 'todas las categorías' : activeCategory.toLowerCase();
        publicResult.textContent = `${list.length} ${list.length === 1 ? 'equipo disponible' : 'equipos disponibles'} · ${categoryLabel}`;
    }
    if (!list.length) {
        const term = (document.getElementById('search-bar')?.value || '').trim();
        if (!seller && term.length > 3) trackSpy('BUSQUEDA_VACIA', term);
        container.innerHTML = `
            <div class="col-span-full rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center">
                <span class="material-symbols-outlined text-4xl text-slate-300">search_off</span>
                <p class="mt-3 text-sm font-black text-slate-700">No encontramos productos con estos filtros</p>
                <button onclick="showAllAvailableCatalogProducts()" class="mt-3 text-xs font-black text-[#1a4789] hover:underline">${window.PTHShop?.inSelection?.()?'Quitar filtros de la selección':'Ver todos los disponibles'}</button>
                ${!seller && term ? '<button type="button" class="block mx-auto mt-3 p-3 rounded-xl bg-primary text-white font-bold" onclick="consultStoreAdvisor(true)">Preguntar a mi comercial</button>' : ''}
            </div>`;
        return;
    }

    const visibleList = list.slice(0, catalogVisibleCount);
    const hasMoreProducts = visibleList.length < list.length;

    const productCardsHtml = visibleList.map(product => {
        const price = Number(product.precio) || 0;
        const commission = Number(product.comision) || 0;
        const safeName = encodeURIComponent(String(product.nombre || '')).replace(/'/g, '%27');
        const nameLabel = escapeDetailText(product.nombre);
        let priceDisplay = getPublicProductPrice(product);

        if (!seller) {
            if (window.PTHShop?.ready) return window.PTHShop.card(product, priceDisplay);
            return `
                <article class="group flex flex-col overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm transition hover:shadow-xl">
                    <a href="${getPermanentProductUrl(product)}" onclick="openProductCard(event, decodeURIComponent(decodeURIComponent('${safeName}')))" class="aspect-square w-full overflow-hidden bg-slate-50 p-4">
                    ${window.PTHProductImages.render(fixDriveUrl(product.thumbnail), product.nombre, 'h-full w-full object-contain transition duration-500 group-hover:scale-110')}
                    </a>
                    <div class="flex flex-1 flex-col gap-2 p-4 md:p-5">
                        <div class="flex items-center gap-1 text-[8px] font-black uppercase text-emerald-700">
                            <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Disponible
                        </div>
                        <h3 class="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-slate-800">${nameLabel}</h3>
                        <p class="text-xl font-black text-primary md:text-2xl">${priceDisplay}</p>
                        <div class="space-y-1 border-t border-slate-100 pt-2 text-[9px] font-bold text-slate-500">
                            <p class="flex items-center gap-1"><span class="material-symbols-outlined text-xs text-blue-600">verified_user</span><span class="truncate">${escapeDetailText(window.PTHCheckoutForm.warrantyLabel(product.garantia))}</span></p>
                            <p class="flex items-center gap-1"><span class="material-symbols-outlined text-xs text-blue-600">local_shipping</span><span class="truncate">${escapeDetailText(product.mensajeria || 'Entrega coordinada')}</span></p>
                        </div>
                        <div class="mt-auto grid grid-cols-[1fr_44px] gap-2 pt-1">
                            <a href="${getPermanentProductUrl(product)}" aria-label="Ver detalles de ${nameLabel}" onclick="openProductCard(event, decodeURIComponent(decodeURIComponent('${safeName}')))" class="flex min-h-11 items-center justify-center rounded-xl bg-primary px-2 text-xs font-extrabold text-white shadow-md transition hover:bg-[#12396f]">Ver detalles</a>
                            <button onclick="addProductFromCard(decodeURIComponent('${safeName}'))" class="flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-primary transition hover:bg-blue-100" title="Añadir ${nameLabel} al pedido" aria-label="Añadir ${nameLabel} al pedido">
                                <span class="material-symbols-outlined text-xl">add_shopping_cart</span>
                            </button>
                        </div>
                    </div>
                </article>`;
        }

        const unavailable = !isProductCurrentlyAvailable(product);
        const updatedAt = product.inventario_actualizado_en || product.updated_at || product.created_at;
        const updatedLabel = updatedAt ? formatRelativeCatalogTime(updatedAt) : 'Revisión pendiente';
        if (quick) return quick.card(product, nameLabel, priceDisplay, updatedLabel, unavailable);
        const cardLayout = isList ? 'md:grid md:grid-cols-[150px_1fr_250px] md:items-stretch' : 'flex flex-col';
        const imageLayout = isList ? 'aspect-[4/3] md:aspect-auto md:min-h-[180px]' : 'aspect-square';
        return `
            <article class="group overflow-hidden rounded-2xl border ${unavailable ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200 bg-white'} shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${cardLayout}">
                <a href="${getPermanentProductUrl(product)}" onclick="openProductCard(event, decodeURIComponent(decodeURIComponent('${safeName}')))" class="${imageLayout} relative w-full overflow-hidden bg-slate-50 p-4">
                    ${window.PTHProductImages.render(fixDriveUrl(product.thumbnail), product.nombre, `h-full w-full object-contain transition duration-500 group-hover:scale-105 ${unavailable ? 'grayscale opacity-60' : ''}`, isList ? 'list' : 'grid')}
                </a>
                <div class="flex min-w-0 flex-1 flex-col p-4">
                    <div class="mb-3 flex flex-wrap gap-1.5">${getCatalogProductBadges(product)}</div>
                    <h3 class="line-clamp-2 text-sm font-black leading-snug text-slate-900">${nameLabel}</h3>
                    <p class="mt-1 truncate text-[10px] font-bold uppercase tracking-wide text-slate-400">${escapeDetailText(product.categoria || 'Sin categoría')}</p>
                    <div class="mt-4 grid grid-cols-2 gap-2">
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[8px] font-black uppercase text-slate-400">Cliente paga</span>
                            <strong class="mt-1 block text-lg font-black text-[#1a4789]">${priceDisplay}</strong>
                        </div>
                        <div class="rounded-xl bg-emerald-50 p-3">
                            <span class="block text-[8px] font-black uppercase text-emerald-600">Tu ganancia</span>
                            <strong class="mt-1 block ${offlineStorefront.usingCopy() ? 'text-xs' : 'text-lg'} font-black text-emerald-700">${offlineStorefront.usingCopy() ? 'Disponible al conectar' : '$'+commission}</strong>
                        </div>
                    </div>
                    <div class="mt-3 space-y-1.5 text-[10px] font-bold text-slate-500">
                        <p class="flex items-center gap-1.5"><span class="material-symbols-outlined text-sm">verified</span><span class="truncate">${escapeDetailText(window.PTHCheckoutForm.warrantyLabel(product.garantia))}</span></p>
                        <p class="flex items-center gap-1.5"><span class="material-symbols-outlined text-sm">local_shipping</span><span class="truncate">${escapeDetailText(product.mensajeria || 'Mensajería por confirmar')}</span></p>
                        <p class="flex items-center gap-1.5 text-slate-400"><span class="material-symbols-outlined text-sm">update</span><span>${updatedLabel}</span></p>
                    </div>
                </div>
                <div class="border-t border-slate-100 bg-slate-50/80 p-3 ${isList ? 'md:flex md:flex-col md:justify-center md:border-l md:border-t-0' : ''}">
                    <div class="grid grid-cols-4 gap-1">
                        <button onclick="copyProductOffer(decodeURIComponent('${safeName}'), this)" class="flex min-h-11 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-indigo-600" title="Copiar oferta"><span class="material-symbols-outlined text-xl">content_copy</span></button>
                        <button onclick="shareProductWhatsApp(decodeURIComponent('${safeName}'))" class="flex min-h-11 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-emerald-600" title="Compartir por WhatsApp"><i class="fab fa-whatsapp text-xl"></i></button>
                        <button onclick="downloadProductCardImage(decodeURIComponent('${safeName}'), this)" class="flex min-h-11 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-blue-600" title="Descargar imagen"><span class="material-symbols-outlined text-xl">download</span></button>
                        <button onclick="generateStoryForProduct(decodeURIComponent('${safeName}'), this)" class="flex min-h-11 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500 to-orange-400 text-white shadow-sm" title="Crear Story"><span class="material-symbols-outlined text-xl">auto_awesome</span></button>
                    </div>
                    <button onclick="addProductFromCard(decodeURIComponent('${safeName}'))" ${unavailable ? 'disabled' : ''} class="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-black ${unavailable ? 'cursor-not-allowed bg-slate-200 text-slate-400' : 'bg-[#1a4789] text-white shadow-md hover:bg-[#12396f]'}">
                        <span class="material-symbols-outlined text-lg">${unavailable ? 'block' : 'add_shopping_cart'}</span>${unavailable ? 'No disponible' : 'Añadir al pedido'}
                    </button>
                    <a href="${getPermanentProductUrl(product)}" onclick="openProductCard(event, decodeURIComponent(decodeURIComponent('${safeName}')))" class="mt-2 block w-full py-2 text-center text-[10px] font-black uppercase text-slate-500 hover:text-[#1a4789]">Ver información completa</a>
                </div>
            </article>`;
    }).join('');

    const loadMoreHtml = hasMoreProducts ? `
        <div class="col-span-full flex justify-center py-5">
            <button type="button" onclick="loadMoreCatalogProducts()" class="min-h-12 rounded-2xl bg-[#1a4789] px-8 text-sm font-black text-white shadow-md hover:bg-[#12396f]">
                Cargar más productos (${visibleList.length} de ${list.length})
            </button>
        </div>` : '';

    container.innerHTML = productCardsHtml + loadMoreHtml;
    if (seller && quick) quick.sync();
    window.PTHMiniPhotos?.watch(container);
}

const CATALOG_PAGE_SIZE = 24;
let catalogVisibleCount = CATALOG_PAGE_SIZE;

function renderProducts() {
    if (catalogLoadError) {
        showCatalogLoadError(catalogLoadError.error, catalogLoadError.reload);
        return;
    }
    catalogVisibleCount = CATALOG_PAGE_SIZE;
    applySort();
}

function loadMoreCatalogProducts() {
    catalogVisibleCount += CATALOG_PAGE_SIZE;
    applySort();
}

    // 3. DETALLE DE PRODUCTO
    // 3. DETALLE DE PRODUCTO
 // 3. DETALLE DE PRODUCTO (CON INTERCEPTOR DE PANELES SOLARES)
// 3. DETALLE DE PRODUCTO (CON INTERCEPTORES DE B2B Y PANELES)
// 3. DETALLE DE PRODUCTO (CON INTERCEPTORES DE B2B Y PANELES + HERRAMIENTAS RESTAURADAS)
function openDetail(name, skipSolarCheck = false, fromHistory = false, productId = null) {
    if (!fromHistory && productTraversalPending) return;
    // === SEO DINÁMICO ===
    const nombreReal = name.replace(/&quot;/g, '"');
    selectedProduct = productosRaw.find(p => p.nombre === nombreReal && (productId === null || p.id === productId));

    if(!selectedProduct) return;

    // Las rutas limpias solo pueden escribirse cuando la página se sirve por
    // HTTP(S). Chrome bloquea pushState hacia /producto/... al abrir el HTML
    // directamente mediante file:// durante las pruebas locales.
    if (!fromHistory) pushProductView('detail', selectedProduct);
    document.title = `${nombreReal} | Comprar en Cuba - ParaTuHogar`;

    // === EJECUCIÓN NORMAL (BLOQUEOS ELIMINADOS) ===
    tiempoInicioLectura = Date.now();
    productoActualLectura = name;
    trackSpy('VIO_DETALLE', name);
    window.PTHAnalytics?.event('view_item');

    if (typeof registrarVistaAnalitica === "function") {
        registrarVistaAnalitica(selectedProduct);
    }

    const p = selectedProduct;
    const detailModal = document.getElementById('detail-modal');

    document.getElementById('detail-name').innerText = p.nombre;
    loadDetailDescription(p);

    // Badge de Ganancia
    const oldBadge = document.getElementById('admin-comm-badge');
    if(oldBadge) oldBadge.remove();

    if(typeof isAdmin !== 'undefined' && isAdmin || window.gestorName) {
        const badge = `<div id="admin-comm-badge" class="bg-emerald-500 text-white px-3 py-2 rounded-xl font-black text-[11px] mb-4 flex justify-between items-center shadow-lg shadow-emerald-500/20 uppercase italic">
            <span>Ganancia de Agente:</span>
            <span>${offlineStorefront.usingCopy() ? 'Disponible al conectar' : '$'+(Number(p.comision)||0).toFixed(2)}</span>
        </div>`;
        document.getElementById('detail-name').insertAdjacentHTML('beforebegin', badge);
    }

    // PRECIOS Y DETALLES
    const detailPriceDisplay = getPublicProductPrice(p);
    document.getElementById('detail-price').innerText = detailPriceDisplay;
    const mobilePrice = document.getElementById('detail-mobile-price');
    if (mobilePrice) mobilePrice.innerText = detailPriceDisplay;
    document.getElementById('detail-cat').innerText = p.categoria || '';
    document.getElementById('detail-warranty').innerText = window.PTHCheckoutForm.warrantyLabel(p.garantia);
    document.getElementById('detail-shipping').innerText = p.mensajeria || 'Consultar';

    // IMÁGENES
    const thumbs = [p.thumbnail, p.image1, p.image2, p.image3].filter(url => url && url.length > 5);
    detailGalleryImages = [...new Set((thumbs.length ? thumbs : ['']).map(fixDriveUrl))];
    document.getElementById('detail-main-img').alt = p.nombre;
    document.getElementById('detail-thumbnails').innerHTML = detailGalleryImages.map((url, index) => `
        <button type="button" data-detail-thumbnail onclick="selectDetailImage(${index})" class="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 transition" aria-label="Ver imagen ${index + 1} de ${detailGalleryImages.length}">
            ${window.PTHProductImages.thumbnail(url,'h-full w-full object-contain')}
        </button>
    `).join('');
    window.PTHMiniPhotos?.watch(document.getElementById('detail-thumbnails'));
    selectDetailImage(0);
    renderDetailRelatedProducts(p);
    applyDetailAudienceMode(p);
    renderDetailTechnicalSheet(p);

    // --- CARGAR OPINIONES AL ABRIR EL MODAL ---
    loadProductReviews(p.id, p.nombre, p.categoria);

    // Herramientas de marketing
    const toolsContainer = document.getElementById('marketing-tools-container');
    if (toolsContainer) {
        const session = localStorage.getItem('pth_session');
        if (session) toolsContainer.classList.remove('hidden');
        else toolsContainer.classList.add('hidden');
    }

    detailModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

// A link may prepare a local cart or focus consultation; sending still requires a click.
let productLinkActionConsumed = false;
function openSharedProduct(product, params) {
    if (!product) return;
    const action = params.get('accion');
    const actionable = !productLinkActionConsumed
        && params.getAll('accion').length === 1
        && params.getAll('search').length === 1
        && params.get('search') === product.nombre
        && ['consultar', 'pedido'].includes(action)
        && isProductCurrentlyAvailable(product)
        && Number.isFinite(Number(product.precio)) && Number(product.precio) > 0;
    if (actionable) productLinkActionConsumed = true;
    openDetail(product.nombre);
    if (!actionable) return;
    if (action === 'pedido') addItemToCart(true);
    else document.getElementById('detail-client-consult')?.focus();
}

function consultStoreAdvisor(search = false) {
    const term = search && document.getElementById('search-bar')?.value.trim().slice(0,160);
    const message = term ? 'Hola, busco «' + term + '». ¿Me ayudas a encontrarlo o a elegir una alternativa?' : '';
    if (window.PTHShop?.ready && !isGestorCatalogMode()) return window.PTHShop.ask(null,null,'',message);
    return contactarGestorAtribuido(message);
}

function consultSelectedProduct() {
    if (!selectedProduct) return;
    if (window.PTHShop?.ready && !isGestorCatalogMode()) return window.PTHShop.ask(selectedProduct);
    const message = `Hola, estoy viendo *${selectedProduct.nombre}* en ParaTuHogar y quisiera confirmar disponibilidad, entrega y garantía.`;
    contactarGestorAtribuido(message);
}

    // 4. CARRITO Y PAGOS
   function addItemToCart(fromProductLink = false, stayInCatalogue = false, quantity = 1) {
    if(!Number.isInteger(quantity)||quantity<1||quantity>20)return;
    if (window.PTHPendingCheckoutUI?.cartLocked()) { window.PTHPendingCheckoutUI.message('Espera la confirmación del pendiente antes de cambiar el carrito.'); return; }

    // === NUEVO: LÓGICA DE BLOQUEO B2B ===
    const catActual = (selectedProduct.categoria || "").toUpperCase();
    const esB2B = catActual.includes('MAYORISTA') || catActual.includes('B2B') || catActual.includes('MIPYME');

    if (cart.length > 0) {
        const cartTieneB2B = cart.some(item => (item.categoria || "").toUpperCase().includes('MAYORISTA') || (item.categoria || "").toUpperCase().includes('B2B') || (item.categoria || "").toUpperCase().includes('MIPYME'));

        if (esB2B && !cartTieneB2B) {
            return alert("⛔ No puedes agregar un Lote Mayorista si ya tienes productos normales en el carrito. Vacía el carrito primero.");
        }
        if (!esB2B && cartTieneB2B) {
            return alert("⛔ No puedes agregar productos normales a un pedido Mayorista. Vacía el carrito primero.");
        }
    }
    // ====================================

    const existing = cart.find(item => item.nombre === selectedProduct.nombre);

    let defaultShipping = 0;
    if(selectedProduct.mensajeria && !isNaN(parseFloat(selectedProduct.mensajeria))) {
        defaultShipping = parseFloat(selectedProduct.mensajeria);
    }

    if(existing) {
        if (!fromProductLink) {
            existing.qty+=quantity;
            existing.shipping_linea += defaultShipping*quantity;
        }
    } else {
        cart.push({
            ...selectedProduct,
            qty: quantity,
            precio_venta: Number(selectedProduct.precio),
            comision_actual: Number(selectedProduct.comision || 0),
            comision_original_pool: Number(selectedProduct.comision_original_pool || selectedProduct.comision || 0),
            comision_original_pool_base: Number(selectedProduct.comision_original_pool || selectedProduct.comision || 0),
            shipping_linea: defaultShipping*quantity,
            cup_extra: selectedProduct.cup_extra || 0
        });
        if (!fromProductLink && typeof captureGhostLead === "function") {
            captureGhostLead();
        }
    }

    document.getElementById('cart-count').innerText = cart.reduce((acc, item) => acc + item.qty, 0);
    if (!fromProductLink) window.PTHAnalytics?.event('add_to_cart');
    if (stayInCatalogue) {
        persistNewCartDraft();
        return;
    }
    closeDetail();
    toggleCartModal(true);

    setTimeout(() => {
        const crmSearch = document.getElementById('crm-search');
        if(crmSearch && !window.PTHShop?.ready) crmSearch.focus();
    }, 100);
}

// --- AÑADE ESTA FUNCIÓN NUEVA DEBAJO DE addItemToCart ---
function updateLineShipping(index, value) {
    const val = parseFloat(value);
    if(isNaN(val) || val < 0) return;
    cart[index].shipping_linea = val;
    recalcularTotalFinal(); // Actualiza los totales visuales
}

function renderCart() {
    persistNewCartDraft();
    const container = document.getElementById('cart-items');
    const isGestor = window.gestorName ? true : false;

    // 1. Renderizar Productos
    let htmlItems = cart.map((item, index) => {
        // El checkout respeta siempre el precio publicado/configurado. Los
        // cambios se realizan en “Mis precios”, nunca pedido por pedido.
        const precioInput = `<p class="text-primary font-black text-sm mb-1">$${item.precio_venta}</p>`;

        // --- NUEVO: Lógica del botón de consulta (Solo para clientes) ---
        let botonConsultar = '';


        // Input de Mensajería (Tu lógica original + El botón nuevo debajo)
        // Input de Mensajería eliminado de cada línea porque ahora es Global
        const shippingInput = botonConsultar ? `<div class="mt-2">${botonConsultar}</div>` : '';

        // Tu lógica de colores de ganancia intacta
        let colorGanancia = "text-emerald-500";
        if(item.comision_actual < item.comision) colorGanancia = "text-orange-500";
        if(item.comision_actual > item.comision) colorGanancia = "text-blue-600";

        const gananciaDisplay = isGestor && window.PTHOfflineStorefront?.usingCopy() ? '<p class="text-[9px] font-bold text-slate-500 text-right">Ganancia disponible al conectar</p>' : isGestor ?
            `<p class="text-[9px] font-bold ${colorGanancia} text-right">
                Gan: $${(item.comision_actual * item.qty).toFixed(0)}
             </p>` : '';

        // Estructura HTML (Idéntica a la tuya)
        return `
        <div class="flex gap-2 bg-white dark:bg-gray-800 p-3 rounded-xl relative border border-gray-100 dark:border-gray-700 mb-3 shadow-sm">
            <div class="w-16 h-16 shrink-0">${window.PTHProductImages.render(fixDriveUrl(item.thumbnail), item.nombre, 'w-16 h-16 object-contain bg-gray-50 rounded border border-gray-200', 'list')}</div>
            <div class="flex-1 min-w-0">
                <div class="flex justify-between items-start">
                    <h4 class="text-xs font-bold leading-tight pr-6 mb-1 truncate w-full" title="${item.nombre}">${item.nombre}</h4>
                    <button onclick="removeFromCart(${index})" class="text-gray-300 hover:text-red-500 p-0.5 absolute top-2 right-2"><span class="material-symbols-outlined text-sm">close</span></button>
                </div>

                <div class="flex justify-between items-end mt-1">
                    <!-- Control Cantidad -->
                    <div class="flex items-center gap-2 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600 px-1 h-6">
                        <button onclick="changeQty(${index}, -1)" class="w-5 flex items-center justify-center text-gray-500 font-bold text-xs">-</button>
                        <span class="text-xs font-black min-w-[15px] text-center">${item.qty}</span>
                        <button onclick="changeQty(${index}, 1)" class="w-5 flex items-center justify-center text-gray-500 font-bold text-xs">+</button>
                    </div>

                    <!-- Columna Precios -->
                    <div class="flex flex-col items-end">
                        <div class="flex flex-col items-end">
                           ${isGestor ? `<label class="text-[8px] text-gray-400 font-bold uppercase">Precio Unit.</label>` : ''}
                           ${precioInput}
                        </div>
                        ${shippingInput}
                        ${gananciaDisplay}
                    </div>
                </div>
            </div>
        </div>`;
    }).join('');

    container.innerHTML = htmlItems;
    window.PTHMiniPhotos?.watch(container);
    recalcularTotalFinal();
    // La recogida obligatoria se aplica al pedido completo.
    const isB2BOrder = cart.some(item => (item.categoria || "").toUpperCase().includes('MAYORISTA') || (item.categoria || "").toUpperCase().includes('B2B') || (item.categoria || "").toUpperCase().includes('MIPYME'));

    const checkRecogida = document.getElementById('check-recogida');
    const containerRecogida = checkRecogida ? checkRecogida.parentElement : null;
    const containerDireccion = document.getElementById('check-dir') ? document.getElementById('check-dir').parentElement : null;

    const forced = isB2BOrder || cart.some(window.PTHCheckoutForm.pickupOnly);
    if(forced && checkRecogida) {
        if (!checkRecogida.dataset.forced) checkRecogida.dataset.forced = checkRecogida.checked ? 'pickup' : 'home';
        // Forzar recogida en almacén y ocultar opciones
        checkRecogida.checked = true;
        toggleRecogidaEnAlmacen();
        if(containerRecogida) containerRecogida.style.display = 'none';
        if(containerDireccion) containerDireccion.style.display = 'none';
        if (isB2BOrder) document.getElementById('check-dir').value = "Almacén Inbond (Mayorista B2B)";
    } else if (checkRecogida) {
        if (checkRecogida.dataset.forced) {
            checkRecogida.checked = checkRecogida.dataset.forced === 'pickup';
            delete checkRecogida.dataset.forced;
            toggleRecogidaEnAlmacen();
        }
        if(containerRecogida) containerRecogida.style.display = 'flex';
        if(containerDireccion) containerDireccion.style.display = 'block';
    }
    // ============================================
}

// Función para sumar o restar cantidad
function changeQty(index, delta, stayInCatalogue = false) {
    if (window.PTHPendingCheckoutUI?.cartLocked()) { window.PTHPendingCheckoutUI.message('Espera la confirmación del pendiente antes de cambiar el carrito.'); return; }

    const item = cart[index];
    item.qty += delta;

    // Si baja de 1, preguntar si eliminar
    if (item.qty < 1) {
        if(confirm("¿Eliminar este producto?")) {
            cart.splice(index, 1);
        } else {
            item.qty = 1; // Restaurar a 1 si dice que no
        }
    }

    // Actualizar contador rojo
    document.getElementById('cart-count').innerText = cart.reduce((acc, item) => acc + item.qty, 0);

    // The closed checkout rebuilds from the draft when the seller opens it.
    if (stayInCatalogue) persistNewCartDraft();
    else renderCart();
    // NUEVO: Cada vez que añada algo, actualizamos el Radar si ya puso su teléfono
    if (typeof captureGhostLead === "function") {
        captureGhostLead();
    }

}

    function recalcularTotalFinal() {
    const totalEquipos = cart.reduce((acc, item) => acc + (item.precio_venta * item.qty), 0);
    const costoEnvio = obtenerCostoMensajeriaGlobal();
    renderExpressShipping();
    const totalUSD = costoEnvio === null ? null : totalEquipos + costoEnvio;

    // Actualizar cajas nuevas
    if(document.getElementById('resumen-equipos')) document.getElementById('resumen-equipos').innerText = `$${totalEquipos.toLocaleString()}`;
    if(document.getElementById('resumen-envio')) document.getElementById('resumen-envio').innerText = costoEnvio === null ? (document.getElementById('check-localidad')?.value ? 'Tarifa por confirmar' : 'Selecciona la entrega') : costoEnvio === 0 ? "GRATIS" : `$${costoEnvio.toLocaleString()}`;

    const elTotal = document.getElementById('total-convertido');
    if(elTotal) elTotal.innerText = totalUSD === null ? 'Falta la mensajería' : `$${totalUSD.toLocaleString()}`;
}




function buildSubgestorWhatsappSummary(orderSubgestor, assignedCommission) {
    const parentName = String(orderSubgestor?.parent?.nombre || 'No asignado').trim();
    const subgestorName = String(orderSubgestor?.agent?.nombre || 'No asignado').trim();
    const commission = Number(assignedCommission) || 0;

    return `\n------------------------------------\n👮‍♂️ *DATOS INTERNOS*\nComercial: ${parentName}\nSubgestor: ${subgestorName}\nComisión asignada al subgestor: $${commission}\n`;
}

function getCheckoutFailureMessage(error) {
    switch (error?.code) {
        case 'HOUSE_NUMBER_REQUIRED':
            return 'Completa el número de casa o vivienda. Si no tiene número, escribe S/N. El pedido no se ha enviado.';
        case 'CI_REQUIRED':
            return 'Completa el carnet de identidad con exactamente 11 dígitos. El pedido no se ha enviado.';
        case 'COUPON_INVALID':
        case 'COUPON_UNAVAILABLE':
        case 'COUPON_RATE_LIMIT':
            return error.message || 'No se pudo validar el cupón. Conservamos los datos; revisa el descuento antes de confirmar.';
        case 'SELLER_IDENTITY_AMBIGUOUS':
            return 'No pudimos identificar una única cuenta de atención para este pedido. Contacta con administración. No es un fallo de conexión; tus datos siguen en esta pantalla.';
        case 'SELLER_IDENTITY_INVALID':
            return 'No se pudo validar la cuenta que atiende este pedido. Contacta con administración para revisarla. Tus datos siguen en esta pantalla.';
        case 'SELLER_NOT_FOUND':
            return 'No encontramos la cuenta de atención de este enlace. Pide al contacto que te lo envió un enlace actualizado. Tus datos siguen en esta pantalla.';
        case 'SESSION_INVALID':
        case 'SESSION_CHANGED':
            return 'Tu sesión venció o cambió. Vuelve a iniciar sesión antes de confirmar el pedido. Tus datos siguen en esta pantalla.';
        case 'ORDER_OUTCOME_UNKNOWN':
            return 'Se perdió la confirmación del servidor. Todavía no sabemos si el pedido llegó. No cierres esta pestaña: cuando tengas conexión, pulsa Verificar y reintentar. Primero comprobaremos el recibo.';
        case 'ATTEMPT_EXPIRED':
            return 'Este intento venció. Revisa si el pedido llegó antes de iniciar otro; no se reenviará automáticamente.';
        case 'PAYLOAD_CHANGED':
            return 'Cambiaste datos de un intento pendiente. Conserva los datos originales y comprueba su recibo antes de iniciar otro pedido.';
        case 'CONDITIONS_CHANGED':
            return 'Cambió el precio o la entrega. Comprueba el carrito y confirma nuevamente; todavía no se confirmó este envío.';
        case 'DELIVERY_UNAVAILABLE':
            return 'No se pudo verificar una tarifa de entrega para esta localidad. Revisa la localidad y vuelve a comprobar.';
        case 'PRODUCT_UNAVAILABLE':
            return 'Un producto cambió o dejó de estar disponible. Actualiza el catálogo y revisa el carrito.';
        case 'POSSIBLE_DUPLICATE':
        case 'DUPLICATE_CHECK_UNAVAILABLE':
            return error.message || 'Revisa los pedidos recientes antes de confirmar otra compra. Tus datos se conservan.';
        default:
            return '❌ No pudimos completar el pedido. No cierres esta pantalla y vuelve a intentarlo. Si el problema continúa, informa al administrador.';
    }
}

    // 5. ENVÍO DE PEDIDO (FORMATO EXACTO FOTO CON BRAZOS 💪)
// 5. ENVÍO DE PEDIDO (Lógica de visibilidad Gestor vs Cliente)
// 5. ENVÍO DE PEDIDO (ACTUALIZADO CON CAMPO NOTAS)
    // 5. ENVÍO DE PEDIDO (CON CANDADO DE SEGURIDAD PARA ENVÍO $0)
    const checkoutStorage = (() => {
        try { return window.sessionStorage; } catch (_) { return null; }
    })();
    const checkoutScope = () => window.PTHSecureData.accountId?.() || 'visitor';
    const checkoutTokenKey = () => 'pth_checkout_submission_token' + (checkoutScope() === 'visitor' ? '' : ':' + checkoutScope());
    const checkoutSubmitGuard = window.PTHCheckoutSubmitGuard.createCheckoutSubmitGuard(checkoutStorage, checkoutTokenKey);
    const checkoutOutcomes = new Map();
    function readNewCheckoutOutcome() {
        if (window.PTHPendingCheckoutUI?.active()) return window.PTHPendingCheckoutUI.outcome();
        const key = checkoutTokenKey() + ':outcome';
        try { return JSON.parse(checkoutStorage?.getItem(key) || 'null') || checkoutOutcomes.get(key) || null; }
        catch (_) { return checkoutOutcomes.get(key) || null; }
    }
    async function markNewCheckoutOutcome(value) {
        const key = checkoutTokenKey() + ':outcome', owner = checkoutScope(), token = window.PTHSecureData.token();
        await window.PTHPendingCheckoutUI?.markOutcome(value);
        if (checkoutScope() !== owner || window.PTHSecureData.token() !== token || window.PTHPendingCheckoutUI?.guard()) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
        if (window.PTHPendingCheckoutUI?.active()) return;
        checkoutOutcomes.set(key,value);
        try { checkoutStorage?.setItem(key,JSON.stringify(value)); } catch (_) {}
    }
    function clearNewCheckoutOutcome() {
        if (window.PTHPendingCheckoutUI?.active()) return;
        const key = checkoutTokenKey() + ':outcome'; checkoutOutcomes.delete(key);
        try { checkoutStorage?.removeItem(key); } catch (_) {}
    }
    // The visible form owns its status. A background retry has its own queue row.
    let checkoutInFlight = false;
    function checkoutButton(label, state = 'busy') {
        const button = document.getElementById('final-submit-btn');
        if (!button) return;
        const busy = state === 'busy';
        button.disabled = busy || state === 'confirmed';
        const queue = document.getElementById('pth-queue-order');
        if (queue) queue.disabled = button.disabled;
        button.setAttribute?.('data-checkout-state', state);
        button.setAttribute?.('aria-busy', String(busy));
        if (button.innerText !== label) button.innerText = label;
        const live = document.getElementById('checkout-action-status');
        if (live && live.textContent !== label) live.textContent = label;
    }
    function refreshCheckoutButton() {
        if (checkoutInFlight || window.PTHPendingCheckoutUI?.active() || window.PTHPendingCheckoutUI?.saving?.()) return;
        const pending = window.PTHPendingCheckoutUI?.submitLabel?.();
        if (pending) checkoutButton(pending, 'idle');
        else if (readNewCheckoutOutcome()) checkoutButton('Verificar y reintentar', 'verify');
        else checkoutButton('Confirmar por WhatsApp', 'idle');
    }
    function notifyNewCheckout(message) { if (!window.PTHPendingCheckoutUI?.message(message)) alert(message); }
    function checkoutReceiptPhone() {
        const profile=window.currentUserData;
        const value=profile?.parent_id?profile.parent_telefono:checkoutScope()==='visitor'?getAgentPhone():'5356071095';
        const digits=String(value||'').replace(/\D/g,'');return digits.length===8?'53'+digits:digits;
    }
    window.PTHCheckoutConfirmation?.configure({destination:checkoutReceiptPhone,load:async entry=>{
        const account=checkoutScope(),token=window.PTHSecureData.token();
        const columns='id,orden_dia,proveedor,cliente,telefono,ci,direccion,municipio,producto,total,costo_mensajeria,servicio_mensajeria,plazo_mensajeria_minutos,comision_total,comision_subgestor,gestor,fecha';
        const childColumns=columns.replace(',gestor,fecha',',subgestor_nombre,created_at');
        const codes=entry.receipts.map(r=>r.reference);
        const fetchRows=table=>supabaseClient.from(table).select(table==='pedidos'?columns:childColumns).in('orden_dia',codes);
        let result=await fetchRows(entry.table);
        if(result.error)throw result.error;
        let rows=result.data||[];
        if(entry.table==='pedidos_subgestores'&&rows.length<codes.length){result=await fetchRows('pedidos');if(result.error)throw result.error;rows=[...rows,...(result.data||[])];}
        if(checkoutScope()!==account||window.PTHSecureData.token()!==token)throw Error('SESSION_CHANGED');
        const byCode=new Map(rows.map(row=>[row.orden_dia,row]));if(rows.length!==codes.length||codes.some(code=>!byCode.has(code)))throw Error('RECEIPT_UNAVAILABLE');
        const isSubgestor=Boolean(window.currentUserData?.parent_id),name=window.currentUserData?.nombre;
        const names=[...new Set(rows.map(row=>isSubgestor?name:row.gestor).filter(Boolean))];
        const commercialPhones=Object.fromEntries(await Promise.all(names.map(async commercial=>[commercial,await obtenerTelefonoGestor(commercial)])));
        if(checkoutScope()!==account||window.PTHSecureData.token()!==token)throw Error('SESSION_CHANGED');
        return window.PTHCheckoutConfirmation.format(codes.map(code=>byCode.get(code)),{isSubgestor,isLogged:account!=='visitor',name,commercialPhones});
    }});
    async function confirmPendingCheckout(receipts,options={}) {
        window.PTHCheckoutConfirmation?.show({owner:checkoutScope(),table:options.table||readNewCheckoutOutcome()?.table||'pedidos',phone:options.phone||checkoutReceiptPhone(),message:options.message,receipts:receipts.map(row=>({...row,reference:row.reference||row.orden_dia||row.id}))});
        const proof=options.proof||readNewCheckoutOutcome()?.attempt;
        if(/^pthn[12]\.\d{13}\.p\./.test(proof||'')){
            const section=document.querySelector('#pth-checkout-confirmations section');
            const collection=checkoutScope()==='visitor'&&window.PTHShop?.inSelection?.()?new URLSearchParams(location.search).get('seleccion'):null;
            import('./order-tracking.mjs').then(m=>m.attachTracking(section,proof,collection)).catch(()=>{});
        }
        await window.PTHPendingCheckoutUI?.confirmed(receipts);
        if(window.PTHPendingCheckoutUI?.active()&&!window.PTHPendingCheckoutUI.guard())document.getElementById('checkout-form').reset();
    }
    async function checkNewCheckoutOutcome(outcome) {
        if (outcome.attempt) {
            const result = await window.PTHSecureData.checkout({operation:'receipt',attempt:outcome.attempt});
            if (result.error) throw result.error;
            return {kind:result.data.complete?'confirmed':result.data.confirmed.length?'partial':'absent',receipts:result.data.confirmed.map(row=>({...row,orden_dia:row.reference}))};
        }
        return window.PTHCheckoutRecovery.check({
            authenticated: checkoutScope() !== 'visitor', table: outcome.table, token: outcome.token, providers: outcome.providers, codes: outcome.codes,
            // Gateway forbids filtering token columns. Exact new references use
            // existing scope; compare the attempt key locally, never widen it.
            query: (table,token,codes) => supabaseClient.from(table).select('id,proveedor,submission_token,orden_dia').in('orden_dia',codes)
        });
    }

document.getElementById('checkout-form').onsubmit = async function(e, couponPreviewOnly = false) {
    e.preventDefault();
    if (window.PTHCoupons?.code() && (navigator.onLine === false || offlineStorefront.usingCopy() || window.PTHPendingCheckoutUI?.shouldIntercept())) {
        notifyNewCheckout('Conecta con la tienda para aplicar el cupón. No se enviará sin comprobar el descuento.');
        return;
    }
    if (window.PTHPendingCheckoutUI?.shouldIntercept()) {
        await window.PTHPendingCheckoutUI.interceptSubmit();
        return;
    }
    window.PTHAnalytics?.event('begin_checkout');

    // Debe ejecutarse antes del primer await. Así un doble clic o un reintento
    // mientras carga la red no inicia dos flujos de inserción simultáneos.
    const submissionAttempt = checkoutSubmitGuard.acquire();
    if (!submissionAttempt.accepted) {
        if (window.PTHPendingCheckoutUI?.active()) window.PTHPendingCheckoutUI.failure({code:'NETWORK_ERROR'},'Esperando el envío de la otra pestaña.');
        notifyNewCheckout('⏳ Este pedido ya se está procesando. Espera la confirmación.');
        return;
    }
    const submissionToken = submissionAttempt.token;
    const submissionOwner = checkoutScope();
    const submissionSession = window.PTHSecureData.token();
    const inSubmissionScope = () => checkoutScope() === submissionOwner && window.PTHSecureData.token() === submissionSession && !window.PTHPendingCheckoutUI?.guard();
    const assertSubmissionScope = () => { if (!inSubmissionScope()) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'}); };
    const waitForCheckout = window.PTHCheckoutSubmitGuard.waitForCheckout;
    let checkoutFinished = false;
    const visible = !window.PTHPendingCheckoutUI?.active();
    const step = (label, state) => { if (visible && inSubmissionScope()) checkoutButton(label, state); };
    let expressSelected = false;

    try {
    if (typeof lowConnectivity !== 'undefined' && lowConnectivity.wasSent(newCartOwner,newCartRevision)) {
        notifyNewCheckout('Este carrito ya fue confirmado en otra pestaña. Revisa tus pedidos antes de iniciar otra venta.'); return;
    }
    if (!cart.length) { notifyNewCheckout('Añade productos al carrito antes de confirmar.'); return; }
    if (window.navigator?.onLine === false) {
        notifyNewCheckout('No hay conexión. El carrito sigue en este dispositivo; el pedido todavía no se ha enviado. Vuelve cuando tengas datos y pulsa Confirmar Pedido.');
        return;
    }
    if (window.PTHPendingCheckoutUI?.guard()) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
    const previousOutcome = readNewCheckoutOutcome();
    if (previousOutcome) {
        step('Comprobando recibo…');
        const outcome = await waitForCheckout(checkNewCheckoutOutcome(previousOutcome));
        if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
        if (outcome.kind === 'confirmed') {
            step('✓ Pedido confirmado', 'confirmed');
            await confirmPendingCheckout(outcome.receipts,{table:previousOutcome.table,phone:previousOutcome.phone});
            if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
            notifyNewCheckout('El servidor confirmó este envío: ' + outcome.receipts.map(row => row.orden_dia || row.id).join(', ') + '. No se creó otro pedido.');
            clearNewCheckoutOutcome(); checkoutSubmitGuard.succeed(); checkoutFinished = true;
            lowConnectivity.markSent(newCartOwner,newCartRevision);
            cart = []; if (!window.PTHPendingCheckoutUI?.active()) lowConnectivity.clearDraft(newCartOwner); newCartRevision = null; document.getElementById('cart-count').textContent = '0'; toggleCartModal(false); return;
        }
        if (!['absent','partial'].includes(outcome.kind)) throw Object.assign(new Error('Unconfirmed outcome'),{code:'ORDER_OUTCOME_UNKNOWN'});
        if (previousOutcome.products !== window.PTHLowConnectivity.fingerprint(cart)) {
            notifyNewCheckout('El carrito cambió durante el envío. Primero revisa el intento anterior antes de confirmar otro carrito.'); return;
        }
    }

    // === NUEVO: SABER SI ES RECOGIDA EN ALMACÉN ===
    const isRecogida = document.getElementById('check-recogida') ? document.getElementById('check-recogida').checked : false;
    const addressInput = document.getElementById('check-dir');
    const houseInput = document.getElementById('check-houseNumber');
    const checkoutAddressText = addressInput.value;
    const checkoutHouseNumber = houseInput?.value || '';
    const dirC = window.PTHCheckoutForm.checkoutAddress({
        address: checkoutAddressText, number: checkoutHouseNumber, pickup: isRecogida,
        required: !previousOutcome?.attempt
    });

    // === VERIFICACIÓN DE DISPONIBILIDAD EN TIEMPO REAL (ESCUDO ANTI-CACHÉ) ===
    step('Revisando stock…');
    let verifiedCheckoutProducts;
    try {
        const idsEnCarrito = cart.map(item => item.id);
        const { data: dbProducts, error: dbError } = await waitForCheckout(supabaseClient
            .from('productos')
            .select('id,nombre,disponible,precio,comision,precio_flexible,proveedor,garantia,mensajeria,tamaño_envio,categoria')
            .in('id', idsEnCarrito));

        assertSubmissionScope();

        if (dbError || !Array.isArray(dbProducts)) throw Object.assign(new Error('Inventory unavailable'),{code:'NETWORK_ERROR'});
        verifiedCheckoutProducts = dbProducts;
        if (dbProducts) {
            const noDisponibles = [];
            cart.forEach(cartItem => {
                const dbProd = dbProducts.find(p => p.id === cartItem.id);
                // Si el producto no existe en la DB o su estado disponible no es "SI"
                if (!dbProd || !isProductCurrentlyAvailable(dbProd)) {
                    noDisponibles.push(cartItem.nombre);
                }
            });

            if (noDisponibles.length > 0) {
                notifyNewCheckout(`⚠️ PEDIDO DETENIDO POR INVENTARIO:\n\nLos siguientes productos ya no se encuentran disponibles:\n\n• ${noDisponibles.join('\n• ')}\n\nPor favor, actualice la página para refrescar el catálogo.`);

                return; // Detiene la ejecución e impide que se guarde el pedido o se envíe el WhatsApp
            }
        }
    } catch (errCheck) {
        throw errCheck;
    }
    // =======================================================================

    // === 1. NUEVO: VALIDAR LOCALIDAD ===
    const selectLocalidad = document.getElementById('check-localidad');
    // Si es recogida, forzamos texto. Si no, tomamos el del select
    const localidadC = isRecogida ? "Centro de Entrega" : (selectLocalidad ? selectLocalidad.value : "");

    // Solo validamos que no esté vacío si NO es recogida
    if (!isRecogida && (!localidadC || localidadC === "")) {
        notifyNewCheckout("⚠️ Por favor, selecciona una Localidad/Reparto antes de confirmar el pedido.");
        return;
    }

    // === 2. NUEVO: CÁLCULO GLOBAL DE ENVÍO ===
    const envioTotalGlobal = typeof obtenerCostoMensajeriaGlobal === 'function' ? obtenerCostoMensajeriaGlobal() : 0;
    expressSelected = expressShippingSelected();
    if (previousOutcome && Boolean(previousOutcome.express) !== expressSelected) {
        notifyNewCheckout('Conserva el servicio del intento anterior para comprobar el pedido: ' + (previousOutcome.express ? 'Exprés' : 'Ordinaria') + '.');
        return;
    }
    if (envioTotalGlobal === null) {
        notifyNewCheckout('No hay una tarifa de entrega disponible para esta zona. Comprueba municipio y localidad antes de confirmar.');
        return;
    }

    // Solo alertamos de envío $0 si NO es recogida en almacén
    if (!isRecogida && envioTotalGlobal === 0 && !cart.every(window.PTHCheckoutForm.freeDelivery)) {
        const confirmarGratis = confirm("⚠️ ¡ATENCIÓN: ENVÍO $0! ⚠️\n\nEl costo de mensajería para esta zona está en $0.\n\n¿Estás seguro de procesar el pedido sin cobrar envío?\n\n[Aceptar] = Sí, es correcto. Enviar.\n[Cancelar] = ¡Me olvidé! Volver para corregir.");
        if (!confirmarGratis) return;
    }

    // Un producto sin garantía no puede llegar a la inserción del pedido. La base
    // de datos necesita una duración válida para conservar la cobertura vendida.
    const productosSinGarantia = cart.filter(item => !String(item.garantia || '').trim());
    if (productosSinGarantia.length > 0) {
        notifyNewCheckout(`⚠️ PEDIDO DETENIDO POR DATOS INCOMPLETOS:\n\nFalta configurar la garantía de:\n\n• ${productosSinGarantia.map(item => item.nombre).join('\n• ')}\n\nUn administrador debe completar la garantía del producto antes de venderlo.`);
        return;
    }

    step('Verificando datos…');

    const session = localStorage.getItem('pth_session');
    const isLogged = !!session;


    // === CAPTURA DE DATOS DEL FORMULARIO ===
    const nombreC = document.getElementById('check-nombre').value;
    const ciC = window.PTHCheckoutForm.validateIdentity(document.getElementById('check-ci').value,!window.PTHPendingCheckoutUI?.active()||window.PTHPendingCheckoutUI.active().row.identityRequired===true) || "No especificado";
    const telC = document.getElementById('check-tel').value;

    // 👇 INICIO DEL ESCUDO PROTECTOR (LISTA NEGRA) 👇
    const telLimpioCheck = telC.replace(/\D/g, '');
    const blacklistCandidates = new Set([telLimpioCheck]);

    // Compatibilidad con registros cubanos antiguos (8 dígitos) y nuevos (+53).
    if (telLimpioCheck.startsWith('53') && telLimpioCheck.length === 10) {
        blacklistCandidates.add(telLimpioCheck.substring(2));
    } else if (telLimpioCheck.length === 8) {
        blacklistCandidates.add('53' + telLimpioCheck);
    }

    const { data: blockedMatches, error: blacklistError } = await waitForCheckout(supabaseClient
        .from('blacklist')
        .select('tipo, motivo, telefono')
        .in('telefono', [...blacklistCandidates])
        .limit(1));

    assertSubmissionScope();

    if (blacklistError) {
        if (window.PTHPendingCheckoutUI?.active()) throw Object.assign(new Error('Risk check unavailable'),{code:'NETWORK_ERROR'});
        notifyNewCheckout('⚠️ No pudimos verificar el teléfono en el Radar de Riesgos. Por seguridad, intenta confirmar el pedido nuevamente.');
        return;
    }

    const isBlocked = blockedMatches?.[0];

    if (isBlocked) {
        notifyNewCheckout(`🚨 ALERTA DE SEGURIDAD 🚨\n\nEste número de teléfono está registrado en nuestra base de datos como Cliente ${isBlocked.tipo.toUpperCase()}.\n\nMotivo del reporte: ${isBlocked.motivo}\n\nPor seguridad del equipo, este pedido no puede ser procesado.`);

        return; // 🛑 ESTO DETIENE LA COMPRA TOTALMENTE
    }
    // 👆 FIN DEL ESCUDO PROTECTOR 👆

    // Si marcó recogida, sobrescribimos Municipio y Dirección automáticamente
    const municipioC = isRecogida ? "Almacén" : document.getElementById('check-municipio').value;

    const notasInput = document.getElementById('check-notas');
    const notasC = notasInput ? notasInput.value.trim() : "";

    const valVuelto = document.getElementById('check-vuelto').value;
    const metodoPagoSeleccionado = document.getElementById('check-moneda-pago').value;
    const vueltoC = (valVuelto && valVuelto > 0) ? `${valVuelto}` : "no";

    // EL CEREBRO: DETECTAR QUIÉN SE LLEVA LA COMISIÓN
    let activeGestor = await waitForCheckout(obtenerDuenoReal(telC));
    assertSubmissionScope();
    const checkoutHierarchy = await waitForCheckout(resolveSalesHierarchy(activeGestor));
    const canonicalGestor = checkoutHierarchy?.agent?.nombre || activeGestor;
    assertSubmissionScope();
    const orderSubgestor = checkoutHierarchy?.isSubgestor ? checkoutHierarchy : null;

    // Revalidar precios contra Supabase antes de guardar. Esto bloquea carritos
    // antiguos, cachés desactualizadas o cualquier edición manual del HTML.
    const cartProductIds = [...new Set(cart.map(item => item.id).filter(Boolean))];
    const checkoutBaseProducts = verifiedCheckoutProducts;
    if (!checkoutBaseProducts) {
        throw new Error('No se pudieron validar los precios vigentes del pedido.');
    }

    let checkoutCustomPrices = [];
    const pricingOwner = checkoutHierarchy?.pricingOwnerName;
    if (pricingOwner) {
        const { data: customRows, error: customRowsError } = await waitForCheckout(supabaseClient
            .from('precios_personalizados')
            .select('producto_id, nuevo_precio, comision_subgestor')
            .eq('gestor', pricingOwner)
            .in('producto_id', cartProductIds));
        assertSubmissionScope();
        if (customRowsError) throw customRowsError;
        checkoutCustomPrices = customRows || [];
    }

    const priceMismatches = [];
    cart.forEach(item => {
        const base = checkoutBaseProducts.find(product => product.id === item.id);
        if (!base) {
            priceMismatches.push(item.nombre);
            return;
        }
        for (const field of ['proveedor','garantia','mensajeria','tamaño_envio','categoria']) {
            if (base[field] !== undefined && String(item[field] || '') !== String(base[field] || '')) {
                priceMismatches.push(`${item.nombre}: cambió ${field === 'proveedor' ? 'la entrega' : field === 'garantia' ? 'la garantía' : 'el envío'}`);
                item[field] = base[field];
            }
        }
        const custom = checkoutCustomPrices.find(row => row.producto_id === item.id);
        const basePrice = Number(base.precio) || 0;
        const customPrice = Number(custom?.nuevo_precio);
        const expectedPrice = base.precio_flexible === 'SI' && Number.isFinite(customPrice) && customPrice >= basePrice
            ? customPrice
            : basePrice;
        const expectedPoolCommission = (Number(base.comision) || 0) + (expectedPrice - basePrice);
        const expectedSellerCommission = orderSubgestor
            ? (Number(custom?.comision_subgestor) || 0)
            : expectedPoolCommission;

        if (Math.abs(Number(item.precio_venta) - expectedPrice) > 0.001) {
            priceMismatches.push(`${item.nombre}: $${item.precio_venta} → $${expectedPrice}`);
            item.precio = expectedPrice;
            item.precio_venta = expectedPrice;
        }
        item.comision = expectedSellerCommission;
        item.comision_actual = expectedSellerCommission;
        item.comision_original_pool = expectedPoolCommission;
        item.comision_original_pool_base = expectedPoolCommission;
    });

    if (priceMismatches.length > 0) {
        renderCart();
        notifyNewCheckout(`⚠️ CAMBIARON LAS CONDICIONES DEL CARRITO:\n\n• ${priceMismatches.join('\n• ')}\n\nEl carrito fue actualizado. Revisa el total, la entrega y la garantía; confirma nuevamente.`);
        return;
    }

    // --- CORRECCIÓN ENRUTAMIENTO DE WHATSAPP ---
    const PHONE_DUENO_TIENDA = "5356071095";
    let whatsappDestino = PHONE_DUENO_TIENDA;

    if (orderSubgestor?.parent?.telefono) {
        // Tanto el pedido manual como el realizado desde el enlace de un
        // subgestor se comunican exclusivamente con su gestor principal.
        let parentTel = orderSubgestor.parent.telefono.replace(/\D/g, '');
        if (parentTel.length === 8) parentTel = "53" + parentTel;
        whatsappDestino = parentTel;
        console.log("➡️ Pedido de subgestor enrutado a su Gestor Principal:", parentTel);
    } else if (isLogged) {
        // 2. Si es un Gestor Principal logueado, va al dueño de la tienda
        whatsappDestino = PHONE_DUENO_TIENDA;
    } else {
        // 3. Si es un cliente final comprando por el link de la tienda
        if (activeGestor !== "Venta Directa") {
            if (checkoutHierarchy?.agent?.telefono) {
                    let w = checkoutHierarchy.agent.telefono.replace(/\D/g, '');
                    if (w.length === 8) w = "53" + w;
                    whatsappDestino = w;
            }
        }
    }

    // ... (El resto de tu código de la línea: // LÓGICA DE BINDEO (MODO DIOS) hacia abajo se queda exactamente igual)

    // La protección se actualiza únicamente después de guardar el pedido.
    // Así, quien realiza el cierre completo recibe la comisión y la nueva ventana.

    let origenPedido = "Directo/Web";
    if (isLogged) {
        origenPedido = "Manual (Panel)";
    } else if (activeGestor !== "Venta Directa") {
        origenPedido = "Enlace Compartido";
    }

    // AGRUPAR CARRITO
    const gruposPorProveedor = cart.reduce((acc, item) => {
        const prov = item.proveedor || 'General';
        if (!acc[prov]) acc[prov] = [];
        acc[prov].push(item);
        return acc;
    }, {});

    let mensajeRaw = "";
    const whatsappParts = [];
    const promesas = [];
    const protectionOrderIds = [];
    // The verified order owner may differ from the account taking the order.
    const agentPhone = normalizeCommercialPhone(checkoutHierarchy?.agent?.telefono) || 'No disponible';

    // Bandera para asignar el envío global SOLO a un vale (por si hay múltiples proveedores)
    let envioYaCobrado = false;

    if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});

    // GENERAR VALES Y MENSAJE
    for (const [prov, productos] of Object.entries(gruposPorProveedor)) {

        let detalleCuerpo = "";
        let subtotalProductos = 0;
        let comisionTotalVale = 0; // Guardará la comisión configurada para el subgestor ($3)
        let comisionOriginalPoolVale = 0; // Guardará la comisión total del producto en la tienda ($5)

        // Asignación inteligente del costo de envío
        let envioTotalVale = 0;
        if (!envioYaCobrado) {
            envioTotalVale = envioTotalGlobal;
            envioYaCobrado = true;
        }

        productos.forEach(item => {
            const costoEquipo = Number(item.precio_venta) * Number(item.qty);
            subtotalProductos += costoEquipo;

            if (activeGestor !== "Venta Directa") {
                comisionTotalVale += (item.comision_actual * item.qty);
                comisionOriginalPoolVale += ((item.comision_original_pool || item.comision_actual) * item.qty);
            }

            // Ya no mostramos el envío individual aquí, solo el equipo
            detalleCuerpo += `📦 ${item.qty}x ${item.nombre}\n💵 Equipo: $${item.precio_venta}\n`;
        });

        let totalUSDVale = subtotalProductos + envioTotalVale;

        // CONSTRUCCIÓN DEL MENSAJE DE WHATSAPP (Añadido Reparto)
        let mensajeVale = `📅 Fecha: ${new Date().toLocaleDateString()}\n\n`;
        mensajeVale += `👤 *CLIENTE*\nNombre: ${nombreC}\nTel: ${telC}\nDirección: ${dirC}\n📍 Zona: ${localidadC}, ${municipioC}\n${ciC !== "No especificado" ? "CI: "+ciC : ""}\n\n`;

        if (notasC) {
            mensajeVale += `📝 *NOTAS / OBSERVACIONES:*\n${notasC}\n\n`;
        }

        mensajeVale += `🛒 *DETALLE*\n${detalleCuerpo}\n`;
        mensajeVale += `💰 *TOTAL A PAGAR: $${totalUSDVale} USD*\n(Equipos: $${subtotalProductos} + Envío: $${envioTotalVale})\n`;
        mensajeVale += `💳 *MÉTODO PAGO:* ${metodoPagoSeleccionado}\n`;

        if(vueltoC !== "no") mensajeVale += `⚠️ *OJO VUELTO:* Necesita vuelto de $${vueltoC}\n`;

        if (orderSubgestor && isLogged) {
            mensajeVale += buildSubgestorWhatsappSummary(orderSubgestor, comisionTotalVale);
        } else if (isLogged) {
            mensajeVale += `\n------------------------------------\n👮‍♂️ *DATOS INTERNOS*\nComercial: ${canonicalGestor}\nComisión: $${comisionTotalVale}\nTel Comercial: ${agentPhone}\n`;
        }

        mensajeVale += `\n------------------------------------\n\n`;
        whatsappParts.push({proveedor:prov,body:mensajeVale});

        // GUARDAR EN BASE DE DATOS (Incluyendo Localidad)

        // ANIDAMOS EL MÉTODO DE PAGO Y VUELTO EN LAS NOTAS PARA PODER EXTRAERLO DESPUÉS EN EL REENVÍO
        let notasExtended = notasC;
        if (metodoPagoSeleccionado) notasExtended += (notasExtended ? ` ` : ``) + `[PAGO: ${metodoPagoSeleccionado}]`;
        if (vueltoC !== "no") notasExtended += (notasExtended ? ` ` : ``) + `[VUELTO: ${vueltoC}]`;

        const direccionFinalDB = notasExtended ? `${dirC} (${localidadC}) [NOTA: ${notasExtended}]` : `${dirC} (${localidadC})`;
        const garantiasDelVale = productos.map(item => ({
            nombre: item.nombre,
            garantia: String(item.garantia || 'Por confirmar').trim()
        }));
        const garantiaVentaVale = garantiasDelVale
            .map(item => `${item.nombre}: ${item.garantia}`)
            .join(' | ');
        const garantiasUnicas = [...new Set(garantiasDelVale.map(item => item.garantia))];
        const garantiaDiasVale = garantiasUnicas.length === 1 ? parseWarrantyDays(garantiasUnicas[0]) : null;

        // --- INTERCEPTOR DE ÓRDENES DE SUBGESTORES ---
        let insertPromise;

        if (orderSubgestor) {
            // El pedido va a la cola de aprobación del Gestor Principal
            insertPromise = {
                _lineas: productos.map(p => ({ producto_id: p.id, cantidad: p.qty })),
                subgestor_id: orderSubgestor.agent.id,
                _referral_reference: isLogged ? null : window.PTHAffiliate?.checkoutReference?.() || null,
                subgestor_nombre: orderSubgestor.agent.nombre,
                parent_gestor_id: orderSubgestor.parent.id,
                parent_gestor_nombre: orderSubgestor.parent.nombre,
                cliente: nombreC,
                telefono: telC,
                ci: ciC,
                direccion: direccionFinalDB,
                municipio: municipioC,
                producto: productos.map(p => `${p.qty}x ${p.nombre} [USD]`).join(' + '),
                total: totalUSDVale,
                costo_mensajeria: envioTotalVale,
                comision_total: comisionOriginalPoolVale, // <-- Guardamos la comisión completa original de la tienda ($5)
                comision_subgestor: comisionTotalVale,   // <-- Guardamos la comisión del subgestor por separado ($3)
                proveedor: prov,
                garantia_venta: garantiaVentaVale,
                garantia_dias: garantiaDiasVale,
                submission_token: submissionToken
            };
        } else {
            // Pedido normal (va directo al Almacén Central)
            insertPromise = {
                _lineas: productos.map(p => ({ producto_id: p.id, cantidad: p.qty })),
                gestor: activeGestor,
                _referral_reference: isLogged ? null : window.PTHAffiliate?.checkoutReference?.() || null,
                cliente: nombreC,
                ci: ciC,
                telefono: telC,
                direccion: direccionFinalDB,
                municipio: municipioC,
                producto: productos.map(p => `${p.qty}x ${p.nombre} [USD]`).join(' + '),
                total: totalUSDVale,
                costo_mensajeria: envioTotalVale,
                comision_total: comisionTotalVale,
                estado: 'Pendiente',
                pago_gestor: 'Pendiente',
                proveedor: prov,
                origen: origenPedido,
                garantia_venta: garantiaVentaVale,
                garantia_dias: garantiaDiasVale,
                submission_token: submissionToken
            };
        }
        if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
        promesas.push(insertPromise);
    }

    const draft = lowConnectivity.readDraft(newCartOwner);
    if (!volatileCheckoutIntent || volatileCheckoutIntent.owner !== submissionOwner || volatileCheckoutIntent.products !== window.PTHLowConnectivity.fingerprint(cart)) {
        volatileCheckoutIntent = { owner: submissionOwner, products: window.PTHLowConnectivity.fingerprint(cart), intentId: Array.from(crypto.getRandomValues(new Uint8Array(32)),v => v.toString(16).padStart(2,'0')).join(''), savedAt: Date.now() };
    }
    const intent = window.PTHPendingCheckoutUI?.intent() || draft || volatileCheckoutIntent;
    const couponCode = window.PTHCoupons?.code() || '';
    if (couponCode && (window.PTHPendingCheckoutUI?.active() || offlineStorefront.usingCopy())) throw Object.assign(new Error('Conecta con la tienda para aplicar el cupón. El pedido no se ha enviado.'),{code:'COUPON_UNAVAILABLE'});
    const request = { table: orderSubgestor ? 'pedidos_subgestores' : 'pedidos', inputs: promesas, delivery: { pickup: isRecogida, municipio: municipioC, localidad: localidadC }, intentId: intent.intentId, intentCreatedAt: intent.savedAt, attempt: previousOutcome?.attempt, ...(couponCode ? {coupon:couponCode} : {}) };
    const deliveryUnchanged = () => (!couponCode || couponCode === window.PTHCoupons?.code() && document.getElementById('check-tel').value === telC) && expressSelected === expressShippingSelected()
        && Boolean(document.getElementById('check-recogida')?.checked) === isRecogida
        && (isRecogida || (document.getElementById('check-municipio').value === municipioC
            && document.getElementById('check-localidad').value === localidadC
            && addressInput.value === checkoutAddressText && (houseInput?.value || '') === checkoutHouseNumber));
    if (expressSelected) request.delivery.service = 'express';
    step(couponPreviewOnly ? 'Revisando cupón…' : 'Verificando total…');
    const quote = await waitForCheckout(window.PTHSecureData.checkout({ ...request, operation: 'quote' }));
    if (quote.error) throw quote.error;
    if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
    if (quote.data.complete) step('✓ Pedido confirmado', 'confirmed');
    if (quote.data.complete) await confirmPendingCheckout(quote.data.confirmed,{proof:quote.data.attempt,table:request.table,phone:whatsappDestino});
    if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
    if (quote.data.complete) {
        notifyNewCheckout('El servidor ya confirmó este envío: ' + quote.data.confirmed.map(row => row.reference).join(', ') + '. No se creó otro pedido.');
        clearNewCheckoutOutcome(); checkoutSubmitGuard.succeed(); checkoutFinished = true; lowConnectivity.markSent(newCartOwner,newCartRevision); if (!window.PTHPendingCheckoutUI?.active()) lowConnectivity.clearDraft(newCartOwner); cart = []; newCartRevision = null; document.getElementById('cart-count').textContent = '0'; toggleCartModal(false); return;
    }
    if (couponCode && !deliveryUnchanged()) {
        window.PTHCoupons.failure({message:'Cambiaste el teléfono, el código o la entrega. Aplica el cupón otra vez.'});
        return;
    }
    window.PTHPendingCheckoutUI?.verifyEstimate(quote.data);
    const pendingOutcome = { token: submissionToken, attempt: quote.data.attempt, table: request.table, phone:whatsappDestino, providers: Object.keys(gruposPorProveedor), codes: protectionOrderIds, products: window.PTHLowConnectivity.fingerprint(cart), ...(expressSelected ? {express:true} : {}) };
    if (window.PTHPendingCheckoutUI?.active()) await markNewCheckoutOutcome(pendingOutcome);
    const changedTerms = quote.data.terms.some(term => {
        const expected = promesas.find(input => input.proveedor === term.proveedor);
        return !expected || Math.abs(Number(expected.total)-Number(term.total)-Number(term.descuento_productos||0)) > 0.001 || Math.abs(Number(expected.costo_mensajeria)-Number(term.costo_mensajeria)) > 0.001 || expected.garantia_venta !== term.garantia_venta;
    });
    if (changedTerms) {
        for (const term of quote.data.terms) for (const price of term.prices || []) {
            const item = cart.find(row => row.id === price.id); if (item) { item.precio = price.price; item.precio_venta = price.price; if (price.garantia) item.garantia = price.garantia; }
        }
        if (expressSelected) await loadTarifasMensajeria();
        else newCheckoutShippingOverride = { fingerprint: window.PTHLowConnectivity.fingerprint(cart), municipio: municipioC, localidad: localidadC, pickup: isRecogida, cost: quote.data.terms.reduce((sum,term) => sum + Number(term.costo_mensajeria),0) };
        renderCart(); notifyNewCheckout('El servidor comprobó nuevas condiciones de precio, garantía o entrega. Revisa el total actualizado y pulsa Confirmar Pedido nuevamente.'); return;
    }
    if (couponCode && !window.PTHCoupons.review(request,quote.data)) return;
    // Applying a code is a quote-only gesture, never authorization to insert.
    if (couponPreviewOnly) return;
    if (couponCode) for (const part of whatsappParts) {
        const term=quote.data.terms.find(row=>row.proveedor===part.proveedor);
        const oldTotal=promesas.find(row=>row.proveedor===part.proveedor).total;
        part.body=part.body.replace(`$${oldTotal} USD*`,`$${Number(term.total).toFixed(2)} USD*`).replace(/\(Equipos:.*?\)\n/,window.PTHCouponEconomics.message(term));
    }
    let duplicateReview=null;
    if(quote.data.duplicates?.length){
        if(window.PTHPendingCheckoutUI?.active())duplicateReview=await window.PTHPendingCheckoutUI.reviewDuplicates(quote.data);
        else {
            const refs=quote.data.duplicates.map(row=>'#'+row.reference).join(', ');
            if(!confirm('Ya existe un pedido reciente parecido: '+refs+'.\n\nSi es el mismo pedido, pulsa Cancelar y revísalo en Mi dashboard. ¿Confirmas que esta es otra compra distinta?'))return;
            duplicateReview=quote.data.duplicateReview;
        }
    }
    assertSubmissionScope();
    if (!deliveryUnchanged()) {
        notifyNewCheckout('Cambió el servicio o la zona de entrega. Revisa el total y confirma nuevamente. No se envió el pedido.');
        return;
    }
    if (expressSelected) {
        const minutes = quote.data.terms[0]?.plazo_mensajeria_minutos;
        if (!Number.isInteger(minutes) || minutes <= 0 || quote.data.terms.some(t => t.servicio_mensajeria !== 'express' || t.plazo_mensajeria_minutos !== minutes)) {
            notifyNewCheckout('El servidor no confirmó el servicio exprés. No se envió el pedido.');
            return;
        }
        if (!confirm(`Confirmar envío exprés por $${envioTotalGlobal.toFixed(2)} USD · ${minutes} min estimados.`)) return;
        for (const part of whatsappParts) part.body += `\n🚚 Exprés · ${minutes} min estimados\n`;
    }
    if (!window.PTHPendingCheckoutUI?.active()) await markNewCheckoutOutcome(pendingOutcome);
    assertSubmissionScope();
    if (!deliveryUnchanged()) {
        if (!previousOutcome) clearNewCheckoutOutcome();
        notifyNewCheckout('Cambió el servicio o la zona de entrega. Revisa el total y confirma nuevamente. No se envió el pedido.');
        return;
    }
    step('Enviando pedido…');
    const result = await waitForCheckout(window.PTHSecureData.checkout({ ...request, operation: 'submit', attempt: quote.data.attempt, quote: quote.data.quote,duplicateReview }));
    assertSubmissionScope();
    if (result.error) {
        // These gateway replies precede insertion. Never clear a marker
        // from an earlier attempt whose result was already uncertain.
        if (!previousOutcome && ['CONDITIONS_CHANGED','DELIVERY_UNAVAILABLE','PRODUCT_UNAVAILABLE','POSSIBLE_DUPLICATE','COUPON_INVALID','COUPON_RATE_LIMIT'].includes(result.error.code)) clearNewCheckoutOutcome();
        throw result.error;
    }
    if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
    if (result.data?.complete) {
        const confirmed = result.data.confirmed;
        if (!Array.isArray(confirmed) || confirmed.length !== whatsappParts.length ||
            whatsappParts.some(part=>!confirmed.some(row=>row.proveedor===part.proveedor&&typeof row.reference==='string'&&row.reference))) {
            throw Object.assign(new Error('Incomplete references'),{code:'ORDER_OUTCOME_UNKNOWN'});
        }
        protectionOrderIds.push(...confirmed.map(row=>row.reference));
        mensajeRaw = whatsappParts.map(part=>`🧾 *NUEVO PEDIDO #${confirmed.find(row=>row.proveedor===part.proveedor).reference}*\n`+part.body).join('');
        // Messages must use acknowledged references, never freshly reserved
        // numbers from a retry. Recovered receipts reload the scoped vale.
        const fresh=!previousOutcome;
        step('✓ Pedido confirmado', 'confirmed');
        await confirmPendingCheckout(result.data.confirmed,{proof:quote.data.attempt,table:request.table,phone:whatsappDestino,message:fresh?mensajeRaw.trim():null});
    }
    if (checkoutScope() !== submissionOwner || window.PTHPendingCheckoutUI?.guard() || window.PTHSecureData.token() !== submissionSession) throw Object.assign(new Error('Session changed'),{code:'SESSION_CHANGED'});
    if (!result.data?.complete) throw Object.assign(new Error('Unconfirmed write'),{code:'ORDER_OUTCOME_UNKNOWN'});
    if (previousOutcome) {
        notifyNewCheckout('El servidor confirmó este envío: ' + result.data.confirmed.map(row => row.reference).join(', ') + '. No necesitas enviarlo otra vez.');
        clearNewCheckoutOutcome(); checkoutSubmitGuard.succeed(); checkoutFinished = true; lowConnectivity.markSent(newCartOwner,newCartRevision); if (!window.PTHPendingCheckoutUI?.active()) lowConnectivity.clearDraft(newCartOwner); cart = []; newCartRevision = null; document.getElementById('cart-count').textContent = '0'; toggleCartModal(false); return;
    }

    clearNewCheckoutOutcome();
    // Only an acknowledged server result reaches this success path.
    lowConnectivity.markSent(newCartOwner,newCartRevision);
    if (!window.PTHPendingCheckoutUI?.active()) lowConnectivity.clearDraft(newCartOwner);
    checkoutSubmitGuard.succeed();
    checkoutFinished = true;

    if (activeGestor !== 'Venta Directa') {
        const protection = await waitForCheckout(recordCustomerClosure(telC, canonicalGestor, protectionOrderIds.join(',')));
        assertSubmissionScope();
        if (protection.transferred) {
            console.log(`🔄 Cliente transferido por cierre completo: ${protection.previousOwner} → ${activeGestor}`);
        }
        if (canonicalGestor === window.gestorName) {
            protectedCustomerCountOwner = null;
            protectedCustomerCountValue = null;
            if (!window.PTHPendingCheckoutUI?.active()) window.PTHFollowups?.scheduleProtectedCustomer?.({
                cliente: nombreC,
                telefono: telC,
                producto: cart.map(item => item.nombre).join(', '),
                pedido_id: protectionOrderIds.join(',')
            });
        }
    }

    if (window.PTHPendingCheckoutUI?.active()) {
        cart = []; newCartRevision = null; document.getElementById('cart-count').textContent = '0'; toggleCartModal(false); return;
    }

    const mensajeCodificado = encodeURIComponent(mensajeRaw.trim());

    if (!isLogged) {
        trackSpy('COMPRA_CONFIRMADA', nombreC);
    window.PTHAnalytics?.event('generate_lead');
    }

    window.open(`https://api.whatsapp.com/send?phone=${whatsappDestino}&text=${mensajeCodificado}`, '_blank');

    // Generar PDF para el cliente
    const totalGlobalProductos = cart.reduce((acc, i) => acc + (i.precio_venta * i.qty), 0);
    const dirPDF = dirC + ' (' + localidadC + ', ' + municipioC + ')';

    const datosParaPDF = {
        cliente: nombreC,
        ci: ciC,
        telefono: telC,
        direccion: dirPDF,
        referencias: [...protectionOrderIds],
        totalUSD: couponCode ? quote.data.terms.reduce((sum,t)=>sum+Number(t.total),0) : totalGlobalProductos + envioTotalGlobal,
        mensajeria: envioTotalGlobal,
        descuento: couponCode ? quote.data.terms.reduce((sum,t)=>sum+Number(t.descuento_productos),0) : 0,
        cupon: couponCode || null,
        items: cart.map(item => ({ nombre: item.nombre, qty: item.qty, price: item.precio_venta,
            ...prefacturaProduct(item,item.garantia) })),
        sellerKey:checkoutHierarchy?.agent?.id || canonicalGestor,
        seller:checkoutHierarchy?.agent,
        pago:metodoPagoSeleccionado,
        recogida:isRecogida,
        express:result.data.confirmed.some(row=>row.servicio_mensajeria==='express')
    };

    // === NUEVO: VERIFICAR SI DEBE GENERAR PDF MAYORISTA ===
    const isB2BOrder = cart.some(item => (item.categoria || "").toUpperCase().includes('MAYORISTA') || (item.categoria || "").toUpperCase().includes('B2B') || (item.categoria || "").toUpperCase().includes('MIPYME'));

    // Keep the customer PDF only on this confirmation, never in receipt storage.
    if (!isB2BOrder) {
        const section=document.querySelector('#pth-checkout-confirmations section');
        if (section && protectionOrderIds.every(id=>section.querySelector('h3')?.textContent.includes('#'+id))) {
            const button=document.createElement('button');
            button.type='button';button.className='pth-connectivity-action';
            button.textContent='Compartir prefactura';
            button.onclick=()=>{
                if(section.isConnected && inSubmissionScope()) generarComprobanteVenta(datosParaPDF,'compartir',button);
            };
            section.querySelector('button')?.after(button);
        }
    }

    // Complete cleanup now, while this submission still owns the form. A
    // delayed PDF must never erase a newer cart or another account's draft.
    cart = []; newCartRevision = null; volatileCheckoutIntent = null;
    document.getElementById('cart-count').textContent = '0';
    clearAutoSave();
    toggleCartModal(false);
    setTimeout(() => {
        if (!inSubmissionScope()) return;
        if(isB2BOrder) {
            generarComprobanteB2B(datosParaPDF, 'descargar');
        } else {
            generarComprobanteVenta(datosParaPDF, 'descargar');
        }

        // Keep the acknowledged receipt and WhatsApp button visible.
    }, 1500);
    checkoutSubmitGuard.succeed();
    checkoutFinished = true;
    } catch (checkoutError) {
        console.error("Error inesperado al procesar el pedido:", checkoutError);
        if (String(checkoutError.code||'').startsWith('COUPON_')) window.PTHCoupons?.failure(checkoutError);
        window.PTHPendingCheckoutUI?.failure(checkoutError,getCheckoutFailureMessage(checkoutError));
        if (!inSubmissionScope()) return;
        if (checkoutFinished) {
            notifyNewCheckout('El servidor confirmó el pedido. No necesitas enviarlo otra vez. No se pudo completar el comprobante o la comunicación; revisa el pedido en tu panel.');
            cart = []; newCartRevision = null; volatileCheckoutIntent = null; document.getElementById('cart-count').textContent = '0'; toggleCartModal(false);
        } else if (expressSelected && ['DELIVERY_UNAVAILABLE','CONDITIONS_CHANGED'].includes(checkoutError.code)) {
            try { await loadTarifasMensajeria(); } catch (_) {}
            if (inSubmissionScope()) notifyNewCheckout('El servidor no pudo confirmar el exprés. Revisa el servicio disponible para esta entrega y confirma nuevamente.');
        } else notifyNewCheckout(getCheckoutFailureMessage(checkoutError));
    } finally {
        if (!checkoutFinished) checkoutSubmitGuard.fail();
    }
};

// Web Locks coordinate same-account submissions across tabs where supported.
// The existing server uniqueness constraint remains the final duplicate guard.
const submitNewCheckout = document.getElementById('checkout-form').onsubmit;
document.getElementById('checkout-form').onsubmit = async function(event) {
    event.preventDefault();
    const couponOnly = window.PTHCoupons?.consumeApply() === true;
    const background = window.PTHPendingCheckoutUI?.active();
    if (checkoutInFlight) {
        if (background) window.PTHPendingCheckoutUI.failure({code:'NETWORK_ERROR'},'Esperando el envío en curso.');
        return;
    }
    const account = checkoutScope(), session = window.PTHSecureData.token();
    const sameAccount = () => checkoutScope() === account && window.PTHSecureData.token() === session;
    checkoutInFlight = true;
    try {
        if (!background) checkoutButton(couponOnly ? 'Revisando cupón…' : 'Comprobando…');
        const locks = window.navigator?.locks;
        if (!locks) return await submitNewCheckout.call(this,event,couponOnly);
        await locks.request('pth-new-checkout:' + account, { ifAvailable: true }, lock => {
            if (!sameAccount()) return;
            if (!lock) {
                if (background) window.PTHPendingCheckoutUI.failure({code:'NETWORK_ERROR'},'Esperando el envío de la otra pestaña.');
                notifyNewCheckout('Hay un envío en otra pestaña. Espera su confirmación antes de enviar desde aquí.'); return;
            }
            return submitNewCheckout.call(this,event,couponOnly);
        });
    } finally {
        checkoutInFlight = false;
        const button = document.getElementById('final-submit-btn');
        if (!background && (!sameAccount() || button?.dataset?.checkoutState !== 'confirmed' || cart.length)) refreshCheckoutButton();
    }
};

    // 6. FUNCIONES AUXILIARES
    function parseMensajeria(texto) {
        if (!texto) return 0;
        let t = texto.toString().toLowerCase();
        if (t.includes('gratis') && !t.includes('periferia')) return 0;
        let match = t.match(/\d+/);
        return match ? parseFloat(match[0]) : 0;
    }

    // --- FUNCIÓN CORREGIDA: CARGA IMÁGENES DESDE GITHUB (CARPETA LOCAL) ---
// --- FUNCIÓN CORREGIDA: CARGA IMÁGENES DESDE GITHUB (FIX URL ENCODING) ---
// --- FUNCIÓN BLINDADA: CARGA FOTOS DESDE GITHUB Y CORRIGE NOMBRES ---
// --- FUNCIÓN CORREGIDA: CARGA IMÁGENES DESDE GITHUB (CARPETA LOCAL) ---
// --- FUNCIÓN DE ALTA PRECISIÓN PARA CARGAR FOTOS ---
// Copying filenames from chats can carry invisible direction/format marks.
// Preserve visible spelling, case, accents and meaningful joining characters.
function cleanGithubImageName(value) {
    return String(value ?? '').replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, '').trim();
}

function fixDriveUrl(url) {
    url = cleanGithubImageName(url);
    // 1. Si no hay dato, devolver imagen por defecto
    if (!url || url === 'null' || url === 'undefined' || url.trim() === '') {
        return 'https://placehold.co/400x400/1a4789/ffffff?text=Sin+Foto';
    }

    // 2. Limpieza básica: Obtener solo el nombre del archivo
    let nombreArchivo = url;

    // Si viene una URL completa antigua, nos quedamos con el final
    if (url.includes('/')) {
        nombreArchivo = url.split('/').pop();
    }

    // Quitar parámetros extra (?token=...)
    nombreArchivo = nombreArchivo.split('?')[0];

    // Decodificar caracteres raros (%20 -> espacio)
    try {
        nombreArchivo = decodeURIComponent(nombreArchivo);
    } catch(e) {}

    // Quitar comillas si las hubiera
    nombreArchivo = cleanGithubImageName(nombreArchivo).replace(/['"]/g, '');

    // === REGLA DE ORO ===
    // Eliminamos espacios para estandarizar
    nombreArchivo = nombreArchivo.replace(/\s+/g, '');

    // === AQUÍ ESTÁ EL CAMBIO ===
    const GITHUB_USER = 'paratuhogar';
    const REPO = 'paratuhogar-fotos'; // <--- CAMBIAMOS AL NUEVO REPOSITORIO
    const BRANCH = 'main';

    // Construimos la URL apuntando al repositorio de fotos
    return `https://raw.githubusercontent.com/${GITHUB_USER}/${REPO}/${BRANCH}/img_productos/${nombreArchivo}`;
}

    // 1. Lógica para decidir si mostrar el botón del Gestor (Nivel 2+)
async function initAgentFloatingButton() {
    // 1. Si hay sesión activa (Gestor/Admin), OCULTAR y salir.
    const session = localStorage.getItem('pth_session');
    if (session) {
        const container = document.getElementById('floating-agent-contact');
        if (container) container.classList.add('hidden');

        return;
    }

    // 2. Si NO hay sesión (Cliente), MOSTRAR SIEMPRE.
    // Intentamos recuperar el gestor de la URL o Memoria
    let referrer;
    if(window.PTHGestorInvitation?.current()){
        try{
            referrer=await window.PTHGestorInvitation.verify(supabaseClient);
            if(referrer.telefono)renderFloatingWA(window.PTHAffiliate.publicName(referrer),referrer.telefono,referrer.id);
        }catch(_){
            const advisor=document.getElementById('client-assigned-advisor-name');
            if(advisor)advisor.textContent='Invitación pendiente de comprobar';
        }
        return;
    }
    referrer = await getActiveReferrer();

    // Si no hay referrer (cliente orgánico), asignamos al "Dueño" por defecto para no perder la venta
    if (!referrer) {
        referrer = { nombre: "Atención al Cliente", telefono: "5356071095" }; // TU NÚMERO AQUÍ
    }

    // Renderizar Botón Flotante
    if (referrer.telefono) {
        renderFloatingWA(window.PTHAffiliate.publicName(referrer), referrer.telefono, referrer.id);
    }


}

// Keep the contact usable while the public photo loads. Never apply a late
// response to another advisor or pair a verified photo with a URL's phone.
function renderFloatingWA(nombre, telefono, id) {
    if (localStorage.getItem('pth_session')) return;
    paintFloatingWA(nombre, telefono);
    if (!id || !window.PTHSecureData?.publicSeller) return;
    const link = document.querySelector('#floating-agent-contact a');
    window.PTHSecureData.publicSeller(id).then(({data,error}) => {
        if (error || !link?.isConnected || localStorage.getItem('pth_session')) return;
        if (data?.telefono) paintFloatingWA(data.name, data.telefono, data);
        else if (!data) paintFloatingWA('Atención al Cliente', '5356071095');
    }).catch(() => {}); // A failed optional read must not block the contact.
}

function paintFloatingWA(nombre, telefono, card = {}) {
    const container = document.getElementById('floating-agent-contact');
    if (!container || !telefono) return;

    // 1. Limpiar caracteres raros (quitar espacios, +, paréntesis)
    let telLimpio = String(telefono).replace(/\D/g, '');

    // === CORRECCIÓN ANTI-ERROR DE PAÍS ===
    // Si el número tiene exactamente 8 dígitos (ej: 52087899),
    // asumimos que es de Cuba y le pegamos el 53 delante.
    if (telLimpio.length === 8) {
        telLimpio = '53' + telLimpio;
    }
    // ======================================

    // Only public copy changes. Keep the account key and attribution intact.
    const publicCopy = text => String(text || '').replace(/\b(?:sub)?gestor(?:a|as|es)?\b/gi, word =>
        (/s$/i.test(word) ? 'comerciales' : 'comercial'));
    nombre = publicCopy(nombre);
    card = {...card, greeting: publicCopy(card.greeting), hours: publicCopy(card.hours)};
    const primerNombre = nombre;
    const advisorName = document.getElementById('client-assigned-advisor-name');
    const advisorStatus = document.getElementById('client-assigned-advisor-status');
    if (advisorName) {
        advisorName.style.overflowWrap = 'anywhere';
        const dot = advisorName.closest('.pth-home-advisor')?.querySelector('.bg-emerald-500');
        if (dot) dot.style.background = card.away ? '#fbbf24' : '';
        advisorName.textContent = nombre === 'Atención al Cliente'
            ? 'Atención personalizada'
            : `Te atiende ${primerNombre}`;
    }
    const status = card.away ? 'Respondo más tarde' : 'Disponible ahora';
    const greeting = card.greeting || '¿Tienes dudas? Chatea conmigo 👋';
    if (advisorStatus) {
        advisorStatus.textContent = [card.greeting,card.hours,card.away ? status : ''].filter(Boolean).join(' · ') || 'Disponible para ayudarte por WhatsApp';
        advisorStatus.style.overflowWrap = 'anywhere';
    }

    container.innerHTML = `
        <a href="https://wa.me/${telLimpio}?text=${encodeURIComponent('Hola ' + primerNombre + ', estoy viendo el catálogo y me interesa un equipo.')}"
           target="_blank" rel="noopener" style="max-width:calc(100vw - 48px)"
           class="fixed bottom-6 left-6 z-[60] flex items-center gap-3 bg-[#047857] text-white p-2 pr-5 rounded-full shadow-2xl hover:scale-105 transition-all active:scale-95 group pulse-wa">

            <div class="relative" style="flex:none">
                <div data-wa-avatar class="h-12 w-12 bg-white rounded-full flex items-center justify-center border-2 border-white" style="font-size:18px;color:#065f46;font-weight:800">
                    <span class="material-symbols-outlined text-3xl">person</span>
                </div>
                <div class="absolute bottom-0 right-0 h-3.5 w-3.5 bg-emerald-400 border-2 border-white rounded-full" style="background:${card.away ? '#fbbf24' : '#34d399'}"></div>
            </div>
            <div class="flex flex-col" style="min-width:0">
                <span class="font-black leading-none mb-1" style="font-size:10px">${status}</span>
                <span data-wa-label class="text-sm font-black leading-none" style="max-width:min(220px,48vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.25"></span>
            </div>
            <div class="absolute left-0 bg-gray-900 text-white text-[10px] py-1.5 px-3 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-xl" style="bottom:calc(100% + 10px);width:min(260px,78vw);overflow-wrap:anywhere">
                <span data-wa-greeting></span>
                <div class="absolute -bottom-1 left-4 w-2 h-2 bg-gray-900 rotate-45"></div>
            </div>
        </a>
    `;
    container.querySelector('[data-wa-label]').textContent = 'WhatsApp · ' + nombre;
    container.querySelector('[data-wa-greeting]').textContent = [greeting,card.hours].filter(Boolean).join(' · ');
    const avatar = container.querySelector('[data-wa-avatar]');
    avatar.setAttribute('aria-hidden','true');
    if (card.name) avatar.textContent = Array.from(nombre)[0]?.toUpperCase() || '';
    if (card.photo) {
        const img = new Image();
        img.alt = '';
        img.style.cssText = 'border-radius:50%;width:100%;height:100%;object-fit:cover';
        img.onload = () => avatar.replaceChildren(img);
        img.src = 'data:image/jpeg;base64,' + card.photo;
    }
    container.classList.remove('hidden');
}

function toggleCartModal(show) {
    const cartModal = document.getElementById('cart-modal');
    if (!cartModal) return;
    const shippingService = document.getElementById('check-shipping-service');
    if (!cart.length && shippingService) shippingService.value = 'ordinary';
    if (show) refreshCheckoutButton();
    if(show&&!window.PTHPendingCheckoutUI?.localForm()){
        window.PTHCheckoutForm.setIdentityRequired(document,true);
        window.PTHCheckoutForm.setHouseNumberRequired(document,{
            pickup:document.getElementById('check-recogida')?.checked,
            required:!readNewCheckoutOutcome()?.attempt
        });
    }

    // 1. Abre o cierra el modal
    cartModal.classList.toggle('hidden', !show);
    if (!show) window.PTHGestorOrder?.checkout?.(false);
    if (!show) { pasteAttempt++; window.PTHPaste?.clear(); window.PTHShop?.checkout(false); }

    if(show) {
        if (!document.getElementById('pth-cart-draft-note')) {
            const note = document.createElement('p'); note.id = 'pth-cart-draft-note'; note.className = 'pth-cart-draft-note';
            document.getElementById('cart-items')?.before(note);
        }
        void loadClientCRM();
        // 2. Dibuja los productos del carrito
        renderCart();

        window.PTHGestorOrder?.checkout?.(true);
        window.PTHShop?.checkout(true);
        // 3. LÓGICA DE VISIBILIDAD DE HERRAMIENTAS GESTOR (Pegar y CRM)
        const session = localStorage.getItem('pth_session');
        const gestorTools = document.getElementById('gestor-checkout-tools');

        if (gestorTools) {
            if (session || isGestorCatalogMode()) {
                // Si Marcel está logueado, le mostramos el botón verde de "Pegar" y el buscador CRM
                gestorTools.classList.remove('hidden');
            } else {
                // Si es un cliente, le escondemos esas herramientas profesionales
                gestorTools.classList.add('hidden');
            }
        }
    }
}
    function closeDetail(fromHistory = false) {
    window.PTHGestorOrder?.closeDetail?.();
    // === NUEVO: RESTAURAR SEO DINÁMICO ===
    document.title = "ParaTuHogar | Electrodomésticos para Cuba";
    closeDetailImagePreview(true);
    // ==========================================

    // 1. SENSOR: Calcular tiempo de lectura antes de cerrar
    if (tiempoInicioLectura > 0) {
        const segundos = Math.floor((Date.now() - tiempoInicioLectura) / 1000);

        if (segundos > 2) {
            trackSpy('LECTURA_PROFUNDA', productoActualLectura, segundos);
        }

        tiempoInicioLectura = 0;
        productoActualLectura = "";
    }

    // 2. LÓGICA ORIGINAL: Cerrar el modal
    document.getElementById('detail-modal').classList.add('hidden');
    if (document.getElementById('cart-modal')?.classList.contains('hidden')) document.body.style.overflow = 'auto';
    restoreCatalogueView();
    const depth = history.state?.pthProductView?.depth;
    if (!fromHistory && Number.isInteger(depth) && depth > 0) {
        if (productTraversalPending) catalogueCloseRequested = true;
        else {
            productTraversalPending = true;
            history.go(-depth);
        }
    }
}

    function filterByCategory(cat) {
    // Eliminamos el bloqueo de los 5 pasos
    activeCategory = cat;
    trackSpy('VIO_CATEGORIA', cat);
    renderCategories();
    renderProducts();
    rememberCatalogueView();

    const label = document.getElementById('marketing-cat-label');
    if(label) label.innerText = cat;
}


    function removeFromCart(i) {
    if (window.PTHPendingCheckoutUI?.cartLocked()) { window.PTHPendingCheckoutUI.message('Espera la confirmación del pendiente antes de cambiar el carrito.'); return; }
    cart.splice(i, 1); document.getElementById('cart-count').innerText = cart.reduce((acc, item) => acc + item.qty, 0); renderCart(); // NUEVO: Cada vez que añada algo, actualizamos el Radar si ya puso su teléfono
    if (typeof captureGhostLead === "function") {
        captureGhostLead();
    }
}



function copyOffer() {
        const text = `🔥 *OFERTA DISPONIBLE*\n📦 ${selectedProduct.nombre}\n💰 Precio: $${selectedProduct.precio} USD\n🛡️ Garantía: ${selectedProduct.garantia}\n🚛 Envío: ${selectedProduct.mensajeria}`;
        navigator.clipboard.writeText(text).then(() => alert("¡Copiado!"));
    }

    // DASHBOARD DE GESTOR (Simplificado para Supabase)
function prepareGestorDashboardLayout() {
    const dashboard = document.getElementById('sec-dashboard');
    if (!dashboard || dashboard.dataset.layoutReady === 'true') return;

    const home = document.getElementById('gestor-home');
    const dashboardNav = document.getElementById('btn-dash-resumen')?.parentElement;
    if (home && dashboardNav) dashboard.insertBefore(dashboardNav, home);

    const prices = document.getElementById('sub-dash-precios');
    const commissions = document.getElementById('sub-dash-comisiones');
    const performance = document.getElementById('sub-dash-rendimiento');
    let legacyStarted = false;
    Array.from(dashboard.children).forEach(child => {
        if (child === prices) {
            legacyStarted = true;
            return;
        }
        if (child === commissions || child === performance || child.id === 'commission-request-modal') return;
        if (legacyStarted) {
            child.classList.add('gestor-legacy-block', 'hidden');
        }
    });
    dashboard.dataset.layoutReady = 'true';
}

function gestorSafeText(value) {
    const node = document.createElement('div');
    node.textContent = value == null ? '' : String(value);
    return node.innerHTML;
}

let gestorRecommendedProductName = '';

function renderGestorDailyOpportunity() {
    const container = document.getElementById('gestor-daily-opportunity');
    if (!container || !Array.isArray(productosRaw)) return;
    const candidates = productosRaw
        .filter(isProductCurrentlyAvailable)
        .sort((a, b) => {
            const recentDifference = Number(isRecentCatalogProduct(b)) - Number(isRecentCatalogProduct(a));
            if (recentDifference) return recentDifference;
            return (Number(b.comision) || 0) - (Number(a.comision) || 0);
        });
    const product = candidates[0];
    if (!product) {
        container.classList.add('hidden');
        return;
    }

    gestorRecommendedProductName = product.nombre;
    document.getElementById('gestor-opportunity-name').textContent = product.nombre;
    document.getElementById('gestor-opportunity-reason').textContent =
        `${isRecentCatalogProduct(product) ? 'Producto nuevo' : 'Producto disponible'} · ganas $${Number(product.comision) || 0}`;
    container.classList.remove('hidden');
}

function shareGestorOpportunity(action, button) {
    if (!gestorRecommendedProductName) return;
    if (action === 'whatsapp') {
        shareProductWhatsApp(gestorRecommendedProductName);
    } else {
        copyProductOffer(gestorRecommendedProductName, button);
    }
}

function getGestorStoreLink() {
    const generatedLink = document.getElementById('my-link-input')?.value;
    if (generatedLink) return generatedLink;
    const data = window.currentUserData || {};
    const base = window.location.origin + window.location.pathname;
    return window.PTHAffiliate.link(base, {...data,nombre:window.gestorName || data.nombre});
}

async function verifiedGestorStoreLink() {
    const account = window.currentUserData;
    if (!window.PTHAffiliate.uuid(account?.id)) throw Error('Recarga la web para comprobar tu cuenta.');
    const original = window.PTHAffiliate.link('https://paratuhogar.org/', account);
    const link = await window.PTHShortLinks.shorten(original, { gestor:account.nombre, expectedRef:account.id });
    if (window.currentUserData?.id !== account.id) throw Error('La sesión cambió. Vuelve a intentar.');
    const input = document.getElementById('my-link-input'); if (input) input.value = link;
    return link;
}

async function copyGestorStoreLink() {
    try {
        const link = await verifiedGestorStoreLink();
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(link);
        else {
            const temp = document.createElement('textarea'); temp.value = link; document.body.appendChild(temp);
            temp.select(); const copied = document.execCommand('copy'); temp.remove();
            if (!copied) throw Error('No se pudo copiar. Selecciona el enlace corto y cópialo.');
        }
        alert('✅ Enlace de tu tienda copiado.');
    } catch (error) { alert(error.message || 'No se pudo preparar el enlace corto. Comprueba la conexión y vuelve a intentar.'); }
}

async function shareGestorStoreLink(network) {
    const tab = window.open('about:blank', '_blank');
    try {
        const link = await verifiedGestorStoreLink();
        const destination = network === 'fb' ? 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link)
            : 'https://wa.me/?text=' + encodeURIComponent(await signSellerOffer('*PARA TU HOGAR*\n\n*Ver catálogo*\n'+link));
        if (tab) tab.location.replace(destination); else window.location.href = destination;
    } catch (error) { tab?.close(); alert(error.message); }
}

function openGestorClientView() {
    const account = window.currentUserData;
    if (!window.PTHAffiliate.uuid(account?.id) || window.PTHSecureData.accountId() !== account.id || !window.PTHSecureData.token()) {
        alert('Vuelve a iniciar sesión para abrir tu tienda.');
        return;
    }
    // Open the public UUID destination directly during the click. Never pass
    // session data to the new tab or add preview flags to the copied short link.
    const url = new URL(window.PTHAffiliate.link(window.location.origin + '/', account));
    url.searchParams.set('vista', 'cliente');
    window.open(url.href, '_blank', 'noopener,noreferrer');
}

function getGestorFollowupStats() {
    return window.PTHFollowups?.getStats?.() || { overdue: 0, today: 0, interested: 0 };
}

function renderGestorToday(orders = myOrdersData, followupStats = getGestorFollowupStats()) {
    const activeOrders = (Array.isArray(orders) ? orders : [])
        .filter(order => order.estado !== 'Entregado' && order.estado !== 'Cancelado')
        .sort((a, b) => new Date(b.fecha || b.created_at || 0) - new Date(a.fecha || a.created_at || 0));
    const todayFollowups = Number(followupStats.today) || 0;
    const overdueFollowups = Number(followupStats.overdue) || 0;
    const total = activeOrders.length + todayFollowups + overdueFollowups;

    const values = {
        'gestor-today-orders': activeOrders.length,
        'gestor-today-followups': todayFollowups,
        'gestor-today-overdue': overdueFollowups,
        'gestor-today-total': total
    };
    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });

    const summary = document.getElementById('gestor-today-summary');
    if (summary) {
        summary.textContent = total
            ? `${total} ${total === 1 ? 'acción pendiente' : 'acciones pendientes'}`
            : 'Todo al día.';
    }

    const list = document.getElementById('gestor-today-orders-list');
    if (!list) return;
    const priorityOrders = activeOrders.slice(0, 3);
    if (!priorityOrders.length) {
        list.innerHTML = `
            <div class="flex items-center gap-3 p-4 text-xs font-bold text-slate-500 md:px-6">
                <span class="material-symbols-outlined text-emerald-500">check_circle</span>
                No tienes pedidos activos pendientes.
            </div>`;
        return;
    }

    list.innerHTML = priorityOrders.map(order => {
        const phone = String(order.telefono || '').replace(/\D/g, '');
        return `
            <div class="grid grid-cols-[36px_minmax(0,1fr)_40px] items-center gap-3 p-4 md:px-6">
                <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <span class="material-symbols-outlined text-lg">pending_actions</span>
                </div>
                <div class="min-w-0">
                    <p class="truncate text-xs font-black text-slate-800">${gestorSafeText(order.cliente || 'Cliente')}</p>
                    <p class="mt-1 truncate text-[10px] font-bold text-slate-400">${gestorSafeText(order.producto || 'Pedido')} · ${gestorSafeText(order.estado || 'Pendiente')}</p>
                </div>
                ${phone ? `
                    <button onclick="contactGestorOrder('${phone}')" class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600" title="Escribir por WhatsApp">
                        <i class="fab fa-whatsapp text-lg"></i>
                    </button>` : '<span></span>'}
            </div>`;
    }).join('');
}

function openGestorFollowups(filter = 'hoy') {
    if (window.PTHFollowups?.open) {
        window.PTHFollowups.open(filter);
        return;
    }
    document.getElementById('btn-client-followup')?.click();
}

let commissionCenterFilter = 'pending';
let commissionPayoutRequests = [];
let commissionSelectedOrderIds = new Set();
let commissionReservedOrderIds = new Set();
let commissionPayoutDetailsLoaded = false;

function isBeatrizPayoutAdmin() {
    return String(window.currentUserData?.nombre || window.gestorName || '').trim().toLowerCase() === 'beatriz barrero'
        && !window.currentUserData?.parent_id;
}

function getHavanaWeekday() {
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Havana', weekday: 'short' }).format(new Date());
    return { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[weekday] || 0;
}

function isPayoutRequestWindowOpen() {
    // Ventana semanal: miércoles 00:00 a lunes 23:59, hora de La Habana.
    // El martes se reserva para procesar los pagos.
    return getHavanaWeekday() !== 2;
}

// Display only. A verified response always supplies the amount used for payouts.
// Remember only the last shown total in cents for this account and hierarchy.
const gestorBalanceView = (() => {
    const button = document.getElementById('gestor-balance');
    const value = document.getElementById('gestor-balance-value');
    const gain = document.getElementById('gestor-balance-gain');
    const counter = document.getElementById('gestor-balance-counter');
    const format = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const money = cents => format.format(cents / 100);
    let view = null;
    let timer;

    function previous(key) {
        try {
            const raw = localStorage.getItem(key);
            if (/^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))) return Number(raw);
        } catch (_) { /* Optional on devices with restricted storage. */ }
        return null;
    }

    function resetMotion() {
        clearTimeout(timer);
        button.classList.remove('is-credit');
        button.removeAttribute('data-previous');
        value.parentElement.removeAttribute('data-target');
        gain.textContent = '';
        counter.replaceChildren();
    }

    function showCurrent(animate = false) {
        if (!view || !isCommissionAccountCurrent(view.account)) return;
        const {key, cents, before} = view;
        resetMotion();
        const amount = money(cents);
        value.textContent = amount;
        button.setAttribute('aria-label', 'Saldo disponible ' + amount + ' USD. Ver mis comisiones');
        view.account.seenBalance = cents;
        try { localStorage.setItem(key, String(cents)); } catch (_) { /* Memory only. */ }
        if (!animate) return;

        gain.textContent = '+' + money(cents - before);
        button.setAttribute('aria-label', 'El saldo subió ' + money(cents - before) + ' USD a ' + amount + ' USD. Ver mis comisiones');
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            rollDigits(money(before), amount);
        }
        button.classList.add('is-credit');
        timer = setTimeout(() => {
            resetMotion();
            button.setAttribute('aria-label', 'Saldo disponible ' + amount + ' USD. Ver mis comisiones');
        }, 2250);
    }

    // Roll only changing digits. Even large jumps need at most one turn per column.
    function rollDigits(from, to) {
        const start = from.padStart(to.length);
        for (let i = 0; i < to.length; i++) {
            if (start[i] === to[i] || !/\d/.test(to[i])) {
                counter.append(to[i]);
                continue;
            }
            const reel = document.createElement('span');
            reel.className = 'balance-reel';
            const track = document.createElement('span');
            const fromDigit = Number(start[i]) || 0;
            const steps = (Number(to[i]) - fromDigit + 10) % 10;
            const digits = [start[i]];
            for (let n = 1; n < steps; n++) digits.push((fromDigit + n) % 10);
            digits.push(to[i]);
            track.textContent = digits.join('\n');
            reel.append(track);
            counter.append(reel);
        }
    }

    function waitForHeader() {
        clearTimeout(timer);
        if (!view || !button.hasAttribute('data-previous') || !isCommissionAccountCurrent(view.account)) return;
        if (document.hidden) {
            view.visibleSince = null;
            return;
        }
        // Cold starts, the welcome dialog and other overlays can obscure the header.
        const rect = button.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (!button.contains(hit)) view.visibleSince = null;
        else {
            view.visibleSince ??= performance.now();
            if (performance.now() - view.visibleSince >= 2200) {
                // Another visible tab may have already presented the same increase.
                showCurrent(previous(view.key) !== view.cents);
                return;
            }
        }
        timer = setTimeout(waitForHeader, 250);
    }

    function render(account, total, status) {
        const cents = Math.round(total * 100);
        if (total === null || !Number.isSafeInteger(cents) || !isCommissionAccountCurrent(account)) {
            resetMotion();
            view = null;
            value.textContent = '—';
            button.setAttribute('aria-label', status + ' Ver mis comisiones');
            return;
        }
        if (view?.account === account && view.cents === cents) return;
        resetMotion();
        const key = 'pth_balance_seen_v1:' + account.id + ':' + (window.currentUserData.parent_id || 'self');
        const before = previous(key) ?? account.seenBalance;
        view = { account, key, cents, before };
        if (before == null || before >= cents) {
            showCurrent();
            return;
        }
        value.textContent = money(before);
        value.parentElement.dataset.target = money(cents);
        button.setAttribute('data-previous', '');
        button.setAttribute('aria-label', 'Saldo anterior ' + money(before) + ' USD. Ver mis comisiones');
        waitForHeader();
    }

    document.addEventListener('visibilitychange', () => {
        if (button?.hasAttribute('data-previous')) waitForHeader();
    });
    function skip() {
        if (button.hasAttribute('data-previous') || button.classList.contains('is-credit')) showCurrent();
    }
    return { render, skip };
})();

// Live data belongs only to the current verified sales session.
let commissionAccount = null;

function isCommissionAccountCurrent(account) {
    return Boolean(account && account === commissionAccount && !window.isAdmin
        && account.id === window.currentUserData?.id && account.id === window.PTHSecureData.accountId()
        && account.token === window.PTHSecureData.token() && !offlineStorefront.usingCopy());
}

function setCommissionAccount(user) {
    commissionAccount?.removeWelcome?.();
    const banner = document.getElementById('referral-notice');
    if (banner) {
        banner.hidden = true;
        banner.onclick = null;
        banner.querySelector('strong').textContent = '';
    }
    if (currentMyOrdersFilter === 'NUEVOS_ENLACE') currentMyOrdersFilter = 'TODOS';
    const token = window.PTHSecureData.token();
    const active = user?.id && token && user.id === window.PTHSecureData.accountId();
    commissionAccount = active ? {
        id: user.id, name: user.nombre, token, ordersReady: false, ordersRevision: 0,
        payoutRevision: 0, loading: true, updatedAt: 0
    } : null;
    myOrdersData = [];
    commissionPayoutRequests = [];
    commissionReservedOrderIds.clear();
    commissionPayoutDetailsLoaded = false;
    commissionCenterFilter = 'pending';
    closeCommissionRequestModal();
    const name = active ? user.nombre.trim() : '';
    if (!active) document.getElementById('gestor-label').innerText = '';
    document.getElementById('gestor-display-name').textContent = name;
    document.getElementById('gestor-display-name').title = name;
    document.getElementById('gestor-initial').textContent = name.slice(0, 1).toUpperCase();
    document.getElementById('gestor-account').hidden = !active;
    document.getElementById('store-header').classList.toggle('pth-sales-header', Boolean(active));
    window.PTHPublicNameEditor?.connect(active ? user : null);
    renderCommissionCenter();
    return commissionAccount;
}

window.addEventListener('pth:session-changed', () => {
    if (commissionAccount) setCommissionAccount(null);
});
window.addEventListener('storage', event => {
    if (commissionAccount && (event.key === null || event.key === 'pth_secure_token' || event.key === 'pth_session')
        && !isCommissionAccountCurrent(commissionAccount)) setCommissionAccount(null);
});

function refreshGestorBalance(event) {
    const account = commissionAccount;
    if (!isCommissionAccountCurrent(account) || account.loading || document.hidden || !navigator.onLine
        || !document.getElementById('commission-request-modal').classList.contains('hidden')) return;
    if (event?.type === 'online' || event?.persisted || !account.ordersReady
        || !commissionPayoutDetailsLoaded || Date.now() - account.updatedAt >= 60000)
        void loadMyPayoutRequests(true);
}
document.addEventListener('visibilitychange', refreshGestorBalance);
window.addEventListener('online', refreshGestorBalance);
window.addEventListener('pageshow', refreshGestorBalance);

function openGestorCommissions() {
    if (!isCommissionAccountCurrent(commissionAccount)) return;
    gestorBalanceView.skip();
    commissionCenterFilter = 'pending';
    showSection('dashboard');
    // Keep the sticky header relative to the viewport when jumping down the dashboard.
    document.body.style.overflow = '';
    showDashSection('comisiones');
    const panel = document.getElementById('sub-dash-comisiones');
    panel.style.scrollMarginTop = (document.getElementById('store-header').offsetHeight + 12) + 'px';
    panel.querySelector('h2').focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
}

async function loadMyPayoutRequests(refreshOrders = false) {
    const account = commissionAccount;
    if (!isCommissionAccountCurrent(account)) return;
    const user = window.currentUserData;
    const revision = ++account.payoutRevision;
    const ordersRevision = refreshOrders ? ++account.ordersRevision : null;
    account.loading = true;
    commissionPayoutDetailsLoaded = false;
    renderCommissionCenter();
    try {
        const args = { p_gestor_id: user.id, p_password: user.password };
        const [requests, details, orders] = await Promise.all([
            supabaseClient.rpc('mis_solicitudes_cobro', args),
            supabaseClient.rpc('mis_pedidos_solicitudes_cobro', args),
            refreshOrders ? readGestorOrders(account.name) : null
        ]);
        if (!isCommissionAccountCurrent(account) || revision !== account.payoutRevision) return;
        if (requests.error || details.error) throw requests.error || details.error;
        if (refreshOrders && ordersRevision === account.ordersRevision) {
            myOrdersData = orders;
            account.ordersReady = true;
            void loadReferralNotices(account);
        }
        commissionPayoutRequests = requests.data || [];
        commissionReservedOrderIds = new Set((details.data || []).map(detail => String(detail.pedido_id)));
        commissionPayoutDetailsLoaded = true;
        account.updatedAt = Date.now();
    } catch (error) {
        if (!isCommissionAccountCurrent(account) || revision !== account.payoutRevision) return;
        console.warn('No se pudo actualizar el saldo de comisiones.', error.message);
        commissionPayoutRequests = [];
        commissionReservedOrderIds.clear();
    }
    account.loading = false;
    closeCommissionRequestModal();
    renderCommissionCenter();
}

function isCommissionPaid(order) {
    return String(order?.pago_gestor || '').trim().toLowerCase() === 'pagado';
}

function getOrderCommission(order) {
    const total = Math.max(0, Number(order?.comision_total) || 0);
    // En la sesión de un subgestor, loadProDashboard ya transforma
    // comision_total en su comisión individual.
    if (window.currentUserData?.parent_id) return total;

    // La Bóveda paga la comisión completa al gestor principal; este liquida
    // por separado la parte de su subgestor desde la red privada.
    return total;
}

function getActiveCommissionReservationTotal(requests) {
    return (Array.isArray(requests) ? requests : [])
        .filter(request => ['pendiente', 'procesando'].includes(String(request?.estado || '').toLowerCase()))
        .reduce((total, request) => total + (Number(request?.importe_usd) || 0), 0);
}

function getCommissionCenterData() {
    const orders = Array.isArray(myOrdersData) ? myOrdersData : [];
    const delivered = orders.filter(order => order.estado === 'Entregado' && getOrderCommission(order) > 0);
    const pending = delivered.filter(order =>
        !isCommissionPaid(order) && !commissionReservedOrderIds.has(String(order.id)));
    const paid = delivered.filter(isCommissionPaid);
    const pipeline = orders.filter(order =>
        order.estado !== 'Entregado'
        && order.estado !== 'Cancelado'
        && getOrderCommission(order) > 0);
    const sum = list => list.reduce((total, order) => total + getOrderCommission(order), 0);
    // Las solicitudes liquidan estos mismos pedidos: no sumar de nuevo el recibo.
    return {
        delivered,
        pending,
        paid,
        pipeline,
        pendingTotal: commissionPayoutDetailsLoaded ? sum(pending) : 0,
        paidTotal: sum(paid),
        pipelineTotal: sum(pipeline)
    };
}

function getCommissionSettlementContact() {
    const isSubmanager = Boolean(window.currentUserData?.parent_id);
    if (isSubmanager) {
        let phone = String(window.currentUserData?.parent_telefono || '').replace(/\D/g, '');
        if (phone.length === 8) phone = `53${phone}`;
        return {
            name: window.currentUserData?.parent_nombre || 'tu gestor principal',
            phone: phone || '5355386602',
            isSubmanager: true
        };
    }
    return { name: 'Ángel', phone: '5355386602', isSubmanager: false };
}

function getCommissionOrderDate(order) {
    const raw = order?.fecha || order?.created_at;
    const date = raw ? new Date(raw) : null;
    return date && !Number.isNaN(date.getTime())
        ? date.toLocaleDateString('es-CU', { timeZone: 'America/Havana', day: '2-digit', month: 'short', year: 'numeric' })
        : 'Sin fecha';
}

function getCommissionOrderReference(order) {
    const number = String(order?.orden_dia || '').trim();
    if (number) return '#' + number;
    const id = String(order?.id || '');
    return id ? `#${id.slice(-7).toUpperCase()}` : 'Sin referencia';
}

function renderCommissionCenter() {
    const list = document.getElementById('commission-center-list');
    if (!list) return;
    const data = getCommissionCenterData();
    const contact = getCommissionSettlementContact();
    const requestWindowOpen = isPayoutRequestWindowOpen();
    const ready = commissionAccount?.ordersReady && commissionPayoutDetailsLoaded;
    const status = commissionAccount?.loading ? 'Actualizando saldo…' : 'Saldo sin confirmar. Pulsa Saldo para reintentar.';
    gestorBalanceView.render(commissionAccount, ready ? data.pendingTotal : null, status);
    const available = ready ? `$${data.pendingTotal.toFixed(2)}` : '—';
    const amountValues = {
        'gestor-kpi-receivable': available,
        'commission-center-pending': available,
        'commission-center-paid': `$${data.paidTotal.toFixed(2)}`,
        'commission-center-pipeline': `$${data.pipelineTotal.toFixed(2)}`,
        'commission-center-count': String(data.delivered.length)
    };
    Object.entries(amountValues).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });

    const note = document.getElementById('commission-center-role-note');
    const step = document.getElementById('commission-center-step-two');
    const requestButton = document.getElementById('commission-request-button');
    if (note) {
        note.textContent = contact.isSubmanager
            ? `Solicita tus comisiones por ventas entregadas de miércoles a lunes. El pago se procesa el martes.`
            : 'Puedes cobrar las ventas entregadas. Solicita el cobro de miércoles a lunes para recibirlo el martes.';
    }
    if (step) {
        step.textContent = 'Elige cuánto cobrar y si lo recibirás en efectivo USD o por transferencia en CUP.';
    }
    if (requestButton) {
        requestButton.disabled = data.pendingTotal <= 0 || !requestWindowOpen || !ready;
        requestButton.innerHTML = !requestWindowOpen
            ? '<span class="material-symbols-outlined text-lg">event_busy</span> Disponible el miércoles'
            : !ready
                ? (commissionAccount?.loading ? 'Actualizando saldo' : 'Saldo sin confirmar')
            : data.pendingTotal > 0
                ? '<span class="material-symbols-outlined text-lg">payments</span> Solicitar cobro'
                : '<span class="material-symbols-outlined text-lg">check_circle</span> Sin saldo disponible';
    }

    document.querySelectorAll('.commission-filter').forEach(button => {
        const active = button.dataset.commissionFilter === commissionCenterFilter;
        button.setAttribute('aria-pressed', String(active));
        button.classList.toggle('bg-emerald-600', active);
        button.classList.toggle('text-white', active);
        button.classList.toggle('border-emerald-600', active);
        button.classList.toggle('bg-white', !active);
        button.classList.toggle('text-slate-500', !active);
        button.classList.toggle('border-slate-200', !active);
    });

    let displayed = [];
    if (commissionCenterFilter === 'pending') displayed = data.pending;
    else if (commissionCenterFilter === 'paid') displayed = data.paid;
    else if (commissionCenterFilter === 'pipeline') displayed = data.pipeline;
    else displayed = [...data.delivered, ...data.pipeline];
    displayed = [...displayed].sort((a, b) =>
        new Date(b.fecha || b.created_at || 0) - new Date(a.fecha || a.created_at || 0));

    const summary = document.getElementById('commission-center-summary');
    if (!ready && commissionCenterFilter === 'pending') {
        if (summary) summary.textContent = status;
        list.replaceChildren();
        return;
    }
    if (summary) {
        summary.textContent = `${displayed.length} ${displayed.length === 1 ? 'movimiento visible' : 'movimientos visibles'} · los importes se calculan desde tus pedidos`;
    }

    if (!displayed.length) {
        const emptyMessages = {
            pending: ['Todo está liquidado', 'No tienes comisiones entregadas pendientes de pago.'],
            paid: ['Aún no hay liquidaciones', 'Cuando la bóveda marque un pago, aparecerá aquí.'],
            pipeline: ['No hay comisión en proceso', 'Tus próximos pedidos activos aparecerán en esta sección.'],
            all: ['Aún no hay movimientos', 'Tus comisiones aparecerán cuando registres pedidos.']
        };
        const [title, description] = emptyMessages[commissionCenterFilter] || emptyMessages.all;
        list.innerHTML = `
            <div class="p-10 text-center">
                <span class="material-symbols-outlined text-4xl text-slate-300">account_balance_wallet</span>
                <p class="mt-2 text-xs font-black text-slate-700">${title}</p>
                <p class="mt-1 text-[10px] font-bold text-slate-400">${description}</p>
            </div>`;
        return;
    }

    list.innerHTML = displayed.map(order => {
        const paid = order.estado === 'Entregado' && isCommissionPaid(order);
        const available = order.estado === 'Entregado' && !paid;
        const status = paid
            ? { label: 'Liquidada', icon: 'check_circle', className: 'bg-emerald-50 text-emerald-700' }
            : available
                ? { label: 'Por cobrar', icon: 'payments', className: 'bg-amber-50 text-amber-700' }
                : { label: 'En proceso', icon: 'hourglass_top', className: 'bg-blue-50 text-blue-700' };
        return `
            <article class="grid grid-cols-[44px_minmax(0,1fr)] gap-3 p-4 md:grid-cols-[46px_minmax(0,1fr)_auto] md:items-center md:px-6">
                <div class="flex h-11 w-11 items-center justify-center rounded-2xl ${status.className}">
                    <span class="material-symbols-outlined">${status.icon}</span>
                </div>
                <div class="min-w-0">
                    <p class="truncate text-xs font-black text-slate-800">${gestorSafeText(order.producto || 'Pedido')}</p>
                    <p class="mt-1 text-xs font-bold text-slate-600">${gestorSafeText(getCommissionOrderReference(order))} · ${getCommissionOrderDate(order)}</p>
                </div>
                <div class="col-start-2 flex items-center justify-between gap-3 md:col-start-auto md:block md:text-right">
                    <span class="inline-flex rounded-full px-2 py-1 text-[8px] font-black uppercase ${status.className}">${status.label}</span>
                    <p class="text-base font-black text-emerald-700 md:mt-1">+$${getOrderCommission(order).toFixed(2)}</p>
                </div>
            </article>`;
    }).join('');
}

function setCommissionCenterFilter(filter) {
    commissionCenterFilter = ['pending', 'paid', 'pipeline', 'all'].includes(filter) ? filter : 'pending';
    renderCommissionCenter();
}

function requestCommissionSettlement() {
    const data = getCommissionCenterData();
    if (window.currentUserData?.parent_id) {
        const contact = getCommissionSettlementContact();
        const phone = String(contact.phone || '').replace(/\D/g, '');
        if (!phone) return alert('No está registrado el teléfono de tu gestor principal. Contacta con él directamente.');
        const message = `Hola ${contact.name}, deseo solicitar el cobro de mis comisiones disponibles por $${data.pendingTotal.toFixed(2)} USD. Por favor, revisa mi nómina de subgestor.`;
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
        return;
    }
    if (!isPayoutRequestWindowOpen()) return alert('Las solicitudes se reciben de miércoles a lunes. El martes el sistema procesa los pagos y no acepta solicitudes.');
    if (!commissionPayoutDetailsLoaded) return alert('Estamos actualizando tus pedidos; inténtalo nuevamente en unos segundos.');
    if (data.pendingTotal <= 0) {
        closeCommissionRequestModal();
        return alert('No tienes saldo disponible para solicitar.');
    }
    resetCommissionRequestForm();
    const ordersContainer = document.getElementById('commission-request-orders');
    ordersContainer.innerHTML = data.pending.map(order => `
        <label class="flex cursor-pointer items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
            <input type="checkbox" class="commission-order-check rounded border-slate-300 text-emerald-600" value="${gestorSafeText(order.id)}" onchange="toggleCommissionOrder('${gestorSafeText(order.id)}',this.checked)">
            <span class="min-w-0 flex-1"><strong class="block truncate text-[10px] text-slate-800">${gestorSafeText(order.producto || 'Pedido')}</strong><small class="text-xs font-bold text-slate-600">${gestorSafeText(getCommissionOrderReference(order))}</small></span>
            <strong class="text-sm text-emerald-700">$${getOrderCommission(order).toFixed(2)}</strong>
        </label>`).join('');
    const modal = document.getElementById('commission-request-modal');
    document.getElementById('commission-modal-available').textContent = `$${data.pendingTotal.toFixed(2)}`;
    const amount = document.getElementById('commission-request-amount');
    amount.value = '0.00';
    modal.classList.remove('hidden'); modal.classList.add('flex');
}

function closeCommissionRequestModal() {
    resetCommissionRequestForm(true);
}

function resetCommissionRequestForm(closeModal = false) {
    commissionSelectedOrderIds = new Set();
    const ordersContainer = document.getElementById('commission-request-orders');
    if (ordersContainer) ordersContainer.innerHTML = '';
    const available = document.getElementById('commission-modal-available');
    if (available) available.textContent = '$0.00';
    const amount = document.getElementById('commission-request-amount');
    if (amount) amount.value = '0.00';
    if (!closeModal) return;
    const modal = document.getElementById('commission-request-modal');
    modal?.classList.add('hidden'); modal?.classList.remove('flex');
}

window.addEventListener('pageshow', () => resetCommissionRequestForm(true));

function fillFullCommissionAmount() {
    const data = getCommissionCenterData();
    commissionSelectedOrderIds = new Set(data.pending.map(order => String(order.id)));
    document.querySelectorAll('.commission-order-check').forEach(check => { check.checked = true; });
    updateSelectedCommissionTotal();
}

function toggleCommissionOrder(orderId, checked) {
    if (checked) commissionSelectedOrderIds.add(String(orderId));
    else commissionSelectedOrderIds.delete(String(orderId));
    updateSelectedCommissionTotal();
}

function updateSelectedCommissionTotal() {
    const orders = getCommissionCenterData().pending;
    const total = orders.filter(order => commissionSelectedOrderIds.has(String(order.id)))
        .reduce((sum, order) => sum + getOrderCommission(order), 0);
    document.getElementById('commission-request-amount').value = total.toFixed(2);
}

function isInvalidGestorSessionError(error) {
    return /sesi[oó]n de gestor no v[aá]lida|cuenta inactiva|cuenta dada de baja/i.test(String(error?.message || error || ''));
}

function isTransientPayoutNetworkError(error) {
    return /failed to fetch|networkerror|network request failed|load failed/i.test(String(error?.message || error || ''));
}

function recoverInvalidGestorSession() {
    window.PTHSecureData.clearSession();
    localStorage.removeItem('pth_session');
    window.currentUserData = null;
    window.gestorName = null;
    window.isAdmin = false;
    closeCommissionRequestModal();
    document.getElementById('login-overlay')?.classList.remove('hidden');
    if (typeof toggleLoginMode === 'function') toggleLoginMode('login');
}

async function requestCommissionPayoutWithRetry(payload) {
    let intentosRestantes = 1;
    while (true) {
        try {
            const result = await supabaseClient.rpc('solicitar_cobro_comision_pedidos', payload);
            if (!result.error || !isTransientPayoutNetworkError(result.error) || intentosRestantes <= 0) return result;
        } catch (error) {
            if (!isTransientPayoutNetworkError(error) || intentosRestantes <= 0) throw error;
        }
        intentosRestantes -= 1;
        await new Promise(resolve => setTimeout(resolve, 900));
    }
}

async function submitCommissionPayoutRequest() {
    const user = window.currentUserData || {};
    const amount = Math.round((Number(document.getElementById('commission-request-amount')?.value) || 0) * 100) / 100;
    const method = document.getElementById('commission-request-method')?.value;
    const available = getCommissionCenterData().pendingTotal;
    if (!user.id || !user.password) return alert('Tu sesión no contiene los datos necesarios. Cierra sesión y vuelve a entrar.');
    const selectedIds = [...commissionSelectedOrderIds];
    if (!selectedIds.length || amount <= 0 || amount > available + 0.001) return alert('Selecciona al menos un pedido completo para solicitar su comisión.');
    const button = document.getElementById('commission-submit-request');
    const original = button.innerHTML; button.disabled = true; button.innerHTML = 'Enviando…';
    try {
        let { data, error } = await requestCommissionPayoutWithRetry({ p_gestor_id: user.id, p_password: user.password, p_pedidos_ids: selectedIds, p_metodo_pago: method });
        if (error && /ya est[aá] incluido en otra solicitud/i.test(error.message || '')) {
            await loadMyPayoutRequests();
            const solicitudConfirmada = selectedIds.every(id => commissionReservedOrderIds.has(String(id)));
            if (solicitudConfirmada) {
                data = { fecha_pago_prevista: '' };
                error = null;
            }
        }
        if (error) throw error;
        closeCommissionRequestModal();
        await loadMyPayoutRequests();
        alert(`✅ Solicitud registrada por $${amount.toFixed(2)} USD. Pago previsto para el martes ${data?.fecha_pago_prevista || ''}.`);
    } catch (error) {
        if (isInvalidGestorSessionError(error)) {
            recoverInvalidGestorSession();
            alert('Tu sesión anterior ya no es válida. Inicia sesión nuevamente con tu contraseña actual para solicitar el cobro.');
            return;
        }
        alert(`No se pudo registrar la solicitud: ${error.message || error}`);
    } finally { button.disabled = false; button.innerHTML = original; }
}

function getPayoutRequestNet(item) {
    if (['pagado','archivado'].includes(item?.estado) && item?.neto_pagado_usd != null) return Number(item.neto_pagado_usd);
    return Math.max(0, Math.round(((Number(item?.importe_usd) || 0) - (Number(item?.adelantado_usd) || 0) - (Number(item?.descuento_nomina_usd) || 0)) * 100) / 100);
}

async function loadBeatrizPayoutRequests() {
    if (!isBeatrizPayoutAdmin()) return;
    const user = window.currentUserData || {};
    const list = document.getElementById('payout-admin-list');
    if (list) list.innerHTML = '<tr><td colspan="7" class="p-10 text-center text-slate-400">Actualizando…</td></tr>';
    const { data, error } = await supabaseClient.rpc('listar_solicitudes_cobro_beatriz', { p_admin_id: user.id, p_password: user.password, p_incluir_archivadas: false });
    if (error) {
        if (list) list.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-red-500">${gestorSafeText(error.message)}</td></tr>`;
        return;
    }
    const rows = data || [];
    const totals = rows.reduce((acc, item) => { const state=String(item.estado); if (['pendiente','procesando'].includes(state)) acc.total += getPayoutRequestNet(item); acc[state]=(acc[state]||0)+1; return acc; }, { total:0 });
    const summary = document.getElementById('payout-admin-summary');
    if (summary) summary.innerHTML = [
        ['Pendientes', totals.pendiente || 0, 'amber'], ['Procesando', totals.procesando || 0, 'blue'],
        ['Pagadas', totals.pagado || 0, 'emerald'], ['Neto por pagar', `$${totals.total.toFixed(2)}`, 'violet']
    ].map(([label,value,color]) => `<article class="rounded-2xl border border-${color}-100 bg-${color}-50 p-4"><span class="text-[9px] font-black uppercase text-${color}-700">${label}</span><strong class="mt-2 block text-2xl font-black text-${color}-950">${value}</strong></article>`).join('');
    if (!list) return;
    if (!rows.length) { list.innerHTML='<tr><td colspan="7" class="p-10 text-center font-bold text-slate-400">No hay solicitudes activas.</td></tr>'; return; }
    list.innerHTML = rows.map(item => {
        const method = item.metodo_pago === 'transferencia_cup' ? 'Transferencia CUP' : 'Efectivo USD';
        const requested = new Date(item.creado_en).toLocaleString('es-CU', { timeZone:'America/Havana', dateStyle:'short', timeStyle:'short' });
        const net = getPayoutRequestNet(item);
        const amounts = `<span class="block">${['pendiente','procesando'].includes(item.estado) ? 'Neto a pagar' : item.neto_pagado_usd != null ? 'Neto pagado' : 'Importe registrado'} $${net.toFixed(2)}</span><span class="mt-1 block text-[10px] font-bold text-slate-500">Solicitado $${Number(item.importe_usd).toFixed(2)} · Adelantado $${Number(item.adelantado_usd || 0).toFixed(2)} · Descuento nómina −$${Number(item.descuento_nomina_usd || 0).toFixed(2)}</span>${item.motivo_descuento_nomina ? `<span class="mt-2 block text-[10px] text-amber-800">${gestorSafeText(item.motivo_descuento_nomina)}</span>` : ''}`;
        const role = item.tipo_solicitante === 'subgestor' ? `<span class="block text-[8px] font-black uppercase text-violet-600">Subgestor de ${gestorSafeText(item.parent_nombre || 'gestor')}</span>` : '<span class="block text-[8px] font-black uppercase text-slate-400">Gestor principal</span>';
        const actions = item.estado === 'pendiente'
            ? `<button onclick="managePayoutRequest('${item.id}','procesando')" class="rounded-lg bg-blue-50 px-2 py-2 text-[8px] font-black uppercase text-blue-700">Procesar</button> <button onclick="managePayoutRequest('${item.id}','pagado',${net})" class="rounded-lg bg-emerald-600 px-2 py-2 text-[8px] font-black uppercase text-white">Pagado</button>`
            : item.estado === 'procesando' ? `<button onclick="managePayoutRequest('${item.id}','pagado',${net})" class="rounded-lg bg-emerald-600 px-2 py-2 text-[8px] font-black uppercase text-white">Marcar pagado</button>` : '—';
        return `<tr class="border-t border-slate-100"><td class="p-4 font-black text-slate-800">${gestorSafeText(item.gestor_nombre)}${role}</td><td class="p-4">${gestorSafeText(item.gestor_telefono || '—')}</td><td class="p-4 text-base font-black text-emerald-700">${amounts}</td><td class="p-4 font-bold">${method}</td><td class="p-4 text-[10px]">${requested}<span class="block font-black text-violet-700">Martes ${gestorSafeText(item.fecha_pago_prevista)}</span></td><td class="p-4"><span class="rounded-full bg-slate-100 px-2 py-1 text-[8px] font-black uppercase">${gestorSafeText(item.estado)}</span></td><td class="p-4 text-right">${actions}</td></tr>`;
    }).join('');
}

async function managePayoutRequest(id, action, expectedNet) {
    if (action === 'pagado' && !confirm(`¿Confirmas la liquidación del neto de $${Number(expectedNet).toFixed(2)} USD? Los descuentos ya están incluidos; no los restes otra vez.`)) return;
    const reference = action === 'pagado' ? (prompt('Referencia o nota del pago (opcional):') || '') : '';
    const user = window.currentUserData || {};
    const { error } = await supabaseClient.rpc('gestionar_solicitud_cobro_beatriz', { p_admin_id:user.id, p_password:user.password, p_solicitud_id:id, p_accion:action, p_referencia:reference, p_neto_esperado:expectedNet ?? null });
    if (error) { alert(error.message); await loadBeatrizPayoutRequests(); return; }
    await loadBeatrizPayoutRequests();
}

async function archivePaidPayoutRequests() {
    if (!confirm('Se archivarán las solicitudes pagadas/rechazadas. El historial se conservará. ¿Continuar?')) return;
    const user = window.currentUserData || {};
    const { data, error } = await supabaseClient.rpc('archivar_solicitudes_pagadas_beatriz', { p_admin_id:user.id, p_password:user.password });
    if (error) return alert(error.message);
    alert(`✅ ${data || 0} solicitudes archivadas.`); await loadBeatrizPayoutRequests();
}

function downloadCommissionStatement() {
    const data = getCommissionCenterData();
    const movementRows = [...data.delivered, ...data.pipeline]
        .sort((a, b) => new Date(b.fecha || b.created_at || 0) - new Date(a.fecha || a.created_at || 0))
        .map(order => {
            const state = order.estado === 'Entregado'
                ? (isCommissionPaid(order) ? 'Liquidada' : 'Por cobrar')
                : 'En proceso';
            return [
                getCommissionOrderReference(order),
                getCommissionOrderDate(order),
                order.producto || 'Pedido',
                getOrderCommission(order).toFixed(2),
                state
            ];
        });
    const paymentRows = [...commissionPayoutRequests]
        .sort((a,b) => new Date(b.creado_en || 0)-new Date(a.creado_en || 0))
        .map(request => [
            request.id || '',
            request.creado_en ? new Date(request.creado_en).toLocaleString('es-CU',{timeZone:'America/Havana'}) : '',
            Number(request.importe_usd || 0).toFixed(2),
            request.metodo_pago === 'transferencia_cup' ? 'Transferencia CUP' : 'Efectivo USD',
            request.estado || '',
            request.fecha_pago_prevista || '',
            request.pagado_en ? new Date(request.pagado_en).toLocaleString('es-CU',{timeZone:'America/Havana'}) : '',
            request.referencia_pago || ''
        ]);
    if (!movementRows.length && !paymentRows.length) return alert('Todavía no tienes movimientos de comisión para descargar.');
    const csvEscape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const summary = [
        ['RESUMEN DE COMISIONES'],
        ['Gestor', window.gestorName || ''],
        ['Generado', new Date().toLocaleString('es-CU',{timeZone:'America/Havana'})],
        ['Saldo disponible USD', data.pendingTotal.toFixed(2)],
        ['Liquidado USD', data.paidTotal.toFixed(2)],
        ['Comisión potencial USD', data.pipelineTotal.toFixed(2)],
        [],
        ['SOLICITUDES Y PAGOS'],
        ['ID solicitud','Fecha solicitud','Importe base USD','Forma de pago','Estado','Pago previsto','Fecha pagada','Referencia'],
        ...paymentRows,
        [],
        ['MOVIMIENTOS POR PEDIDO'],
        ['Referencia', 'Fecha del pedido', 'Producto', 'Comisión USD', 'Estado'],
        ...movementRows
    ];
    const csv = summary.map(row => row.map(csvEscape).join(',')).join('\n');
    const blobUrl = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `Resumen_pagos_comisiones_${String(window.gestorName || 'gestor').replace(/[^a-z0-9]+/gi, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

function getGestorPulseStorageKey() {
    const identity = String(window.gestorName || window.currentUserData?.nombre || 'gestor')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9áéíóúñ]+/g, '-');
    // v4 descarta pendientes guardados por la versión que comparaba
    // precio y comisión como texto.
    return `pth_sales_pulse_v4_${identity || 'gestor'}`;
}

function isProductCurrentlyAvailable(product) {
    return String(product?.disponible || '').trim().toUpperCase() === 'SI';
}

function parseCommercialNumber(value) {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    const parsed = Number(String(value).trim().replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
}

function sameCommercialNumber(left, right) {
    const a = parseCommercialNumber(left);
    const b = parseCommercialNumber(right);
    return a !== null && b !== null && Math.abs(a - b) < 0.01;
}

function buildGestorCatalogSnapshot() {
    return (Array.isArray(catalogSourceProducts) ? catalogSourceProducts : []).reduce((snapshot, product) => {
        const id = String(product.id ?? product.nombre ?? '').trim();
        if (!id) return snapshot;
        snapshot[id] = {
            id,
            nombre: String(product.nombre || 'Producto'),
            disponible: isProductCurrentlyAvailable(product),
            precio: Number(product.precio) || 0,
            comision: Number(product.comision) || 0,
            categoria: String(product.categoria || 'OTROS'),
            thumbnail: String(product.thumbnail || ''),
            updatedAt: String(product.inventario_actualizado_en || product.updated_at || product.fecha_actualizacion || '')
        };
        return snapshot;
    }, {});
}

function getGestorPulseChangeKey(change) {
    return String(change.eventId || [
        change.type,
        change.product?.id,
        change.occurredAt,
        change.previousValue,
        change.newValue
    ].join(':'));
}

function getGestorPulseOpportunities(limit = 3) {
    return (Array.isArray(productosRaw) ? productosRaw : [])
        .filter(isProductCurrentlyAvailable)
        .map(product => ({
            ...product,
            precio: Number(product.precio) || 0,
            comision: Number(product.comision) || 0,
            disponible: true
        }))
        .sort((a, b) => (b.comision - a.comision) || (b.precio - a.precio))
        .slice(0, limit)
        .map(product => ({
            type: 'opportunity',
            product,
            label: 'Disponible para vender',
            detail: product.comision > 0 ? `Puedes ganar $${product.comision.toFixed(0)}` : `Precio $${product.precio.toFixed(0)}`
        }));
}

function formatInventoryEvent(event) {
    const official = catalogSourceProducts.find(product =>
        String(product.id) === String(event.producto_id)
        || product.nombre === event.producto_nombre
    );
    const commercial = productosRaw.find(product =>
        String(product.id) === String(event.producto_id)
        || product.nombre === event.producto_nombre
    );
    const raw = commercial || official || event.datos_producto || {};
    const product = {
        ...raw,
        id: String(event.producto_id || raw.id || event.producto_nombre),
        nombre: event.producto_nombre || raw.nombre || 'Producto',
        precio: Number(raw.precio ?? event.datos_producto?.precio) || 0,
        comision: Number(raw.comision ?? event.datos_producto?.comision) || 0,
        disponible: isProductCurrentlyAvailable(official || raw)
    };
    const previous = parseCommercialNumber(event.valor_anterior);
    const current = parseCommercialNumber(event.valor_nuevo);
    const map = {
        nuevo: { type: 'new', label: 'Nuevo en catálogo', detail: 'Disponible para vender' },
        reposicion: { type: 'restock', label: 'Disponible nuevamente', detail: 'Inventario repuesto' },
        agotado: { type: 'soldout', label: 'Producto agotado', detail: 'Deja de compartir esta oferta' },
        precio: {
            type: 'price',
            label: current < previous ? 'Precio reducido' : 'Precio cambió',
            detail: previous !== null && current !== null
                ? `$${previous.toFixed(2).replace(/\.00$/, '')} → $${current.toFixed(2).replace(/\.00$/, '')}`
                : ''
        },
        comision: {
            type: 'commission',
            label: current > previous ? 'Comisión aumentó' : 'Comisión cambió',
            detail: previous !== null && current !== null
                ? `$${previous.toFixed(2).replace(/\.00$/, '')} → $${current.toFixed(2).replace(/\.00$/, '')}`
                : ''
        }
    };
    const wasShared = getSharedProductIds().has(String(product.id))
        || getSharedProductIds().has(product.nombre);
    if (event.tipo === 'agotado' && wasShared) {
        map.agotado.label = 'Oferta que compartiste agotada';
        map.agotado.detail = 'El enlace ya no permite pedir este producto';
    }
    return {
        ...(map[event.tipo] || { type: event.tipo, label: 'Cambio de inventario', detail: '' }),
        eventId: event.id,
        occurredAt: event.ocurrido_en,
        previousValue: event.valor_anterior,
        newValue: event.valor_nuevo,
        product
    };
}

async function fetchRealInventoryEvents(afterDate) {
    const query = supabaseClient
        .from('inventario_eventos')
        .select('id, producto_id, producto_nombre, tipo, valor_anterior, valor_nuevo, datos_producto, ocurrido_en, confiable')
        .eq('confiable', true)
        .order('ocurrido_en', { ascending: false })
        .limit(60);
    if (afterDate) query.gt('ocurrido_en', afterDate);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(formatInventoryEvent);
}

function getGestorPulseVisual(type) {
    const visuals = {
        new: { icon: 'new_releases', color: 'text-blue-600', bg: 'bg-blue-50' },
        restock: { icon: 'inventory', color: 'text-emerald-600', bg: 'bg-emerald-50' },
        soldout: { icon: 'remove_shopping_cart', color: 'text-rose-600', bg: 'bg-rose-50' },
        price: { icon: 'sell', color: 'text-amber-600', bg: 'bg-amber-50' },
        commission: { icon: 'payments', color: 'text-emerald-600', bg: 'bg-emerald-50' },
        opportunity: { icon: 'trending_up', color: 'text-violet-600', bg: 'bg-violet-50' }
    };
    return visuals[type] || visuals.opportunity;
}

function reconcileGestorPulseItems(items = []) {
    const currentById = new Map(
        Object.values(buildGestorCatalogSnapshot()).map(product => [String(product.id), product])
    );
    const currentByName = new Map(
        Object.values(buildGestorCatalogSnapshot()).map(product => [product.nombre, product])
    );

    return items.reduce((validItems, change) => {
        const currentProduct = currentById.get(String(change?.product?.id || ''))
            || currentByName.get(String(change?.product?.nombre || ''));
        if (change?.type === 'soldout') {
            if (currentProduct?.disponible) return validItems;
            validItems.push(change);
            return validItems;
        }
        if (!currentProduct?.disponible) return validItems;
        if (change?.type === 'price' || change?.type === 'commission') {
            const previous = parseCommercialNumber(change.previousValue);
            const next = parseCommercialNumber(change.newValue);
            if (previous === null || next === null || sameCommercialNumber(previous, next)) return validItems;
            const officialValue = change.type === 'price' ? currentProduct.precio : currentProduct.comision;
            // Un aviso comercial pendiente solo es válido si el valor registrado
            // sigue siendo exactamente el valor oficial vigente.
            if (!sameCommercialNumber(next, officialValue)) return validItems;
        }
        const commercial = productosRaw.find(product =>
            String(product.id) === String(currentProduct.id) || product.nombre === currentProduct.nombre
        );
        validItems.push({
            ...change,
            product: {
                ...(commercial || currentProduct),
                precio: Number(commercial?.precio ?? currentProduct.precio) || 0,
                comision: Number(commercial?.comision ?? currentProduct.comision) || 0,
                disponible: true
            }
        });
        return validItems;
    }, []);
}

function formatRelativeCatalogTime(value) {
    const timestamp = new Date(value || 0).getTime();
    if (!timestamp) return 'Hora de actualización no disponible';
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    if (minutes < 1) return 'Actualizado hace menos de 1 minuto';
    if (minutes < 60) return `Actualizado hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Actualizado hace ${hours} h`;
    const days = Math.floor(hours / 24);
    return `Última revisión hace ${days} ${days === 1 ? 'día' : 'días'}`;
}

function renderCatalogFreshness() {
    const freshness = document.getElementById('gestor-pulse-freshness');
    if (!freshness) return;
    const datedProducts = catalogSourceProducts
        .map(product => new Date(product.inventario_actualizado_en || product.updated_at || product.fecha_actualizacion || 0).getTime())
        .filter(Boolean);
    const newestProductUpdate = datedProducts.length ? Math.max(...datedProducts) : 0;
    const reference = catalogLastSyncAt || newestProductUpdate;
    const staleLimit = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const staleCount = catalogSourceProducts.filter(product => {
        const changed = new Date(product.inventario_actualizado_en || product.updated_at || product.fecha_actualizacion || 0).getTime();
        return isProductCurrentlyAvailable(product) && (!changed || changed < staleLimit);
    }).length;
    freshness.innerHTML = `<span class="material-symbols-outlined text-sm">${staleCount ? 'warning' : 'verified'}</span>
        ${gestorSafeText(formatRelativeCatalogTime(reference))}${staleCount ? ` · ${staleCount} productos requieren revisión interna` : ' · Inventario verificado'}`;
    freshness.className = `mt-1 flex items-center gap-1 text-[9px] font-bold ${staleCount ? 'text-amber-600' : 'text-emerald-600'}`;
}

function renderGestorSalesPulse(items = [], hasPendingChanges = false, firstRun = false, preserveHistory = false) {
    const list = document.getElementById('gestor-pulse-list');
    const summary = document.getElementById('gestor-pulse-summary');
    const count = document.getElementById('gestor-pulse-count');
    const footer = document.getElementById('gestor-pulse-footer');
    const markRead = document.getElementById('gestor-pulse-mark-read');
    if (!list || !summary || !count || !footer) return;

    const relevantItems = preserveHistory ? items : reconcileGestorPulseItems(items);
    const displayItems = relevantItems.length ? relevantItems.slice(0, 8) : getGestorPulseOpportunities(3);
    const pendingCount = hasPendingChanges ? relevantItems.length : 0;
    count.textContent = String(pendingCount);
    count.classList.toggle('hidden', !pendingCount);
    markRead?.classList.toggle('hidden', !pendingCount);
    markRead?.classList.toggle('flex', Boolean(pendingCount));
    summary.textContent = pendingCount
        ? `${pendingCount} ${pendingCount === 1 ? 'cambio importante pendiente' : 'cambios importantes pendientes'} de revisar.`
        : firstRun
            ? 'Catálogo sincronizado. Desde tu próxima visita te mostraremos aquí cada cambio.'
            : 'No hay cambios pendientes. Estas son buenas opciones para compartir hoy.';

    if (!displayItems.length) {
        list.innerHTML = `<div class="p-8 text-center">
            <span class="material-symbols-outlined text-3xl text-slate-300">inventory_2</span>
            <p class="mt-2 text-xs font-black text-slate-600">No hay productos disponibles</p>
        </div>`;
        return;
    }

    list.innerHTML = displayItems.map(change => {
        const product = change.product;
        const visual = getGestorPulseVisual(change.type);
        const encodedName = encodeURIComponent(product.nombre);
        const canPromote = change.type !== 'soldout' && product.disponible;
        const fallbackDetail = `$${product.precio.toFixed(0)} USD${product.comision > 0 ? ` · ganas $${product.comision.toFixed(0)}` : ''}`;
        return `
            <article class="grid grid-cols-[44px_minmax(0,1fr)] gap-3 p-4 md:grid-cols-[48px_minmax(0,1fr)_auto] md:items-center md:px-6">
                <div class="flex h-11 w-11 items-center justify-center rounded-2xl ${visual.bg} ${visual.color}">
                    <span class="material-symbols-outlined">${visual.icon}</span>
                </div>
                <div class="min-w-0">
                    <p class="text-[9px] font-black uppercase tracking-wider ${visual.color}">${gestorSafeText(change.label)}</p>
                    <p class="mt-1 truncate text-xs font-black text-slate-800">${gestorSafeText(product.nombre)}</p>
                    <p class="mt-1 text-[10px] font-bold text-slate-500">${gestorSafeText(change.detail || fallbackDetail)}</p>
                </div>
                ${canPromote ? `
                <div class="col-start-2 flex gap-2 md:col-start-auto">
                    <button onclick="openGestorPulseProduct('${encodedName}')" class="flex min-h-9 flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-[9px] font-black text-slate-600 md:flex-none">
                        <span class="material-symbols-outlined text-base">visibility</span> Ver
                    </button>
                    <button onclick="shareGestorPulseProduct('${encodedName}')" class="flex min-h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-[#25D366] px-3 text-[9px] font-black text-white md:flex-none">
                        <i class="fab fa-whatsapp"></i> Compartir
                    </button>
                </div>` : ''}
            </article>`;
    }).join('');
}

async function updateGestorSalesPulse() {
    if (!document.getElementById('gestor-sales-pulse') || !localStorage.getItem('pth_session') || !productosRaw.length) return;
    renderCatalogFreshness();
    const key = getGestorPulseStorageKey();
    let state = null;
    try { state = JSON.parse(localStorage.getItem(key) || 'null'); } catch (error) {}

    if (!state?.lastSeenAt) {
        localStorage.setItem(key, JSON.stringify({ lastSeenAt: new Date().toISOString(), pending: [] }));
        renderGestorSalesPulse([], false, true);
        return;
    }

    try {
        const detected = await fetchRealInventoryEvents(state.lastSeenAt);
        const merged = [...(Array.isArray(state.pending) ? state.pending : []), ...detected];
        const pending = reconcileGestorPulseItems(
            Array.from(new Map(merged.map(change => [getGestorPulseChangeKey(change), change])).values())
        ).sort((a, b) => new Date(b.occurredAt || 0) - new Date(a.occurredAt || 0));
        localStorage.setItem(key, JSON.stringify({ lastSeenAt: state.lastSeenAt, pending }));
        renderGestorSalesPulse(pending, pending.length > 0);
    } catch (error) {
        console.info('Historial de inventario pendiente de activar:', error.message);
        renderGestorSalesPulse([], false);
        const summary = document.getElementById('gestor-pulse-summary');
        if (summary) summary.textContent = 'Inventario disponible verificado. El historial real se activará al ejecutar el nuevo SQL.';
    }
}

function markGestorPulseRead() {
    const key = getGestorPulseStorageKey();
    localStorage.setItem(key, JSON.stringify({
        lastSeenAt: new Date().toISOString(),
        pending: [],
    }));
    renderGestorSalesPulse([], false);
}

async function showInventoryHistory() {
    const summary = document.getElementById('gestor-pulse-summary');
    if (summary) summary.textContent = 'Consultando cambios confirmados directamente por Supabase…';
    try {
        const history = await fetchRealInventoryEvents();
        renderGestorSalesPulse(history.slice(0, 30), false, false, true);
        if (summary) {
            summary.textContent = history.length
                ? `Últimos ${Math.min(history.length, 30)} movimientos reales del inventario.`
                : 'Todavía no hay movimientos registrados desde que se activó el historial.';
        }
    } catch (error) {
        if (summary) summary.textContent = 'Ejecuta el archivo SQL del inventario para activar el historial confiable.';
    }
}

function openGestorPulseProduct(encodedName) {
    const name = decodeURIComponent(encodedName || '');
    const product = productosRaw.find(item => item.nombre === name);
    showSection('catalogo');
    setTimeout(() => {
        if (isProductCurrentlyAvailable(product)) {
            openDetail(name);
            return;
        }
        const search = document.getElementById('search-bar');
        if (search) search.value = product?.categoria || '';
        activeCategory = product?.categoria?.toUpperCase() || 'TODOS';
        gestorCatalogFilter = 'disponibles';
        renderCategories();
        renderProducts();
        document.getElementById('productos-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

function shareGestorPulseProduct(encodedName) {
    const name = decodeURIComponent(encodedName || '');
    const product = productosRaw.find(item => item.nombre === name);
    if (!isProductCurrentlyAvailable(product)) {
        updateGestorSalesPulse();
        alert('Este producto acaba de agotarse y ya fue retirado de tus recomendaciones.');
        return;
    }
    shareProductWhatsApp(name);
}

let protectedCustomerCountOwner = null;
let protectedCustomerCountValue = null;

async function loadProtectedCustomerCount() {
    const gestor = String(window.gestorName || '').trim();
    const output = document.getElementById('gestor-protected-customer-count');
    if (!gestor || !output) return;

    if (protectedCustomerCountOwner === gestor && protectedCustomerCountValue !== null) {
        output.textContent = protectedCustomerCountValue;
        return;
    }

    output.textContent = '…';
    let { data, error } = await supabaseClient
        .from('customer_bindings')
        .select('phone, protected_until, last_activity_at, last_purchase_at, updated_at')
        .eq('agent_name', gestor);

    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const legacy = await supabaseClient.from('customer_bindings').select('phone').eq('agent_name', gestor);
        data = legacy.data;
        error = legacy.error;
    }

    if (error) {
        console.error('No se pudo cargar el total de clientes protegidos:', error);
        output.textContent = 'Activo';
        output.classList.remove('text-3xl');
        output.classList.add('text-lg');
        return;
    }

    const activeRows = data || [];
    protectedCustomerCountOwner = gestor;
    protectedCustomerCountValue = activeRows.length;
    output.classList.remove('text-lg');
    output.classList.add('text-3xl');
    output.textContent = protectedCustomerCountValue;

    const protectedCustomers = activeRows.map(row => {
        const matchingOrders = (Array.isArray(myOrdersData) ? myOrdersData : [])
            .filter(item => customerPhoneCandidates(item.telefono).some(value => customerPhoneCandidates(row.phone).includes(value)))
            .sort((a, b) => new Date(b.fecha || b.created_at || 0) - new Date(a.fecha || a.created_at || 0));
        const latest = matchingOrders[0];
        return {
            telefono: row.phone,
            cliente: latest?.cliente || row.phone,
            producto: latest?.producto || 'Compra anterior',
            pedido_id: latest?.id || null
        };
    });
    if (window.PTHFollowups?.importProtectedCustomers) {
        window.PTHFollowups.importProtectedCustomers(protectedCustomers).catch(error => console.warn('No se pudo preparar toda la cartera para seguimiento.', error));
    }

    const needsAttention = activeRows
        .map(row => ({ ...row, lastTouch: new Date(row.last_activity_at || row.last_purchase_at || row.updated_at || 0).getTime() }))
        .filter(row => !row.lastTouch || Date.now() - row.lastTouch >= 45 * 86400000)
        .sort((a, b) => a.lastTouch - b.lastTouch);
    const attentionCount = document.getElementById('gestor-protection-attention-count');
    const attentionList = document.getElementById('gestor-protection-attention-list');
    if (attentionCount) attentionCount.textContent = needsAttention.length;
    if (attentionList) {
        attentionList.replaceChildren();
        if (!needsAttention.length) {
            const empty = document.createElement('p');
            empty.className = 'text-[10px] font-bold text-emerald-600';
            empty.textContent = 'Tus clientes tienen seguimiento reciente.';
            attentionList.appendChild(empty);
        } else {
            needsAttention.slice(0, 6).forEach(row => {
                const order = (Array.isArray(myOrdersData) ? myOrdersData : []).find(item => customerPhoneCandidates(item.telefono).some(value => customerPhoneCandidates(row.phone).includes(value)));
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'rounded-xl border border-amber-100 bg-amber-50 p-3 text-left transition hover:border-amber-300';
                card.addEventListener('click', () => {
                    if (window.PTHFollowups?.openCustomer) window.PTHFollowups.openCustomer(row.phone);
                    else openProtectionFollowups();
                });
                const name = document.createElement('strong');
                name.className = 'block truncate text-[11px] text-slate-800';
                name.textContent = order?.cliente || row.phone;
                const meta = document.createElement('span');
                meta.className = 'mt-1 block text-[9px] font-bold text-amber-700';
                const days = row.lastTouch ? Math.floor((Date.now() - row.lastTouch) / 86400000) : null;
                meta.textContent = `${days === null ? 'Sin seguimiento registrado en esta herramienta' : `${days} días sin contacto`} · Atender ahora`;
                card.append(name, meta);
                attentionList.appendChild(card);
            });
        }
    }
}

function openProtectionFollowups() {
    if (window.PTHFollowups?.open) {
        window.PTHFollowups.open('hoy');
        return;
    }
    showDashSection('rendimiento');
}

function renderGestorHome({ ventas = [], entregados = [], pendientes = [], porCobrar = 0 }) {
    prepareGestorDashboardLayout();

    const firstName = (window.gestorName || 'gestor').trim().split(/\s+/)[0];
    const now = new Date();
    const dateLabel = now.toLocaleDateString('es-CU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
    });
    const deliveredTotal = entregados.reduce((sum, order) => sum + (Number(order.total) || 0), 0);
    const averageTicket = entregados.length ? deliveredTotal / entregados.length : 0;

    const title = document.getElementById('gestor-home-title');
    const date = document.getElementById('gestor-home-date');
    const summary = document.getElementById('gestor-home-summary');
    if (title) title.textContent = `Hola, ${firstName}`;
    if (date) date.textContent = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);
    if (summary) {
        summary.textContent = pendientes.length
            ? `Tienes ${pendientes.length} ${pendientes.length === 1 ? 'pedido activo que requiere' : 'pedidos activos que requieren'} seguimiento.`
            : 'Todo está al día. Es un buen momento para compartir ofertas y generar nuevas ventas.';
    }

    const values = {
        'gestor-kpi-active': pendientes.length,
        'gestor-kpi-receivable': `$${porCobrar.toFixed(2)}`,
        'gestor-kpi-delivered': entregados.length,
        'gestor-kpi-ticket': `$${averageTicket.toFixed(0)}`
    };
    Object.entries(values).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    });
    window.PTHRanking?.load();
    renderGestorDailyOpportunity();
    renderGestorToday(ventas);
    updateGestorSalesPulse();
    renderCommissionCenter();
    renderGestorPerformance(ventas);
    loadProtectedCustomerCount();

    const list = document.getElementById('gestor-home-orders');
    if (!list) return;
    const recent = [...ventas]
        .sort((a, b) => new Date(b.fecha || b.created_at || 0) - new Date(a.fecha || a.created_at || 0))
        .slice(0, 4);

    if (!recent.length) {
        list.innerHTML = `
            <div class="p-8 text-center">
                <span class="material-symbols-outlined text-3xl text-slate-300">inbox</span>
                <p class="mt-2 text-xs font-black text-slate-600">Todavía no hay pedidos</p>
                <p class="mt-1 text-[11px] text-slate-400">Comparte tu enlace para comenzar a vender.</p>
            </div>`;
        return;
    }

    list.innerHTML = recent.map(order => {
        const status = order.estado || 'Pendiente';
        const isDelivered = status === 'Entregado';
        const isCancelled = status === 'Cancelado';
        const statusClass = isDelivered
            ? 'bg-emerald-50 text-emerald-700'
            : isCancelled ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700';
        const orderDate = order.fecha || order.created_at;
        const dateText = orderDate
            ? new Date(orderDate).toLocaleDateString('es-CU', { day: '2-digit', month: 'short' })
            : 'Sin fecha';
        return `
            <div class="grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-4 md:flex md:px-6">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                    <span class="material-symbols-outlined text-xl">shopping_bag</span>
                </div>
                <div class="min-w-0 flex-1">
                    <p class="truncate text-xs font-black text-slate-800">${gestorSafeText(order.producto || 'Pedido')}</p>
                    <p class="mt-1 truncate text-[10px] font-bold text-slate-400">${gestorSafeText(order.cliente || 'Cliente')} · ${dateText}</p>
                </div>
                <div class="col-start-2 flex min-w-0 items-center justify-between gap-2 md:block md:shrink-0 md:text-right">
                    <p class="text-xs font-black text-slate-800">$${(Number(order.total) || 0).toFixed(0)}</p>
                    <div class="flex min-w-0 items-center justify-end gap-1.5">
                        <span class="inline-flex max-w-[130px] truncate rounded-full px-2 py-1 text-[8px] font-black uppercase ${statusClass}">${gestorSafeText(status)}</span>
                        ${order.telefono ? `
                        <button onclick="contactGestorOrder('${String(order.telefono).replace(/\D/g, '')}')" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600" title="Contactar por WhatsApp">
                            <i class="fab fa-whatsapp text-sm"></i>
                        </button>` : ''}
                    </div>
                </div>
            </div>`;
    }).join('');
}

window.addEventListener('pth:followups-updated', event => {
    renderGestorToday(myOrdersData, event.detail?.stats || getGestorFollowupStats());
});

function contactGestorOrder(phone) {
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    if (!cleanPhone) return;
    const normalizedPhone = cleanPhone.startsWith('53') ? cleanPhone : `53${cleanPhone}`;
    const message = 'Hola, te escribo de ParaTuHogar para dar seguimiento a tu pedido.';
    window.open(`https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
}

function requestVerifiedReview(orderId) {
    const order = (Array.isArray(myOrdersData) ? myOrdersData : []).find(item => String(item.id) === String(orderId));
    if (!order || order.estado !== 'Entregado') return alert('La opinión solo puede solicitarse para una compra entregada.');
    const cleanPhone = String(order.telefono || '').replace(/\D/g, '');
    if (!cleanPhone) return alert('Este pedido no tiene un teléfono válido.');
    const normalizedPhone = cleanPhone.startsWith('53') ? cleanPhone : `53${cleanPhone}`;
    const firstName = String(order.cliente || 'cliente').trim().split(/\s+/)[0];
    const product = String(order.producto || 'tu compra').replace(/\s*\[.*?\]\s*/g, '').trim();
    const message = `Hola ${firstName}. Esperamos que estés disfrutando tu compra de *${product}* en ParaTuHogar.\n\nQueremos conocer tu experiencia:\n\n1️⃣ ¿Cómo valoras nuestra atención del 1 al 5?\n2️⃣ ¿Cómo valoras la mensajería del 1 al 5?\n3️⃣ ¿Qué comentario deseas compartir?\n\nSi estás de acuerdo con que publiquemos tu opinión de forma anónima, responde también: *AUTORIZO SU PUBLICACIÓN*.\n\nSolo mostraremos el producto y la fecha aproximada. El municipio y cualquier foto se publicarán únicamente si los autorizas por separado. Nunca publicaremos tu nombre, teléfono ni esta conversación.`;
    window.open(`https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
}

const WARRANTY_ANGEL_PHONE = '5355386602';
const WARRANTY_CASE_STATES = [
    'Pendiente de enviar a Ángel',
    'Enviado a Ángel',
    'Esperando respuesta',
    'Esperando información del cliente',
    'Coordinando con proveedor',
    'Revisión técnica',
    'Reparación',
    'Cambio autorizado',
    'Resuelto',
    'Fuera de garantía',
    'Cerrado'
];
let gestorWarrantyCases = [];

function parseWarrantyDays(warrantyText) {
    const value = String(warrantyText || '').trim().toLowerCase();
    const number = Number((value.match(/\d+(?:[.,]\d+)?/) || [0])[0].replace(',', '.')) || 0;
    if (!number) return null;
    if (value.includes('año')) return Math.round(number * 365);
    if (value.includes('mes')) return Math.round(number * 30);
    if (value.includes('semana')) return Math.round(number * 7);
    if (value.includes('día') || value.includes('dia')) return Math.round(number);
    return null;
}

function normalizeWarrantyProductName(value) {
    return String(value || '')
        .replace(/\[[^\]]*]/g, '')
        .replace(/^\s*\d+\s*x\s*/i, '')
        .trim()
        .toLowerCase();
}

function getWarrantyProductForOrder(order) {
    const orderText = normalizeWarrantyProductName(order?.producto);
    if (!orderText) return null;
    return (Array.isArray(productosRaw) ? productosRaw : []).find(product => {
        const name = normalizeWarrantyProductName(product.nombre);
        return name && (orderText.includes(name) || name.includes(orderText));
    }) || null;
}

function getOrderWarrantySnapshot(order) {
    const product = getWarrantyProductForOrder(order);
    const warrantyText = String(order?.garantia_venta || product?.garantia || 'Garantía por confirmar con Ángel').trim();
    const warrantyDays = Number(order?.garantia_dias)
        || (warrantyText.includes('|') ? null : parseWarrantyDays(warrantyText));
    const startSource = order?.fecha_entrega || order?.fecha;
    const start = startSource ? new Date(startSource) : null;
    const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
    const end = validStart && warrantyDays ? new Date(validStart.getTime() + warrantyDays * 86400000) : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const active = end ? end >= today : null;
    return {
        product,
        text: warrantyText,
        days: warrantyDays || null,
        start: validStart,
        end,
        active,
        provider: order?.proveedor || product?.proveedor || 'Por confirmar'
    };
}

function formatWarrantyDate(date) {
    if (!date || Number.isNaN(date.getTime())) return 'Por confirmar';
    return date.toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' });
}

function openWarrantyCaseModal(orderId) {
    const order = (Array.isArray(myOrdersData) ? myOrdersData : []).find(item => String(item.id) === String(orderId));
    if (!order || order.estado !== 'Entregado') {
        return alert('Solo se puede reportar una garantía desde un pedido entregado.');
    }
    const snapshot = getOrderWarrantySnapshot(order);
    document.getElementById('warranty-order-id').value = String(order.id);
    document.getElementById('warranty-modal-order').textContent = `${order.orden_dia || 'Pedido'} · ${order.cliente || 'Cliente'}`;
    document.getElementById('warranty-summary').innerHTML = `
        <div class="flex items-start gap-3">
            <span class="material-symbols-outlined rounded-xl bg-white p-2 text-amber-600">verified_user</span>
            <div class="min-w-0">
                <p class="text-xs font-black text-slate-800">${gestorSafeText(order.producto || 'Producto')}</p>
                <p class="mt-1 text-[10px] font-bold text-slate-600">Garantía registrada: ${gestorSafeText(snapshot.text)}</p>
                <p class="mt-1 text-[9px] font-bold text-slate-500">Inicio usado: ${formatWarrantyDate(snapshot.start)} · Vencimiento estimado: ${formatWarrantyDate(snapshot.end)}</p>
                <p class="mt-2 text-[9px] font-black uppercase ${snapshot.active === false ? 'text-rose-600' : snapshot.active === true ? 'text-emerald-600' : 'text-amber-700'}">
                    ${snapshot.active === false ? 'Período estimado vencido: requiere revisión' : snapshot.active === true ? 'Dentro del período estimado' : 'Vigencia por confirmar con Ángel'}
                </p>
            </div>
        </div>`;
    document.getElementById('warranty-case-form').reset();
    document.getElementById('warranty-order-id').value = String(order.id);
    const modal = document.getElementById('modal-caso-garantia');
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeWarrantyCaseModal() {
    document.getElementById('modal-caso-garantia')?.classList.add('hidden');
    document.body.style.overflow = '';
}

function buildWarrantyWhatsAppMessage(order, warranty, formData, caseId) {
    const status = warranty.active === false
        ? 'Período estimado vencido — requiere revisión'
        : warranty.active === true ? 'Dentro del período estimado' : 'Vigencia por confirmar';
    return `🛠️ *SOLICITUD DE GARANTÍA*

*Caso:* ${caseId ? String(caseId).slice(0, 8).toUpperCase() : 'Recién creado'}
*Pedido:* ${order.orden_dia || order.id}
*Gestor:* ${window.gestorName || order.gestor || 'Gestor'}
*Cliente:* ${order.cliente || 'No informado'}
*Teléfono:* ${order.telefono || 'No informado'}
*Producto:* ${order.producto || 'No informado'}
*Proveedor:* ${warranty.provider}
*Garantía registrada:* ${warranty.text}
*Inicio usado:* ${formatWarrantyDate(warranty.start)}
*Vencimiento estimado:* ${formatWarrantyDate(warranty.end)}
*Estado estimado:* ${status}

*Problema informado:*
${formData.problema}

*Comenzó:* ${formData.fecha_inicio_problema || 'No informado'}
*El equipo enciende:* ${formData.enciende}
*Daño visible:* ${formData.dano_visible}
*Probado al recibir:* ${formData.probado_al_recibir}
*Instalación:* ${formData.instalacion_tecnica}
*Factura/certificado:* ${formData.tiene_factura}
*Solución esperada:* ${formData.solucion_esperada || 'No informada'}
*Notas del gestor:* ${formData.notas_gestor || 'Sin notas'}

Solicito indicaciones para coordinar el caso con el proveedor.

📎 Las fotos, videos, audios o documentos se enviarán directamente en esta conversación de WhatsApp.`;
}

async function submitWarrantyCase(event) {
    event.preventDefault();
    const orderId = document.getElementById('warranty-order-id').value;
    const order = (Array.isArray(myOrdersData) ? myOrdersData : []).find(item => String(item.id) === String(orderId));
    if (!order) return alert('No se encontró el pedido.');
    const warranty = getOrderWarrantySnapshot(order);
    const formData = {
        problema: document.getElementById('warranty-problem').value.trim(),
        fecha_inicio_problema: document.getElementById('warranty-problem-date').value || null,
        enciende: document.getElementById('warranty-powers-on').value,
        dano_visible: document.getElementById('warranty-visible-damage').value,
        probado_al_recibir: document.getElementById('warranty-tested-delivery').value,
        instalacion_tecnica: document.getElementById('warranty-installation').value,
        tiene_factura: document.getElementById('warranty-has-document').value,
        solucion_esperada: document.getElementById('warranty-expected-solution').value.trim(),
        notas_gestor: document.getElementById('warranty-manager-notes').value.trim()
    };
    if (!formData.problema) return alert('Describe el problema informado por el cliente.');

    const button = document.getElementById('warranty-submit-button');
    button.disabled = true;
    button.innerHTML = '<span class="loader"></span> Guardando caso…';
    try {
        const payload = {
            pedido_id: String(order.id),
            gestor: window.gestorName || order.gestor || 'Gestor',
            producto: order.producto || 'Producto',
            proveedor: warranty.provider,
            garantia_texto: warranty.text,
            garantia_dias: warranty.days,
            garantia_inicio: warranty.start ? warranty.start.toISOString().slice(0, 10) : null,
            garantia_fin: warranty.end ? warranty.end.toISOString().slice(0, 10) : null,
            ...formData,
            estado: 'Enviado a Ángel'
        };
        const { data, error } = await supabaseClient
            .from('casos_garantia')
            .insert(payload)
            .select('id')
            .single();
        if (error) throw error;
        const message = buildWarrantyWhatsAppMessage(order, warranty, formData, data?.id);
        closeWarrantyCaseModal();
        await loadGestorWarrantyCases();
        window.open(`https://wa.me/${WARRANTY_ANGEL_PHONE}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    } catch (error) {
        console.error('No se pudo crear el caso de garantía:', error);
        alert(`No se pudo guardar el caso. Verifica que ejecutaste centro-posventa-garantias.sql.\n\n${error.message || ''}`);
    } finally {
        button.disabled = false;
        button.innerHTML = '<i class="fab fa-whatsapp text-base"></i> Guardar y enviar a Ángel';
    }
}

function getWarrantyCaseStatusClass(status) {
    if (['Resuelto', 'Cerrado'].includes(status)) return 'bg-emerald-50 text-emerald-700';
    if (status === 'Fuera de garantía') return 'bg-rose-50 text-rose-700';
    if (['Revisión técnica', 'Reparación', 'Cambio autorizado'].includes(status)) return 'bg-blue-50 text-blue-700';
    return 'bg-amber-50 text-amber-700';
}

async function updateWarrantyCaseStatus(caseId, status) {
    if (!WARRANTY_CASE_STATES.includes(status)) return;
    const { error } = await supabaseClient
        .from('casos_garantia')
        .update({ estado: status })
        .eq('id', caseId)
        .eq('gestor', window.gestorName);
    if (error) {
        console.error(error);
        return alert('No se pudo actualizar el estado del caso.');
    }
    await loadGestorWarrantyCases();
}

function contactWarrantyCustomer(orderId) {
    const order = (Array.isArray(myOrdersData) ? myOrdersData : []).find(item => String(item.id) === String(orderId));
    const phone = String(order?.telefono || '').replace(/\D/g, '');
    if (!phone) return alert('Este pedido no tiene un teléfono válido.');
    const normalized = phone.startsWith('53') ? phone : `53${phone}`;
    const firstName = String(order.cliente || 'cliente').trim().split(/\s+/)[0];
    const message = `Hola ${firstName}, te escribo de ParaTuHogar para actualizarte sobre el caso de garantía de tu equipo.`;
    window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
}

function resendWarrantyCaseToAngel(caseId) {
    const warrantyCase = gestorWarrantyCases.find(item => String(item.id) === String(caseId));
    const order = (Array.isArray(myOrdersData) ? myOrdersData : []).find(item => String(item.id) === String(warrantyCase?.pedido_id));
    if (!warrantyCase || !order) return alert('No se encontraron los datos completos del caso.');
    const warranty = {
        text: warrantyCase.garantia_texto,
        days: warrantyCase.garantia_dias,
        start: warrantyCase.garantia_inicio ? new Date(`${warrantyCase.garantia_inicio}T00:00:00`) : null,
        end: warrantyCase.garantia_fin ? new Date(`${warrantyCase.garantia_fin}T00:00:00`) : null,
        active: warrantyCase.garantia_fin ? new Date(`${warrantyCase.garantia_fin}T23:59:59`) >= new Date() : null,
        provider: warrantyCase.proveedor || 'Por confirmar'
    };
    const message = buildWarrantyWhatsAppMessage(order, warranty, warrantyCase, warrantyCase.id);
    window.open(`https://wa.me/${WARRANTY_ANGEL_PHONE}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
}

function renderGestorWarrantyCases() {
    const container = document.getElementById('gestor-warranty-list');
    const count = document.getElementById('gestor-warranty-count');
    if (!container || !count) return;
    const activeCases = gestorWarrantyCases.filter(item => !['Resuelto', 'Cerrado'].includes(item.estado));
    count.textContent = `${activeCases.length} ${activeCases.length === 1 ? 'caso activo' : 'casos activos'}`;
    if (!gestorWarrantyCases.length) {
        container.innerHTML = `
            <div class="p-8 text-center">
                <span class="material-symbols-outlined text-3xl text-slate-300">health_and_safety</span>
                <p class="mt-2 text-xs font-black text-slate-700">No tienes casos de garantía</p>
                <p class="mt-1 text-[10px] font-bold text-slate-400">Cuando un cliente reporte un problema, abre el caso desde su pedido entregado.</p>
            </div>`;
        return;
    }
    container.innerHTML = gestorWarrantyCases.slice(0, 8).map(item => {
        const updated = item.ultima_actualizacion
            ? new Date(item.ultima_actualizacion).toLocaleDateString('es-CU', { day: '2-digit', month: 'short' })
            : 'Sin fecha';
        const options = WARRANTY_CASE_STATES.map(status =>
            `<option value="${gestorSafeText(status)}" ${status === item.estado ? 'selected' : ''}>${gestorSafeText(status)}</option>`
        ).join('');
        return `
            <article class="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-6">
                <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="rounded-full px-2 py-1 text-[8px] font-black uppercase ${getWarrantyCaseStatusClass(item.estado)}">${gestorSafeText(item.estado)}</span>
                        <span class="text-[9px] font-bold text-slate-400">Actualizado ${updated}</span>
                    </div>
                    <p class="mt-2 truncate text-xs font-black text-slate-800">${gestorSafeText(item.producto)}</p>
                    <p class="mt-1 line-clamp-2 text-[10px] font-bold text-slate-500">${gestorSafeText(item.problema)}</p>
                    <p class="mt-1 text-[9px] font-bold text-slate-400">${gestorSafeText(item.garantia_texto)} · ${gestorSafeText(item.proveedor || 'Proveedor por confirmar')}</p>
                </div>
                <div class="flex items-center gap-2 overflow-x-auto">
                    <select onchange="updateWarrantyCaseStatus('${item.id}', this.value)" class="h-10 min-w-[170px] rounded-xl border-slate-200 bg-white text-[9px] font-black text-slate-600">${options}</select>
                    <button onclick="contactWarrantyCustomer('${gestorSafeText(item.pedido_id)}')" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600" title="Actualizar al cliente"><i class="fab fa-whatsapp"></i></button>
                    <button onclick="resendWarrantyCaseToAngel('${item.id}')" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600" title="Reenviar a Ángel"><span class="material-symbols-outlined text-lg">forward_to_inbox</span></button>
                </div>
            </article>`;
    }).join('');
}

async function loadGestorWarrantyCases() {
    const container = document.getElementById('gestor-warranty-list');
    if (!container || !window.gestorName) return;
    const owner = window.currentUserData?.id;
    const token = window.PTHSecureData.token();
    const { data, error } = await supabaseClient
        .from('casos_garantia')
        .select('*')
        .eq('gestor', window.gestorName)
        .order('ultima_actualizacion', { ascending: false })
        .limit(20);
    if (owner !== window.currentUserData?.id || token !== window.PTHSecureData.token()) return;
    if (error) {
        console.error('Centro de garantía no disponible:', error);
        container.innerHTML = '<div class="p-6 text-center text-[10px] font-bold text-slate-400">Ejecuta el archivo SQL del centro de posventa para activar esta sección.</div>';
        return;
    }
    gestorWarrantyCases = data || [];
    renderGestorWarrantyCases();
}

function getGestorOrderSource(order) {
    const source = String(order?.origen || '').trim().toLowerCase();
    if (source.includes('enlace')) return 'link';
    return 'manual';
}

function getGestorCustomerKey(order) {
    const phone = String(order?.telefono || '').replace(/\D/g, '');
    if (phone) return `tel:${phone.slice(-8)}`;
    return `name:${String(order?.cliente || '').trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

const gestorPerformanceCharts = {};

function replaceGestorPerformanceChart(key, canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return;
    if (gestorPerformanceCharts[key]) gestorPerformanceCharts[key].destroy();
    gestorPerformanceCharts[key] = new Chart(canvas.getContext('2d'), config);
}

function getPerformanceChartDefaults() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 650, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#0f172a',
                titleColor: '#fff',
                bodyColor: '#e2e8f0',
                padding: 12,
                cornerRadius: 12,
                displayColors: true
            }
        }
    };
}

function renderGestorPerformanceCharts(all, delivered) {
    const chartSection = document.getElementById('sub-dash-rendimiento');
    if (chartSection?.classList.contains('hidden')) return;
    if (typeof Chart === 'undefined' && window.PTHAssets) {
        window.PTHAssets.load('charts').then(() => {
            if (!chartSection?.classList.contains('hidden')) renderGestorPerformance();
        }).catch(error => console.warn(error.message));
        return;
    }
    const baseOptions = getPerformanceChartDefaults();
    const monthFormatter = new Intl.DateTimeFormat('es-CU', { month: 'short' });
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
        return {
            key: `${date.getFullYear()}-${date.getMonth()}`,
            label: monthFormatter.format(date).replace('.', '').replace(/^\w/, letter => letter.toUpperCase())
        };
    });
    const deliveredByMonth = Object.fromEntries(months.map(month => [month.key, { sales: 0, commission: 0, count: 0 }]));
    delivered.forEach(order => {
        const date = new Date(order.fecha || order.created_at || 0);
        const key = `${date.getFullYear()}-${date.getMonth()}`;
        if (!deliveredByMonth[key]) return;
        deliveredByMonth[key].sales += Number(order.total) || 0;
        deliveredByMonth[key].commission += getOrderCommission(order);
        deliveredByMonth[key].count += 1;
    });
    replaceGestorPerformanceChart('sales', 'performance-sales-chart', {
        type: 'bar',
        data: {
            labels: months.map(month => month.label),
            datasets: [
                {
                    type: 'bar',
                    label: 'Ventas entregadas',
                    data: months.map(month => deliveredByMonth[month.key].sales),
                    backgroundColor: '#2563eb',
                    hoverBackgroundColor: '#1d4ed8',
                    borderRadius: 8,
                    borderSkipped: false,
                    maxBarThickness: 44
                },
                {
                    type: 'line',
                    label: 'Comisiones',
                    data: months.map(month => deliveredByMonth[month.key].commission),
                    borderColor: '#10b981',
                    backgroundColor: '#10b981',
                    pointBackgroundColor: '#ffffff',
                    pointBorderColor: '#10b981',
                    pointBorderWidth: 3,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    borderWidth: 3,
                    tension: 0.35,
                    yAxisID: 'commission'
                }
            ]
        },
        options: {
            ...baseOptions,
            scales: {
                x: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: { color: '#64748b', font: { size: 11, weight: 'bold' } }
                },
                y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: { color: '#eef2f7' },
                    ticks: {
                        color: '#64748b',
                        callback: value => `$${Number(value).toLocaleString('es-CU')}`
                    }
                },
                commission: {
                    beginAtZero: true,
                    position: 'right',
                    border: { display: false },
                    grid: { display: false },
                    ticks: { color: '#059669', callback: value => `$${value}` }
                }
            },
            plugins: {
                ...baseOptions.plugins,
                tooltip: {
                    ...baseOptions.plugins.tooltip,
                    callbacks: {
                        label: context => `${context.dataset.label}: $${Number(context.raw || 0).toFixed(2)}`
                    }
                }
            }
        }
    });

    const statusGroups = [
        { label: 'Pendientes', test: state => state.includes('pendiente'), color: '#f59e0b' },
        { label: 'En preparación', test: state => state.includes('prepar') || state.includes('confirm'), color: '#8b5cf6' },
        { label: 'Con mensajero', test: state => state.includes('mensaj') || state.includes('asignado'), color: '#0ea5e9' },
        { label: 'Recogida', test: state => state.includes('recog'), color: '#14b8a6' },
        { label: 'Entregados', test: state => state.includes('entregado'), color: '#10b981' }
    ];
    const funnelValues = statusGroups.map(group => all.filter(order =>
        group.test(String(order.estado || 'Pendiente').toLowerCase())).length);
    replaceGestorPerformanceChart('funnel', 'performance-funnel-chart', {
        type: 'bar',
        data: {
            labels: statusGroups.map(group => group.label),
            datasets: [{
                data: funnelValues,
                backgroundColor: statusGroups.map(group => group.color),
                borderRadius: 8,
                borderSkipped: false,
                barThickness: 24
            }]
        },
        options: {
            ...baseOptions,
            indexAxis: 'y',
            scales: {
                x: {
                    beginAtZero: true,
                    grace: '10%',
                    border: { display: false },
                    grid: { color: '#eef2f7' },
                    ticks: { precision: 0, color: '#64748b' }
                },
                y: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: { color: '#334155', font: { size: 11, weight: 'bold' } }
                }
            },
            plugins: {
                ...baseOptions.plugins,
                tooltip: {
                    ...baseOptions.plugins.tooltip,
                    callbacks: { label: context => `${context.raw} pedidos` }
                }
            }
        }
    });

    const commissionData = getCommissionCenterData();
    const commissionValues = [
        commissionData.paidTotal,
        commissionData.pendingTotal,
        commissionData.pipelineTotal
    ];
    replaceGestorPerformanceChart('commission', 'performance-commission-chart', {
        type: 'doughnut',
        data: {
            labels: ['Liquidado', 'Por cobrar', 'En proceso'],
            datasets: [{
                data: commissionValues,
                backgroundColor: ['#10b981', '#f59e0b', '#3b82f6'],
                hoverOffset: 7,
                borderColor: '#ffffff',
                borderWidth: 5
            }]
        },
        options: {
            ...baseOptions,
            cutout: '72%',
            plugins: {
                ...baseOptions.plugins,
                tooltip: {
                    ...baseOptions.plugins.tooltip,
                    callbacks: { label: context => `${context.label}: $${Number(context.raw || 0).toFixed(2)}` }
                }
            }
        }
    });
    const commissionLegend = document.getElementById('performance-commission-legend');
    if (commissionLegend) {
        const total = commissionValues.reduce((sum, value) => sum + value, 0);
        const rows = [
            ['Liquidado', commissionValues[0], 'bg-emerald-500'],
            ['Por cobrar', commissionValues[1], 'bg-amber-500'],
            ['En proceso', commissionValues[2], 'bg-blue-500']
        ];
        commissionLegend.innerHTML = rows.map(([label, value, color]) => `
            <div class="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                <span class="flex items-center gap-2 text-[10px] font-black text-slate-600"><i class="h-2.5 w-2.5 rounded-full ${color}"></i>${label}</span>
                <span class="text-xs font-black text-slate-900">$${Number(value).toFixed(2)} <small class="text-[8px] text-slate-400">${total ? Math.round((value / total) * 100) : 0}%</small></span>
            </div>`).join('');
    }

    const sourceLabels = ['Por mi enlace', 'Registrado por mí'];
    const sourceValues = ['link', 'manual'].map(source =>
        all.filter(order => getGestorOrderSource(order) === source).length);
    replaceGestorPerformanceChart('sources', 'performance-source-chart', {
        type: 'doughnut',
        data: {
            labels: sourceLabels,
            datasets: [{
                data: sourceValues,
                backgroundColor: ['#2563eb', '#f97316'],
                borderColor: '#ffffff',
                borderWidth: 5,
                hoverOffset: 6
            }]
        },
        options: {
            ...baseOptions,
            cutout: '68%',
            plugins: {
                ...baseOptions.plugins,
                tooltip: {
                    ...baseOptions.plugins.tooltip,
                    callbacks: { label: context => `${context.label}: ${context.raw} pedidos` }
                }
            }
        }
    });
}

function renderGestorPerformance(orders = myOrdersData) {
    const section = document.getElementById('sub-dash-rendimiento');
    if (!section) return;
    const all = (Array.isArray(orders) ? orders : []).filter(order => order.estado !== 'Cancelado');
    const delivered = all.filter(order => order.estado === 'Entregado');
    const deliveredValue = delivered.reduce((sum, order) => sum + (Number(order.total) || 0), 0);
    const closeRate = all.length ? Math.round((delivered.length / all.length) * 100) : 0;
    const deliveredCommission = delivered.reduce((sum, order) => sum + getOrderCommission(order), 0);
    const activeOrders = all.filter(order => order.estado !== 'Entregado');

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    const sixtyDaysAgo = new Date(now);
    sixtyDaysAgo.setDate(now.getDate() - 60);
    const orderDate = order => new Date(order.fecha || order.created_at || 0);
    const currentDelivered = delivered.filter(order => orderDate(order) >= thirtyDaysAgo).length;
    const previousDelivered = delivered.filter(order => {
        const date = orderDate(order);
        return date >= sixtyDaysAgo && date < thirtyDaysAgo;
    }).length;
    const trend = currentDelivered - previousDelivered;

    const customerMap = new Map();
    all.forEach(order => {
        const key = getGestorCustomerKey(order);
        if (key === 'name:') return;
        if (!customerMap.has(key)) {
            customerMap.set(key, {
                name: order.cliente || 'Cliente',
                phone: String(order.telefono || '').replace(/\D/g, ''),
                orders: []
            });
        }
        customerMap.get(key).orders.push(order);
    });
    const repeatCustomers = [...customerMap.values()]
        .filter(customer => customer.orders.length >= 2)
        .sort((a, b) => {
            if (b.orders.length !== a.orders.length) return b.orders.length - a.orders.length;
            return Math.max(...b.orders.map(order => orderDate(order).getTime())) -
                Math.max(...a.orders.map(order => orderDate(order).getTime()));
        });
    const uniqueCustomers = customerMap.size;
    const repeatRate = uniqueCustomers ? Math.round((repeatCustomers.length / uniqueCustomers) * 100) : 0;

    const values = {
        'performance-delivered': String(delivered.length),
        'performance-close-rate': `${closeRate}%`,
        'performance-repeat-count': String(repeatCustomers.length),
        'performance-sales-total': `$${deliveredValue.toFixed(0)}`,
        'performance-average-ticket': `$${(delivered.length ? deliveredValue / delivered.length : 0).toFixed(0)}`,
        'performance-average-commission': `$${(delivered.length ? deliveredCommission / delivered.length : 0).toFixed(2)}`,
        'performance-active-orders': String(activeOrders.length),
        'performance-repeat-rate': `${repeatRate}%`
    };
    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
    const trendElement = document.getElementById('performance-delivered-trend');
    if (trendElement) {
        trendElement.textContent = trend === 0
            ? `${currentDelivered} en los últimos 30 días · sin cambio`
            : `${currentDelivered} en 30 días · ${trend > 0 ? '+' : ''}${trend} vs. periodo anterior`;
    }
    const insight = document.getElementById('performance-main-insight');
    if (insight) {
        if (!all.length) {
            insight.textContent = 'Con tu primer pedido verás aquí tus ventas, clientes y entregas.';
        } else if (repeatCustomers.length) {
            insight.textContent = `Tienes ${repeatCustomers.length} ${repeatCustomers.length === 1 ? 'cliente que ya volvió' : 'clientes que ya volvieron'}. Recontactarlos puede ser tu camino más corto hacia la próxima venta.`;
        } else if (closeRate >= 60) {
            insight.textContent = `Se entregó el ${closeRate}% de tus pedidos válidos. Revisa los que siguen pendientes.`;
        } else {
            insight.textContent = `Se entregó el ${closeRate}% de tus pedidos válidos. Revisa los pedidos activos y los contactos atrasados.`;
        }
    }

    const sourceDefinitions = [
        { key: 'link', label: 'Por mi enlace', color: 'bg-blue-600', text: 'text-blue-700' },
        { key: 'manual', label: 'Registrado por mí', color: 'bg-orange-500', text: 'text-orange-700' }
    ];
    const knownSourceTotal = all.length;
    const sourcesContainer = document.getElementById('performance-sources');
    if (sourcesContainer) {
        sourcesContainer.innerHTML = sourceDefinitions.map(source => {
            const count = all.filter(order => getGestorOrderSource(order) === source.key).length;
            const percentage = knownSourceTotal ? Math.round((count / knownSourceTotal) * 100) : 0;
            return `
                <div>
                    <div class="mb-2 flex items-center justify-between gap-3 text-[10px] font-black">
                        <span class="${source.text}">${source.label}</span>
                        <span class="text-slate-700">${count} · ${percentage}%</span>
                    </div>
                    <div class="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div class="h-full rounded-full ${source.color}" style="width:${percentage}%"></div>
                    </div>
                </div>`;
        }).join('');
    }
    const sourceNote = document.getElementById('performance-source-note');
    if (sourceNote) {
        sourceNote.textContent = '“Por mi enlace” identifica pedidos atribuidos a tu enlace personal. Los demás corresponden a órdenes registradas directamente por ti.';
    }
    renderGestorPerformanceCharts(all, delivered);

    const repeatContainer = document.getElementById('performance-repeat-customers');
    if (repeatContainer) {
        if (!repeatCustomers.length) {
            repeatContainer.innerHTML = `
                <div class="p-8 text-center">
                    <span class="material-symbols-outlined text-3xl text-slate-300">group</span>
                    <p class="mt-2 text-xs font-black text-slate-700">Aún no hay compradores recurrentes</p>
                    <p class="mt-1 text-[10px] font-bold text-slate-400">Se destacarán automáticamente al completar su segundo pedido.</p>
                </div>`;
        } else {
            repeatContainer.innerHTML = repeatCustomers.slice(0, 6).map(customer => {
                const deliveredCount = customer.orders.filter(order => order.estado === 'Entregado').length;
                const total = customer.orders
                    .filter(order => order.estado === 'Entregado')
                    .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
                const phone = customer.phone;
                return `
                    <article class="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 p-4 md:px-6">
                        <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                            <span class="material-symbols-outlined">workspace_premium</span>
                        </div>
                        <div class="min-w-0">
                            <p class="truncate text-xs font-black text-slate-800">${gestorSafeText(customer.name)}</p>
                            <p class="mt-1 text-[9px] font-bold text-slate-400">${customer.orders.length} pedidos · ${deliveredCount} entregados · $${total.toFixed(0)}</p>
                        </div>
                        ${phone ? `<button onclick="contactGestorOrder('${phone}')" class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600" title="Recontactar por WhatsApp"><i class="fab fa-whatsapp"></i></button>` : ''}
                    </article>`;
            }).join('');
        }
    }

    const ordersContainer = document.getElementById('performance-orders');
    if (!ordersContainer) return;
    const recent = [...all].sort((a, b) => orderDate(b) - orderDate(a)).slice(0, 12);
    if (!recent.length) {
        ordersContainer.innerHTML = '<div class="p-8 text-center text-xs font-bold text-slate-400">Todavía no hay pedidos para gestionar.</div>';
        return;
    }
    ordersContainer.innerHTML = recent.map(order => {
        const id = String(order.id || '').replace(/'/g, '');
        const phone = String(order.telefono || '').replace(/\D/g, '');
        const source = getGestorOrderSource(order);
        const sourceLabels = { link: 'Mi enlace', manual: 'Registrado por mí' };
        return `
            <article class="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-6">
                <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <p class="truncate text-xs font-black text-slate-800">${gestorSafeText(order.cliente || 'Cliente')}</p>
                        <span class="rounded-full bg-slate-100 px-2 py-1 text-[8px] font-black uppercase text-slate-500">${sourceLabels[source]}</span>
                        <span class="rounded-full bg-blue-50 px-2 py-1 text-[8px] font-black uppercase text-blue-700">${gestorSafeText(order.estado || 'Pendiente')}</span>
                    </div>
                    <p class="mt-1 truncate text-[10px] font-bold text-slate-500">${gestorSafeText(order.producto || 'Pedido')}</p>
                    <p class="mt-1 text-[9px] font-bold text-slate-400">${getCommissionOrderDate(order)} · $${(Number(order.total) || 0).toFixed(0)}</p>
                </div>
                <div class="flex gap-2 overflow-x-auto">
                    ${phone ? `<button onclick="contactGestorOrder('${phone}')" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600" title="WhatsApp"><i class="fab fa-whatsapp"></i></button>` : ''}
                    ${order.estado === 'Entregado' && phone ? `<button onclick="requestVerifiedReview('${id}')" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600" title="Solicitar opinión verificada"><span class="material-symbols-outlined text-lg">reviews</span></button>` : ''}
                    ${order.estado === 'Entregado' ? `<button onclick="openWarrantyCaseModal('${id}')" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600" title="Reportar garantía"><span class="material-symbols-outlined text-lg">health_and_safety</span></button>` : ''}
                    <button onclick="reenviarPedidoAdmin('${id}')" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600" title="Reenviar pedido"><span class="material-symbols-outlined text-lg">send</span></button>
                    <button onclick="prepararPDFDesdeHistorial('${id}','descargar',this)" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600" title="Descargar factura"><span class="material-symbols-outlined text-lg">download</span></button>
                    <button onclick="prepararPDFDesdeHistorial('${id}','compartir',this)" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600" title="Compartir factura"><span class="material-symbols-outlined text-lg">share</span></button>
                </div>
            </article>`;
    }).join('');
}

function renderGestorHomeFromCache() {
    const ventas = Array.isArray(myOrdersData) ? myOrdersData : [];
    const entregados = ventas.filter(order => order.estado === 'Entregado');
    const pendientes = ventas.filter(order => order.estado !== 'Entregado' && order.estado !== 'Cancelado');
    const porCobrar = entregados
        .filter(order => order.pago_gestor === 'Pendiente' || !order.pago_gestor)
        .reduce((sum, order) => sum + (Number(order.comision_total) || 0), 0);
    renderGestorHome({ ventas, entregados, pendientes, porCobrar });
}

function openGestorTool(tool) {
    showSection('catalogo');
    if (tool === 'catalogo') return;
    setTimeout(() => {
        if (tool === 'catalogo') {
            const search = document.getElementById('search-bar');
            search?.focus();
            document.getElementById('category-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }
        if (tool === 'mensaje') {
            document.getElementById('btn-copy-bulk')?.click();
            return;
        }
        if (tool === 'pdf') {
            document.getElementById('btn-pdf-bulk')?.click();
            return;
        }
        if (tool === 'story') {
            openStoryComposer();
        }
    }, 120);
}

function openGestorOrders() {
    if (window.PTHDashboard) return window.PTHDashboard.orders();
    toggleGestorAdvanced(true);
    setTimeout(() => document.getElementById('list-mis-pedidos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
}

function toggleGestorAdvanced(forceOpen) {
    prepareGestorDashboardLayout();
    const blocks = document.querySelectorAll('#sec-dashboard > .gestor-legacy-block');
    const shouldOpen = typeof forceOpen === 'boolean'
        ? forceOpen
        : Array.from(blocks).some(block => block.classList.contains('hidden'));
    blocks.forEach(block => block.classList.toggle('hidden', !shouldOpen));
    document.getElementById('gestor-advanced-icon')?.classList.toggle('rotate-180', shouldOpen);
    const label = document.querySelector('#gestor-advanced-toggle > span:first-child');
    if (label) {
        label.innerHTML = `<span class="material-symbols-outlined text-lg">monitoring</span> ${shouldOpen ? 'Ocultar análisis avanzado' : 'Ver análisis e historial completo'}`;
    }
}

    // Busca esta función y reemplázala completamente
function showSection(section, target) {
    document.getElementById('sec-dashboard').classList.toggle('pth-offline-settings-only', offlineStorefront.usingCopy());
    const isCat = section === 'catalogo';

    // Recuperar siempre el desplazamiento de la página al volver desde
    // cualquier modal o herramienta interna, especialmente en Android.
    document.documentElement.style.overflowY = 'auto';
    document.body.style.overflowY = 'auto';
    document.body.style.touchAction = 'pan-y';

    // 1. Mostrar/Ocultar contenedores
    document.getElementById('sec-catalogo').style.display = isCat ? 'block' : 'none';
    document.getElementById('sec-dashboard').classList.toggle('hidden', isCat);

    // 2. Actualizar estilos de los botones del menú superior
    document.getElementById('tab-cat').setAttribute('aria-pressed', String(isCat));
    document.getElementById('tab-dash').setAttribute('aria-pressed', String(!isCat));

    if (!isCat && !offlineStorefront.usingCopy() && window.gestorName) {
        renderGestorHomeFromCache();
        refreshGestorBalance();
        const panel = document.getElementById('sec-dashboard');
        panel.dataset.destination = target || 'resumen';
        if (window.PTHDashboard) window.PTHDashboard.enter(panel.dataset.destination);
        else if (typeof loadShopFeature === 'function') {
            loadShopFeature('gestor-panel').then(() => {
                if (!panel.classList.contains('hidden') && isGestorCatalogMode() && !offlineStorefront.usingCopy())
                    window.PTHDashboard?.enter(panel.dataset.destination);
            }).catch(() => { /* The original navigation stays usable without the enhancement. */ });
        }
    }

    if (!isCat && target === 'conexion' && window.PTHDashboard && !offlineStorefront.usingCopy()) return;
    if (isCat && catalogueReturnView) restoreCatalogueScroll();
    else window.scrollTo(0,0);
    if (!isCat && (offlineStorefront.usingCopy() || !window.PTHDashboard)) document.getElementById('pth-offline-work-title')?.focus({preventScroll:true});
    else if (isCat && window.innerWidth >= 768) document.getElementById('search-bar')?.focus({preventScroll:true});
}

    // GESTORES
    function openGestorGen() { document.getElementById('gestor-modal').classList.remove('hidden'); }
    function closeGestorGen() { document.getElementById('gestor-modal').classList.add('hidden'); }
    async function processGestor() {
        const pass = document.getElementById('master-pass').value;
        if(pass !== MASTER_KEY) return alert("Código Maestro Incorrecto");
        const name = document.getElementById('gen-name').value.trim();
        const tel = document.getElementById('gen-tel').value.trim();
        if(!name || !tel) return alert("Faltan datos");
        const base = window.location.origin + window.location.pathname;
        const adminLongLink = `${base}?ref=${encodeURIComponent(name)}&contact=${tel}&admin=true`;
        const clientLongLink = `${base}?ref=${encodeURIComponent(name)}&contact=${tel}`;
        let adminLink, clientLink;
        try { [adminLink, clientLink] = await Promise.all([
            getOrGenerateShortLink(name, adminLongLink),
            getOrGenerateShortLink(name, clientLongLink)
        ]); } catch (error) { return alert(error.message); }
        document.getElementById('link-admin').value = adminLink;
        document.getElementById('link-client').value = clientLink;
        document.getElementById('links-result').classList.remove('hidden');
    }
    function copy(id) { const e = document.getElementById(id); e.select(); document.execCommand('copy'); alert("Copiado"); }

    // --- LÓGICA DEL PANEL MAESTRO ---

// CORRECCIÓN: Función para entrar al Panel Maestro (Dueño)
async function openAdminMaster() {
    const pass = prompt("Acceso Administrativo. Introduce la Clave de Dueño:");

    // Cambiamos MASTER_KEY por ADMIN_SECRET_KEY para que use la clave de administrador
    if (pass === ADMIN_SECRET_KEY) {
        document.getElementById('sec-catalogo').style.display = 'none';
        document.getElementById('sec-dashboard').classList.add('hidden');
        document.getElementById('admin-nav').classList.add('hidden');
        document.getElementById('sec-admin-master').classList.remove('hidden');
        loadAdminData();
    } else if (pass !== null) {
        alert("Clave de Administrador incorrecta.");
    }
}

let pedidosRawAdmin = []; // Active equipment list for the table, PDF, receipt and export.
let recentAdminOrders = []; // Independent snapshot for recent analytics.
let logisticsNumber = '', olderOffset = 0, olderAvailable = false;
let logisticsPage = 0;
const logisticsPageSize = 50;
let logisticsRevision = 0, logisticsTimer, logisticsMessage = '';

function describeLogisticsPeriod(text, retry = false) {
    const label = document.getElementById('logistics-period');
    if (!label) return;
    label.textContent = text || (recentAdminOrders.length >= 1000
        ? 'Últimos 1.000 pedidos. Busca por código completo o por fechas en todo el historial. Hora de Cuba.'
        : 'Elige las fechas para consultar pedidos anteriores. Hora de Cuba.');
    const older = document.getElementById('logistics-older');
    older.hidden = !olderAvailable || !!logisticsMessage;
    older.disabled = false;
    document.getElementById('logistics-retry').hidden = !retry;
    document.getElementById('logistics-export').disabled = !!logisticsMessage;
}


let inventoryRawAdmin = []; // Variable global vital para el inventario

let adminLoadInFlight = null;
let adminReloadQueued = false;
let adminLoadVersion = 0;

function loadAdminData() {
    if (adminLoadInFlight) {
        // A write may have finished after the active request took its snapshot.
        // Coalesce callers, but make one fresh pass before resolving them.
        adminReloadQueued = true;
        return adminLoadInFlight;
    }
    adminLoadInFlight = (async () => {
        do {
            adminReloadQueued = false;
            await loadAdminDataPass();
        } while (adminReloadQueued);
    })().finally(() => { adminLoadInFlight = null; });
    return adminLoadInFlight;
}

async function loadAdminDataPass() {
    const version = ++adminLoadVersion;
    const owner = window.currentUserData?.id, session = window.PTHSecureData?.token();
    const isCurrent = () => version === adminLoadVersion && owner === window.currentUserData?.id && session === window.PTHSecureData?.token();
    const status = document.getElementById('admin-refresh-status');
    if (status) status.textContent = 'Actualizando…';
    const read = query => Promise.resolve(query).catch(error => ({ data: null, error }));
    // Independent network requests start together. Only logistics depends on
    // messenger data; neither inventory nor visit analytics can hold it up.
    const messengersReady = Promise.resolve(loadMensajerosEnAdmin()).catch(error => console.error('Mensajeros:', error));
    const ordersReady = read(supabaseClient.from('pedidos').select('*').order('fecha', {ascending: false}).order('id'));
    const productsReady = read(supabaseClient.from('productos').select('*').order('nombre', {ascending: true}));
    const viewsReady = read(supabaseClient.from('metricas_vistas').select('*'));

    const logisticsReady = Promise.all([ordersReady, messengersReady]).then(([{ data: pedidos, error }]) => {
        if (!isCurrent()) return;
        if (error || !pedidos) {
            if (status) status.textContent = 'No se pudieron actualizar los pedidos. Reintenta.';
            return;
        }
        recentAdminOrders = pedidos;
        if (logisticsNumber || document.getElementById('f-desde')?.value || document.getElementById('f-hasta')?.value) {
            loadLogisticsDates(true);
        } else {
            ++logisticsRevision;
            olderOffset = pedidos.length;
            olderAvailable = olderOffset === 1000;
            logisticsMessage = '';
            pedidosRawAdmin = pedidos;
            populateLogisticaFilters();
            renderAdminLogistica();
            describeLogisticsPeriod();
        }
        renderAdminCortes();
        updateAdminStats(pedidos, isCurrent);
        if (status) status.textContent = 'Pedidos actualizados';
    });
    const inventoryReady = productsReady.then(({ data: productos, error }) => {
        if (!isCurrent() || error || !productos) return;
        inventoryRawAdmin = productos;
        populateInventarioProveedorFilter();
        renderAdminInventario(productos);
    });
    // Secondary analytics run after operational rendering, without extending
    // the refresh lock. Ignore late responses from an older refresh/account.
    void Promise.all([logisticsReady, inventoryReady, ordersReady, productsReady]).then(([, , orders, products]) => {
        if (!isCurrent() || orders.error || !orders.data) return;
        try {
            calculateProductSales();
            renderAnaliticaGestores(orders.data);
            renderAnaliticaProveedores(orders.data);
            renderAnaliticaCancelacion(orders.data);
            if (!products.error && products.data) {
                renderAnaliticaZombies(orders.data, products.data);
            }
        } catch(e) { console.log('Analítica parcial pendiente de datos'); }
    }).catch(error => console.error('Analítica del panel:', error));
    void Promise.all([logisticsReady, ordersReady, viewsReady]).then(([, orders, views]) => {
        if (!isCurrent() || orders.error || !orders.data || views.error || !views.data) return;
        renderAnaliticaConversion(orders.data, views.data);
    }).catch(error => console.error('Conversión del panel:', error));
    try {
        await Promise.all([logisticsReady, inventoryReady]);
        if (isCurrent()) {
            for (const load of [loadPendingGestores, loadAdminReports, loadAdminCategorias]) {
                void Promise.resolve().then(() => { if (isCurrent()) return load(); }).catch(error => console.error('Sección secundaria:', error));
            }
        }
    } catch (error) {
        if (isCurrent() && status) status.textContent = 'No se pudo completar la actualización. Reintenta.';
        console.error('Actualización del panel:', error);
    }
}

// =================================================================
// 🚴 LÓGICA DE CONTROL Y ASIGNACIÓN DE MENSAJEROS (NUEVO)
// =================================================================
let listadoMensajerosAdmin = [];

// 1. Cargar mensajeros activos desde Supabase
async function loadMensajerosEnAdmin() {
    try {
        const { data, error } = await supabaseClient
            .from('mensajeros')
            .select('*')
            .eq('activo', true)
            .order('nombre', { ascending: true });

        if (!error && data) {
            listadoMensajerosAdmin = data;
            renderAdminMensajerosEquipo();
        }
    } catch (e) {
        console.error("Error al cargar mensajeros en el panel:", e);
    }
}

// 2. Dibujar la lista de mensajeros registrados en su pestaña
function renderAdminMensajerosEquipo() {
    const container = document.getElementById('list-admin-mensajeros-equipo');
    if (!container) return;

    if (listadoMensajerosAdmin.length === 0) {
        container.innerHTML = `<tr><td colspan="4" class="p-8 text-center text-gray-400 text-xs font-bold uppercase">No hay mensajeros registrados.</td></tr>`;
        return;
    }

    container.innerHTML = listadoMensajerosAdmin.map(m => `
        <tr class="hover:bg-slate-50 transition-colors">
            <td class="p-4 font-black uppercase text-slate-800 text-xs">${m.nombre}</td>
            <td class="p-4 font-bold text-gray-500 text-xs">${m.telefono || '---'}</td>
            <td class="p-4 text-center font-mono font-black text-indigo-600 text-xs">${m.pin}</td>
            <td class="p-4 text-right">
                <button onclick="desactivarMensajero('${m.id}', '${m.nombre}')" class="p-2 text-gray-400 hover:text-red-500 transition-colors" title="Dar de baja">
                    <span class="material-symbols-outlined text-sm">block</span>
                </button>
            </td>
        </tr>
    `).join('');
}

// 3. Registrar un nuevo mensajero en Supabase (Ely)
async function registrarNuevoMensajeroAdmin() {
    const nombre = document.getElementById('m-nom-nuevo').value.trim();
    const telefono = document.getElementById('m-tel-nuevo').value.trim();
    const pin = document.getElementById('m-pin-nuevo').value.trim();

    if (!nombre || !pin) {
        return alert("El Nombre y el PIN de acceso son campos obligatorios.");
    }

    try {
        const { error } = await supabaseClient
            .from('mensajeros')
            .insert([{ nombre, telefono, pin, activo: true }]);

        if (error) {
            if (error.message.includes('unique')) {
                alert("Ese PIN ya está asignado a otro mensajero. Por favor, introduce un PIN diferente.");
            } else {
                throw error;
            }
            return;
        }

        alert("Mensajero registrado con éxito en el sistema.");
        document.getElementById('m-nom-nuevo').value = "";
        document.getElementById('m-tel-nuevo').value = "";
        document.getElementById('m-pin-nuevo').value = "";

        await loadMensajerosEnAdmin();
        renderAdminLogistica(); // Refrescar logística para actualizar los dropdowns de asignación

    } catch (e) {
        alert("Error al registrar: " + e.message);
    }
}

// 4. Dar de baja a un mensajero (Ely)
async function desactivarMensajero(id, nombre) {
    if (!confirm(`¿Estás seguro de que quieres dar de baja a ${nombre}?\nYa no podrá acceder a la ruta utilizando su PIN.`)) return;

    try {
        const { error } = await supabaseClient
            .from('mensajeros')
            .update({ activo: false })
            .eq('id', id);

        if (error) throw error;
        await loadMensajerosEnAdmin();
        renderAdminLogistica();

    } catch (e) {
        alert("Error al desactivar.");
    }
}

// 5. Asignar un pedido a un mensajero desde la tabla de logística
// --- CORREGIDO: ASIGNAR MENSAJERO ---
async function asignarMensajeroPedido(pedidoId, mensajeroId) {
    // CORRECCIÓN: Ahora evalúa correctamente 'mensajeroId' al final
    const mId = mensajeroId === "" ? null : mensajeroId;
    const updates = { mensajero_id: mId };

    // Si asignamos un mensajero, el pedido pasa automáticamente a estar "Con Mensajero"
    if (mId) {
        updates.estado = "Asignado Mensajero";
    }

    try {
        const { error } = await supabaseClient
            .from('pedidos')
            .update(updates)
            .eq('id', pedidoId);

        if (error) throw error;

        console.log("Asignación guardada con éxito en Supabase.");
        await loadAdminData(); // Refresca las tablas automáticamente

    } catch (e) {
        alert("Error al guardar la asignación: " + e.message);
    }
}

// --- NUEVA LÓGICA DE EDICIÓN TOTAL (ADMIN MASTER) ---

function openFinanceModal(id) {
    // 1. Buscar el pedido en la memoria (pedidosRawAdmin debe estar cargado)
    const p = pedidosRawAdmin.find(item => item.id === id);
    if(!p) return alert("Error: No se encuentra el pedido en memoria. Recarga la página.");

    // 2. Llenar TODOS los campos
    document.getElementById('edit-order-id').value = id;

    // Identificación
    document.getElementById('edit-orden-dia').value = p.orden_dia || '';
    document.getElementById('edit-estado').value = p.estado || 'Pendiente';
    document.getElementById('edit-proveedor').value = p.proveedor || '';

    // Cliente
    document.getElementById('edit-cliente').value = p.cliente || '';
    document.getElementById('edit-telefono').value = p.telefono || '';
    document.getElementById('edit-ci').value = p.ci || '';
    document.getElementById('edit-municipio').value = p.municipio || '';
    document.getElementById('edit-direccion').value = p.direccion || '';

    // Producto y Finanzas
    document.getElementById('edit-producto').value = p.producto || '';
    document.getElementById('edit-total').value = parseFloat(p.total) || 0;
    document.getElementById('edit-mensajeria').value = parseFloat(p.costo_mensajeria) || 0;
    document.getElementById('edit-comision').value = parseFloat(p.comision_total) || 0;

    // 3. Mostrar Modal
    document.getElementById('modal-edit-finance').classList.remove('hidden');
}

async function saveFinancialChanges() {
    const btn = document.getElementById('btn-save-finance');
    const originalText = btn.innerHTML;
    const id = document.getElementById('edit-order-id').value;

    btn.innerHTML = "GUARDANDO CAMBIOS...";
    btn.disabled = true;

    try {
        // 1. Recoger TODOS los datos del formulario
        const updates = {
            orden_dia: document.getElementById('edit-orden-dia').value, // El consecutivo
            estado: document.getElementById('edit-estado').value,
            proveedor: document.getElementById('edit-proveedor').value,

            cliente: document.getElementById('edit-cliente').value,
            telefono: document.getElementById('edit-telefono').value,
            ci: document.getElementById('edit-ci').value,
            municipio: document.getElementById('edit-municipio').value,
            direccion: document.getElementById('edit-direccion').value,

            producto: document.getElementById('edit-producto').value,
            total: parseFloat(document.getElementById('edit-total').value) || 0,
            costo_mensajeria: parseFloat(document.getElementById('edit-mensajeria').value) || 0,
            comision_total: parseFloat(document.getElementById('edit-comision').value) || 0
        };

        // 2. Enviar a Supabase
        const { error } = await supabaseClient
            .from('pedidos')
            .update(updates)
            .eq('id', id);

        if(error) throw error;

        // 3. Éxito
        alert("✅ Pedido actualizado correctamente.");
        document.getElementById('modal-edit-finance').classList.add('hidden');

        // Recargar la tabla maestra para ver los cambios
        loadAdminData();

    } catch(e) {
        console.error(e);
        alert("❌ Error al guardar: " + e.message);
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}


// Both entry points use the same confirmation and guarded write.
async function openAdminActivation(pending = null) {
    const token = window.PTHSecureData.token();
    const tab = document.getElementById(pending ? 'cnt-aprobaciones' : 'cnt-activacion');
    const status = document.getElementById('activation-status');
    if (!pending) {
        tab.style.scrollMarginTop = ((document.querySelector('.pth-public-header')?.offsetHeight || 0) + 16) + 'px';
        tab.scrollIntoView({block: 'start'});
        status.textContent = 'Cargando cuentas…';
        delete status.dataset.kind;
    }
    try {
        await window.PTHAssets.load('adminActivation');
        if (tab.classList.contains('hidden') || token !== window.PTHSecureData.token()) return;
        await window.PTHAdminActivation.open(pending);
    } catch {
        const message = 'No se pudo abrir la herramienta. Comprueba tu conexión y vuelve a intentarlo.';
        if (pending) alert(message);
        else status.textContent = message;
    }
}

function approveGestorOnly(id) {
    const row = pendingGestoresCache.find(g => g.id === id && !g.parent_id && g.estado === 'pendiente');
    if (row) return openAdminActivation(row);
}

async function approveGestor(id, nuevoEstado, nombre) {
    if (nuevoEstado !== 'bloqueado' || !confirm(`¿Bloquear la solicitud de ${nombre}? La persona no podrá entrar. Sus respuestas se conservarán.`)) return;
    const token = window.PTHSecureData.token();
    if (!token) return;
    const { data, error } = await supabaseClient.from('gestores').forSession(token)
        .update({ estado: 'bloqueado' }).eq('id', id).is('parent_id', null)
        .eq('estado', 'pendiente').select('id,estado').maybeSingle();
    if (token !== window.PTHSecureData.token()) return;
    alert(!error && data?.id === id && data.estado === 'bloqueado'
        ? `Solicitud de ${nombre} bloqueada.`
        : 'No se pudo confirmar el bloqueo. Revisa el estado actual de la cuenta.');
    loadPendingGestores(true);
}
// --- NUEVA FUNCIÓN: APROBAR Y ENVIAR MENSAJE DE BIENVENIDA ---
async function approveAndWelcomeGestor(id, nombre, telefono, password) {
    const confirmacion = confirm(`¿Aprobar a ${nombre} y enviarle el mensaje de bienvenida por WhatsApp?`);
    if (!confirmacion) return;

    try {
        // 1. Aprobar en la base de datos
        const { error } = await supabaseClient
            .from('gestores')
            .update({ estado: 'activo' })
            .eq('id', id);

        if (error) throw error;

        // 2. Preparar el teléfono
        let telLimpio = telefono.replace(/\D/g, '');
        if (telLimpio.length === 8) telLimpio = '53' + telLimpio;

        // 3. Generar Link Corto
        const baseUrl = window.location.origin + window.location.pathname;
        const longLink = window.PTHAffiliate.link(baseUrl, { id, nombre, telefono:telLimpio });
        const affiliateLink = await getOrGenerateShortLink(nombre, longLink);

        // 4. Construir el mensaje exacto que pediste (Con Grupo de WA)
        const mensaje = `¡Hola *${nombre}*! 👋 Te escribo del equipo de *ParaTuHogar*.

Vimos que solicitaste unirte como gestor y tu cuenta ya está activa. Queríamos darte la bienvenida y recordarte que estamos aquí para apoyarte. Si tienes alguna duda sobre cómo vender, cómo hacer los pedidos o sobre los equipos, *¡pregúntanos sin pena ninguna!* Estamos para ayudarte a hacer dinero. 🤝

📌 *TUS DATOS DE ACCESO:*
👤 *Usuario:* ${nombre}
🔑 *Contraseña:* ${password}
🌐 *Entra a la tienda aquí:* https://paratuhogar.org

Tenemos muchísimos equipos nuevos en almacén a muy buenos precios. Además, recuerda que en tu Panel tienes el *Configurador de Precios*: ahí puedes subirle el precio a los equipos y toda esa diferencia es *ganancia extra 100% para ti*. 💸

🚀 *TU ENLACE DE AFILIADO MÁGICO:*
🔗 ${affiliateLink}

Compártelo en tus grupos y estados. Si alguien entra a ese link y compra (incluso si compra días después), el sistema lo detecta y *la comisión te la pagamos a ti automáticamente* sin que tengas que hacer nada.

📱 *ÚNETE A NUESTRO GRUPO DE WHATSAPP:*
Aquí enviamos información importante, nuevas ofertas y material de ventas:
👉 https://chat.whatsapp.com/GxIrA5GngPVKXQ7DBMDiOL

¡Anímate a probarlo hoy! Quedo al pendiente por si necesitas ayuda. 😉`;

        // 5. Refrescar la tabla y abrir WhatsApp
        alert(`✅ Gestor activado. Se abrirá WhatsApp para enviar el mensaje.`);
        loadPendingGestores(); // Recarga la lista para que desaparezca de "Pendientes"

        // --- LÓGICA INTELIGENTE PARA ABRIR WHATSAPP DIRECTO ---
const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

if (isMobile) {
    // Si está en celular o tablet, fuerza abrir la APP directamente (mantiene emojis intactos)
    window.location.href = `whatsapp://send?phone=${telLimpio}&text=${encodeURIComponent(mensaje)}`;
} else {
    // Si está en PC, abre WhatsApp Web directamente
    window.open(`https://web.whatsapp.com/send?phone=${telLimpio}&text=${encodeURIComponent(mensaje)}`, '_blank');
}

    } catch (e) {
        console.error("Error al aprobar gestor:", e);
        alert("Ocurrió un error al intentar aprobar al gestor.");
    }
}

// --- FUNCIÓN PARA ELIMINAR GESTORES ---
async function removeGestor(id, nombre) {
    if (!confirm(`¿Vas a dar de baja a ${nombre}?\n\nSi el gestor tiene ventas, no se borrará para proteger los datos, pero pasará a estado BLOQUEADO y desaparecerá de esta lista.`)) return;

    try {
        // --- INTENTO 1: BORRADO FÍSICO ---
        // Agregamos .select() al final para verificar si realmente se borró algo
        const { data, error } = await supabaseClient
            .from('gestores')
            .delete()
            .eq('id', id)
            .select();

        // Verificamos si 'data' tiene contenido. Si data.length > 0, es que SÍ se borró.
        if (data && data.length > 0) {
            alert("✅ Gestor eliminado permanentemente (Cuenta limpia sin ventas).");
            loadPendingGestores(); // Recargamos la tabla
            return;
        }

        // Si llegamos aquí, es porque NO se borró (aunque no diera error),
        // probablemente porque tiene ventas asociadas (Foreign Key) o RLS.
        console.warn("El borrado físico falló (protección de datos). Aplicando bloqueo...");

        // --- INTENTO 2: BLOQUEO LÓGICO (PLAN B) ---
        const { error: updateError } = await supabaseClient
            .from('gestores')
            .update({ estado: 'bloqueado' }) // Lo marcamos como bloqueado
            .eq('id', id);

        if (updateError) throw updateError;

        alert(`⚠️ Este gestor tiene historial de ventas y no se puede borrar.\n✅ ACCIÓN ALTERNATIVA: Se ha cambiado su estado a 'BLOQUEADO' y ya no tendrá acceso ni aparecerá aquí.`);

        loadPendingGestores(); // Recargamos la tabla

    } catch (e) {
        console.error("Error al gestionar la baja:", e);
        alert("Ocurrió un error inesperado: " + e.message);
    }
}

// The logistics window is limited to recent orders. A commission can remain
// unpaid for longer, so keep a separate, read-only index with no client data.
const adminCommissions = new Map();
const commissionDollars = cents => '$' + (cents / 100).toFixed(2);

function clearAdminCommissions() {
    adminCommissions.clear();
    const button = document.getElementById('admin-commission-toggle');
    if (!button) return;
    button.disabled = true;
    button.textContent = 'Ver por gestor';
    button.setAttribute('aria-expanded', 'false');
    document.getElementById('admin-commission-detail').hidden = true;
    document.getElementById('admin-commission-seller').replaceChildren();
    document.getElementById('admin-commission-lines').replaceChildren();
    document.getElementById('admin-commission-summary').textContent = '';
    document.getElementById('m-stat-deuda').textContent = '—';
}

async function loadAdminCommissions(recent, isCurrent) {
    const token = window.PTHSecureData.token();
    const active = () => isCurrent() && token && window.PTHWorkView.isAdminView(window.currentUserData);
    const button = document.getElementById('admin-commission-toggle');
    const select = document.getElementById('admin-commission-seller');
    const selected = select.value, opened = button.getAttribute('aria-expanded') === 'true';
    clearAdminCommissions();
    if (!active()) return;
    try {
        const rows = recent.length < 1000 ? recent : await window.PTHAdminData.pages(() =>
            supabaseClient.from('pedidos').select('id,fecha,orden_dia,gestor,comision_total,estado,pago_gestor')
                .eq('estado', 'Entregado').or('pago_gestor.is.null,pago_gestor.neq.Pagado').gt('comision_total', 0)
                .order('fecha', {ascending:false}).order('id').forSession(token));
        if (!active()) return;
        let total = 0;
        for (const order of rows) {
            if (order.estado !== 'Entregado' || isCommissionPaid(order) || !(Number(order.comision_total) > 0)) continue;
            const name = order.gestor || 'Sin gestor';
            if (!adminCommissions.has(name)) adminCommissions.set(name, {amount:0, lines:[]});
            const group = adminCommissions.get(name);
            const cents = Math.round(Number(order.comision_total) * 100);
            group.lines.push({reference:getCommissionOrderReference(order), date:logisticsDateLabel(order.fecha), cents});
            group.amount += cents;
            total += cents;
        }
        document.getElementById('m-stat-deuda').textContent = commissionDollars(total);
        select.add(new Option('Elige un gestor', ''));
        for (const name of [...adminCommissions.keys()].sort((a,b) => a.localeCompare(b,'es'))) {
            select.add(new Option(name + ' · ' + commissionDollars(adminCommissions.get(name).amount), name));
        }
        if (adminCommissions.has(selected)) select.value = selected;
        button.disabled = !adminCommissions.size;
        if (opened && !button.disabled) toggleAdminCommissions();
    } catch {
        if (!active()) return;
        clearAdminCommissions();
        button.textContent = 'Reintentar';
        button.disabled = false;
    }
}

function toggleAdminCommissions() {
    if (!adminCommissions.size) return loadAdminData();
    const detail = document.getElementById('admin-commission-detail');
    const button = document.getElementById('admin-commission-toggle');
    detail.hidden = !detail.hidden;
    button.setAttribute('aria-expanded', String(!detail.hidden));
    button.textContent = detail.hidden ? 'Ver por gestor' : 'Ocultar desglose';
    if (!detail.hidden) renderAdminCommissionLines();
}

function renderAdminCommissionLines() {
    const group = adminCommissions.get(document.getElementById('admin-commission-seller').value);
    document.getElementById('admin-commission-summary').textContent = group
        ? group.lines.length + (group.lines.length === 1 ? ' pedido · ' : ' pedidos · ') + commissionDollars(group.amount) + ' USD' : '';
    document.getElementById('admin-commission-lines').innerHTML = (group?.lines || []).map(line =>
        `<li class="flex flex-wrap justify-between gap-2 py-2 border-t"><span>${escapeDetailText(line.reference)} · ${line.date}</span><strong>${commissionDollars(line.cents)}</strong></li>`
    ).join('');
}

function updateAdminStats(pedidos, isCurrent) {
    const entregados = pedidos.filter(p => p.estado === 'Entregado');
    const totalUSD = entregados.reduce((acc, p) => acc + Number(p.total || 0), 0);
    const pendientes = pedidos.filter(p => p.estado === 'Pendiente' || p.estado === 'En Camino').length;
    void loadAdminCommissions(pedidos, isCurrent);

    document.getElementById('m-stat-ventas').innerText = `$${totalUSD.toLocaleString()}`;
    document.getElementById('m-stat-pendientes').innerText = pendientes;
    document.getElementById('m-stat-gestores').innerText = new Set(pedidos.map(p => p.gestor)).size;

    // --- NUEVO: CALCULAR POR MUNICIPIO ---
    const muniCounts = {};
    pedidos.forEach(p => {
        if(p.estado !== 'Cancelado' && p.municipio && p.municipio !== "Almacén") {
            muniCounts[p.municipio] = (muniCounts[p.municipio] || 0) + 1;
        }
    });

    const muniSorted = Object.entries(muniCounts).sort((a, b) => b[1] - a[1]); // Ordenar de mayor a menor

    const containerMuni = document.getElementById('m-stat-municipios');
    if (containerMuni) {
        if (muniSorted.length === 0) {
            containerMuni.innerHTML = "<p class='text-xs text-gray-400'>No hay datos de municipios aún.</p>";
        } else {
            containerMuni.innerHTML = muniSorted.map(([muni, count]) => `
                <div class="flex justify-between items-center bg-gray-50 dark:bg-gray-900 p-2 rounded-lg border border-gray-100 dark:border-gray-700">
                    <span class="text-[10px] font-bold text-gray-600 uppercase truncate pr-2" title="${muni}">${muni}</span>
                    <span class="text-xs font-black text-primary bg-blue-100 px-2 rounded-md">${count}</span>
                </div>
            `).join('');
        }
    }
}

// --- FUNCIÓN DE LOGÍSTICA MAESTRA CON FILTROS AVANZADOS ---
// --- FUNCIÓN DE LOGÍSTICA MAESTRA CORREGIDA ---
// Find the first instant of the Cuban calendar day, including a skipped or
// repeated midnight. Never parse the user's date in the device's time zone.
function logisticsBoundary(value, following = false) {
    const utc = Date.parse(value + 'T00:00:00Z') + (following ? 86400000 : 0);
    const day = new Date(utc).toISOString().slice(0, 10);
    const parts = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'});
    let low = 0, high = 720;
    while (low < high) {
        const minute = Math.floor((low + high) / 2);
        if (parts.format(utc + minute * 60000) < day) low = minute + 1;
        else high = minute;
    }
    return new Date(utc + low * 60000).toISOString();
}

function useLogisticsDay() {
    document.getElementById('f-hasta').value = document.getElementById('f-desde').value;
    loadLogisticsDates(true);
}

function searchLogisticsOrders() {
    const dated = document.getElementById('f-desde').value || document.getElementById('f-hasta').value;
    if (!dated && (logisticsNumber || logisticsOrderNumber())) return loadLogisticsDates();
    renderAdminLogistica();
}

async function loadOlderLogistics() {
    const button = document.getElementById('logistics-older');
    if (!olderAvailable || logisticsMessage || button.disabled) return;
    const revision = ++logisticsRevision, token = window.PTHSecureData.token(), owner = window.currentUserData?.id;
    const active = () => revision === logisticsRevision && token && token === window.PTHSecureData.token()
        && owner && owner === window.currentUserData?.id && window.PTHWorkView.isAdminView(window.currentUserData);
    if (!active()) return;
    const size = 500;
    describeLogisticsPeriod('Cargando pedidos anteriores…');
    button.disabled = true;
    try {
        const {data, error} = await supabaseClient.from('pedidos').select('*')
            .order('fecha', {ascending:false}).order('id').range(olderOffset, olderOffset + size - 1).forSession(token);
        if (!active()) return;
        if (error || !Array.isArray(data)) throw Error('Respuesta incompleta');
        const orders = new Map(pedidosRawAdmin.map(row => [row.id, row]));
        for (const row of data) orders.set(row.id, row);
        if (data.length && orders.size === pedidosRawAdmin.length) throw Error('Página repetida');
        olderOffset += data.length;
        olderAvailable = data.length === size;
        const previous = filteredLogistics(currentStatusFilter).length;
        pedidosRawAdmin = [...orders.values()];
        populateLogisticaFilters();
        renderAdminLogistica(Math.floor(previous / logisticsPageSize));
        describeLogisticsPeriod((olderAvailable ? 'Pedidos cargados' : 'Historial completo') + ' · ' + orders.size + ' · Hora de Cuba');
    } catch {
        if (active()) describeLogisticsPeriod('No se cargaron los pedidos anteriores. Vuelve a intentarlo.');
    }
}

function loadLogisticsDates(immediate = false) {
    const revision = ++logisticsRevision;
    clearTimeout(logisticsTimer);
    const from = document.getElementById('f-desde').value;
    const to = document.getElementById('f-hasta').value;
    const number = logisticsNumber = !from && !to ? logisticsOrderNumber() : '';
    olderOffset = recentAdminOrders.length;
    olderAvailable = !number && !from && !to && olderOffset === 1000;
    document.getElementById('logistics-day').hidden = !from || from === to;
    function show(rows, message, period, retry) {
        pedidosRawAdmin = rows;
        logisticsMessage = message;
        describeLogisticsPeriod(period, retry);
        if (!message) populateLogisticaFilters();
        renderAdminLogistica();
    }
    if (!from && !to && !number) return show(recentAdminOrders, '');
    if (from && to && from > to) return show([], 'Revisa las fechas.', 'La fecha inicial debe ser anterior o igual a la final.');
    const token = window.PTHSecureData.token(), owner = window.currentUserData?.id;
    const active = () => revision === logisticsRevision && token && token === window.PTHSecureData.token()
        && owner && owner === window.currentUserData?.id && window.PTHWorkView.isAdminView(window.currentUserData);
    if (!active()) return;
    show([], 'Buscando pedidos…', 'Consultando el historial en hora de Cuba…');
    logisticsTimer = setTimeout(async () => {
        try {
            const start = from && logisticsBoundary(from), end = to && logisticsBoundary(to, true);
            const rows = new Map(), size = 500;
            for (let offset = 0; active(); offset += size) {
                let query = supabaseClient.from('pedidos').select('*');
                if (number) query = query.ilike('orden_dia', number);
                if (start) query = query.gte('fecha', start);
                if (end) query = query.lt('fecha', end);
                const {data, error} = await query.order('fecha', {ascending:false}).order('id')
                    .range(offset, offset + size - 1).forSession(token);
                if (!active()) return;
                if (error || !Array.isArray(data)) throw error || Error('Respuesta incompleta');
                const before = rows.size;
                for (const row of data) rows.set(row.id, row);
                if (data.length < size) break;
                if (before === rows.size) throw Error('Página repetida');
            }
            if (!active()) return;
            if (number) return show([...rows.values()], '', 'Búsqueda por número en todo el historial · Hora de Cuba');
            const label = d => d.split('-').reverse().join('/');
            const period = from === to ? label(from) : [from && 'Desde ' + label(from), to && 'Hasta ' + label(to)].filter(Boolean).join(' · ');
            show([...rows.values()], '', 'Fecha del pedido en Cuba · ' + period);
        } catch {
            if (active()) show([], 'Historial no disponible.', 'No se pudo consultar el periodo completo. Revisa la conexión.', true);
        }
    }, immediate ? 0 : 350);
}

window.addEventListener('pth:session-changed', () => {
    ++logisticsRevision;
    clearTimeout(logisticsTimer);
    recentAdminOrders = pedidosRawAdmin = [];
    clearAdminCommissions();
    logisticsMessage = '';
    if (!document.getElementById('f-desde')) return;
    resetLogisticaFilters();
});

function renderAdminLogistica(page = 0) {
    const container = document.getElementById('list-admin-pedidos');
    if (!container) return;
    const pages = document.getElementById('logistics-pages');
    pages.hidden = true;
    if (logisticsMessage) {
        for (const field of ['sum-count','sum-usd','sum-comi']) document.getElementById(field).innerText = '—';
        container.innerHTML = '<tr><td colspan="6" class="p-10 text-center">' + escapeDetailText(logisticsMessage) + '</td></tr>';
        return;
    }
    const filtrados = filteredLogistics(currentStatusFilter);

    // 3. Actualizar Sumatorias
    const totalUSD = filtrados.reduce((acc, p) => acc + Number(p.total || 0), 0);
    const totalComi = filtrados.reduce((acc, p) => acc + Number(p.comision_total || 0), 0);

    document.getElementById('sum-count').innerText = filtrados.length;
    document.getElementById('sum-usd').innerText = `$${totalUSD.toLocaleString()}`;
    document.getElementById('sum-comi').innerText = `$${totalComi.toLocaleString()}`;

    // 4. Renderizar Tabla
    if (filtrados.length === 0) {
        container.innerHTML = `<tr><td colspan="6" class="p-10 text-center text-gray-400 font-bold uppercase text-xs">No hay pedidos que coincidan con estos filtros.</td></tr>`;
        return;
    }

    // El permiso para cambiar el estado es más amplio que el de registrar motivos.
    const account = window.currentUserData;
    const canRecordReason = !account?.parent_id && ['admin', 'superadmin'].includes(account?.rol);

    // Render only one page of controls. Totals and export use all matches.
    const count = Math.ceil(filtrados.length / logisticsPageSize);
    logisticsPage = Math.max(0, Math.min(page, count - 1));
    if (count > 1) {
        const select = document.getElementById('logistics-page');
        select.replaceChildren();
        for (let i = 0; i < count; i++) {
            const start = i * logisticsPageSize, end = Math.min(start + logisticsPageSize, filtrados.length);
            select.add(new Option(`${start + 1}–${end} de ${filtrados.length}`, String(i)));
        }
        select.value = String(logisticsPage);
        document.getElementById('logistics-prev').disabled = logisticsPage === 0;
        document.getElementById('logistics-next').disabled = logisticsPage === count - 1;
        pages.hidden = false;
    }
    const first = logisticsPage * logisticsPageSize;
    container.innerHTML = filtrados.slice(first, first + logisticsPageSize).map(p => {
        let colorClass = "bg-gray-100 text-gray-600";
        if(p.estado === 'Pendiente') colorClass = "bg-yellow-100 text-yellow-700";
        if(p.estado === 'Recogida Almacén') colorClass = "bg-orange-100 text-orange-700";
        if(p.estado === 'Asignado Mensajero') colorClass = "bg-blue-100 text-blue-700";
        if(p.estado === 'Entregado') colorClass = "bg-emerald-100 text-emerald-700";
        if(p.estado === 'Cancelado') colorClass = "bg-red-100 text-red-700";

        const esFinal = (p.estado === 'Entregado' || p.estado === 'Cancelado');

        // Alerta de Tiempo
        const fechaPedido = new Date(p.fecha);
        const hoy = new Date();
        const horasPasadas = (hoy - fechaPedido) / (1000 * 60 * 60);
        let alertaTiempo = "";
        if (!esFinal && horasPasadas > 48) alertaTiempo = `<span class="bg-red-50 text-red-500 border border-red-100 px-1.5 rounded text-[9px] font-black">+48h</span>`;

        // Costo Mensajería
        const costoEnvio = parseFloat(p.costo_mensajeria) || 0;
        const envioDisplay = costoEnvio > 0
            ? `<span class="text-blue-600 font-black bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 ml-1">$${costoEnvio}</span>`
            : `<span class="text-gray-400 font-bold ml-1 text-[9px]">Gratis</span>`;

        // Link de Google Maps para la dirección
        const mapaUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.direccion + ', ' + p.municipio + ', La Habana, Cuba')}`;

        return `
        <tr class="hover:bg-gray-50 dark:hover:bg-gray-900/40 transition-all border-b dark:border-gray-700 bg-white dark:bg-gray-900">

            <!-- COL 1: CLIENTE + TELÉFONO -->
            <td class="p-4 align-top">
                <div class="flex items-center gap-2 mb-1">
                    <span class="bg-slate-800 text-white px-2 py-0.5 rounded text-[9px] font-black tracking-widest">#${escapeDetailText(p.orden_dia || '---')}</span>
                    <span class="text-[9px] text-gray-400 font-bold">${logisticsDateLabel(p.fecha)}</span>
                    ${alertaTiempo}
                </div>

                <div class="mb-1">
                    <span class="text-primary text-xs font-black uppercase block leading-tight">${escapeDetailText(p.cliente ?? '')}</span>
                    <!-- AQUI ESTÁ EL TELÉFONO DEL CLIENTE -->
                    <a href="tel:${escapeDetailText(p.telefono ?? '')}" class="text-[10px] text-slate-500 font-bold hover:text-blue-600 flex items-center gap-1">
                        <span class="material-symbols-outlined text-[10px]">call</span> ${escapeDetailText(p.telefono ?? '')}
                    </a>
                </div>

                <a href="https://wa.me/${String(p.telefono || '').replace(/\D/g,'')}" target="_blank" class="inline-flex items-center gap-1 text-[9px] bg-green-50 text-green-600 border border-green-200 px-2 py-1 rounded hover:bg-green-100 transition-colors font-bold">
                    <i class="fab fa-whatsapp"></i> Chat Cliente
                </a>
            </td>

            <!-- COL 2: DESTINO (MUNICIPIO Y DIRECCIÓN) -->
            <td class="p-4 align-top w-64">
                <div class="flex flex-col h-full justify-start">
                    <span class="text-xs font-black text-slate-700 dark:text-white uppercase mb-1 flex items-center gap-1">
                        <span class="material-symbols-outlined text-sm text-red-400">location_on</span>
                        ${escapeDetailText(p.municipio || '---')}
                    </span>
                    <p class="text-[10px] text-gray-500 leading-snug break-words font-medium bg-gray-50 p-1.5 rounded border border-gray-100 mb-1">
                        ${escapeDetailText(p.direccion ?? '')}
                    </p>
                    <a href="${mapaUrl}" target="_blank" class="text-[9px] text-blue-400 font-bold hover:underline flex items-center gap-1">
                        <span class="material-symbols-outlined text-[10px]">map</span> Ver en Mapa
                    </a>
                </div>
            </td>

            <!-- COL 3: ORIGEN (PROVEEDOR Y PRODUCTO) -->
            <td class="p-4 align-top w-56">
                <div class="flex items-center gap-1 mb-2">
                    <span class="bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded font-black text-[9px] uppercase border border-indigo-100 shadow-sm">
                        ${escapeDetailText(p.proveedor || 'General')}
                    </span>
                </div>
                <p class="text-[10px] text-slate-600 font-bold leading-tight" title="${escapeDetailText(p.producto ?? '')}">
                    ${escapeDetailText(p.producto ?? '')}
                </p>
            </td>

            <!-- COL 4: GESTOR Y HERRAMIENTAS -->
            <td class="p-4 align-top">
                <div class="flex flex-col gap-2">
                    <span class="bg-slate-100 px-2 py-1 rounded text-[9px] font-bold text-slate-600 w-fit">${escapeDetailText(p.gestor ?? '')}</span>
                    ${p.estado === 'Entregado' && Number(p.comision_total) > 0
                        ? `<span class="text-xs font-bold">Comisión ${isCommissionPaid(p) ? 'pagada' : 'por pagar'} · $${Number(p.comision_total).toFixed(2)}</span>` : ''}

                    <!-- Botón Contactar Gestor -->
                    <button data-gestor="${escapeDetailText(p.gestor ?? '')}" onclick="alert('Gestor: ' + this.dataset.gestor)" class="text-[9px] text-gray-400 hover:text-green-500 flex items-center gap-1 font-bold transition-colors">
                        <i class="fab fa-whatsapp"></i> Contactar
                    </button>

                    <!-- Botón Reenviar Vale WhatsApp -->
                    <button onclick="reenviarValeAdmin('${p.id}')" class="flex items-center justify-center gap-1 bg-teal-50 text-teal-700 border border-teal-200 px-2 py-1.5 rounded-lg shadow-sm hover:bg-teal-100 transition-all active:scale-95 group" title="Generar Vale de Pedido en WhatsApp">
                        <span class="material-symbols-outlined text-[14px] group-hover:rotate-180 transition-transform duration-500">receipt_long</span>
                        <span class="text-[9px] font-black uppercase">Generar Vale</span>
                    </button>

                    <!-- === NUEVO BOTÓN: DESCARGAR PDF === -->
                    <button onclick="prepararPDFDesdeHistorial('${p.id}', 'descargar', this)" class="flex items-center justify-center gap-1 bg-red-50 text-red-600 border border-red-200 px-2 py-1.5 rounded-lg shadow-sm hover:bg-red-100 transition-all active:scale-95 group" title="Descargar Documento PDF">
                        <span class="material-symbols-outlined text-[14px] group-hover:scale-110 transition-transform">picture_as_pdf</span>
                        <span class="text-[9px] font-black uppercase">Descargar PDF</span>
                    </button>
                    <!-- === COMPARTIR PDF === -->
                    <button onclick="prepararPDFDesdeHistorial('${p.id}', 'compartir', this)" class="flex items-center justify-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 px-2 py-1.5 rounded-lg shadow-sm hover:bg-red-100 transition-all active:scale-95 group" title="Descargar Documento PDF">
                        <span class="material-symbols-outlined text-[14px] group-hover:scale-110 transition-transform">share</span>
                        <span class="text-[9px] font-black uppercase">Compartir PDF</span>
                    </button>

                </div>
            </td>

            <!-- COL 5: ESTADO LOGÍSTICA (MODIFICADA) -->
            <td class="p-4 text-right align-top">
                <div class="flex flex-col items-end gap-2">
                    ${esFinal ?
                        `<span class="px-3 py-1.5 rounded-lg font-black text-[9px] uppercase ${colorClass} shadow-sm">${escapeDetailText(p.estado ?? '')}</span>` :
                        `<select onchange="updatePedidoStatus('${p.id}', this.value)" class="text-[10px] font-black uppercase rounded-lg border-none ${colorClass} py-1.5 cursor-pointer focus:ring-0 text-center w-32 shadow-sm">
                            <option value="Pendiente" ${p.estado === 'Pendiente' ? 'selected' : ''}>⏳ Pendiente</option>
                            <option value="Recogida Almacén" ${p.estado === 'Recogida Almacén' ? 'selected' : ''}>🏭 En Almacén</option>
                            <option value="Asignado Mensajero" ${p.estado === 'Asignado Mensajero' ? 'selected' : ''}>🏍️ Mensajero</option>
                            <option value="Entregado">✅ Entregado</option>
                            <option value="Cancelado">❌ Cancelado</option>
                        </select>`
                    }
                    ${canRecordReason && p.estado === 'Cancelado' ? `
                        <button type="button" class="text-xs font-bold text-primary dark:text-blue-300 hover:underline py-1"
                            data-order-reason="${escapeDetailText(String(p.id))}" onclick="openSalesHub('reason', this.dataset.orderReason)">
                            Registrar motivo
                        </button>` : ''}

                    <div class="mt-2 w-32">
                        <select onchange="asignarMensajeroPedido('${p.id}', this.value)" class="text-[9px] font-bold uppercase rounded-lg border border-gray-200 bg-white dark:bg-gray-800 text-gray-500 py-1 cursor-pointer focus:ring-0 w-full shadow-sm text-center">
                            <option value="">🚫 Sin Mensajero</option>
                            ${listadoMensajerosAdmin.map(m => `
                                <option value="${m.id}" ${p.mensajero_id === m.id ? 'selected' : ''}>🏍️ ${m.nombre.toUpperCase()}</option>
                            `).join('')}
                        </select>
                    </div>

                    <!-- AQUI ESTÁ EL CAMBIO: Un div contenedor para alinear el precio y el botón -->
                    <div class="flex items-center justify-end gap-1">
                        <!-- Tu badge original de envío -->
                        <div class="flex items-center text-[9px] font-bold text-slate-500 bg-white px-2 py-1 rounded border border-slate-200 shadow-sm">
                            <span class="material-symbols-outlined text-[12px] mr-1 text-slate-400">two_wheeler</span>
                            Pago Envío: ${envioDisplay}
                            ${p.servicio_mensajeria === 'express' ? `<span class="ml-1 font-bold">Exprés · ${Number(p.plazo_mensajeria_minutos)} min estimados</span>` : ''}
                        </div>

                        <!-- EL NUEVO BOTÓN DE LÁPIZ -->
                        <button onclick="openFinanceModal('${p.id}')" class="bg-amber-100 hover:bg-amber-200 text-amber-700 p-1 rounded border border-amber-300 transition-colors shadow-sm flex items-center justify-center" title="Corregir Comisión/Envío">
                            <span class="material-symbols-outlined text-[14px]">edit</span>
                        </button>
                    </div>

                </div>
            </td>
        </tr>`;
    }).join('');
}

// FUNCION PARA LLENAR LOS SELECTS CON DATA REAL
// FUNCION PARA LLENAR LOS SELECTS CON DATA REAL (CORREGIDA PARA NO PERDER EL FILTRO)
function populateLogisticaFilters() {
    const selectProv = document.getElementById('f-proveedor');
    const selectGest = document.getElementById('f-gestor');

    // 1. MEMORIA: Guardar qué estaba seleccionado antes de recargar
    const provActual = selectProv ? selectProv.value : 'TODOS';
    const gestActual = selectGest ? selectGest.value : 'TODOS';

    // 2. Extraer listas únicas de la base de datos
    const proveedores = [...new Set(pedidosRawAdmin.map(p => p.proveedor || 'General'))].sort();
    const gestores = [...new Set(pedidosRawAdmin.map(p => p.gestor).filter(Boolean))].sort();

    // 3. Volver a dibujar las opciones
    selectProv.innerHTML = '<option value="TODOS">Todos los Proveedores</option>' +
                          proveedores.map(p => `<option value="${escapeDetailText(p)}">${escapeDetailText(p)}</option>`).join('');

    selectGest.innerHTML = '<option value="TODOS">Todos los Gestores</option>' +
                          gestores.map(g => `<option value="${escapeDetailText(g)}">${escapeDetailText(g)}</option>`).join('');

    // 4. RESTAURAR: Volver a seleccionar lo que el usuario tenía puesto
    // (Solo si ese proveedor sigue existiendo en la lista, por seguridad)
    if (provActual === 'TODOS' || proveedores.includes(provActual)) {
        selectProv.value = provActual;
    }

    if (gestActual === 'TODOS' || gestores.includes(gestActual)) {
        selectGest.value = gestActual;
    }
}

function resetLogisticaFilters() {
    document.getElementById('f-desde').value = "";
    document.getElementById('f-hasta').value = "";
    document.getElementById('f-proveedor').value = "TODOS";
    document.getElementById('f-gestor').value = "TODOS";
    document.getElementById('search-logistica').value = "";
    document.getElementById('f-municipio').value = "TODOS";
    if (currentStatusFilter !== 'TODOS') filterLogisticaByStatus('TODOS', document.querySelector('#filter-buttons-container .btn-filter'));
    loadLogisticsDates();
}

function renderAdminCortes() {
    const container = document.getElementById('list-admin-cortes');
    if (!container || !recentAdminOrders) return;

    const searchTerm = (document.getElementById('search-gestor-pago')?.value || "").toLowerCase();

    // --- CORRECCIÓN AQUÍ ---
    // Antes buscaba 'input-tasa-cup', ahora busca 'daily-rate'
    const tasaInput = document.getElementById('daily-rate');
    const tasa = tasaInput ? parseFloat(tasaInput.value) : 450;
    // -----------------------

    // Filtramos solo los pedidos entregados que deben comisión
    const deuda = recentAdminOrders.filter(p =>
        p.estado === 'Entregado'
        && String(p.pago_gestor || '').toLowerCase() !== 'pagado'
        && p.gestor !== 'Venta Directa');

    // Agrupar por gestor
    const porGestor = deuda.reduce((acc, p) => {
        const gName = p.gestor || "Venta Directa";
        if (!acc[gName]) acc[gName] = { usd: 0, count: 0, ids: [] };
        acc[gName].usd += Number(p.comision_total || 0);
        acc[gName].count++;
        acc[gName].ids.push(p.id);
        return acc;
    }, {});

    // Filtramos para que NO aparezca "Venta Directa" y respetamos el buscador
    const entries = Object.entries(porGestor).filter(([name]) => {
        const noEsVentaDirecta = name !== "Venta Directa";
        const coincideBuscador = name.toLowerCase().includes(searchTerm);
        return noEsVentaDirecta && coincideBuscador;
    });

    if (entries.length === 0) {
        container.innerHTML = `<tr><td colspan="5" class="p-10 text-center text-gray-400 font-bold uppercase text-xs">Todo al día. No hay comisiones pendientes de pago.</td></tr>`;
        return;
    }

    container.innerHTML = entries.map(([name, data]) => `
        <tr class="hover:bg-gray-50 dark:hover:bg-gray-900/40 transition-all border-b dark:border-gray-700 bg-white dark:bg-gray-900">
            <td class="p-4 font-black text-primary uppercase italic text-xs">${name}</td>
            <td class="p-4 font-bold text-gray-400 text-xs">${data.count} ventas</td>
            <td class="p-4 font-black text-sm">$${data.usd.toFixed(2)}</td>

            <!-- Aquí usamos la tasa corregida -->
            <td class="p-4 font-black text-emerald-500 text-sm italic">${(data.usd * tasa).toLocaleString()} CUP</td>

            <td class="p-4 text-right">
                <button onclick="liquidarComisiones('${data.ids.join(',')}')" class="bg-gray-900 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase hover:bg-black transition-colors shadow-lg shadow-gray-900/20">
                    Liquidar (Pagar)
                </button>
            </td>
        </tr>
    `).join('');
}

async function liquidarComisiones(idsStr) {
    if (!confirm("¿Ya pagaste estas comisiones?")) return;
    await supabaseClient.from('pedidos').update({ pago_gestor: 'Pagado' }).in('id', idsStr.split(','));
    loadAdminData();
}

async function updatePedidoStatus(id, nuevoEstado) {
    const {error}=await supabaseClient.from('pedidos').update({ estado: nuevoEstado }).eq('id', id);
    if(error){alert('No se pudo cambiar el estado. Revisa el pedido.');return;}
    loadAdminData();
}

function openSalesHub(page,order){
    import('./sales-hub.mjs?v=20261222-academia4').then(m=>m.open(page,order)).catch(()=>alert('No se pudieron abrir las herramientas. Comprueba la conexión.'));
}

// PEGA ESTA FUNCIÓN CORREGIDA
function renderAdminInventario(productosArg) {
    // 1. Lógica Híbrida: Usa el argumento si existe, sino usa la variable global, sino array vacío
    const listaProductos = productosArg || inventoryRawAdmin || [];

    const container = document.getElementById('list-admin-inventario');

    // Si no existe el buscador, asumimos vacío
    const searchInput = document.getElementById('search-inventario');
    const searchVal = searchInput ? searchInput.value.toLowerCase() : "";

    // Capturar el valor seleccionado en el filtro de proveedor (id: filter-inventario-proveedor)
    const selectProv = document.getElementById('filter-inventario-proveedor');
    const selectedProv = selectProv ? selectProv.value : 'TODOS';

    if (!container) return;

    // 2. Filtrar por búsqueda y por proveedor seleccionado
    const filtered = listaProductos.filter(p => {
        // Generar SKU Virtual visual
        const skuVirtual = (p.categoria ? p.categoria.substring(0,3).toUpperCase() : "GEN") + "-" + p.id.substring(0,4).toUpperCase();

        // Coincidencia con la barra de búsqueda
        const matchSearch = p.nombre.toLowerCase().includes(searchVal) ||
                            (p.categoria || "").toLowerCase().includes(searchVal) ||
                            skuVirtual.toLowerCase().includes(searchVal);

        // Coincidencia con el proveedor (se asume 'General' si p.proveedor está vacío)
        const matchProv = selectedProv === 'TODOS' || (p.proveedor || 'General') === selectedProv;

        return matchSearch && matchProv;
    });

    if (filtered.length === 0) {
        container.innerHTML = `<div class="col-span-full py-20 text-center text-gray-400 font-bold uppercase text-xs italic">No hay productos cargados o no coinciden con la búsqueda.</div>`;
        return;
    }

    container.innerHTML = filtered.map(p => {
        const skuDisplay = (p.categoria ? p.categoria.substring(0,3).toUpperCase() : "GEN") + "-" + p.id.substring(0,4).toUpperCase();

        return `
        <div class="bg-white dark:bg-gray-800 p-4 rounded-3xl border shadow-sm flex flex-col justify-between h-full text-left group hover:border-primary/30 transition-all relative">
            <span class="absolute top-4 right-4 text-[9px] font-mono text-gray-300">#${skuDisplay}</span>
            <div>
                ${window.PTHProductImages.thumbnail(fixDriveUrl(p.thumbnail),'w-full h-32 object-contain mb-4 bg-gray-50 dark:bg-gray-900 rounded-2xl p-2')}
                <h6 class="text-[10px] font-black leading-tight mb-1 uppercase text-gray-700 dark:text-gray-200 line-clamp-2 h-8">${p.nombre}</h6>
                <div class="flex justify-between items-end mb-4">
                    <p class="text-primary font-black text-sm">$${p.precio}</p>
                    <p class="text-[9px] text-gray-400 font-bold uppercase">${p.categoria || 'Varios'}</p>
                </div>
            </div>

            <div class="flex gap-2">
                <button onclick="toggleStockAdmin('${p.id}', '${p.disponible}')"
                    class="flex-1 py-2 rounded-xl text-[9px] font-black uppercase transition-all ${p.disponible === 'SI' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}">
                    ${p.disponible === 'SI' ? 'En Stock' : 'Agotado'}
                </button>
                <button onclick="editProduct('${p.id}')" class="p-2 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-primary hover:text-white transition-all shadow-sm">
                    <span class="material-symbols-outlined text-sm">edit</span>
                </button>
            </div>
        </div>
    `; }).join('');
    window.PTHMiniPhotos?.watch(container);
}

async function toggleStockAdmin(id, actual) {
    await supabaseClient.from('productos').update({ disponible: actual === 'SI' ? 'NO' : 'SI' }).eq('id', id);

    // Forzar actualización de versión para todos los gestores en la nube
    await supabaseClient
        .from('control_sistema')
        .upsert([{ clave: 'ultimo_cambio_productos', valor: new Date().toISOString() }]);

    window.PTHSecureData.clearCaches();
    localStorage.removeItem('pth_catalogo_cache_time');
    loadAdminData();
}

function renderAnaliticaVistas(vistas) {
    const counts = vistas.reduce((acc, v) => { acc[v.nombre_producto] = (acc[v.nombre_producto] || 0) + 1; return acc; }, {});
    const sorted = Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, 5);
    document.getElementById('list-analitica-vistas').innerHTML = sorted.map(([name, count]) => `
        <div class="flex justify-between items-center text-[11px] font-bold uppercase italic text-gray-500">
            <p class="truncate pr-4">${name}</p>
            <p class="text-primary">${count} clics</p>
        </div>
    `).join('');
}

function renderAnaliticaGestores(pedidos) {
    const counts = pedidos.filter(p => p.estado === 'Entregado').reduce((acc, p) => { acc[p.gestor] = (acc[p.gestor] || 0) + 1; return acc; }, {});
    const sorted = Object.entries(counts).sort((a,b) => b[1] - a[1]);
    document.getElementById('list-analitica-gestores').innerHTML = sorted.map(([name, count]) => `
        <div class="flex justify-between items-center text-[11px] font-bold uppercase italic text-gray-500">
            <p>${name}</p>
            <p class="text-primary">${count} ventas</p>
        </div>
    `).join('');
}

async function loadTrafficAnalytics() {
    // Definimos los últimos 30 días
    const hace30Dias = new Date();
    hace30Dias.setDate(hace30Dias.getDate() - 30);

    // 1. Buscamos TODOS los clics rompiendo el límite de 1000
    const { data: analytics, error } = await supabaseClient
        .from('link_analytics')
        .select('agent_name')
        .gte('timestamp', hace30Dias.toISOString())
        .limit(50000); // Límite masivo

    if (error || !analytics) {
        console.error("Error cargando el tráfico:", error);
        return;
    }

    const puntosGestor = {};

    // 2. Contamos uno por uno
    analytics.forEach(row => {
        const nombre = row.agent_name;
        // Ignoramos si está vacío o si es tráfico "Directo" (sin gestor)
        if (nombre && nombre !== 'Directo' && nombre !== 'Venta Directa') {
            puntosGestor[nombre] = (puntosGestor[nombre] || 0) + 1;
        }
    });

    // 3. Convertimos los datos en una lista y los ordenamos (El que tiene más clics va primero)
    const rankingOrdenado = Object.entries(puntosGestor).sort((a, b) => b[1] - a[1]);

    // 4. RENDERIZADO
    const contenedorHTML = document.getElementById('list-trafico-gestores');

    if (contenedorHTML) {
        contenedorHTML.innerHTML = rankingOrdenado.map(([nombre, clics], index) => {
            const nombreCorto = nombre.split(' ')[0].toUpperCase();
            const nombreCensurado = nombreCorto.substring(0, 5) + "***";

            return `
            <div class="flex justify-between items-center text-sm border-b border-gray-800 pb-4 pt-4">
                <div class="flex items-center gap-4">
                    <span class="text-gray-500 font-bold">#${index + 1}</span>
                    <span class="font-black text-white tracking-widest">${nombreCensurado}</span>
                </div>
                <div class="flex items-baseline gap-1">
                    <span class="text-xl font-black text-white">${clics}</span>
                    <span class="text-[10px] text-gray-500 font-bold">CLICS</span>
                </div>
            </div>`;
        }).join('');
    }
}

function changeAdminTab(tab) {
    if (tab !== 'activacion') window.PTHAdminActivation?.close();
    if (tab !== 'trafico' && typeof stopTrafficDashboard === 'function') stopTrafficDashboard();
    // Load the existing private reviewer only on demand. Unmount on leaving so
    // hidden tabs never retain report text/screenshots or an active review form.
    const feedbackHost = document.getElementById('admin-feedback-content');
    if (feedbackHost && tab !== 'feedback') feedbackHost.replaceChildren();
    if (feedbackHost && tab === 'feedback' && !feedbackHost.firstChild) {
        const frame = document.createElement('iframe');
        frame.title = 'Revisión privada de problemas y mejoras';
        frame.src = 'feedback.html?view=review';
        frame.referrerPolicy = 'no-referrer';
        frame.style.cssText = 'display:block;width:100%;height:78vh;min-height:580px;border:0;border-radius:20px;background:#f4f7fb';
        feedbackHost.append(frame);
    }
    // 1. Ocultar todos los contenedores de pestañas admin
    document.querySelectorAll('.tab-cnt').forEach(cnt => {
        cnt.classList.add('hidden');
    });

    // 2. Mostrar el contenedor específico
    const target = document.getElementById('cnt-' + tab);
    if (target) {
        target.classList.remove('hidden');
        if (tab === 'activacion') openAdminActivation();
        if (tab === 'mensajeria') renderAdminMensajeria();
        if (tab === 'subgestores') {
            window.PTHAssets.load('subgestorReview').then(() => {
                if (!target.classList.contains('hidden')) return window.PTHSubgestorReview.open();
            }).catch(() => {
                document.getElementById('admin-subgestor-review').textContent = 'No se pudo cargar la revisión. Vuelve a abrir la pestaña para reintentar.';
            });
        }

        // --- NUEVO: Si entramos a tráfico, cargamos las gráficas ---
        // El 'typeof' evita errores si aún no has cargado el archivo admin-stats.js
        if (tab === 'trafico') {
            window.PTHAssets.load('traffic').then(() => {
                if (!target.classList.contains('hidden')) initTrafficDashboard();
            }).catch(() => { target.textContent = 'No se pudo cargar esta herramienta. Vuelve a abrir la pestaña para reintentar.'; });
        }
        // -----------------------------------------------------------
    } else {
        console.error("No se encontró el contenedor: cnt-" + tab);
    }

    // 3. Actualizar los estilos de los botones
    document.querySelectorAll('.btn-tab-admin').forEach(btn => {
        btn.classList.remove('active', 'bg-primary', 'text-white');
        btn.setAttribute('aria-pressed', 'false');
    });

    // 4. Resaltar el botón presionado
    const activeBtn = document.getElementById('tab-' + tab);
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.setAttribute('aria-pressed', 'true');
    }
}

// Registro de estadísticas
async function registrarVistaAnalitica(p) {
    await supabaseClient.from('metricas_vistas').insert([{ producto_id: p.id, nombre_producto: p.nombre }]);
}
// Función para saltar del panel de gestores al panel de administración maestro
// CORRECCIÓN: Función para saltar desde el modal de gestores

function openAdminMasterFromGestor() {
    const passInput = document.getElementById('master-pass').value;

    // Verificamos si la clave escrita en el recuadro es la del dueño
    if (passInput === ADMIN_SECRET_KEY) {
        closeGestorGen(); // Cerramos el modal

        // Ejecutamos la apertura directamente sin volver a preguntar
        document.getElementById('sec-catalogo').style.display = 'none';
        document.getElementById('sec-dashboard').classList.add('hidden');
        document.getElementById('admin-nav').classList.add('hidden');
        document.getElementById('sec-admin-master').classList.remove('hidden');
        loadAdminData();
    } else {
        alert("Para acceder aquí, escribe la Clave de Dueño en el campo 'Código Maestro'.");
    }
}

// --- FUNCIONES PARA EL FORMULARIO DE PRODUCTOS ---
let productSaveInFlight = false;

function openModalProd() {
    window.pthPendingProductEdit = null;
    if (typeof prepareProductEditor === "function") void prepareProductEditor();
    if (productSaveInFlight) return alert("⏳ Espera a que termine el guardado del producto.");
        updateFormCategories(); // <--- AGREGAR ESTA LÍNEA AQUÍ
        updateFormProviders();

    // 1. Limpiar el ID de edición (para que sepa que es uno NUEVO)
    const idEdit = document.getElementById('p-id-edit');
    if(idEdit) idEdit.value = "";
    document.getElementById('p-disponible').value = "SI";
    const inactiveControl = document.getElementById('p-create-inactive-control');
    if (inactiveControl) inactiveControl.classList.remove('hidden');
    const inactiveCheckbox = document.getElementById('p-create-inactive');
    if (inactiveCheckbox) inactiveCheckbox.checked = false;

    // 2. Resetear todos los inputs del formulario (nombres, precios, etc)
    const form = document.getElementById('form-nuevo-prod');
    if(form) form.reset();

    // 3. Preparar el editor cada vez que se crea un producto. Si Quill no
    // está disponible, se activa el modo básico para que siga siendo escribible.
    quill = ProductDescriptionEditorApi.resetProductDescriptionEditor({
        QuillCtor: window.Quill,
        currentEditor: quill
    });

    // 4. Limpiar las 4 imágenes (Rutas, Previsualizaciones e Iconos)
    for (let i = 0; i < 4; i++) {
        const pathInput = document.getElementById(`img-path-${i}`);
        const previewImg = document.getElementById(`prev-${i}`);
        const iconSpan = document.getElementById(`icon-${i}`);

        if(pathInput) pathInput.value = "";
        if(previewImg) {
            previewImg.src = "";
            previewImg.classList.add('hidden');
        }
        if(iconSpan) {
            iconSpan.classList.remove('hidden');
            iconSpan.innerText = "add_a_photo";
        }
    }

    // LIMPIEZA EXPRESA DE MENSAJERÍA
    const inputMensajeria = document.getElementById('p-mensajeria');
    if (inputMensajeria) inputMensajeria.value = "";

    // 👇 AÑADIR ESTO:
    const inputTamano = document.getElementById('p-tamano-envio');
    if (inputTamano) inputTamano.value = "Pequeño";

    // 5. Asegurar que el botón diga "Guardar Cambios" y no "Actualizar"
    const btnSave = document.getElementById('btn-save-prod');
    if(btnSave) {
        btnSave.disabled = false;
        btnSave.innerText = "Guardar Cambios";
    }

    // 6. Mostrar el modal
    const modal = document.getElementById('modal-producto');
    if(modal) modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeModalProd(afterSave = false) {
    window.pthPendingProductEdit = null;
    if (productSaveInFlight && !afterSave) return alert("⏳ Espera a que termine el guardado del producto.");
    document.getElementById('modal-producto').classList.add('hidden');
    document.body.style.overflow = 'auto';
}

// --- FUNCIÓN PARA PROCESAR Y SUBIR IMAGEN ---
async function handleImageUpload(input) {
    const file = input.files[0];
    if (!file) return;

    const msg = document.getElementById('upload-msg');
    const btn = document.getElementById('btn-upload');

    msg.innerText = "⏳ Optimizando y subiendo imagen...";
    btn.disabled = true;

    try {
        // 1. Comprimir imagen para ahorrar datos en Cuba
        const compressedBlob = await compressImage(file, 800, 800);

        // 2. Crear un nombre limpio para Supabase
        const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
        const fileName = `${Date.now()}_${cleanName}`;

        // 3. Subir al Storage
        const { data, error } = await supabaseClient.storage
            .from('productos')
            .upload(fileName, compressedBlob);

        if (error) throw error;

        // 4. GUARDAR EL NOMBRE EN EL CAMPO OCULTO (Paso Vital)
        document.getElementById('p-img-name').value = fileName;

        msg.innerHTML = `✅ Foto lista para guardar`;
        btn.innerText = "Imagen Vinculada";
        btn.style.borderColor = "#33ccc4";

    } catch (e) {
        console.error(e);
        alert("Error al procesar la imagen: " + e.message);
        msg.innerText = "❌ Error en la subida";
        btn.disabled = false;
    }
}

function normalizeCommercialPhone(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (!/^\d{8,15}$/.test(digits)) return '';
    return digits.length === 8 ? '53' + digits : digits;
}

function getAgentPhone() {
    let rawNum = "";

    // 1. Intentar sacar el teléfono de la sesión activa
    if (window.currentUserData && window.currentUserData.telefono) {
        rawNum = window.currentUserData.telefono;
    } else {
        // 2. Intentar sacar el teléfono de la URL si no hay sesión
        const params = new URLSearchParams(window.location.search);
        rawNum = params.get('contact') || params.get('tel') || "";
    }

    // Si no hay número en ningún lado, devolver el del dueño
    if (!rawNum) return '5356071095';

    // LIMPIEZA Y FORMATO CUBA
    return normalizeCommercialPhone(rawNum);
}

// --- GUARDAR EL PRODUCTO COMPLETO EN LA TABLA ---
// --- GUARDAR PRODUCTO CON VERIFICACIÓN INTELIGENTE (FUZZY MATCH) ---
document.getElementById('form-nuevo-prod').addEventListener('submit', async function(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-save-prod');
    if (productSaveInFlight || btn.disabled) return;
    productSaveInFlight = true;
    const form = document.getElementById('form-nuevo-prod');
    const previousInert = form.inert;
    form.inert = true;
    btn.disabled = true;
    btn.innerText = "GUARDANDO...";
    let editId = '';
    let guardado = false;

    try {
        const nombreInput = document.getElementById('p-nombre').value.trim();
        const categoriaInput = document.getElementById('p-categoria').value;
        editId = document.getElementById('p-id-edit').value;
        const fichaPdfInput = document.getElementById('p-ficha-pdf');
        const fichaPdfOriginal = fichaPdfInput?.value.trim() || '';
        const fichaPdfUrl = normalizeTechnicalSheetUrl(fichaPdfOriginal);

        if (fichaPdfOriginal && !fichaPdfUrl) {
            alert("❌ La ficha técnica debe tener un enlace HTTPS válido que termine en .pdf.");
            fichaPdfInput?.focus();
            return;
        }
        if (fichaPdfInput && fichaPdfUrl) fichaPdfInput.value = fichaPdfUrl;

        // Validar antes de consultar: no gastar una petición si falta la foto.
        const uploadedImage = document.getElementById('p-img-name');
        const imgName = cleanGithubImageName(uploadedImage?.value);
        if (uploadedImage) uploadedImage.value = imgName;
        const imageNames = [0, 1, 2, 3].map(i => {
            const input = document.getElementById(`img-path-${i}`);
            input.value = cleanGithubImageName(input.value);
            return input.value;
        });
        const tieneFoto = imageNames.some(Boolean);
        if (!editId && !tieneFoto && !imgName) {
            alert("❌ Error: Debes subir al menos una foto.");
            return;
        }

        // Capturar un solo borrador antes de la primera consulta asíncrona.
        const datos = {
            nombre: nombreInput,
            precio: parseFloat(document.getElementById('p-precio').value),
            comision: parseFloat(document.getElementById('p-comision').value) || 0,
            categoria: categoriaInput,
            descripcion: ProductDescriptionEditorApi.readProductDescription({ editor: quill }),

            thumbnail: imageNames[0] || imgName,
            image1: imageNames[1],
            image2: imageNames[2],
            image3: imageNames[3],

            ficha_pdf: fichaPdfUrl || null,
            ficha_pdf_nombre: fichaPdfUrl
                ? (document.getElementById('p-ficha-pdf-nombre')?.value.trim() || 'Ficha técnica')
                : null,
            ficha_pdf_idioma: fichaPdfUrl
                ? (document.getElementById('p-ficha-pdf-idioma')?.value || 'ES')
                : null,

            mensajeria: document.getElementById('p-mensajeria') ? document.getElementById('p-mensajeria').value : "",
            tamaño_envio: document.getElementById('p-tamano-envio').value,
            disponible: ProductAvailabilityFormApi.getProductAvailability({
                isEditing: Boolean(editId),
                currentValue: document.getElementById('p-disponible').value,
                saveInactive: document.getElementById('p-create-inactive')?.checked
            }),
            proveedor: document.getElementById('p-proveedor').value || 'General',
            precio_flexible: document.getElementById('p-flexible').value || 'NO',
            garantia: document.getElementById('p-garantia').value.trim(),
            pagos: 'USD, CUP, Zelle'
        };

        if (datos.disponible === 'SI' && !datos.garantia) {
            alert('Indica el plazo de garantía o escribe «Sin garantía» antes de publicar.');
            document.getElementById('p-garantia').focus();
            return;
        }

        // ============================================================
        // 1. DETECTOR DE DUPLICADOS INTELIGENTE (Solo si es NUEVO)
        // ============================================================
        if (!editId) {
            // A. Limpiamos el nombre para sacar palabras clave importantes
            // Quitamos palabras comunes que la IA pone siempre (Smart, TV, de, el, con...)
            const palabrasIgnoradas = ['de', 'el', 'la', 'con', 'para', 'en', 'y', 'un', 'una', 'smart', 'nuevo', 'oferta'];

            // Separamos el nombre en palabras, filtramos las cortas (<3 letras) y las ignoradas
            const palabrasClave = nombreInput.toLowerCase()
                .split(/[\s\-\/\(\)]+/) // Separar por espacios o guiones
                .filter(w => w.length > 2 && !palabrasIgnoradas.includes(w));

            const keywords = palabrasClave.slice(0, 3);

            if (keywords.length > 0) {
                // Filtros compatibles con el gateway seguro, en cualquier orden.
                // Limitar DESPUÉS de filtrar la categoría evita ocultar coincidencias.
                let consulta = supabaseClient
                    .from('productos')
                    .select('nombre, precio, categoria')
                    .eq('categoria', categoriaInput);
                for (const palabra of keywords) {
                    const literal = palabra.replace(/[\\%_]/g, '\\$&');
                    consulta = consulta.ilike('nombre', `%${literal}%`);
                }
                const { data: similares, error: errCheck } = await consulta.limit(3);
                if (errCheck) throw errCheck;

                // C. Si encuentra coincidencias, ALERTA al administrador
                if (similares && similares.length > 0) {
                    // Filtramos para asegurar que sean de la misma categoría (para evitar falsos positivos)
                    const duplicadoReal = similares.find(p => p.categoria === categoriaInput);

                    if (duplicadoReal) {
                        const confirmar = confirm(
                            `⛔ POSIBLE DUPLICADO DETECTADO\n\n` +
                            `Tú intentas subir: "${nombreInput}"\n\n` +
                            `Pero ya existe en base de datos:\n` +
                            `👉 "${duplicadoReal.nombre}" ($${duplicadoReal.precio})\n\n` +
                            `¿Es el mismo equipo que subió otro admin?\n` +
                            `[Aceptar] = Cancelar subida (No duplicar)\n` +
                            `[Cancelar] = Subir de todas formas (Es diferente)`
                        );

                        if (confirmar) {
                            return; // Detiene el proceso, no guarda nada.
                        }
                    }
                }
            }
        }
        // ============================================================

        const operacion = editId
            ? supabaseClient.from('productos').update(datos).eq('id', editId)
            : supabaseClient.from('productos').insert([datos]);
        const { error } = await operacion;
        if (error) throw error;

        guardado = true;
        // El guardado ya se confirmó. Cerrar evita reenviar si falla el refresco.
        closeModalProd(true);
        window.PTHSecureData.clearCaches();
        localStorage.removeItem('pth_catalogo_cache_time');
        const { error: errorVersion } = await supabaseClient
            .from('control_sistema')
            .upsert([{ clave: 'ultimo_cambio_productos', valor: new Date().toISOString() }]);
        if (errorVersion) throw errorVersion;
        if (typeof loadAdminData === 'function') await loadAdminData();
        alert("✅ ¡Guardado correctamente!");
    } catch (error) {
        console.error(guardado ? "Error actualizando catálogo:" : "Error guardando producto:", error);
        if (guardado) {
            alert("✅ El producto quedó guardado, pero no se pudo actualizar el catálogo. Actualiza la página; no vuelvas a crear el producto.");
        } else {
            alert(`❌ No se pudo ${editId ? 'actualizar' : 'guardar'} el producto.\n\n${error?.message || 'Error inesperado.'}\n\nSe conserva lo escrito en este formulario.`);
        }
    } finally {
        productSaveInFlight = false;
        form.inert = previousInert;
        btn.disabled = false;
        btn.innerText = editId ? "Actualizar Producto" : "Guardar Cambios";
    }
});


// Función mágica de compresión
function compressImage(file, maxWidth, maxHeight) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > maxWidth) { height *= maxWidth / width; width = maxWidth; }
                } else {
                    if (height > maxHeight) { width *= maxHeight / height; height = maxHeight; }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Convertir a Blob (JPEG con calidad 0.7 es super ligero)
                canvas.toBlob((blob) => { resolve(blob); }, 'image/jpeg', 0.7);
            };
        };
    });
}

// --- FUNCIÓN UNIVERSAL PARA EXPORTAR A EXCEL ---
async function exportToExcel(tableId, fileName) {
    if (window.PTHAssets && !await window.PTHAssets.ensure('xlsx')) return;
    const table = document.getElementById(tableId);
    if (!table) return alert("No hay datos para exportar");

    // Creamos una hoja de trabajo a partir de la tabla HTML
    const wb = XLSX.utils.table_to_book(table, { sheet: "Reporte" });

    // Generamos el archivo y lo descargamos
    // Le añade la fecha de hoy al nombre para que no se confundan los archivos
    const fecha = new Date().toLocaleDateString().replace(/\//g, '-');
    XLSX.writeFile(wb, `${fileName}_${fecha}.xlsx`);
}


// 2. Subida de imágenes mejorada (para los 4 espacios)
async function handlePowerUpload(input, index) {
    const file = input.files[0];
    if (!file) return;

    const icon = document.getElementById(`icon-${index}`);
    const prev = document.getElementById(`prev-${index}`);
    icon.innerText = "sync"; // Icono de cargando

    try {
        const compressedBlob = await compressImage(file, 800, 800);
        const fileName = `${Date.now()}_${index}_${file.name.replace(/[^a-zA-Z0-9]/g, '_')}.jpg`;

        const { error } = await supabaseClient.storage.from('productos').upload(fileName, compressedBlob);
        if (error) throw error;

        // Mostrar previsualización
        document.getElementById(`img-path-${index}`).value = fileName;
        prev.src = URL.createObjectURL(compressedBlob);
        prev.classList.remove('hidden');
        icon.classList.add('hidden');
    } catch (e) {
        alert("Error al subir foto " + (index + 1));
        icon.innerText = "add_a_photo";
    }
}

// Función para borrar una foto específica
function clearImageSlot(event, index) {
    // IMPORTANTE: Evita que el clic se propague al div padre (que abriría el selector de archivos)
    event.stopPropagation();

    if (confirm("¿Quieres quitar esta foto?")) {
        // 1. Limpiar el valor del input oculto (el que se guarda en la base de datos)
        document.getElementById(`img-path-${index}`).value = "";

        // 2. Ocultar la imagen de previsualización
        const prev = document.getElementById(`prev-${index}`);
        prev.src = "";
        prev.classList.add('hidden');

        // 3. Mostrar de nuevo el icono de "Añadir foto"
        const icon = document.getElementById(`icon-${index}`);
        icon.classList.remove('hidden');
        icon.innerText = "add_a_photo";

        // 4. Resetear el input file por si quieres subir la misma foto después
        document.getElementById(`file-${index}`).value = "";
    }
}

// 3. Función para EDITAR producto (Cargar datos en el modal)
// 3. Función para EDITAR producto (CORREGIDA)
    function editProduct(id) {
    if (typeof prepareProductEditor === "function") void prepareProductEditor();
        if (productSaveInFlight) return alert("⏳ Espera a que termine el guardado del producto.");
        // 1. Buscar el producto en la lista de Inventario (Admin) O en la de Catálogo
        // Esto asegura que funcione donde sea que estés
        const p = (typeof inventoryRawAdmin !== 'undefined' ? inventoryRawAdmin.find(prod => prod.id === id) : null)
                  || productosRaw.find(prod => prod.id === id);

        if (!p) return alert("Error: No se encuentra la información del producto.");
        if (!Object.prototype.hasOwnProperty.call(p, 'descripcion')) {
            const requestedId = id;
            window.pthPendingProductEdit = requestedId;
            return ensureProductDescriptions([p]).then(() => {
                if (window.pthPendingProductEdit === requestedId) editProduct(requestedId);
            }).catch(error => alert(error.message));
        }
        window.pthPendingProductEdit = null;
        updateFormProviders(); // <-- Poblamos el select antes de asignarle el valor

        // Llenamos los campos.
    // USAR || "" es vital para que si en la DB está vacío, el formulario se limpie
    const inputs = {
        'p-id-edit': p.id,
        'p-nombre': p.nombre,
        'p-precio': p.precio,
        'p-comision': p.comision,
        'p-categoria': p.categoria,
        'p-garantia': p.garantia,
        'p-proveedor': p.proveedor ? p.proveedor.trim() : 'General', // <-- Saneamos con .trim()
        'p-flexible': p.precio_flexible || 'NO',
        'p-mensajeria': p.mensajeria || "",
        'p-ficha-pdf': p.ficha_pdf || "",
        'p-ficha-pdf-nombre': p.ficha_pdf_nombre || "Ficha técnica",
        'p-ficha-pdf-idioma': p.ficha_pdf_idioma || "ES",
        'p-disponible': p.disponible || "SI",
        'p-tamano-envio': p.tamaño_envio || "Pequeño"
    };

    for (const [key, value] of Object.entries(inputs)) {
        const el = document.getElementById(key);
        if(el) el.value = value;
    }

    const inactiveControl = document.getElementById('p-create-inactive-control');
    if (inactiveControl) inactiveControl.classList.add('hidden');
    const inactiveCheckbox = document.getElementById('p-create-inactive');
    if (inactiveCheckbox) inactiveCheckbox.checked = false;

        // 3. Cambiar texto del botón
        const btnSave = document.getElementById('btn-save-prod');
        if(btnSave) {
            btnSave.disabled = false;
            btnSave.innerText = "Actualizar Producto";
        }

        // 4. Cargar Descripción en el Editor Quill
        quill = ProductDescriptionEditorApi.ensureProductDescriptionEditor({ QuillCtor: window.Quill, currentEditor: quill });
        ProductDescriptionEditorApi.writeProductDescription(p.descripcion || '', { editor: quill });

        // 5. Cargar Fotos (Modo GitHub Texto)
        const fotos = [p.thumbnail, p.image1, p.image2, p.image3];
        fotos.forEach((foto, i) => {
            const input = document.getElementById(`img-path-${i}`);

            // Limpiamos la URL completa para dejar solo el nombre del archivo
            // Esto es para que en el input se vea "lavadora.jpg" y no "https://raw..."
            let nombreArchivo = "";
            if (foto) {
                nombreArchivo = foto.split('/').pop(); // Toma lo último después del /
                nombreArchivo = nombreArchivo.split('?')[0]; // Quita tokens si los hay
            }

            if (input) {
                input.value = nombreArchivo;
                // Disparamos la previsualización manualmente
                previewGithubImage(i);
            }
        });

        // 6. Mostrar Modal
        document.getElementById('modal-producto').classList.remove('hidden');
        document.getElementById('modal-producto').scrollTop = 0;
        document.body.style.overflow = 'hidden';
    }



// --- 3. HERRAMIENTAS DE MARKETING (DESCARGAR Y COPIAR) ---

    // Función mejorada para forzar la descarga de la imagen
    async function downloadProductImage() {
        if(!selectedProduct) return;

        const btn = event.currentTarget;
        const originalText = btn.innerHTML;
        btn.innerHTML = `<span class="loader w-4 h-4 border-2 border-primary"></span>`; // Spinner pequeño

        try {
            const url = fixDriveUrl(selectedProduct.thumbnail);

            // 1. Obtenemos la imagen como un "blob" (archivo crudo)
            const response = await fetch(url);
            const blob = await response.blob();

            // 2. Creamos un enlace temporal en memoria
            const blobUrl = window.URL.createObjectURL(blob);

            // 3. Forzamos la descarga
            const link = document.createElement('a');
            link.href = blobUrl;
            // Limpiamos el nombre del archivo para que se guarde bonito
            const cleanName = selectedProduct.nombre.replace(/[^a-z0-9]/gi, '_').toLowerCase();
            link.download = `foto_${cleanName}.jpg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            // 4. Limpiamos memoria
            window.URL.revokeObjectURL(blobUrl);

            btn.innerHTML = originalText;
        } catch (error) {
            console.error(error);
            alert("No se pudo descargar la imagen directamente. Intenta mantener presionado sobre la foto.");
            btn.innerHTML = originalText;
        }
    }

// --- SERVICIO CENTRAL DE ENLACES CORTOS ---
// No long/opaque fallback: the action can be retried without sharing a bad URL.
async function getOrGenerateShortLink(gestor, longLink) {
    if (!window.PTHShortLinks) throw Error('Recarga la web para preparar el enlace corto.');
    const target = window.PTHShortLinks.target(longLink);
    const ref = target.searchParams.get('ref') || target.searchParams.get('gestor');
    if (ref && !window.PTHAffiliate.uuid(ref)) {
        const hierarchy = await resolveSalesHierarchy(ref);
        if (!hierarchy?.agent?.id) throw Error('No se pudo comprobar el comercial del enlace. Vuelve a intentarlo.');
        return window.PTHShortLinks.shorten(window.PTHAffiliate.link(target, hierarchy.agent), {
            gestor: hierarchy.agent.nombre, expectedRef: hierarchy.agent.id
        });
    }
    return window.PTHShortLinks.shorten(target.href, {
        gestor: String(gestor || 'ParaTuHogar'), expectedRef: window.PTHAffiliate.uuid(ref) ? ref : ''
    });
}

    // Función para copiar texto de venta profesional con enlace de afiliado
 async function copySmartOffer(btnElement) {
    if(!selectedProduct) return;
    if(isGestorCatalogMode()) return copyProductOffer(selectedProduct.nombre,btnElement);
    trackSpy('COPIO_OFERTA', selectedProduct.nombre);

    const gestor = window.gestorName || 'Ventas';
    const miTelefono = getAgentPhone(); // Usamos tu función inteligente

    // La atribución viaja dentro del destino almacenado, pero el cliente solo ve ?s=.
    const permanentUrl = new URL(getPermanentProductUrl(selectedProduct, true));
    permanentUrl.searchParams.set('ref', gestor);
    permanentUrl.searchParams.set('contact', String(miTelefono || '').replace(/\D/g, ''));
    const longLink = permanentUrl.toString();

    // El link corto ahora guardará la dirección COMPLETA con el teléfono
    let finalLink;
    try { finalLink = await getOrGenerateShortLink(gestor, longLink); }
    catch (error) { return alert(error.message); }

    const textoVenta =
`🔥 *¡OFERTA ESPECIAL!* 🔥
📦 Modelo: *${selectedProduct.nombre}*

💰 Precio: *$${selectedProduct.precio} USD*
🚚 Mensajería: ${selectedProduct.mensajeria || 'A consultar'}
🛡️ Garantía: ${selectedProduct.garantia || 'Garantía Oficial'}

👇 *Ver fotos y detalles aquí:*
${finalLink}

✅ *Pedir ahora por WhatsApp:*
https://wa.me/${miTelefono}?text=${encodeURIComponent('Hola, me interesa el equipo: ' + selectedProduct.nombre)}`;

    navigator.clipboard.writeText(textoVenta).then(() => {
        const originalText = btnElement.innerHTML;
        btnElement.innerHTML = `<span class="material-symbols-outlined text-xl text-green-500">check</span>Copiado`;
        setTimeout(() => { btnElement.innerHTML = originalText; }, 2000);
    });
}

// ==========================================
// NUEVO: MÓDULO PRO PARA GESTORES 2.0
// ==========================================

// --- 1. LÓGICA DE FILTROS Y ORDENAMIENTO ---

// --- PEGAR ESTO EN index.html (Reemplaza la función applySort antigua) ---

function applySort() {
    // 1. Determinar quién está viendo y qué selector leer
    const isGestor = isGestorCatalogMode();
    let selector = isGestor ? document.getElementById('sort-selector') : document.getElementById('sort-selector-public');

    // Si por error no encuentra el selector, usamos 'nuevo' por defecto
    let criteria = selector ? selector.value : 'nuevo';

    // 2. Reutilizar los mismos filtros de búsqueda, categoría e inventario.
    let listaProcesada = getFilteredCatalogProducts();
    const byRelevance = criteria === 'defecto';
    const phrase = byRelevance && catalogSearchText(document.getElementById('search-bar')?.value);
    const relevance = new Map();
    if (phrase) {
        for (const item of listaProcesada) {
            const name = catalogSearchText(item.nombre);
            relevance.set(item, name === phrase ? 3 : name.startsWith(phrase) ? 2 : name.includes(phrase) ? 1 : 0);
        }
    }

    // 4. APLICAR EL ORDENAMIENTO (NÚCLEO DEL CAMBIO)
    listaProcesada.sort((a, b) => {
        // REGLA MAESTRA: B2B/Mayorista SIEMPRE al final (Si el cliente está viendo "TODOS")
        const catA = (a.categoria || "").toUpperCase();
        const catB = (b.categoria || "").toUpperCase();
        const isB2bA = catA.includes('MAYORISTA') || catA.includes('B2B') || catA.includes('MIPYME');
        const isB2bB = catB.includes('MAYORISTA') || catB.includes('B2B') || catB.includes('MIPYME');

        if (activeCategory === 'TODOS' && (!isGestor || byRelevance)) {
            if (isB2bA && !isB2bB) return 1;   // Envía A al final
            if (!isB2bA && isB2bB) return -1;  // Envía B al final
        }

        if (byRelevance) return phrase ? relevance.get(b) - relevance.get(a) : 0;
        if (criteria === 'comision_desc') {
            return (parseFloat(b.comision) || 0) - (parseFloat(a.comision) || 0);
        } else if (criteria === 'precio_asc') {
            return (parseFloat(a.precio) || 0) - (parseFloat(b.precio) || 0);
        } else if (criteria === 'precio_desc') {
            return (parseFloat(b.precio) || 0) - (parseFloat(a.precio) || 0);
        } else if (criteria === 'demandados') {
            // Ordenar por vistas (De mayor a menor)
            return (parseFloat(b.vistas) || 0) - (parseFloat(a.vistas) || 0);
        } else {
            // 'nuevo' o defecto -> Más reciente primero (Fechas más nuevas)
            const dateA = new Date(a.created_at || a.fecha || 0).getTime() || 0;
            const dateB = new Date(b.created_at || b.fecha || 0).getTime() || 0;
            return dateB - dateA;
        }
    });

    // 5. RENDERIZAR LA LISTA FINAL
    renderProductsCustom(listaProcesada);
}

function renderProductsCustom(lista) {
    renderCatalogProducts(lista);
}

function getProductForQuickAction(name) {
    const realName = String(name || '').replace(/&quot;/g, '"');
    return productosRaw.find(product => product.nombre === realName) || null;
}

const SHARED_PRODUCTS_STORAGE_KEY = 'pth_shared_products_v1';

function getSharedProductIds() {
    try {
        return new Set(JSON.parse(localStorage.getItem(SHARED_PRODUCTS_STORAGE_KEY) || '[]').map(String));
    } catch (error) {
        return new Set();
    }
}

function rememberSharedProduct(product) {
    const ids = getSharedProductIds();
    ids.add(String(product.id || product.nombre));
    ids.add(String(product.nombre));
    localStorage.setItem(SHARED_PRODUCTS_STORAGE_KEY, JSON.stringify(Array.from(ids).slice(-250)));
}

function getAvailableProductSubstitutes(product, limit = 3) {
    const price = Number(product?.precio) || 0;
    const category = String(product?.categoria || '').trim().toUpperCase();
    const available = productosRaw.filter(candidate =>
        isProductCurrentlyAvailable(candidate)
        && String(candidate.id) !== String(product?.id)
        && candidate.nombre !== product?.nombre
    );
    const sameCategory = available.filter(candidate =>
        String(candidate.categoria || '').trim().toUpperCase() === category
    );
    return (sameCategory.length ? sameCategory : available)
        .map(candidate => ({
            ...candidate,
            priceDistance: price ? Math.abs((Number(candidate.precio) || 0) - price) / price : 0
        }))
        .filter(candidate => !price || candidate.priceDistance <= 0.35)
        .sort((a, b) => a.priceDistance - b.priceDistance)
        .slice(0, limit);
}

function showUnavailableSharedOffer(product) {
    const alternatives = getAvailableProductSubstitutes(product);
    const container = document.getElementById('productos-container');
    if (!container) return;
    const cards = alternatives.length
        ? alternatives.map(item => {
            const safeName = String(item.nombre).replace(/'/g, "\\'").replace(/"/g, '&quot;');
            return `<button onclick="openDetail('${safeName}')" class="flex min-w-0 items-center gap-3 rounded-2xl border border-amber-200 bg-white p-3 text-left shadow-sm">
                ${window.PTHProductImages.thumbnail(fixDriveUrl(item.thumbnail),'h-14 w-14 rounded-xl bg-slate-50 object-contain')}
                <span class="min-w-0"><strong class="block truncate text-xs text-slate-900">${gestorSafeText(item.nombre)}</strong>
                <small class="mt-1 block font-black text-[#1a4789]">$${Number(item.precio).toFixed(0)} USD</small></span>
            </button>`;
        }).join('')
        : `<p class="rounded-xl bg-white p-3 text-xs font-bold text-slate-600">Por ahora no hay un sustituto equivalente confirmado.</p>`;
    container.insertAdjacentHTML('beforebegin', `
        <section id="unavailable-shared-offer" class="col-span-full mx-auto mb-5 w-full max-w-5xl rounded-3xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
            <div class="flex items-start gap-3">
                <span class="material-symbols-outlined rounded-2xl bg-amber-100 p-3 text-amber-700">inventory_2</span>
                <div>
                    <p class="text-[10px] font-black uppercase tracking-wider text-amber-700">Inventario actualizado</p>
                    <h2 class="mt-1 text-lg font-black text-slate-900">Esta oferta acaba de agotarse</h2>
                    <p class="mt-1 text-xs font-medium text-slate-600">${gestorSafeText(product.nombre)} ya no puede añadirse al pedido. Te mostramos opciones disponibles en un rango de precio similar.</p>
                </div>
            </div>
            <div class="mt-4 grid gap-2 md:grid-cols-3">${cards}</div>
        </section>`);
    window.PTHMiniPhotos?.watch(container);
    document.getElementById('unavailable-shared-offer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function buildProductOfferText(product, linkOnly = false) {
    if (!isProductCurrentlyAvailable(product)) {
        throw new Error('PRODUCT_UNAVAILABLE');
    }
    const agent = window.PTHAffiliate.publicName(window.PTHAffiliate.current());
    const phone = String(getAgentPhone() || '').replace(/\D/g, '');
    const permanentUrl = new URL(getPermanentProductUrl(product, true));
    if (window.gestorName) {
        permanentUrl.searchParams.set('ref', window.PTHAffiliate.reference(window.currentUserData) || window.gestorName);
        permanentUrl.searchParams.set('contact', phone);
    }
    const longProductUrl = permanentUrl.toString();
    const productUrl = await getOrGenerateShortLink(window.gestorName || 'ParaTuHogar', longProductUrl);
    if (linkOnly) return productUrl;
    const message = `🔥 *OFERTA DISPONIBLE*

📦 *${product.nombre}*
💰 *Precio:* $${product.precio} USD
🛡️ *Garantía:* ${product.garantia || 'Consultar'}
🚚 *Entrega:* ${product.mensajeria || 'Consultar'}

🔎 Fotos y detalles:
${productUrl}

📲 Atendido por ${agent}`;
    if (!isGestorCatalogMode() || !window.currentUserData?.id || !window.PTHSecureData?.token()) return message;
    return signSellerOffer(message,{product,link:productUrl,alias:agent,phone});
}

async function signSellerOffer(message,offer) {
    const id = window.currentUserData?.id, token = window.PTHSecureData?.token();
    if(!id || !token) return message;
    await window.PTHAssets.load('offers');
    const {preferences} = await window.PTHOffers.request(id,'preferences',{},token);
    if (offer) return window.PTHOffers.compose([offer.product],{...offer,preferences}).text;
    return window.PTHOffers.sign(message,preferences);
}

async function copyProductOffer(name, button) {
    const product = getProductForQuickAction(name);
    if (!product) return;
    if (!isProductCurrentlyAvailable(product)) {
        updateGestorSalesPulse();
        return alert('Este producto está agotado. La oferta no se puede copiar ni compartir.');
    }
    try {
        const offerText = await buildProductOfferText(product);
        await navigator.clipboard.writeText(offerText);
        rememberSharedProduct(product);
        trackSpy('COPIO_OFERTA', product.nombre);
        if (button) {
            const previous = button.innerHTML;
            button.innerHTML = `<span class="material-symbols-outlined text-lg">check</span><span class="text-[8px] font-black uppercase">Listo</span>`;
            button.classList.add('text-emerald-600');
            setTimeout(() => {
                button.innerHTML = previous;
                button.classList.remove('text-emerald-600');
            }, 1600);
        }
    } catch (error) {
        alert(error.message === 'PRODUCT_UNAVAILABLE' ? 'Este producto está agotado.' : 'No se pudo copiar la oferta. Comprueba la conexión y los permisos del navegador, y vuelve a intentar.');
    }
}

async function shareProductWhatsApp(name) {
    const product = getProductForQuickAction(name);
    if (!product) return;
    if (!isProductCurrentlyAvailable(product)) {
        updateGestorSalesPulse();
        return alert('Este producto está agotado. Su enlace fue retirado de las ofertas compartibles.');
    }
    if (isGestorCatalogMode() && window.PTHSecureData?.token()) return openStoryComposer(name, true);
    trackSpy('COMPARTIO_WHATSAPP', product.nombre);
    const shareWindow = window.open('about:blank', '_blank');
    let offerText;
    try { offerText = await buildProductOfferText(product); }
    catch (_) { shareWindow?.close(); return alert('No se pudo preparar el enlace corto. Comprueba la conexión y vuelve a intentar.'); }
    rememberSharedProduct(product);
    const shareUrl = `https://wa.me/?text=${encodeURIComponent(offerText)}`;
    if (shareWindow) shareWindow.location.replace(shareUrl);
    else window.location.href = shareUrl;
}

async function downloadProductCardImage(name, button, photo = null) {
    const product = getProductForQuickAction(name);
    const source = photo || (product?.thumbnail && fixDriveUrl(product.thumbnail));
    if (!product || !source) return alert('Este producto todavía no tiene imagen disponible.');
    const previous = button ? button.innerHTML : '';
    try {
        if (button) button.innerHTML = `<span class="loader w-4 h-4 border-blue-600"></span><span class="text-[8px] font-black uppercase">Bajando</span>`;
        const response = await fetch(source);
        if (!response.ok) throw new Error('No se pudo obtener la imagen.');
        const blob = await response.blob();
        const ext = ({'image/png':'png','image/webp':'webp','image/avif':'avif'})[blob.type] || 'jpg';
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `Oferta_${product.nombre.replace(/[^a-z0-9]+/gi, '_').slice(0, 55)}.${ext}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        trackSpy('DESCARGO_FOTO', product.nombre);
    } catch (error) {
        console.error(error);
        alert('No se pudo descargar la imagen de este producto.');
    } finally {
        if (button) button.innerHTML = previous;
    }
}

function addProductFromCard(name) {
    const product = getProductForQuickAction(name);
    if (!product) return;
    selectedProduct = product;
    addItemToCart();
}

function drawStoryRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
}

function drawStoryText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
    const words = String(text || '').trim().split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
            lines.push(current);
            current = word;
            if (lines.length === maxLines) break;
        } else {
            current = test;
        }
    }
    if (lines.length < maxLines && current) lines.push(current);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
        lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:!?]*$/, '')}…`;
    }
    lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
    return y + lines.length * lineHeight;
}

function loadStoryProductImage(url) {
    return new Promise(resolve => {
        if (!url) return resolve(null);
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = fixDriveUrl(url);
    });
}

// The composer checks the selected products and loads artwork only on request.
let storyToolOpening = false;
async function openStoryComposer(name = '', whatsapp = false) {
    if (storyToolOpening) return;
    storyToolOpening = true;
    try {
        const session = window.PTHSecureData?.token();
        if (!await window.PTHAssets.ensure('story') || session !== window.PTHSecureData?.token()) return;
        const product = name ? getProductForQuickAction(name) : null;
        window.PTHQuickStory.open(supabaseClient, {
            whatsapp, productId: product?.id || '',
            productName: product?.nombre || '',
            onUsage: (action, count, selection) => {
                if (session !== window.PTHSecureData?.token()) return;
                if (action !== 'descargar') selection.forEach(rememberSharedProduct);
                trackSpy('USO_HERRAMIENTA', `Oferta ${action}: ${count} equipos`);
            }
        });
    } finally { storyToolOpening = false; }
}
function closeStoryComposer() { window.PTHQuickStory?.close(); }
function generateStoryForProduct(name) { return openStoryComposer(name); }
function generateQuickStoryForProduct(name) { return openStoryComposer(name); }

async function loadAnalyticsPro(nombreGestor) {
    const { data: pedidos, error } = await supabaseClient.from('pedidos').select('*');
    if (error || !pedidos) return;

    const level = window.currentGestorLevel || 0;
    const misPedidos = pedidos.filter(p => p.gestor === nombreGestor && p.estado !== 'Cancelado');

    // --- MEJOR HORARIO (EL ORÁCULO DE VENTAS) ---
    const elHorario = document.getElementById('ana-hora-pico');
    if (elHorario) {
        if (level >= 4) {
            elHorario.innerText = getPeakSalesTime(misPedidos);
            elHorario.className = "text-3xl font-black text-primary animate-pulse";
        } else {
            elHorario.innerHTML = `
                <div class="flex flex-col items-center justify-center py-2 opacity-40">
                    <span class="material-symbols-outlined text-4xl mb-2">lock_clock</span>
                    <p class="text-[10px] font-bold uppercase tracking-widest text-center">
                        <span class="text-primary">El Oráculo</span> bloqueado<br>
                        Sube a Nivel 4 para ver tus horas de cierre.
                    </p>
                </div>`;
        }
    }

    // --- TENDENCIA GLOBAL (EL RADAR DE DINERO) ---
    const elTendencia = document.getElementById('ana-tendencia-global');
    if (elTendencia) {
        if (level >= 3) {
            const tendencias = getGlobalTrendRadar(pedidos);
            elTendencia.innerHTML = tendencias.map((t, i) => `
                <div class="flex justify-between items-center mb-1 group">
                    <span class="text-[10px] font-black uppercase text-gray-500">#${i+1} ${t.name}</span>
                    <span class="bg-emerald-100 text-emerald-600 text-[10px] font-black px-2 py-0.5 rounded-full">
                        ${t.count} VENTAS HOY
                    </span>
                </div>
            `).join('');
        } else {
            elTendencia.innerHTML = `
                <div class="flex flex-col items-center justify-center py-2">
                    <div class="relative mb-2">
                        <span class="material-symbols-outlined text-4xl text-slate-200">radar</span>
                        <span class="material-symbols-outlined absolute top-0 right-0 text-sm text-red-500 animate-ping">lock</span>
                    </div>
                    <p class="text-[10px] font-bold uppercase tracking-widest text-center text-slate-300">
                        <span class="text-slate-400">Radar de Mercado</span> Bloqueado<br>
                        Mira qué están vendiendo los Pro en Nivel 3.
                    </p>
                </div>`;
        }
    }
}


// --- 3. LÓGICA DE REPORTES (BUZÓN) ---

function previewReportImg() {
    const input = document.getElementById('rep-file');
    if(input.files && input.files[0]) {
        document.getElementById('rep-file-name').innerText = "📷 " + input.files[0].name;
    }
}

async function sendGestorReport() {
    const gestor = window.gestorName;
    const tipo = document.getElementById('rep-tipo').value;
    const msg = document.getElementById('rep-msg').value;
    const fileInput = document.getElementById('rep-file');

    if (!msg) return alert("Por favor describe el detalle.");

    // Subir imagen si existe
    let imgUrl = null;
    if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        const fileName = `reportes/${Date.now()}_${gestor}_${file.name.replace(/[^a-zA-Z0-9]/g, '_')}`;

        // Usamos la misma lógica de upload que ya tienes, pero al bucket 'reportes' o 'productos' si no creaste otro
        // Si no creaste bucket 'reportes', usa 'productos' temporalmente
        const { data, error } = await supabaseClient.storage.from('productos').upload(fileName, file);
        if (!error) imgUrl = fileName;
    }

    // Guardar en Base de Datos
    const { error } = await supabaseClient.from('reportes_gestor').insert([{
        gestor: gestor,
        categoria: tipo,
        mensaje: msg,
        imagen_url: imgUrl,
        estado: 'Pendiente'
    }]);

    if (error) {
        alert("Error al enviar reporte: " + error.message);
    } else {
        alert("✅ Gracias por tu aporte. Lo revisaremos.");
        document.getElementById('form-reporte-gestor').reset();
        document.getElementById('rep-file-name').innerText = "";
    }
}

// ==========================================
// FORZAR FUNCIÓN DE SALIDA (GLOBAL)
// ==========================================
window.doLogout = function() {
    if(!confirm("¿Cerrar sesión? \n\nNOTA: Este dispositivo quedará vinculado a tu cuenta.")) return;

    const sessionRaw = localStorage.getItem('pth_session');

    if (sessionRaw) {
        try {
            const session = JSON.parse(sessionRaw);

            // 1. CAPTURAR DATOS
            const nombre = session.name;

            // INTELIGENCIA DE TELÉFONO:
            // Si es un Gestor normal, el teléfono está en session.data.telefono
            // Si eres TÚ (Admin hardcodeado), a veces no está, así que forzamos el tuyo.
            let telefono = session.data?.telefono || "";

            // Si por alguna razón es el Admin y no tiene teléfono, ponemos el del dueño
            if ((!telefono || telefono === "") && (nombre.includes("Admin") || nombre.includes("Marcel"))) {
                telefono = "5356071095"; // TU NÚMERO DE RESPALDO
            }

            if (nombre && telefono) {
                window.PTHAffiliate.remember({...session.data, nombre, telefono});
            }
        } catch (e) {
            console.error("Error al guardar rastro:", e);
        }
    }

    // 3. LIMPIEZA Y RECARGA
    window.PTHSecureData.logout();
    localStorage.removeItem('pth_session');
    window.gestorName = null;
    window.currentUserData = null;
    window.isAdmin = false;
    window.location.href = window.location.origin + window.location.pathname;
};
// ==========================================
    // HERRAMIENTAS DE MARKETING MASIVO
    // ==========================================

    // 1. COPIAR LISTA DE OFERTAS (AMETRALLADORA)
    async function legacyCopyCategoryOffersV1() {
    const gestor = window.gestorName || 'Ventas';
    const miTelefono = getAgentPhone(); // <--- Aquí usamos el "Cerebro"

    const visibleProducts = productosRaw.filter(p => {
        return (activeCategory === 'TODOS' || (p.categoria && p.categoria.toUpperCase().includes(activeCategory))) && p.disponible === "SI";
    });

    if (visibleProducts.length === 0) return alert("No hay productos.");

    const btn = event.currentTarget;
    const originalText = btn.innerHTML;
    btn.innerHTML = `⏳ Procesando links...`;

    let textoFinal = `🌟 *CATÁLOGO DISPONIBLE - ${activeCategory}* 🌟\n\n`;

    for (const p of visibleProducts) {
        // Construimos link con TU teléfono
        let rawLink = `${getPermanentProductUrl(p, true)}?ref=${encodeURIComponent(gestor)}&contact=${miTelefono}`;
        let linkInteligente;
        try { linkInteligente = await getOrGenerateShortLink(gestor, rawLink); }
        catch (error) { btn.innerHTML = originalText; return alert(error.message); }

        textoFinal += `📦 *${p.nombre}*\n`;
        textoFinal += `💰 Precio: $${p.precio} USD\n`;
        textoFinal += `🔗 Ver: ${linkInteligente}\n`;
        textoFinal += `--------------------------------\n`;
    }

    // El link de abajo ahora usará TU teléfono obligatoriamente
    textoFinal += `\n✅ *Pedir aquí:* https://wa.me/${miTelefono}`;

    navigator.clipboard.writeText(textoFinal).then(() => {
        btn.innerHTML = `✅ ¡COPIADO!`;
        setTimeout(() => { btn.innerHTML = originalText; }, 2000);
    });
}

    // 2. DESCARGAR PACK DE FOTOS (ZIP)
    async function downloadCategoryPhotos() {
    if (window.PTHAssets && !await window.PTHAssets.ensure('zip')) return;
        if (typeof JSZip === 'undefined') return alert("Librería ZIP no cargada. Recarga la página.");

        const visibleProducts = productosRaw.filter(p => {
            return (activeCategory === 'TODOS' || (p.categoria && p.categoria.toUpperCase().includes(activeCategory))) && p.disponible === "SI";
        });

        if (visibleProducts.length === 0) return alert("No hay productos.");
        if (visibleProducts.length > 20) {
            if(!confirm(`Vas a descargar ${visibleProducts.length} imágenes. Esto puede tardar unos segundos. ¿Continuar?`)) return;
        }

        const btn = event.currentTarget;
        const oldText = btn.innerHTML;
        btn.innerHTML = `⏳ Comprimiendo...`;
        btn.disabled = true;

        const zip = new JSZip();
        const folder = zip.folder(`Catalogo_${activeCategory}`);

        try {
            // Recorremos productos y descargamos fotos
            const promises = visibleProducts.map(async (p) => {
                try {
                    const url = fixDriveUrl(p.thumbnail);
                    const response = await fetch(url);
                    if(!response.ok) throw new Error('Network response was not ok');
                    const blob = await response.blob();

                    // Nombre del archivo limpio
                    const safeName = p.nombre.replace(/[^a-z0-9]/gi, '_').substring(0, 50);
                    folder.file(`${safeName}.jpg`, blob);
                } catch (err) {
                    console.warn("Error descargando imagen para ZIP:", p.nombre);
                }
            });

            await Promise.all(promises);

            // Generar ZIP y descargar
            const content = await zip.generateAsync({type:"blob"});
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(content);
            link.download = `Pack_Fotos_${activeCategory}_${new Date().toLocaleDateString()}.zip`;
            link.click();

            alert("✅ Pack descargado exitosamente.");

        } catch (e) {
            console.error(e);
            alert("Hubo un error generando el ZIP.");
        } finally {
            btn.innerHTML = oldText;
            btn.disabled = false;
        }
    }
    // ==========================================
    // FUNCIONES POWER-UP (PDF, STORY, SOCIAL)
    // ==========================================

    // 1. FILTRO TIBURÓN (Actualización de renderProducts)
    // Busca tu función 'renderProducts' antigua y asegúrate de añadir esta lógica de filtrado:
    /*
        const filterHighComm = document.getElementById('filter-high-comm')?.checked;

        const filtered = productosRaw.filter(p => {
            // ... (tus filtros anteriores) ...
            const matchComm = !filterHighComm || (Number(p.comision) > 10); // Lógica nueva

            return matchSearch && matchCat && matchComm && p.disponible === "SI";
        });
    */

    // 2. COMPARTIR REDES SOCIALES
    async function shareProductSocial(name, network) {
    if (network === 'wa' && isGestorCatalogMode()) return shareProductWhatsApp(name);
    const p = productosRaw.find(prod => prod.nombre === name);
    if(!p) return;

    const gestor = window.gestorName || '';
    const userData = window.currentUserData || {};
    const miTelefono = userData.telefono || new URLSearchParams(window.location.search).get('tel') || '';

    let rawLink = `${window.location.origin}${window.location.pathname}?search=${encodeURIComponent(p.nombre)}`;
    if (gestor) rawLink += `&ref=${encodeURIComponent(gestor)}&contact=${miTelefono}`;

    // Generar link corto antes de compartir
    let finalLink;
    try { finalLink = await getOrGenerateShortLink(gestor, rawLink); }
    catch (error) { return alert(error.message); }


    if (network === 'wa') {
        const text = `🔥 ¡Oferta Flash! *${p.nombre}* a solo *$${p.precio} USD*. \n\nVer detalles aquí: ${finalLink}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    } else if (network === 'fb') {
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(finalLink)}`, '_blank');
    }
}


    // 4. GENERADOR DE INSTAGRAM STORY (DISEÑO PREMIUM 2.0)
    // ==========================================
    async function generateStoryImage() {
        if (selectedProduct) return openStoryComposer(selectedProduct.nombre);
    }

    // Función auxiliar para dibujar rectángulos redondeados
    function roundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }

    // Helper: Obtener imagen en Base64 para el PDF
    function getImageDataUrl(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "Anonymous";
            img.src = url;
            img.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0);
                resolve(canvas.toDataURL("image/jpeg"));
            };
            img.onerror = (e) => reject(e);
        });
    }



    // Auxiliar para texto en varias líneas (Story)
    function wrapText(context, text, x, y, maxWidth, lineHeight) {
        var words = text.split(' ');
        var line = '';

        for(var n = 0; n < words.length; n++) {
          var testLine = line + words[n] + ' ';
          var metrics = context.measureText(testLine);
          var testWidth = metrics.width;
          if (testWidth > maxWidth && n > 0) {
            context.fillText(line, x, y);
            line = words[n] + ' ';
            y += lineHeight;
          }
          else {
            line = testLine;
          }
        }
        context.fillText(line, x, y);
    }

    // ==========================================
    // LÓGICA DE ACCESO Y SEGURIDAD (RESTAURADA)
    // ==========================================



    // 2. Proceso de Login
    // PROCESO DE LOGIN ÚNICO Y SEGURO (ADMIN + GESTORES + ESTADOS)
// PROCESO DE LOGIN ÚNICO Y SEGURO (ADMIN + GESTORES + ESTADOS)
// PROCESO DE LOGIN ÚNICO Y SEGURO (ADMIN + GESTORES + ESTADOS)
async function processLogin() {
    const user = document.getElementById("log-user")?.value.trim();
    const pass = document.getElementById("log-pass")?.value.trim();
    if (!user || !pass) return alert("Ingresa usuario y contraseña.");
    try {
        const profile = await window.PTHSecureData.login(user, pass);
        const adminMode = window.PTHWorkView.canSwitch(profile);
        window.currentUserData = profile;
        saveSessionToMemory(profile.nombre, adminMode, profile);
        closeLogin();
        document.getElementById("search-bar").value = "";
        setupSession(profile.nombre, adminMode);
        loadInternalAssets();
    } catch (error) { alert(error.message); }
}

window.togglePassword = function(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (input.type === "password") {
        input.type = "text";
        icon.innerText = "visibility_off";
    } else {
        input.type = "password";
        icon.innerText = "visibility";
    }
};

    // 3. Proceso de Registro


    // 4. Funciones Auxiliares
    function saveSessionToMemory(name, isAdmin, data) {
        const session = { name: name, isAdmin: isAdmin, data: data };
        localStorage.setItem('pth_session', JSON.stringify(session));
        window.PTHAnalytics?.excludeInternal();
    }

    function closeLogin() {
        document.getElementById('login-overlay').classList.add('hidden');
    }

    // ==========================================
// 1. LÓGICA DE LOGÍSTICA (PESTAÑAS)
// ==========================================
// Variable global para controlar el filtro
let currentStatusFilter = 'TODOS';

function filterLogisticaByStatus(status, btnElement) {
    currentStatusFilter = status;

    // 1. Solución al error de "innerText of null":
    // Verificamos si el elemento existe antes de intentar escribir en él
    const label = document.getElementById('label-estado-actual');
    if (label) {
        label.innerText = status;
    }

    // 2. Gestión Visual de los Botones (Estilo Activo)
    // Quitamos el estilo 'active' de todos y lo ponemos solo al clickeado
    if (btnElement) {
        document.querySelectorAll('.btn-filter').forEach(b => {
            // Restaurar estilo base (gris/transparente)
            b.classList.remove('bg-primary', 'text-white', 'shadow-md');
            b.classList.add('text-gray-500', 'border-transparent');
        });

        // Aplicar estilo activo al botón actual
        btnElement.classList.remove('text-gray-500', 'border-transparent');
        btnElement.classList.add('bg-primary', 'text-white', 'shadow-md');
    }

    // 3. Renderizar la tabla con el nuevo filtro
    renderAdminLogistica();
}



// Exportar SOLO lo que se ve en pantalla (Filtrado)
function exportLogisticaCurrentView() {
    // Reutilizamos la tabla HTML ya renderizada porque ya tiene los filtros aplicados
    exportToExcel('admin-table-logistica', `Pedidos_${currentStatusFilter}`);
}


// ==========================================
// 2. LÓGICA DE INVENTARIO (BUSCADOR + EXPORTAR)
// ==========================================

// Variable global para inventario (necesaria para el buscador)


// Modificamos la carga de admin para llenar esta variable
/*
   EN TU FUNCIÓN loadAdminData(), ASEGÚRATE DE AÑADIR ESTO:
   if (productos) {
       inventoryRawAdmin = productos; // <--- GUARDAR AQUÍ
       renderAdminInventario(); // Llamar sin argumentos
   }
*/



// Exportar Inventario a Excel (Limpio)
async function exportInventoryExcel() {
    if (window.PTHAssets && !await window.PTHAssets.ensure('xlsx')) return;
    if(!inventoryRawAdmin || inventoryRawAdmin.length === 0) return alert("No hay datos");

    // Preparamos datos limpios para el Excel
    const dataForExcel = inventoryRawAdmin.map(p => ({
        SKU_Virtual: (p.categoria ? p.categoria.substring(0,3).toUpperCase() : "GEN") + "-" + p.id.substring(0,4).toUpperCase(),
        Producto: p.nombre,
        Precio_USD: p.precio,
        Comision_Gestor: p.comision,
        Categoria: p.categoria,
        Stock: p.disponible,
        Garantia: p.garantia
    }));

    const ws = XLSX.utils.json_to_sheet(dataForExcel);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventario");
    XLSX.writeFile(wb, `Inventario_ANEB_${new Date().toLocaleDateString().replace(/\//g,'-')}.xlsx`);
}

// FUNCIÓN PARA ACTUALIZAR CATEGORÍAS EN EL FORMULARIO
    // REEMPLAZAR LA ACTUAL updateFormCategories() POR ESTA:
async function updateFormCategories() {
    const datalist = document.getElementById('lista-categorias');
    if (!datalist) return;

    const { data } = await supabaseClient
            .from('categorias')
            .select('nombre')
            .order('orden', { ascending: true });

    if (data) {
        datalist.innerHTML = data.map(c => `<option value="${c.nombre}">`).join('');
    }
}
    // --- FUNCIÓN DE EXPORTACIÓN EXCEL AVANZADA (LOGÍSTICA) ---
async function exportLogisticaExcel() {
    const token = window.PTHSecureData.token();
    const statusFilter = currentStatusFilter;
    if (!token) return alert("Inicia sesión para exportar los pedidos.");
    if (window.PTHAssets && !await window.PTHAssets.ensure('xlsx')) return;
    if (window.PTHSecureData.token() !== token) return;
    const datosFiltrados = filteredLogistics(statusFilter);
    if (datosFiltrados.length === 0) {
        return alert("No hay pedidos que coincidan con los filtros actuales.");
    }

    // Resolve the saved assignment, including deactivated couriers. The
    // active-only list for assigning new orders is not a historical directory.
    const courierIds = [...new Set(datosFiltrados.map(p => p.mensajero_id).filter(Boolean))];
    const courierNames = new Map();
    try {
        for (let offset = 0; offset < courierIds.length; offset += 100) {
            const { data, error } = await supabaseClient.from('mensajeros')
                .select('id,nombre').in('id', courierIds.slice(offset, offset + 100)).forSession(token);
            if (window.PTHSecureData.token() !== token) return;
            if (error || !Array.isArray(data)) throw error || new Error('Respuesta incompleta');
            for (const { id, nombre } of data) {
                if (typeof nombre === 'string' && nombre.trim()) courierNames.set(id, nombre.trim());
            }
        }
    } catch (_) {
        if (window.PTHSecureData.token() === token) alert("No se pudieron consultar los mensajeros. Intenta exportar de nuevo.");
        return;
    }

    // 3. Formatear los datos para que el Excel se vea Profesional
    // Aquí elegimos qué columnas salen y con qué nombre
    const dataParaExcel = datosFiltrados.map(p => ({
        "ID PEDIDO": p.orden_dia || '-',
        "Fecha": logisticsDateLabel(p.fecha),
        "Cliente": p.cliente,
        "CI": p.ci || '-',
        "Teléfono": p.telefono,     // ¡Muy importante para logística!
        "Dirección": p.direccion,   // ¡Muy importante para logística!
        "Proveedor": p.proveedor || 'General',
        "Producto": p.producto,
        "Gestor": p.gestor,
        "Total Venta": p.total,
        "Productos (antes del descuento)": p.subtotal_productos ?? '',
        "Descuento productos": p.descuento_productos ?? '',
        "Cupón": p.cupon_codigo || '',
        "Mensajería": p.costo_mensajeria,
        "Comisión Gestor": p.comision_total,
        "Estado Actual": p.estado,  // Saldrá el texto limpio (ej: "Pendiente")
        "Mensajero asignado": p.mensajero_id ? (courierNames.get(p.mensajero_id) || 'Nombre no disponible') : 'Sin asignar',
        "Pago Comisión": p.pago_gestor || 'Pendiente'
    }));

    // 4. Generar el archivo
    const ws = XLSX.utils.json_to_sheet(dataParaExcel);
    ws['!autofilter'] = { ref: ws['!ref'] };

    // Ajustar ancho de columnas automáticamente (Opcional, pero se ve mejor)
    const wscols = [
        {wch: 15}, // ID pedido
        {wch: 12}, // Fecha
        {wch: 25}, // Cliente
        {wch: 15}, // CI
        {wch: 15}, // Teléfono
        {wch: 40}, // Dirección
        {wch: 15}, // Proveedor
        {wch: 40}, // Producto
        {wch: 20}, // Gestor
        {wch: 10}, // Total
        {wch: 20}, // Productos brutos
        {wch: 20}, // Descuento
        {wch: 20}, // Cupón
        {wch: 15}, // Mensajería
        {wch: 10}, // Comisión
        {wch: 15}, // Estado
        {wch: 25}, // Mensajero
        {wch: 15}  // Pago
    ];
    ws['!cols'] = wscols;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Logística");

    // Nombre del archivo con fecha y filtro
    const fechaHoy = new Date().toLocaleDateString().replace(/\//g, '-');
    XLSX.writeFile(wb, `Logistica_${statusFilter}_${fechaHoy}.xlsx`);
}

const logisticsCalendar = new Intl.DateTimeFormat('es-CU', {timeZone:'America/Havana',day:'2-digit',month:'2-digit',year:'numeric'});
function logisticsDateLabel(date) {
    return date && Number.isFinite(Date.parse(date)) ? logisticsCalendar.format(new Date(date)) : '—';
}

function logisticsOrderNumber() {
    const value = document.getElementById('search-logistica').value.trim().toUpperCase();
    const code = value.match(/^#?\s*([A-Z]{1,12}(?:-TEMP)?)\s*[-–—]\s*(\d{1,10})$/);
    if (code) return code[1] + '-' + code[2];
    // Keep normal phone searches local. A leading # also allows short folios.
    if (/^(?:#\d{1,10}|\d{3,5})$/.test(value)) return '%-' + value.replace(/^#/, '');
    return '';
}

// Both the table and Excel consume the same fully loaded period and filters.
function filteredLogistics(status) {
    const value = id => document.getElementById(id)?.value || 'TODOS';
    const provider = value('f-proveedor'), seller = value('f-gestor'), district = value('f-municipio');
    const query = (document.getElementById('search-logistica')?.value || '').trim().toLowerCase();
    const number = logisticsOrderNumber();
    const phone = /^[+()\d\s-]+$/.test(query) ? query.replace(/\D/g, '') : '';
    return pedidosRawAdmin.filter(p => {
        if (status === 'FINALIZADOS' ? !['Entregado','Cancelado'].includes(p.estado) : status !== 'TODOS' && p.estado !== status) return false;
        if (provider !== 'TODOS' && (p.proveedor || 'General') !== provider) return false;
        if (seller !== 'TODOS' && p.gestor !== seller) return false;
        if (district !== 'TODOS' && p.municipio !== district) return false;
        if (number) {
            const code = String(p.orden_dia || '').toUpperCase();
            return number.startsWith('%') ? code.endsWith(number.slice(1)) : code === number;
        }
        return !query || [p.cliente, p.producto, p.gestor, p.proveedor, p.orden_dia].some(v => String(v ?? '').toLowerCase().includes(query))
            || !!(phone && String(p.telefono || '').replace(/\D/g, '').includes(phone));
    });
}

// --- FUNCIÓN PARA ACTUALIZAR PRECIO Y COMISIÓN ---
function updateCartItemPrice(index, newValue) {
    // Compatibilidad defensiva ante páginas antiguas o llamadas manuales.
    // El carrito ya no permite alterar el precio configurado del producto.
    const item = cart[index];
    if (!item) return;
    item.precio_venta = Number(item.precio);
    item.comision_actual = Number(item.comision) || 0;
    item.comision_original_pool = Number(item.comision_original_pool_base || item.comision_original_pool || item.comision) || 0;
    renderCart();
}
// Variable global para la tasa
let globalCUPRate = 450;

// Al cargar la página, intentamos recuperar la tasa guardada
window.addEventListener('load', () => {
    const savedRate = localStorage.getItem('pth_daily_rate');
    if(savedRate) {
        globalCUPRate = parseFloat(savedRate);
        const input = document.getElementById('daily-rate');
        if(input) input.value = globalCUPRate;
    }
    // ... resto de tu window.load
});

function updateGlobalRate(val) {
    globalCUPRate = parseFloat(val);
    localStorage.setItem('pth_daily_rate', val); // Guardar para que no se borre al recargar

    // Si estás en el catálogo (vista cliente/gestor), refrescar productos
    if(!document.getElementById('sec-catalogo').classList.contains('hidden')) {
        renderProducts();
    }
    // Si estás en admin, refrescar tablas
    if(!document.getElementById('sec-admin-master').classList.contains('hidden')) {
        renderAdminCortes(); // Para recalcular pagos en CUP
    }
}

// --- FUNCIÓN MAESTRA DE CÁLCULO DE PRECIO CUP ---


// Llamar a esto dentro de loadAdminData()
// if (pedidos && productos) { renderAnaliticaCompleta(pedidos, productos, vistas); }

function renderAnaliticaCompleta(pedidos, productos, vistasRaw) {
    renderAnaliticaProveedores(pedidos);
    renderAnaliticaCancelacion(pedidos);
    renderAnaliticaConversion(pedidos, vistasRaw);
    renderAnaliticaZombies(pedidos, productos);
    renderAnaliticaGestores(pedidos);
}

// 1. TOP PROVEEDORES (Facturación)
function renderAnaliticaProveedores(pedidos) {
    const ventas = pedidos.filter(p => p.estado !== 'Cancelado');
    const mapProv = {};

    ventas.forEach(p => {
        const prov = p.proveedor || 'General';
        mapProv[prov] = (mapProv[prov] || 0) + Number(p.total || 0);
    });

    const sorted = Object.entries(mapProv).sort(([,a], [,b]) => b - a);

    document.getElementById('list-analitica-proveedores').innerHTML = sorted.map(([name, total], i) => `
        <div class="flex justify-between items-center text-[10px] border-b border-indigo-50 dark:border-gray-700 pb-2 last:border-0">
            <div class="flex items-center gap-2">
                <span class="font-bold text-indigo-300 w-4">#${i+1}</span>
                <span class="font-black uppercase text-gray-700 dark:text-gray-300">${name}</span>
            </div>
            <span class="font-black text-indigo-600 bg-indigo-50 dark:bg-indigo-900/50 px-2 py-0.5 rounded">$${total.toLocaleString()}</span>
        </div>
    `).join('');
}

// 2. TASA DE CANCELACIÓN
function renderAnaliticaCancelacion(pedidos) {
    const total = pedidos.length;
    if (total === 0) return;

    const cancelados = pedidos.filter(p => p.estado === 'Cancelado').length;
    const rate = (cancelados / total) * 100;

    document.getElementById('stat-cancel-rate').innerText = `${rate.toFixed(1)}%`;
    document.getElementById('bar-cancel-rate').style.width = `${Math.min(rate, 100)}%`;

    // Cambiar color si es alarmante (>15%)
    const bar = document.getElementById('bar-cancel-rate');
    if(rate > 15) bar.className = "bg-red-600 h-2 rounded-full animate-pulse";
    else bar.className = "bg-emerald-500 h-2 rounded-full";
}

// 3. PRODUCTOS ZOMBIE (Sin ventas)
function renderAnaliticaZombies(pedidos, productos) {
    // Crear un Set de nombres de productos vendidos para búsqueda rápida
    const vendidosSet = new Set();
    pedidos.forEach(p => {
        // Limpieza básica para coincidir nombres
        // Asumiendo formato "1x Nombre [USD]"
        let nombre = p.producto;
        if(nombre.includes('x ')) nombre = nombre.split('x ')[1];
        if(nombre.includes('[')) nombre = nombre.split('[')[0].trim();
        vendidosSet.add(nombre.toLowerCase());
    });

    // Filtrar productos que NO están en el set de vendidos
    const zombies = productos.filter(prod => !vendidosSet.has(prod.nombre.toLowerCase()));

    const container = document.getElementById('list-analitica-zombies');

    if (zombies.length === 0) {
        container.innerHTML = `<p class="text-xs text-emerald-500 font-bold">¡Excelente! Todo el catálogo tiene ventas.</p>`;
        return;
    }

    container.innerHTML = zombies.map(z => `
        <div class="flex justify-between items-center bg-gray-50 dark:bg-gray-900 p-2 rounded-lg">
            <div class="flex items-center gap-2 overflow-hidden">
                <span class="material-symbols-outlined text-gray-300 text-sm">block</span>
                <span class="text-[10px] font-bold text-gray-600 truncate uppercase">${z.nombre}</span>
            </div>
            <button onclick="editProduct('${z.id}')" class="text-[9px] font-black text-primary hover:underline">REVISAR</button>
        </div>
    `).join('');
}

// 4. EFECTIVIDAD (Ventas vs Vistas) - (Igual al anterior pero refinado)
function renderAnaliticaConversion(pedidos, vistasRaw) {
    const ventasMap = {};
    pedidos.filter(p => p.estado !== 'Cancelado').forEach(p => {
        let nombre = p.producto;
        if(nombre.includes('x ')) nombre = nombre.split('x ')[1];
        if(nombre.includes('[')) nombre = nombre.split('[')[0].trim();
        ventasMap[nombre] = (ventasMap[nombre] || 0) + 1;
    });

    const vistasMap = {};
    if(vistasRaw) {
        vistasRaw.forEach(v => {
            vistasMap[v.nombre_producto] = (vistasMap[v.nombre_producto] || 0) + 1;
        });
    }

    const ratios = [];
    for (const [prod, views] of Object.entries(vistasMap)) {
        if(views > 2) {
            const sales = ventasMap[prod] || 0;
            const rate = (sales / views) * 100;
            ratios.push({ name: prod, rate: rate });
        }
    }

    const sorted = ratios.sort((a,b) => b.rate - a.rate).slice(0, 5);

    document.getElementById('list-analitica-conversion').innerHTML = sorted.map(item => `
        <div class="flex justify-between items-center text-[10px] mb-2">
            <span class="font-bold text-gray-500 truncate w-2/3" title="${item.name}">${item.name}</span>
            <div class="flex items-center gap-1">
                 <div class="w-10 h-1 bg-gray-100 rounded-full"><div class="h-full bg-emerald-500" style="width: ${item.rate}%"></div></div>
                 <span class="font-black text-emerald-600">${item.rate.toFixed(0)}%</span>
            </div>
        </div>
    `).join('');
}
// Variable global para guardar el conteo
let gestorSalesCount = 0;

async function legacyGenerateFlashResponse() {
    // 1. Obtener lo que el gestor escribió en el buscador
    const searchInput = document.getElementById('search-bar');
    const query = searchInput ? searchInput.value.trim() : "";

    // 2. Filtros para saber qué productos mostrar
    const isGestor = window.gestorName ? true : false;
    const filterCheckbox = document.getElementById('filter-high-comm');
    const filterHighComm = filterCheckbox ? filterCheckbox.checked : false;

    // Filtramos sobre la data cruda
    const visibleProducts = productosRaw.filter(p => {
        const matchSearch = p.nombre.toLowerCase().includes(query.toLowerCase());
        const matchCat = activeCategory === 'TODOS' || (p.categoria && p.categoria.toUpperCase().includes(activeCategory));
        const matchComm = !filterHighComm || (Number(p.comision || 0) > 10);
        return matchSearch && matchCat && matchComm && p.disponible === "SI";
    });

    if (visibleProducts.length === 0) return alert("❌ No hay productos en pantalla para generar respuesta.");

    // --- EFECTO VISUAL DE CARGA EN EL BOTÓN ---
    const btn = event.currentTarget;
    const originalHTML = btn.innerHTML;
    btn.innerHTML = `<span class="loader w-4 h-4 border-amber-800"></span>`;
    btn.disabled = true;

    try {
        // 3. DEFINIR LA URL BASE CORRECTA
        // Si estás abriendo el archivo local (file://), usamos tu web real. Si no, usamos la actual.
        let baseUrl = window.location.origin + window.location.pathname;
        if (window.location.protocol === 'file:') {
            baseUrl = "https://paratuhogar.github.io/paratuhogar/"; // TU URL REAL AQUÍ
        }

        // 4. CONSTRUIR EL LINK LARGO
        const gestor = window.gestorName || '';
        const tel = window.currentUserData?.telefono || '';
        const longLink = `${baseUrl}?search=${encodeURIComponent(query)}&ref=${encodeURIComponent(gestor)}&contact=${tel}`;

        // 5. ¡MAGIA! GENERAR EL LINK CORTO (Esperamos a Supabase)
        const shortLink = await getOrGenerateShortLink(gestor, longLink);

        // 6. CONSTRUIR EL MENSAJE
        let mensaje = `👋 Hola! Sí, para *"${query || activeCategory}"* tengo estas opciones disponibles ahora mismo:\n\n`;

        // Listar máximo 5 productos
        visibleProducts.slice(0, 5).forEach(p => {
            const precio = showInCUP ? `CUP ${calculateProductCUP(p.precio, p.pagos).toLocaleString()}` : `$${p.precio} USD`;
            mensaje += `▫️ *${p.nombre}* ➝ *${precio}*\n`;
        });

        if (visibleProducts.length > 5) {
            mensaje += `... y ${visibleProducts.length - 5} opciones más.\n`;
        }

        mensaje += `\n👀 *MIRA LAS FOTOS Y DETALLES AQUÍ:* 👇\n${shortLink}\n\n`;
        mensaje += `Me avisas cuál te gusta y te lo separo. 😉`;

        // 7. COPIAR AL PORTAPAPELES
        await navigator.clipboard.writeText(mensaje);

        // Feedback de éxito
        btn.innerHTML = "✅ ¡LISTO!";
        btn.classList.remove("bg-amber-400", "text-amber-900");
        btn.classList.add("bg-green-500", "text-white");

    } catch (e) {
        console.error(e);
        alert("Error generando el link corto. Se copiará el largo.");
    } finally {
        // Restaurar botón después de 2 segundos
        setTimeout(() => {
            btn.innerHTML = originalHTML;
            btn.classList.add("bg-amber-400", "text-amber-900");
            btn.classList.remove("bg-green-500", "text-white");
            btn.disabled = false;
        }, 2000);
    }
}



// 2. FUNCIÓN PARA DIBUJAR EL BOTÓN (Candado vs Rayo)
function legacyRenderFlashButton() {
    const container = document.getElementById('container-flash-btn');
    if (!container) return;

    const META_VENTAS = 3; // La meta para desbloquear

    if (gestorSalesCount >= META_VENTAS) {
        // --- NIVEL PRO: DESBLOQUEADO ---
        container.innerHTML = `
            <button onclick="generateFlashResponse()" class="h-full py-2.5 px-4 rounded-xl bg-amber-400 text-amber-900 border border-amber-500 hover:bg-amber-500 hover:text-white transition-all flex items-center justify-center gap-2 text-xs font-black shadow-md active:scale-95 animate-pulse" title="Generar respuesta rápida">
                <span class="material-symbols-outlined text-lg">flash_on</span>
                <span class="hidden sm:inline">Flash</span>
            </button>`;
    } else {
        // --- NIVEL NOVATO: BLOQUEADO (GAMIFICACIÓN) ---
        const faltan = META_VENTAS - gestorSalesCount;
        container.innerHTML = `
            <button onclick="alertLockedFeature(${faltan})" class="h-full py-2.5 px-4 rounded-xl bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed flex items-center justify-center gap-2 text-xs font-bold" title="Bloqueado hasta la 3ra venta">
                <span class="material-symbols-outlined text-lg">lock</span>
                <span class="hidden sm:inline">Flash</span>
            </button>`;
    }
}





// Helper: Bloquear Botón (Mantiene el nombre y añade candado)
function lockButton(btn, toolName, reqLevel, salesPitch) {
    if (!btn) return;

    // Estilo visual gris
    btn.className = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl border border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 text-xs font-bold transition-all";

    // Muestra: Candado + Nombre Herramienta (Ya no dice solo "Nivel X")
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">lock</span> <span class="hidden sm:inline">${toolName}</span>`;

    // Alerta de ventas
    btn.onclick = (e) => {
        e.preventDefault();
        alert(`🔒 HERRAMIENTA BLOQUEADA: ${toolName}\n\n${salesPitch}`);
    };
    btn.removeAttribute("onclick");
    btn.title = `Bloqueado - Requiere Nivel ${reqLevel}`;
}

// Helper: Desbloquear Botón
function unlockButton(btn, icon, label, actionStr, colorClasses) {
    if (!btn) return;
    btn.className = `flex-1 xl:flex-none py-2.5 px-4 rounded-xl border transition-all flex items-center justify-center gap-2 text-xs font-bold cursor-pointer ${colorClasses}`;
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">${icon}</span> <span class="hidden sm:inline">${label}</span>`;
    btn.setAttribute("onclick", actionStr);
    btn.onclick = null;
    btn.title = label;
}

// Helper: Bloquear Botón
function lockButton(btn, label, reqLevel) {
    if (!btn) return;
    // Reseteamos clases para forzar el gris
    btn.className = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl border border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 text-xs font-bold transition-all";
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">lock</span> <span class="hidden sm:inline">Nivel ${reqLevel}</span>`;
    btn.onclick = (e) => {
        e.preventDefault();
        alert(`🔒 HERRAMIENTA BLOQUEADA\n\nNecesitas Nivel ${reqLevel} para usar '${label}'.\n¡Sigue vendiendo para desbloquear!`);
    };
    btn.removeAttribute("onclick"); // Quitamos cualquier onclick inline antiguo
}

// Helper: Desbloquear Botón
function unlockButton(btn, icon, label, actionStr, colorClasses) {
    if (!btn) return;
    // Aplicamos estilos "vivos"
    btn.className = `flex-1 xl:flex-none py-2.5 px-4 rounded-xl border transition-all flex items-center justify-center gap-2 text-xs font-bold cursor-pointer ${colorClasses}`;
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">${icon}</span> <span class="hidden sm:inline">${label}</span>`;

    // Asignamos la función
    btn.setAttribute("onclick", actionStr);
    btn.onclick = null; // Limpiamos el bloqueo manual para dejar que actúe el atributo onclick
}

// Helper para restaurar el estilo original
function restoreButtonStyle(btn, icon, label, action, colorClasses) {
    if (!btn) return;
    // Restauramos las clases base + los colores específicos
    btn.className = `flex-1 xl:flex-none py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-xs font-bold ${colorClasses}`;
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">${icon}</span> <span class="hidden sm:inline">${label}</span>`;
    btn.setAttribute('onclick', action);
    btn.onclick = null; // Limpiamos el evento bloqueado para que el atributo onclick funcione
    btn.title = label;
}



// 3. MENSAJE MOTIVACIONAL (Cuando hacen clic en el candado)
function alertLockedFeature(faltan) {
    alert(`🔒 ¡HERRAMIENTA BLOQUEADA! 🔒\n\nEl "Botón Flash" te permite responder a clientes en 3 segundos.\n\n🎯 OBJETIVO: Necesitas 3 ventas entregadas.\n📉 TE FALTAN: ${faltan} ventas.\n\n¡Sigue vendiendo para desbloquear esta ventaja injusta! 🚀`);
}
// ==========================================
// 🚀 NUEVAS FUNCIONES PRO: CRM Y PERSISTENCIA
// ==========================================



// 1. CARGA DE CLIENTES (CRM) - VERSIÓN PRIVADA
let crmClients = [];
let checkoutClientChoices = null;
let crmLoadVersion = 0;
window.addEventListener('pth:session-changed', () => {
    crmLoadVersion++;
    crmClients = [];
    checkoutClientChoices?.destroy();
    checkoutClientChoices = null;
    const search = document.getElementById('crm-search');
    if (search) search.value = '';
});

async function loadClientCRM() {
    const loadVersion = ++crmLoadVersion;
    const scopeId = window.PTHSecureData.accountId(), scopeToken = window.PTHSecureData.token();
    crmClients = [];
    renderCheckoutClientChoices();
    // Obtenemos quién está conectado
    const gestorActual = window.gestorName;
    const esAdmin = window.isAdmin;

    // Si nadie ha iniciado sesión (es cliente público), no cargamos nada por seguridad
    if (!gestorActual && !esAdmin) {
        crmClients = [];
        return;
    }

    const local = offlineStorefront.current();
    if (local) {
        crmClients = local.owner ? local.clients.map(client => ({...client})) : [];
        renderCheckoutClientChoices();
        return;
    }

    // Preparamos la consulta
    let query = supabaseClient
        .from('pedidos')
        .select('cliente, ci, telefono, direccion')
        .order('fecha', { ascending: false })
        .limit(300); // Revisamos los últimos 1000

    // The protected gateway applies the validated actor's mandatory scope.
    // Keep the narrower seller view for administrators browsing as a gestor.
    // Subgestoras need their own column, never their parent's gestor name.
    if (!esAdmin && gestorActual) {
        query = query.eq(window.currentUserData?.parent_id ? 'subgestor_nombre' : 'gestor', gestorActual);
    }
    const { data, error } = await query;
    if (loadVersion !== crmLoadVersion || scopeId !== window.PTHSecureData.accountId() || scopeToken !== window.PTHSecureData.token()) return;

    if (!data) return;

    // Filtramos duplicados por Teléfono (igual que antes)
    const uniqueMap = new Map();
    data.forEach(p => {
        if (p.telefono && !uniqueMap.has(p.telefono)) {
            uniqueMap.set(p.telefono, p);
        }
    });

    crmClients = Array.from(uniqueMap.values());

    renderCheckoutClientChoices();
    console.log(`CRM Cargado: ${crmClients.length} clientes encontrados para ${gestorActual || 'Admin'}.`);
}

function renderCheckoutClientChoices() {
    if (!document.getElementById('crm-search')) return;
    if (!checkoutClientChoices) checkoutClientChoices = window.PTHCheckoutForm.bindClients(document,{onChange:()=>window.PTHShop?.chosen()});
    checkoutClientChoices.update(crmClients);
}

// Only a current unambiguous saved option can complete the form.
function autofillClient(val) {
    return checkoutClientChoices?.select(val) || false;
}

// 3. SISTEMA DE AUTO-GUARDADO (Anti-pérdida de datos)
function checkoutAutosaveKey(id, owner = currentNewCartOwner()) {
    return owner ? 'autosave_' + id + ':' + encodeURIComponent(owner) : null;
}
function restoreAccountFormDraft(owner = currentNewCartOwner()) {
    for (const id of ['check-nombre', 'check-ci', 'check-tel', 'check-dir', 'check-houseNumber', 'check-vuelto']) {
        const el = document.getElementById(id); if (!el) continue;
        let saved; try { saved = JSON.parse(localStorage.getItem(checkoutAutosaveKey(id, owner)) || 'null'); } catch (_) {}
        const age = Date.now() - saved?.savedAt;
        el.value = owner && saved && Number.isFinite(age) && age >= 0 && age < 7 * 86400000 ? String(saved.value || '') : '';
    }
}
function initAutoSaveSystem() {
    restoreAccountFormDraft();
    for (const id of ['check-nombre', 'check-ci', 'check-tel', 'check-dir', 'check-houseNumber', 'check-vuelto']) {
        const el = document.getElementById(id); if (!el) continue;
        el.addEventListener('input', () => {
            if (window.PTHPendingCheckoutUI?.localForm()) return;
            const key = checkoutAutosaveKey(id); if (!key) return;
            try { localStorage.setItem(key, JSON.stringify({value: el.value, savedAt: Date.now()})); } catch (_) {}
        });
    }
}

function clearAutoSave() {
    // Borrar datos después de una venta exitosa
    const fields = ['check-nombre', 'check-ci', 'check-tel', 'check-dir', 'check-houseNumber', 'check-vuelto'];
    fields.forEach(id => {
        const key = checkoutAutosaveKey(id); if (key) localStorage.removeItem(key);
        localStorage.removeItem('autosave_' + id);
        const el = document.getElementById(id);
        if(el) el.value = "";
    });
    // Limpiar buscador
    const search = document.getElementById('crm-search');
    if(search) search.value = "";
}
// ==========================================
// Keep the clipboard permission in the initiating tap, even when loading the editor.
let pasteAttempt = 0;
async function magicPaste() {
    const token = window.PTHSecureData.token(), attempt = ++pasteAttempt;
    const current = () => attempt === pasteAttempt && token === window.PTHSecureData.token()
        && !document.getElementById('cart-modal').classList.contains('hidden')
        && !window.PTHPendingCheckoutUI?.cartLocked() && isGestorCatalogMode();
    if (!current()) return;
    const clipboard = Promise.resolve().then(() => navigator.clipboard.readText()).catch(() => '');
    try {
        if (!window.PTHPaste) await loadShopFeature('checkout-paste');
        const message = await clipboard;
        if (current()) window.PTHPaste.open({message,current,tariffs:tarifasMensajeria,
            changed:() => {
                recalcularTotalFinal();
                verificarDuenioAlEscribir(document.getElementById('check-tel').value);
            }
        });
    } catch {
        if (current()) alert('No se pudo abrir el lector. Puedes completar los campos a mano.');
    }
}

const shopFeatures = new Map();
function sellerAcademyAccount() {
    const profile=window.currentUserData, auth=window.PTHSecureData;
    if (!profile?.id || !auth?.token() || auth.accountId()!==profile.id || !isGestorCatalogMode() ||
        profile.rol==='mensajero' || window.PTHWorkView?.isAdminView(profile) || offlineStorefront.usingCopy()) return null;
    return profile.id;
}
// An inline shortcut uses only a lesson key and step. Never pass field values or error details.
function sellerGuideTip(host,focus,contextStep,title) {
    if (!host || !sellerAcademyAccount() || host.querySelector('[data-guide-tip]')) return;
    const link=document.createElement('button');
    link.type='button';
    link.dataset.guideTip=focus;
    link.setAttribute('aria-haspopup','dialog');
    link.style.cssText='display:block;min-height:44px;padding:6px 10px;margin-top:4px;border-radius:10px;background:#eaf2ff;color:#174888;font-size:13px;font-weight:700;line-height:1.35;text-align:left';
    link.textContent='Academia · '+title;
    link.onclick=event=>{
        event.stopPropagation();
        openSellerAcademy(link,focus,contextStep);
    };
    host.append(link);
}
async function openSellerAcademy(trigger,focus,contextStep) {
    const id=sellerAcademyAccount();
    if (!id || trigger.disabled) return;
    trigger.setAttribute('aria-busy','true');
    try {
        const academy=await import('./academy.mjs?v=20261222-d1');
        if (sellerAcademyAccount()===id) await academy.open({id,trigger,current:sellerAcademyAccount,focus,contextStep});
    } catch {
        if (sellerAcademyAccount()===id) alert('No pudimos abrir la Academia. Comprueba tu conexión e inténtalo de nuevo.');
    } finally { trigger.removeAttribute('aria-busy'); }
}
function loadShopFeature(name) {
    if (!shopFeatures.has(name)) shopFeatures.set(name,new Promise((resolve,reject)=>{
        const script = document.createElement('script');
        script.src = '/js/' + name + '.js?v=' + (name==='gestor-panel'?'20261222-academia4':name==='shop-options'?'20261221-diseno1':'20261219-entrega1');
        script.onload = resolve;
        script.onerror = () => {shopFeatures.delete(name);script.remove();reject(Error('Feature unavailable'));};
        document.head.append(script);
    }));
    return shopFeatures.get(name);
}

// Función auxiliar para poner Mayúsculas Bonitas
function toTitleCase(str) {
    return str.replace(/\w\S*/g, function(txt){
        return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
    });
}

/* ============================================== */
/*    SISTEMA DE GAMIFICACIÓN "SOLO LEVELING"     */
/*           LÓGICA DE VENTANA DESLIZANTE         */
/* ============================================== */

// Datos Maestros de Niveles
// Datos Maestros de Niveles (Actualizado)
function getLevelData(sales) {
    // --- NIVEL 10: EL TERRATENIENTE (Amarre) ---
    if (sales >= 200) return {
        lvl: 10, name: "Warlord", next: 500, color: "text-red-600",
        duration: 8760, // 1 Año
        hasShortLink: true,
        power: "Dueño de Clientes (Amarre)"
    };

    // --- NIVEL 5: EMPERADOR ---
if (sales >= 70) return {
    lvl: 5, name: "Emperador", next: 200, color: "text-purple-600",
    duration: 8760,
    hasShortLink: true,
    power: "Amarre Total" // <--- Cambiado aquí
};

    // --- NIVEL 4: MONARCA (PDF) ---
    if (sales >= 40) return {
        lvl: 4, name: "Monarca", next: 70, color: "text-emerald-500",
        duration: 4320,
        hasShortLink: true
    };

    // --- NIVEL 3: ÉLITE ---
    if (sales >= 20) return {
        lvl: 3, name: "Élite", next: 40, color: "text-indigo-500",
        duration: 2160,
        hasShortLink: true,
        power: "Radar de Riesgos"
    };

    // --- NIVEL 2: EXPERTO ---
if (sales >= 10) return {
    lvl: 2, name: "Experto", next: 20, color: "text-blue-500",
    duration: 720,
    hasShortLink: true,
    power: "Magic Studio" // <--- Agregado aquí
};

    // --- NIVEL 1: NOVATO (Flash) ---
    if (sales >= 3)  return {
        lvl: 1, name: "Novato", next: 10, color: "text-orange-500",
        duration: 720,
        hasShortLink: true
    };

    return {
        lvl: 0, name: "Iniciado", next: 3, color: "text-gray-500",
        duration: 168,
        hasShortLink: true
    };
}

async function showAgentWelcomeModal() {
    // The existing level check still controls tools; onboarding has no sales forecasts.
    window.PTHWelcome?.sync();
}

function closeWelcomeAgent() { window.PTHWelcome?.close(); }

// --- FUNCIÓN DE BLOQUEO DE HERRAMIENTAS (FALTABA ESTO) ---
// --- CORRECCIÓN: FUNCIÓN PARA DESBLOQUEAR BOTONES ---
// --- CORRECCIÓN: FUNCIÓN PARA GESTIONAR CANDADOS Y MENSAJES ---
// --- FUNCIÓN DE GESTIÓN DE CANDADOS ---
function applyLockedFeatures() {
    const level = window.currentGestorLevel || 0;
    const sales = window.gestorSalesCount || 0;

    // VALIDACIÓN MODO DIOS: Si eres tú, todo se desbloquea
    const isGodMode = window.gestorName === "Marcel Montano" || window.gestorName === "Diana" || window.isAdmin || window.PTHWorkView.canSwitch(window.currentUserData);

    // Referencias a los botones por ID
    const btnCopy = document.getElementById('btn-copy-bulk');
    const btnZip = document.getElementById('btn-zip-bulk');
    const btnPdf = document.getElementById('btn-pdf-bulk');
    const btnStudio = document.getElementById('btn-magic-studio');

    // Estilo base para botones desbloqueados
    const baseStyle = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl border transition-all flex items-center justify-center gap-2 text-xs font-bold cursor-pointer hover:scale-105 active:scale-95 shadow-sm whitespace-nowrap";

    // ======================================================
    // SIEMPRE DESBLOQUEADO (FRICCIÓN CERO PARA COMPARTIR)
    // ======================================================
    if (btnCopy) {
        btnCopy.className = `${baseStyle} bg-white text-indigo-600 border-indigo-100 hover:bg-indigo-50`;
        btnCopy.innerHTML = `<span class="material-symbols-outlined text-lg">campaign</span> <span>Mensaje</span>`;
        btnCopy.title = "Crear mensaje de ofertas para WhatsApp";
        btnCopy.onclick = function() { copyCategoryOffers(); };
    }

    // ------------------------------------------------------
    // NIVEL 2 (10 Ventas): PACK DE FOTOS
    // ------------------------------------------------------
    if (level >= 2 || isGodMode) {
        if (btnZip) {
            btnZip.className = `${baseStyle} bg-white text-blue-600 border-blue-100 hover:bg-blue-50`;
            btnZip.innerHTML = `<span class="material-symbols-outlined text-lg">folder_zip</span> <span>Fotos</span>`;
            btnZip.title = "Descargar Pack Fotos";
            btnZip.onclick = function() { downloadCategoryPhotos(); };
        }
    } else {
        lockButton(btnZip, "Pack Fotos", 2, "Descarga 50 fotos en un clic.");
    }

    // Catálogo PDF profesional: disponible para todos los gestores,
    // subgestores y administradores con una sesión válida.
    const hasCatalogAccess = Boolean(localStorage.getItem('pth_session'));
    if (hasCatalogAccess) {
        if (btnPdf) {
            btnPdf.className = `${baseStyle} bg-red-50 text-red-600 border-red-100 hover:bg-red-500 hover:text-white`;
            btnPdf.innerHTML = `<span class="material-symbols-outlined text-lg">picture_as_pdf</span> <span>PDF</span>`;
            btnPdf.title = "Crear catálogo PDF profesional";
            btnPdf.onclick = function() { downloadCatalogPDF(); };
        }
    } else {
        lockButton(btnPdf, "Catálogo PDF", 0, "Inicia sesión como gestor para acceder.");
    }

    // MAGIC STUDIO: disponible para todos los gestores y administradores
    // con una sesión válida, sin requisitos de nivel ni promociones.
    const hasStudioAccess = Boolean(localStorage.getItem('pth_session'));

    if (hasStudioAccess) {
        if(btnStudio) {
            btnStudio.className = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white border border-purple-400 flex items-center justify-center gap-2 shadow-lg shadow-purple-500/30 transition-all hover:scale-105 active:scale-95 cursor-pointer";
            btnStudio.innerHTML = `<span class="material-symbols-outlined text-xl">auto_fix</span><span class="hidden md:inline text-xs font-black">Magic Studio</span>`;
            btnStudio.title = "Magic Studio - Activo para todos los gestores";
            btnStudio.onclick = function() { goToStudio(); };
        }
    } else {
        lockButton(btnStudio, "Magic Studio", 0, "Inicia sesión como gestor para acceder.");
    }
}



// Función auxiliar simple para bloquear
function lockButtonDirect(btn, name, lvl) {
    btn.className = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl border border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 text-xs font-bold";
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">lock</span> <span class="hidden sm:inline">${name}</span>`;
    btn.onclick = function(e) {
        e.preventDefault();
        alert(`🔒 Bloqueado: Sube a Nivel ${lvl} para usar ${name}.`);
    };
}

// Helper simple para bloquear
function lockButtonDirect(btn, toolName, reqLevel) {
    if (!btn) return;
    btn.className = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl border border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 text-xs font-bold transition-all";
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">lock</span> <span class="hidden sm:inline">${toolName}</span>`;
    btn.onclick = function(e) {
        e.preventDefault();
        alert(`🔒 HERRAMIENTA BLOQUEADA: ${toolName}\n\nNecesitas Nivel ${reqLevel} para usar esto.\n¡Sigue vendiendo!`);
    };
}

// Helper simple solo para bloquear (el desbloqueo ya lo hicimos arriba manual)
function lockButton(btn, toolName, reqLevel, salesPitch) {
    if (!btn) return;
    btn.className = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl border border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 text-xs font-bold transition-all";
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">lock</span> <span class="hidden sm:inline">${toolName}</span>`;
    btn.onclick = (e) => {
        e.preventDefault();
        alert(`🔒 HERRAMIENTA BLOQUEADA: ${toolName}\n\n${salesPitch}\n\n🎯 Necesitas Nivel ${reqLevel}.`);
    };
    btn.title = `Bloqueado - Requiere Nivel ${reqLevel}`;
}

// Helpers visuales (Necesarios para que funcione lo de arriba)
function lockButtonVisual(btn, icon, text, lockText) {
    if(!btn) return;
    btn.onclick = () => alert(`⚠️ HERRAMIENTA BLOQUEADA\n\nNecesitas subir de nivel para usar '${text}'.\nSigue vendiendo para desbloquear.`);
    btn.classList.add('opacity-50', 'cursor-not-allowed', 'bg-gray-100');
    btn.classList.remove('hover:border-indigo-500', 'hover:text-indigo-600', 'hover:bg-indigo-50');
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">lock</span> <span class="hidden sm:inline">${lockText}</span>`;
}

/* ============================================== */
/*    LÓGICA DE BLOQUEO DE HERRAMIENTAS (PRO)     */
/* ============================================== */



// Helper: Bloquear Botón (Mantiene el nombre y añade candado)
function lockButton(btn, toolName, reqLevel, salesPitch) {
    if (!btn) return;

    // Forzamos el estilo GRIS y Cursor de bloqueo
    btn.className = "flex-1 xl:flex-none py-2.5 px-4 rounded-xl border border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 text-xs font-bold transition-all";

    // Ponemos el nombre de la herramienta (NO "Nivel X")
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">lock</span> <span class="hidden sm:inline">${toolName}</span>`;

    // Eliminamos onclick anterior y ponemos la alerta nueva
    btn.removeAttribute("onclick");
    btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        alert(`🔒 HERRAMIENTA BLOQUEADA: ${toolName}\n\n${salesPitch}`);
    };
    btn.title = `Bloqueado - Requiere Nivel ${reqLevel}`;
}

// Helper: Desbloquear Botón
// Helper: Desbloquear Botón (CORREGIDO PARA VERSE EN MÓVIL)
function unlockButton(btn, icon, label, actionStr, colorClasses) {
    if (!btn) return;

    // 1. Estilos: Añadimos 'shadow-sm' y aseguramos que se vea bien
    btn.className = `flex-1 py-2.5 px-4 rounded-xl border transition-all flex items-center justify-center gap-2 text-xs font-bold cursor-pointer hover:scale-105 active:scale-95 shadow-sm ${colorClasses}`;

    // 2. HTML: Quitamos 'hidden sm:inline' para que el texto SIEMPRE se vea
    btn.innerHTML = `<span class="material-symbols-outlined text-lg">${icon}</span> <span>${label}</span>`;

    // 3. Acción: Asignamos el clic correctamente
    btn.setAttribute("onclick", actionStr);
    btn.onclick = null; // Limpiamos bloqueos anteriores
    btn.title = label;
}

// 1. CHEQUEO PRINCIPAL (Se llama al cargar el Dashboard)
// 1. CHEQUEO PRINCIPAL (Se llama al cargar el Dashboard)
// 1. CHEQUEO PRINCIPAL (Se llama al cargar el Dashboard)
// --- CORRECCIÓN: FUNCIÓN PARA VERIFICAR NIVEL ---
async function checkGamificationStatus() {
    const gestor = window.gestorName;
    if (!gestor) return;

    // --- MODO DIOS (Para ti) ---
    if (gestor === "Marcel Montano" || gestor === "Diana") {
    window.currentGestorLevel = 5;

        renderFlashButton();
        applyLockedFeatures();
        return;
    }

    // Un subgestor conserva su progreso por sus propias ventas, aunque el
    // pedido financiero pertenezca a su gestor principal.
    const hierarchy = await resolveSalesHierarchy(gestor);
    let levelQuery = supabaseClient
        .from('pedidos')
        .select('id', { count: 'exact' })
        .eq('estado', 'Entregado');
    levelQuery = hierarchy?.isSubgestor
        ? levelQuery.eq('subgestor_nombre', gestor)
        : levelQuery.eq('gestor', gestor);
    const { count, error } = await levelQuery;

    if (error) {
        console.error("Error obteniendo nivel:", error);
        return;
    }

    const sales = count || 0;

    // 1. Guardar el nivel en una variable global para que todos la vean
    const levelData = getLevelData(sales);
    window.currentGestorLevel = levelData.lvl;
    window.gestorSalesCount = sales;

    // 2. Actualizar la tarjeta azul de arriba


    // 3. ¡IMPORTANTE! Forzar el desbloqueo de los botones
    renderFlashButton();     // Desbloquea el rayito amarillo
    applyLockedFeatures();   // Desbloquea Texto, Fotos y PDF

    console.log(`Nivel detectado: ${window.currentGestorLevel} con ${sales} ventas.`);
}

function renderFlashButton() {
    const container = document.getElementById('container-flash-btn');
    if (!container) return;
    const hasSellerSession = Boolean(localStorage.getItem('pth_session'));

    if (hasSellerSession) {
        container.innerHTML = `
            <button onclick="generateFlashResponse()" class="w-full h-full py-2.5 px-4 rounded-xl bg-amber-400 text-amber-900 border border-amber-500 hover:bg-amber-500 hover:text-white transition-all flex items-center justify-center gap-2 text-xs font-black shadow-md active:scale-95" title="Crear una respuesta rápida para WhatsApp">
                <span class="material-symbols-outlined text-lg">flash_on</span>
                <span class="hidden sm:inline">Flash</span>
            </button>`;
    } else {
        container.innerHTML = '';
    }
}

// Helpers visuales para el modal
function unlockButtonsInCard(card) {
    const btns = card.querySelectorAll('button');
    btns.forEach(btn => {
        btn.classList.remove('btn-tool-locked');
        btn.classList.add('text-xs', 'font-bold', 'text-gray-700', 'bg-white', 'border', 'border-gray-200', 'shadow-sm', 'px-3', 'py-2', 'rounded-lg', 'w-full', 'flex', 'items-center', 'gap-2', 'hover:bg-blue-50', 'hover:text-primary', 'transition-all');
        // Quitamos la alerta de bloqueo
        btn.onclick = null;
        // Aquí podrías poner la función real si existiera, ej: btn.onclick = functionRef;
    });
}

function lockButtonsInCard(card) {
    // Ya vienen con la clase btn-tool-locked del HTML
}

function alertLockedInfo(title, desc) {
    alert(`🔒 ¡HERRAMIENTA BLOQUEADA!\n\n${title}\n${desc}\n\nSube de nivel para desbloquear.`);
}

/* ============================================== */
/*        LÓGICA DEL "ENLACE VITAL"               */
/* ============================================== */

// 1. Guardar Referido al entrar (INIT)
// ==============================================
// LÓGICA DE REFERIDOS: ÚLTIMO CLIC GANA (LAST CLICK WINS)
// ==============================================

async function initSmartReferral() {
    const incoming = window.PTHAffiliate.incoming();
    if (!incoming) { window.PTHAffiliate.read(); return; }
    try {
        const hierarchy = await resolveSalesHierarchy(incoming.nombre, true);
        // Preserve legacy names with shared catalogue ownership; never resolve aliases.
        const profile = hierarchy?.agent;
        if (window.PTHAffiliate.incoming()?.nombre !== incoming.nombre) return;
        const record = profile ? {...profile, telefono: profile.telefono || incoming.telefono || ''} : incoming;
        referrerData = window.PTHAffiliate.remember(record);
    } catch (_) { /* A failed lookup does not replace attribution with another account. */ }
}

function checkExpiration() { window.PTHAffiliate.read(); }

async function getActiveReferrer() {
    // This browser remembers the most recent referral until another link or
    // storage removal. Order eligibility still uses live server authorization.
    return window.PTHAffiliate.read();
}

async function magicPasteProduct() {
    try {
        const text = await navigator.clipboard.readText();
        if (!text) return alert("⚠️ El portapapeles está vacío.");

        const cleanText = text.trim();
        const lines = cleanText.split('\n').filter(line => line.trim() !== '');

        // 1. NOMBRE (Primera línea limpia)
        let nombre = lines[0].replace(/\*/g, '').trim();

        // 2. PRECIO (Busca números grandes o 'usd')
        const priceMatch = cleanText.match(/Precio\s*[:\s]*(\d+)|(\d+)\s*usd/i);
        let precio = priceMatch ? (priceMatch[1] || priceMatch[2]) : "";

        // 3. MENSAJERÍA (LÓGICA MEJORADA: Captura la frase completa)
        let envio = "";
        // Buscamos línea por línea alguna que hable de mensajería
        for (let line of lines) {
            const lower = line.toLowerCase();
            if (lower.includes('mensajería') || lower.includes('envío') || lower.includes('transporte')) {
                // Borramos la palabra "Mensajería:" del inicio y guardamos el resto
                envio = line.replace(/^(mensajería|envío|transporte)\s*[:.-]*\s*/i, '').trim();
                break; // Ya la encontramos, dejamos de buscar
            }
        }
        // Si no encontró nada en las líneas, busca si dice "gratis" en algún lado
        if (!envio && cleanText.toLowerCase().includes('gratis')) {
            envio = "Gratis (Consultar zonas)";
        }
        if (!envio) envio = "Consultar"; // Valor por defecto

        // 4. GARANTÍA
        const warMatch = cleanText.match(/Garantía\s*[:\s]*(.+)/i);
        let garantia = warMatch ? warMatch[1].trim() : "Sí";

        // 5. CATEGORÍA AUTOMÁTICA
        let cat = "VARIOS";
        const lowerText = cleanText.toLowerCase();
        if(lowerText.includes('lavadora') || lowerText.includes('secadora')) cat = "LAVADO";
        else if(lowerText.includes('nevera') || lowerText.includes('freezer')) cat = "REFRIGERACIÓN";
        else if(lowerText.includes('split') || lowerText.includes('aire')) cat = "CLIMATIZACIÓN";
        else if(lowerText.includes('cocina') || lowerText.includes('horno')) cat = "COCINA";

        // 6. RELLENAR EL FORMULARIO
        document.getElementById('p-nombre').value = nombre;
        document.getElementById('p-precio').value = precio;
        document.getElementById('p-categoria').value = cat;
        document.getElementById('p-garantia').value = garantia;

        // AQUI RELLENAMOS EL NUEVO CAMPO VISIBLE
        document.getElementById('p-mensajeria').value = envio;

        // Comisión sugerida
        document.getElementById('p-comision').value = (precio > 100) ? 15 : 5;

        // Descripción en Editor
        ProductDescriptionEditorApi.writeProductDescription(cleanText.replace(/\n/g, '<br>'), { editor: quill });

    } catch (err) {
        console.error(err);
        alert("⚠️ Error al leer portapapeles.");
    }
}

// --- SISTEMA DE PERSISTENCIA DE TASA ---

// 1. Ejecutar al cargar la página
window.addEventListener('load', () => {
});

// --- CARGA DE TASA DESDE LA NUBE ---


// 2. Modificar la función updateGlobalRate existente
// --- GUARDAR TASA EN LA NUBE ---


// --- FUNCIÓN COPIAR DESCRIPCIÓN SIMPLE (NIVEL 0) ---
// --- FUNCIÓN COPIAR DESCRIPCIÓN SIMPLE (CORREGIDA) ---
// Ahora recibimos el botón (btnElement) como parámetro
function copySimpleDesc(btnElement) {
    if(!selectedProduct) return;
    if (!Object.prototype.hasOwnProperty.call(selectedProduct, 'descripcion')) {
        const product = selectedProduct;
        return ensureProductDescriptions([product]).then(() => {
            if (selectedProduct === product) copySimpleDesc(btnElement);
        }).catch(error => alert(error.message));
    }
    trackSpy('COPIO_INFO', selectedProduct.nombre);

    // --- 1. LÓGICA DE LIMPIEZA INTELIGENTE ---
    let rawHtml = selectedProduct.descripcion || "Sin descripción detallada.";

    // Reemplazamos etiquetas HTML por saltos de línea y viñetas
    let descFormateada = rawHtml
        .replace(/<br\s*\/?>/gi, "\n")       // <br> se convierte en Salto
        .replace(/<\/p>/gi, "\n\n")          // Fin de párrafo </p> se convierte en Doble Salto
        .replace(/<\/div>/gi, "\n")          // Fin de div se convierte en Salto
        .replace(/<li>/gi, "• ")             // <li> se convierte en viñeta
        .replace(/<\/li>/gi, "\n")           // Fin de item de lista se convierte en Salto
        .replace(/&nbsp;/g, " ");            // Espacios raros se convierten en normales

    // Ahora sí, quitamos cualquier otra etiqueta HTML sobrante (negritas, colores, etc)
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = descFormateada;
    const descLimpia = tempDiv.textContent || tempDiv.innerText || "";

    // --- 2. CONSTRUCCIÓN DEL MENSAJE ---
    const texto =
`📦 *${selectedProduct.nombre}*

📝 *Detalles:*
${descLimpia.trim()}

💰 *Precio:* $${selectedProduct.precio} USD
🛡️ *Garantía:* ${selectedProduct.garantia || 'Sí'}
🚚 *Mensajería:* ${selectedProduct.mensajeria || 'Consultar'}`;

    // --- 3. COPIAR AL PORTAPAPELES ---
    navigator.clipboard.writeText(texto).then(() => {
        const original = btnElement.innerHTML;

        // Feedback visual (Botón verde)
        btnElement.innerHTML = `<span class="material-symbols-outlined text-xl text-green-500">check</span>Copiado`;
        btnElement.classList.add("border-green-500", "text-green-500");

        setTimeout(() => {
            btnElement.innerHTML = original;
            btnElement.classList.remove("border-green-500", "text-green-500");
        }, 2000);

    }).catch(err => {
        alert("Error al copiar: " + err);
    });
}

function customerPhoneCandidates(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    const candidates = new Set();
    if (!digits) return [];

    candidates.add(digits);
    // La tabla histórica usa 8 dígitos para Cuba. Conservamos ambos formatos.
    if (digits.startsWith('53') && digits.length === 10) candidates.add(digits.slice(2));
    if (digits.length === 8) candidates.add('53' + digits);
    return [...candidates];
}

function canonicalCustomerPhone(phone) {
    const candidates = customerPhoneCandidates(phone);
    if (!candidates.length) return '';
    const cubanLocal = candidates.find(value => value.length === 8);
    return cubanLocal || candidates[0];
}

async function findPermanentCustomerOwner(phone) {
    const candidates = customerPhoneCandidates(phone);
    if (!candidates.length) return null;

    let { data, error } = await supabaseClient
        .from('customer_bindings')
        .select('phone, agent_name, protected_until, last_activity_at, last_activity_type, last_purchase_at')
        .in('phone', candidates)
        .limit(1);

    // Compatibilidad mientras se ejecuta customer-protection.sql en Supabase.
    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const legacy = await supabaseClient
            .from('customer_bindings')
            .select('phone, agent_name')
            .in('phone', candidates)
            .limit(1);
        data = legacy.data;
        error = legacy.error;
    }

    if (error) {
        console.error('No se pudo consultar la protección del cliente:', error);
        return null;
    }
    const binding = data?.[0] || null;
    if (!binding) return null;
    return {
        ...binding,
        isActive: true,
        daysRemaining: null
    };
}

async function recordCustomerClosure(phone, agentName, orderId = null) {
    const validAgent = typeof agentName === 'string' && agentName.trim() && agentName !== 'Venta Directa' && agentName !== 'Directo';
    if (!validAgent || !canonicalCustomerPhone(phone)) return { owner: null, created: false, transferred: false };
    // Compatibilidad de lectura: el servidor ya confirmó pedido y asignación en
    // la misma transacción. Un cierre posterior nunca transfiere al propietario.
    const existing = await findPermanentCustomerOwner(phone);
    return { owner: existing?.agent_name || null, created: false, transferred: false };
}

async function renewCustomerProtection(phone, agentName, activityType = 'seguimiento_registrado') {
    try {
        if (!window.PTHSecureData?.customerBinding) return { renewed: false, error: { code: 'CUSTOMER_BINDING_UNAVAILABLE' } };
        // Identity, ownership, activity type and time are verified on the server.
        const result = await window.PTHSecureData.customerBinding({ operation: 'renew', phone });
        if (result.error) return { renewed: false, error: result.error };
        if (result.data?.renewed !== true) return { renewed: false, error: { code: 'INVALID_RESPONSE' } };
        protectedCustomerCountOwner = null;
        return { renewed: true };
    } catch (error) {
        return { renewed: false, error };
    }
}

window.renewCustomerProtection = renewCustomerProtection;

async function obtenerDuenoReal(telefonoCliente) {
    // Escudo protector: Solo acepta nombres reales, rechaza espacios en blanco
    const esValido = (nombre) => nombre && typeof nombre === 'string' && nombre.trim() !== "";

    // 1. Quien realiza el cierre completo recibe la nueva comisión.
    if (esValido(window.gestorName)) return window.gestorName;

    // 2. Un cliente que compra desde el enlace del gestor está siendo cerrado por él.
    const referrer = await getActiveReferrer();
    if (referrer && esValido(referrer.nombre)) {
        const hierarchy = await resolveSalesHierarchy(referrer.id || referrer.nombre);
        return referrer.id || hierarchy?.agent?.id || referrer.nombre;
    }

    // 3. Si compra directamente, conserva para siempre al gestor que lo captó.
    if (telefonoCliente) {
        const binding = await findPermanentCustomerOwner(telefonoCliente);
        if (binding?.isActive && esValido(binding.agent_name)) return binding.agent_name;
    }

    // 4. SIN DUEÑO (TRÁFICO ORGÁNICO)
    // La IP no decide comisiones: puede representar una casa o red compartida.
    // Si nadie trajo a este cliente, la venta va directamente a la tienda.
    return "Venta Directa";
}

// --- SÚPER FUNCIÓN IA: MULTI-FOTO + CATEGORÍAS INTELIGENTES ---
// --- SÚPER FUNCIÓN IA: MULTI-FOTO + CATEGORÍAS INTELIGENTES ---
async function superMagicAI() {
    const btn = event.currentTarget;
    const originalContent = btn.innerHTML;

    // --- 0. GESTIÓN DE API KEY SEGURA ---
    // Intentamos recuperar la clave del navegador
    let apiKey = localStorage.getItem('pth_gemini_api_key');

    // Si no existe, la pedimos al usuario
    if (!apiKey) {
        apiKey = prompt("🔑 CONFIGURACIÓN INICIAL:\n\nPara usar la IA, introduce tu API KEY de Google Gemini.\n(Solo se te pedirá esta vez y se guardará en tu navegador).");

        if (!apiKey || apiKey.trim() === "") {
            return alert("⚠️ Se requiere una API Key válida para continuar.");
        }
        // Guardamos la clave limpia
        localStorage.setItem('pth_gemini_api_key', apiKey.trim());
    }

    // --- 1. OBTENER CATEGORÍAS ---
    const listaOrigen = (typeof inventoryRawAdmin !== 'undefined' && inventoryRawAdmin.length > 0) ? inventoryRawAdmin : productosRaw;
    let categoriasTexto = "VARIOS";
    if (listaOrigen && listaOrigen.length > 0) {
        const catsUnicas = [...new Set(listaOrigen.map(p => p.categoria ? p.categoria.toUpperCase().trim() : 'VARIOS'))];
        categoriasTexto = catsUnicas.join(', ');
    }

    // --- 2. DATOS DE ENTRADA ---
    let clipboardText = "";
    try { clipboardText = await navigator.clipboard.readText(); } catch (e) { }

    const imageParts = [];
    let photosFound = 0;
    for (let i = 0; i < 4; i++) {
        const input = document.getElementById(`file-${i}`);
        if (input && input.files && input.files[0]) {
            const base64Data = await fileToBase64(input.files[0]);
            imageParts.push({ inline_data: { mime_type: input.files[0].type, data: base64Data } });
            photosFound++;
        }
    }

    if (!clipboardText && photosFound === 0) {
        return alert("⚠️ Falta información: Copia texto o sube fotos.");
    }

    btn.disabled = true;
    btn.innerHTML = `<div class="flex items-center gap-2"><span class="loader w-4 h-4 border-white"></span><span>Analizando...</span></div>`;

    try {
        // --- 3. PROMPT ---
        const parts = [];
        let prompt = `Eres un asistente experto en inventario de electrodomésticos.
        CATEGORÍAS EXISTENTES: [ ${categoriasTexto} ].
        INSTRUCCIONES:
        1. Analiza el Texto y las Fotos.
        2. Elige una categoría de la lista dada. Si no encaja, usa VARIOS.
        3. Extrae Nombre, Precio (solo numero), Garantía y Mensajería.
        4. Genera una descripción HTML vendedora usando emojis.

        Responde SOLO con este JSON (sin markdown):
        {
            "nombre": "Nombre producto",
            "precio": 0,
            "categoria": "CATEGORIA",
            "garantia": "Garantía",
            "mensajeria": "Info envío",
            "descripcion_html": "<p>Detalles...</p>"
        }`;

        parts.push({ text: prompt });
        if (clipboardText) parts.push({ text: `TEXTO PORTAPAPELES: ${clipboardText}` });
        imageParts.forEach(imgPart => parts.push(imgPart));

        // --- 4. PETICIÓN A GOOGLE (USANDO LA KEY DEL USUARIO) ---
        // Usamos el modelo gemini-1.5-flash que es el estándar actual gratuito
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;


        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: parts }] })
        });

        if (!response.ok) {
            const errorData = await response.json();

            // Si el error es de permiso (Key invalida o bloqueada), borramos la key para pedirla de nuevo
            if (response.status === 400 || response.status === 403) {
                localStorage.removeItem('pth_gemini_api_key');
                throw new Error("La API Key introducida no es válida o ha sido revocada. Por favor, inténtalo de nuevo para introducir una nueva.");
            }

            console.error("ERROR GOOGLE:", errorData);
            throw new Error(`Google dice: ${errorData.error.message}`);
        }

        const data = await response.json();

        // --- 5. PROCESAR ---
        if(!data.candidates || data.candidates.length === 0) throw new Error("La IA no devolvió resultados.");

        const rawText = data.candidates[0].content.parts[0].text;
        const jsonString = rawText.replace(/```json|```/g, '').trim();
        const resultado = JSON.parse(jsonString);

        // Rellenar campos
        document.getElementById('p-nombre').value = resultado.nombre || "";
        document.getElementById('p-precio').value = resultado.precio || "";
        document.getElementById('p-categoria').value = resultado.categoria || "VARIOS";
        document.getElementById('p-garantia').value = resultado.garantia || "";
        if(document.getElementById('p-mensajeria')) document.getElementById('p-mensajeria').value = resultado.mensajeria || "";

        const precioNum = parseFloat(resultado.precio) || 0;
        document.getElementById('p-comision').value = (precioNum > 100) ? 15 : 5;

        ProductDescriptionEditorApi.writeProductDescription(resultado.descripcion_html || '', { editor: quill });

        btn.className = "w-2/3 bg-green-500 text-white py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2";
        btn.innerHTML = `¡ÉXITO!`;
        setTimeout(() => { btn.className = originalContent; btn.innerHTML = originalContent; btn.disabled = false; }, 2000);

    } catch (error) {
        console.error(error);
        alert("❌ ERROR IA:\n" + error.message);
        btn.innerHTML = originalContent;
        btn.disabled = false;
    }
}

// Función auxiliar (Asegúrate de tenerla en el código, si ya la tienes no la dupliques)
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// --- LÓGICA NIVEL 4: MEJOR HORARIO (Basado en pedidos del gestor) ---
function getPeakSalesTime(misPedidos) {
    if (!misPedidos || misPedidos.length === 0) return "Sin datos";

    // Creamos un mapa de 24 horas
    const horasConteo = Array(24).fill(0);

    misPedidos.forEach(p => {
        const fecha = new Date(p.fecha || p.created_at);
        const hora = fecha.getHours();
        horasConteo[hora]++;
    });

    // Encontramos la hora con más pedidos
    const maxVentas = Math.max(...horasConteo);
    const horaPico = horasConteo.indexOf(maxVentas);

    // Formateamos el rango (Ej: 14:00 - 16:00)
    const inicio = horaPico;
    const fin = (horaPico + 2) % 24;

    const format = (h) => h === 0 ? "12 AM" : h > 12 ? `${h - 12} PM` : `${h} AM`;

    return `${format(inicio)} - ${format(fin)}`;
}

// --- LÓGICA NIVEL 3: RADAR DE TENDENCIAS (Global - Últimos 7 días) ---
function getGlobalTrendRadar(todosLosPedidos) {
    if (!todosLosPedidos || todosLosPedidos.length === 0) return "Analizando mercado...";

    const hace7Dias = new Date();
    hace7Dias.setDate(hace7Dias.getDate() - 7);

    // Filtramos solo pedidos recientes para detectar "Tendencia", no historia
    const pedidosRecientes = todosLosPedidos.filter(p => new Date(p.fecha || p.created_at) >= hace7Dias);

    const conteoProductos = {};
    pedidosRecientes.forEach(p => {
        // Limpiamos el nombre del producto (ej: "1x Split..." -> "Split")
        let nombre = p.producto.replace(/^\d+x\s+/, '').split('[')[0].trim();
        conteoProductos[nombre] = (conteoProductos[nombre] || 0) + 1;
    });

    // Ordenamos y tomamos los 3 mejores
    return Object.entries(conteoProductos)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([name, count]) => ({ name, count }));
}

// 1. Cargar gestores pendientes (Llamar esto dentro de loadAdminData)
// Variables globales para los filtros
let globalAgentsList = [];
let currentAgentFilter = 'TODOS';



// Función para aplicar filtros visuales
function filterAgents(tipo, btn) {
    currentAgentFilter = tipo;

    // Actualizar estilo de botones
    document.querySelectorAll('.btn-agent-filter').forEach(b => {
        b.classList.remove('bg-slate-800', 'text-white', 'shadow-lg', 'border-slate-700');
        b.classList.add('bg-white', 'text-gray-500', 'border-gray-200');
    });

    // Activar el botón presionado
    btn.classList.remove('bg-white', 'text-gray-500', 'border-gray-200');
    btn.classList.add('bg-slate-800', 'text-white', 'shadow-lg', 'border-slate-700');

    renderAgentTeamTable();
}

// Función que dibuja la tabla


async function generarComprobanteVenta(datosPedido, accion, button) {
    const session=window.PTHSecureData.token(),owner=checkoutScope();
    const valid=()=>session===window.PTHSecureData.token()&&owner===checkoutScope();
    if(button?.disabled)return;
    const previous=button?.innerHTML;
    if(button){
        button.disabled=true;
        button.setAttribute('aria-busy','true');
        button.textContent='Preparando PDF…';
    }
    try{
        await Promise.all([window.PTHAssets.load('prefactura'),window.PTHAssets.load('pdf')]);
        if(!valid())return;
        await window.PTHOrderDocument.issue(datosPedido,accion,
            async key=>(await resolveSalesHierarchy(key))?.agent,valid);
    }catch(_){
        if(valid())alert('No se pudo preparar el PDF. El pedido no ha cambiado. Reintenta con conexión desde el historial.');
    }finally{
        if(button){
            button.disabled=false;
            button.removeAttribute('aria-busy');
            button.innerHTML=previous;
        }
    }
}

// Función para verificar si un teléfono ya pertenece a un Gestor Nivel 5
async function checkCustomerOwnership(phone) {
    if (!phone) return null;
    try {
        const { data, error } = await supabaseClient
            .from('customer_bindings')
            .select('agent_name')
            .eq('phone', phone.replace(/\D/g, ''))
            .single();

        if (data && data.agent_name) {
            console.log("💎 Cliente vinculado permanentemente a:", data.agent_name);
            return data.agent_name;
        }
    } catch (e) {
        // console.log("Cliente sin dueño previo");
    }
    return null;
}

// Función para dejar rastro de IP al usar un link
// --- COPIA ESTO EN index.html (Reemplaza la función antigua) ---

async function registrarRastroIP(nombreGestor) {
    if (!nombreGestor) return;

    let ip = "";
    let pais = "Desconocido";

    try {
        // USAMOS ESTA API QUE ES MÁS FIABLE Y GRATUITA
        const res = await fetch('https://ipwho.is/');
        const data = await res.json();

        if (data.success) {
            ip = data.ip;
            pais = data.country || "Desconocido"; // Aquí obtenemos el país real
        } else {
            // Si falla, intentamos solo obtener la IP
            const res2 = await fetch('https://api.ipify.org?format=json');
            const data2 = await res2.json();
            ip = data2.ip;
        }
    } catch (e) {
        console.error("Error obteniendo ubicación:", e);
        return;
    }

    try {
        const fingerprint = navigator.userAgent + "|" + screen.width;
        // Cooldown de 30 minutos para no saturar
        const margenTiempo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

        // Verificar si ya existe reciente
        const { data: existente } = await supabaseClient
            .from('link_analytics')
            .select('id')
            .eq('agent_name', nombreGestor)
            .eq('ip_address', ip)
            .gte('timestamp', margenTiempo)
            .limit(1);

        // Guardar si es nuevo
        if (!existente || existente.length === 0) {
            const ua = navigator.userAgent;
            const tipoDispositivo = /Mobi|Android/i.test(ua) ? 'Móvil' : 'Escritorio';
            const sistemaOperativo = ua.includes("Win") ? "Windows" : ua.includes("Mac") ? "MacOS" : "Móvil";

            // AQUÍ GUARDAMOS EL PAÍS REAL EN LA BASE DE DATOS
            await supabaseClient.from('link_analytics').insert([{
                agent_name: nombreGestor,
                ip_address: ip,
                pais: pais,
                device_type: tipoDispositivo,
                os: sistemaOperativo,
                browser: fingerprint,
                timestamp: new Date().toISOString()
            }]);
            console.log(`📍 Rastro registrado: ${ip} (${pais})`);
        }
    } catch (e) {
        console.error("Error guardando rastro:", e);
    }
}

// Función para buscar si una IP tiene dueño en las últimas 48 horas
async function buscarDuenoPorIP() {
    try {
        const res = await fetch('https://api.ipify.org?format=json');
        const { ip } = await res.json();

        // Generamos la misma huella para comparar
        const fingerprint = navigator.userAgent + "|" + screen.width;

        // Buscamos en las últimas 24 horas (más estricto es mejor)
        const limiteTiempo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

        const { data } = await supabaseClient
            .from('link_analytics')
            .select('agent_name')
            .eq('ip_address', ip)
            .eq('browser', fingerprint) // <--- COMPARAMOS LA HUELLA EXACTA AQUÍ
            .gte('timestamp', limiteTiempo)
            .order('timestamp', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (data) {
            console.log(`🕵️ Detectado por Huella Digital: ${data.agent_name}`);
            return data.agent_name;
        }
        return null;
    } catch (e) { return null; }
}

// --- NUEVA FUNCIÓN: GRÁFICA DE ORIGEN DE VENTAS ---
function renderSourceChart(ventas) {
    const existingChart = document.getElementById('chart-sources-container');
    if (existingChart) existingChart.remove();
    renderGestorPerformance(ventas);
}
function esMensajeriaAmbigua(texto) {
    if (!texto) return false;
    const t = texto.toLowerCase();
    // Palabras clave que indican que no hay un precio fijo simple
    return t.includes('consultar') || t.includes('adicional') || t.includes('periferia') || t.includes('depende') || t.includes('variable');
}

// --- LÓGICA DE PESTAÑAS DEL DASHBOARD ---
function showDashSection(section) {
    prepareGestorDashboardLayout();
    const dashboardNode = document.getElementById('sec-dashboard');
    if (dashboardNode) dashboardNode.dataset.destination = section;
    window.PTHDashboard?.sync(section);

    // Ocultar todo
    document.getElementById('sub-dash-resumen').classList.add('hidden');
    document.getElementById('sub-dash-precios').classList.add('hidden');
    document.getElementById('sub-dash-comisiones').classList.add('hidden');
    document.getElementById('sub-dash-rendimiento').classList.add('hidden');
    document.getElementById('gestor-home')?.classList.add('hidden');
    document.querySelectorAll('#sec-dashboard > .gestor-legacy-block').forEach(block => block.classList.add('hidden'));

    // Desactivar botones
    document.getElementById('btn-dash-resumen').className = "px-4 py-2 bg-white text-gray-500 rounded-xl text-xs font-black uppercase border border-gray-100 transition-all";
    document.getElementById('btn-dash-precios').className = "px-4 py-2 bg-white text-gray-500 rounded-xl text-xs font-black uppercase border border-gray-100 transition-all";
    document.getElementById('btn-dash-comisiones').className = "shrink-0 rounded-xl border border-emerald-100 bg-white px-4 py-2 text-xs font-black uppercase text-emerald-700 transition-all";
    document.getElementById('btn-dash-rendimiento').className = "shrink-0 rounded-xl border border-blue-100 bg-white px-4 py-2 text-xs font-black uppercase text-blue-700 transition-all";

    // Activar selección
    if(section === 'resumen') {
        document.getElementById('gestor-home')?.classList.remove('hidden');
        document.getElementById('btn-dash-resumen').className = "px-4 py-2 bg-[#1a4789] text-white rounded-xl text-xs font-black uppercase shadow-md transition-all";
        document.getElementById('gestor-advanced-icon')?.classList.remove('rotate-180');
    } else if (section === 'comisiones') {
        document.getElementById('sub-dash-comisiones').classList.remove('hidden');
        document.getElementById('btn-dash-comisiones').className = "shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black uppercase text-white shadow-md transition-all";
        renderCommissionCenter();
    } else if (section === 'rendimiento') {
        document.getElementById('sub-dash-rendimiento').classList.remove('hidden');
        document.getElementById('btn-dash-rendimiento').className = "shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-black uppercase text-white shadow-md transition-all";
        renderGestorPerformance();
    } else {
        // === AQUÍ INYECTAMOS EL TEXTO SECRETO ===
        // Solo se escribe cuando el usuario entra a esta sección
        document.getElementById('sub-dash-precios').classList.remove('hidden');
        document.getElementById('btn-dash-precios').className = "px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase shadow-md transition-all";

        const esSubgestor = Boolean(window.currentUserData?.parent_id);
        const textoSecreto = esSubgestor
            ? `Estos son los precios, productos visibles y comisiones asignados por tu gestor principal.
               <br><b>No puedes modificarlos.</b> Cualquier ajuste debes coordinarlo directamente con tu gestor.`
            : `Puedes aumentar el precio de los equipos flexibles. La diferencia se suma a tu comisión. Guarda cada cambio para que se vea en tu tienda.`;

        const pricingTitle = document.querySelector('#sub-dash-precios h3');
        if (pricingTitle) pricingTitle.textContent = esSubgestor ? 'Precios y comisiones asignados' : 'Precios de mi tienda';

        const elMsg = document.getElementById('msg-instrucciones-seguro');
        if(elMsg) elMsg.innerHTML = textoSecreto;

        renderGestorPricing(); // Refrescar lista
    }
}

// --- RENDERIZAR LISTA DE EDICIÓN DE PRECIOS ---
// --- RENDERIZAR LISTA DE EDICIÓN DE PRECIOS ---
async function renderGestorPricing() {
    const container = document.getElementById('list-gestor-precios');
    if(!container) return;
    if (!window.PTHSecureData.token()) {
        container.textContent = 'Vuelve a entrar con conexión para consultar o modificar tu configuración.';
        return;
    }

    const token=window.PTHSecureData.token();
    if(container.querySelector?.('[data-price-saving]'))return;
    const stamp=container.priceRequest=(container.priceRequest||0)+1;
    const current=()=>token===window.PTHSecureData.token()&&stamp===container.priceRequest;
    container.textContent='Cargando precios…';
    let productosBase,misPrecios,esSubgestor,hierarchy;
    try {
        hierarchy=await resolveSalesHierarchy(window.gestorName);
        if(!current())return;
        esSubgestor=Boolean(hierarchy?.isSubgestor);
        const owner=hierarchy?.pricingOwnerName||window.gestorName;
        const loaded=catalogSourceProducts.length&&!offlineStorefront.usingCopy();
        const [products,prices]=await Promise.all([
            loaded?{data:catalogSourceProducts}:supabaseClient.from('productos')
                .select('id,nombre,categoria,thumbnail,precio,comision,disponible,precio_flexible')
                .eq('disponible','SI').forSession(token),
            supabaseClient.from('precios_personalizados')
                .select('id,producto_id,nuevo_precio,comision_subgestor,visible_subgestor').eq('gestor',owner).forSession(token)
        ]);
        if(!current())return;
        if(products.error||prices.error)throw products.error||prices.error;
        productosBase=products.data.filter(p=>p.disponible==='SI').sort((a,b)=>a.nombre.localeCompare(b.nombre));
        misPrecios=prices.data;
    } catch (_) {
        if(current())container.textContent='No se pudieron consultar los precios. Abre Mis precios de nuevo cuando tengas conexión.';
        return;
    }
    if(!productosBase.length){container.textContent='No hay productos en stock.';return;}
    const productosConfigurables = esSubgestor
        ? productosBase.filter(p => {
            const saved = misPrecios.find(c => c.producto_id === p.id);
            return !saved || saved.visible_subgestor !== false;
        })
        : productosBase;

    container.innerHTML = productosConfigurables.map(p => {
        const rows = misPrecios.filter(c => c.producto_id === p.id);
        const saved = rows[0];
        const isFlexible = p.precio_flexible === 'SI';

        const precioActual = isFlexible
            ? (saved ? Math.max(Number(p.precio),Number(saved.nuevo_precio)) : parseFloat(p.precio))
            : parseFloat(p.precio);

        const comisionSubgestor = saved ? parseFloat(saved.comision_subgestor) || 0 : 0;

        // --- FILTRAR VISIBILIDAD (Por defecto es visible = true) ---
        const visibleSubgestor = saved ? (saved.visible_subgestor !== false) : true;

        const gananciaBase = parseFloat(p.comision);
        const gananciaTotal = isFlexible
            ? (gananciaBase + (precioActual - parseFloat(p.precio)))
            : gananciaBase;

        const nombreSafe = gestorSafeText(p.nombre);
        const minPricePermitido = parseFloat(p.precio);

        const priceInputHtml = isFlexible && !esSubgestor
            ? `<input type="number" step="0.01" id="input-price-${p.id}" value="${precioActual}" min="${minPricePermitido}"
                  oninput="calcGainUI('${p.id}', ${p.precio}, ${p.comision}, true)"
                  class="w-full rounded-lg border-gray-200 text-xs font-black text-slate-700 px-3 py-1.5">`
            : `<input type="number" step="0.01" id="input-price-${p.id}" value="${precioActual}" disabled
                  class="w-full rounded-lg border-gray-200 bg-gray-100 text-xs font-black text-gray-400 px-3 py-1.5 cursor-not-allowed" title="Este producto tiene un precio fijo obligatorio">`;

        const badgeFlexible = isFlexible
            ? `<span class="bg-blue-100 text-blue-700 text-[8px] font-black px-1.5 py-0.5 rounded">Flexible</span>`
            : `<span class="bg-slate-100 text-slate-600 text-[8px] font-black px-1.5 py-0.5 rounded">Fijo</span>`;

        const subgestorCommInputHtml = esSubgestor
            ? `<div class="flex justify-between items-center pt-2">
                    <div>
                        <span class="block text-[9px] font-black uppercase text-slate-400">Comisión asignada por ${gestorSafeText(hierarchy.parent.nombre)}</span>
                        <span class="text-xs font-black text-emerald-500">Tu comisión $${comisionSubgestor.toFixed(2)}</span>
                    </div>
               </div>`
            : `<div>
                    <!-- INTERRUPTOR VISIBILIDAD PARA EL SUBGESTOR (AUTO-GUARDADO AL CAMBIAR) -->
                    <div class="flex justify-between items-center mb-2 border-b border-gray-150 pb-2">
                        <label for="input-visible-${p.id}" class="text-[9px] font-black uppercase text-indigo-400">Mostrar a mis subgestores</label>
                        <label class="relative inline-flex items-center cursor-pointer select-none">
                            <input type="checkbox" id="input-visible-${p.id}" ${visibleSubgestor ? 'checked' : ''} onchange="saveMyPrice('${p.id}', ${p.precio}, ${p.comision}, event)" class="sr-only peer">
                            <div class="w-7 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                        </label>
                    </div>

                    <div class="flex justify-between items-center mb-1">
                        <label for="input-sub-com-${p.id}" class="text-[9px] font-black uppercase text-purple-400">Para el subgestor (USD)</label>
                        <span id="gain-label-${p.id}" class="text-[9px] font-bold text-emerald-500">
                            Para ti $${(gananciaTotal - comisionSubgestor).toFixed(2)}
                        </span>
                    </div>
                    <div class="flex gap-2">
                        <input type="number" step="0.01" id="input-sub-com-${p.id}" value="${comisionSubgestor}" min="0" max="${gananciaTotal}"
                            oninput="calcGainUI('${p.id}', ${p.precio}, ${p.comision}, ${isFlexible})"
                            class="w-full rounded-lg border-gray-200 text-xs font-black text-slate-700 px-3 py-1.5">

                        <button type="button" id="save-price-${p.id}" aria-label="Guardar precio" onclick="saveMyPrice('${p.id}', ${p.precio}, ${p.comision}, event)"
                            class="bg-indigo-600 hover:bg-indigo-500 text-white px-4 rounded-lg font-bold text-xs shadow-md active:scale-95 transition-all">
                            Guardar
                        </button>
                    </div>
               </div>`;

        return `
        <div class="bg-white p-4 rounded-2xl border border-indigo-50 shadow-sm flex flex-col gap-3" data-price-kind="${isFlexible?'flexible':'fijo'}">
            <div class="flex gap-3">
                ${window.PTHProductImages.thumbnail(fixDriveUrl(p.thumbnail),'w-12 h-12 rounded-lg object-contain bg-gray-50')}
                <div class="overflow-hidden flex-1">
                    <div class="flex justify-between items-start gap-1">
                        <p class="text-[10px] font-bold text-gray-400 uppercase truncate">${gestorSafeText(p.categoria)}</p>
                        ${badgeFlexible}
                    </div>
                    <p class="text-xs font-black text-slate-700 leading-tight truncate mt-0.5">${nombreSafe}</p>
                    ${esSubgestor?'':`<p class="text-[10px] text-gray-500">Base $${p.precio} · Comisión base $${p.comision}</p>`}
                </div>
            </div>

            <div class="bg-gray-50 p-3 rounded-xl space-y-3">
                <!-- 1. PRECIO DE VENTA -->
                <div>
                    <label for="input-price-${p.id}" class="text-[9px] font-black uppercase text-indigo-400 block mb-1">Precio al cliente (USD)</label>
                    ${rows.length>1&&!esSubgestor?`<select class="w-full text-xs" aria-label="Configuración que deseas conservar" id="price-choice-${p.id}"><option value="">Elegir configuración…</option></select>`:''}
                    ${priceInputHtml}
                </div>

                <!-- 2. COMISIÓN Y VISIBILIDAD -->
                ${subgestorCommInputHtml}
                <p id="price-status-${p.id}" role="status" class="text-xs font-bold"></p>
            </div>
        </div>`;
    }).join('');
    window.PTHMiniPhotos?.watch(container);
    if(!esSubgestor)for(const product of productosConfigurables){
        bindPriceEditor(product,misPrecios.filter(row=>row.producto_id===product.id));
    }
}

window.calcGainUI = function(id, basePrice, baseComm, isFlexible) {
    const inputPrice = document.getElementById(`input-price-${id}`);
    const inputSubCom = document.getElementById(`input-sub-com-${id}`);
    const label = document.getElementById(`gain-label-${id}`);

    if(!inputPrice || !inputSubCom || !label) return;

    const valPrice = isFlexible ? (parseFloat(inputPrice.value) || basePrice) : basePrice;
    const valSubCom = parseFloat(inputSubCom.value) || 0;

    const extra = isFlexible ? (valPrice - basePrice) : 0;
    const totalComm = baseComm + extra;
    const parentGain = totalComm - valSubCom;

    if (valSubCom > totalComm) {
        label.innerText = `⚠️ Excede comisión total ($${totalComm.toFixed(0)})`;
        label.className = "text-red-500 text-[9px] font-bold";
    } else {
        label.innerText = `Para ti $${parentGain.toFixed(2)}`;
        label.className = "text-emerald-500 text-[9px] font-bold";
    }
}

// The server checks this snapshot under a lock. Retrying the exact same edit
// after losing a receipt cannot overwrite a newer price from another device.
function priceSnapshot(rows) {
    return rows.map(({id,nuevo_precio,comision_subgestor,visible_subgestor}) => ({
        id,nuevo_precio,comision_subgestor,visible_subgestor
    })).sort((a,b)=>a.id.localeCompare(b.id));
}
function priceStatus(editor, text, color='#475569') {
    editor.status.textContent = text;
    if (editor.status.style) editor.status.style.color=color;
}
function setPriceDraft(editor, draft) {
    editor.draft=draft;
    try {
        if (draft) sessionStorage.setItem(editor.key,JSON.stringify(draft));
        else sessionStorage.removeItem(editor.key);
    } catch (_) { /* The current tab can keep the edit in memory. */ }
}
function bindPriceEditor(p, rows) {
    const element = name => document.getElementById(name+'-'+p.id);
    const price=element('input-price'), share=element('input-sub-com'), visible=element('input-visible');
    const owner=window.currentUserData?.id;
    if (!price || !share || !visible || !owner) return;
    const editor=price.priceEditor={
        key:'pth_price_draft:'+owner+':'+p.id, owner, base:Number(p.precio),commission:Number(p.comision), token:window.PTHSecureData.token(),
        price,share,visible,button:element('save-price'),status:element('price-status'),
        expected:priceSnapshot(rows),choice:element('price-choice'),busy:false
    };
    const assign=(n,c,v)=>{
        if(p.precio_flexible==='SI') price.value=String(Math.max(Number(p.precio),Number(n)));
        share.value=String(c??0);visible.checked=v!==false;
        window.calcGainUI(p.id,Number(p.precio),Number(p.comision),p.precio_flexible==='SI');
    };
    if(editor.choice){
        editor.expected.forEach((row,i)=>{
            const option=document.createElement('option');
            option.value=String(i);
            option.textContent='$'+row.nuevo_precio+' · Comisión $'+(row.comision_subgestor??0)+' · '+(row.visible_subgestor===false?'Oculto':'Visible');
            editor.choice.appendChild(option);
        });
        editor.choice.onchange=()=>{
            const row=editor.expected[editor.choice.value];
            if(row)assign(row.nuevo_precio,row.comision_subgestor,row.visible_subgestor);
            setPriceDraft(editor,null);
            priceStatus(editor,'Revisa el precio, la comisión y la visibilidad antes de guardar.');
        };
        priceStatus(editor,'Hay varias configuraciones. Elige la que quieres conservar.','#92400e');
    }
    const edited=()=>{
        setPriceDraft(editor,null);
        priceStatus(editor,'Sin guardar','#92400e');
    };
    price.addEventListener?.('input',edited);
    share.addEventListener?.('input',edited);
    let draft;
    try { draft=JSON.parse(sessionStorage.getItem(editor.key)); } catch (_) {}
    if(draft && draft.product===p.id && Number.isFinite(draft.price) && Number.isFinite(draft.share)){
        if(editor.expected.length===1 && editor.expected[0].nuevo_precio===draft.price &&
            editor.expected[0].comision_subgestor===draft.share && editor.expected[0].visible_subgestor===draft.visible){
            setPriceDraft(editor,null);
            priceStatus(editor,'Guardado','#047857');
        } else {
            assign(draft.price,draft.share,draft.visible);
            priceStatus(editor,'Pendiente · revisa el cambio y pulsa Guardar.','#92400e');
        }
    }
}

window.saveMyPrice = async function(prodId, basePrice, baseComm, event) {
    const api=window.PTHSecureData;
    const login=()=>openLoginModal('Tu sesión venció. Vuelve a entrar para guardar el cambio.');
    const token=api.token();
    if(!token)return login();
    const editor=document.getElementById('input-price-'+prodId)?.priceEditor;
    if(!editor||editor.busy||window.currentUserData?.parent_id)return;
    const {price,share,visible,button,choice,expected}=editor;
    const current=()=>token===api.token()&&token===editor.token&&window.currentUserData?.id===editor.owner&&
        document.getElementById('input-price-'+prodId)===price;
    if(!current())return;
    const retry=event?.type==='online';
    const payload=retry?editor.draft:{product:prodId,price:Number(price.value),share:Number(share.value),
        visible:visible.checked,expected,confirm:false};
    if(!payload)return;
    if(!retry){
        if(price.value===''||!Number.isFinite(payload.price)||payload.price<basePrice||Number(payload.price.toFixed(2))!==payload.price)
            return priceStatus(editor,'Precio mínimo $'+basePrice+'. Usa hasta dos decimales.','#b91c1c');
        const limit=Math.round((baseComm+payload.price-basePrice)*100)/100;
        if(!Number.isFinite(payload.share)||payload.share<0||payload.share>limit||Number(payload.share.toFixed(2))!==payload.share)
            return priceStatus(editor,'La comisión debe estar entre $0 y $'+limit+'.','#b91c1c');
        if(expected.length>1){
            if(!choice?.value)return priceStatus(editor,'Selecciona una configuración antes de guardar.','#92400e');
            if(!window.confirm('¿Conservar esta configuración? Precio $'+payload.price+', comisión $'+payload.share+
                ', '+(payload.visible?'visible':'oculto')+' para subgestores. Se archivarán las anteriores.'))return;
            payload.confirm=true;
        }
    }
    const controls=[button,price,share,visible,choice].filter(Boolean);
    const disabled=controls.map(el=>Boolean(el.disabled));
    editor.busy=true;
    button.setAttribute?.('data-price-saving','');
    controls.forEach(el=>el.disabled=true);
    setPriceDraft(editor,payload);
    priceStatus(editor,'Guardando…','#92400e');
    try {
        if(navigator.onLine===false)throw {code:'NETWORK_ERROR'};
        await api.restore();
        if(!current())return;
        const {data,error}=await api.saveSellerPrice(payload,token);
        if(error)throw error;
        if(!current())return;
        if(!data?.id||data.nuevo_precio!==payload.price||data.comision_subgestor!==payload.share||
            data.visible_subgestor!==payload.visible)throw {code:'PRICE_UNCONFIRMED'};
        editor.expected=priceSnapshot([data]);
        choice?.remove();
        editor.choice=null;
        setPriceDraft(editor,null);
        priceStatus(editor,'Guardado · $'+data.nuevo_precio.toFixed(2),'#047857');
        const product=productosRaw.find(p=>p.id===prodId);
        if(product){
            product.precio=data.nuevo_precio;
            product.comision_original_base=baseComm;
            product.comision=product.comision_original_pool=Number((baseComm+data.nuevo_precio-basePrice).toFixed(2));
            product.is_custom=true;
            applySort();
        }
    } catch(error){
        if(error.status===401||error.code==='SESSION_INVALID'){
            editor.draft=null;
            if(!api.token()||current())login();
        }else if(current()){
            if(error.status>=500||['SERVICE_UNAVAILABLE','REQUEST_TIMEOUT','NETWORK_ERROR','INVALID_RESPONSE','PRICE_UNCONFIRMED'].includes(error.code)){
                priceStatus(editor,'Pendiente · se reintentará al conectar. También puedes pulsar Guardar.','#92400e');
            }else{
                editor.draft=null;
                priceStatus(editor,error.code==='PRICE_CONFLICT'?'El precio cambió. Abre de nuevo Mis precios y revisa tu cambio.':
                    (error.message||'No se pudo guardar. Revisa el importe.'),'#b91c1c');
            }
        }
    } finally {
        editor.busy=false;
        button.removeAttribute?.('data-price-saving');
        controls.forEach((el,i)=>el.disabled=disabled[i]);
    }
};
window.addEventListener?.('online',()=>{
    document.querySelectorAll('#list-gestor-precios input[id^="input-price-"]').forEach(input=>{
        const edit=input.priceEditor;
        if(edit?.draft && !edit.busy)void window.saveMyPrice(edit.draft.product,edit.base,edit.commission,{type:'online'});
    });
});


// Función para actualizar la etiqueta de ganancia en tiempo real
function calcGainUI(id, basePrice, baseComm) {
    const input = document.getElementById(`input-price-${id}`);
    const label = document.getElementById(`gain-label-${id}`);

    // Parseamos el nuevo precio. Si está vacío, asumimos el precio base.
    const newVal = parseFloat(input.value) || basePrice;

    // Calculamos la ganancia total: Comisión Base + (Sobreprecio)
    const extra = newVal - basePrice;
    const total = baseComm + extra;

    if (newVal < basePrice) {
        label.innerText = `⚠️ Pierdes $${Math.abs(extra).toFixed(0)}`;
        label.classList.remove('text-emerald-500');
        label.classList.add('text-red-500');
    } else {
        label.innerText = `Ganancia: $${total.toFixed(0)}`;
        label.classList.remove('text-red-500');
        label.classList.add('text-emerald-500');
    }
}

// --- CONFIGURACIÓN DE NOTICIAS ---
// Cambia este texto cuando pongas una funcionalidad nueva para que le salga a todos de nuevo
const CURRENT_CAMPAIGN = 'info_precios_v1';

function showPriceIntro() {
    const yaVisto = localStorage.getItem(CURRENT_CAMPAIGN); // 'info_precios_v1'

    if (!yaVisto) {
        // Muestra el de precios si es nuevo
        const modal = document.getElementById('modal-intro-precios');
        if (modal) modal.classList.remove('hidden');
    }
}

// --- LÓGICA DEL CARTEL RADAR DE RIESGOS ---
const RADAR_CAMPAIGN_KEY = 'info_radar_riesgos_v1';

function showRadarIntro() {
    // 🚫 DESACTIVADO:
    // Simulamos que el cartel ya fue visto para que el sistema nunca lo abra
    // y evitamos que las gestoras se queden con la pantalla bloqueada.
    localStorage.setItem(RADAR_CAMPAIGN_KEY, 'true');
    return;
}

function closeRadarIntro() {
    // Cerramos el modal y restauramos el scroll
    document.getElementById('modal-intro-radar').classList.add('hidden');
    document.body.style.overflow = 'auto';

    // Lo guardamos en memoria para que NUNCA MÁS le vuelva a salir
    localStorage.setItem(RADAR_CAMPAIGN_KEY, 'true');
}

function closePriceIntro() {
    document.getElementById('modal-intro-precios').classList.add('hidden');
    localStorage.setItem(CURRENT_CAMPAIGN, 'true');
    showDashSection('precios');

}

// Función para saltar al Studio con los filtros actuales
function goToStudio() {
    // 1. Capturar qué está viendo el gestor ahora mismo
    const searchInput = document.getElementById('search-bar');
    const query = searchInput ? searchInput.value.trim() : "";
    trackSpy('USO_HERRAMIENTA', 'Magic Studio');


    // 'activeCategory' es la variable global que ya usas en tu código actual
    const category = activeCategory || "TODOS";


    // 2. Construir la URL con parámetros
    // Ejemplo: studio.html?q=refrigerador&cat=LINEA%20BLANCA
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (category && category !== 'TODOS') params.append('cat', category);

    // 3. Viajar al Studio
    window.location.href = `studio.html?${params.toString()}`;
}

// CORRECCIÓN DE ERROR FATAL
// Agrega esto al final de tu script para que la consola no bloquee el resto
window.filterMyOrders = function() { renderMyOrdersList(myOrdersData); };

// ==========================================
// FUNCIONES DE LOS BOTONES (TEXTO, FOTOS, PDF)
// ==========================================

// 1. BOTÓN TEXTO: Copiado Masivo
function getProductsVisibleOnScreen() {
    const renderedNames = [...document.querySelectorAll('#productos-container h3')]
        .map(node => node.textContent.trim())
        .filter(Boolean);

    const ordered = renderedNames
        .map(name => productosRaw.find(product => product.nombre === name))
        .filter(Boolean);

    if (ordered.length || (window.PTHGestorOrder?.ready && isGestorCatalogMode())) return ordered;

    return getFilteredCatalogProducts();
}

// Optional sales tools never delay catalogue startup.
const salesToolOpening = new Map();
function invokeSalesTool(name, args, buttonId) {
    if (salesToolOpening.has(name)) return salesToolOpening.get(name);
    const element = document.getElementById(buttonId);
    const button = element?.tagName === 'BUTTON' ? element : element?.querySelector('button');
    const original = button?.innerHTML, wasDisabled = button?.disabled;
    const token = window.PTHSecureData?.token();
    let restored = false;
    const restoreButton = () => {
        if (restored) return;
        restored = true;
        if (button) { button.innerHTML = original; button.disabled = wasDisabled; }
    };
    if (button) { button.disabled = true; button.textContent = 'Cargando herramienta…'; }
    const opening = Promise.resolve().then(async () => {
        try {
            if (!window.PTHSalesTools) await window.PTHAssets.load('sales');
            if (token !== window.PTHSecureData?.token()) throw Error('La sesión cambió. Vuelve a pulsar el botón.');
            restoreButton();
            return await window.PTHSalesTools[name](...args);
        } catch (error) {
            alert('No se pudo abrir la herramienta. ' + error.message + ' Puedes volver a intentarlo.');
        } finally { restoreButton(); salesToolOpening.delete(name); }
    });
    salesToolOpening.set(name, opening);
    return opening;
}
function legacyCopyCategoryOffersV2() { return invokeSalesTool('legacyCopyCategoryOffersV2', [], 'btn-copy-bulk'); }
function openSalesComposer(mode = 'quick') { return invokeSalesTool('openSalesComposer', [mode], mode === 'quick' ? 'container-flash-btn' : 'btn-copy-bulk'); }
function generateFlashResponse() { return openSalesComposer('quick'); }
function copyCategoryOffers() { return openSalesComposer('broadcast'); }
function downloadCategoryPhotos() { return invokeSalesTool('downloadCategoryPhotos', [], 'btn-zip-bulk'); }
function downloadCatalogPDF() { return invokeSalesTool('downloadCatalogPDF', [], 'btn-pdf-bulk'); }

async function verificarDuenioAlEscribir(telefono) {
    const status = document.getElementById('customer-owner-status');
    if (!telefono || telefono.replace(/\D/g, '').length < 8) {
        if (status) status.classList.add('hidden');
        return;
    }

    console.log("🔍 Verificando dueño para el teléfono:", telefono);

    const binding = await findPermanentCustomerOwner(telefono);
    const dueno = await obtenerDuenoReal(telefono);

    if (dueno && dueno !== "Venta Directa") {
        console.log("✅ Cliente reconocido. El dueño es: " + dueno);

        if (status) {
            const isInternal = Boolean(localStorage.getItem('pth_session'));
            const isCurrentOwner = binding?.agent_name === window.gestorName;
            const hasOtherOwner = Boolean(binding?.agent_name && !isCurrentOwner);
            status.className = `mt-2 rounded-xl border px-3 py-2 text-[10px] font-black leading-relaxed ${isCurrentOwner ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : hasOtherOwner ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-blue-200 bg-blue-50 text-blue-700'}`;
            if (isInternal && isCurrentOwner) {
                status.textContent = '🔐 Este cliente es tuyo sin fecha de vencimiento. Mantén el seguimiento para que otro gestor no tenga la oportunidad de recuperarlo con un nuevo cierre.';
            } else if (isInternal && hasOtherOwner) {
                status.textContent = `ℹ️ Cliente atendido anteriormente por ${binding.agent_name}. Si tú realizas el cierre completo, esta venta, la comisión y la nueva protección serán tuyas.`;
            } else {
                status.textContent = 'Tu comercial coordinará contigo los detalles de la compra.';
            }
            status.classList.remove('hidden');
        }

        // Buscamos el teléfono del gestor en la base de datos para pintar el botón flotante
        const { data } = await supabaseClient
            .from('gestores')
            .select('id,telefono,nombre_publico')
            .eq('nombre', dueno)
            .maybeSingle();

        if (data && data.telefono) {
            // Pintamos el botón de WhatsApp con la cara/nombre del gestor dueño
            renderFloatingWA(window.PTHAffiliate.publicName({...data,nombre:dueno}), data.telefono, data.id);
        }
    } else if (status) {
        status.className = 'mt-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[10px] font-black leading-relaxed text-blue-700';
        status.textContent = window.gestorName
            ? 'Nuevo cliente: quedará protegido para ti cuando registres su primer pedido.'
            : 'Tu comercial quedará asociado al completar el pedido.';
        status.classList.remove('hidden');
    }
}
// === MOTOR DEL PROYECTO RADAR (MODO ESPIA) ===

// 1. Función Maestra de Rastreo
// === SENSORES DE INTELIGENCIA v3.0 (MODO DIOS) ===
let tiempoInicioLectura = 0;
let productoActualLectura = "";



let searchSpyTimer;
function filterProducts() {
    renderProducts(); // Rapidez visual

    const term = document.getElementById('search-bar').value.trim();
    clearTimeout(searchSpyTimer);
    // A seller may paste a customer's message. Keep it out of search analytics.
    if (isGestorCatalogMode()) return;

    // Solo enviamos al radar si hay 3 letras o más Y el usuario paró de escribir 1.2 segundos
    if (term.length >= 3) {
        searchSpyTimer = setTimeout(() => {
            trackSpy('BUSQUEDA', term);
        }, 1200);
    }
}

// 1. trackSpy mejorado para esperar al gestor
async function trackSpy(accion, detalle, duracion = 0) {
    // 1. PORTERO: Si estamos redirigiendo, CALLARSE.
    if (sessionStorage.getItem('pth_redirecting') === 'true') return;

    try {
        // 2. ESPERA INTELIGENTE: Si es inicio de sesión, dar tiempo a que cargue la memoria
        if (accion === 'INICIO_SESION') await new Promise(r => setTimeout(r, 1500));

        // 3. RECUPERACIÓN DE GESTOR (Jerarquía estricta)
        let gestorFinal = 'Directo';

        // A. Memoria Inteligente (Link Corto)
        const refSmart = JSON.parse(localStorage.getItem('pth_referrer_smart'));
        if (refSmart && refSmart.nombre) {
            gestorFinal = refSmart.nombre;
        } else {
            // B. Memoria Histórica
            const refOld = JSON.parse(localStorage.getItem('pth_referrer'));
            if (refOld && refOld.nombre) {
                gestorFinal = refOld.nombre;
            } else {
                // C. Último recurso: IP (Plan B)
                const ipOwner = await buscarDuenoPorIP();
                if (ipOwner) gestorFinal = ipOwner;
            }
        }

        const { ip } = await fetch('https://api.ipify.org?format=json').then(r => r.json());

        await supabaseClient.from('log_espia').insert([{
            ip: ip,
            accion: accion,
            detalle: detalle,
            duracion: duracion,
            gestor_atribuido: gestorFinal,
            dispositivo: /Mobi|Android/i.test(navigator.userAgent) ? 'Móvil' : 'PC'
        }]);
    } catch (e) { console.log("Radar en espera..."); }
}

// 2. captureGhostLead blindado contra duplicados
let ghostTimer;
function captureGhostLead() {
    if (window.PTHPendingCheckoutUI?.localForm()) return;
    clearTimeout(ghostTimer);
    ghostTimer = setTimeout(async () => {
        if (window.PTHPendingCheckoutUI?.localForm()) return;
        const nombre = document.getElementById('check-nombre').value.trim();
        const telRaw = document.getElementById('check-tel').value.trim();

        // Limpieza de teléfono
        let telLimpio = telRaw.replace(/\D/g, '');
        if (telLimpio.startsWith('53') && telLimpio.length > 8) telLimpio = telLimpio.substring(2);

        if (telLimpio.length < 8) return; // Esperar a que termine de escribir

        // --- LÓGICA DE ASIGNACIÓN DE DUEÑO ---
        let gestorAtribuido = 'Directo';

        // 1. Verificar si este teléfono YA tiene dueño en la base de datos (Amarre)
        const binding = await findPermanentCustomerOwner(telLimpio);

        if (binding && binding.agent_name) {
            gestorAtribuido = binding.agent_name; // ¡Es de un gestor, rescatarlo para él!
        } else {
            // 2. Si no tiene amarre, mirar la memoria local
            const ref = JSON.parse(localStorage.getItem('pth_referrer_smart'));
            if (ref && ref.nombre) {
                gestorAtribuido = ref.nombre;
            }
        }

        const prodNames = cart.map(i => i.nombre).join(', ');

        // Guardar o Actualizar en Leads Fantasma
        await supabaseClient.from('leads_fantasma').upsert([{
            telefono: telLimpio,
            nombre: nombre,
            producto_en_carrito: prodNames || 'Viendo Catálogo',
            gestor_atribuido: gestorAtribuido,
            completado: false // Marcar como pendiente
        }], { onConflict: 'telefono' });

    }, 2000);
}

    async function openMarketingAI() {
    // 1. Validaciones de Acceso (NIVEL 3 o MODO DIOS)
    const level = window.currentGestorLevel || 0;
    trackSpy('USO_HERRAMIENTA', 'Redactor IA');

    // Si NO es Marcel Y tiene menos de nivel 3...
    if (window.gestorName !== "Marcel Montano" && window.gestorName !== "Diana" && level < 3) {
    return alert("🔒 HERRAMIENTA BLOQUEADA\n\nNecesitas ser Nivel 3 (Élite - 20 Ventas) para usar el Redactor IA.");
    }

    const btn = event.currentTarget;
    const oldHtml = btn.innerHTML;
    btn.innerHTML = `<span class="loader w-4 h-4 border-white"></span>`;
    btn.disabled = true;

    try {
        // 2. Identificar el contexto
        const searchInput = document.getElementById('search-bar');
        const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
        const gestor = window.gestorName || 'Ventas';
        const tel = getAgentPhone(); // Tu función que obtiene el tel del gestor

        // Filtrar productos
        let productsToPromote = productosRaw.filter(p => {
            const matchSearch = p.nombre.toLowerCase().includes(query);
            const matchCat = activeCategory === 'TODOS' || (p.categoria && p.categoria.toUpperCase().includes(activeCategory));
            return matchSearch && matchCat && p.disponible === 'SI';
        });

        if (productsToPromote.length === 0) throw new Error("No hay productos visibles para promocionar.");

        // Limitar a 15 productos máximo para no saturar
        if (productsToPromote.length > 15) {
            productsToPromote = productsToPromote.slice(0, 15);
            if(!confirm(`Hay muchos productos. La IA usará los primeros 15 para el post. ¿Continuar?`)) {
                btn.innerHTML = oldHtml;
                btn.disabled = false;
                return;
            }
        }

        // =========================================================
        // 3. Preparar la "Maleta" de datos (Payload)
        // AQUÍ ES DONDE PEGAMOS TU CÓDIGO DE LINKS CORTOS
        // =========================================================

        const preparedProducts = [];

        for (const p of productsToPromote) {
             const cleanName = encodeURIComponent(p.nombre.trim());
             const longLink = `${window.location.origin}${window.location.pathname}?search=${cleanName}&ref=${encodeURIComponent(gestor)}&contact=${tel}`;

             const finalLink = await getOrGenerateShortLink(gestor, longLink);

             preparedProducts.push({
                name: p.nombre,
                price: p.precio,
                category: p.categoria,
                link: finalLink
             });
        }

        // =========================================================
        // AÑADIMOS EL TELÉFONO AQUÍ PARA QUE LA IA LO LEA
        // =========================================================

        const payload = {
            timestamp: Date.now(),
            agent: gestor,
            phone: tel,            // <---- ESTA ES LA MAGIA NUEVA AÑADIDA
            category: activeCategory,
            products: preparedProducts
        };

        // 4. Guardar en LocalStorage
        localStorage.setItem('pth_marketing_payload', JSON.stringify(payload));

        // 5. Abrir la página de la IA
        window.open('marketing-ai.html', '_blank');

    } catch (e) {
        alert("⚠️ " + e.message);
    } finally {
        btn.innerHTML = oldHtml;
        btn.disabled = false;
    }
}

// ESTA FUNCIÓN YA LA TIENES, PERO ASEGÚRATE QUE ESTÉ ASÍ:
// Se usa en el Checkout para verificar si el cliente tiene dueño
async function checkCustomerOwnership(phone) {
    if (!phone) return null;
    try {
        const binding = await findPermanentCustomerOwner(phone);
        if (binding?.agent_name) {
            console.log("💎 PROTECCIÓN DETECTADA: Comisión para", binding.agent_name);
            return binding.agent_name;
        }
    } catch (e) { console.error(e); }
    return null;
}

function renderLockedRanking() {
    return window.PTHRanking?.load();
}
async function renderRescueMissions(nombreGestor) {
    // 1. Buscar Leads Fantasma de ESTE gestor que NO han comprado hoy
    const { data: leads, error } = await supabaseClient
        .from('leads_fantasma')
        .select('*')
        .eq('gestor_atribuido', nombreGestor)
        .eq('completado', false) // Asumiendo que tienes una columna boolean 'completado'
        .order('timestamp', { ascending: false })
        .limit(5);

    if (error || !leads || leads.length === 0) return;

    // 2. Buscar si alguno ya compró (para no mostrar falsas alarmas)
    // Traemos los teléfonos de los pedidos de hoy de este gestor
    const { data: pedidosHoy } = await supabaseClient
        .from('pedidos')
        .select('telefono')
        .eq('gestor', nombreGestor)
        .gte('fecha', new Date().toISOString().split('T')[0]);

    const telefonosCompradores = new Set(pedidosHoy.map(p => p.telefono.replace(/\D/g, '').slice(-8)));

    // Filtramos los leads que YA están en pedidos
    const leadsReales = leads.filter(l => {
        const telLead = l.telefono.replace(/\D/g, '').slice(-8);
        return !telefonosCompradores.has(telLead);
    });

    if (leadsReales.length === 0) return;

    // 3. Crear el HTML de Alerta
    const container = document.getElementById('sub-dash-resumen');

    // Eliminar alerta previa si existe
    const oldAlert = document.getElementById('rescue-mission-alert');
    if(oldAlert) oldAlert.remove();

    let htmlLeads = leadsReales.map(l => {
        const tel = l.telefono;
        const nombre = l.nombre || "Cliente";
        const prod = l.producto_en_carrito || "Algo";
        const msg = `Hola ${nombre}, vi que intentabas pedir el ${prod} pero no se completó. ¿Te dio algún error?`;

        return `
        <div class="flex justify-between items-center bg-red-900/30 p-2 rounded-lg border border-red-500/30 mb-2">
            <div>
                <p class="text-xs font-black text-white uppercase">${nombre}</p>
                <p class="text-[10px] text-red-200">${prod}</p>
            </div>
            <a href="https://wa.me/53${tel}?text=${encodeURIComponent(msg)}" target="_blank"
               class="bg-green-500 text-white p-2 rounded-full shadow-lg hover:scale-110 transition-transform animate-pulse">
                <i class="fab fa-whatsapp"></i>
            </a>
        </div>`;
    }).join('');

    const htmlAlert = `
    <div id="rescue-mission-alert" class="mb-6 bg-gradient-to-r from-red-600 to-red-800 p-4 rounded-2xl shadow-xl shadow-red-900/50 border border-red-400 relative overflow-hidden">
        <div class="absolute -right-4 -top-4 opacity-20"><span class="material-symbols-outlined text-8xl text-white">emergency_share</span></div>
        <div class="relative z-10">
            <h3 class="text-white font-black uppercase italic text-sm mb-1 flex items-center gap-2">
                <span class="animate-ping w-2 h-2 bg-white rounded-full"></span> Misión de Rescate
            </h3>
            <p class="text-[10px] text-red-100 mb-3 font-medium">Estos clientes pusieron sus datos en TU LINK pero no enviaron el WhatsApp. ¡Contáctalos ya!</p>
            <div class="space-y-1">
                ${htmlLeads}
            </div>
        </div>
    </div>`;

    container.insertAdjacentHTML('afterbegin', htmlAlert);
}

// Función para abrir WhatsApp y consultar costo de envío
function consultarMensajeria(nombreProd) {
    // 1. Recuperar datos del gestor inteligente
    const stored = localStorage.getItem('pth_referrer_smart');
    let telefonoDestino = "5356071095"; // Tu número de respaldo
    let nombreAgente = "Soporte";

    if (stored) {
        try {
            const data = JSON.parse(stored);
            if (data.telefono) {
                let t = data.telefono.replace(/\D/g, '');
                if (t.length === 8) t = "53" + t; // Formato Cuba
                telefonoDestino = t;
                nombreAgente = window.PTHAffiliate.publicName(data, 'Asesor');
            }
        } catch (e) { console.error(e); }
    }

    const texto = `Hola ${nombreAgente}, estoy haciendo el pedido de: *${nombreProd}*. El sistema me pide el costo de envío. ¿Me lo puedes indicar?`;
    window.open(`https://wa.me/${telefonoDestino}?text=${encodeURIComponent(texto)}`, '_blank');
}

// --- FUNCIÓN PARA ELIMINAR PEDIDO (GESTOR) ---
// --- FUNCIÓN PARA CANCELAR PEDIDO (ANTES ELIMINAR) ---
// MODIFICADO: Ahora cambia el estado a "Cancelado" en lugar de borrar el registro
async function deleteMyOrder(id) {
    // 1. Confirmación clara para el gestor
    if (!confirm("⚠️ ¿Estás seguro de CANCELAR este pedido?\n\nEl pedido NO se borrará de la base de datos, pero pasará a estado 'Cancelado' y saldrá de tu lista de pendientes.")) return;

    try {
        // 2. CAMBIO CLAVE: Usamos .update() en lugar de .delete()
        const { error } = await supabaseClient
            .from('pedidos')
            .update({ estado: 'Cancelado' }) // <--- Aquí está la magia
            .eq('id', id);

        if (error) throw error;

        // 3. Éxito visual
        alert("🗑️ Pedido marcado como Cancelado.");

        // 4. Actualizar la memoria local para que la interfaz reaccione al instante
        if (typeof myOrdersData !== 'undefined') {
            // Buscamos el pedido en la lista local y le cambiamos el estado
            const index = myOrdersData.findIndex(p => p.id === id);
            if (index !== -1) {
                myOrdersData[index].estado = 'Cancelado';
            }

            // Re-renderizamos la lista.
            // Como el filtro actual seguramente es 'Pendiente', el pedido desaparecerá de la vista automáticamente.
            renderMyOrdersList(myOrdersData);
        } else {
            // Si por alguna razón falla la memoria local, recargamos todo el dashboard
            const gestor = window.gestorName;
            if(gestor) loadProDashboard(gestor);
        }

    } catch (e) {
        console.error(e);
        alert("❌ Error al cancelar: " + e.message);
    }
}

// --- REENVIAR PEDIDO MANUAL (UNIFICADA - GESTORES Y SUBGESTORES) ---
async function reenviarPedidoAdmin(id) {
    const p = myOrdersData.find(item => item.id === id);
    if (!p) return alert("Error: No se encuentran los datos del pedido.");

    // Establecer destino por defecto (La tienda / Elizabeth)
    const PHONE_DUENO = "5356071095";
    let whatsappDestino = PHONE_DUENO;

    // Comprobamos si el usuario actual es un subgestor
    const esSubgestor = window.currentUserData && window.currentUserData.parent_id;

    // Si es subgestor, el reenvío viaja hacia su Gestor Principal (Elías, etc.)
    if (esSubgestor && !/^\d{8,15}$/.test(String(window.currentUserData.parent_telefono||'').replace(/\D/g,''))) {
        return alert('No se pudo verificar el WhatsApp del comercial principal. Revisa tu cuenta antes de reenviar.');
    }
    if (esSubgestor && window.currentUserData.parent_telefono) {
        let parentTel = window.currentUserData.parent_telefono.replace(/\D/g, '');
        if (parentTel.length === 8) parentTel = "53" + parentTel;
        whatsappDestino = parentTel;
        console.log("➡️ Reenvío del subgestor dirigido a su Gestor Principal:", parentTel);
    }

    const fecha = new Date(p.fecha).toLocaleDateString();
    const total = parseFloat(p.total) || 0;
    const envio = parseFloat(p.costo_mensajeria) || 0;
    const precioEquipos = total - envio;

    // PARSEO DE LA DIRECCIÓN PARA EXTRAER NOTAS Y LOCALIDAD
    let dir = p.direccion || "";
    let localidad = "";
    let notas = "";
    let metodoPago = "";
    let vuelto = "";

    const notaMatch = dir.match(/\[NOTA:\s*(.*?)\]/i);
    if (notaMatch) {
        notas = notaMatch[1];
        dir = dir.replace(notaMatch[0], "").trim();
    }

    const locMatch = dir.match(/\((.*?)\)$/);
    if (locMatch) {
        localidad = locMatch[1];
        dir = dir.replace(locMatch[0], "").trim();
    }

    const pagoMatch = notas.match(/\[PAGO:\s*(.*?)\]/i);
    if (pagoMatch) {
        metodoPago = pagoMatch[1];
        notas = notas.replace(pagoMatch[0], "").trim();
    }

    const vueltoMatch = notas.match(/\[VUELTO:\s*(.*?)\]/i);
    if (vueltoMatch) {
        vuelto = vueltoMatch[1];
        notas = notas.replace(vueltoMatch[0], "").trim();
    }

    let mensaje = `🧾 *REENVÍO PEDIDO #${p.orden_dia || '---'}*\n📅 Fecha: ${fecha}\n\n`;
    mensaje += `👤 *CLIENTE*\nNombre: ${p.cliente}\nTel: ${p.telefono}\nDirección: ${dir}\n`;

    if (localidad) {
        mensaje += `📍 Zona: ${localidad}, ${p.municipio || ''}\n`;
    } else {
        mensaje += `📍 Zona: ${p.municipio || ''}\n`;
    }

    if (p.ci && p.ci !== "No especificado") mensaje += `CI: ${p.ci}\n`;
    mensaje += `\n`;

    if (notas) {
        mensaje += `📝 *NOTAS / OBSERVACIONES:*\n${notas}\n\n`;
    }

    mensaje += `🛒 *DETALLE*\n`;
    const productosLineas = p.producto.split(' + ');
    productosLineas.forEach(prod => {
        mensaje += `📦 ${prod}\n`;
    });

    if (productosLineas.length === 1) {
         mensaje += `💵 Equipo: $${precioEquipos}\n\n`;
    } else {
         mensaje += `💵 Equipos (Subtotal): $${precioEquipos}\n\n`;
    }

    mensaje += `💰 *TOTAL A PAGAR: $${total} USD*\n`;
    mensaje += window.PTHCouponEconomics?.message(p) || `(Equipos: $${precioEquipos} + Envío: $${envio})\n`;

    if (metodoPago) {
        mensaje += `💳 *MÉTODO PAGO:* ${metodoPago}\n`;
    }
    if (vuelto) {
        mensaje += `⚠️ *OJO VUELTO:* Necesita vuelto de $${vuelto}\n`;
    }

    const commercialName = esSubgestor ? window.currentUserData.nombre : p.gestor;
    const resendToken = window.PTHSecureData.token();
    // Reserve the window on the click, not after a slow network lookup.
    let whatsappWindow = null;
    try { whatsappWindow = window.open('about:blank', '_blank'); if (whatsappWindow) whatsappWindow.opener = null; } catch (_) {}
    let miTel;
    try {
        miTel = await obtenerTelefonoGestor(commercialName) || 'No disponible';
        if (window.PTHSecureData.token() !== resendToken) throw Object.assign(new Error('La sesión cambió. Vuelve a intentar.'), {code:'SESSION_CHANGED'});
    } catch (error) { whatsappWindow?.close(); throw error; }
    mensaje += `\n------------------------------------\n👮‍♂️ *DATOS INTERNOS*`;

    if (esSubgestor) {
        // El subgestor envía a su principal informando su propia comisión y nombre
        mensaje += `\nComercial: ${commercialName}\n`;
        mensaje += `Comisión: $${p.comision_total}\n`; // Mostrará su comisión correspondiente ($8)
        mensaje += `Tel Comercial: ${miTel}\n`;
    } else {
        // El principal envía a la tienda informando la comisión total de la orden
        mensaje += ` (SOLO ALMACÉN)\nComercial: ${p.gestor}\nComisión: $${p.comision_total}\nTel Comercial: ${miTel}\n`;
    }

    const whatsappUrl = `https://api.whatsapp.com/send?phone=${whatsappDestino}&text=${encodeURIComponent(mensaje)}`;
    if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.location.replace(whatsappUrl);
    else window.PTHCheckoutConfirmation?.show({owner:window.PTHSecureData.accountId(),table:esSubgestor&&p.created_at?'pedidos_subgestores':'pedidos',phone:whatsappDestino,message:mensaje,receipts:[{reference:p.orden_dia||p.id,proveedor:p.proveedor}]},{reopen:true});
}

// --- FUNCIÓN PARA REENVIAR VALE (DESDE ADMIN) ---
function reenviarValeAdmin(id) {
    // 1. Buscar el pedido en la lista maestra del Admin
    const p = pedidosRawAdmin.find(item => item.id === id);

    if (!p) return alert("Error: No se encuentran los datos del pedido en memoria.");

    // 2. Definir el número destino (La Central / Tu número)
    const PHONE_CENTRAL = "5356071095";

    // 3. Cálculos matemáticos inversos (Para desglosar el total)
    const totalCobrar = parseFloat(p.total) || 0;
    const envio = parseFloat(p.costo_mensajeria) || 0;
    const precioEquipos = totalCobrar - envio;

    // 4. Construir el mensaje (Idéntico al del carrito)
    let mensaje = `🧾 *REENVÍO MANUAL (ADMIN) #${p.orden_dia || '---'}*\n`;
    mensaje += `📅 Fecha: ${new Date(p.fecha).toLocaleDateString()}\n\n`;

    mensaje += `👤 *CLIENTE*\n`;
    mensaje += `Nombre: ${p.cliente}\n`;
    mensaje += `Tel: ${p.telefono}\n`;
    mensaje += `Dirección: ${p.direccion}, ${p.municipio}\n`;

    if(p.ci && p.ci !== "No especificado") {
        mensaje += `CI: ${p.ci}\n`;
    }

    mensaje += `\n🛒 *DETALLE*\n`;
    mensaje += `📦 ${p.producto}\n\n`;

    mensaje += `💰 *TOTAL A PAGAR: $${totalCobrar} USD*\n`;
    mensaje += window.PTHCouponEconomics?.message(p) || `(Equipos: $${precioEquipos} + Envío: $${envio})\n`;

    // Datos internos para que el almacén sepa de quién es
    mensaje += `\n------------------------------------\n`;
    mensaje += `👮‍♂️ *DATOS INTERNOS*\n`;
    mensaje += `Comercial: ${p.gestor}\n`;
    mensaje += `Comisión: $${p.comision_total}\n`;

    // 5. Enviar
    // Usamos api.whatsapp.com para asegurar que abra en PC y Móvil
    const url = `https://api.whatsapp.com/send?phone=${PHONE_CENTRAL}&text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
}

async function obtenerTelefonoGestor(gestorName) {
    if (!gestorName || gestorName === 'Venta Directa') return null;
    const token = window.PTHSecureData.token();
    let result;
    try {
        result = await supabaseClient
            .from('gestores')
            .select('telefono')
            .eq('nombre', gestorName)
            .maybeSingle();
    } catch(e) { result = {error:e}; }
    // Do not finish a private re-send after changing accounts mid-query.
    if (window.PTHSecureData.token() !== token) throw Object.assign(new Error('La sesión cambió. Vuelve a intentar.'), {code:'SESSION_CHANGED'});
    return result.error ? null : normalizeCommercialPhone(result.data?.telefono) || null;
}



// --- FUNCIÓN PARA REENVIAR VALE (DESDE ADMIN) ---
async function reenviarValeAdmin(id) {
    // 1. Buscar el pedido en la lista maestra del Admin
    const p = pedidosRawAdmin.find(item => item.id === id);

    if (!p) return alert("Error: No se encuentran los datos del pedido en memoria.");

    // 2. Definir el número destino (La Central / Tu número)
    const PHONE_CENTRAL = "5356071095";

    // 3. Cálculos matemáticos inversos (Para desglosar el total)
    const totalCobrar = parseFloat(p.total) || 0;
    const envio = parseFloat(p.costo_mensajeria) || 0;
    const precioEquipos = totalCobrar - envio;

    // PARSEO DE LA DIRECCIÓN PARA EXTRAER NOTAS Y LOCALIDAD
    let dir = p.direccion || "";
    let localidad = "";
    let notas = "";
    let metodoPago = "";
    let vuelto = "";

    const notaMatch = dir.match(/\[NOTA:\s*(.*?)\]/i);
    if (notaMatch) {
        notas = notaMatch[1];
        dir = dir.replace(notaMatch[0], "").trim();
    }

    const locMatch = dir.match(/\((.*?)\)$/);
    if (locMatch) {
        localidad = locMatch[1];
        dir = dir.replace(locMatch[0], "").trim();
    }

    const pagoMatch = notas.match(/\[PAGO:\s*(.*?)\]/i);
    if (pagoMatch) {
        metodoPago = pagoMatch[1];
        notas = notas.replace(pagoMatch[0], "").trim();
    }

    const vueltoMatch = notas.match(/\[VUELTO:\s*(.*?)\]/i);
    if (vueltoMatch) {
        vuelto = vueltoMatch[1];
        notas = notas.replace(vueltoMatch[0], "").trim();
    }

    // 4. Construir el mensaje
    let mensaje = `🧾 *REENVÍO MANUAL (ADMIN) #${p.orden_dia || '---'}*\n`;
    mensaje += `📅 Fecha: ${new Date(p.fecha).toLocaleDateString()}\n\n`;

    mensaje += `👤 *CLIENTE*\n`;
    mensaje += `Nombre: ${p.cliente}\n`;
    mensaje += `Tel: ${p.telefono}\n`;
    mensaje += `Dirección: ${dir}\n`;

    if (localidad) {
        mensaje += `📍 Zona: ${localidad}, ${p.municipio || ''}\n`;
    } else {
        mensaje += `📍 Zona: ${p.municipio || ''}\n`;
    }

    if(p.ci && p.ci !== "No especificado") {
        mensaje += `CI: ${p.ci}\n`;
    }
    mensaje += `\n`;

    if (notas) {
        mensaje += `📝 *NOTAS / OBSERVACIONES:*\n${notas}\n\n`;
    }

    mensaje += `🛒 *DETALLE*\n`;

    const productosLineas = p.producto.split(' + ');
    productosLineas.forEach(prod => {
        mensaje += `📦 ${prod}\n`;
    });

    if (productosLineas.length === 1) {
         mensaje += `💵 Equipo: $${precioEquipos}\n\n`;
    } else {
         mensaje += `💵 Equipos (Subtotal): $${precioEquipos}\n\n`;
    }

    mensaje += `💰 *TOTAL A PAGAR: $${totalCobrar} USD*\n`;
    mensaje += window.PTHCouponEconomics?.message(p) || `(Equipos: $${precioEquipos} + Envío: $${envio})\n`;

    if (metodoPago) {
        mensaje += `💳 *MÉTODO PAGO:* ${metodoPago}\n`;
    }
    if (vuelto) {
        mensaje += `⚠️ *OJO VUELTO:* Necesita vuelto de $${vuelto}\n`;
    }

    // Datos internos para que el almacén sepa de quién es
    mensaje += `\n------------------------------------\n`;
    mensaje += `👮‍♂️ *DATOS INTERNOS*\n`;
    mensaje += `Comercial: ${p.gestor}\n`;
    mensaje += `Comisión: $${p.comision_total}\n`;

    const telGestor = await obtenerTelefonoGestor(p.gestor);
    if (telGestor) {
        mensaje += `Tel Comercial: ${telGestor}\n`;
    }

    // 5. Enviar
    const url = `https://api.whatsapp.com/send?phone=${PHONE_CENTRAL}&text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
}

// --- LÓGICA DE REPORTE DE PRODUCTOS VENDIDOS ---

let productSalesStats = []; // Variable para guardar el cálculo

function calculateProductSales() {
    if (!recentAdminOrders || !productosRaw) return;

    const conteo = {};

    // Obtener valores de los filtros de fecha
    const desde = document.getElementById('vp-fecha-desde').value;
    const hasta = document.getElementById('vp-fecha-hasta').value;

    recentAdminOrders.forEach(p => {
        // 1. Filtro de Estado: Solo entregados
        if (p.estado !== 'Entregado') return;

        // 2. FILTRO DE TIEMPO
        const fechaPedido = p.fecha.split(' ')[0]; // Extrae solo YYYY-MM-DD del string de fecha
        if (desde && fechaPedido < desde) return;
        if (hasta && fechaPedido > hasta) return;

        const lineas = p.producto.split('+');
        lineas.forEach(linea => {
            const limpia = linea.trim();
            const match = limpia.match(/^(\d+)x\s+(.+?)(\[|$)/);

            if (match) {
                const qty = parseInt(match[1]);
                const nombreExtraido = match[2].trim();
                const nameKey = nombreExtraido.toUpperCase();

                const prodInfo = productosRaw.find(pr => pr.nombre.trim() === nombreExtraido);
                const precioUnitario = prodInfo ? parseFloat(prodInfo.precio) : 0;

                if (!conteo[nameKey]) {
                    conteo[nameKey] = {
                        nombreReal: nombreExtraido,
                        cantidad: 0,
                        ingresos: 0
                    };
                }

                conteo[nameKey].cantidad += qty;
                conteo[nameKey].ingresos += (qty * precioUnitario);
            }
        });
    });

    productSalesStats = Object.values(conteo).sort((a, b) => b.cantidad - a.cantidad);
    renderProductSalesTable();
}

function renderProductSalesTable() {
    const container = document.getElementById('list-ventas-prod');
    const search = document.getElementById('search-ventas-prod').value.toLowerCase();

    if (!container) return;

    // Filtrar por buscador
    const filtered = productSalesStats.filter(item =>
        item.nombreReal.toLowerCase().includes(search)
    );

    // Actualizar contadores superiores
    const totalUnidades = filtered.reduce((acc, item) => acc + item.cantidad, 0);
    document.getElementById('vp-total-unidades').innerText = totalUnidades;
    document.getElementById('vp-total-variedad').innerText = filtered.length;

    if (filtered.length === 0) {
        container.innerHTML = `<tr><td colspan="4" class="p-8 text-center text-gray-400 font-bold text-xs">No hay datos.</td></tr>`;
        return;
    }

    // Calcular el máximo para la barra de porcentaje
    const maxQty = productSalesStats.length > 0 ? productSalesStats[0].cantidad : 1;

    container.innerHTML = filtered.map((item, index) => {
        // Porcentaje relativo al más vendido
        const percent = Math.round((item.cantidad / maxQty) * 100);

        // Colores del ranking
        let rankBadge = `<span class="text-gray-400 font-bold">#${index + 1}</span>`;
        if (index === 0) rankBadge = `<span class="bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full text-[10px] font-black border border-yellow-200">🥇 TOP 1</span>`;
        if (index === 1) rankBadge = `<span class="bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-[10px] font-black border border-gray-200">🥈 TOP 2</span>`;
        if (index === 2) rankBadge = `<span class="bg-orange-50 text-orange-600 px-2 py-1 rounded-full text-[10px] font-black border border-orange-100">🥉 TOP 3</span>`;

        return `
        <tr class="hover:bg-slate-50 dark:hover:bg-gray-900/50 transition-colors border-b dark:border-gray-700">
            <td class="p-4 text-center align-middle">${rankBadge}</td>
            <td class="p-4 align-middle">
                <p class="text-xs font-black text-slate-700 dark:text-white uppercase">${item.nombreReal}</p>
            </td>
            <td class="p-4 text-center align-middle">
                <span class="text-sm font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg border border-indigo-100">
                    ${item.cantidad}
                </span>
            </td>
            <td class="p-4 align-middle w-1/3">
                <div class="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div class="bg-indigo-500 h-2.5 rounded-full" style="width: ${percent}%"></div>
                </div>
                <p class="text-[9px] text-gray-400 text-right mt-1 font-bold">${percent}% del líder</p>
            </td>
        </tr>`;
    }).join('');
}

// --- FUNCIÓN PARA PREVISUALIZAR IMAGEN DESDE EL REPO DE FOTOS ---
function previewGithubImage(index) {
    const input = document.getElementById(`img-path-${index}`);
    const img = document.getElementById(`prev-github-${index}`);
    const icon = document.getElementById(`icon-github-${index}`);

    // Obtenemos lo que escribieron en el campo de texto
    const fileName = cleanGithubImageName(input.value);
    input.value = fileName;

    if (fileName) {
        // Use the same cleanup and repository path as the live catalogue.
        const fullUrl = fixDriveUrl(fileName);

        // 1. Asignamos la URL a la etiqueta <img>
        img.src = fullUrl;
        img.classList.remove('hidden'); // Mostramos la imagen
        icon.classList.add('hidden');   // Ocultamos el icono

        // 2. Manejo de ERRORES (Si escribieron mal el nombre o la foto no se ha subido)
        img.onerror = function() {
            img.classList.add('hidden');        // Ocultar la imagen rota
            icon.classList.remove('hidden');    // Mostrar icono de nuevo
            icon.innerText = "broken_image";    // Cambiar icono a "imagen rota"
            icon.classList.add('text-red-400'); // Ponerlo en rojo para avisar
        };

        // 3. Manejo de ÉXITO (Si la foto carga bien)
        img.onload = function() {
            icon.classList.remove('text-red-400'); // Quitar el rojo por si acaso
        };

    } else {
        // Si el campo está vacío (borraron el texto), reseteamos todo
        img.src = "";
        img.classList.add('hidden');
        icon.classList.remove('hidden');
        icon.innerText = "image"; // Icono normal
        icon.classList.remove('text-red-400');
    }
}

// ==========================================
// 🚚 MOTOR DE MENSAJERÍA AUTOMÁTICA
// ==========================================

// Variable global que ahora se llenará desde Supabase
let tarifasMensajeria = {};
let tarifasMensajeriaAdminRaw =[]; // Para el panel de administrador
let tariffLoadVersion = 0;
let tariffAdminReady = false;
let tariffEditorSaving = false;
let tariffEditorToken = null;

function invalidateTariffEditor() {
    const editor = document.getElementById('mensajeria-editor');
    if (!editor?.open || tariffEditorToken === window.PTHSecureData.token()) return;
    document.getElementById('mensajeria-list-status').textContent = 'La sesión cambió. Vuelve a abrir la tarifa antes de guardar.';
    editor.close();
}
window.addEventListener('pth:session-changed', invalidateTariffEditor);
window.addEventListener('storage', event => {
    if (event.key === 'pth_secure_token' || event.key === null) invalidateTariffEditor();
});

// ==========================================
// MÓDULO DE MENSAJERÍA (CONECTADO A SUPABASE)
// ==========================================

// 1. CARGAR DATOS (Se llama al cargar la página)
async function loadTarifasMensajeria() {
    const version = ++tariffLoadVersion;
    const local = offlineStorefront.current();
    let data, error;
    try {
        if (local) data = local.tariffs;
        else ({data, error} = await supabaseClient.from('tarifas_mensajeria').select('*').order('municipio', { ascending: true }));
    } catch (e) { error = e; }
    if (version !== tariffLoadVersion) return;
    const retry = document.getElementById('reload-tariff-zones');
    if (error || !Array.isArray(data)) {
        if (!tariffAdminReady && retry) {
            retry.hidden = false;
            document.getElementById('mensajeria-list-status').textContent = 'No se pudieron cargar las zonas. Reintenta antes de añadir una.';
        }
        return;
    }
    tariffAdminReady = !local;
    const add = document.getElementById('add-tariff-zone');
    if (add) add.disabled = !tariffAdminReady;
    if (tariffAdminReady && retry && !retry.hidden) {
        retry.hidden = true;
        document.getElementById('mensajeria-list-status').textContent = '';
    }
    applyTariffRows(data, !local);
}

function applyTariffRows(data, live) {
    if (live) window.PTHPendingCheckoutUI?.saveDeliveryZones(data);
    tarifasMensajeriaAdminRaw = data;
    tarifasMensajeria = Object.create(null);

    // Reconstruimos el objeto para que la lógica del Carrito siga funcionando igual que antes
    const listaMunicipiosUnicos = new Set();

    data.forEach(item => {
        if (!tarifasMensajeria[item.municipio]) {
            tarifasMensajeria[item.municipio] = Object.create(null);
        }
        // Creamos la estructura { pq: 6, gr: 10 }
        tarifasMensajeria[item.municipio][item.localidad] = {
            ...Object.fromEntries(Object.entries(item).filter(([key]) => /^(precio|minutos)_expres_(pequeno|mediano|grande)$/.test(key))),
            pq: item.precio_pequeno ?? null,
            gr: item.precio_grande ?? null,
            md: item.precio_mediano ?? null,
            id: item.id
        };
        listaMunicipiosUnicos.add(item.municipio);
    });

    // Actualizamos el desplegable (Select) de Municipios en el Checkout
    const muniSelect = document.getElementById('check-municipio');
    if (muniSelect) {
        const selected = muniSelect.value;
        const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = 'Elegir…';
        muniSelect.replaceChildren(placeholder);
        Array.from(listaMunicipiosUnicos).sort().forEach(muni => {
            const option = document.createElement('option'); option.value = muni; option.textContent = muni; muniSelect.append(option);
        });
        if (listaMunicipiosUnicos.has(selected)) muniSelect.value = selected;
    }

    // Actualizamos Datalist del Admin para sugerir municipios existentes
    const datalistMuni = document.getElementById('list-municipios');
    if (datalistMuni) {
        datalistMuni.replaceChildren();
        for (const muni of Array.from(listaMunicipiosUnicos).sort()) {
            const option = document.createElement('option'); option.value = muni; datalistMuni.append(option);
        }
    }

    // Si el admin está logueado, dibujamos la tabla
    if (live) renderAdminMensajeria();
    window.PTHShop?.tariffsChanged?.();
    window.PTHGestorOrder?.tariffsChanged?.();
    recalcularTotalFinal();
}

// Para asegurarnos de que cargue siempre al entrar a la web:
window.addEventListener('load', () => {
    loadTarifasMensajeria();
});


// 2. DIBUJAR LA TABLA EN EL PANEL ADMIN
function renderAdminMensajeria() {
    const container = document.getElementById('list-admin-mensajeria');
    const searchInput = document.getElementById('search-mensajeria');
    // Public checkout needs these tariffs, not the hidden administrative table.
    if (!container || container.closest('.hidden,[hidden]')) return;

    const searchKey = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const query = searchKey(searchInput?.value.trim());

    const filtradas = tarifasMensajeriaAdminRaw.filter(t =>
        searchKey(t.municipio).includes(query) || searchKey(t.localidad).includes(query)
    );
    const expressSummary = (row, size) => {
        const price = row['precio_expres_' + size], minutes = row['minutos_expres_' + size];
        return price == null || minutes == null ? '' : `<span class="tariff-express-summary">Exprés $${Number(price).toFixed(2)} · ${Number(minutes)} min</span>`;
    };

    container.innerHTML = filtradas.map(t => `
        <tr data-tariff-id="${escapeDetailText(t.id)}">
            <td>
                <strong class="tariff-locality">${escapeDetailText(t.localidad)}</strong>
                <span class="tariff-municipality">${escapeDetailText(t.municipio)}</span>
                <div class="tariff-row-actions">
                    <button type="button" data-tariff-action="edit" class="admin-control" aria-label="Configurar ${escapeDetailText(t.localidad)}">Configurar</button>
                    <button type="button" data-tariff-action="delete" class="admin-control tariff-delete" aria-label="Eliminar ${escapeDetailText(t.localidad)}" title="Eliminar zona">×</button>
                </div>
            </td>
            ${['pequeno','mediano','grande'].map(size => `<td><strong>${t['precio_'+size] == null ? '—' : '$'+Number(t['precio_'+size])}</strong>${expressSummary(t,size)}</td>`).join('')}
        </tr>`).join('') || '<tr><td colspan="4">No hay zonas que coincidan con la búsqueda.</td></tr>';
    container.onclick = event => {
        const button = event.target.closest('[data-tariff-action]');
        if (!button) return;
        const row = tarifasMensajeriaAdminRaw.find(t => String(t.id) === button.closest('tr').dataset.tariffId);
        if (!row) return;
        if (button.dataset.tariffAction === 'edit') openTariffEditor(row, button);
        else adminDeleteMensajeria(row.id, row.localidad);
    };
}

// 3. AGREGAR O EDITAR TARIFA
async function adminSaveMensajeria() {
    invalidateTariffEditor();
    const editor = document.getElementById('mensajeria-editor');
    if (!editor?.open || tariffEditorSaving) return;
    const id = document.getElementById('m-id-edit').value;
    const municipio = document.getElementById('m-municipio').value.trim();
    const localidad = document.getElementById('m-localidad').value.trim();
    const precio_pq = parseFloat(document.getElementById('m-precio-pq').value);
    const precio_gr = parseFloat(document.getElementById('m-precio-gr').value);
    const medio = document.getElementById('m-precio-md').value.trim();
    const precio_md = medio === '' ? null : Number(medio);

    const feedback = document.getElementById('mensajeria-editor-error');
    feedback.hidden = true;
    if (!municipio || !localidad || !Number.isFinite(precio_pq) || !Number.isFinite(precio_gr) ||
        (precio_md !== null && (!Number.isFinite(precio_md) || precio_md < 0))) {
        feedback.textContent = 'Completa el municipio, el reparto y las tarifas ordinarias requeridas.';
        feedback.hidden = false;
        return;
    }

    const btn = document.getElementById('btn-save-mensajeria');
    const cancel = document.getElementById('cancel-tariff-editor');
    const inputs = [...editor.querySelectorAll('input:not([disabled])')];
    const token = tariffEditorToken;
    tariffEditorSaving = true;
    for (const input of inputs) input.readOnly = true;
    btn.innerText = "Guardando...";
    btn.disabled = cancel.disabled = true;

    try {
        const row = { municipio, localidad, precio_pequeno: precio_pq, precio_mediano: precio_md, precio_grande: precio_gr };
        if (String(window.currentUserData?.rol).toLowerCase() !== 'logistica')
            Object.assign(row, window.PTHCheckoutForm.expressTariffFields(key => document.getElementById(key)?.value, row));
        const table = supabaseClient.from('tarifas_mensajeria');
        const { data: saved, error } = await (id ? table.update(row).eq('id', id) : table.insert([row])).select('*').single().forSession(token);
        if (error || !saved?.id) throw error || Error('No se recibió confirmación.');
        invalidateTariffEditor();
        if (!editor.open) return;

        const rows = tarifasMensajeriaAdminRaw.map(item => String(item.id) === String(saved.id) ? saved : item);
        if (!rows.some(item => String(item.id) === String(saved.id))) rows.push(saved);
        // Don't let a read started before this acknowledgement undo the update.
        ++tariffLoadVersion;
        applyTariffRows(rows, true);
        document.getElementById('mensajeria-list-status').textContent = id ? 'Tarifa actualizada.' : 'Zona añadida. Si no aparece, revisa la búsqueda.';
        editor.close();

    } catch(e) {
        invalidateTariffEditor();
        if (editor.open) {
            feedback.textContent = 'No se pudo guardar. ' + (e.message || 'Revisa la conexión y vuelve a intentarlo.');
            feedback.hidden = false;
        }
    } finally {
        for (const input of inputs) input.readOnly = false;
        btn.innerText = "Guardar tarifa";
        btn.disabled = cancel.disabled = false;
        tariffEditorSaving = false;
    }
}

// 4. ELIMINAR TARIFA
async function adminDeleteMensajeria(id, localidad) {
    if (!confirm(`¿Estás seguro de eliminar el costo de envío para "${localidad}"?`)) return;

    const { error } = await supabaseClient.from('tarifas_mensajeria').delete().eq('id', id);
    if (error) return alert("Error al eliminar: " + error.message);
    loadTarifasMensajeria(); // Recargar de la nube
}

function openTariffEditor(tarifa = {}, trigger = document.getElementById('add-tariff-zone')) {
    const editor = document.getElementById('mensajeria-editor');
    if (!editor || editor.open || tariffEditorSaving || !tariffAdminReady) return;
    tariffEditorToken = window.PTHSecureData.token();
    document.getElementById('m-id-edit').value = tarifa.id ?? '';
    document.getElementById('m-municipio').value = tarifa.municipio ?? '';
    document.getElementById('m-localidad').value = tarifa.localidad ?? '';
    document.getElementById('m-precio-pq').value = tarifa.precio_pequeno ?? '';
    document.getElementById('m-precio-gr').value = tarifa.precio_grande ?? '';
    document.getElementById('m-precio-md').value = tarifa.precio_mediano ?? "";
    fillExpressTariffFields(tarifa);

    const title = document.getElementById('mensajeria-form-title');
    title.textContent = tarifa.id ? 'Configurar tarifa' : 'Añadir zona';
    document.getElementById('mensajeria-editor-location').textContent = tarifa.id ? `${tarifa.municipio} · ${tarifa.localidad}` : '';
    document.getElementById('mensajeria-editor-error').hidden = true;
    const {scrollX: x, scrollY: y} = window;
    const anchor = trigger?.getBoundingClientRect().top;
    const rowIndex = trigger?.closest('tr')?.sectionRowIndex;
    editor.addEventListener('close', () => {
        if (editor.open || tariffEditorToken !== window.PTHSecureData.token() ||
            !trigger || trigger.closest('.tab-cnt')?.classList.contains('hidden') ||
            document.getElementById('sec-admin-master')?.classList.contains('hidden')) return;
        const rows = [...document.querySelectorAll('#list-admin-mensajeria [data-tariff-id]')];
        const updated = tarifa.id && rows.find(row => row.dataset.tariffId === String(tarifa.id));
        const nearby = updated || (Number.isInteger(rowIndex) && rows[Math.min(rowIndex, rows.length - 1)]);
        const rowAction = nearby ? nearby.querySelector('[data-tariff-action="edit"]') : null;
        const target = rowAction || (trigger.isConnected ? trigger : document.getElementById('search-mensajeria'));
        target?.focus({preventScroll:true});
        const top = rowAction && Number.isFinite(anchor) ? window.scrollY + rowAction.getBoundingClientRect().top - anchor
            : trigger.isConnected ? y : window.scrollY + (target?.getBoundingClientRect().top ?? 0) - window.innerHeight / 2;
        window.scrollTo({left:x,top,behavior:'instant'});
    }, {once:true});
    editor.showModal();
    title.focus({preventScroll:true});
    editor.querySelector('.tariff-editor-body').scrollTop = 0;
}

// 7. BORRAR EL EVENTO VIEJO QUE INICIABA LOS MUNICIPIOS
// (Asegúrate de eliminar este bloque viejo de tu código para evitar duplicados):
/*
window.addEventListener('load', () => {
    const muniSelect = document.getElementById('check-municipio');
    if(muniSelect) {
        muniSelect.innerHTML = '<option value="" disabled selected>Seleccionar Municipio...</option>';
        Object.keys(tarifasMensajeria).forEach(muni => {
            muniSelect.innerHTML += `<option value="${muni}">${muni}</option>`;
        });
    }
});
*/


// 2. Función para actualizar repartos
window.actualizarLocalidades = function() {
    const municipio = document.getElementById('check-municipio').value;
    const locSelect = document.getElementById('check-localidad');

    locSelect.innerHTML = '<option value="" disabled selected>Elegir…</option>';

    if(municipio && tarifasMensajeria[municipio]) {
        locSelect.disabled = false;
        Object.keys(tarifasMensajeria[municipio]).forEach(loc => {
            const option = document.createElement('option');
            option.value = option.textContent = loc;
            locSelect.append(option);
        });
    } else {
        locSelect.disabled = true;
    }
};

// 3. Detectar si hay un equipo grande en el carrito (Lee directo de Supabase)
function carritoTieneEquipoGrande() {
    return cart.some(item => {
        // Lee la etiqueta exacta de la base de datos. Si dice Grande, cobra como Grande.
        return item.tamaño_envio === 'Grande';
    });
}

// 4. Calcular el precio final de la mensajería
function fillExpressTariffFields(row) {
    const readOnly = String(window.currentUserData?.rol).toLowerCase() === 'logistica';
    for (const size of ['pequeno','mediano','grande']) {
        for (const prefix of ['precio_expres_', 'minutos_expres_']) {
            const key = prefix + size, field = document.getElementById(key);
            if (field) { field.value = row[key] ?? ''; field.disabled = readOnly; }
        }
    }
}
function expressShippingSelected() {
    return !window.PTHPendingCheckoutUI?.localForm() && document.getElementById('check-shipping-service')?.value === 'express';
}
function checkoutExpressOffer() {
    if (window.navigator?.onLine === false || window.PTHPendingCheckoutUI?.localForm()) return null;
    return window.PTHCheckoutForm?.expressOffer({
        lines: cart, pickup: document.getElementById('check-recogida')?.checked,
        municipio: document.getElementById('check-municipio')?.value,
        localidad: document.getElementById('check-localidad')?.value, tariffs: tarifasMensajeria
    }) ?? null;
}
function renderExpressShipping() {
    const select = document.getElementById('check-shipping-service'), panel = document.getElementById('check-express-panel');
    if (!select || !panel) return;
    const offer = checkoutExpressOffer(), option = select.options[1];
    option.disabled = !offer;
    option.textContent = offer ? `Exprés — $${offer.price.toFixed(2)} USD · ${offer.minutes} min estimados` : 'Exprés no disponible';
    panel.classList.toggle('hidden', !offer && !expressShippingSelected());
    document.getElementById('check-express-status').textContent = !offer && expressShippingSelected() ? 'Exprés no está disponible. Elige Ordinaria o revisa la entrega.' : '';
}
window.obtenerCostoMensajeriaGlobal = function() {
    if (expressShippingSelected()) return checkoutExpressOffer()?.price ?? null;
    // Si marcó recogida, el envío es 0
    const isRecogida = document.getElementById('check-recogida')?.checked;
    if (isRecogida) return 0;

    const municipio = document.getElementById('check-municipio')?.value;
    const localidad = document.getElementById('check-localidad')?.value;
    if (newCheckoutShippingOverride && newCheckoutShippingOverride.fingerprint === window.PTHLowConnectivity.fingerprint(cart) && newCheckoutShippingOverride.municipio === municipio && newCheckoutShippingOverride.localidad === localidad && !newCheckoutShippingOverride.pickup) return newCheckoutShippingOverride.cost;

    if (window.PTHCheckoutForm) return window.PTHCheckoutForm.shipping({ lines: cart, municipio, localidad, pickup: false, tariffs: tarifasMensajeria });
    if (cart.some(item => item.tamaño_envio === 'Mediano')) return null;

    if (!municipio || !localidad) return null;

    const tarifa = tarifasMensajeria[municipio]?.[localidad];
    if(!tarifa) return null;

    let costoBase = carritoTieneEquipoGrande() ? tarifa.gr : tarifa.pq;

    // =====================================================================
    // --- INICIO REGLAS ESPECÍFICAS PARA EL PROVEEDOR A ---
    // (Asegúrate de que 'A' coincida con cómo guardas el nombre en tu base de datos, ej: 'Importadora A')
    const esProveedorA = cart.some(item => (item.proveedor || "").toUpperCase() === 'A' || (item.proveedor || "").toUpperCase().includes('PROVEEDOR A'));

    if (esProveedorA) {

        // 🛑 ESPACIO PARA DECIDIR EL PRECIO DE EQUIPOS GRANDES (PROVEEDOR A)
        // Cambia el 'null' por el precio que decidas (ej: 15).
        // Si lo dejas en 'null', el sistema usará la tarifa normal grande que ya tenías.
        const PRECIO_EQUIPOS_GRANDES_PROVEEDOR_A = null;

        if (carritoTieneEquipoGrande()) {
            // Aplicar tarifa personalizada para equipos grandes si la definiste arriba
            if (PRECIO_EQUIPOS_GRANDES_PROVEEDOR_A !== null) {
                costoBase = PRECIO_EQUIPOS_GRANDES_PROVEEDOR_A;
            }
        } else {
            // LÓGICA PARA EQUIPOS PEQUEÑOS Y MEDIANOS (Aspiradoras)
            const tieneAspiradora = cart.some(item => (item.nombre || "").toUpperCase().includes('ASPIRADORA'));
            const municipiosLejos =['Plaza de la Revolución', 'Playa', 'Cotorro', 'Habana del Este'];
            // Nota: Vedado pertenece a Plaza de la Revolución; Miramar y Santa Fe pertenecen a Playa.

            if (tieneAspiradora && municipiosLejos.includes(municipio)) {
                // Aspiradoras hacia lugares lejos (Vedado, Playa, Cotorro, Habana del Este)
                costoBase = 10;
            } else if (municipio === 'Cotorro' || municipio === 'Habana del Este') {
                // Cotorro y Habana del Este base general en 10
                costoBase = 10;
            } else {
                // Equipos pequeños y aspiradoras a lugares cerca (San Miguel, Cerro, Centro Habana, etc.)
                costoBase = 6;
            }
        }
    }
    // --- FIN REGLAS PROVEEDOR A ---
    // =====================================================================

    const totalEquipos = cart.reduce((acc, item) => acc + item.qty, 0);

    // Si llevan más de 3 equipos, el envío sube un 50%
    if (totalEquipos > 3) {
        costoBase = costoBase * 1.5;
    }

    return costoBase;
};

window.toggleRecogidaEnAlmacen = function() {
    const isChecked = document.getElementById('check-recogida').checked;
    const pending = window.PTHPendingCheckoutUI;
    const houseNumberRequired = pending?.localForm() ? pending.houseNumberRequired() : !readNewCheckoutOutcome()?.attempt;
    window.PTHCheckoutForm.setHouseNumberRequired(document,{pickup:isChecked,required:houseNumberRequired});

    const muni = document.getElementById('check-municipio');
    const loc = document.getElementById('check-localidad');
    const dir = document.getElementById('check-dir');
    const btnCoordinar = document.getElementById('btn-coordinar-almacen');

    // Inteligencia: Detectar si es cliente orgánico (sin gestor asignado)
    const isLogged = !!localStorage.getItem('pth_session'); // ¿Es un admin logueado?
    const referrer = JSON.parse(localStorage.getItem('pth_referrer_smart')); // ¿Viene por link?
    const esClienteOrganico = !isLogged && (!referrer || !referrer.nombre || referrer.nombre === 'Venta Directa');

    if (isChecked) {
        const service=document.getElementById('check-shipping-service');
        if(service)service.value='ordinary';
        muni.disabled = true; muni.required = false; muni.value = "";
        loc.disabled = true; loc.required = false; loc.innerHTML = '<option value="" disabled selected>No aplica</option>';
        dir.disabled = true; dir.required = false; dir.value = "Recogida en Almacén";

        // Si no tiene gestor, le mostramos el botón directo al administrador
        if (esClienteOrganico && btnCoordinar) {
            btnCoordinar.classList.remove('hidden');
        }
    } else {
        muni.disabled = false; muni.required = true;
        dir.disabled = false; dir.required = true; dir.value = "";
        actualizarLocalidades();

        // Ocultar botón si desmarca la casilla
        if (btnCoordinar) {
            btnCoordinar.classList.add('hidden');
        }
    }
    recalcularTotalFinal(); // Actualiza el precio al instante
};

// ==========================================
// LÓGICA DEL BUZÓN DE INTELIGENCIA (ADMIN)
// ==========================================
let reportesAdminRaw = [];

function formatTeamReportDate(value) {
    if (typeof value !== 'string' || !value.trim()) return 'Fecha no disponible';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return 'Fecha no disponible';
    return new Intl.DateTimeFormat('es-CU', {timeZone: 'America/Havana', year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false}).format(date) + ' (Cuba)';
}

function escapeTeamReportText(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}

async function loadAdminReports() {
    const container = document.getElementById('list-admin-reportes');
    if(container) container.innerHTML = `<p class="text-center text-gray-400 text-xs py-4 col-span-full"><span class="loader w-4 h-4 border-indigo-500"></span> Buscando reportes...</p>`;

    try {
        // Buscamos en la tabla donde se guardan los reportes
        const { data, error } = await supabaseClient
            .from('reportes_gestor')
            .select('*')
            .order('created_at', { ascending: false }); // Fecha real, no orden de UUID

        if (error) throw error;

        reportesAdminRaw = data;
        renderAdminReports();
    } catch (e) {
        console.error("Error cargando reportes:", e);
        if(container) container.innerHTML = `<p class="text-center text-red-400 text-xs py-4 col-span-full">Error al conectar con la base de datos.</p>`;
    }
}

function renderAdminReports() {
    const container = document.getElementById('list-admin-reportes');
    if (!container) return;

    if (!reportesAdminRaw || reportesAdminRaw.length === 0) {
        container.innerHTML = `<p class="text-center text-gray-400 font-bold text-xs py-10 col-span-full">El buzón está vacío. No hay reportes nuevos.</p>`;
        return;
    }

    container.innerHTML = reportesAdminRaw.map(r => {
        // Colores según el tipo de reporte
        let colorTag = "bg-gray-100 text-gray-600 border-gray-200";
        let icon = "info";
        if(r.categoria === 'Problema') { colorTag = "bg-red-50 text-red-600 border-red-200"; icon = "warning"; }
        if(r.categoria === 'Competencia') { colorTag = "bg-orange-50 text-orange-600 border-orange-200"; icon = "query_stats"; }
        if(r.categoria === 'Solicitud') { colorTag = "bg-blue-50 text-blue-600 border-blue-200"; icon = "inventory_2"; }
        if(r.categoria === 'Sugerencia') { colorTag = "bg-emerald-50 text-emerald-600 border-emerald-200"; icon = "lightbulb"; }

        // Botón para ver foto si adjuntaron una
        let imgHtml = '';
        if (r.imagen_url) {
            // Reconstruimos la URL pública de Supabase
            const urlFoto = `https://ljqwaovevfatkiigirhf.supabase.co/storage/v1/object/public/productos/${String(r.imagen_url).split('/').map(encodeURIComponent).join('/')}`;
            imgHtml = `
            <div class="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                <a href="${escapeTeamReportText(urlFoto)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[10px] bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded-lg font-black uppercase hover:bg-indigo-100 transition-colors">
                    <span class="material-symbols-outlined text-[14px]">image</span> Ver Foto Adjunta
                </a>
            </div>`;
        }

        return `
        <div class="bg-gray-50 dark:bg-gray-900 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between">
            <div>
                <div class="flex justify-between items-start mb-3">
                    <span class="px-2 py-1 rounded text-[9px] font-black uppercase border flex items-center gap-1 ${colorTag}">
                        <span class="material-symbols-outlined text-[12px]">${icon}</span> ${escapeTeamReportText(r.categoria)}
                    </span>
                    <span class="text-[9px] font-black text-gray-400 uppercase bg-white dark:bg-gray-800 px-2 py-1 rounded shadow-sm border border-gray-100 dark:border-gray-700">
                        Por: <span class="text-indigo-500">${escapeTeamReportText(r.gestor)}</span>
                    </span>
                </div>
                <p class="mb-3 text-xs text-gray-500">Enviado: ${formatTeamReportDate(r.created_at)}</p>
                <p class="text-xs text-gray-700 dark:text-gray-300 font-medium whitespace-pre-wrap leading-relaxed break-words">${escapeTeamReportText(r.mensaje)}</p>
            </div>
            ${imgHtml}
        </div>`;
    }).join('');
}

let categoriasAdminBD = [];

// 1. CARGAR CATEGORÍAS (Llama a esta función dentro de tu 'loadAdminData()')
async function loadAdminCategorias() {
    const { data, error } = await supabaseClient
        .from('categorias')
        .select('*')
        .order('orden', { ascending: true });

    if (!error && data) {
        categoriasAdminBD = data;
        renderAdminCategorias();
    }
}

// 2. DIBUJAR LA TABLA DE CATEGORÍAS
function renderAdminCategorias() {
    const container = document.getElementById('list-admin-categorias');
    if (!container) return;

    // Usamos inventoryRawAdmin (tu variable global de productos) para contar cuántos equipos hay en cada una
    const conteo = {};
    if (typeof inventoryRawAdmin !== 'undefined') {
        inventoryRawAdmin.forEach(p => {
            const cat = p.categoria ? p.categoria.toUpperCase() : 'VARIOS';
            conteo[cat] = (conteo[cat] || 0) + 1;
        });
    }

    container.innerHTML = categoriasAdminBD.map((c, index) => {
        const cantidad = conteo[c.nombre] || 0;
        const esUltimo = index === categoriasAdminBD.length - 1;
        const esPrimero = index === 0;

        return `
        <tr class="hover:bg-slate-50 dark:hover:bg-gray-900/50 transition-colors">
            <td class="p-4 text-center align-middle">
                <div class="flex flex-col items-center gap-1">
                    <button onclick="moverCategoria('${c.id}', -1, ${c.orden})" class="text-gray-400 hover:text-indigo-500 disabled:opacity-30" ${esPrimero ? 'disabled' : ''}><span class="material-symbols-outlined text-lg">keyboard_arrow_up</span></button>
                    <span class="text-xs font-black text-gray-700 dark:text-gray-300">${c.orden}</span>
                    <button onclick="moverCategoria('${c.id}', 1, ${c.orden})" class="text-gray-400 hover:text-indigo-500 disabled:opacity-30" ${esUltimo ? 'disabled' : ''}><span class="material-symbols-outlined text-lg">keyboard_arrow_down</span></button>
                </div>
            </td>
            <td class="p-4 align-middle">
                <p class="text-sm font-black text-slate-700 dark:text-white uppercase">${c.nombre}</p>
            </td>
            <td class="p-4 text-center align-middle">
                <span class="text-xs font-bold bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full">${cantidad} equipos</span>
            </td>
            <td class="p-4 text-right align-middle">
                <button onclick="adminEditCategoria('${c.id}', '${c.nombre}')" class="p-2 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-100 transition-colors shadow-sm ml-1" title="Renombrar">
                    <span class="material-symbols-outlined text-sm">edit</span>
                </button>
                <button onclick="adminDeleteCategoria('${c.id}', '${c.nombre}', ${cantidad})" class="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors shadow-sm ml-1" title="Eliminar">
                    <span class="material-symbols-outlined text-sm">delete</span>
                </button>
            </td>
        </tr>`;
    }).join('');
}

// 3. AGREGAR NUEVA
async function adminAddCategoria() {
    let nombre = prompt("Nombre de la nueva categoría:");
    if (!nombre) return;
    nombre = nombre.trim().toUpperCase();

    // Orden: Al final
    const nuevoOrden = categoriasAdminBD.length > 0 ? categoriasAdminBD[categoriasAdminBD.length - 1].orden + 1 : 1;

    const { error } = await supabaseClient.from('categorias').insert([{ nombre: nombre, orden: nuevoOrden }]);
    if (error) return alert("Error: Posiblemente ya existe una categoría con ese nombre.");

    loadAdminCategorias();
}

// 4. EDITAR / RENOMBRAR (¡Mágia! Cambia la categoría de los productos automáticamente)
async function adminEditCategoria(id, nombreViejo) {
    let nuevoNombre = prompt(`Renombrar categoría "${nombreViejo}" a:`, nombreViejo);
    if (!nuevoNombre || nuevoNombre.trim().toUpperCase() === nombreViejo) return;
    nuevoNombre = nuevoNombre.trim().toUpperCase();

    // 1. Actualizar el nombre en la tabla Categorías
    await supabaseClient.from('categorias').update({ nombre: nuevoNombre }).eq('id', id);

    // 2. Actualizar TODOS los productos que tenían ese nombre viejo
    await supabaseClient.from('productos').update({ categoria: nuevoNombre }).eq('categoria', nombreViejo);

    alert(`✅ Categoría renombrada a ${nuevoNombre} y productos actualizados.`);
    loadAdminData(); // Recargamos todo para actualizar inventario
    loadAdminCategorias();
}

// 5. ELIMINAR CATEGORÍA
async function adminDeleteCategoria(id, nombre, cantidadEquipos) {
    if (cantidadEquipos > 0) {
        const confirmar = confirm(`⚠️ CUIDADO: Hay ${cantidadEquipos} equipos en "${nombre}".\n\nSi eliminas esta categoría, esos equipos pasarán automáticamente a "VARIOS".\n\n¿Estás seguro?`);
        if (!confirmar) return;

        // Pasar los equipos a "VARIOS"
        await supabaseClient.from('productos').update({ categoria: 'VARIOS' }).eq('categoria', nombre);
    } else {
        if (!confirm(`¿Eliminar la categoría "${nombre}"?`)) return;
    }

    await supabaseClient.from('categorias').delete().eq('id', id);
    loadAdminData();
    loadAdminCategorias();
}

// 6. REORDENAR (Subir o Bajar)
async function moverCategoria(idActual, direccion, ordenActual) {
    // direccion: -1 (subir), 1 (bajar)
    const indexActual = categoriasAdminBD.findIndex(c => c.id === idActual);
    const indexVecino = indexActual + direccion;

    if (indexVecino < 0 || indexVecino >= categoriasAdminBD.length) return;

    const catActual = categoriasAdminBD[indexActual];
    const catVecina = categoriasAdminBD[indexVecino];

    // Intercambiamos los valores de 'orden'
    const ordenTemp = catActual.orden;
    const nuevoOrdenParaActual = catVecina.orden;
    const nuevoOrdenParaVecina = ordenTemp;

    // Actualizamos en base de datos
    await supabaseClient.from('categorias').update({ orden: nuevoOrdenParaActual }).eq('id', catActual.id);
    await supabaseClient.from('categorias').update({ orden: nuevoOrdenParaVecina }).eq('id', catVecina.id);

    loadAdminCategorias();
}



// ==========================================
// SISTEMA DE ADVERTENCIAS B2B / MAYORISTA
// ==========================================

const b2bSteps = [
    {
        icon: "domain",
        title: "SOLO EMPRESAS",
        html: `
            <p class="text-lg font-bold text-center leading-relaxed">
                Esta categoría es <span class="text-amber-500 font-black">EXCLUSIVA para MIPYMES y TCP</span> que puedan nacionalizar la mercancía.
            </p>
            <div class="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 p-4 mt-4 rounded-r-lg">
                <p class="text-sm font-bold text-red-700 dark:text-red-400">
                    🚫 NO se vende a personas naturales bajo ninguna circunstancia. Es estrictamente para negocios formales.
                </p>
            </div>`
    },
    {
        icon: "gavel",
        title: "PROCESO DE COMPRA",
        html: `
            <p class="text-base font-medium leading-relaxed mb-3">
                ⚠️ <span class="font-black text-slate-900 dark:text-white">NO es "llegar, pagar y recoger".</span> El proceso lleva un trámite legal:
            </p>
            <ul class="space-y-3 text-sm">
                <li class="flex items-start gap-2"><span class="material-symbols-outlined text-amber-500 text-lg">1</span> <b>Pago Adelantado:</b> Es obligatorio el pago por adelantado del total de la mercancía.</li>
                <li class="flex items-start gap-2"><span class="material-symbols-outlined text-amber-500 text-lg">2</span> <b>Facturación:</b> Se emite la factura comercial.</li>
                <li class="flex items-start gap-2"><span class="material-symbols-outlined text-amber-500 text-lg">3</span> <b>Aduana:</b> Se hace el trámite para que el cliente pague los impuestos (Nacionalización).</li>
                <li class="flex items-start gap-2"><span class="material-symbols-outlined text-red-500 text-lg">4</span> <b>Recogida:</b> Una vez liberado, el cliente debe ir OBLIGATORIAMENTE a recogerlo. <b class="text-red-500">NO HAY TRANSPORTE.</b></li>
            </ul>`
    },
    {
        icon: "location_on",
        title: "UBICACIÓN",
        html: `
            <div class="flex flex-col items-center justify-center py-6 text-center">
                <span class="material-symbols-outlined text-6xl text-amber-500 mb-4 animate-bounce">warehouse</span>
                <p class="text-xl font-bold leading-relaxed">
                    Todos los productos de esta categoría se encuentran físicamente en el <br><span class="text-2xl font-black text-slate-900 dark:text-white">Reparto Eléctrico</span>.
                </p>
            </div>`
    },
    {
        icon: "solar_power",
        title: "PANELES SOLARES",
        html: `
            <div class="bg-blue-50 dark:bg-blue-900/20 p-5 rounded-2xl border border-blue-200 dark:border-blue-800">
                <h4 class="font-black text-blue-800 dark:text-blue-300 uppercase mb-3 flex items-center gap-2">
                    <span class="material-symbols-outlined">lightbulb</span> Reglas para Paneles Solares
                </h4>
                <ul class="space-y-3 text-sm text-blue-900 dark:text-blue-100">
                    <li>📦 Solo se venden por <b>CONTENEDOR COMPLETO</b> (No por pallet, ni por unidad).</li>
                    <li>💰 Requiere un <b>30% de pago por adelantado</b>.</li>
                    <li>🚢 Llegan en <b>Abril</b> al puerto del Mariel.</li>
                    <li>🚛 El cliente debe buscar su contenedor directamente en el Mariel.</li>
                </ul>
            </div>`
    },
    {
        icon: "contract",
        title: "TÉRMINOS LEGALES",
        html: `
            <div class="text-xs space-y-3 text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 h-64 overflow-y-auto custom-scrollbar">
                <p class="font-black text-slate-900 dark:text-white text-sm">📥 PROCESO DE COMPRA Y CONDICIONES DE IMPORTACIÓN</p>
                <p>Guía detallada para la adquisición de mercancía bajo el régimen de importación vigente.</p>

                <p class="font-bold text-slate-800 dark:text-slate-200 mt-2">1. Identificación Jurídica y Contratación</p>
                <ul class="list-disc pl-4 space-y-1">
                    <li><b>Requisito Obligatorio:</b> El cliente debe poseer una licencia activa de MIPYME o TCP.</li>
                    <li><b>Intermediación:</b> El Contrato Comercial se formaliza obligatoriamente a través de una Importadora Estatal acreditada.</li>
                    <li><b>Acreditación:</b> Si es la primera operación, deberá completar el registro ante la entidad importadora.</li>
                </ul>

                <p class="font-bold text-slate-800 dark:text-slate-200 mt-2">2. Modalidades de Pago</p>
                <ul class="list-disc pl-4 space-y-1">
                    <li><b>Transferencia Bancaria:</b> Es la vía preferente (transferencia internacional).</li>
                    <li><b>Efectivo en Plaza:</b> Se acepta USD / EUR físico en oficinas corporativas autorizadas.</li>
                </ul>

                <p class="font-bold text-slate-800 dark:text-slate-200 mt-2">3. Estado y Ubicación de la Mercancía</p>
                <ul class="list-disc pl-4 space-y-1">
                    <li><b>Régimen de Importación:</b> La mercancía es necesario nacionalizarla dentro del Almacén Inbond (Reparto Eléctrico).</li>
                    <li><b>Custodia:</b> Los equipos permanecen bajo custodia de la Aduana General de la República hasta la liberación.</li>
                </ul>

                <p class="font-bold text-slate-800 dark:text-slate-200 mt-2">4. Gestión Aduanal y Plazos</p>
                <ul class="list-disc pl-4 space-y-1">
                    <li><b>Trámites:</b> El equipo gestiona la Declaración de Mercancía (DM) y el permiso de extracción.</li>
                    <li><b>Tiempos:</b> Este proceso toma habitualmente entre 24 y 48 horas hábiles.</li>
                </ul>

                <p class="font-bold text-slate-800 dark:text-slate-200 mt-2">5. Entrega y Aranceles</p>
                <ul class="list-disc pl-4 space-y-1">
                    <li><b>Condición de Entrega:</b> Modalidad DAP. Entrega exclusiva en puerta del Almacén Inbond.</li>
                    <li><b>Costos Tributarios:</b> El cliente asume aranceles aduanales y gastos operativos del MINCEX. No son sobrecargos comerciales.</li>
                </ul>
            </div>`
    }
];

// Variables para saber qué interrumpió el modal
let currentB2BStep = 0;
let pendingB2BAction = null; // 'category' o 'product'
let pendingB2BTarget = null; // nombre de la categoría o del producto

// Modificada para recibir la acción y el destino
function openB2BModal(action, target) {
    currentB2BStep = 0;
    pendingB2BAction = action;
    pendingB2BTarget = target;
    document.getElementById('modal-b2b-warnings').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderB2BStep();
}

function closeB2BModal() {
    document.getElementById('modal-b2b-warnings').classList.add('hidden');
    document.body.style.overflow = 'auto';
}

function renderB2BStep() {
    const step = b2bSteps[currentB2BStep];

    document.getElementById('b2b-icon').innerText = step.icon;
    document.getElementById('b2b-title').innerText = step.title;
    document.getElementById('b2b-content').innerHTML = step.html;

    // Dibujar los punticos de progreso
    const dotsHtml = b2bSteps.map((_, i) => `
        <div class="w-2.5 h-2.5 rounded-full transition-all ${i === currentB2BStep ? 'bg-white scale-125' : 'bg-white/30'}"></div>
    `).join('');
    document.getElementById('b2b-dots').innerHTML = dotsHtml;

    // Actualizar el texto del botón
    const btnText = document.getElementById('b2b-btn-text');
    if (currentB2BStep === b2bSteps.length - 1) {
        btnText.innerText = "Acepto las condiciones";
        document.getElementById('btn-b2b-next').classList.replace('text-amber-400', 'text-emerald-400');
    } else {
        btnText.innerText = "De acuerdo, continuar";
        document.getElementById('btn-b2b-next').classList.replace('text-emerald-400', 'text-amber-400');
    }
}

// Lógica inteligente al terminar los pasos
function nextB2BStep() {
    if (currentB2BStep < b2bSteps.length - 1) {
        currentB2BStep++;
        renderB2BStep();
    } else {
        // 1. Guardar en sesión para no volver a molestar
        sessionStorage.setItem('pth_b2b_accepted', 'true');

        // 2. Cerrar Modal
        closeB2BModal();

        // 3. Ejecutar la acción que quedó pendiente (¡La Magia!)
        if (pendingB2BAction === 'category') {
            filterByCategory(pendingB2BTarget);
        } else if (pendingB2BAction === 'product') {
            openDetail(pendingB2BTarget); // Reintenta abrir el producto, pero ahora pasará libre
        }
    }
}
// ==========================================
// CONTINUACIÓN DE LÓGICA PARA PANELES SOLARES
// ==========================================
function acceptSolarWarning() {
    document.getElementById('modal-solar-warning').classList.add('hidden');
    const productName = document.getElementById('solar-product-name').value;

    // Volver a llamar a openDetail, pero pasándole "true" para que salte la advertencia
    openDetail(productName, true);
}


// ==========================================
// ORDENAMIENTO POR DEFECTO (CLIENTES VS GESTORES)
// ==========================================
const loadProductsOriginal = loadProducts;
loadProducts = async function() {
    await loadProductsOriginal(); // Carga todos los productos

    if (!window.gestorName) {
        // Si es CLIENTE: Forzar que vea "Lo Más Nuevo" por defecto
        const publicSel = document.getElementById('sort-selector-public');
        if(publicSel) publicSel.value = 'nuevo';
    }

    // Ejecutamos el ordenamiento
    if (typeof applySort === "function") {
        applySort();
    }
};


// ==========================================
// RADAR GESTOR: RECORDATORIO DE INACTIVIDAD B2B
// ==========================================
let idleB2BTimer;

function startB2BIdleTimer() {
    return; // <--- AÑADE ESTO PARA DESACTIVARLO

    clearTimeout(idleB2BTimer);

    // 1. Validar que sea un gestor (Si es cliente normal, no lo molestamos)
    if (!window.gestorName) return;

    // 2. Si ya se le recordó en esta sesión, no insistimos más
    if (sessionStorage.getItem('pth_b2b_reminded')) return;

    // 3. Verificar en qué categoría está
    const isMayorista = activeCategory && (activeCategory.toUpperCase().includes('MAYORISTA') || activeCategory.toUpperCase().includes('B2B') || activeCategory.toUpperCase().includes('MIPYME'));

    // Si ya está en la categoría mayorista, no activamos el reloj
    if (isMayorista) return;

    // 4. Si está viendo otras cosas, activamos un reloj de 60 segundos
    idleB2BTimer = setTimeout(() => {
        // Doble validación por si cambió de categoría justo en el segundo 59
        const isStillOutsideB2B = activeCategory && !(activeCategory.toUpperCase().includes('MAYORISTA') || activeCategory.toUpperCase().includes('B2B') || activeCategory.toUpperCase().includes('MIPYME'));

        if (isStillOutsideB2B) {
            document.getElementById('modal-b2b-reminder').classList.remove('hidden');
            sessionStorage.setItem('pth_b2b_reminded', 'true'); // Marcar como visto
        }
    }, 60000); // 60,000 ms = 60 segundos
}

// Función para el botón "Ver Mayorista Ahora" del recordatorio
function goToMayoristaFromReminder() {
    document.getElementById('modal-b2b-reminder').classList.add('hidden');

    // Buscamos la categoría B2B y saltamos a ella
    // (Asegúrate de que 'MAYORISTA' coincida con cómo se llama en tu menú)
    filterByCategory('MAYORISTA');
}

// Inyectamos el reloj en el clic de categorías
const originalFilterByCategory = filterByCategory;
filterByCategory = function(cat) {
    originalFilterByCategory(cat);
    startB2BIdleTimer(); // Reinicia el reloj de inactividad cada vez que cambie de categoría
};

// Iniciar el reloj 5 segundos después de que cargue la web (solo si el gestor está logueado)
window.addEventListener('load', () => {
    setTimeout(startB2BIdleTimer, 5000);
});

function setVPQuickFilter(days) {
    const hoy = new Date();
    const fechaInicio = new Date();
    fechaInicio.setDate(hoy.getDate() - days);

    // Formatear a YYYY-MM-DD para los inputs
    const isoHoy = hoy.toISOString().split('T')[0];
    const isoInicio = fechaInicio.toISOString().split('T')[0];

    document.getElementById('vp-fecha-desde').value = isoInicio;
    document.getElementById('vp-fecha-hasta').value = isoHoy;

    calculateProductSales();
}

function resetVPFilters() {
    document.getElementById('vp-fecha-desde').value = "";
    document.getElementById('vp-fecha-hasta').value = "";
    calculateProductSales();
}
function populateInventarioProveedorFilter() {
    const selectProv = document.getElementById('filter-inventario-proveedor');
    if (!selectProv || !inventoryRawAdmin) return;

    const currentVal = selectProv.value || 'TODOS';
    // Extrae los proveedores únicos y los ordena alfabéticamente
    const proveedores = [...new Set(inventoryRawAdmin.map(p => p.proveedor || 'General'))].sort();

    selectProv.innerHTML = '<option value="TODOS">Todos los Proveedores</option>' +
                          proveedores.map(p => `<option value="${p}">${p}</option>`).join('');
    selectProv.value = currentVal;
}

// 1. Población dinámica de proveedores sin duplicados ni espacios basura
function updateFormProviders() {
    const selectProv = document.getElementById('p-proveedor');
    if (!selectProv) return;

    // Recuperamos los productos cargados actualmente para extraer los proveedores existentes
    const listaOriginal = (typeof inventoryRawAdmin !== 'undefined' && inventoryRawAdmin.length > 0) ? inventoryRawAdmin : productosRaw;

    // Extraemos nombres únicos aplicando .trim() para limpiar espacios accidentales anteriores
    const proveedoresUnicos = [...new Set(listaOriginal.map(p => (p.proveedor || 'General').trim()))].sort();

    // Guardamos el valor seleccionado actualmente para no perderlo al redibujar
    const valorActual = selectProv.value;

    // Renderizamos las opciones limpias
    selectProv.innerHTML = proveedoresUnicos.map(p => `<option value="${p}">${p}</option>`).join('');

    // Si había un valor seleccionado válido, lo mantenemos seleccionado
    if (valorActual && proveedoresUnicos.includes(valorActual)) {
        selectProv.value = valorActual;
    }
}

// 2. Función para registrar un nuevo proveedor de forma controlada y desinfectada
function agregarNuevoProveedor() {
    let nuevoProv = prompt("Escribe el nombre del nuevo Proveedor / Almacén:");
    if (!nuevoProv) return;

    // Eliminamos cualquier espacio accidental al inicio o al final
    nuevoProv = nuevoProv.trim();

    if (nuevoProv === "") return;

    const selectProv = document.getElementById('p-proveedor');
    if (!selectProv) return;

    // Comprobamos si ya existe en la lista para evitar duplicarlo
    let existe = false;
    for (let i = 0; i < selectProv.options.length; i++) {
        if (selectProv.options[i].value.toLowerCase() === nuevoProv.toLowerCase()) {
            selectProv.selectedIndex = i; // Si ya existe, simplemente lo seleccionamos
            existe = true;
            break;
        }
    }

    if (!existe) {
        // Creamos la nueva opción de manera segura
        const opt = document.createElement('option');
        opt.value = nuevoProv;
        opt.innerHTML = nuevoProv;
        selectProv.appendChild(opt);
        selectProv.value = nuevoProv; // La dejamos seleccionada
    }
}

// Only unconfigured products are eligible. Existing rows (including zero/null
// commissions and legacy duplicates) are never changed by this operation.
let halfCommissionAssignment = null;
let halfCommissionBusy = false;
async function autoAssignHalfCommissions(event) {
    const btn = event?.currentTarget || document.getElementById('btn-auto-assign-subcommissions');
    if (halfCommissionBusy || !btn) return;
    halfCommissionBusy = true;
    const originalHTML = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = 'Verificando...';
    let token;
    let received = false;
    try {
        const api = window.PTHSecureData;
        token = api.token();
        await api.restore();
        const owner = api.accountId();
        const assertSession = () => {
            if (!token || token !== api.token() || owner !== api.accountId()) {
                halfCommissionAssignment = null;
                throw new Error('La sesión cambió. Vuelve a entrar antes de continuar.');
            }
        };
        assertSession();
        const hierarchy = await resolveSalesHierarchy(window.gestorName);
        assertSession();
        if (hierarchy?.isSubgestor) throw new Error('Solo el gestor principal puede asignar comisiones.');
        if (halfCommissionAssignment?.owner !== owner) halfCommissionAssignment = null;
        const resume = halfCommissionAssignment !== null;
        if (!confirm(resume
            ? '¿Continuar la asignación pendiente? Se verificará el mismo lote sin duplicar registros. Las comisiones existentes seguirán intactas.'
            : '¿Asignar el 50% de la comisión base, redondeado hacia abajo, a los productos disponibles SIN configuración?\n\nNo se cambiarán precios, visibilidad ni comisiones existentes, incluso si están en cero.')) return;
        assertSession();
        if (!resume) {
            const productIds = [];
            for (let offset = 0; ; offset += 1000) {
                const {data, error} = await supabaseClient.from('productos').select('id')
                    .eq('disponible', 'SI').order('id').range(offset, offset + 999).forSession(token);
                assertSession();
                if (error) throw error;
                if (!Array.isArray(data)) throw new Error('No se pudo verificar el catálogo.');
                productIds.push(...data.map(product => product.id));
                if (data.length < 1000) break;
            }
            const uniqueIds = [...new Set(productIds)];
            if (!uniqueIds.length) { alert('No hay productos disponibles para configurar.'); return; }
            const batches = [];
            for (let i = 0; i < uniqueIds.length; i += 100) {
                batches.push({batchId: crypto.randomUUID(), productIds: uniqueIds.slice(i, i + 100)});
            }
            halfCommissionAssignment = {owner, batches, next: 0, inserted: 0, skippedExisting: 0, skippedUnavailable: 0};
        }
        const job = halfCommissionAssignment;
        while (job.next < job.batches.length) {
            assertSession();
            btn.textContent = `Procesando lote ${job.next + 1} de ${job.batches.length}...`;
            const batch = job.batches[job.next];
            // No automatic replay after a lost response. A user retry uses this
            // exact batch ID and the server returns its transactional receipt.
            const {data, error} = await api.assignHalfCommissions(batch, token);
            assertSession();
            if (error) throw error;
            if (!data || data.batchId !== batch.batchId || data.requested !== batch.productIds.length ||
                !['inserted', 'skippedExisting', 'skippedUnavailable'].every(key => Number.isInteger(data[key]) && data[key] >= 0) ||
                data.inserted + data.skippedExisting + data.skippedUnavailable !== data.requested) {
                throw new Error('No se pudo confirmar el resultado del lote.');
            }
            job.inserted += data.inserted;
            job.skippedExisting += data.skippedExisting;
            job.skippedUnavailable += data.skippedUnavailable;
            job.next++;
            received = true;
        }
        halfCommissionAssignment = null;
        alert(`✅ Asignación terminada.\nProductos nuevos configurados: ${job.inserted}.\nConfiguraciones existentes conservadas: ${job.skippedExisting}.\nNo disponibles u omitidos: ${job.skippedUnavailable}.`);
    } catch (error) {
        const job = halfCommissionAssignment;
        const progress = job ? `\nLotes confirmados: ${job.next} de ${job.batches.length}. Productos nuevos confirmados: ${job.inserted}.\nEl último lote puede haberse guardado. Pulsa el botón de nuevo para verificarlo y continuar sin duplicar registros.` : '';
        alert('No se completó la asignación: ' + (error.message || 'Error de conexión.') + progress);
    } finally {
        // Invalidate even after an uncertain response: never leave the old view
        // suggesting that a committed, unacknowledged batch did not happen.
        let sameSession = false;
        try { sameSession = token && token === window.PTHSecureData.token(); } catch (_) { /* Release UI even if storage is unavailable. */ }
        if (sameSession) {
            try { window.PTHSecureData.clearCaches(); } catch (_) { /* Optional cached display. */ }
            try { localStorage.removeItem('pth_catalogo_cache_time'); } catch (_) { /* Storage can be full. */ }
            if (received) {
                Promise.resolve().then(() => renderGestorPricing()).catch(() => {});
                Promise.resolve().then(() => loadProducts()).catch(() => {});
            }
        }
        btn.innerHTML = originalHTML;
        btn.disabled = false;
        halfCommissionBusy = false;
    }
}


// =====================================================
// SISTEMA DE VALORACIONES Y ESTRELLAS (CORREGIDO Y ADAPTADO AL INVENTARIO)
// =====================================================

// Generador de opiniones específicas y coherentes según el inventario real (CSV)
function getDefaultReviews(productId, productName, category) {
    const nameLower = productName.toLowerCase();
    const catUpper = (category || "").toUpperCase();

    // 1. RESEÑAS ESPECÍFICAS DE PRODUCTOS DEL CSV (Por ID único)
    const specificReviews = {
        // Bocinas Logitech Z150 (Corregido para Audio)
        "435f9f98-447d-4365-b10b-a5f1ba22cc47": [
            { cliente_nombre: "Julio César", calificacion: 5, comentario: "Para su tamaño tienen un sonido estéreo muy nítido y limpio. Ideales para la laptop o la PC de escritorio.", fecha: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Split inverter 1T Panasonic
        "083b9688-bb43-4d26-bfd0-7f6f2af364ab": [
            { cliente_nombre: "Yusniel M.", calificacion: 5, comentario: "Enfría la sala súper rápido y casi no se siente el ruido. El ahorro con el inverter se nota bastante en la corriente.", fecha: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
            { cliente_nombre: "Claudia Santana", calificacion: 5, comentario: "Excelente equipo, original y sellado de fábrica. El flujo de aire es muy potente.", fecha: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Mini DC UPS - Nemo
        "0187dacd-d620-40fa-8d5f-9bb295482f50": [
            { cliente_nombre: "Humberto Ruiz", calificacion: 5, comentario: "Una maravilla para mantener el router encendido durante los apagones. Me dura más de 4 horas sin problema.", fecha: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Estación de energía portátil Infinisolar 2000W
        "02474b2c-975f-4594-b006-e4c6ebda68b3": [
            { cliente_nombre: "Carlos Alberto", calificacion: 5, comentario: "Excelente inversión para la casa. Levanta el refrigerador, luces y ventiladores a la vez. Muy silencioso.", fecha: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Batidora MARWA 3.5L
        "03a51755-848e-4731-aa41-8bfa42b5ef68": [
            { cliente_nombre: "Lisandra Cruz", calificacion: 5, comentario: "Vaso gigante y con tremenda fuerza. Ideal para batidos y puré, me encanta.", fecha: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString() },
            { cliente_nombre: "Mayra Gómez", calificacion: 5, comentario: "Muy buena batidora de uso diario. Tritura el hielo sin esfuerzo alguno.", fecha: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Lavadora semiautomática 7kg Milexus
        "055e32df-6a95-4e9e-a8cb-57b547306a9b": [
            { cliente_nombre: "Dianelys P.", calificacion: 5, comentario: "Lava muy limpio y exprime excelente. Muy práctica y compacta para apartamentos de poco espacio.", fecha: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Smart TV 32" Samsung
        "07aa81c1-a2b5-470a-a2bc-866174966cfd": [
            { cliente_nombre: "Michel L.", calificacion: 5, comentario: "Calidad de imagen increíble como todo lo de Samsung. Conectó al Wi-Fi de inmediato.", fecha: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Bicicleta de montaña 24 Huffy
        "0540fe9c-4efa-4c00-89a4-4bc7535ba0f7": [
            { cliente_nombre: "Reinier Oliva", calificacion: 5, comentario: "Súper fuerte, ideal para las calles de La Habana. Los cambios Shimano responden de maravilla.", fecha: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Olla Reina 4L EKO
        "216dde2c-e55f-459f-bede-194b73b812f8": [
            { cliente_nombre: "Magaly S.", calificacion: 5, comentario: "Ablanda los frijoles en un momento. Muy útil que venga con la junta de repuesto.", fecha: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000).toISOString() }
        ],
        // Arrocera Decakila
        "23156c57-fa37-4134-b026-19727aaef40a": [
            { cliente_nombre: "Mirtha H.", calificacion: 5, comentario: "Me encanta la vaporera de arriba, puedo hacer los vegetales mientras se cocina el arroz abajo. Ahorra tiempo.", fecha: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() }
        ]
    };

    // 1. Si el producto tiene reseñas personalizadas por ID, las devolvemos inmediatamente
    if (specificReviews[productId]) {
        return specificReviews[productId];
    }

    // 2. Si no, devolvemos ejemplos genéricos coherentes basados en su categoría o palabras clave
    if (nameLower.includes('bateria') || nameLower.includes('batería')) {
        return [
            { cliente_nombre: "Jorge Luis", calificacion: 5, comentario: "Excelente rendimiento y retención de carga. Se nota la diferencia de calidad al usarla.", fecha: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString() }
        ];
    } else if (catUpper === "MUNDO FRIO" || nameLower.includes('split') || nameLower.includes('nevera') || nameLower.includes('refrigerador')) {
        return [
            { cliente_nombre: "Gisela Ramos", calificacion: 5, comentario: "Buen rendimiento. Mantiene la temperatura perfecta y la entrega a domicilio fue rápida.", fecha: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString() }
        ];
    } else if (catUpper === "COCINA") {
        return [
            { cliente_nombre: "Beatriz M.", calificacion: 5, comentario: "Muy buena calidad. La atención fue excelente desde el primer contacto en el chat.", fecha: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString() }
        ];
    } else if (catUpper === "TECNOLOGÍA") {
        return [
            { cliente_nombre: "Roberto Diaz", calificacion: 5, comentario: "Muy confiable y de excelente marca. Funciona exactamente como se describe en la ficha técnica.", fecha: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString() }
        ];
    }

    // 3. Si no cumple ninguna de estas reglas, devolvemos array vacío (activará "Sé el primero en opinar")
    return [];
}

function renderVerifiedStars(value) {
    const rating = Math.max(0, Math.min(5, Number(value) || 0));
    return Array.from({ length: 5 }, (_, index) =>
        `<span class="material-symbols-outlined text-sm ${index < rating ? 'font-fill text-amber-400' : 'text-slate-200'}">star</span>`
    ).join('');
}

function getApproximateReviewDate(value) {
    if (!value) return 'Fecha de entrega verificada';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Fecha de entrega verificada';
    return date.toLocaleDateString('es-CU', { month: 'long', year: 'numeric' });
}

function renderVerifiedOpinionCard(review, compact = false) {
    const catalogProduct = (Array.isArray(productosRaw) ? productosRaw : []).find(product =>
        (review.producto_id && String(product.id) === String(review.producto_id))
        || String(product.nombre || '').trim().toLowerCase() === String(review.producto_nombre || '').trim().toLowerCase()
    );
    const isCurrentlyUnavailable = catalogProduct && !isProductCurrentlyAvailable(catalogProduct);
    const municipality = review.mostrar_municipio && review.municipio
        ? `<span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-xs">location_on</span>${gestorSafeText(review.municipio)}</span>`
        : '';
    const authorizedPhoto = review.foto_autorizada && review.foto_url ? review.foto_url : '';
    const catalogPhoto = review.producto_imagen_url || catalogProduct?.thumbnail || catalogProduct?.imagen || '';
    const productReferencePhoto = catalogPhoto ? fixDriveUrl(catalogPhoto) : '';
    const productImageClass = `${compact ? 'h-16 w-16' : 'h-24 w-24'} shrink-0 rounded-2xl border border-slate-100 bg-white object-contain p-2 shadow-sm`;
    const productImage = productReferencePhoto
        ? (window.PTHProductImages
            ? window.PTHProductImages.render(productReferencePhoto, 'Imagen del producto adquirido', productImageClass, 'compact')
            : `<img src="${gestorSafeText(productReferencePhoto)}" alt="Imagen del producto adquirido" class="${productImageClass}" loading="lazy">`)
        : '';
    const realPhoto = authorizedPhoto
        ? `<figure class="mt-4">
            <img src="${gestorSafeText(authorizedPhoto)}" alt="Foto real autorizada de la compra entregada" class="${compact ? 'h-28' : 'h-44'} w-full rounded-2xl bg-white object-contain" loading="lazy">
            <figcaption class="mt-1 text-[8px] font-bold text-slate-400">Foto real compartida con autorización</figcaption>
        </figure>`
        : '';
    if (!compact) {
        const scores = [['Atención',review.valoracion_atencion],['Mensajería',review.valoracion_mensajeria]]
            .filter(([,score]) => Number(score)>0 && Number(score)<=5)
            .map(([name,score]) => `<span>${name} <b>★ ${Number(score)}/5</b></span>`).join('');
        return `<article class="pth-customer-quote">
            <div class="pth-receipt-line"><b><svg class="sf-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 2 4 .3.8 4L22 12l-2.2 3.7-.8 4-4 .3-3 2-3-2-4-.3-.8-4L2 12l2.2-3.7.8-4L9 4zM8 12l3 3 5-6"/></svg>Compra entregada</b>
                <span>${getApproximateReviewDate(review.fecha_entrega)}</span>${municipality}</div>
            ${review.comentario ? `<blockquote>“${gestorSafeText(review.comentario)}”</blockquote>` : ''}
            ${scores ? `<div class="pth-review-scores">${scores}</div>` : ''}
            <div class="pth-bought">${productImage}<div><strong>${gestorSafeText(review.producto_nombre || 'Producto verificado')}</strong>
                ${isCurrentlyUnavailable ? '<small>Agotado actualmente</small>' : ''}
                ${productReferencePhoto ? '<small>Imagen de referencia</small>' : ''}</div></div>
            ${realPhoto}
            <small>Opinión publicada con autorización</small>
        </article>`;
    }
    return `
        <article class="pth-verified-review relative overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-blue-50 p-4 shadow-sm">
            <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[8px] font-black uppercase tracking-wider text-white">
                    <span class="material-symbols-outlined text-xs">verified</span> Compra entregada
                </span>
                <span class="text-[9px] font-bold capitalize text-slate-400">${getApproximateReviewDate(review.fecha_entrega)}</span>
                ${municipality ? `<span class="text-[9px] font-bold text-slate-400">${municipality}</span>` : ''}
            </div>
            <p class="mt-4 text-[9px] font-black uppercase tracking-wider text-[#1a4789]">Producto adquirido</p>
            <div class="mt-2 flex items-center gap-3">
                ${productImage}
                <div class="min-w-0">
                    <p class="text-xs font-black leading-snug text-slate-800">${gestorSafeText(review.producto_nombre || 'Producto verificado')}</p>
                    ${isCurrentlyUnavailable ? '<span class="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-1 text-[8px] font-black uppercase tracking-wide text-slate-500">Agotado actualmente</span>' : ''}
                    ${productReferencePhoto ? '<p class="mt-2 text-[8px] font-bold text-slate-400">Imagen de referencia del equipo comprado</p>' : ''}
                </div>
            </div>
            <p class="mt-4 ${compact ? 'text-xs' : 'text-sm'} font-bold leading-relaxed text-slate-700">“${gestorSafeText(review.comentario)}”</p>
            <div class="mt-4 grid grid-cols-2 gap-2">
                <div class="rounded-xl bg-white p-3 shadow-sm">
                    <p class="text-[8px] font-black uppercase text-slate-400">Atención</p>
                    <div class="mt-1 flex">${review.valoracion_atencion ? renderVerifiedStars(review.valoracion_atencion) : '<span class="text-[9px] font-bold text-slate-400">Comentario verificado</span>'}</div>
                </div>
                <div class="rounded-xl bg-white p-3 shadow-sm">
                    <p class="text-[8px] font-black uppercase text-slate-400">Mensajería</p>
                    <div class="mt-1 flex">${review.valoracion_mensajeria ? renderVerifiedStars(review.valoracion_mensajeria) : '<span class="text-[9px] font-bold text-slate-400">No valorada</span>'}</div>
                </div>
            </div>
            ${realPhoto}
            <p class="mt-3 flex items-center gap-1 text-[8px] font-bold text-slate-400"><span class="material-symbols-outlined text-xs">privacy_tip</span> Identidad protegida · publicación autorizada</p>
        </article>`;
}

async function loadVerifiedSocialProof() {
    const list = document.getElementById('verified-social-proof-list');
    const deliveredLabel = document.getElementById('social-proof-delivered-count');
    if (!list && !deliveredLabel) return;
    try {
        const [reviewsResult, deliveredResult] = await Promise.all([
            supabaseClient
                .from('opiniones_verificadas')
                .select('id, producto_id, producto_nombre, producto_imagen_url, comentario, valoracion_atencion, valoracion_mensajeria, municipio, mostrar_municipio, foto_url, foto_autorizada, fecha_entrega')
                .eq('aprobada', true)
                .eq('consentimiento_publicacion', true)
                .order('fecha_entrega', { ascending: false })
                .limit(6),
            supabaseClient.rpc('contar_pedidos_entregados')
        ]);

        if (deliveredLabel) {
            const deliveredCount = Number(deliveredResult.data);
            deliveredLabel.textContent = !deliveredResult.error && Number.isFinite(deliveredCount)
                ? `${deliveredCount} ${deliveredCount === 1 ? 'pedido entregado confirmado' : 'pedidos entregados confirmados'}`
                : 'Opiniones vinculadas a entregas confirmadas';
        }

        if (!list) return;
        const reviews = reviewsResult.error ? [] : (reviewsResult.data || []);
        if (!reviews.length) {
            list.innerHTML = `
                <div class="rounded-3xl border border-slate-200 bg-slate-50 p-8 text-center">
                    <span class="material-symbols-outlined text-3xl text-slate-300">verified_user</span>
                    <p class="mt-2 text-xs font-black text-slate-700">Preparando opiniones verificadas</p>
                    <p class="mx-auto mt-1 max-w-md text-[10px] font-bold leading-relaxed text-slate-400">Solo mostraremos experiencias de compras entregadas cuando el cliente haya autorizado expresamente su publicación.</p>
                </div>`;
            return;
        }
        const nav = document.getElementById('pth-review-nav');
        let current = 0;
        function displayReview(index) {
            current = (index + reviews.length) % reviews.length;
            list.innerHTML = renderVerifiedOpinionCard(reviews[current]);
            if (nav) nav.querySelector('span').textContent = `${current + 1} de ${reviews.length}`;
        }
        displayReview(0);
        if (nav) {
            nav.hidden = reviews.length < 2;
            nav.firstElementChild.onclick = () => displayReview(current - 1);
            nav.lastElementChild.onclick = () => displayReview(current + 1);
        }
    } catch (error) {
        console.error('No se pudo cargar la prueba social verificada:', error);
        if (deliveredLabel) deliveredLabel.textContent = 'Opiniones vinculadas a entregas confirmadas';
        if (list) list.innerHTML = `
            <div class="rounded-3xl border border-slate-200 bg-slate-50 p-8 text-center">
                <p class="text-xs font-black text-slate-600">Las opiniones verificadas estarán disponibles próximamente.</p>
            </div>`;
    }
}

window.addEventListener('load', () => {
    const reviews = document.getElementById('verified-social-proof-list');
    if (!reviews || !('IntersectionObserver' in window)) return loadVerifiedSocialProof();
    const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        void loadVerifiedSocialProof();
    }, {rootMargin:'480px 0px'});
    observer.observe(reviews);
}, {once:true});

// Cargar únicamente opiniones verificadas del producto.
async function loadProductReviews(productId, productName, category) {
    const listContainer = document.getElementById('detail-reviews-list');
    const avgStarsContainer = document.getElementById('detail-avg-stars');
    if (!listContainer) return;

    listContainer.innerHTML = `<div class="text-center py-4 text-xs text-slate-500">Cargando opiniones...</div>`;

    let realReviews = [];
    try {
        const { data, error } = await supabaseClient
            .from('opiniones_verificadas')
            .select('producto_id, producto_nombre, producto_imagen_url, comentario, valoracion_atencion, valoracion_mensajeria, municipio, mostrar_municipio, foto_url, foto_autorizada, fecha_entrega')
            .eq('producto_id', String(productId))
            .eq('aprobada', true)
            .eq('consentimiento_publicacion', true)
            .order('fecha_entrega', { ascending: false })
            .limit(5);

        if (!error && data) {
            realReviews = data;
        }
    } catch (e) {
        console.error("Error al cargar opiniones reales", e);
    }

    // EVALUAR ESTADO VACÍO: Si el producto no tiene opiniones en la base de datos
    if (realReviews.length === 0) {
        avgStarsContainer.innerHTML = `<span class="text-xs text-slate-500 dark:text-slate-400">Sin valoraciones aún</span>`;
        listContainer.innerHTML = `
        <div class="flex flex-col items-center justify-center p-6 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-dashed border-gray-200 dark:border-gray-700/80 text-center text-slate-400">
            <span class="material-symbols-outlined text-3xl mb-2 text-slate-300">rate_review</span>
            <p class="text-xs font-black uppercase text-slate-600 dark:text-slate-300 mb-1">Aún no hay opiniones</p>
            <p class="text-[10px] text-slate-500">¿Compraste este equipo? Sé el primero en compartir tu experiencia.</p>
        </div>`;
        return;
    }

    // Calcular promedio de las opiniones de la base de datos
    const ratedReviews = realReviews.filter(review => Number(review.valoracion_atencion) > 0);
    if (ratedReviews.length) {
        const avg = ratedReviews.reduce((sum, review) => sum + Number(review.valoracion_atencion), 0) / ratedReviews.length;
        avgStarsContainer.innerHTML = `${renderVerifiedStars(Math.round(avg))} <span class="text-xs text-slate-500 dark:text-slate-400">(${ratedReviews.length})</span>`;
    } else {
        avgStarsContainer.innerHTML = `<span class="text-xs text-slate-500 dark:text-slate-400">${realReviews.length} ${realReviews.length === 1 ? 'compra verificada' : 'compras verificadas'}</span>`;
    }
    listContainer.innerHTML = realReviews.map(review => renderVerifiedOpinionCard(review, true)).join('');
}

// Control interactivo de las estrellas en el formulario
window.setFormStars = function(rating) {
    document.getElementById('input-rating').value = rating;
    const stars = document.querySelectorAll('#form-stars span');
    stars.forEach((star, idx) => {
        if (idx < rating) {
            star.classList.add('font-fill');
            star.classList.remove('text-gray-300');
        } else {
            star.classList.remove('font-fill');
            star.classList.add('text-gray-300');
        }
    });
};

// Enviar opinión a la base de datos
window.submitProductReview = async function() {
    if (!selectedProduct) return;

    const nameInput = document.getElementById('input-review-name');
    const commentInput = document.getElementById('input-review-comment');
    const ratingInput = document.getElementById('input-rating');
    const btn = document.getElementById('btn-submit-review');

    const name = nameInput.value.trim();
    const comment = commentInput.value.trim();
    const rating = parseInt(ratingInput.value);

    if (!name || !comment) {
        return alert("⚠️ Por favor ingresa tu nombre y escribe un comentario.");
    }

    const oldText = btn.innerText;
    btn.disabled = true;
    btn.innerText = "Enviando...";

    try {
        const { error } = await supabaseClient
            .from('valoraciones')
            .insert([{
                producto_id: selectedProduct.id,
                cliente_nombre: name,
                calificacion: rating,
                comentario: comment
            }]);

        if (error) throw error;

        alert("✅ ¡Muchas gracias por tu opinión! Se ha publicado con éxito.");

        // Limpiar campos
        commentInput.value = "";
        nameInput.value = "";
        setFormStars(5); // Reset a 5 estrellas

        // Recargar las opiniones del producto inmediatamente
        await loadProductReviews(selectedProduct.id, selectedProduct.nombre, selectedProduct.categoria);

    } catch (e) {
        console.error(e);
        alert("Ocurrió un inconveniente al enviar la opinión. Inténtalo más tarde.");
    } finally {
        btn.disabled = false;
        btn.innerText = oldText;
    }
}
