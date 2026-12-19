// Shipped assets + synthetic gateway. Keep the big app and reports blocked independently.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');

function gate(){let release;const promise=new Promise(resolve=>release=resolve);return {promise,release};}
async function scenario(role,run) {
 const f=await startFixture(), actor=f.actors.a, parent=f.actors.b;
 if(role==='subgestor')actor.parent_id=parent.id;
 if(role==='ventas'||role==='admin')actor.rol='admin';
 const product=f.f.rows.productos[0];
 product.precio_flexible='SI';
 f.f.rows.precios_personalizados=[{gestor:actor.parent_id?parent.nombre:actor.nombre,producto_id:product.id,nuevo_precio:125,comision_subgestor:7},
   {gestor:parent.nombre,producto_id:'pB',visible_subgestor:false}];
 f.f.rows.productos.push({...product,id:'old',nombre:'Agotado',disponible:'NO'});
 const b=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM});
 const core=gate(),reports=gate(),prices=gate(),errors=[],queries=[];
 try{
  const c=await b.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await c.addInitScript(({actor,role,token,until})=>{
   sessionStorage.setItem('pth_entry_logged','true');
   for(const [k,v] of Object.entries({pth_secure_token:token,pth_secure_token_expires_at:until,pth_session:JSON.stringify({data:{...actor,password:'__session__'},name:actor.nombre}),sl_tutorial_completed_v1:true,info_precios_v1:true,pth_last_seen_level:0,pth_data_saving_v1:'on'}))localStorage.setItem(k,v);
   if(role==='draft')localStorage.setItem('pth_new_cart_v1:'+actor.id,JSON.stringify({version:1,savedAt:Date.now(),intentId:'d'.repeat(64),lines:[{id:'pB',qty:3}]}));
   if(role==='ventas')localStorage.setItem('pth_work_view:'+actor.id,'gestor');
  },{actor,role,token:f.tokens.a,until:f.until});
  await c.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin!==f.origin)return route.abort();
   if(u.pathname==='/js/storefront.min.js')await core.promise;
   if(u.pathname==='/js/storefront-tools.min.js')await reports.promise;
   if(u.pathname==='/functions/v1/secure-data'){
    const body=req.postDataJSON();queries.push(body);
    if(body.table==='precios_personalizados'){
     await prices.promise;
     if(role==='failed'&&queries.filter(q=>q.table===body.table).length===1)return route.fulfill({status:400,json:{error:{message:'Unavailable'}}});
    }
    if(body.table==='pedidos'&&role==='slow')await reports.promise;
   }
   return route.continue();
  });
  const page=await c.newPage();page.setDefaultTimeout(3500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.origin,{waitUntil:'commit'});
  await run({page,core,reports,prices,queries,f,actor});
  assert.deepEqual(errors,[]);assert.equal(f.f.writes,0);
 }finally{core.release();reports.release();prices.release();await b.close();await f.close();}
}
for(const role of ['gestor','ventas','subgestor'])test(role+' can search and add before the application, then continue once with confirmed prices',async()=>{
 await scenario(role,async({page:p,core,prices,queries})=>{
  await p.waitForFunction(()=>!!window.PTHSecureData?.accountId());
  assert.equal(await p.locator('#pth-sales-start article').count(),0);
  prices.release();
  const first=p.locator('#pth-sales-start');
  await first.locator('article').first().waitFor();
  assert.equal(await first.locator('article').count(),role==='subgestor'?1:2);
  assert.equal(queries.filter(q=>q.action==='session').length,1);
  const initial=queries.find(q=>q.table==='productos');
  assert.ok(initial.filters.some(x=>x.column==='disponible'&&x.value==='SI'));
  assert.doesNotMatch(initial.columns,/\*|descripcion|image1/);
  await first.locator('input').fill('Equipo A');
  assert.match(await first.locator('article').innerText(),/125/);
  const add=first.locator('article button[data-add]');
  await add.click();await add.click();
  assert.equal(await first.locator('[data-count]').innerText(),'2');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await first.locator('[data-checkout]').click();
  core.release();
  await p.locator('#cart-modal').waitFor({state:'visible'});
  assert.deepEqual(await p.evaluate(()=>cart.map(x=>[x.id,x.qty,x.precio_venta,x.comision_actual])),[['pA',2,125,role==='subgestor'?7:35]]);
  assert.equal(await p.locator('#tab-cat').getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('#search-bar').inputValue(),'Equipo A');
  assert.equal(await first.count(),0);
  assert.equal(queries.some(q=>q.action==='checkout'&&q.operation==='submit'),false);
 });
});
test('an administrator in logistics never sees the seller cart',async()=>{
 await scenario('admin',async({page:p,core,prices,reports,queries})=>{
  prices.release();core.release();reports.release();
  await p.locator('#sec-admin-master').waitFor({state:'visible'});
  assert.equal(await p.locator('#pth-sales-start').count(),0);
  assert.ok(!queries.some(q=>q.table==='precios_personalizados'));
 });
});
test('a session change while pricing is pending removes the private view',async()=>{
 await scenario('gestor',async({page:p,prices,f})=>{
  await p.waitForFunction(()=>!!window.PTHSecureData?.accountId());
  const other=await p.context().newPage();
  await other.goto(f.origin+'/__storage');
  await other.evaluate(()=>localStorage.removeItem('pth_secure_token'));
  prices.release();
  await p.waitForFunction(()=>!window.PTHSecureData.token());
  assert.equal(await p.locator('#pth-sales-start article').count(),0);
 });
});

test('a changed price leaves the original quantities as a draft and never submits',async()=>{
 await scenario('gestor',async({page:p,core,prices,actor,f})=>{
  prices.release();
  await p.locator('#pth-sales-start [data-add]').first().click();
  await p.locator('#pth-sales-start [data-checkout]').click();
  f.f.rows.precios_personalizados[0].nuevo_precio=150;
  const warning=p.waitForEvent('dialog');
  core.release();
  const dialog=await warning;
  assert.match(dialog.message(),/Cambió/);
  await dialog.accept();
  await p.locator('#pth-sales-start').waitFor({state:'detached'});
  assert.equal(await p.locator('#cart-modal').isVisible(),false);
  assert.deepEqual(await p.evaluate(owner=>lowConnectivity.readDraft(owner).lines,actor.id),[{id:'pA',qty:1}]);
  assert.equal(await p.evaluate(()=>cart.length),0);
 });
});
test('the normal store still opens if pricing for the first view fails',async()=>{
 await scenario('failed',async({page:p,core,prices})=>{
  prices.release();
  await p.waitForFunction(()=>performance.getEntriesByType('resource').filter(e=>e.name.endsWith('/secure-data')).length>=3);
  assert.equal(await p.locator('#pth-sales-start').count(),0);
  core.release();
  await p.locator('#productos-container article').first().waitFor();
  assert.equal(await p.evaluate(()=>productosRaw.find(x=>x.id==='pA').precio),125);
 });
});
test('a previous draft stays available and cannot be overwritten by the early view',async()=>{
 await scenario('draft',async({page:p,core,prices,actor,queries})=>{
  prices.release();
  await p.waitForFunction(()=>!!window.PTHSecureData?.accountId());
  assert.equal(queries.some(q=>q.table==='productos'),false);
  core.release();
  await p.locator('#productos-container article').first().waitFor();
  assert.deepEqual(await p.evaluate(owner=>lowConnectivity.readDraft(owner).lines,actor.id),[{id:'pB',qty:3}]);
  assert.equal(await p.evaluate(()=>cart.length),0);
 });
});
test('a delayed order history does not delay the store and the cart stays closed until requested',async()=>{
 await scenario('slow',async({page:p,core,prices})=>{
  prices.release();
  const add=p.locator('#pth-sales-start [data-add]').first();
  await add.click();await add.click();await p.locator('#pth-sales-start .ss-minus').first().click();
  core.release();
  await p.locator('#productos-container article').first().waitFor();
  assert.equal(await p.locator('#cart-modal').isVisible(),false);
  assert.deepEqual(await p.evaluate(()=>cart.map(x=>[x.id,x.qty])),[['pA',1]]);
 });
});
test('switching accounts before the application loads verifies the new account separately',async()=>{
 await scenario('gestor',async({page:p,prices,core,f})=>{
  prices.release();
  await p.locator('#pth-sales-start [data-add]').first().click();
  const other=await p.context().newPage();
  await other.goto(f.origin+'/__storage');
  await other.evaluate(({token,actor})=>{
   localStorage.setItem('pth_secure_token',token);
   localStorage.setItem('pth_session',JSON.stringify({data:actor,name:actor.nombre}));
  },{token:f.tokens.b,actor:{...f.actors.b,password:'__session__'}});
  await p.locator('#pth-sales-start').waitFor({state:'detached'});
  core.release();
  await p.locator('#productos-container article').first().waitFor();
  assert.deepEqual(await p.evaluate(()=>[PTHSecureData.accountId(),currentUserData.id,cart.length]),[f.actors.b.id,f.actors.b.id,0]);
 });
});

test('stock lost during startup blocks automatic and manual checkout of that draft',async()=>{
 await scenario('gestor',async({page:p,core,prices,f})=>{
  prices.release();
  await p.locator('#pth-sales-start [data-add]').first().click();
  await p.locator('#pth-sales-start [data-checkout]').click();
  f.f.rows.productos[0].disponible='NO';
  const messages=[];
  p.on('dialog',async d=>{messages.push(d.message());await d.accept();});
  core.release();
  await p.locator('#productos-container article').first().waitFor();
  await p.evaluate(()=>recoverNewCartDraft());
  assert.equal(await p.locator('#cart-modal').isVisible(),false);
  assert.equal(await p.evaluate(()=>cart.length),0);
  assert.match(messages[0],/disponibilidad/);
  assert.match(messages[1],/disponibles/);
 });
});
