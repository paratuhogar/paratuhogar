// Exercise the shipped seller checkout with synthetic customers, prices and orders.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium, webkit } = require('playwright');
const { startFixture } = require('./fixtures/offline-normal-http.cjs');

test('sellers can quote the basket before entering customer details and keep the zone for delivery', async t => {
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
