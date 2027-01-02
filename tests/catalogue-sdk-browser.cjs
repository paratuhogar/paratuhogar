// The real storefront with local assets, synthetic sessions and no external traffic.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');

async function run(t,engine,{failures=0,saved=false,child=false,alerts=false,timeout=false}){
 const f=await startFixture();
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.PTH_CHROMIUM}:{});
 t.after(async()=>{await browser.close();await f.close();});
 const actor=f.actors.a,errors=[],protectedReads=[],reports=[];
 if(child){
  actor.parent_id=f.actors.b.id;
  f.f.rows.precios_personalizados=[{gestor:f.actors.b.nombre,producto_id:'pB',visible_subgestor:false}];
 }
 const page=await browser.newPage({viewport:{width:360,height:800},serviceWorkers:'block'});
 page.setDefaultTimeout(6000);
 page.on('pageerror',e=>errors.push(e.message));
 let downloads=0,documents=0;
 await page.addInitScript(({actor,saved,token,until})=>{
  sessionStorage.setItem('pth_entry_logged','true');
  if(localStorage.getItem('pth_secure_token'))return;
  localStorage.setItem('sl_tutorial_completed_v1','true');
  localStorage.setItem('info_precios_v1','true');
  if(!saved)return;
  localStorage.setItem('pth_secure_token',token);
  localStorage.setItem('pth_secure_token_expires_at',String(until));
  localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,data:{...actor,password:'__session__'}}));
 },{actor,saved,token:f.tokens.a,until:f.until});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==f.origin)return route.abort();
  if(req.isNavigationRequest()&&req.frame()===page.mainFrame())documents++;
  if(url.pathname==='/js/vendor/supabase-2.57.4.js'&&++downloads<=failures){
   if(timeout&&downloads===2)return;
   return route.abort();
  }
  if(url.pathname==='/functions/v1/secure-data'){
   const body=req.postDataJSON();
   if(body.action==='feedback'&&body.operation==='create'){
    reports.push(body);
    return route.fulfill({json:{data:{id:body.id},error:null}});
   }
  }
  if(/^\/rest\/v1\/(productos|precios_personalizados|gestores|pedidos)$/.test(url.pathname))protectedReads.push(url.pathname);
  if(alerts&&url.pathname==='/js/storefront-support.min.js'){
   const response=await route.fetch();
   return route.fulfill({response,body:(await response.text())+'\nsupabaseClient.channel=()=>{throw Error("Radar offline")};'});
  }
  return route.continue();
 });
 await page.goto(f.origin,{waitUntil:'domcontentloaded'});
 if(!saved){
  await page.evaluate(async actor=>{
   document.getElementById('log-user').value=actor.nombre;
   document.getElementById('log-pass').value=actor.password;
   await processLogin();
  },actor);
 }
 const retry=page.locator('[data-catalog-retry]'),products=page.locator('#productos-container article');
 if(failures===2){
  await retry.waitFor({timeout:timeout?12000:6000});
  assert.equal(await products.count(),0);
  assert.equal(downloads,2);
  assert.equal(documents,1);
  assert.equal(await page.evaluate(()=>PTHSecureData.accountId()),actor.id);
  await page.waitForFunction(()=>PTHSecureData.accountId()!==null);
  await retry.click();
 }
 await products.first().waitFor();
 assert.equal(await products.count(),child?1:2);
 assert.equal(await retry.count(),0);
 assert.equal(downloads,failures+1);
 assert.equal(documents,failures===2?2:1);
 assert.equal(await page.evaluate(()=>PTHSecureData.accountId()),actor.id);
 assert.equal(await page.evaluate(()=>supabaseClient.__pthSecure),true);
 assert.deepEqual(protectedReads,[]);
 assert.deepEqual(errors,[]);
 assert.equal(reports.length,failures===2?1:0);
 if(reports.length){
  assert.match(reports[0].title,/Carga de Supabase en el catálogo/);
  assert.ok(!JSON.stringify(reports).includes(actor.nombre));
 }
 assert.equal(f.f.writes,0);
}
for(const engine of [chromium,webkit]){
 for(const saved of [false,true])for(const failures of [1,2]){
  test(engine.name()+' catalogue, saved='+saved+', failed downloads='+failures,t=>run(t,engine,{saved,failures}));
 }
}
test('ordinary login uses one SDK request',t=>run(t,chromium,{}));
test('retry respects the parent’s product visibility',t=>run(t,chromium,{saved:true,child:true,failures:1}));
test('an optional alert failure does not hide the catalogue',t=>run(t,chromium,{alerts:true}));
test('an unresponsive retry times out without a reload loop',t=>run(t,chromium,{saved:true,failures:2,timeout:true}));
