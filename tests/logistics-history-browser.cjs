// Local-only storefront with verified synthetic admin sessions and the real secure-data handler.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const path=require('node:path'),fs=require('node:fs');
(async()=>{
 const fixture=await startFixture(),db=fixture.f.rows;
 const browser=await (process.env.PTH_WEBKIT?webkit.launch():chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined}));
 try{
  db.gestores[0].rol='admin';
  const order=(id,fecha,extra={})=>({id,fecha,cliente:'Cliente de prueba',telefono:'50000000',gestor:'Equipo demo',orden_dia:'D-'+id,producto:'Televisor',total:55,municipio:'Playa',proveedor:'B',estado:'Entregado',direccion:'Zona de prueba',...extra});
  db.pedidos=[
    ...Array.from({length:1000},(_,i)=>order('recent-'+i,'2026-10-01T15:00:00.000Z')),
    order('next','2026-07-05T04:00:00.000Z'),
    order('115','2026-07-05T03:59:59.999Z',{estado:'Cancelado',cliente:'Andrea de prueba',producto:'Lavadora',telefono:'51230000'}),
    order('114','2026-07-04T17:00:00.000Z',{estado:'Pendiente',municipio:'Centro Habana'}),
    order('113','2026-07-04T14:20:00.000Z',{municipio:'La Lisa'}),
    order('112','2026-07-04T11:00:00.000Z',{proveedor:'A',gestor:'Grupo de julio'}),
    order('111','2026-07-04T04:00:00.000Z',{telefono:null}),
    order('previous','2026-07-04T03:59:59.999Z',{comision_total:20,pago_gestor:'Pagado'}),
    order('old','2026-05-06T03:12:00.000Z',{orden_dia:'DEMO-4321',comision_total:7,pago_gestor:null}),
    order('older','2026-05-03T08:00:00.000Z',{orden_dia:'DEMO-4320',comision_total:6,pago_gestor:'Pendiente'}),
    order('void','2026-05-02T07:00:00.000Z',{comision_total:80,estado:'Cancelado'}),
  ];
  const context=await browser.newContext({viewport:{width:390,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Asia/Tokyo'});
  const p=await context.newPage(),errors=[],requests=[];
  let outage=false,defer,commissionOutage=false;
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==fixture.origin)return r.abort();
   const file=path.join(__dirname,'..',u.pathname);
   if(/^\/assets\/(fonts\/|icon-logo)/.test(u.pathname)&&fs.existsSync(file))return r.fulfill({path:file});
   if(u.pathname==='/functions/v1/secure-data'&&r.request().method()==='POST'){
    const q=r.request().postDataJSON();
    if(q.table==='pedidos'&&q.columns?.includes('pago_gestor')&&commissionOutage)
     return r.fulfill({json:{error:{message:'Synthetic failure'},data:null}});
    if(q.table==='pedidos'&&q.range&&q.columns==='*'){
     requests.push(q);
     if(defer){const current=defer;defer=null;await current}
     if(outage)return r.fulfill({json:{error:{message:'Synthetic failure'},data:null}});
    }
   }
   return r.continue();
  });
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());
  await p.addInitScript(({actor,token,until})=>{
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
   localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:true,data:{...actor,rol:'admin',password:'__session__'}}));
  },{actor:db.gestores[0],token:fixture.tokens.a,until:fixture.until});
  p.setDefaultTimeout(15000);
  const count=n=>p.waitForFunction(n=>document.getElementById('sum-count').innerText===String(n),n);
  const day=async value=>{await p.fill('#f-desde',value);await p.click('#logistics-day')};
  try{
   await p.goto(fixture.origin,{waitUntil:'domcontentloaded'});
   await count(1000);assert.match(await p.innerText('#logistics-period'),/1.000/);
   assert.equal(await p.evaluate(()=>typeof window.PTHStorefrontTools.renderAdminLogistica),'function');
   assert.equal(await p.evaluate(()=>{renderAdminLogistica(1);return logisticsPage}),1);
   await p.evaluate(()=>renderAdminLogistica(0));
   assert.equal(await p.locator('#list-admin-pedidos tr').count(),50);
   await p.click('#logistics-next');await count(1000);
   assert.match(await p.innerText('#list-admin-pedidos'),/recent-50/);
   await p.click('#logistics-prev');
   await p.click('#admin-commission-toggle');
   await p.selectOption('#admin-commission-seller','Equipo demo');
   assert.match(await p.innerText('#admin-commission-lines'),/DEMO-4321[\s\S]*7\.00/);
   assert.match(await p.innerText('#admin-commission-summary'),/13\.00/);
   assert.equal(await p.innerText('#m-stat-deuda'),'$13.00');
   if(process.env.PTH_STUDIO_TEST_OUTPUT){
    fs.mkdirSync(process.env.PTH_STUDIO_TEST_OUTPUT,{recursive:true});
    await p.locator('#admin-commission-detail').screenshot({path:path.join(process.env.PTH_STUDIO_TEST_OUTPUT,'desglose.png')});
   }
   await p.click('#admin-commission-toggle');
   commissionOutage=true;
   await p.evaluate(()=>loadAdminData());
   await p.waitForFunction(()=>document.querySelector('#admin-commission-toggle').textContent==='Reintentar');
   assert.equal(await p.innerText('#m-stat-deuda'),'—');
   assert.equal(await p.textContent('#admin-commission-lines'),'');
   commissionOutage=false;
   await p.click('#admin-commission-toggle');
   await p.waitForFunction(()=>document.querySelector('#m-stat-deuda').textContent==='$13.00');
   const search=value=>p.fill('#search-logistica',value);
   await search('  #demo-4321  ');await count(1);
   assert.match(await p.innerText('#list-admin-pedidos'),/DEMO-4321/);
   assert.deepEqual(requests.at(-1).filters,[{method:'ilike',column:'orden_dia',value:'DEMO-4321'}]);
   await search('4320');await count(1);
   await p.waitForFunction(()=>document.querySelector('#list-admin-pedidos').textContent.includes('DEMO-4320'));
   await search('');await count(1000);
   await p.click('#logistics-older');await count(1010);
   assert.match(await p.innerText('#list-admin-pedidos'),/DEMO-4321/);
   assert.equal(await p.locator('#list-admin-pedidos tr').count(),10);
   assert.ok(await p.isHidden('#logistics-older'));
   await p.click('[aria-label="Limpiar filtros"]');await count(1000);
   let unblock;
   defer=new Promise(resolve=>{unblock=resolve});
   await Promise.all([p.waitForRequest(req=>req.url().endsWith('/secure-data')&&req.postData()?.includes('DEMO-4321')),search('DEMO-4321')]);
   await search('');await count(1000);unblock();
   outage=true;await search('DEMO-4320');await p.waitForSelector('#logistics-retry');
   assert.ok(await p.isDisabled('#logistics-export'));outage=false;
   await p.click('#logistics-retry');await count(1);
   await search('');await count(1000);
   await day('2026-07-04');await count(5);
   assert.deepEqual(requests.at(-1).filters.map(f=>[f.method,f.value]),[['gte','2026-07-04T04:00:00.000Z'],['lt','2026-07-05T04:00:00.000Z']]);
   assert.equal(await p.evaluate(()=>recentAdminOrders.length),1000);
   assert.equal(await p.inputValue('#f-hasta'),'2026-07-04');
   const text=await p.innerText('#list-admin-pedidos');
   assert.match(text,/115/);assert.match(text,/111/);assert.doesNotMatch(text,/next|previous|recent/);
   assert.equal((text.match(/04\/07\/2026/g)||[]).length,5);
   if(process.env.PTH_STUDIO_TEST_OUTPUT){
    fs.mkdirSync(process.env.PTH_STUDIO_TEST_OUTPUT,{recursive:true});
    await p.locator('#logistics-types').evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-135,behavior:'instant'}));
    await p.screenshot({path:path.join(process.env.PTH_STUDIO_TEST_OUTPUT,'logistica-julio.png')});
   }
   await p.fill('#search-logistica','5123 0000');await count(1);
   await p.fill('#search-logistica','');await p.selectOption('#f-gestor','Grupo de julio');await count(1);
   await p.selectOption('#f-gestor','TODOS');await p.click('#filter-buttons-container button:last-child');await count(4);
   await p.click('#filter-buttons-container button:first-child');await count(5);
   await p.fill('#f-hasta','2026-07-03');await p.waitForFunction(()=>document.querySelector('#logistics-period').textContent.includes('inicial'));
   assert.ok(await p.isDisabled('#logistics-export'));
   outage=true;await p.click('#logistics-day');await p.waitForSelector('#logistics-retry');
   assert.ok(await p.isDisabled('#logistics-export'));outage=false;
   await p.click('#logistics-retry');await count(5);
   let release;
   defer=new Promise(resolve=>{release=resolve});
   await day('2026-07-03');await p.waitForTimeout(200);
   await day('2026-07-04');await count(5);release();await p.waitForTimeout(250);
   assert.equal(await p.innerText('#sum-count'),'5');
   await p.fill('#f-hasta','2026-10-02');await count(1006);
   assert.deepEqual(requests.slice(-3).map(q=>q.range[0]),[0,500,1000]);
   await p.click('[aria-label="Limpiar filtros"]');await count(1000);
   await p.evaluate(()=>window.PTHSecureData.clearSession());await count(0);
   assert.equal(await p.textContent('#admin-commission-lines'),'');
   assert.equal(await p.innerText('#m-stat-deuda'),'—');
   assert.equal(fixture.f.writes,0);assert.deepEqual(errors,[]);
   console.log('PASS admin date search, inclusive Cuba calendar, historical selectors, switch, failure, pagination, reset, logout');
  }catch(e){
   console.log('UI',await p.locator('#logistics-period').textContent(),await p.locator('#sum-count').textContent(),errors.slice(0,5),requests.length);throw e
  }
 }finally{await browser.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
