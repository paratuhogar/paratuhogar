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
 for(let i=0;i<58;i++)fixture.f.rows.productos.push({...base,id:randomUUID(),nombre:'Equipo energía '+String(i).padStart(2,'0')});
 fixture.f.rows.productos.forEach((product,i)=>Object.assign(product,{nombre:names[i]||product.nombre,precio:[370,55,570][i]||product.precio,comision:[50,8,77][i]||product.comision,precio_flexible:i?'NO':'SI',thumbnail:photos[i%3],garantia:'1 mes',mensajeria:'Mensajería por costo adicional'}));
 const browser=process.env.PTH_WEBKIT?await webkit.launch():await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
  for(const width of [390,320,1280]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block'});
   await context.route('**/*',r=>{
    const url=new URL(r.request().url()),file=url.pathname.slice(1);
    if(url.origin===fixture.origin&&/^(assets\/(fonts\/|icon-logo)|img_productos\/optimized\/)/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});
    return new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort();
   });
   await context.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   },{actor:fixture.actors.a,token:fixture.tokens.a,until:fixture.until});
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7000);
   const shot=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await p.waitForTimeout(200);await p.screenshot({path:path.join(out,'cat-'+width+'-'+name+'.png')})}};
   const ready=async()=>{
    await p.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===60&&window.currentUserData?.nombre==='Synthetic seller A');
    await p.waitForFunction(()=>document.getElementById('tab-dash').getAttribute('aria-pressed')==='true'||document.getElementById('tab-cat').getAttribute('aria-pressed')==='true');
    await p.locator('#tab-cat').click();
   };
   await p.goto(fixture.origin);await ready();
   const search=p.locator('#search-bar');
   const card=name=>p.locator('.qo-card').filter({hasText:name}).first();
   const fridge=card('ROYAL'),dryer=card('Lavadora');
   const tap=async(row,action)=>row.locator('[data-qa="'+action+'"]').click();
   const units=()=>p.evaluate(()=>cart.map(c=>[c.nombre,c.qty,c.precio_venta,c.comision_actual]));
   const checkWidth=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#productos-container,.qo-card,.qo-tabs,.qo-actions,.qo-step,#qo-summary')].filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+2).map(n=>n.className)),[]);
   const cartButton=p.locator('#qo-summary [data-review]');
   await fridge.waitFor();await checkWidth();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('inicio');
   assert.ok(await p.locator('.qo-tools').isVisible());
   assert.ok(!await cartButton.isVisible());
   await p.locator('.qo-tools').click();await p.locator('#gestor-view-list').click();
   await p.locator('.qo-tools').click();await checkWidth();await shot('lista');
   await p.locator('.qo-tools').click();await p.locator('#gestor-view-grid').click();await p.locator('.qo-tools').click();
   await search.fill('ROYAL');await tap(fridge,'favorite');
   await tap(fridge,'add');
   await cartButton.waitFor();
   assert.equal(await p.locator('#cart-modal').isVisible(),false);
   assert.deepEqual(await units(),[[names[0],1,370,50]]);
   await p.evaluate(()=>{
    window.originalCartLock=window.PTHPendingCheckoutUI;
    window.PTHPendingCheckoutUI={...originalCartLock,cartLocked:()=>true,message:msg=>window.pendingWarning=msg};
   });
   await tap(fridge,'plus');await tap(fridge,'minus');
   assert.deepEqual(await units(),[[names[0],1,370,50]]);
   assert.match(await p.evaluate(()=>window.pendingWarning),/pendiente/);
   await p.evaluate(()=>window.PTHPendingCheckoutUI=window.originalCartLock);
   await tap(fridge,'plus');assert.equal(await fridge.locator('.qo-step b').innerText(),'2');
   assert.equal(await p.locator('#qo-summary strong').innerText(),'$740 USD');
   await tap(fridge,'minus');await p.getByRole('button',{name:'Buscar otro equipo'}).click();
   assert.ok(await search.evaluate(n=>n===document.activeElement));
   await search.fill('');
   await p.locator('[data-collection="favorites"]').click();
   assert.equal(await p.locator('.qo-card').count(),1);assert.equal(await fridge.locator('.qo-step b').innerText(),'1');
   await p.locator('[data-collection="all"]').click();
   await tap(dryer,'add');assert.deepEqual(await units(),[[names[0],1,370,50],[names[2],1,570,77]]);
   await checkWidth();await p.locator('[data-collection="recent"]').click();
   assert.equal(await p.locator('.qo-card').count(),2);
   assert.equal(await p.locator('#qo-summary strong').innerText(),'$940 USD');
   assert.equal(await p.locator('#cart-count').innerText(),'2');
   await p.evaluate(()=>window.scrollTo(0,document.querySelector('.qo-card').getBoundingClientRect().top+scrollY-45));
   await p.waitForTimeout(420);await shot('pedido');
   await tap(fridge,'more');await shot('acciones');
   assert.equal(await p.locator('#qo-menu a').getAttribute('href'),'/studio.html?q='+encodeURIComponent(names[0]));
   await p.locator('[data-option="close"]').click();
   await cartButton.click();await p.locator('#cart-modal').waitFor({state:'visible'});
   assert.deepEqual(await units(),[[names[0],1,370,50],[names[2],1,570,77]]);
   await p.locator('#cart-items button[onclick*="changeQty(0, 1)"]').first().click();
   await p.evaluate(()=>toggleCartModal(false));
   assert.equal(await fridge.locator('.qo-step b').innerText(),'2');
   assert.equal(await p.locator('#qo-summary strong').innerText(),'$1,310 USD');
   await tap(dryer,'minus');assert.equal(await p.locator('#cart-count').innerText(),'2');
   assert.equal(await p.evaluate(()=>lowConnectivity.readDraft(newCartOwner).lines.length),1);
   await p.reload();await ready();await fridge.waitFor();
   assert.equal(await cartButton.isVisible(),false);
   await p.getByRole('button',{name:'Recuperar mi carrito'}).click();
   await p.locator('#cart-modal').waitFor({state:'visible'});
   await p.evaluate(()=>toggleCartModal(false));
   assert.equal(await fridge.locator('.qo-step b').innerText(),'2');
   assert.equal(await fridge.locator('[data-qa=favorite]').getAttribute('aria-pressed'),'true');
   await tap(fridge,'minus');await tap(fridge,'minus');assert.equal(await cartButton.isVisible(),false);
   await p.evaluate(()=>{
    window.shared=[];
    window.open=()=>({location:{replace:link=>shared.push(link)}});
    window.getOrGenerateShortLink=async()=> 'https://paratuhogar.org/?s=abc1234';
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}});
   });
   await tap(fridge,'share');await p.waitForFunction(()=>window.shared.length===1);
   const message=await p.evaluate(()=>new URL(shared[0]).searchParams.get('text'));
   assert.match(message,/ROYAL/);assert.match(message,/abc1234/);
   assert.doesNotMatch(message,/ganancia|comisi[oó]n|\$50\b|proveedor/i);
   await tap(fridge,'more');await p.locator('[data-option="link"]').click();
   await p.waitForFunction(()=>window.copied==='https://paratuhogar.org/?s=abc1234');
   await p.locator('#tab-dash').click();assert.equal(await cartButton.isVisible(),false);
   console.log('PASS catálogo rápido',width,'selección, filtros, subtotal, borrador, WhatsApp y afiliado');
   assert.deepEqual(errors,[]);
   await context.close();
  }
 }finally{await browser.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
