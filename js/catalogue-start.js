// One SDK instance for the page, after secure-data has installed the gateway.
// The public inventory revision can travel while the main script downloads.
// Only a cold direct visit can also start a public read after this revision.
const SUPABASE_URL = 'https://ljqwaovevfatkiigirhf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_DAuFcu0JjUo15yLDAev3MQ_9x5GIVXt';
let supabaseClient = null;
function startCatalogueClient(retry = false) {
    try {
        const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        // The deferred gateway tag ran before a replacement SDK arrived.
        // Install the same protected query adapter before exposing that client.
        supabaseClient = retry ? window.PTHSecureData.install(client) : client;
    } catch (_) { return false; }
    window.PTHShortLinks?.configure(supabaseClient);
    return true;
}
if (!startCatalogueClient()) {
    // All entry points share one attempt. A timeout never reloads a live cart.
    window.PTHCatalogueRecovery = new Promise(resolve => {
        if (window.navigator.onLine === false || !window.PTHSecureData?.install) return resolve(false);
        const script = document.createElement('script');
        const timer = setTimeout(() => finish(false), 8000);
        function finish(loaded) {
            clearTimeout(timer);
            script.onload = script.onerror = null;
            script.remove();
            resolve(loaded && startCatalogueClient(true));
        }
        script.src = '/js/vendor/supabase-2.57.4.js';
        script.onload = () => finish(true);
        script.onerror = () => finish(false);
        document.head.append(script);
    });
}
// Both sales and public browsing use the same fields. The signed gateway
// scopes prices and commissions, and details load their own rich HTML.
function initialCatalogueColumns() {
    return 'id,nombre,precio,comision,thumbnail,image1,image2,image3,categoria,mensajeria,disponible,garantia,pagos,vistas,created_at,updated_at,proveedor,precio_flexible,cup_extra,tamaño_envio,ficha_pdf,ficha_pdf_nombre,ficha_pdf_idioma,inventario_actualizado_en,slug,seo_title,seo_description';
}

function readCatalogueRows(token) {
    return supabaseClient.from('productos')
        .select(initialCatalogueColumns())
        .order('nombre', { ascending: true })
        .forSession(token);
}

(function(root) {
    function coldPublicVisit() {
        const {pathname, search, hash} = root.location;
        if (!['/', '/index.html'].includes(pathname) || search || hash ||
            root.navigator.onLine === false || root.document.documentElement.hasAttribute('data-pth-light')) return false;
        try {
            return !['pth_session', 'pth_secure_token', 'pth_secure_token_expired',
                'pth_offline_context_v1', 'pth_referrer_smart', 'pth_referrer',
                'pth_catalogo_cache:public'].some(key => root.localStorage.getItem(key));
        } catch (_) { return false; }
    }

    const query = new URLSearchParams(root.location.search);
    if (!supabaseClient || root.navigator.onLine === false || query.has('s') || query.has('limpiar')) return;
    const start = Date.now();
    let pending = Promise.resolve(supabaseClient.from('control_sistema').select('valor')
        .eq('clave','ultimo_cambio_productos').maybeSingle()).then(result => {
            // If core has already taken the revision it can start the read itself.
            // Never put this speculative result in storage or render it here.
            if (!pending || !result?.data?.valor || result.error || Date.now()-start >= 15000 ||
                !coldPublicVisit()) return result;
            const publicRows = Promise.resolve(readCatalogueRows(null)).catch(error => ({error}));
            return {...result, publicRows};
        }).catch(()=>null);
    root.PTHInitialRevision = () => {
        const once = pending;
        pending = null;
        return Date.now()-start < 15000 ? once : null;
    };
})(window);
