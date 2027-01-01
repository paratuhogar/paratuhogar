// Reproduce the status change in the shipped Logistics UI, using only synthetic local orders.
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium, webkit} = require('playwright');
const {startFixture} = require('./fixtures/offline-normal-http.cjs');

async function logistics(t, role, historical=false) {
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
  if(historical)Object.assign(orders[1],historical===true?{estado:'Cancelado'}:historical);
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
      const order=orders.find(item=>item.id===body.order);
      if(body.op==='desk-status' && order && order.estado===body.expected &&
         (body.status!=='Cancelado'||body.reason)){
        order.estado=body.status;
        return route.fulfill({json:{data:{status:order.estado}}});
      }
      if(body.op==='desk-history'&&order){
        const change=sales.find(s=>s.op==='desk-status'&&s.order===order.id);
        return route.fulfill({json:{data:{created:order.fecha,status:order.estado,events:change?[{
          from:change.expected,to:change.status,reason:change.reason,by:actor.nombre,at:order.fecha}]:[]}}});
      }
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

async function cancel(page,select) {
  await select.selectOption('Cancelado');
  const dialog=page.locator('dialog.sd[open]');
  const confirm=dialog.getByRole('button',{name:'Confirmar cancelación'});
  await confirm.click();
  assert.equal(await dialog.locator('[name=reason]:invalid').count(),1);
  await dialog.locator('[name=reason]').selectOption('Demora');
  return {dialog,confirm};
}

for (const role of ['logistica','administrador','admin','superadmin']) {
  test(role+' confirms the reason before cancellation and stays in Logistics', async t => {
    const {page,rows,status,sales,orders,errors,fixture}=await logistics(t,role);
    await page.locator('#search-logistica').fill('Prueba');
    const expected=[];
    for(const [index,order] of orders.entries()){
      const deliver=index===1 && ['admin','superadmin'].includes(role);
      if(deliver) {
        await status.first().selectOption('Entregado');
        expected.push({op:'desk-status',order:order.id,expected:'Pendiente',status:'Entregado'});
      }else{
        const {dialog,confirm}=await cancel(page,status.first());
        assert.equal(order.estado,'Pendiente');
        assert.deepEqual(sales,expected);
        await confirm.click();
        await dialog.getByText('Pedido cancelado. El motivo quedó registrado.').waitFor();
        await dialog.getByText('Demora',{exact:true}).waitFor();
        await dialog.getByRole('button',{name:'Cerrar'}).click();
        expected.push({op:'desk-status',order:order.id,expected:'Pendiente',status:'Cancelado',reason:'Demora',queue:false},
          {op:'desk-history',order:order.id,queue:false});
      }
      await rows.nth(index).getByText(deliver?'Entregado':'Cancelado',{exact:true}).waitFor();
      assert.equal(order.estado,deliver?'Entregado':'Cancelado');
      if(!index)assert.equal(orders[1].estado,'Pendiente');
      assert.deepEqual(sales,expected);
      assert.deepEqual(await page.evaluate(()=>window.salesOpened),[]);
      assert.equal(await page.locator('dialog.sh[open]').count(),0);
      assert.equal(await page.locator('#search-logistica').inputValue(),'Prueba');
      assert.equal(await page.locator('#cnt-logistica').isVisible(),true);
    }
    const reason=rows.getByRole('button',{name:'Registrar motivo'});
    if (role === 'logistica' || role === 'administrador') {
      assert.equal(await reason.count(),0);
    }else{
      await page.locator('#cnt-logistica').getByRole('button',{name:/Histórico/}).click();
      assert.equal(await reason.count(),1);
      await reason.click();
      const dialog=page.getByRole('dialog',{name:'Motivo de cancelación'});
      await dialog.getByRole('button',{name:'Demora'}).waitFor();
      await dialog.getByRole('button',{name:'Cerrar'}).click();
      assert.deepEqual(sales,expected);
    }
    assert.equal(fixture.f.trace.filter(r=>r.table==='pedidos'&&r.op==='update').length,0);
    assert.deepEqual(errors,[]);
  });
}

test('rejected cancellation preserves the status and retries only after confirmation',async t=>{
  const {page,status,sales,orders}=await logistics(t,'admin');
  const {dialog,confirm}=await cancel(page,status.first());
  await page.route('**/functions/v1/sales-hub',route=>route.fulfill({status:403,json:{error:'Prueba de error'}}),{times:1});
  await confirm.click();
  await dialog.getByText('Prueba de error').waitFor();
  assert.equal(orders[0].estado,'Pendiente');
  assert.deepEqual(await page.evaluate(()=>window.salesOpened),[]);
  assert.deepEqual(sales,[]);
  await confirm.click();
  await dialog.getByText('Pedido cancelado. El motivo quedó registrado.').waitFor();
  // Confirmation is visible while the dashboard and history are still loading.
  await dialog.getByText('Demora',{exact:true}).waitFor();
  assert.equal(orders[0].estado,'Cancelado');
  assert.deepEqual(sales.map(s=>s.op),['desk-status','desk-history']);
});

test('a failed reason can be retried without cancelling the order again', async t => {
  const {page,rows,status,sales,orders,fixture} = await logistics(t,'admin',true);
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
  assert.equal(fixture.f.trace.filter(r => r.table === 'pedidos' && r.op === 'update').length,0);
});

test('mobile master editor asks for a reason and cancels only the selected order', async t => {
  const {page,rows,orders,sales,fixture,errors}=await logistics(t,'admin');
  await page.setViewportSize({width:360,height:740});
  await rows.last().locator('button[onclick^="openFinanceModal"]').click();
  const editor=page.locator('#modal-edit-finance'), state=editor.locator('#edit-estado');
  await editor.locator('#edit-cliente').fill('Cambio sin guardar');
  await state.selectOption('Cancelado');
  const dialog=page.locator('dialog.sd[open]');
  await dialog.getByRole('button',{name:'Conservar pedido'}).click();
  assert.equal(await state.inputValue(),'Pendiente');
  assert.equal(await editor.locator('#edit-cliente').inputValue(),'Cambio sin guardar');
  assert.deepEqual(sales,[]);
  const {confirm}=await cancel(page,state);
  assert.deepEqual(sales,[]);
  assert.equal(orders[1].estado,'Pendiente');
  await confirm.click();
  await dialog.getByText('Demora',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Cerrar'}).click();
  assert.equal(await editor.isVisible(),false);
  assert.equal(orders[0].estado,'Pendiente');
  assert.equal(orders[1].estado,'Cancelado');
  assert.deepEqual(sales,[{op:'desk-status',order:orders[1].id,expected:'Pendiente',status:'Cancelado',reason:'Demora',queue:false},
    {op:'desk-history',order:orders[1].id,queue:false}]);
  assert.equal(fixture.f.trace.some(r=>r.table==='pedidos'&&r.op==='update'),false);
  assert.deepEqual(errors,[]);
});

test('master editor keeps a cancelled order final when correcting other fields',async t=>{
  const {page,rows,orders,sales,errors}=await logistics(t,'admin',true);
  await rows.last().locator('button[onclick^="openFinanceModal"]').click();
  const state=page.locator('#edit-estado');
  assert.equal(await state.inputValue(),'Cancelado');
  assert.equal(await state.locator('option[value="Cancelado"]').isDisabled(),true);
  await page.locator('#edit-direccion').fill('Dirección corregida');
  await page.locator('#btn-save-finance').click();
  await page.locator('#modal-edit-finance').waitFor({state:'hidden'});
  assert.equal(orders[1].estado,'Cancelado');
  assert.equal(orders[1].direccion,'Dirección corregida');
  assert.deepEqual(sales,[]);
  assert.deepEqual(errors,[]);
});

test('mobile administrator corrects a mistaken delivery with a reason and explicit confirmation',async t=>{
  const {page,rows,sales,orders,fixture,errors}=await logistics(t,'superadmin',{estado:'Entregado',estado_financiero:'Pendiente'});
  await page.setViewportSize({width:360,height:740});
  await rows.last().locator('button[onclick^="openFinanceModal"]').click();
  const state=page.locator('#edit-estado');
  assert.equal(await state.locator('option[value="Cancelado"]').isDisabled(),false);
  assert.equal(await state.locator('option[value="Pendiente"]').isDisabled(),true);
  await state.selectOption('Cancelado');
  const dialog=page.locator('dialog.sd[open]');
  const confirm=dialog.getByRole('button',{name:'Confirmar cancelación'});
  await confirm.click();
  assert.equal(await dialog.locator('[name=reason]:invalid').count(),1);
  await dialog.locator('[name=reason]').selectOption('Decisión del cliente');
  await confirm.click();
  assert.deepEqual(sales,[]);
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button',{name:'Conservar pedido'}).click();
  assert.equal(await state.inputValue(),'Entregado');
  await state.selectOption('Cancelado');
  assert.equal(await dialog.getByRole('checkbox').isChecked(),false);
  await dialog.locator('[name=reason]').selectOption('Decisión del cliente');
  await dialog.getByRole('checkbox').check();
  await confirm.click();
  await dialog.getByText('Decisión del cliente',{exact:true}).waitFor();
  assert.deepEqual(sales,[{op:'desk-status',order:orders[1].id,expected:'Entregado',status:'Cancelado',reason:'Decisión del cliente',queue:false},
    {op:'desk-history',order:orders[1].id,queue:false}]);
  assert.equal(orders[1].estado,'Cancelado');
  assert.equal(fixture.f.trace.some(r=>r.table==='pedidos'&&r.op==='update'),false);
  assert.deepEqual(errors,[]);
});
for(const [role,fields] of [['logistica',{}],['admin',{pago_gestor:'Pagado'}],['administrador',{estado_financiero:'Conciliado_Prov'}]]){
  test('delivery stays protected for '+role+' '+JSON.stringify(fields),async t=>{
    const {page,rows,sales}=await logistics(t,role,{estado:'Entregado',...fields});
    await rows.last().locator('button[onclick^="openFinanceModal"]').click();
    assert.equal(await page.locator('#edit-estado option[value="Cancelado"]').isDisabled(),true);
    await page.locator('#edit-delivery-note').waitFor();
    await page.locator('#modal-edit-finance button').first().click();
    await rows.first().locator('button[onclick^="openFinanceModal"]').click();
    assert.equal(await page.locator('#edit-estado option[value="Cancelado"]').isDisabled(),false);
    assert.equal(await page.locator('#edit-delivery-note').isVisible(),false);
    assert.deepEqual(sales,[]);
  });
}
