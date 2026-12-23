// Local synthetic gateway. Never browse a live shop or submit orders.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const output=process.env.PTH_RESULT_SHOTS;
(async()=>{
 const f=await startFixture();
 const browser=await (process.env.PTH_WEBKIT?webkit:chromium).launch(process.env.PTH_WEBKIT?{}:{executablePath:process.env.PTH_CHROMIUM});
 if(output)fs.mkdirSync(output,{recursive:true});
 try{
  const actor=f.actors.a;
  actor.nombre='María';
  const fan='Ventilador de mesa', fridge='Refrigerador Royal', air='Aire acondicionado 1 T';
  f.f.rows.productos.forEach((p,i)=>Object.assign(p,{nombre:i?fridge:fan,comision:i?18:5,disponible:'SI'}));
  f.f.rows.productos.push({...f.f.rows.productos[0],id:'sold',nombre:air,disponible:'NO'});
  const history=[
    [fan,1,55,5],[fan,4,55,5],[fridge,5,370,18],[fan,6,55,5,'Pendiente'],
    [air,8,250,10],[air,9,250,10],[fan,15,55,5,'Cancelado'],
    ['2x '+fan+' [USD] + 1x '+fridge+' [USD]',16,480,28],[fan,45,55,5],
    ['Producto anterior',48,70,5],['<img src=x onerror=alert()>',60,34,5],
    [fan,19,100,10,'Rechazado']
  ];
  for(const child of [false,true]){
   actor.parent_id=child?f.actors.b.id:null;
   f.f.rows.pedidos=history.map(([producto,day,total,comision,estado='Entregado'],i)=>({
    id:'demo-'+i,gestor:child?f.actors.b.nombre:actor.nombre,subgestor_nombre:child?actor.nombre:null,
    subgestor_id:child?actor.id:null,cliente:i===1?'Laura':'Cliente de ejemplo',telefono:i<2?'55555555':'',
    fecha:new Date(Date.now()-day*86400000).toISOString(),producto,total,estado,comision_total:comision,
    comision_subgestor:2,pago_gestor:i===0?'Pagado':'Pendiente',pago_subgestor:'Pendiente',
    origen:i%2===0?'Enlace Compartido':'Manual (Panel)'}));
   if(!child)f.f.rows.pedidos[2].subgestor_nombre='Colaborador';
   f.f.rows.pedidos.push({id:'other',gestor:'Otro',cliente:'Otra cuenta',producto:'Equipo privado',estado:'Entregado',fecha:new Date().toISOString(),total:3000,comision_total:999});
   f.f.rows.pedidos_subgestores=[];
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',locale:'es-ES',timezoneId:'Asia/Tokyo'});
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.on('dialog',d=>{errors.push(d.message());d.dismiss()});
   page.setDefaultTimeout(6500);
   let histories=0,warranties=0;
   await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url()),path=u.pathname.slice(1);
    if(path.endsWith('secure-data')&&req.postDataJSON()?.table?.startsWith('pedidos')&&req.postDataJSON().columns==='*')histories++;
    if(u.origin!==f.origin)return route.abort();
    if(path==='rest/v1/casos_garantia'){
     warranties++;
     assert.equal(u.searchParams.get('gestor'),'eq.'+actor.nombre);
     assert.equal(u.searchParams.get('limit'),'20');
     return route.fulfill({json:[]});
    }
    if(/^(assets\/fonts\/|img_productos\/optimized\/|assets\/icon-logo)/.test(path)&&fs.existsSync(path))return route.fulfill({path});
    if(path.endsWith('secure-data')&&req.postDataJSON()?.name?.startsWith('mis_'))return route.fulfill({json:{data:[],error:null}});
    return route.continue();
   });
   await page.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    for(const k of ['info_precios_v1','sl_tutorial_completed_v1','pth_subgestor_onboarding_v1'])localStorage.setItem(k,'true');
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   },{actor,token:f.tokens.a,until:f.until});
   const reads=()=>f.requests.filter(r=>['pedidos','pedidos_subgestores'].includes(r.table)).length;

   await page.goto(f.origin+'/');
   await page.locator('.qo-card').first().waitFor();
   await page.evaluate(()=>showSection('dashboard'));
   await page.waitForSelector('#sec-dashboard[data-panel=resumen]');
   await page.waitForFunction(()=>commissionAccount.ordersReady&&!commissionAccount.loading);
   assert.equal(await page.evaluate(()=>!!window.PTHResults),false);
   if(!child)f.failAsset('/js/gestor-results.js');
   await page.click('#btn-dash-rendimiento');
   if(!child){
    await page.locator('#gestor-results button').waitFor();
    f.failAsset('/js/gestor-results.js',null);
    await page.click('#gestor-results button');
   }
   await page.waitForSelector('#gr-sort');
   const read=selector=>page.locator(selector).innerText();
   const first=()=>read('.gr-product:first-child h4');
   assert.equal(await first(),fan);
   assert.equal(await read('#gr-pick .gr-lead:first-child h3'),fan);
   assert.equal(await read('#gestor-kpi-active'),'1');
   assert.equal(await read('.gr-kpis>div:nth-child(2) strong'),child?'$12.00':'$76.00');
   assert.match(await read('#gr-products'),child?/\$2\.00 en 1 entrega/:/\$28\.00 en 1 entrega/);
   assert.doesNotMatch(await read('#gestor-results'),/Otra cuenta|Equipo privado/);
   if(child)assert.doesNotMatch(await read('#gr-products'),/\$18\.00/);
   const loaded=reads();
   assert.equal(histories,child?2:1);

   for(const width of [390,320,768,1280]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(dark=>document.documentElement.classList.toggle('dark',dark),width===320||child);
    await page.evaluate(()=>document.fonts.ready);
    const root=page.locator('#sub-dash-rendimiento');
    assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1),width+'px overflow');
    if(output&&!child){
     await root.screenshot({path:output+'/resultados-'+width+'.png',animations:'disabled'});
     if(width===1280)await page.locator('#gr-pick').screenshot({path:output+'/que-vender.png',animations:'disabled'});
    }
   }
   if(child)assert.equal(await page.locator('#gr-team').count(),0);
   else{
    assert.match(await read('#gr-pick .gr-lead:last-child'),/Refrigerador Royal/);
    await page.click('[data-scope=own]');
    assert.equal(await read('.gr-kpis>div:nth-child(2) strong'),'$58.00');
    await page.click('[data-scope=all]');
   }
   await page.click('[data-sort=commission]');
   if(!child)assert.equal(await first(),air);
   await page.click('#gr-available');
   if(!child)assert.equal(await first(),fridge);
   assert.doesNotMatch(await read('#gr-rows'),/Agotado/);
   await page.fill('#gr-search','Róyal');
   assert.equal(await first(),fridge);
   await page.click('#gr-rows [data-focus-product]');
   assert.equal(await page.locator('.gr-order').count(),2);
   await page.click('[data-action=reset]');
   await page.click('[data-days="7"]');
   assert.equal(await read('.gr-kpis>div:nth-child(3) strong'),'3');
   await page.click('[data-metric=commission]');
   await page.click('[data-bin="0"]');
   assert.match(await read('#gr-bin'),/\$/);
   await page.click('[data-days="0"]');
   await page.fill('#gr-search','');
   await page.uncheck('#gr-available');
   assert.match(await read('#gr-rows'),/onerror/);
   assert.equal(await page.locator('#gr-rows img').count(),0);
   await page.click('[data-order-page="1"]');
   assert.equal(await page.locator('.gr-order').count(),4);
   await page.click('[data-order-page="0"]');
   assert.equal(await page.locator('.gr-order').count(),6);
   assert.equal(warranties,0);
   await page.click('#gr-warranties summary');
   await page.waitForFunction(()=>document.getElementById('gestor-warranty-list').textContent.includes('No tienes casos'));
   assert.equal(warranties,1);
   assert.equal(loaded,reads());
   await page.locator('#gr-pick [data-view]').first().click();
   await page.waitForFunction(()=>selectedProduct?.nombre==='Ventilador de mesa');
   await page.evaluate(()=>{myOrdersData=[];renderGestorPerformance()});
   await page.waitForFunction(()=>document.getElementById('gr-pick')?.textContent.includes('Aún no hay pedidos'));
   await page.evaluate(()=>setCommissionAccount(null));
   assert.equal(await page.locator('#gestor-results').textContent(),'');
   assert.deepEqual(errors,[]);
   console.log('OK',child?'subgestor':'gestor','· solicitudes de historial completo',histories,'· cero lecturas al filtrar');
   await page.close();
  }
 }finally{await browser.close();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
