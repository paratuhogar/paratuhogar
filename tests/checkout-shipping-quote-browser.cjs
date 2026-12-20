// Exercise the shipped seller checkout with synthetic customers, prices and orders.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium, webkit } = require('playwright');
const { startFixture } = require('./fixtures/offline-normal-http.cjs');

async function openCatalogue(t,setup=()=>{}) {
  const fixture = await startFixture();
  t.after(() => fixture.close());
  Object.assign(fixture.f.rows.productos[1], {
    nombre:'Ventilador EKO recargable', precio:55, mensajeria:'Mensajería por costo adicional',
    thumbnail:'ventilador-recargable-12-eko-premium-20261026.webp'
  });
  fixture.f.rows.tarifas_mensajeria.push(
    {municipio:'Playa', localidad:'Miramar', precio_pequeno:8, precio_expres_pequeno:15, minutos_expres_pequeno:90},
    {municipio:'Playa', localidad:'Santa Fe', precio_pequeno:null}
  );
  setup(fixture.f.rows);
  const browser = process.env.PTH_WEBKIT ? await webkit.launch() : await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, serviceWorkers:'block'});
  page.setDefaultTimeout(7000);
  await page.route('**/*', r => new URL(r.request().url()).origin === fixture.origin ? r.continue() : r.abort());
  await page.addInitScript(({actor,token,until}) => {
    sessionStorage.setItem('pth_intro_vista','true');
    sessionStorage.setItem('pth_entry_logged','true');
    for(const key of ['info_precios_v1','sl_tutorial_completed_v1','pth_subgestor_onboarding_v1']) localStorage.setItem(key,'true');
    localStorage.setItem('pth_last_seen_level','0');
    localStorage.setItem('pth_secure_token',token);
    localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
  }, {actor:fixture.actors.a,token:fixture.tokens.a,until:fixture.until});
  await page.goto(fixture.origin);
  await page.waitForFunction(() => window.PTHShop?.ready && window.currentUserData?.nombre === 'Synthetic seller A');
  await page.click('#tab-cat');
  await page.locator('.qo-card').first().waitFor();
  return {page,fixture};
}

test('sellers can quote the basket before entering customer details and keep the zone for delivery', async t => {
  const {page,fixture}=await openCatalogue(t);
  await page.locator('.qo-card').filter({hasText:'Ventilador'}).locator('[data-qa=add]').click();
  await page.click('#qo-summary [data-review]');
  await page.waitForSelector('#sf-next');
  assert.ok(await page.isVisible('#check-municipio'), 'municipio must be visible as soon as the basket opens');
  assert.ok(await page.isVisible('#check-localidad'));
  assert.ok(await page.isVisible('#sf-delivery-status'));
  assert.ok((await page.locator('#check-municipio').boundingBox()).y < (await page.locator('#check-nombre').boundingBox()).y);
  await page.selectOption('#check-municipio','Playa');
  await page.selectOption('#check-localidad','Miramar');
  const quote = async (fee,total) => {
    assert.equal(await page.innerText('#sf-delivery-status b'),fee);
    assert.equal(await page.innerText('#sf-footer strong'),total);
  };
  await quote('$8 USD','$63 USD');
  await page.setViewportSize({width:320,height:640});
  const feeBox = await page.locator('#sf-delivery-status b').boundingBox();
  assert.ok(feeBox.y+feeBox.height <= (await page.locator('#sf-footer').boundingBox()).y, 'the sticky footer must not cover the quoted fee');
  await page.setViewportSize({width:390,height:844});
  await page.selectOption('#check-shipping-service','express');
  await quote('$15 USD','$70 USD');
  await page.selectOption('#check-shipping-service','ordinary');
  await page.selectOption('#check-localidad','Santa Fe');
  await quote('Por confirmar','$55 USD');
  await page.selectOption('#check-municipio','Centro Habana');
  assert.equal(await page.inputValue('#check-localidad'),'');
  await quote('Sin calcular','$55 USD');
  await page.selectOption('#check-localidad','Centro');
  await quote('$6 USD','$61 USD');
  await page.click('#sf-edit');
  for(let i=0;i<3;i++) await page.click('#cart-items [onclick*="changeQty(0, 1)"]');
  await quote('$9 USD','$229 USD');
  await page.click('#sf-edit');
  for(const id of ['nombre','tel','ci','dir','houseNumber']) assert.equal(await page.inputValue('#check-'+id),'');
  assert.ok(!await page.isVisible('#final-submit-btn'));
  await page.click('#sf-next');
  assert.ok(await page.isVisible('#check-nombre[aria-invalid=true]'));
  await page.fill('#check-nombre','Laura Pérez');
  await page.fill('#check-tel','50000001');
  await page.fill('#check-ci','00123456789');
  await page.click('#sf-next');
  assert.ok(await page.isVisible('#check-dir'));
  assert.equal(await page.inputValue('#check-municipio'),'Centro Habana');
  assert.equal(await page.inputValue('#check-localidad'),'Centro');
  await quote('$9 USD','$229 USD');
  await page.click('[data-pick="1"]');
  await page.click('#sf-back');
  assert.ok(!await page.isVisible('#check-municipio'));
  await quote('Gratis','$220 USD');
  await page.getByRole('button',{name:'Calcular envío a domicilio'}).click();
  await quote('$9 USD','$229 USD');
  page.once('dialog', d => d.accept());
  await page.click('#sf-new');
  assert.equal(await page.inputValue('#check-localidad'),'');
  await page.click('nav [data-step="3"]');
  assert.ok(await page.isVisible('#check-nombre[aria-invalid=true]'), 'review must still validate customer data first');
  assert.equal(fixture.f.writes,0);
  assert.ok(!fixture.requests.some(r => r.action==='checkout' && r.operation==='submit'));
});

function deliveryRows(rows){
  Object.assign(rows.productos[0],{nombre:'Lavadora EKO de 8 kg',precio:250,tamaño_envio:'Grande',thumbnail:'LavadoraAutomatica8kgEKO.png'});
  rows.tarifas_mensajeria[1].precio_grande=15;
  rows.tarifas_mensajeria.push({municipio:'Plaza de la Revolución',localidad:'Vedado',precio_pequeno:7,precio_grande:13});
}

test('one-unit quotes, including WhatsApp and copy, never create a cart or expose seller data', async t=>{
  const {page:p,fixture}=await openCatalogue(t,deliveryRows);
  const fan=p.locator('.qo-card').filter({hasText:'Ventilador'});
  assert.ok(await fan.locator('[data-qa=delivery]').isVisible(),'quote from the product card before adding');
  await p.evaluate(()=>{
    window.open=url=>{window.simulatedShare=url;return null};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>window.simulatedCopy=s}});
  });
  await fan.locator('[data-qa=delivery]').click();
  assert.ok(await p.isDisabled('#qo-copy-quote'));
  await p.selectOption('#qo-municipio','Playa');
  await p.selectOption('#qo-localidad','Miramar');
  assert.equal(await p.innerText('#qo-quote-total'),'$63 USD');
  await p.click('#qo-express');
  assert.equal(await p.innerText('#qo-quote-total'),'$70 USD');
  await p.click('#qo-copy-quote');
  await p.click('#qo-send-quote');
  const [copy,link]=await p.evaluate(()=>[window.simulatedCopy,window.simulatedShare]);
  assert.equal(new URL(link).searchParams.get('text'),copy);
  assert.match(copy,/Ventilador/);
  assert.match(copy,/Miramar/);
  assert.match(copy,/exprés/i);
  assert.match(copy,/\$70 USD/);
  assert.doesNotMatch(copy,/ganancia|comisión|Synthetic|PRIVATE|\$8 USD/i);
  await p.selectOption('#qo-localidad','Santa Fe');
  assert.ok(await p.isDisabled('#qo-send-quote'));
  assert.ok(await p.isDisabled('#qo-copy-quote'));
  assert.match(await p.innerText('#qo-quote-total'),/confirmar/i);
  await p.selectOption('#qo-localidad','Miramar');
  await p.click('#qo-back-catalogue');
  assert.match(await p.innerText('#qo-zone'),/Miramar/);
  assert.match(await fan.innerText(),/Total \$63 USD/);
  assert.match(await p.locator('.qo-card').filter({hasText:'Lavadora'}).innerText(),/Total \$265 USD/);
  assert.equal(await p.inputValue('#check-municipio'),'');
  assert.equal(await p.evaluate(()=>cart.length),0);
  assert.equal(fixture.f.writes,0);
  await p.click('#qo-zone-clear');
  assert.ok(!await p.isVisible('#qo-zone'));
  assert.match(await fan.innerText(),/Calcular mensajería/);
});

test('add from quote, edit Miramar to Vedado and preserve the customer, quantity and revised total', async t=>{
  const {page:p,fixture}=await openCatalogue(t,deliveryRows);
  const fan=p.locator('.qo-card').filter({hasText:'Ventilador'});
  await fan.locator('[data-qa=delivery]').click();
  await p.selectOption('#qo-municipio','Playa');
  await p.selectOption('#qo-localidad','Miramar');
  await p.click('#qo-express');
  await p.click('#qo-add-quote');
  await p.waitForSelector('#sf-estimate');
  assert.equal(await p.inputValue('#check-localidad'),'Miramar');
  assert.equal(await p.inputValue('#check-shipping-service'),'express');
  assert.equal(await p.innerText('#sf-footer strong'),'$70 USD');
  await p.click('#sf-edit');
  await p.click('#cart-items [onclick*="changeQty(0, 1)"]');
  await p.click('#sf-edit');
  await p.fill('#check-nombre','Laura Pérez');
  await p.fill('#check-tel','50000001');
  await p.fill('#check-ci','00123456789');
  await p.click('#sf-next');
  await p.fill('#check-dir','Calle 12 entre 3 y 5');
  await p.fill('#check-houseNumber','124');
  await p.click('#sf-next');
  await p.click('#sf-recap [data-step="2"]');
  await p.selectOption('#check-municipio','Plaza de la Revolución');
  assert.equal(await p.inputValue('#check-localidad'),'');
  assert.equal(await p.innerText('#sf-footer strong'),'$110 USD');
  await p.selectOption('#check-localidad','Vedado');
  assert.equal(await p.innerText('#sf-footer strong'),'$117 USD');
  assert.equal(await p.inputValue('#check-dir'),'Calle 12 entre 3 y 5');
  assert.equal(await p.inputValue('#check-houseNumber'),'124');
  await p.fill('#check-dir','Calle 17 entre B y C');
  await p.click('#sf-back');
  assert.deepEqual(await p.evaluate(()=>['nombre','tel','ci'].map(s=>document.getElementById('check-'+s).value)),['Laura Pérez','50000001','00123456789']);
  await p.click('#sf-back');
  assert.match(await p.innerText('#qo-zone'),/Vedado/);
  await fan.locator('[data-qa=delivery]').click();
  await p.selectOption('#qo-municipio','Playa');
  await p.selectOption('#qo-localidad','Miramar');
  await p.click('#qo-back-catalogue');
  await p.click('#qo-summary [data-review]');
  assert.equal(await p.inputValue('#check-localidad'),'Vedado','a separate quote cannot replace an existing address');
  assert.equal(await p.innerText('#sf-footer strong'),'$117 USD');
  assert.equal(await p.evaluate(()=>cart[0].qty),2);
  await p.click('#sf-next');
  await p.click('#sf-next');
  assert.match(await p.innerText('#sf-recap'),/Vedado/);
  assert.match(await p.innerText('#sf-recap'),/Calle 17/);
  assert.equal(fixture.f.writes,0);
  await p.evaluate(()=>{generarComprobanteVenta=()=>{};window.open=()=>null;});
  await p.route('**/functions/v1/sales-hub',r=>r.request().postDataJSON()?.op==='ticket'
    ? r.fulfill({json:{data:{id:'00000000-0000-4000-8000-000000000005'}},headers:{'access-control-allow-origin':'*'}})
    : r.fallback());
  await p.click('#final-submit-btn');
  await p.waitForFunction(()=>document.getElementById('pth-checkout-confirmations') && cart.length===0);
  assert.equal(fixture.f.writes,1);
  const order=fixture.f.rows.pedidos.at(-1);
  assert.equal(order.total,117);
  assert.equal(order.municipio,'Plaza de la Revolución');
  assert.match(order.direccion,/Vedado/);
  assert.match(order.direccion,/Calle 17/);
  assert.doesNotMatch(order.direccion,/Miramar|Calle 12/);
  assert.ok(!await p.isVisible('#qo-zone'));
});

test('catalogue add uses the chosen zone, keeps free shipping and excludes pickup-only items',async t=>{
  const {page:p}=await openCatalogue(t,rows=>{
    rows.productos[0].mensajeria='Recogida en almacén';
    rows.productos[1].mensajeria='Gratis';
  });
  const fan=p.locator('.qo-card').filter({hasText:'Ventilador'});
  assert.equal(await p.locator('.qo-card').filter({hasText:'Equipo A'}).locator('[data-qa=delivery]').count(),0);
  await fan.locator('[data-qa=delivery]').click();
  await p.selectOption('#qo-municipio','Playa');
  await p.selectOption('#qo-localidad','Miramar');
  assert.equal(await p.innerText('#qo-quote-total'),'$55 USD');
  await p.click('#qo-back-catalogue');
  await fan.locator('[data-qa=add]').click();
  await p.click('#qo-summary [data-review]');
  assert.equal(await p.inputValue('#check-localidad'),'Miramar');
  assert.equal(await p.innerText('#sf-delivery-status b'),'Gratis');
  await p.click('#sf-new');
  assert.equal(await p.inputValue('#check-localidad'),'');
  await p.click('#sf-back');
  assert.ok(!await p.isVisible('#qo-zone'));
});

test('a product without express coverage shows its ordinary rate without changing other quotes',async t=>{
  const {page:p,fixture}=await openCatalogue(t,deliveryRows);
  const fan=p.locator('.qo-card').filter({hasText:'Ventilador'});
  const washer=p.locator('.qo-card').filter({hasText:'Lavadora'});
  await fan.locator('[data-qa=delivery]').click();
  await p.selectOption('#qo-municipio','Playa');
  await p.selectOption('#qo-localidad','Miramar');
  await p.click('#qo-express');
  await p.click('#qo-back-catalogue');
  await washer.locator('[data-qa=delivery]').click();
  assert.ok(!await p.isVisible('#qo-express'));
  assert.match(await p.innerText('#qo-quote-kind'),/ordinaria/i);
  assert.equal(await p.innerText('#qo-quote-total'),'$265 USD');
  await p.click('#qo-back-catalogue');
  assert.match(await fan.innerText(),/Total \$70 USD/);
  await p.click('#qo-zone-change');
  await p.selectOption('#qo-municipio','Plaza de la Revolución');
  assert.equal(await p.inputValue('#qo-localidad'),'');
  assert.ok(await p.isDisabled('#qo-send-quote'));
  await p.selectOption('#qo-localidad','Vedado');
  await p.click('#qo-back-catalogue');
  assert.match(await fan.innerText(),/Total \$62 USD/);
  assert.equal(fixture.f.writes,0);
});
