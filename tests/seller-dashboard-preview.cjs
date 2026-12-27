const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {randomUUID}=require('node:crypto');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');

test('seller dashboard keeps all orders and opens an independent public storefront for the verified seller',async()=>{
 const fixture=await startFixture({assets:new Set(['subgestores.html'])}),{origin,f,tokens,until,actors:{a,b}}=fixture;
 const {summary}=await import('./fixtures/ranking.mjs');
 a.id=f.rows.pth_feedback_announcement_ack[0].gestor_id=f.rows.pth_secure_sessions[0].gestor_id=randomUUID();
 a.nombre='Ana Pérez'; a.nombre_publico='Ana Comercial';
 b.id=f.rows.pth_secure_sessions[1].gestor_id=randomUUID();
 Object.assign(b,{nombre:'Leo',nombre_publico:'Leo',parent_id:a.id,estado:'activo'});
 const member={id:b.id,nombre:b.nombre,telefono:b.telefono,parent_id:a.id,estado:b.estado,created_at:'2026-12-20'};
 const order=f.rows.pedidos.find(x=>x.id==='own-a');
 Object.assign(order,{gestor:a.nombre,producto:'Lavadora',estado:'Entregado',cliente:'Prueba interna',comision_total:12,total:300});
 for(const estado of ['Cancelado','Pendiente'])f.rows.pedidos.push({...order,id:randomUUID(),estado,cliente:'Pedido '+estado});
 const raw=summary(a.id);
 raw.period={kind:'created-delivered-30d',timeZone:'America/Havana',key:'2026-12-19',startDate:'2026-11-20',endDate:'2026-12-19',
  startAt:'2026-11-20T05:00:00+00:00',endAt:'2026-12-20T02:37:07.981106+00:00',cacheUntil:'2026-12-20T05:00:00+00:00'};
 raw.period.havanaOffsets={start:-18000,current:-18000,next:-18000};
 raw.updatedAt=raw.period.endAt;
 const rpc=f.db.rpc;
 f.db.rpc=async(name,args)=>name==='pth_ranking_summary'&&args.p_actor_id===a.id?{data:raw,error:null}:rpc(name,args);
 const browser=await (process.env.PTH_WEBKIT?webkit:chromium).launch({executablePath:process.env.PTH_WEBKIT?undefined:process.env.PTH_CHROMIUM});
 try{
  for(const width of [390,1280]){
   const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
   context.setDefaultTimeout(8000);
   const page=await context.newPage(),errors=[],publicCalls=[];
   context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
   page.on('pageerror',e=>errors.push(e.message));
   page.on('dialog',d=>{errors.push(d.message());d.dismiss()});
   await context.route('**/*',r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin!==origin)return r.abort();
    if(url.pathname==='/functions/v1/secure-data'&&req.frame().page()!==page){
     const body=req.postDataJSON();
     publicCalls.push([body.action,body.table,Boolean(req.headers().authorization)]);
    }
    return r.continue();
   });
   await page.addInitScript(({a,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const k of ['sl_tutorial_completed_v1','pth_subgestor_onboarding_v1','info_precios_v1'])localStorage.setItem(k,'true');
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:a.nombre,isAdmin:false,data:{...a,password:'__session__'}}));
    localStorage.setItem('pth_referrer_smart',JSON.stringify({nombre:'Anterior',version:2,expiresAt:null}));
    localStorage.setItem('pth-theme','dark');
   },{a,token:tokens.a,until});
   await page.goto(origin);
   await page.waitForFunction(()=>window.PTHShop?.ready&&window.currentUserData?.id&&typeof productosRaw!=='undefined'&&productosRaw.length);
   await page.evaluate(()=>addProductFromCard(productosRaw[0].nombre));
   await page.waitForFunction(()=>cart.length===1);
   await page.evaluate(()=>toggleCartModal(false));
   await page.locator('#cart-modal').waitFor({state:'hidden'});
   await page.evaluate(()=>showSection('dashboard'));
   await page.waitForSelector('#sec-dashboard[data-panel=resumen]');
   await page.waitForSelector('#gestor-ranking[data-ranking-state=ready]');
   assert.match(await page.innerText('#gestor-ranking'),/Últimos 30 días/);
   assert.equal(await page.locator('#dash-ok,#dash-pending,#dash-money-paid,#dash-money-pending,#dash-lvl-title,#modal-gamification').count(),0);
   await page.locator('#btn-dash-pedidos').click();
   await page.waitForSelector('#list-mis-pedidos .dp-order');
   assert.equal(await page.locator('#list-mis-pedidos .dp-order').count(),3);
   assert.match(await page.innerText('#list-mis-pedidos'),/Prueba interna/);
   await page.locator('#search-mi-historial').fill('cancelado');
   assert.equal(await page.locator('#list-mis-pedidos .dp-order').count(),1);
   await page.locator('#btn-dash-resumen').click();
   const memory=()=>page.evaluate(()=>[localStorage.getItem('pth_referrer_smart'),localStorage.getItem('pth_secure_token'),PTHSecureData.accountId(),cart.length]);
   const before=await memory();
   const [shop]=await Promise.all([context.waitForEvent('page'),page.locator('[onclick="openGestorClientView()"]').click()]);
   await shop.locator('.sf-card').first().waitFor();
   await shop.waitForFunction(()=>document.getElementById('sf-person')?.innerText.includes('Ana'));
   assert.match(await shop.innerText('#sf-person'),/Tu comercial/);
   assert.doesNotMatch(await shop.innerText('body'),/\bgestor\b|Tu ganancia|Mi dashboard|Prueba interna/i);
   assert.equal(await shop.evaluate(()=>Boolean(window.opener||window.currentUserData||PTHSecureData.token()||localStorage.getItem('pth_session'))),false);
   assert.equal(await shop.evaluate(()=>window.PTHAffiliate.checkoutReference()),a.id);
   assert.equal(await shop.evaluate(()=>cart.length),0,'seller cart stays in the seller tab');
   await shop.locator('[data-shop="add"]').first().click();
   await shop.waitForFunction(()=>cart.length===1);
   await shop.locator('[data-shop="detail"]').first().click();
   await shop.locator('#detail-client-consult').click();
   await shop.locator('[data-question="1"]').click();
   assert.match(await shop.inputValue('#sf-message'),/envío/);
   assert.ok(publicCalls.length>0);
   assert.ok(publicCalls.every(([action,table,auth])=>!auth&&!['session','ranking','login'].includes(action)&&table!=='pedidos'),JSON.stringify(publicCalls));
   assert.deepEqual(await memory(),before);
   await shop.close();
   assert.equal(await page.isVisible('#gestor-ranking'),true);
   const panel=await context.newPage();
   await panel.route('**/functions/v1/secure-data',route=>{
    const body=route.request().postDataJSON();
    const reply=data=>route.fulfill({json:{data,error:null}});
    if(body.action==='session')return reply({profile:{id:a.id,nombre:a.nombre,estado:'activo',teamVersion:2},expiresAt:new Date(until).toISOString()});
    if(body.action==='subgestor_review')return reply({rows:[]});
    if(body.operation==='summary')return reply({members:[member],notes:[],due:0,totals:[]});
    if(body.action==='query'&&body.table==='gestores')return reply([member]);
    return route.fallback();
   });
   await panel.goto(origin+'/subgestores.html');
   await panel.click('#tab-equipo');
   await panel.locator('.entry').filter({hasText:'Leo'}).click();
   publicCalls.length=0;
   const [publicShop]=await Promise.all([context.waitForEvent('page'),panel.click('[data-action=shop]')]);
   await publicShop.locator('.sf-card').first().waitFor();
   await publicShop.waitForFunction(()=>document.querySelector('#sf-person')?.innerText.includes('Leo'));
   assert.equal(await publicShop.evaluate(()=>window.PTHAffiliate.checkoutReference()),b.id);
   assert.equal(await publicShop.evaluate(()=>Boolean(window.opener||window.currentUserData||PTHSecureData.token()||localStorage.getItem('pth_session'))),false);
   assert.doesNotMatch(await publicShop.innerText('body'),/Tu ganancia|Mi dashboard|Prueba interna/i);
   assert.ok(publicCalls.length&&publicCalls.every(([action,table,auth])=>!auth&&action!=='session'&&table!=='pedidos'),JSON.stringify(publicCalls));
   assert.deepEqual(await memory(),before);
   assert.deepEqual(errors,[]);
   await context.close();
  }
 }finally{await browser.close();await fixture.close()}
});
