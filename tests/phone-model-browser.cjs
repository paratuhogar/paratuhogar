const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
  for(const model of ['SM-A135F','']){
   const page=await browser.newPage({viewport:{width:360,height:720},userAgent:model?'Mozilla/5.0 (Linux; Android 10; K) Mobile':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Mobile'});
   page.setDefaultTimeout(3500);
   const writes=[];
   await page.route('**/*',route=>{
    const req=route.request();
    if(req.method()==='POST'){
     const body=req.postDataJSON();
     if(body.action==='session')return route.fulfill({json:{data:{profile:{id:'g',rol:'gestor',estado:'activo',nombre:'Ana'},expiresAt:'2099-01-01'}}});
     writes.push(body);
     return route.fulfill({json:!model&&writes.length===1?{error:{message:'offline'}}:{data:true}});
    }
    if(req.url().endsWith('/delay.js'))return setTimeout(()=>route.fulfill({contentType:'text/javascript',body:'void 0;'}),180);
    if(req.url().includes('/js/'))return route.fulfill({path:new URL(req.url()).pathname.slice(1),contentType:'text/javascript'});
    return route.fulfill({contentType:'text/html',body:'<script src="/js/secure-data.js"></script><script>PTHSecureData.restore()</script><script src="/delay.js"></script><div id="gestor-home"></div>'});
   });
   await page.addInitScript(value=>{
    localStorage.setItem('pth_secure_token','a'.repeat(64));
    Object.defineProperty(navigator,'userAgentData',{value:{getHighEntropyValues:async()=>({model:value})}});
   },model);
   await page.goto('https://example.test/');
   await page.evaluate(()=>PTHSecureData.restore());
   if(!model){
    await page.fill('input','iPhone 13');
    await page.getByRole('button',{name:'Guardar',exact:true}).click();
    await page.waitForSelector('text=No se pudo guardar');
    await page.getByRole('button',{name:'Guardar',exact:true}).click();
   }
   await page.waitForFunction(()=>localStorage.getItem('pth-phone-v1:g')==='saved');
   assert.deepEqual(writes.at(-1),{action:'phone_model',model:model||'iPhone 13',source:model?'auto':'manual'});
   await page.reload();
   await page.evaluate(()=>PTHSecureData.restore());
   assert.equal(await page.locator('form').count(),0);
   assert.equal(writes.length,model?1:2);
   if(!model){
    await page.evaluate(()=>localStorage.removeItem('pth-phone-v1:g'));
    await page.reload();
    await page.evaluate(()=>PTHSecureData.restore());
    await page.click('text=Ahora no');
    assert.ok(await page.evaluate(()=>Number(localStorage.getItem('pth-phone-v1:g'))>Date.now()));
   }
  }
  const {startFixture}=require('./fixtures/offline-normal-http.cjs');
  const fixture=await startFixture();
  try {
   const {origin,tokens,until,actors:{a}}=fixture;
   const page=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Mobile',serviceWorkers:'block'});
   page.setDefaultTimeout(8000);
   await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   await page.addInitScript(({a,token,until})=>{
    localStorage.setItem('pth_secure_token',token);
    localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:a.nombre,isAdmin:false,data:{...a,password:'__session__'}}));
    sessionStorage.setItem('pth_intro_vista','true');
    sessionStorage.setItem('pth_entry_logged','true');
   },{a,token:tokens.a,until});
   await page.goto(origin);
   await page.waitForFunction(()=>window.PTHShop?.ready&&window.currentUserData?.id&&typeof productosRaw!=='undefined'&&productosRaw.length);
   await page.evaluate(()=>showSection('dashboard'));
   await page.waitForSelector('#sec-dashboard[data-panel=resumen] #pth-phone-model');
   assert.ok(await page.locator('#pth-phone-model').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
   await page.evaluate(()=>PTHSecureData.clearSession());
   assert.equal(await page.locator('#pth-phone-model').count(),0);
  } finally {await fixture.close();}
 }finally{await browser.close();}
})();
