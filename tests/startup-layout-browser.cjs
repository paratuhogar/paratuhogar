// Shipped HTML/scripts/SDK; only loopback synthetic data and delayed resources.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const root=path.resolve(__dirname,'..');
async function scenario(run,{account=false,holdImages=false,expired=false,rejectSession=false}={}){
 const fixture=await startFixture();
 if(rejectSession)fixture.f.rows.pth_secure_sessions=[];
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||undefined});
 let release;const gate=new Promise(resolve=>{release=resolve;});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(holdImages&&req.resourceType()==='image')await gate;
   if(url.origin!==fixture.origin)return route.abort();
   if(account&&url.pathname==='/functions/v1/secure-data'&&req.postDataJSON()?.action==='session')await gate;
   if(url.pathname.startsWith('/assets/')){
    const file=path.resolve(root,'.'+url.pathname);
    assert.ok(file.startsWith(path.join(root,'assets')+path.sep));
    if(fs.existsSync(file))return route.fulfill({status:200,body:fs.readFileSync(file),contentType:file.endsWith('.woff2')?'font/woff2':file.endsWith('.avif')?'image/avif':'image/webp'});
   }
   return route.continue();
  });
  await context.addInitScript(({account,actor,token,until})=>{
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   for(const [key,value]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(key,value);
   if(account){
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   }
   window.layoutAudit=[];
   new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)layoutAudit.push({time:e.startTime,value:e.value});}).observe({type:'layout-shift',buffered:true});
  },{account,actor:fixture.actors.a,token:fixture.tokens.a,until:expired?Date.now()-1000:fixture.until});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
  await run({page,context,fixture,release});
  assert.deepEqual(errors,[]);assert.equal(fixture.f.writes,0,'layout work cannot submit orders or financial changes');
 }finally{release();await browser.close();await fixture.close();}
}
test('remembered seller has a stable, non-authorizing pending view during slow verification',async()=>{
 await scenario(async({page,fixture,release})=>{
  await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  // Let Chrome's 500ms recent-input exclusion expire while verification is held.
  await new Promise(resolve=>setTimeout(resolve,700));
  const before=await page.evaluate(()=>({publicHero:document.querySelector('.client-only-section').getClientRects().length>0,account:window.currentUserData?.nombre||null}));
  release();
  await page.waitForFunction(()=>window.currentUserData?.nombre==='Synthetic seller A'&&typeof productosRaw!=='undefined'&&productosRaw.length===2&&document.getElementById('tab-cat').getAttribute('aria-pressed')==='true');
  await new Promise(resolve=>setTimeout(resolve,700));
  const shifts=await page.evaluate(()=>layoutAudit),score=shifts.reduce((sum,entry)=>sum+entry.value,0);
  console.log('Slow remembered-account layout shift:',score.toFixed(4));
  assert.ok(score<=0.1,'slow session restoration must not cause the old ~0.85 visual jump');
  assert.equal(before.publicHero,false,'a remembered worker must not briefly see the customer homepage');
  assert.equal(before.account,null,'presentation must not adopt an unverified account');
  assert.equal(await page.locator('#pth-startup-pending').isVisible(),false);
  assert.equal(await page.evaluate(()=>PTHSecureData.token()),fixture.tokens.a);
 },{account:true});
});
test('slow optional seller controls leave the first product in place',async()=>{
 await scenario(async({page,context,fixture,release})=>{
  let send;
  const assets=new Promise(resolve=>{send=resolve});
  await context.route('**/gestor-order.*',async route=>{await assets;await route.continue()});
  try {
   await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
   release();
   const first=page.locator('#productos-container article').first();
   await first.waitFor({state:'visible',timeout:5000});
   const top=(await first.boundingBox()).y;
   await page.waitForTimeout(200);
   send();
   await page.locator('.qo-card').first().waitFor({state:'visible',timeout:4000});
   await page.waitForTimeout(300);
   const shift=await page.evaluate(()=>layoutAudit.reduce((sum,e)=>sum+e.value,0));
   assert.equal(await page.locator('#qc-match').isVisible(),false,'opening the catalogue does not insert a search example');
   assert.ok(shift<=0.1,'layout shift while waiting for quick order: '+shift);
   assert.ok(Math.abs(top-(await first.boundingBox()).y)<35,'the first product stays in place');
  } finally {send()}
 },{account:true});
});
test('public sections keep their initial order and position when slow images finish',async()=>{
 await scenario(async({page,fixture,release})=>{
  await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);
  await page.locator('#verified-social-proof-list').scrollIntoViewIfNeeded();
  const order=()=>page.evaluate(()=>[...document.querySelectorAll('.client-secondary-section:not(.client-final-cta)')].map(s=>s.querySelector('h2,h3').textContent));
  const before=await order();release();await page.waitForLoadState('load');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(await order(),before,'window.load must not reverse the visible sections');
  assert.deepEqual(before,['Opiniones que nos respaldan','Así trabajamos para ti']);
  assert.equal(await page.locator('#pth-startup-pending').isVisible(),false);
 },{holdImages:true});
});
test('an expired remembered session releases the loading frame and retains the login action',async()=>{
 await scenario(async({page,fixture,release})=>{
  release();await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  await page.locator('#login-overlay').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-pth-work-loading'));
  assert.equal(await page.locator('#pth-startup-pending').isVisible(),false);
  assert.equal(await page.evaluate(()=>PTHSecureData.token()),null);
  assert.match(await page.locator('#pth-session-login-notice').innerText(),/venció/);
 },{account:true,expired:true});
});
test('server rejection exposes a real retry without revealing a private panel or hiding the page',async()=>{
 await scenario(async({page,fixture,release})=>{
  await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});release();
  await page.locator('[data-catalog-retry]').waitFor({state:'visible'});
  assert.equal(await page.locator('#pth-startup-pending').isVisible(),false);
  assert.equal(await page.locator('#sec-admin-master').isVisible(),false);
  assert.equal(await page.evaluate(()=>PTHSecureData.token()),null);
 },{account:true,rejectSession:true});
});
test('a rejected optional dashboard render cannot block an already verified catalogue',async()=>{
 await scenario(async({page,fixture,release})=>{
  // Fault injection at the optional-report boundary; startup/session/catalogue stay real.
  const module=fs.readFileSync(path.join(root,'js/storefront-tools.min.js'),'utf8');
  const failed=module.replace('async function loadProDashboard(nombreGestor){',match=>match+'throw Error("Synthetic optional report failure");');
  assert.notEqual(failed,module,'fault injection must reach the optional dashboard entrypoint');
  fixture.publicAsset('/js/storefront-tools.min.js',failed);
  release();await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.currentUserData?.nombre==='Synthetic seller A'&&typeof productosRaw!=='undefined'&&productosRaw.length===2);
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-pth-work-loading'),null,{timeout:3000});
  await page.locator('#tab-cat').click();
  assert.equal(await page.locator('#productos-container').isVisible(),true);
  assert.equal(await page.evaluate(()=>PTHSecureData.token()),fixture.tokens.a);
 },{account:true});
});
test('customer header reserves its final height even on a delayed storefront download',async()=>{
 await scenario(async({page,context,fixture})=>{
  let resume;
  const paused=new Promise(resolve=>{resume=resolve;});
  await context.route('**/js/storefront.min.js*',async route=>{await paused;await route.continue();});
  try{
   await page.goto(fixture.origin,{waitUntil:'commit'});
   await page.locator('#productos-container').waitFor();
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(550);
   const top=async()=>page.locator('#productos-container').evaluate(el=>el.getBoundingClientRect().top);
   const before=await top();
   const t=await page.evaluate(()=>performance.now());
   resume();
   await page.locator('.sf-card').first().waitFor();
   await page.waitForTimeout(250);
   assert.equal(await top(),before,'the product grid must stay in place when the catalogue takes over');
   assert.ok(await top()<400,'show products before the home introduction');
   const shift=await page.evaluate(t=>layoutAudit.filter(e=>e.time>=t).reduce((sum,e)=>sum+e.value,0),t);
   assert.ok(shift<=0.1,'public layout shift '+shift);
  }finally{resume();}
 });
});

test('cold direct visit overlaps one anonymous catalogue read with core and reuses it',async()=>{
 await scenario(async({page,context,fixture})=>{
  let resume;
  const paused=new Promise(resolve=>{resume=resolve;});
  await context.route('**/js/storefront.min.js*',async route=>{await paused;await route.continue();});
  const reads=[];
  page.on('request',req=>{
   if(req.url().endsWith('/functions/v1/secure-data')&&req.postDataJSON()?.table==='productos')reads.push(req);
  });
  try{
   const [response]=await Promise.all([
    page.waitForResponse(r=>reads.includes(r.request()),{timeout:5000}),
    page.goto(fixture.origin,{waitUntil:'commit'})
   ]);
   assert.ok(response.ok());
   assert.equal(reads[0].headers().authorization,undefined);
   assert.equal(await page.locator('#productos-container article').count(),0);
   assert.equal(await page.evaluate(()=>localStorage.getItem('pth_catalogo_cache:public')),null);
   resume();
   await page.locator('.sf-card').first().waitFor();
   assert.equal(reads.length,1);
   assert.equal(await page.evaluate(()=>productosRaw.length),fixture.f.rows.productos.length);
   await page.reload();
   await page.locator('.sf-card').first().waitFor();
   assert.equal(reads.length,1,'a valid cached catalogue avoids another full read');
  }finally{resume();}
 });
});
