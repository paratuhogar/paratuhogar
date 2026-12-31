/* View preference only. Authorization remains in the verified server session. */
(function (root) {
    'use strict';
    const buttonIds = ['btn-admin-to-sales', 'btn-sales-to-admin'];
    let switching = false;
    let setupVersion = 0;
    const keyFor = profile => 'pth_work_view:' + profile.id;
    const beginSetup = () => ++setupVersion;
    const isCurrentSetup = version => version === setupVersion;

    function canSwitch(profile = root.currentUserData) {
        return Boolean(profile?.id && !profile.parent_id && ['admin', 'administrador', 'superadmin', 'logistica'].includes(String(profile.rol).toLowerCase()));
    }
    function isAdminView(profile) {
        if (!canSwitch(profile)) return false;
        try { return root.localStorage.getItem(keyFor(profile)) !== 'gestor'; }
        catch (_) { return true; }
    }
    // Only load service orders while the authorized operator is looking at this panel.
    let releaseLogistics;
    function syncLogistics(profile, allowed) {
        releaseLogistics?.();
        const get = id => root.document.getElementById(id);
        const group = get('logistics-types');
        if (!group || !root.MutationObserver) return;
        group.hidden = !allowed;
        if (!allowed) return;

        const equipment = get('equipment-orders'), services = get('service-orders');
        const equipmentButton = get('show-equipment'), serviceButton = get('show-services');
        const logistics = get('cnt-logistica'), status = get('admin-refresh-status');
        const auth = root.PTHSecureData, token = auth.token();
        const current = () => token && token === auth.token() && root.currentUserData?.id === profile.id;
        let generation = 0, unmount;
        function display(open) {
            ++generation;
            unmount?.();
            unmount = null;
            services.replaceChildren();
            equipment.hidden = status.hidden = open;
            services.hidden = !open;
            for (const [button, selected] of [[equipmentButton, !open], [serviceButton, open]]) {
                button.setAttribute('aria-pressed', String(selected));
                button.className = 'flex items-center justify-center gap-2 flex-1 rounded-xl py-3 text-sm font-bold ' +
                    (selected ? 'bg-primary text-white shadow-sm' : 'bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-200');
            }
        }
        const reset = () => display(false);
        equipmentButton.onclick = reset;
        serviceButton.onclick = async () => {
            if (!current() || !services.hidden) return;
            display(true);
            const version = generation;
            const active = () => version === generation && current();
            const host = root.document.createElement('div');
            const shadow = host.attachShadow({mode:'open'});
            const style = root.document.createElement('link');
            const frame = root.document.createElement('div');
            const ready = new Promise((resolve, reject) => {
                style.rel = 'stylesheet';
                style.href = 'css/service-pilot.css?v=20261231-ayuda1';
                style.onload = resolve;
                style.onerror = reject;
            });
            frame.textContent = 'Cargando solicitudes…';
            shadow.append(style, frame);
            services.append(host);
            async function request(body) {
                if (!active()) throw Error('La sesión cambió.');
                const {data, error} = await auth.servicePilot(body);
                if (!active()) throw Error('La sesión cambió.');
                if (error) {
                    if ([401,403].includes(error.status) || error.code === 'SESSION_CHANGED') releaseLogistics?.();
                    throw Object.assign(Error(error.message), {status:error.status});
                }
                return data;
            }
            try {
                const [{mount}] = await Promise.all([import('./service-ui.mjs?v=20261231-ayuda1'), ready]);
                if (active()) unmount = mount(frame, {request, mode:'logistics', active});
            } catch {
                if (!active()) return;
                services.textContent = 'No se pudieron cargar las solicitudes. ';
                const retry = root.document.createElement('button');
                retry.type = 'button';
                retry.textContent = 'Reintentar';
                retry.onclick = () => { reset(); serviceButton.click(); };
                services.append(retry);
            }
        };
        const observer = new root.MutationObserver(() => {
            if (logistics.classList.contains('hidden') || get('sec-admin-master').classList.contains('hidden')) reset();
        });
        for (const node of [logistics, get('sec-admin-master')])
            observer.observe(node, {attributes:true, attributeFilter:['class']});
        const onStorage = () => { if (!current()) releaseLogistics?.(); };
        root.addEventListener('storage', onStorage);
        root.addEventListener('pagehide', reset);
        releaseLogistics = () => {
            observer.disconnect();
            root.removeEventListener('storage', onStorage);
            root.removeEventListener('pagehide', reset);
            equipmentButton.onclick = serviceButton.onclick = null;
            reset();
            group.hidden = true;
            releaseLogistics = null;
        };
        reset();
    }
    root.addEventListener?.('pth:session-changed', () => releaseLogistics?.());
    let refreshPortal;
    root.addEventListener?.('focus', () => refreshPortal?.());
    function syncButtons(profile, adminView) {
        const allowed = canSwitch(profile);
        const role = String(profile?.rol).toLowerCase();
        const active = profile?.id && !profile.parent_id && profile.estado === 'activo' && profile.activo !== false;
        const staff = active && allowed && role !== 'logistica';
        syncLogistics(profile, staff && adminView);
        const activation = root.document.getElementById('tab-activacion');
        if (activation) activation.style.display = staff && adminView ? '' : 'none';
        if (!staff || !adminView) root.PTHAdminActivation?.close();
        const settings = root.document.getElementById('service-settings-link');
        if (settings) settings.style.display = staff && adminView ? '' : 'none';
        const link = root.document.getElementById('gestor-services-link');
        const visible = !adminView && (staff || (active && role === 'gestor'));
        refreshPortal = null;
        root.document.getElementById('admin-nav')?.classList.toggle('has-services', Boolean(link && visible));
        if (link) link.style.display = visible ? '' : 'none';
        if (link && visible) {
            const title = root.document.getElementById('gestor-services-title');
            const status = root.document.getElementById('gestor-services-status');
            link.href = staff ? 'servicios.html#gestion' : 'servicios.html';
            function render(open) {
                title.textContent = open ? 'Solicitar servicios' : 'Servicios';
                status.hidden = open;
                link.classList.toggle('in-construction', !open);
            }
            render(false);
            let version = 0;
            refreshPortal = async function refresh() {
                const current = ++version;
                if (!root.PTHSecureData?.servicePilot || root.currentUserData?.id !== profile.id) return;
                const result = await root.PTHSecureData.servicePilot({operation:'portal'}).catch(() => null);
                if (refreshPortal === refresh && current === version && root.currentUserData?.id === profile.id && result?.data?.published)
                    render(Object.keys(result.data.published).length > 0);
            };
            void refreshPortal();
        }
        root.document.getElementById('btn-admin-to-sales')?.classList.toggle('hidden', !allowed || !adminView);
        root.document.getElementById('btn-sales-to-admin')?.classList.toggle('hidden', !allowed || adminView);
    }
    async function switchView(view) {
        if (switching) return;
        switching = true;
        buttonIds.forEach(id => { const button = root.document.getElementById(id); if (button) button.disabled = true; });
        let preferenceKey;
        let previous;
        let rendering = false;
        const previousState = { profile: root.currentUserData, name: root.gestorName, admin: root.isAdmin };
        const viewIds = ['sec-admin-master', 'sec-catalogo', 'sec-dashboard', 'gestor-command-center', 'admin-nav', ...buttonIds];
        const previousNodes = viewIds.map(id => root.document.getElementById(id)).filter(Boolean)
            .map(node => ({ node, hidden: node.classList.contains('hidden'), display: node.style.display }));
        const label = root.document.getElementById('gestor-label');
        const previousLabel = label?.innerText;
        try {
            if (!['gestor', 'admin'].includes(view)) throw Error('Vista no válida.');
            const profile = await root.PTHSecureData.restore();
            if (!canSwitch(profile)) throw Error('Esta cuenta no tiene acceso a las dos vistas.');
            preferenceKey = keyFor(profile);
            previous = root.localStorage.getItem(preferenceKey);
            root.localStorage.setItem(preferenceKey, view);
            root.currentUserData = profile;
            rendering = true;
            await root.setupSession(profile.nombre, view === 'admin');
            root.scrollTo(0, 0);
        } catch (error) {
            if (preferenceKey) {
                try { previous === null ? root.localStorage.removeItem(preferenceKey) : root.localStorage.setItem(preferenceKey, previous); } catch (_) {}
            }
            if (rendering) {
                beginSetup(); // Invalidate any unfinished rendering before restoring the old frame.
                root.currentUserData = previousState.profile;
                root.gestorName = previousState.name;
                root.isAdmin = previousState.admin;
                previousNodes.forEach(({node, hidden, display}) => { node.classList.toggle('hidden', hidden); node.style.display = display; });
                syncButtons(previousState.profile,previousState.admin);
                if (label) label.innerText = previousLabel;
            }
            root.alert(error.message || 'No se pudo cambiar de vista. Intenta de nuevo.');
        } finally {
            switching = false;
            buttonIds.forEach(id => { const button = root.document.getElementById(id); if (button) button.disabled = false; });
        }
    }
    root.PTHWorkView = { canSwitch, isAdminView, syncButtons, switchView, beginSetup, isCurrentSetup };
})(window);
