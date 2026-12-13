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
    let refreshPortal;
    root.addEventListener?.('focus', () => refreshPortal?.());
    function syncButtons(profile, adminView) {
        const allowed = canSwitch(profile);
        const role = String(profile?.rol).toLowerCase();
        const active = profile?.id && !profile.parent_id && profile.estado === 'activo' && profile.activo !== false;
        const staff = active && allowed && role !== 'logistica';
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
                title.textContent = open ? (staff ? 'Gestionar servicios' : 'Solicitar servicios') : 'Servicios';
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
