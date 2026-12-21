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
    order('previous','2026-07-04T03:59:59.999Z'),
  ];
  const context=await browser.newContext({viewport:{width:390,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Asia/Tokyo'});
  const p=await context.newPage(),errors=[],requests=[];
  let outage=false,defer;
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==fixture.origin)return r.abort();
   const file=path.join(__dirname,'..',u.pathname);
   if(/^\/assets\/(fonts\/|icon-logo)/.test(u.pathname)&&fs.existsSync(file))return r.fulfill({path:file});
   if(u.pathname==='/functions/v1/secure-data'&&r.request().method()==='POST'){
    const q=r.request().postDataJSON();
    if(q.table==='pedidos'&&q.range){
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
   assert.equal(fixture.f.writes,0);assert.deepEqual(errors,[]);
   console.log('PASS admin date search, inclusive Cuba calendar, historical selectors, switch, failure, pagination, reset, logout');
  }catch(e){
   console.log('UI',await p.locator('#logistics-period').textContent(),await p.locator('#sum-count').textContent(),errors.slice(0,5),requests.length);throw e
  }
 }finally{await browser.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
