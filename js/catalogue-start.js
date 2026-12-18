// One SDK instance for the page, after secure-data has installed the gateway.
// The public inventory revision can travel while the main script downloads.
// It contains no catalogue rows, account information or personalized prices.
const SUPABASE_URL = 'https://ljqwaovevfatkiigirhf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_DAuFcu0JjUo15yLDAev3MQ_9x5GIVXt';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
window.PTHShortLinks?.configure(supabaseClient);
(function(root) {
    const query = new URLSearchParams(root.location.search);
    if (root.navigator.onLine === false || query.has('s') || query.has('limpiar')) return;
    const start = Date.now();
    let pending = Promise.resolve(supabaseClient.from('control_sistema').select('valor')
        .eq('clave','ultimo_cambio_productos').maybeSingle()).catch(()=>null);
    root.PTHInitialRevision = () => {
        const once = pending;
        pending = null;
        return Date.now()-start < 15000 ? once : null;
    };
})(window);
