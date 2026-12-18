// Shipped page + real read-only gateway; synthetic loopback records only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
async function scenario(run,{account=false,saving=false}={}){
 const fixture=await startFixture(),browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM});
 const original=JSON.stringify(fixture.f.rows.productos);
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const requests=[],errors=[];
  await context.route('**/*',route=>new URL(route.request().url()).origin===fixture.origin?route.continue():route.abort());
  await context.addInitScript(({account,actor,token,until,saving})=>{
   if(saving)Object.defineProperty(navigator,'connection',{value:{downlink:0.25,effectiveType:'3g'}});
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   if(account){localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,data:{...actor,password:'__session__'}}));}
  },{account,saving,actor:fixture.actors.a,token:fixture.tokens.a,until:fixture.until});
  const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
  page.on('request',r=>requests.push({path:new URL(r.url()).pathname,body:r.method()==='POST'?r.postDataJSON():null}));
  await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);
  await run({page,context,fixture,requests});
  assert.deepEqual(errors,[]);assert.equal(fixture.f.writes,0,'performance work must never write commercial data');
  assert.equal(JSON.stringify(fixture.f.rows.productos),original,'server prices, commissions and descriptions remain untouched');
 }finally{await browser.close();await fixture.close();}
}
test('public catalogue excludes rich descriptions until a detail is opened and keeps commercial fields',async()=>{
 await scenario(async({page,fixture,requests})=>{
  const initial=await page.evaluate(()=>productosRaw.map(p=>({id:p.id,price:p.precio,commission:p.comision,hasDescription:Object.hasOwn(p,'descripcion')})));
  assert.equal(initial.every(p=>!p.hasDescription),true,'initial public rows must not download all rich descriptions');
  assert.deepEqual(initial.map(p=>[p.price,p.commission]),fixture.f.rows.productos.map(p=>[p.precio,0]));
  assert.equal(requests.some(r=>r.path==='/css/work-support.css'),false,'private styles are not a public render dependency');
  assert.equal(requests.some(r=>r.path==='/js/storefront-tools.min.js'),false);
  const product=fixture.f.rows.productos[0];
  await page.evaluate(name=>openDetail(name),product.nombre);
  await page.waitForFunction(id=>productosRaw.find(p=>p.id===id)?.descripcion==='Descripción equipo A',product.id);
  const descriptions=requests.filter(r=>r.body?.table==='productos'&&r.body.columns==='id, descripcion');
  assert.equal(descriptions.length,1,'detail hydrates just its missing description');
  assert.deepEqual(descriptions[0].body.filters.find(f=>f.column==='id').value,[product.id]);
  await page.waitForFunction(()=>Boolean(window.PTHStorefrontTools?.loadProductReviews));
  assert.equal(requests.filter(r=>r.path==='/js/storefront-tools.min.js').length,1,'optional review tools load once on detail');
 });
});
test('authenticated catalogue preserves complete products and loads original work styles',async()=>{
 await scenario(async({page,fixture,requests})=>{
  assert.equal(await page.evaluate(()=>productosRaw.every(p=>Object.hasOwn(p,'descripcion'))),true);
  await page.waitForFunction(()=>[...document.styleSheets].some(s=>s.href?.includes('/css/work-support.css')));
  assert.equal(requests.filter(r=>r.path==='/css/work-support.css').length,1);
  const actual=await page.evaluate(()=>productosRaw.map(p=>[p.id,p.precio,p.comision]));
  assert.deepEqual(actual,fixture.f.rows.productos.map(p=>[p.id,p.precio,p.comision]));
 },{account:true});
});
test('product links have product-specific accessible names and WhatsApp avoids animated shadows',async()=>{
 await scenario(async({page})=>{
  const links=await page.locator('#productos-container a').filter({hasText:'Ver detalles'}).evaluateAll(nodes=>nodes.map(n=>({label:n.getAttribute('aria-label'),name:n.closest('article').querySelector('h3')?.textContent})));
  assert.ok(links.length>0);
  for(const link of links)assert.ok(link.label?.includes(link.name),'screen reader link identifies the product');
  const shadows=await page.locator('#floating-agent-contact a').evaluate(el=>el.getAnimations().flatMap(a=>a.effect.getKeyframes()).filter(frame=>Object.hasOwn(frame,'boxShadow')));
  assert.deepEqual(shadows,[],'WhatsApp must not repaint an animated box-shadow');
 });
});

test('slow mobile starts without photos, fetches the map once on demand and preserves the manual override',async()=>{
 await scenario(async({page,requests})=>{
  const maps=()=>requests.filter(r=>r.path==='/js/image-variants.js').length;
  const cards=page.locator('#productos-container');
  assert.equal(maps(),0);
  assert.equal(await cards.locator('.pth-photo-button').count(),2);
  assert.equal(await page.locator('html[data-pth-light]').count(),1);
  assert.equal(requests.filter(r=>r.path==='/rest/v1/control_sistema').length,1);
  assert.ok(requests.filter(r=>r.path.endsWith('.js')).length<=16,'avoid reintroducing startup requests');
  await cards.locator('.pth-photo-button').first().click();
  await page.waitForFunction(()=>window.PTH_IMAGE_VARIANTS && document.querySelectorAll('#productos-container .pth-photo-button').length===1);
  assert.equal(maps(),1);
  await page.getByRole('button',{name:'Trabajo sin conexión y ahorro de datos'}).click();
  await page.locator('#pth-data-saving-toggle').click();
  await page.waitForFunction(()=>!window.PTHDataSaving.enabled());
  assert.equal(await cards.locator('.pth-photo-button').count(),0);
  assert.equal(maps(),1);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#productos-container article').length===2);
  assert.equal(await page.locator('html[data-pth-light]').count(),0);
  assert.equal(await page.evaluate(()=>PTHDataSaving.enabled()),false);
  assert.equal(maps(),2);
 },{saving:true});
});
