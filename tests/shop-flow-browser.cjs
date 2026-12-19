// Real shipped UI/SDK, loopback data only; no real accounts, orders or prices.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');

(async()=>{
 const fixture=await startFixture();
 const fs=require("node:fs"),path=require("node:path"),out=process.env.PTH_STUDIO_TEST_OUTPUT;
 const photos=['Refrigeradorroyal7.3.png','ventilador-recargable-12-eko-premium-20261026.webp','LavadotaSecadora11kgEKO.png'];
 const names=['REFRIGERADOR 7.3 pies ROYAL','Ventilador EKO recargable 12″','Lavadora secadora EKO'];
 const base=fixture.f.rows.productos[1];
 for(let i=0;i<2;i++)fixture.f.rows.productos.push({...base,id:randomUUID(),nombre:'Equipo energía '+String(i).padStart(2,'0')});
 fixture.f.rows.productos.forEach((product,i)=>Object.assign(product,{nombre:names[i]||product.nombre,precio:[370,55,570][i]||product.precio,comision:[50,8,77][i]||product.comision,precio_flexible:i?'NO':'SI',thumbnail:photos[i%3],garantia:'1 mes',mensajeria:'Mensajería por costo adicional'}));
 // Only an actual return to stock should outrank the newly listed refrigerator.
 fixture.f.rows.productos.forEach((p,i)=>p.created_at=new Date(Date.now()-(i+1)*86400000).toISOString());
 fixture.f.rows.inventario_eventos=[
   {producto_id:'pB',tipo:'reposicion',ocurrido_en:new Date(Date.now()-50000).toISOString(),confiable:true},
   {producto_id:'pA',tipo:'precio',ocurrido_en:new Date().toISOString(),confiable:true},
   {producto_id:'pA',tipo:'reposicion',ocurrido_en:new Date().toISOString(),confiable:false}
 ];
 const ref=randomUUID();
 fixture.f.rows.gestores.push({...fixture.actors.a, id:ref, nombre:'Paula',nombre_publico:'Paula Ríos',telefono:'5350000023'});
 const previous=fixture.f.rows.pedidos.find(p=>p.id==='own-a');
 Object.assign(previous,{cliente:'Laura Pérez',direccion:'N.º 124, Calle 12 (Centro) [NOTA: anterior]'});
 const browser=process.env.PTH_WEBKIT?await webkit.launch():await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
  for(const [width,seller] of [[390,false],[390,true],[320,false],[1280,false]]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block'});
   await context.route('**/*',r=>{
    const url=new URL(r.request().url()),file=url.pathname.slice(1);
    if(url.origin===fixture.origin&&/^(assets\/(fonts\/|icon-logo)|img_productos\/optimized\/)/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});
    return new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort();
   });
   if(seller)await context.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   },{actor:fixture.actors.a,token:fixture.tokens.a,until:fixture.until});
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});p.on('dialog',d=>{console.log('dialog',d.message().slice(0,100));return d.accept()});p.setDefaultTimeout(7000);
   const shot=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await p.waitForTimeout(200);await p.screenshot({path:path.join(out,'shop-'+(seller?'seller-':'client-')+width+'-'+name+'.png')})}};

   const click=selector=>p.locator(selector).first().click();
   const checkPublic=async()=>{
    const copy=await p.evaluate(()=>document.body.innerText+'\n'+[...document.querySelectorAll('[title],[aria-label],[placeholder]')].filter(e=>e.getClientRects().length).map(e=>[e.title,e.getAttribute('aria-label'),e.placeholder].join(' ')).join('\n'));
    assert.doesNotMatch(copy,/\b(?:sub)?gestor(?:a|as|es)?\b/i);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   };
   await p.addInitScript(()=>{window.open=(url)=>{window.lastContact=url;return null;};});
   await p.goto(fixture.origin+(seller?'':'/?ref='+ref+'&contact=5350000023'));
   await p.waitForFunction(()=>window.PTHShop?.ready);
   if(seller){
    await p.waitForFunction(()=>window.currentUserData?.nombre==='Synthetic seller A');
    await click('#tab-cat');
    await p.locator('.qo-card').first().waitFor();
    assert.equal(await p.inputValue('#sort-selector'),'nuevo');
    await p.waitForFunction(()=>document.querySelector('.qo-card h3')?.textContent.includes('Ventilador'));
    assert.match(await p.locator('.qo-card h3').nth(1).textContent(),/ROYAL/);
    assert.match(await p.locator('.qo-card').first().textContent(),/Reactivado/);
    await shot('stock');
    await p.evaluate(()=>addProductFromCard(productosRaw.find(p=>p.id==='pA').nombre));
   } else {
    await p.locator('.sf-card').first().waitFor();
    await checkPublic();
    await p.waitForFunction(()=>document.getElementById('sf-person').textContent.includes('Paula'));
    assert.match(await p.locator('#sf-person').innerText(),/Tu comercial/);
    await click('.sf-card .sf-heart');
    await click('#sf-saved');
    assert.equal(await p.locator('.sf-card').count(),1);
    await click('#sf-saved');
    await click('#sf-filter');
    await p.fill('#sf-max','80');
    assert.equal(await p.locator('.sf-card').count(),1);
    await click('#sf-reset');
    await p.fill('#sf-search','ROYAL');
    await p.waitForFunction(()=>document.querySelectorAll('.sf-card').length===1);
    await click('[data-shop="add"]');await click('[data-shop="add"]');await click('[data-shop="minus"]');
    assert.equal(await p.locator('#sf-cart strong').innerText(),'$370 USD');
    await p.fill('#sf-search','');
    await p.waitForFunction(()=>document.querySelectorAll('.sf-card').length===4);
    await shot('store');
    await click('[data-shop="detail"]');
    await checkPublic();await shot('detail');
    await click('#detail-client-consult');await click('[data-question="1"]');
    assert.match(await p.inputValue('#sf-message'),/envío/);
    await checkPublic();await shot('ask');await click('#sf-dialog button[value=open]');
    const target=decodeURIComponent(await p.evaluate(()=>window.lastContact));
    assert.match(target,/5350000023/);assert.match(target,/ROYAL/);assert.doesNotMatch(target,/gestor/i);
    await click('#detail-modal [aria-label="Volver al catálogo"]');
    await click('#sf-cart button');
   }
   await p.locator('#sf-next').waitFor();
   await shot('data');
   if(seller){
     await click('#sf-find');await p.fill('#crm-search','51111111');
     await click('#pth-crm-choices button');
     assert.equal(await p.inputValue('#check-tel'),'5351111111');
     assert.equal(await p.inputValue('#check-dir'),'Calle 12');
     assert.equal(await p.inputValue('#check-localidad'),'Centro');
     await click('#sf-next');
     await p.locator('#sf-recap [data-step="1"]').click();
     await click('#sf-new');
   }else{
     await checkPublic();
     assert.ok(!await p.isVisible('#sf-find'));
   }
   await click('#sf-next');
   await p.waitForFunction(()=>document.activeElement.id==='check-nombre');
   await p.fill('#check-nombre','Laura Pérez');await p.fill('#check-tel','50000001');await p.fill('#check-ci','00123456789');
   await click('#sf-next');
   await p.selectOption('#check-municipio','Centro Habana');
   await p.selectOption('#check-localidad','Centro');
   await p.fill('#check-dir','Calle 12 entre 3 y 5');await p.fill('#check-houseNumber','124');
   await shot('delivery');
   await click('[data-pick="1"]');assert.ok(!await p.isVisible('#check-dir'));
   await click('[data-pick="0"]');assert.equal(await p.inputValue('#check-dir'),'Calle 12 entre 3 y 5');
   assert.equal(await p.inputValue('#check-localidad'),'Centro');
   await click('#sf-next');
   await p.locator('#final-submit-btn').waitFor();
   await shot('review');
   assert.doesNotMatch(await p.locator('#sf-recap').innerText(),/00123456789/);
   if(seller){
     await click('#sf-share');
     const summary=decodeURIComponent(await p.evaluate(()=>window.lastContact));
     assert.match(summary,/5350000001/);assert.doesNotMatch(summary,/00123456789|comisión|ganancia|Calle|gestor/i);
   }else{
     await checkPublic();assert.ok(!await p.isVisible('#sf-share'));
   }
   assert.ok(await p.evaluate(()=>document.querySelector('#cart-modal>div').scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);
   if(width===390){
     const before=fixture.f.writes;
     await p.evaluate(()=>{generarComprobanteVenta=()=>{};});
     await click('#final-submit-btn');
     await p.waitForFunction(()=>document.getElementById('pth-checkout-confirmations'));
     assert.equal(fixture.f.writes,before+1);
     assert.equal(fixture.f.rows.pedidos.at(-1).total,376);
     await p.waitForFunction(()=>cart.length===0);
     if(!seller)await checkPublic();
     assert.deepEqual(errors,[]);
   }
   await context.close();
   console.log('ok',width,seller);
  }
  assert.equal(fixture.f.writes,2);
 }finally{await browser.close();await fixture.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
