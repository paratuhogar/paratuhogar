// Isolated opt-in and passive conversion test, including an unavailable reporting service.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {createHash}=require('node:crypto');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM});
 try{
  for(const scenario of ['ordinary','internal','denied','consent','outage','sala','salaDenied']){
   const page=await browser.newPage(),events=[],errors=[],files=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(s=>{
    if(s!=='consent')localStorage.setItem('pth_analytics_consent',['denied','salaDenied'].includes(s)?'denied':'granted');
    if(s==='internal')localStorage.setItem('pth_session',JSON.stringify({data:{rol:'gestor'}}));
    window.checkout=window.original=async()=>42;
   },scenario);
   await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url());files.push(url.pathname);
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<meta charset=utf-8><main><div id="sec-catalogo"></div></main><script defer src="/js/google-measurement.js"></script>'});
    if(['/js/google-measurement.js','/js/studio-visit.js'].includes(url.pathname))return route.fulfill({path:path.join(__dirname,'..',url.pathname)});
    if(url.pathname.endsWith('/studio-insights')){
     events.push(req.postDataJSON());return scenario==='outage'?route.abort():route.fulfill({json:{}});
    }
    return route.abort();
   });
   await page.goto('https://paratuhogar.org/?ref=synthetic'+(scenario==='ordinary'?'':'&ms=abc1234')+(scenario.startsWith('sala')?'&sala=43':''));
   if(scenario==='consent'){
    assert.equal(events.length,0);await page.getByText('Aceptar estadísticas',{exact:true}).click({timeout:2500});
   }
   await page.waitForTimeout(350);
   if(['ordinary','denied','salaDenied','internal'].includes(scenario)){
    assert.equal(events.length,0);assert.equal(files.includes('/js/studio-visit.js'),false);await page.close();continue;
   }
   assert.equal(events.length,1,scenario);assert.equal(events[0].slug,'abc1234');
   if(scenario==='sala'){
    assert.deepEqual(events[0].steps,[]);
    await page.evaluate(()=>['abrir','abrir','comparar','carrito','enlace'].forEach(name=>PTHAnalytics.event('sala_'+name)));
    await page.waitForTimeout(1450);
    assert.equal(events.length,2);
    assert.deepEqual(events[1].steps,['abrir','comparar','carrito']);
    await page.evaluate(()=>{PTHAnalytics.event('sala_foto');PTHAnalytics.consent(false)});
    await page.waitForTimeout(1350);
    assert.equal(events.length,2);assert.deepEqual(errors,[]);await page.close();continue;
   }
   await page.evaluate(()=>{
    localStorage.setItem('pth_checkout_confirmations_v1',JSON.stringify([{owner:'visitor',phone:'private',receipts:[{reference:'REF-500'}],savedAt:Date.now()}]));
    const panel=document.createElement('aside');panel.id='pth-checkout-confirmations';document.querySelector('main').append(panel);
   });
   await page.waitForTimeout(200);
   assert.equal(events.length,2);assert.doesNotMatch(JSON.stringify(events),/private|REF-500|synthetic/);
   assert.deepEqual(events[1].proofs,[createHash('sha256').update(events[0].visit+':REF-500').digest('hex')]);
   assert.ok(await page.evaluate(()=>window.checkout===window.original));
   await page.evaluate(()=>{PTHAnalytics.consent(false);document.querySelector('aside').replaceChildren('new');});
   await page.waitForTimeout(120);assert.equal(events.length,2);assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS opt-in, internal accounts, standard visits, anonymous conversion, revocation and reporting outage.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
