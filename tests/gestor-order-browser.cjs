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
 const actor=fixture.actors.a;
 actor.id=fixture.f.rows.pth_secure_sessions[0].gestor_id=fixture.f.rows.pth_feedback_announcement_ack[0].gestor_id=randomUUID();
 const {createHandler}=await import('../supabase/functions/studio-library/handler.mjs');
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
   let stored={},revision=0,offerRequests=0;const shortLinks=[];
   const offerHandler=createHandler({rpc:async(_,v)=>{
    assert.equal(v.p_owner,actor.id);
    if(v.p_items&&v.p_revision===revision){stored=structuredClone(v.p_items);return {data:{saved:true,revision:++revision}}}
    return {data:{items:stored,revision,saved:false}}
   }},async auth=>auth==='Bearer '+fixture.tokens.a?actor.id:null);
   await context.route('**/functions/v1/studio-library',async r=>{
    offerRequests++;
    const request=r.request();
    const result=await offerHandler(new Request(request.url(),{headers:{authorization:request.headers().authorization},method:'POST',body:request.postData()}));
    return r.fulfill({status:result.status,body:await result.text(),contentType:'application/json'});
   });
   await context.route('**/rest/v1/short_links*',r=>{
    if(r.request().method()==='POST'){shortLinks.push(r.request().postDataJSON()[0]);return r.fulfill({status:201,body:''})}
    return r.fulfill({json:[]});
   });
   await context.route('https://raw.githubusercontent.com/**',r=>r.fulfill({path:'img_productos/optimized/3cca6262fb70530c-720.webp',headers:{'access-control-allow-origin':'*'}}));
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
   assert.equal(await p.locator('#sf-tools').isVisible(),false,'customer search and delivery must stay out of the seller catalogue');
   assert.equal(await p.locator('#sf-choose').isVisible(),false);
   assert.equal(await p.locator('#search-bar:visible,#sf-search:visible').count(),1);
   assert.ok(await search.isVisible());
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('inicio');
   assert.ok(await p.locator('.qo-tools').isVisible());
   assert.ok(!await cartButton.isVisible());
   const press=async selector=>p.locator(selector).click();
   const sheet=p.locator('#qo-sheet'), apply=()=>press('#qo-apply'), filters=()=>press('.qo-tools');
   const choose=async value=>press('#qo-sheet [data-value="'+value+'"]');
   const expectPreview=async n=>assert.equal(await sheet.locator('#qo-apply').textContent(),'Ver '+n+(n===1?' equipo':' equipos'));
   const category=async value=>{
    if(width<768)await press('[data-categories]');
    await press((width<768?'#qo-sheet':'#category-list')+' [data-category="'+value+'"]');
   };
   const total=async n=>assert.equal(await p.locator('#qo-total').innerText(),n+(n===1?' equipo disponible':' equipos disponibles'));
   await total(60);
   const toggleTheme=async()=>{
    if(width<768){await press('#qo-more');await press('#qo-sheet [data-target="pth-theme"]');}
    else await press('#pth-theme');
   };
   assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>/\/night\.css/.test(r.name))),false);
   await toggleTheme();
   await p.waitForFunction(()=>getComputedStyle(document.querySelector('.qo-card')).colorScheme==='dark');
   assert.equal(await p.evaluate(()=>localStorage.getItem('pth-theme')),'dark');
   assert.equal(await p.locator('#pth-theme').getAttribute('aria-label'),'Activar modo claro');
   await total(60);
   await toggleTheme();
   assert.equal(await p.evaluate(()=>localStorage.getItem('pth-theme')),'light');
   assert.ok(await p.locator('html.light').count());
   if(width<768){
    assert.ok(await p.locator('#gestor-initial').isVisible());
    await p.evaluate(()=>scrollTo(0,580));await p.waitForTimeout(400);
    const rect=await search.boundingBox();assert.ok(rect.y>=0 && rect.y<65,JSON.stringify(rect));
    await search.fill('energia');await total(59);
    assert.ok((await p.locator('.qo-card').first().boundingBox()).y>=0,'shows the first matching card');
    await search.fill('');await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(400);
    assert.ok(await p.locator('.qo-brand').isVisible());
    assert.ok(await p.locator('#qo-search #search-bar').isVisible());
    assert.ok(await p.locator('#admin-nav #btn-magic-studio').isVisible());
    assert.ok(await p.locator('#admin-nav #btn-client-followup').isVisible());
    await press('#qo-privacy'); assert.ok(!await p.locator('#gestor-balance strong').isVisible());
    await press('#qo-privacy'); assert.ok(await p.locator('#gestor-balance strong').isVisible());
    await press('#qo-more');await shot('mas');
    for(const id of ['btn-copy-bulk','btn-pdf-bulk','btn-zip-bulk','tab-dash','btn-logout','work-feedback-link'])
      assert.ok(await sheet.locator('[data-target="'+id+'"]').isVisible(),id);
    await press('[data-close]');
   }
   const normalHeight=(await fridge.boundingBox()).height;
   await filters();await expectPreview(60);await shot('filtros');await choose('list');await apply();
   assert.ok(await p.locator('#productos-container.grid-cols-1').isVisible());
   if(width<768)assert.ok((await fridge.boundingBox()).height<normalHeight);
   await checkWidth();await shot('lista');
   await filters();await choose('grid');await apply();
   // Test all predicates against a controlled inventory, including overlapping category names.
   await p.evaluate(()=>{
    window.startRows=productosRaw;
    const dates=[-1,-2,-8,1,-3,-3,-3,-3],gains=[10,10.01,60,45,12,17,70,NaN];
    productosRaw=dates.map((days,i)=>({...startRows[0],id:'q'+i,nombre:'Modelo eléctrico '+i,
     created_at:new Date(Date.now()+days*86400000).toISOString(),categoria:i===5?'COCINA B2B':'COCINA',
     precio:[40,25,10,35,45,15,50,99][i],disponible:i===6?'NO':'SI',comision:gains[i]}));
    renderCategories();renderProducts();
   });
   await category('COCINA');await total(6);await search.fill('electrico MODELO');await total(6);
   await filters();await press('[name=news]');await expectPreview(4);await press('[name=high]');await expectPreview(2);
   await press('[data-close]');await total(6);assert.equal(await p.locator('#qo-chips button').count(),0);
   await press('#qo-results [data-filters]');await press('[name=high]');await expectPreview(4);
   await press('[name=news]');await expectPreview(2);await choose('comision_desc');await apply();
   const filtered=async()=>p.locator('.qo-card h3').allTextContents();
   await total(2);assert.deepEqual(await filtered(),['Modelo eléctrico 4','Modelo eléctrico 1']);
   if(width<768){
    await press('[data-categories]');
    assert.equal(await sheet.locator('[data-category="COCINA"] span').textContent(),'2');
    assert.equal(await sheet.locator('[data-category="COCINA B2B"] span').textContent(),'1');
    assert.equal(await sheet.locator('[data-category="TODOS"] span').textContent(),'3');
    await press('[data-close]');
   }
   await filters();await choose('precio_asc');await apply();
   assert.deepEqual(await filtered(),['Modelo eléctrico 1','Modelo eléctrico 4']);
   await press('[data-clear=high]');await total(4);await filters();await choose('nuevo');await apply();
   assert.equal((await filtered())[0],'Modelo eléctrico 0');
   await search.fill('electrico 2');await total(0);
   assert.deepEqual(await p.evaluate(()=>getProductsVisibleOnScreen()),[]);
   await filters();await expectPreview(0);await press('[data-reset]');await expectPreview(1);await apply();await total(1);
   assert.equal(await search.inputValue(),'electrico 2');assert.equal(await p.evaluate(()=>activeCategory),'COCINA');
   await search.fill('');await category('TODOS');await total(7);
   await p.evaluate(()=>{productosRaw=startRows;renderCategories();renderProducts()});
   await total(60);assert.equal(await p.locator('.qo-card').count(),24);
   await p.getByRole('button',{name:/Cargar más productos/}).click();
   assert.equal(await p.locator('.qo-card').count(),48);
   await filters();await expectPreview(60);await apply();assert.equal(await p.locator('.qo-card').count(),24);
   await search.fill('ROYAL');await tap(fridge,'favorite');
   await press('[data-collection="favorites"]');await filters();await expectPreview(1);await press('[name=high]');await expectPreview(1);
   await press('[data-close]');await press('[data-collection="favorites"]');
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
   await p.locator('[data-collection="favorites"]').click();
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
   if(await p.locator('#sf-edit[aria-expanded="false"]').isVisible()) await p.locator('#sf-edit').click();
   await p.locator('#cart-items button[onclick*="changeQty(0, 1)"]').first().click();
   await p.evaluate(()=>toggleCartModal(false));
   assert.equal(await fridge.locator('.qo-step b').innerText(),'2');
   assert.equal(await p.locator('#qo-summary strong').innerText(),'$1,310 USD');
   await tap(dryer,'minus');assert.equal(await p.locator('#cart-count').innerText(),'2');
   assert.equal(await p.evaluate(()=>lowConnectivity.readDraft(newCartOwner).lines.length),1);
   await p.reload();await ready();await fridge.waitFor();
   assert.equal(await cartButton.isVisible(),false);
   await shot('recuperar');await p.locator('button[data-draft-units="2"]').click();
   await p.locator('#cart-modal').waitFor({state:'visible'});
   await p.evaluate(()=>toggleCartModal(false));
   assert.equal(await fridge.locator('.qo-step b').innerText(),'2');
   assert.equal(await fridge.locator('[data-qa=favorite]').getAttribute('aria-pressed'),'true');
   await tap(fridge,'minus');await tap(fridge,'minus');assert.equal(await cartButton.isVisible(),false);
   await p.evaluate(()=>{
    window.shared=[];
    window.open=url=>shared.push(url);
    window.filesSent=[];
    Object.defineProperty(navigator,'canShare',{value:data=>!!data.files.length,configurable:true});
    Object.defineProperty(navigator,'share',{value:async({files,text})=>filesSent.push({count:files.length,text,active:navigator.userActivation.isActive})});
    window.getOrGenerateShortLink=async()=> 'https://paratuhogar.org/?s=abc1234';
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}});
   });
   assert.equal(offerRequests,0,'no offer preferences on catalogue startup or cart actions');
   assert.equal(await p.evaluate(()=>!!window.PTHOffers||!!window.PTHQuickStory),false);
   await p.evaluate(()=>PTHPublicNameEditor.open());
   await p.locator('[aria-controls=sp-offers]').click();
   const prefs=p.locator('#sp-offers');
   await prefs.locator('[name=channel]').fill('https://whatsapp.com/channel/CanalDePrueba');
   await prefs.locator('[name=group]').fill('https://chat.whatsapp.com/GrupoDePrueba?mode=abc');
   await prefs.locator('[name=invite]').selectOption('both');
   await prefs.locator('summary').click();
   await prefs.locator('[name=include-dividers]').uncheck();
   await prefs.locator('[name=signature]').fill('Escríbeme para coordinar la entrega');
   await prefs.locator('[type=submit]').click();
   await prefs.getByText('Guardado en tu cuenta.').waitFor();
   assert.equal(stored.wa.group,'https://chat.whatsapp.com/GrupoDePrueba');
   assert.equal(stored.wa.fields.dividers,false);
   await shot('perfil-whatsapp');
   await p.locator('#seller-profile .sp-close').click();
   const qs=p.locator('.pth-quick-story-dialog');
   const click=sel=>qs.locator(sel).click();
   const rendered=async(h=1080,count=1)=>p.waitForFunction(([h,n])=>{
    const imgs=[...document.querySelectorAll('.pth-quick-story-dialog [data-preview] img')];
    return imgs.length===n&&imgs.every(img=>img.naturalHeight===h)&&!!document.querySelector('.pth-quick-story-dialog [data-share]:not([hidden])');
   },[h,count]);
   await tap(fridge,'share');await rendered();
   assert.equal(await qs.evaluate(n=>n.scrollWidth<=n.clientWidth),true);
   await shot('whatsapp');
   await click('[data-expand]');
   assert.equal(await qs.locator('[data-caption] strong').first().textContent(),'PARA TU HOGAR');
   await qs.locator('[data-caption]').evaluate(n=>n.scrollIntoView({block:'start'}));
   await shot('mensaje');
   await click('[data-share]');
   const first=await p.evaluate(()=>filesSent[0]);
   assert.ok(first.active);assert.equal(first.count,1);
   assert.match(first.text,/GrupoDePrueba/);assert.match(first.text,/CanalDePrueba/);
   assert.match(first.text,/coordinar la entrega/);
   assert.match(first.text,/\*\$370 USD\*/);
   assert.match(first.text,/\*Mensajería con costo adicional\*/);
   assert.doesNotMatch(first.text,/──|gestor|comisión/i);
   const link=new URL(shortLinks[0].original_url);
   assert.equal(link.searchParams.get('ref'),actor.id);assert.equal(link.searchParams.get('ms'),shortLinks[0].slug);
   assert.equal(link.searchParams.get('search'),names[0]);
   await qs.locator('[data-invite]').selectOption('off');
   await click('[data-kind=story]');await rendered(1920);
   await click('[data-design]');await click('[data-theme=editorial]');await rendered(1920);
   await click('[data-qr]');await rendered(1920);
   await click('[data-pin]');await qs.getByText('Diseño guardado en tu cuenta.').waitFor();
   assert.equal(stored['preset:story'].key,'editorial.story');
   assert.equal(stored['preset:story'].style.qr,true);
   assert.equal(shortLinks.length,1);
   await click('[data-close]');
   await tap(fridge,'more');await p.locator('[data-option=story]').click();await rendered(1920);
   assert.equal(await qs.locator('[data-theme=editorial]').getAttribute('aria-pressed'),'true');
   assert.ok(await qs.locator('[data-qr]').isChecked());await shot('story-guardada');
   await click('[data-kind=card]');await rendered();
   assert.equal(await qs.locator('[data-theme=essential]').getAttribute('aria-pressed'),'true');
   await click('[data-picker] summary');await click('[data-multi]');
   await qs.locator('[data-product-id]').filter({hasText:names[1]}).click();await click('[data-apply]');await rendered(1080,2);
   await click('[data-share]');assert.equal(await p.evaluate(()=>filesSent.at(-1).count),2);
   assert.equal((await p.evaluate(()=>filesSent.at(-1).text)).match(/GrupoDePrueba/g).length,1);
   await click('[data-close]');await tap(fridge,'share');await rendered();
   await qs.locator('[data-invite]').selectOption('off');await click('[data-kind=text]');
   await click('[data-share]');await p.waitForFunction(()=>window.shared.length===1);
   const message=await p.evaluate(()=>new URL(shared[0]).searchParams.get('text'));
   assert.match(message,/ROYAL/);assert.ok(message.includes(shortLinks.at(-1).slug));assert.doesNotMatch(message,/CanalDePrueba|GrupoDePrueba/);
   await click('[data-close]');assert.equal(await p.evaluate(()=>cart.length),0);
   assert.doesNotMatch(message,/ganancia|comisi[oó]n|\$50\b|proveedor/i);
   await tap(fridge,'more');await p.locator('[data-option="link"]').click();
   await p.waitForFunction(()=>window.copied==='https://paratuhogar.org/?s=abc1234');
   await tap(fridge,'more');await p.locator('[data-option="offer"]').click();
   await p.waitForFunction(()=>window.copied?.includes('CanalDePrueba'));
   assert.match(await p.evaluate(()=>copied),/GrupoDePrueba/);
   await p.evaluate(()=>openSalesComposer('broadcast'));
   await p.waitForFunction(()=>document.querySelector('#sales-composer-preview')?.value.includes('GrupoDePrueba'));
   assert.equal(await p.locator('#sales-composer-formatted strong').first().textContent(),'PARA TU HOGAR');
   await p.locator('#sales-composer-edit').click();
   await p.locator('#sales-composer-preview').fill('*Oferta de prueba*');
   await p.locator('#sales-composer-edit').click();
   assert.equal(await p.locator('#sales-composer-formatted strong').textContent(),'Oferta de prueba');
   assert.ok(await p.locator('#sales-composer-modal').evaluate(el=>el.scrollWidth<=el.clientWidth));
   await shot('difusion');
   await p.evaluate(()=>closeSalesComposer());
   await p.evaluate(()=>PTHPublicNameEditor.open());
   await p.locator('[aria-controls=sp-offers]').click();
   await prefs.locator('[name=format]').selectOption('text');
   assert.equal(await prefs.locator('[name=include-dividers]').isChecked(),false);
   await prefs.locator('[name=tone]').selectOption('short');
   await prefs.locator('[name=group]').fill('');
   await prefs.locator('[name=channel]').fill('');
   await prefs.locator('[type=submit]').click();await prefs.getByText('Guardado en tu cuenta.').waitFor();
   await p.locator('#seller-profile .sp-close').click();
   await tap(fridge,'share');await qs.locator('[data-kind=text][aria-pressed=true]').waitFor();
   await qs.locator('[data-share]').waitFor();
   assert.equal(await qs.locator('[data-preview] img').count(),0);
   assert.equal(await qs.locator('[data-invite]').isVisible(),false);
   await click('[data-edit]');await qs.locator('textarea').fill('Mensaje de prueba');
   await click('[data-copy]');await p.waitForFunction(()=>window.copied?.startsWith('Mensaje de prueba'));
   assert.doesNotMatch(await p.evaluate(()=>window.copied),/GrupoDePrueba|CanalDePrueba/);
   await click('[data-close]');
   if(width<768){await press('#qo-more');await press('[data-target="tab-dash"]');}
   else await p.locator('#tab-dash').click();
   await p.locator('#sec-dashboard[data-panel=resumen] #dp-return').waitFor();
   assert.equal(await p.locator('#store-header #search-bar').isVisible(),width>=850);
   assert.equal(await p.locator('#sec-catalogo').isVisible(),false);
   await press('#dp-return');
   await search.waitFor();
   assert.equal(await p.locator('#sf-tools').isVisible(),false);
   assert.ok(await p.locator('#productos-container').isVisible());
   assert.equal(await cartButton.isVisible(),false);
   console.log('PASS catálogo rápido',width,'selección, filtros, subtotal, borrador, WhatsApp y afiliado');
   assert.deepEqual(errors,[]);
   await context.close();
  }
 }finally{await browser.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
