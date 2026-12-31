import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../master.html', import.meta.url), 'utf8');
const readFunction = name => html.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n}'))[0];

test('El historial de pagos conserva el filtro y distingue al comercial principal del equipo', () => {
  const select = { value: '' }, list = {};
  const view = {
    document: { getElementById: id => id === 'paid-payout-history-gestor' ? select : list },
    paidPayoutHistoryRows: [
      { gestor_nombre: 'Cuenta A', tipo_solicitante: 'gestor', importe_usd: 10 },
      { gestor_nombre: 'Cuenta B', tipo_solicitante: 'subgestor', importe_usd: 3 }
    ]
  };
  runInNewContext(['vaultSafeText','formatVaultPaymentDate','renderPaidPayoutHistory'].map(readFunction).join('\n'), view);
  view.renderPaidPayoutHistory();
  assert.match(select.innerHTML, /Todos los comerciales.*Cuenta A.*Cuenta B/);
  assert.match(list.innerHTML, /Comercial principal/);
  assert.match(list.innerHTML, /Comercial del equipo/);
  select.value = 'Cuenta B';
  view.renderPaidPayoutHistory();
  assert.equal(select.value, 'Cuenta B');
  assert.match(list.innerHTML, /Cuenta B[\s\S]*\$3\.00/);
  assert.doesNotMatch(list.innerHTML, /Cuenta A|\b(?:sub)?gestor(?:es)?\b/i);
});
