// Synthetic session and catalogue. External requests are never forwarded.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const out=process.env.PTH_ACADEMY_SHOTS;
(async()=>{
 const videos=[];
 const f=await startFixture({route(req,res,url){
   if(url.pathname==='/assets/posventa/una-venta.mp4'||/^\/assets\/academia\/[a-z]+\.mp4$/.test(url.pathname)){
    videos.push(url.pathname);
    const b=fs.readFileSync(url.pathname.slice(1));
    const match=/bytes=(\d+)-(\d*)/.exec(req.headers.range||'');
    if(match){
     const first=Number(match[1]),last=Math.min(Number(match[2]||b.length-1),b.length-1);
     res.writeHead(206,{'Content-Type':'video/mp4','Content-Length':last-first+1,'Content-Range':'bytes '+first+'-'+last+'/'+b.length,'Accept-Ranges':'bytes'});
     res.end(b.subarray(first,last+1));return true;
    }
    res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':b.length,'Accept-Ranges':'bytes'});res.end(b);return true;
   }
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
   actor.nombre='Gestor de prueba';
   for(const order of f.f.rows.pedidos)if(order.id==='own-a')order.gestor=actor.nombre;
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
   if(width===768){
    await page.evaluate(()=>PTHWelcome.open());
    await page.click('#pth-welcome-practice');
    await inside('.stage').first().waitFor();
    assert.equal(await inside('.study h1').innerText(),'Tu primera venta');
    await click('header [data-action=home]');
   }else await enter();
   await snap('Academia');
   if(width===390){
    assert.equal(videos.length,0);
    await click('[data-action=ask]');
    await inside('form input').fill('¿Cómo cobro mis comisiones?');
    await click('form button');await inside('#response [data-guide=comisiones]').waitFor();
    await snap('Asistente');
    await click('[data-action=home]');
    await click('[data-filter="Vídeos"]');
    assert.equal(await inside('[data-video]').count(),26);assert.equal(videos.length,0);
    assert.equal(await inside('[data-action=aftercare-film]').count(),1);
    await click('[data-video="pedido"]');
    await inside('video').waitFor({state:'attached'});
    await inside('video').evaluate(v=>new Promise((resolve,reject)=>{
     setTimeout(()=>reject(Error('timeout '+v.networkState+' '+v.readyState)),6000);
     if(v.readyState>=2)return resolve();
     if(v.error)return reject(Error(v.error.message));
     v.addEventListener('loadeddata',()=>resolve(),{once:true});
     v.addEventListener('error',()=>reject(Error(v.error.message)),{once:true});
    }));
    await inside('.tap').waitFor();await snap('Video');
    await click('.tap');assert.match(await inside('.instruction p').innerText(),/^2 \/ 3/);
    await click('[data-rewind]');await click('[data-play]');await click('[data-play]');
    await click('header [data-action=return]');await click('[data-action=home]');
    await click('[data-filter=Todas]');
    assert.deepEqual([...new Set(videos)],['/assets/academia/pedido.mp4']);
    await click('[data-filter=Novedades]');
    await inside('[data-action=aftercare-film]').waitFor();
    assert.ok(!videos.some(url=>url.includes('posventa')));
    await click('[data-action=aftercare-film]');
    const video=page.locator('.pth-film video');
    await video.waitFor();
    await page.waitForFunction(()=>document.querySelector('.pth-film video')?.readyState>=2);
    assert.equal(await video.evaluate(v=>Math.round(v.duration)),45);
    const share=await page.locator('.pth-film a[target]').getAttribute('href');
    assert.ok(decodeURIComponent(share).endsWith('https://paratuhogar.org/assets/posventa/una-venta.mp4'));
    await page.locator('.pth-film .pf-close').click();
    await video.waitFor({state:'detached'});
    await click('[data-filter=Todas]');
   }
   if(width===320||width===390||width===1280){
    await click('[data-action=route]');await snap('Ruta');
    assert.equal(await inside('.stage .row').count(),9);
    await click('[data-action=home]');
    await click('[data-action=problems]');
    assert.equal(await inside('.issues [data-guide=equipo]').count(),sub?0:1);
    await inside('.search input').fill('duplicados');
    await snap('Soluciones');
    await click('.issues [data-guide=pedido]');await inside('.tip').waitFor();
    assert.match(await inside('.tip').innerText(),/Paso 5 de 5/);
    await click('[data-action=return]');await click('[data-action=problems]');
    await click('[data-action=home]');
   }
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
   await click('[data-guide=comisiones]');
   await click('[data-action=show]');
   for(const selector of ['#gestor-balance','#commission-overview','#commission-request-button','#commission-filters']){
    await inside('.ring').waitFor();
    const box=await page.locator(selector).boundingBox(),ring=await inside('.ring').boundingBox();
    assert.ok(box&&ring&&Math.abs(Math.max(4,box.y-4)-ring.y)<4,JSON.stringify({selector,box,ring}));
    if(selector==='#commission-overview')await snap('Comisiones');
    if(selector!=='#commission-filters')await click('.tip [data-action=next]');
   }
   await click('[data-action=prev]');await inside('.ring').waitFor();
   assert.equal(await page.locator('#commission-request-modal').isVisible(),false);
   await click('[data-action=return]');await click('[data-action=home]');
   assert.equal(await page.locator('#sec-dashboard').isVisible(),false);
   await click('[data-guide=cliente]');await click('[data-action=show]');
   await inside('.tip').waitFor();await click('.tip .controls [data-action=next]');
   await inside('.ring').waitFor();await snap('Orden-cliente');
   await page.locator('[data-practice-shop] #sort-selector-public').waitFor();
   await click('.ring');await inside('.ring').waitFor();
   await page.locator('[data-practice-shop] [data-shop=add]').waitFor();
   await click('.ring');await inside('.ring').waitFor();
   await page.locator('[data-practice-shop] .sf-primary').waitFor();
   await click('[data-action=return]');await click('[data-action=home]');
   await click('[data-guide=studio]');await click('.steps [data-step="1"]');await click('[data-action=show]');
   await inside('.demo .target').waitFor();await snap('Ejemplo');
   await click('[data-action=return]');await click('[data-action=home]');
   await click('[data-guide=pedido]');
   await click('.steps [data-step="0"]');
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
   await click('.controls [data-action=home]');
   assert.match(await inside('.progress').innerText(),/^1 de/);
   await click('[data-action=exit]');
   assert.equal(await page.evaluate(()=>cart.length),0);
   assert.equal(await page.evaluate(()=>window.accidental),undefined);
   assert.equal(f.f.writes,0);
   if(process.env.PTH_FULL_ACADEMY&&width===390){
    await enter();
    const guides=await inside('#guides button').evaluateAll(rows=>rows.map(b=>b.dataset.guide).filter(id=>!id.startsWith('acceso-')));
    let real=0,demo=0;
    for(const id of guides){
     await click('#guides [data-guide="'+id+'"]');
     const n=await inside('.steps button').count();
     await click('.steps [data-step="0"]');await click('[data-action=show]');
     for(let i=0;i<n;i++){
      await inside('.tip').waitFor();
      assert.equal(await inside('.tip>div:first-child small').first().innerText(),'Paso '+(i+1)+' de '+n,id);
      if(id==='resultados')assert.equal(await inside('.ring').count(),1,'Resultados '+i);
      if(await inside('.ring').count()){
       if([['cotizar',2],['entrega',2],['historial',2],['oferta',2],['pedido',2],['difusion',3],['comparar',3]].some(([key,index])=>key===id&&index===i))await snap('Puntero-'+id);
       real++;
      }else{assert.equal(await inside('.demo .target').count(),1);demo++;console.log('Demo',id,i)}
      if(i+1<n)await click('.tip .controls [data-action=next]');
     }
     await click('[data-action=return]');await click('[data-action=home]');
    }
    console.log('PASS recorridos',guides.length,real,'live',demo,'demo');
    assert.ok(real>=69);
    assert.equal(await page.locator('[data-practice-shop],#qc-dialog[open],#sales-composer-modal:not(.hidden),dialog.sh[open],#qo-menu[open],#qo-sheet[open],#qo-delivery[open],.dp-options:not([hidden])').count(),0);
    assert.equal(await page.evaluate(()=>cart.length),0);
    assert.equal(await page.evaluate(()=>window.accidental),undefined);
    assert.equal(f.f.writes,0);await click('[data-action=exit]');
   }
   if(width===390||width===320||width===1280){
    await enter();
    const {lessons}=await import('../js/academy-lessons.mjs');
    const expected=await inside('#guides [data-guide]').evaluateAll(rows=>rows.filter(b=>!b.dataset.guide.startsWith('acceso-')).length);
    const allowed=await inside('#guides [data-guide]').evaluateAll(rows=>rows.map(b=>b.dataset.guide));
    async function takeExam(fail){
     await click('[data-action=start-exam]');
     const seen=new Set();
     for(let i=0;i<expected;i++){
      const title=await inside('.study h1').innerText();
      const lesson=lessons.find(g=>g.quiz[0]===title);
      assert.ok(lesson&&allowed.includes(lesson.id),title);
      assert.ok(!seen.has(lesson.id));seen.add(lesson.id);
      assert.ok(await inside('[data-action=confirm-choice]').isDisabled());
      const option=lesson.quiz[fail?2:1];
      const button=inside('[data-choice]').filter({hasText:option}).first();
      assert.ok(await button.count(),option);
      await button.click();
      if(i===0&&!fail)await snap('Examen');
      await click('[data-action=confirm-choice]');
     }
     await inside('[data-action=start-exam]').waitFor();
    }
    await click('[data-action=exam]');
    if(width===390){
     await takeExam(true);
     assert.match(await inside('.ready h2').innerText(),/^0 %/);
     assert.equal(await inside('[data-action=certificate]').count(),0);
     await click('[data-action=home]');await click('[data-action=picks]');
     assert.match(await inside('.study').innerText(),/Repasa esta pregunta/);
     await snap('Para-ti');await click('[data-action=home]');await click('[data-action=exam]');
    }
    await takeExam(false);
    assert.match(await inside('.ready h2').innerText(),/^100 %/);
    await click('[data-action=exit]');await enter();await click('[data-action=exam]');
    await click('[data-action=certificate]');
    await inside('.diploma canvas').waitFor();
    await inside('[data-action=save-certificate]:enabled').waitFor();await snap('Certificado');
    const [cert]=await Promise.all([page.waitForEvent('download'),click('[data-action=save-certificate]')]);
    const pdf=fs.readFileSync(await cert.path());
    assert.equal(pdf.toString('ascii',0,5),'%PDF-');
    assert.ok(pdf.includes('%%EOF')&&pdf.includes('xref'));
    if(out)fs.writeFileSync(out+'/Certificado-'+width+'.pdf',pdf);
    await click('[data-action=exit]');
    assert.equal(f.f.writes,0);
    if(width===390){
     await enter();await click('[data-action=route]');
     for(let i=0;i<8;i++){
      await click('.study>.primary');
      const last=await inside('.steps button').count()-1;
      await click('.steps button[data-step="'+last+'"]');
      await click('[data-action=next]');await click('[data-answer=yes]');
      await click('header [data-action=route]');
     }
     assert.match(await inside('.study').innerText(),/Ruta completada/);
     await snap('Ruta-completa');
     await click('[data-action=exit]');
    }
   }
   if(width===390||sub){
    const progress=()=>page.evaluate(()=>localStorage.getItem('pth_academy_v1:'+currentUserData.id));
    const prior=await progress();
    await page.fill('#search-bar','nadaenventaxyzz');
    await page.click('#qo-results [data-guide-tip=buscar]');
    await inside('.exercise').waitFor();assert.equal(await inside('.exercise h2').innerText(),'Filtros');
    await click('[data-action=exit]');
    assert.equal(await page.inputValue('#search-bar'),'nadaenventaxyzz');
    await page.fill('#search-bar','');
    await page.locator('#qo-results [data-guide-tip]').waitFor({state:'detached'});
    await page.locator('.qo-card [data-qa=add]').first().click();
    await page.click('#qo-summary [data-review]');
    await page.fill('#check-nombre','Prueba local');
    await page.fill('#check-tel','123');
    await page.click('#sf-next');
    const tip=page.locator('#sf-error-check-tel [data-guide-tip=pedido]');
    await tip.waitFor();
    if(out)await page.screenshot({path:out+'/Error-pedido-'+width+'.png'});
    await tip.click();await inside('.exercise').waitFor();
    assert.equal(await inside('.exercise h2').innerText(),'Datos');
    await click('[data-action=show]');await inside('.ring').waitFor();await snap('Ayuda-pedido');
    await click('[data-action=exit]');
    assert.equal(await page.inputValue('#check-nombre'),'Prueba local');
    assert.equal(await page.inputValue('#check-tel'),'123');
    assert.equal(await page.evaluate(()=>cart.length),1);
    assert.equal(await progress(),prior);
    await page.fill('#check-tel','55551234');
    await tip.waitFor({state:'detached'});
    await page.click('#sf-back');
    assert.equal(f.f.writes,0);
   }
   await page.evaluate(()=>showSection('dashboard'));
   await page.click('#dp-academy');await inside('dialog[open]').waitFor();
   assert.match(await inside('.progress').innerText(),width===390?/^9 de/:/^1 de/);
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
   await click('.steps [data-step="0"]');
   assert.equal(await inside('.exercise h2').innerText(),'Mis solicitudes');
   await page.evaluate(()=>window.dispatchEvent(new Event('pth:session-changed')));
   await a.waitFor({state:'detached'});
   assert.deepEqual(errors,[]);
   console.log('PASS',width,browser.browserType().name(),sub?'subgestor':'gestor');
   await context.close();
  }
 }finally{await browser.close();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
