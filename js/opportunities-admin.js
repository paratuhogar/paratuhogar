(() => {
    const trigger = document.getElementById('op-report');
    const container = document.getElementById('op-data');
    trigger.onclick = async () => {
        trigger.disabled = true;
        container.textContent = 'Consultando los últimos 30 días…';
        try {
            const user = session.data;
            const { data, error } = await supabaseClient.rpc('pth_op_admin', {
                p_admin_id: user.id,
                p_token: window.PTHSecureData.token(),
            });
            if (error) throw error;
            const table = document.createElement('table');
            table.className = 'w-full text-left text-xs whitespace-nowrap';
            function row(values) {
                const tr = table.insertRow();
                for (const value of values) {
                    const cell = tr.insertCell();
                    cell.textContent = value;
                    cell.className = 'border-b border-slate-700 p-3';
                }
            }
            const teams = new Map();
            row([
                'Comercial',
                'Aperturas',
                'Pendientes ahora',
                'Clientes atendidos',
                'Respuestas',
                'Últimos 7 días',
                '7 días anteriores',
                'Entregas por 100 contactos',
                'Entregas vinculadas',
                'Recompras',
                'Comisión USD',
                'Puntos de reto',
                'Última actividad',
            ]);
            for (const x of data) {
                row([
                    x.nombre,
                    x.opens,
                    x.pending,
                    x.contacts,
                    x.responses,
                    x.week_now,
                    x.week_prev,
                    x.contacts ? ((100 * x.sales) / x.contacts).toFixed(1) : '—',
                    x.sales,
                    x.repeat,
                    Number(x.commission).toFixed(2),
                    x.points,
                    x.last_activity
                        ? new Date(x.last_activity).toLocaleString('es')
                        : 'Sin actividad en 30 días',
                ]);
                if (x.jefe_id) teams.set(x.jefe_id, (teams.get(x.jefe_id) || 0) + Number(x.repeat));
            }
            for (const [id, n] of teams)
                row([
                    'Equipo · ' + (data.find((x) => x.id === id)?.nombre || id),
                    '',
                    '',
                    '',
                    '',
                    n + ' / 10',
                ]);
            const intro = document.createElement('p');
            intro.textContent =
                'Últimos 30 días · ' +
                data.filter((x) => x.opens).length +
                ' de ' +
                data.length +
                ' comerciales activos abrieron la agenda. Reto por equipo de 10 recompras.';
            container.replaceChildren(intro, table);
        } catch {
            container.textContent =
                'No se pudo cargar el informe. Comprueba la sesión de Bóveda y la migración de oportunidades.';
        } finally {
            trigger.disabled = false;
        }
    };
})();
