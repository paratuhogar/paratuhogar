// Loaded only when an administrator opens the search or approves a request.
(function (root) {
    'use strict';
    const get = name => document.getElementById('activation-' + name);
    const search = get('search'), refresh = get('refresh'), list = get('results'), status = get('status');
    const dialog = get('confirm'), save = get('save'), cancel = get('cancel');
    const auth = root.PTHSecureData;
    let view = null;
    const labels = {
        pendiente: 'Pendiente', pendiente_subgestor: 'Pendiente', bloqueado: 'Bloqueada',
        ausente_definitivo: 'Sin respuesta', inactivo: 'Inactiva', activo: 'Cuenta activa'
    };
    const active = row => row?.estado === 'activo' && row.activo !== false;
    const principal = row => active(row) && !row.parent_id;
    const fold = value => String(value || '').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ');
    const phone = value => String(value || '').replace(/\D/g, '').replace(/^(?:00?53|53|0)(?=\d{8}$)/, '');
    const identity = row => [row.nombre, row.telefono].filter(Boolean).join(' · ');
    function seller(row) {
        const role = fold(row.rol);
        return row.id && Object.hasOwn(labels, row.estado) &&
            (role === 'gestor' || role === '' || role === 'subgestor' && row.parent_id);
    }
    function current(state) {
        return view === state && state?.token && state.token === auth.token() &&
            state.owner === auth.accountId() && root.isAdmin && state.owner === root.currentUserData?.id;
    }
    function close() {
        view = null;
        if (dialog.open) dialog.close();
        get('details').replaceChildren();
        list.replaceChildren();
        search.value = status.textContent = '';
        search.oninput = save.onclick = null;
        search.disabled = refresh.disabled = save.disabled = cancel.disabled = false;
    }
    function node(tag, text, className) {
        const element = document.createElement(tag);
        element.textContent = text;
        if (className) element.className = className;
        return element;
    }
    function info(row, parent) {
        const box = document.createElement('div');
        box.className = 'activation-info';
        box.append(node('strong', row.nombre || 'Sin nombre'), node('span', row.telefono || 'Sin teléfono'));
        const team = row.parent_id ? 'Equipo de ' + (parent?.nombre || 'comercial no disponible') : 'Comercial principal';
        box.append(node('p', team, 'admin-note'));
        return box;
    }
    function render(state) {
        list.replaceChildren();
        delete status.dataset.kind;
        const query = fold(search.value);
        const digits = /^[+()\d .-]+$/.test(query) ? phone(query) : '';
        if (query.length < 2) {
            status.textContent = query ? 'Escribe al menos dos caracteres.' : '';
            return;
        }
        const matches = state.rows.filter(row => seller(row) && (digits
            ? phone(row.telefono).includes(digits) : fold(row.nombre).includes(query)));
        status.textContent = !matches.length ? 'Sin coincidencias. Revisa los datos o pulsa Actualizar si acaba de registrarse.'
            : matches.length > 25 ? 'Se muestran 25 resultados. Escribe más datos para afinar la búsqueda.' : '';
        for (const row of matches.slice(0, 25)) {
            const parent = state.byId.get(row.parent_id);
            const item = document.createElement('li');
            const box = info(row, parent);
            item.append(box);
            const label = row.estado === 'activo' && !active(row) ? 'Inactiva' : labels[row.estado];
            item.append(node('span', label, active(row) ? 'activation-state is-active' : 'activation-state'));
            if (row.parent_id && !principal(parent)) {
                box.append(node('p', parent ? 'El comercial principal debe estar activo.' : 'Revisa el vínculo con el comercial principal.', 'activation-warning'));
            } else if (!row.parent_id && row.estado === 'pendiente_subgestor') {
                box.append(node('p', 'Falta el vínculo con el comercial principal.', 'activation-warning'));
            } else if (!active(row)) {
                const action = row.estado.startsWith('pendiente') ? 'Activar' : 'Reactivar';
                const button = node('button', action, 'admin-control activation-primary');
                button.type = 'button';
                button.setAttribute('aria-label', action + ' a ' + identity(row));
                button.onclick = () => review(state, row, parent, action);
                item.append(button);
            }
            list.append(item);
        }
    }
    async function open(pending) {
        if (view?.saving || dialog.open) return;
        const profile = root.currentUserData;
        const state = {token: auth.token(), owner: profile?.id};
        view = state;
        if (!current(state) || !principal(profile) || !root.PTHWorkView.canSwitch(profile) ||
            (!pending && fold(profile.rol) === 'logistica')) {
            close();
            status.textContent = 'Vuelve a entrar con tu cuenta de administrador.';
            return;
        }
        if (pending) {
            if (seller(pending) && pending.estado === 'pendiente' && !pending.parent_id)
                review(state, pending, null, 'Activar');
            else alert('Revisa la cuenta antes de activarla.');
            return;
        }
        list.replaceChildren();
        refresh.disabled = true;
        search.oninput = null;
        try {
            state.rows = await root.PTHAdminData.pages(() => supabaseClient.from('gestores').forSession(state.token)
                .select('id,nombre,telefono,estado,activo,rol,parent_id').order('nombre').order('id'));
            if (!current(state)) return;
            state.byId = new Map(state.rows.map(row => [row.id, row]));
            search.oninput = () => render(state);
            render(state);
        } catch {
            if (current(state)) status.textContent = 'No se pudieron cargar las cuentas. Pulsa Actualizar para reintentar.';
        } finally {
            if (current(state)) refresh.disabled = false;
        }
    }
    function review(state, row, parent, action) {
        if (!current(state) || state.saving || dialog.open) return;
        get('question').textContent = '¿' + action + ' esta cuenta?';
        const message = parent ? 'Conservará su comercial principal y podrá entrar con su contraseña.'
            : 'Podrá entrar con su contraseña de comercial.';
        get('details').replaceChildren(info(row, parent), node('p', message, 'admin-note'));
        save.textContent = 'Confirmar activación';
        save.onclick = () => commit(state, row, parent);
        dialog.showModal();
    }
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => {
        if (dialog.open) return;
        get('details').replaceChildren();
        save.onclick = null;
    };
    dialog.oncancel = event => { if (view?.saving) event.preventDefault(); };
    async function commit(state, row, parent) {
        if (!current(state) || state.saving || !dialog.open) return;
        state.saving = save.disabled = cancel.disabled = true;
        save.textContent = 'Activando…';
        const table = () => supabaseClient.from('gestores').forSession(state.token);
        let message;
        try {
            if (parent) {
                const check = await table().select('id,estado,activo,parent_id').eq('id', parent.id).maybeSingle();
                if (check.error) throw check.error;
                if (check.data?.id !== parent.id || !principal(check.data)) {
                    message = 'El comercial principal ya no está disponible. Actualiza las cuentas antes de continuar.';
                    return;
                }
            }
            if (!current(state)) return;
            // Match the exact account reviewed, including its previous status and team.
            let update = table().update({estado:'activo', activo:true}).eq('id', row.id);
            for (const key of ['parent_id', 'rol', 'estado', 'activo', 'nombre', 'telefono']) {
                update = row[key] == null ? update.is(key, null) : update.eq(key, row[key]);
            }
            const {data, error} = await update.select('id,estado,activo,parent_id').maybeSingle();
            if (error) throw error;
            if (data?.id !== row.id || data.parent_id !== row.parent_id || data.estado !== 'activo' || data.activo !== true) {
                message = 'La cuenta cambió. Actualiza la lista y vuelve a comprobar los datos.';
            }
        } catch {
            message = 'No se pudo confirmar la activación. Actualiza la lista para comprobar el estado antes de reintentar.';
        } finally {
            if (current(state)) {
                state.saving = cancel.disabled = save.disabled = false;
                dialog.close();
                if (state.rows) {
                    if (message) {
                        list.replaceChildren();
                        search.oninput = null;
                    } else {
                        Object.assign(row, {estado:'activo', activo:true});
                        render(state);
                    }
                    status.textContent = message || 'Cuenta activa · ' + row.nombre;
                    status.dataset.kind = message ? 'error' : 'success';
                    status.tabIndex = -1;
                    status.focus({preventScroll:true});
                    status.scrollIntoView({block:'nearest'});
                } else alert(message || 'Cuenta activa · ' + row.nombre);
                loadPendingGestores(true);
            }
        }
    }
    root.addEventListener('pth:session-changed', close);
    root.addEventListener('storage', () => { if (view && !current(view)) close(); });
    root.PTHAdminActivation = {open, close};
})(window);
