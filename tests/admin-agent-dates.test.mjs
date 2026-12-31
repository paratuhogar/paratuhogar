import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('Limpiar Fechas actualiza la tabla sin perder búsqueda ni estado', () => {
    const html = readFileSync('index.html', 'utf8');
    const button = html.match(/<button\b[^>]*title="Limpiar Fechas"[^>]*>/)[0];
    const handler = button.match(/onclick="([^"]+)"/)[1];
    const table = { rows: [] };
    const fields = {
        'list-admin-activos': table,
        'f-agent-desde': { value: '2026-02-01' },
        'f-agent-hasta': { value: '2026-02-28' },
        'search-agent-input': { value: 'Equipo' }
    };
    const context = {
        window: { addEventListener() {} },
        document: { getElementById: id => fields[id] },
        PTHAdminData: { escape: String },
        currentAgentFilter: 'ONLINE',
        globalAgentsList: ['Equipo Uno', 'Equipo Dos', 'Otro Grupo'].map((nombre, id) => ({
            id, nombre, telefono: '', fechaRegistro: '2026-01-01', diasInactivo: id === 1 ? 10 : 0
        }))
    };
    runInNewContext(readFileSync('js/storefront-extras.min.js', 'utf8'), context);
    context.renderAgentTeamTable();
    assert.match(table.innerHTML, /No se encontraron comerciales/);
    runInNewContext(handler, context);
    assert.equal(fields['f-agent-desde'].value, '');
    assert.equal(fields['f-agent-hasta'].value, '');
    assert.match(table.innerHTML, /Equipo Uno/);
    assert.doesNotMatch(table.innerHTML, /Equipo Dos|Otro Grupo/);
});
