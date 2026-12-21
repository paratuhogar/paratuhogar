// Reproduce the status change in the shipped Logistics UI, using only synthetic local orders.
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium, webkit} = require('playwright');
const {startFixture} = require('./fixtures/offline-normal-http.cjs');

async function logistics(t, role) {
  const fixture = await startFixture();
  t.after(() => fixture.close());
  const actor = fixture.actors.a;
  actor.rol = role;
  const orders = fixture.f.rows.pedidos;
  orders.splice(0, orders.length, ...[1,2].map(n => ({
    id:'test-order-'+n, orden_dia:'QA-'+n, cliente:'Prueba '+n, telefono:'50000000',
    gestor:actor.nombre, fecha:new Date().toISOString(), estado:'Pendiente', proveedor:'A',
    municipio:'Playa', direccion:'Dirección de prueba', producto:'1x Demo', total:20
  })));
  const browser = process.env.PTH_WEBKIT ? await webkit.launch() : await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
  t.after(() => browser.close());
  const page = await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(7000);
  const sales = [], errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== fixture.origin) return route.abort();
    if (url.pathname === '/functions/v1/sales-hub') {
      const body = request.postDataJSON();
      sales.push(body);
      if (body.op !== 'reason') return route.fulfill({status:403,json:{error:'Sin acceso a la tienda'}});
      return route.fulfill({json:{data:true}});
    }
    return route.continue();
  });
  await page.addInitScript(({actor,token,until}) => {
    sessionStorage.setItem('pth_intro_vista','true');
    sessionStorage.setItem('pth_entry_logged','true');
    localStorage.setItem('pth_secure_token',token);
    localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:true,data:{...actor,password:'__session__'}}));
  }, {actor,token:fixture.tokens.a,until:fixture.until});
  await page.goto(fixture.origin);
  const rows = page.locator('#list-admin-pedidos tr');
  const status = rows.locator('select[onchange^="updatePedidoStatus"]');
  await status.first().waitFor();
  await page.evaluate(() => {
    const open = window.openSalesHub;
    window.salesOpened = [];
    window.openSalesHub = (...args) => {window.salesOpened.push(args);return open(...args)};
  });
  return {page,rows,status,sales,orders,errors,fixture};
}

for (const role of ['logistica','administrador','admin','superadmin']) {
  test(`${role} stays in Logistics after cancelling an order`, async t => {
    const {page,rows,status,sales,orders,errors,fixture} = await logistics(t,role);
    await page.locator('#search-logistica').fill('Prueba');
    await status.first().selectOption('Cancelado');
    await rows.first().getByText('Cancelado',{exact:true}).waitFor();
    assert.equal(orders[0].estado,'Cancelado');
    assert.equal(orders[1].estado,'Pendiente');
    assert.deepEqual(await page.evaluate(() => window.salesOpened),[]);
    assert.equal(await page.locator('dialog.sh[open]').count(),0);
    assert.equal(await page.locator('#search-logistica').inputValue(),'Prueba');
    assert.equal(await page.locator('#cnt-logistica').isVisible(),true);
    assert.deepEqual(sales,[]);
    const reason = rows.getByRole('button',{name:'Registrar motivo'});
    if (role === 'logistica' || role === 'administrador') {
      await status.first().selectOption('Cancelado');
      await rows.last().getByText('Cancelado',{exact:true}).waitFor();
      assert.equal(orders[1].estado,'Cancelado');
      assert.equal(await reason.count(),0);
      assert.deepEqual(await page.evaluate(() => window.salesOpened),[]);
      assert.deepEqual(sales,[]);
    } else {
      await status.first().selectOption('Entregado');
      await rows.last().getByText('Entregado',{exact:true}).waitFor();
      await page.locator('#cnt-logistica').getByRole('button',{name:/Histórico/}).click();
      assert.equal(await reason.count(),1);
      await reason.click();
      const dialog = page.getByRole('dialog',{name:'Motivo de cancelación'});
      await dialog.getByRole('button',{name:'Demora'}).waitFor();
      assert.deepEqual(sales,[]);
      await dialog.getByRole('button',{name:'Cerrar'}).click();
      assert.deepEqual(sales,[]);
      await reason.click();
      await dialog.getByRole('button',{name:'Demora'}).click();
      await dialog.waitFor({state:'hidden'});
      assert.deepEqual(sales,[{op:'reason',order:orders[0].id,reason:'Demora'}]);
      assert.equal(await rows.first().getByText('Cancelado',{exact:true}).isVisible(),true);
    }
    assert.equal(fixture.f.trace.filter(r => r.table === 'pedidos' && r.op === 'update').length,2);
    assert.deepEqual(errors,[]);
  });
}

test('a rejected cancellation never prompts for a reason', async t => {
  const {page,status,sales,orders} = await logistics(t,'admin');
  await page.route('**/functions/v1/secure-data', route => {
    const body = route.request().postDataJSON();
    if (body.table === 'pedidos' && body.op === 'update') {
      return route.fulfill({status:403,json:{error:{message:'Prueba de error'}}});
    }
    return route.fallback();
  });
  const alert = page.waitForEvent('dialog').then(async d => {await d.dismiss();return d.message()});
  await status.first().selectOption('Cancelado');
  assert.match(await alert,/No se pudo cambiar el estado/);
  assert.equal(orders[0].estado,'Pendiente');
  assert.deepEqual(await page.evaluate(() => window.salesOpened),[]);
  assert.deepEqual(sales,[]);
});

test('a failed reason can be retried without cancelling the order again', async t => {
  const {page,rows,status,sales,orders,fixture} = await logistics(t,'admin');
  await status.last().selectOption('Cancelado');
  await rows.last().getByRole('button',{name:'Registrar motivo'}).click();
  const dialog = page.getByRole('dialog',{name:'Motivo de cancelación'});
  await page.route('**/functions/v1/sales-hub', route =>
    route.fulfill({status:503,json:{error:'Reintenta el motivo'}}), {times:1});
  const option = dialog.getByRole('button',{name:'Duplicado'});
  await option.click();
  await dialog.getByText('Reintenta el motivo').waitFor();
  assert.equal(orders[1].estado,'Cancelado');
  await option.click();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(sales,[{op:'reason',order:orders[1].id,reason:'Duplicado'}]);
  assert.equal(fixture.f.trace.filter(r => r.table === 'pedidos' && r.op === 'update').length,1);
});
