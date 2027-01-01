const {start}=require('../scripts/preview-shop.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
async function run(browser,child){
 const app=await start({child,deskExamples:true}),origin=app.origin;
 const page=await browser.newPage({viewport:{width:child?360:1160,height:840},serviceWorkers:'block'});
 const errors=[],calls=[];
 page.setDefaultTimeout(7500);
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 page.on('pageerror',err=>errors.push(err.message));
 page.on('request',r=>{if(r.url().includes('/functions/')&&r.method()==='POST')calls.push(r.postDataJSON())});
 page.on('dialog',async d=>{if(d.type()==='alert')errors.push(d.message());await d.accept()});
 const click=key=>page.click('.sd [data-desk="'+key+'"]');
 const shot=async label=>{if(process.env.PTH_REVIEW_SHOTS)await page.locator('.sd').screenshot({path:process.env.PTH_REVIEW_SHOTS+'/'+label+(child?'-movil':'')+'.png'})};
 let failOnce='desk-clients';
 await page.route('**/functions/v1/sales-hub',async r=>{
  if(child&&r.request().postDataJSON().op==='desk-status'){
   const response=await r.fetch();
   assert.equal(response.status(),200);
   failOnce='desk-history';
   return r.abort('failed');
  }
  if(failOnce&&r.request().postDataJSON().op===failOnce){
   failOnce='';return r.fulfill({status:503,json:{error:'Prueba sin conexión'}});
  }
  return r.fallback();
 });
 const view=async()=>{
  await page.click('#dp-clients');await page.fill('.sd [name=query]','50000000');
  await page.click('.sd [data-form=find] button');await page.waitForSelector('.sd article:has-text("Laura")');
  await click('view:0');await page.waitForSelector('.sd .sd-metrics');
 };
 try{
  await page.goto(origin+'/?demo=gestor&tab=inicio');await page.click('#dp-clients');
  await page.waitForSelector('.sd footer.warn');
  assert.equal(await page.innerText('.sd h2'),'Mis clientes');
  await click('retry');await page.waitForSelector('.sd article');
  failOnce='desk-clients';await page.fill('.sd [name=query]','50000000');
  await page.click('.sd [data-form=find] button');await page.waitForSelector('.sd footer.warn');
  await click('retry');await page.waitForSelector('.sd article:has-text("Laura")');
  assert.equal(await page.inputValue('.sd [name=query]'),'50000000');
  await click('view:0');await page.waitForSelector('.sd .sd-metrics');
  assert.match(await page.innerText('.sd'),/320.00 USD/);
  await shot('ficha');
  await page.click('.sd summary:has-text("Direcciones")');await click('addAddress');
  await page.selectOption('.sd [name=zone]',{index:1});await page.fill('.sd [name=address]','Calle Luna');await page.fill('.sd [name=house]','21');
  await page.check('.sd [type=checkbox]');await page.click('.sd [data-form=address] button');
  await page.waitForSelector('.sd [name=address] option:has-text("Luna")',{state:'attached'});
  assert.equal(await page.locator('.sd [name=address] option').count(),3);
  await click('contact');await page.selectOption('.sd [name=product]','pC');await page.click('.sd [data-form=record] button');
  await page.click('.sd summary:has-text("Productos consultados")');assert.match(await page.innerText('.sd'),/Freidora Sankey/);
  await page.click('.sd summary:has-text("Programar")');await page.fill('.sd [type=datetime-local]','2035-01-02T10:00');await page.click('.sd [data-form=schedule] button');
  await page.waitForSelector('.sd .sd-line:has-text("2035")');
  await page.click('.sd summary:has-text("Cotizaciones")');await click('link');await click('attach:0');
  await page.click('.sd summary:has-text("Cotizaciones")');assert.match(await page.innerText('.sd'),/Oferta de cocina/);
  await click('cancel:0');await page.click('.sd [data-form=cancel] button.sd-danger');
  assert.equal(calls.filter(r=>r.op==='desk-status').length,0);
  await page.selectOption('.sd [name=reason]','Sin existencias');await shot('motivo');
  if(!child)failOnce='desk-card';
  await page.click('.sd [data-form=cancel] button.sd-danger');
  await page.waitForSelector('.sd footer.warn');
  assert.equal(await page.innerText('.sd h2'),child?'Comprobar pedido':'Pedido cancelado');
  assert.equal(await page.locator('.sd [data-form=cancel]').count(),0);
  await click(child?'verify':'refresh');
  await page.waitForSelector('.sd footer:has-text("cancelado")');
  assert.equal(calls.filter(r=>r.op==='desk-status').length,1);await click('history:0');
  await page.waitForSelector('.sd section:has-text("Sin existencias")');await shot('historial');
  await click('report');await page.waitForSelector('.sd .sd-line:has-text("Evitables")');await click('close');
  await page.click('#btn-dash-comisiones');await page.click('[data-commission-filter=all]');
  await page.locator('#commission-center-list article').filter({hasText:'D000'}).locator('[data-commission-detail]').click();
  await page.waitForSelector('.sd .sd-metrics');assert.match(await page.innerText('.sd .sd-metrics'),child?/3.00 USD/:/25.00 USD/);
  await shot('comision');await click('close');
  await page.click('#btn-dash-resumen');await view();await click('repeat:1');await page.waitForSelector('[data-desk=apply]');
  await shot('repetir');await click('apply');await page.waitForSelector('#cart-modal:not(.hidden)');
  const draft=await page.evaluate(()=>({cart:cart.map(p=>[p.id,p.qty,p.precio_venta]),form:PTHCheckoutForm.readForm(document)}));
  assert.deepEqual(draft.cart,[['pA',1,320]]);
  assert.equal(draft.form.ci,'');assert.equal(draft.form.houseNumber,'12');assert.equal(draft.form.dir,'Calle Sol');assert.equal(draft.form.localidad,'Centro');
  assert.equal(calls.filter(r=>r.action==='checkout').length,0);assert.deepEqual(errors,[]);
  console.log('OK',child?'equipo':'principal','ficha, agenda, cotización, cancelación, comisión, repetir sin enviar');
 }catch(e){
  console.log(errors,calls.filter(c=>c.op?.startsWith('desk-')).map(c=>c.op),await page.locator('.sd').allInnerTexts().then(a=>a.join('').slice(-480)));
  await page.screenshot({path:'/private/tmp/pthdesk-error.png'});throw e;
 }finally{await page.close();await app.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
 try{for(const child of [false,true])await run(browser,child)}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
