import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixtures/new-checkout.mjs';

test('checkout carries only the server-resolved seller ID, ignoring a forged binding hint', async () => {
  const f = await fixture();
  for (const row of f.body.inputs) row._binding_seller_id = 'same-name-other';
  const quote = await f.quote();
  assert.equal(quote.error, null);
  const saved = await f.submit(quote);
  assert.equal(saved.error, null);
  assert.deepEqual(f.rows.pedidos.slice(1).map(row => row._binding_seller_id), ['actor-a', 'actor-a']);
  assert.deepEqual(f.rows.pedidos.slice(1).map(row => [row.total, row.comision_total]), [[106, 10], [200, 20]]);
  assert.deepEqual(f.rows.pedidos[0], f.historical);
});

for (const [sqlCode, expected] of [['PVS01', 'SELLER_IDENTITY_AMBIGUOUS'], ['PVS02', 'SELLER_IDENTITY_INVALID']]) {
  test(sqlCode + ' is a seller rejection, not a lost confirmation or permission to resubmit blindly', async () => {
    const f = await fixture();
    const quote = await f.quote();
    const rpc = f.db.rpc;
    f.db.rpc = async (name, args) => name === 'pth_insert_checkout' ? {data: null, error: {code: sqlCode}} : rpc(name, args);
    const rejected = await f.submit(quote);
    assert.equal(rejected.error.code, expected);
    const receipt = await f.request({action: 'checkout', operation: 'receipt', attempt: quote.data.attempt}, null);
    assert.equal(receipt.data.complete, false);
    assert.deepEqual(receipt.data.confirmed, []);
    assert.equal(f.writes, 0);
  });
}
