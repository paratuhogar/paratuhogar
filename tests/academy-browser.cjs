// Synthetic session and catalogue. External requests are never forwarded.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const out=process.env.PTH_ACADEMY_SHOTS;
(async()=>{
 const f=await startFixture({route(req,res,url){
   if(!['/guias/gestores.json','/guias/guia-gestores.pdf'].includes(url.pathname))return false;
   const pdf=url.pathname.endsWith('.pdf'),bytes=fs.readFileSync(url.pathname.slice(1));
   res.writeHead(200,{'Content-Type':pdf?'application/pdf':'application/json','Content-Length':bytes.length});
   res.end(req.method==='HEAD'?undefined:bytes);return true;
 }});
 const browser=await(process.env.PTH_WEBKIT?webkit:chromium).launch(process.env.PTH_WEBKIT?{}:{executablePath:process.env.PTH_CHROMIUM});
 if(out)fs.mkdirSync(out,{recursive:true});
 try{
  for(const width of [390,320,768,1280]){
   const sub=width===320;
   const actor=f.actors.a;
   actor.parent_id=sub?f.actors.b.id:null;
   const context=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,colorScheme:sub?'dark':'light',serviceWorkers:'block'});
   const page=await context.newPage(),errors=[],requests=[];
   page.setDefaultTimeout(7000);
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.on('dialog',async d=>{console.log(d.message());await d.dismiss()});
   await page.route('**/*',r=>{
    const u=new URL(r.request().url()),path=u.pathname.slice(1);
    if(/^(guias\/|js\/academy)/.test(path))requests.push(path);
    if(u.origin!==f.origin)return r.abort();
    if(/^(assets\/fonts\/|img_productos\/optimized\/|assets\/icon-logo)/.test(path)&&fs.existsSync(path))return r.fulfill({path});
    return r.continue();
   });
   await page.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    for(const k of ['info_precios_v1','sl_tutorial_completed_v1','pth_subgestor_onboarding_v1'])localStorage.setItem(k,'true');
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
    window.open=(...a)=>window.accidental=a;
   },{actor,token:f.tokens.a,until:f.until});
   await page.goto(f.origin+'/');
   await page.locator('.qo-card').first().waitFor();
   const a=page.locator('#pth-academy'),inside=s=>a.locator(s),click=s=>inside(s).first().click();
   const snap=async name=>{
    assert.ok(await inside('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+' overflows '+width);
    if(out){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:out+'/'+name+'-'+width+'.png',animations:'disabled'})}
   };
   async function enter(){
    await page.click('#qo-more');
    await page.click('#qo-sheet [data-academy-open]');
    await inside('dialog[open]').waitFor();
   }
   assert.deepEqual(requests,[]);
   await enter();
   await snap('Academia');
   const revision=JSON.parse(fs.readFileSync('guias/gestores.json')).revision;
   await inside('#download a').waitFor({state:'attached'});
   assert.equal(await inside('#download a').getAttribute('href'),'/guias/guia-gestores.pdf?v='+revision);
   if(width===390){
    const [file]=await Promise.all([page.waitForEvent('download'),click('#download a')]);
    assert.ok(fs.readFileSync(await file.path()).equals(fs.readFileSync('guias/guia-gestores.pdf')));
    await inside('dialog').evaluate(el=>el.scrollTop=0);
   }
   assert.equal(await inside('[data-guide=servicios]').count(),sub?0:1);
   assert.equal(await inside('[data-guide=equipo]').count(),sub?0:1);
   await inside('input').fill('mensajeria');
   assert.ok(await inside('[data-guide=entrega]').count());
   await inside('input').fill('palabraInexistente');
   await click('[data-action=reset]');
   await click('[data-guide=buscar]');
   await snap('Guia');
   await click('[data-action=show]');
   await inside('.ring').waitFor();await snap('Recorrido');
   await page.keyboard.press('Escape');
   await click('[data-action=home]');
   await click('[data-guide=pedido]');
   await click('[data-action=next]');
   await click('[data-action=exit]');
   await enter();
   await click('.hero [data-guide=pedido]');
   assert.equal(await inside('.exercise h2').innerText(),'Ver pedido');
   for(let i=0;i<4;i++)await click('[data-action=next]');
   await click('[data-action=review]');
   assert.match(await inside('article [role=status]').innerText(),/dos unidades/);
   await click('[data-action=plus]');
   await snap('Simulacion');
   await click('[data-action=review]');
   await click('[data-action=subtotal]');
   assert.match(await inside('article [role=status]').innerText(),/entrega/);
   await click('[data-action=check]');
   await click('[data-answer=no]');
   assert.ok(await inside('[aria-invalid]').count());
   await snap('Practica');
   await click('[data-answer=yes]');
   await click('[data-action=home]');
   assert.match(await inside('.progress').innerText(),/^1 de/);
   await click('[data-action=exit]');
   assert.equal(await page.evaluate(()=>cart.length),0);
   assert.equal(await page.evaluate(()=>window.accidental),undefined);
   assert.equal(f.f.writes,0);
   await page.evaluate(()=>showSection('dashboard'));
   await page.click('#dp-academy');await inside('dialog[open]').waitFor();
   assert.match(await inside('.progress').innerText(),/^1 de/);
   await click('[data-action=exit]');
   await page.click('#btn-dash-mas');
   await page.evaluate(()=>{
    const b=document.createElement('button');b.textContent='Mi nueva herramienta';b.id='new-feature';b.dataset.academyHelp='Entra para hacer una prueba.';document.querySelector('#dp-extras').append(b);
    document.querySelector('#btn-dash-pedidos').textContent='Mis solicitudes';
   });
   await page.click('#dp-learn');
   await click('[data-guide=acceso-new-feature]');await click('[data-action=next]');
   assert.match(await inside('.exercise').innerText(),/hacer una prueba/);
   await click('[data-action=home]');await click('[data-guide=historial]');
   assert.equal(await inside('.exercise h2').innerText(),'Mis solicitudes');
   await page.evaluate(()=>window.dispatchEvent(new Event('pth:session-changed')));
   await a.waitFor({state:'detached'});
   assert.deepEqual(errors,[]);
   console.log('PASS',width,browser.browserType().name(),sub?'subgestor':'gestor');
   await context.close();
  }
 }finally{await browser.close();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
