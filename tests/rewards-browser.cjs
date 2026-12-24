// Mobile store, gateway responses and seller identities are synthetic.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
 const f=await startFixture();
 try{
  const actor=f.actors.a,product=f.f.rows.productos[0];
  // No live request. Simulate the first interaction in a normal guest browser
  // and verify the optional counter independently of commercial attribution.
  const guest=await browser.newPage({serviceWorkers:'block'});
  guest.setDefaultTimeout(4000);
  const seen=[];
  await guest.addInitScript(()=>{
   Object.defineProperty(navigator,'webdriver',{value:false});
   sessionStorage.setItem('pth_intro_vista','true');
  });
  await guest.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.pathname.endsWith('secure-data')&&req.method()==='POST'&&req.postDataJSON().action==='reward_visit'){
    seen.push(req.postDataJSON());return route.fulfill({json:{data:null,error:null}});
   }
   return url.origin===f.origin?route.continue():route.abort();
  });
  await guest.goto(f.origin+'/?ref='+encodeURIComponent(actor.nombre));
  await guest.waitForFunction(()=>window.activeSalesHierarchy?.agent&&productosRaw.length>0);
  assert.equal(seen.length,0);
  const sent=guest.waitForRequest(req=>req.postData()?.includes('reward_visit'));
  await guest.keyboard.press('Tab');await sent;
  await guest.keyboard.press('Tab');
  await guest.reload();
  await guest.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length>0);
  await guest.keyboard.press('Tab');
  assert.deepEqual(seen,[{action:'reward_visit',ref:actor.nombre}]);
  assert.equal(await guest.locator('#rw-open,.rw-unit').count(),0);
  console.log('OK referido público');await guest.close();
  actor.nombre='Ana';
  f.f.rows.productos.forEach((p,i)=>Object.assign(p,{nombre:i?'Refrigerador':'Ventilador',tamaño_envio:i?'Grande':'Mediano',disponible:'SI',comision:5}));
  for(const child of [false,true]){
   actor.parent_id=child?f.actors.b.id:null;
   f.f.rows.pedidos=[{id:'demo',gestor:child?f.actors.b.nombre:actor.nombre,subgestor_nombre:child?actor.nombre:null,
    cliente:'Cliente ficticio',estado:'Entregado',fecha:new Date().toISOString(),producto:product.nombre,total:100,comision_total:5,comision_subgestor:2}];
   const page=await browser.newPage({viewport:{width:child?320:390,height:800},hasTouch:true,isMobile:true,serviceWorkers:'block',locale:'es-ES'});
   page.setDefaultTimeout(4800);
   const calls=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('dialog',d=>d.accept());
   const cfg={revision:1,enabled:true,manual:false,settlement:true,team:true,visit_bonus:1,creative_bonus:10,creative_cap:3,conversion_bonus:2,prize_budget:10000};
   const data={cfg,goal:'more',quarter:{self:{points:10,sales:1},place:1,participants:1,board:[{pos:1,mine:true,points:10}],start:'2026-10-01',end:'2026-12-31'},unread:1,available:8,reserved:2,redeemed:0,approved:0,clicks:195,team:child?[]:[{nombre:'Luis',sales:1,points:4}],
     today:'2026-12-23',rules:{[product.id]:4},pending_orders:[],challenges:[],exchanges:[],creations:[],gallery:[],
     prizes:[{id:'demo',name:'Plancha',price:7,active:true,remaining:2,starts:'2026-12-01',ends:'2026-12-31'},{id:'more',name:'Licuadora',price:15,active:true,remaining:1,starts:'2026-12-01',ends:'2026-12-31'},{id:'paused',name:'Cocina',price:4,active:true,funded:false,remaining:1,starts:'2026-12-01',ends:'2026-12-31'}]};
   await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==f.origin)return route.abort();
    if(url.pathname.endsWith('secure-data')){
     const body=req.postDataJSON(),ok=data=>route.fulfill({json:{data,error:null}});
     if(body.action==='points_wallet'){
      if(body.operation!=='rewards')return ok({enabled:true,beneficiary:actor,balance:10,pending:2,reversed:0,movements:[]});
      calls.push(body);
      if(body.op==='read'&&body.payload.screen==='entries')return ok({rows:Array.from({length:body.payload.offset?1:31},()=>({created_at:'2026-12-01',kind:'team',reason:'Equipo',points:2}))});
      if(body.op==='read'&&body.payload.screen==='disputes')return ok({rows:[]});
      if(body.op==='goal')data.goal=body.payload.id;
      if(body.op==='read'&&body.payload.screen==='results')return ok({orders:{demo:{state:'earned',points:4,lines:[[product.nombre,4]]}},other:[]});
      if(body.op==='read'&&body.payload.screen==='badge')return ok({...data,goal:15});
      return ok(body.op==='read'?data:{ok:true});
     }
     if(body.name?.startsWith('mis_'))return ok([]);
    }
    if(url.pathname.includes('casos_garantia'))return route.fulfill({json:[]});
    return route.continue();
   });
   await page.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    for(const k of ['info_precios_v1','sl_tutorial_completed_v1','pth_subgestor_onboarding_v1'])localStorage.setItem(k,'true');
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:actor}));
   },{actor,token:f.tokens.a,until:f.until});
   const snap=async name=>{if(process.env.PTH_REWARD_SHOTS)await page.screenshot({path:process.env.PTH_REWARD_SHOTS+'/'+name+'-'+child+'.png'});};
   await page.goto(f.origin+(child?'/#premiar=ab123cd':'/'));
   if(child){
    await page.waitForSelector('form[data-form=submit]');
    assert.equal(await page.inputValue('input[name=studio_slug]'),'ab123cd');
    await page.click('.pth-points-close');
   }
   await page.waitForSelector('.qo-card .rw-unit:not(:empty)');await page.waitForSelector('#rw-open');
   assert.match(await page.locator('#rw-open').innerText(),/Mis puntos\s*★ 8 pts/);
   await snap('catalog');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.click('#qo-privacy');assert.equal(await page.locator('#rw-open').isVisible(),false);
   assert.equal(await page.locator('#pth-points-badge').textContent(),'•••');
   await page.click('#qo-privacy');
   await page.evaluate(()=>showSection('dashboard'));
   await page.waitForSelector('#gestor-home > #pth-points-open');
   assert.equal(await page.locator('#dp-points-note').innerText(),'Te faltan 7 puntos para tu meta');
   await page.click('#dp-return');await page.waitForSelector('.qo-card');
   await page.evaluate(()=>{document.getElementById('sort-selector').value='pts_special';applySort()});
   assert.equal(await page.locator('.qo-card').count(),1);
   await page.evaluate(()=>{cart=[{...productosRaw[0],qty:2,precio_venta:100,comision_actual:5}];renderCart()});
   assert.match(await page.locator('#rw-estimate').textContent(),/Por enlace · 8 pts/);
   assert.match(await page.locator('#rw-estimate').textContent(),/manual suma 0/);
   await page.evaluate(()=>{cart=[];renderCart()});
   assert.equal(await page.locator('#rw-estimate').count(),0);
   await page.click('#rw-open');await page.waitForSelector('.rw-hero');
   assert.match(await page.locator('.rw').innerText(),/Faltan 5/);
   assert.equal((await page.locator('.rw').innerText()).includes('Luis'),!child);
   await snap('home');
   await page.waitForSelector('[data-rw=product]');
   await page.click('.rw-quarter summary');
   assert.match(await page.locator('.rw-quarter').innerText(),/Puesto 1/);
   await page.click('[data-tab=activity]');await page.click('[data-rw=next]');
   await page.waitForSelector('[data-rw=back]');
   assert.equal(await page.locator('.rw-grid article').count(),1);
   await page.selectOption('.rw-filter [name=screen]','disputes');await page.click('.rw-dispute summary');
   await page.fill('.rw-dispute [name=reference]','Ref. ABC');await page.fill('.rw-dispute [name=note]','Revisen puntos');
   await page.click('.rw-dispute [type=submit]');
   await page.waitForFunction(()=>document.querySelector('.rw [role=status]').textContent.includes('registrado'));
   assert.equal(calls.find(c=>c.op==='dispute').payload.reference,'Ref. ABC');
   await page.click('.rw [data-tab=prizes]');await page.click('.rw-body details summary');
   assert.match(await page.locator('.rw-body details').innerText(),/Cierra en 8 días/);
   assert.ok(await page.isDisabled('[data-rw=reserve][data-id=paused]'));
   await page.click('[data-rw=goal][data-id=demo]');
   await page.waitForSelector('[data-rw=goal][data-id=demo]:disabled');
   await page.click('[data-rw=reserve][data-id=demo]');await page.waitForFunction(()=>document.querySelector('.rw [role=status]').textContent.includes('registrado'));
   assert.equal(calls.find(c=>c.op==='reserve').payload.price,7);
   await page.click('.rw [data-tab=creative]');
   await page.fill('.rw [name=title]','Historia');
   await page.fill('.rw [name=proof]','https://example.org/demo');
   await page.click('.rw [type=submit]');
   await page.waitForFunction(()=>document.querySelector('.rw [role=status]').textContent.includes('registrado'));
   assert.equal(calls.find(c=>c.op==='submit').payload.consent,false);
   await page.click('.rw [data-tab=history]');await page.waitForSelector('.pth-points-ledger');
   await page.click('.pth-points-close');
   await page.evaluate(()=>showSection('dashboard'));
   await page.waitForFunction(()=>commissionAccount.ordersReady&&!commissionAccount.loading);
   const entry=page.locator('#gestor-home > #pth-points-open');
   await entry.waitFor({state:'visible'});
   assert.equal(await page.locator('#btn-dash-resumen').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#pth-points-open').count(),1);
   assert.match(await entry.innerText(),/Meta alcanzada/);
   assert.equal(await page.locator('#pth-points-badge').textContent(),'8');
   for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:800});
    const [money,points,profile,card,today]=await Promise.all(['#gestor-balance','#rw-open','#gestor-profile-open','#pth-points-open','#gestor-today-panel'].map(id=>page.locator(id).boundingBox()));
    assert.ok(money.x+money.width<=points.x&&points.x+points.width<=profile.x&&Math.abs(money.y-points.y)<4,'Mis puntos junto a Saldo');
    assert.ok(card.y+card.height<=today.y&&card.y+card.height<800&&card.x+card.width<=width,'Tarjeta visible antes de Atender hoy');
   }
   await page.setViewportSize({width:child?320:390,height:800});
   assert.equal(calls.filter(c=>c.payload.screen==='badge').length,1,'Reuse the header balance on the dashboard');
   await snap('dashboard');
   await entry.click();await page.waitForSelector('.rw-hero');await page.keyboard.press('Escape');
   await page.waitForFunction(()=>document.activeElement.id==='pth-points-open');
   await page.click('#btn-dash-rendimiento');
   await page.waitForSelector('#gr-points');
   await page.click('[data-sort=points]');await page.click('[data-days="7"]');
   assert.match(await page.locator('#gr-points').innerText(),/Ventas propias\s*4/);
   assert.equal(calls.filter(c=>c.payload.screen==='results').length,1);
   await page.evaluate(()=>{localStorage.removeItem('pth_session');window.dispatchEvent(new Event('pth:session-changed'));});
   assert.equal(await page.locator('#rw-open').count(),0);
   assert.equal(await page.locator('#pth-points-open').count(),0);
   assert.deepEqual(errors,[]);
   await page.close();console.log('OK',child?'subgestor':'gestor');
  }
 // Exercise administrative forms through the same dialog on the smallest screen.
 const admin=await browser.newPage({viewport:{width:320,height:720},isMobile:true,serviceWorkers:'block'});
 admin.setDefaultTimeout(4800);
 admin.on('dialog',d=>d.accept('Verificado'));
 await admin.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><div id="admin-master-nav"></div>'}));
 await admin.goto('https://fixture.invalid/');
 await admin.evaluate(()=>{
  const account={id:'admin-demo',rol:'admin',estado:'activo',nombre:'Demo'};
  localStorage.setItem('pth_secure_token','demo');
  localStorage.setItem('pth_session',JSON.stringify({data:account}));
  window.PTHAssets={load:async()=>{}};
  window.calls=[];
  window.PTHSecureData={pointsWallet:async body=>{
   calls.push(body);
   if(body.operation!=='rewards')return {data:{enabled:true,rows:[],accounts:[],beneficiary:account}};
   const cfg={revision:1,enabled:true,manual:false,settlement:true,team:false,visit_bonus:0,creative_bonus:10,creative_cap:2,conversion_bonus:0,prize_budget:25000};
   if(body.op!=='read')return {data:{ok:true}};
   if(body.payload.screen==='disputes')return {data:{rows:[{id:'ticket',owner:'gestor',nombre:'Gestor',subject:'sale',reference:'ABC',state:'open',note:'Revisar pedido',created_at:'2026-12-01'}]}};
   if(body.payload.screen==='review')return {data:{rows:[{id:'demo',nombre:'Gestor',title:'<img src=x onerror=alert()>',proof:'https://example.org',points:10,state:'pending'}]}};
   if(body.payload.screen==='deliveries')return {data:{rows:[{id:'gift',nombre:'Gestor',name:'Radio',points:20,state:'reserved',created_at:'2026-12-01'}]}};
   return {data:{cfg,forecast:{free:10,deficit:0,cash:3,held_cash:2,held_prizes:100},prizes:[],challenges:[],rows:[],today:'2026-12-23',issued:10,committed:0,budget_used:0,prize_cost:0,cash_paid:0,pending:1,reserved:1}};
  }};
 });
 for(const file of ['points-wallet','rewards'])await admin.addStyleTag({path:'css/'+file+'.css'});
 for(const file of ['rewards','points-wallet'])await admin.addScriptTag({path:'js/'+file+'.js'});
 await admin.click('#pth-points-admin-open');
 await admin.getByRole('button',{name:'Recompensas',exact:true}).click();
 await admin.click('.rw-forecast summary');
 await admin.locator('[data-scenario]').fill('50');assert.match(await admin.innerText('.rw-forecast output'),/4,50/);
 await admin.check('.rw [name=team]');
 await admin.click('form[data-form=settings] button');
 await admin.waitForFunction(()=>window.calls.find(c=>c.op==='settings'));
 const settings=await admin.evaluate(()=>window.calls.find(c=>c.op==='settings').payload);
 assert.equal(settings.team,true);assert.equal(settings.prize_budget,25000);
 await admin.click('.rw [data-tab=disputes]');
 await admin.click('.rw article summary');await admin.fill('.rw article [name=note]','Revisado sin cambios');
 await admin.click('.rw article [type=submit]');
 await admin.waitForFunction(()=>window.calls.find(c=>c.op==='answer'));
 await admin.click('.rw [data-tab=review]');
 await admin.waitForSelector('[data-rw=review]');
 assert.equal(await admin.locator('.rw img').count(),0);
 await admin.click('[data-rw=review][data-state=approved]');
 await admin.click('.rw [data-tab=deliveries]');await admin.click('[data-rw=exchange][data-state=ready]');
 await admin.waitForFunction(()=>window.calls.find(c=>c.op==='exchange'));
 assert.equal(await admin.evaluate(()=>window.calls.find(c=>c.op==='review').payload.state),'approved');
 assert.equal(await admin.evaluate(()=>document.querySelector('.rw').scrollWidth<=document.querySelector('.rw').clientWidth+1),true);
 console.log('OK administración');
 await admin.close();
 }finally{await browser.close();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
