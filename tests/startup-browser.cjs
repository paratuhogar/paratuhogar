// Full storefront with synthetic data and controlled resources. No production traffic.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const baseline=process.env.PTH_STARTUP_BASELINE;
const baselineHtml=baseline?fs.readFileSync(baseline,'utf8'):null;
const products=Array.from({length:30},(_,i)=>({id:'p'+i,nombre:'Nevera prueba '+String(i).padStart(2,'0'),precio:1000+i,comision:50,categoria:i<15?'NEVERAS':'ENERGIA',disponible:'SI',precio_flexible:'NO',thumbnail:'test.png',created_at:'2026-09-25',garantia:'1 año'}));
const parent={id:'11111111-1111-4111-8111-111111111111',nombre:'Gestor Prueba',rol:'gestor',estado:'activo',telefono:'5350000000',password:'__session__'};
const child={...parent,id:'22222222-2222-4222-8222-222222222222',nombre:'Sub Prueba',parent_id:parent.id,parent_nombre:parent.nombre};
const admin={...parent,id:'44444444-4444-4444-8444-444444444444',rol:'admin'};
const sdk=`window.supabase={createClient(){return {from(table){let single=false,code;const store=window.testLinks??=new Map();const q={then(ok,no){let data=table==='control_sistema'?{valor:'v1'}:[];if(table==='short_links'&&code)data=store.get(code)||null;else if(single&&Array.isArray(data))data=null;return Promise.resolve({data,error:null,count:0}).then(ok,no)}};for(const name of ['abortSignal','select','eq','neq','gt','gte','lt','lte','order','limit','range','in','is','not','or','insert','update','delete','upsert'])q[name]=()=>q;if(table==='short_links'){q.insert=rows=>{for(const r of rows)store.set(r.slug,r);return q};q.eq=(k,v)=>{if(k==='slug')code=v;return q}}for(const name of ['single','maybeSingle'])q[name]=()=>{single=true;return q};return q;},rpc(){return Promise.resolve({data:[],error:null})},channel(){const q={on:()=>q,subscribe:()=>q};return q;},removeChannel(){}}}};`;
(async()=>{const {validateQuery}=await import('../supabase/functions/secure-data/handler.mjs');const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
 for(const role of (baseline?['visitor']:['visitor','gestor','subgestor','admin'])){
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await context.newPage();const requests=[],errors=[],secureRequests=[];let navigations=0,heroFinished=false,productsAfterHero,failSalesTools=true,failAlias=true;const profile={...(role==='subgestor'?child:role==='admin'?admin:parent)};
 page.on('pageerror',e=>errors.push(e.stack));page.on('framenavigated',f=>{if(f===page.mainFrame())navigations++;});
 await page.addInitScript(({role,profile})=>{sessionStorage.setItem('pth_intro_vista','true');localStorage.setItem('pth_last_seen_level','0');localStorage.setItem('info_precios_v1','true');localStorage.setItem('sl_tutorial_completed_v1','true');localStorage.setItem('pth_subgestor_onboarding_v1','true');if(role!=='visitor'){localStorage.setItem('pth_secure_token','a'.repeat(64));localStorage.setItem('pth_session',JSON.stringify({name:profile.nombre,isAdmin:false,data:profile}));}},{role,profile});
 await page.route('**/*',async route=>{
 const req=route.request(),url=new URL(req.url());requests.push(url.href);
 if(url.pathname==='/functions/v1/secure-data'){
 const b=req.postDataJSON();secureRequests.push(b);let data=[];
 if(b.action==='session')data={profile,expiresAt:new Date(Date.now()+7*86400000).toISOString()};
 if(b.action==='login')data={token:'a'.repeat(64),profile:parent};
 else if(b.action==='ranking'){
  assert.deepEqual(Object.keys(b),['action']); assert.ok(req.headers().authorization,'aggregate always requires a session, including a visitor who logs in during this test');
  const {summary}=await import('./fixtures/ranking.mjs');data=summary(profile.id);
  data.period={...data.period,kind:'created-delivered-30d',cacheUntil:new Date(Date.now()+60000).toISOString()};
  data.self.participates=role!=='admin';
  data.top=[{id:'99999999-9999-4999-8999-999999999999',alias:'Tienda ficticia <img src=x onerror=window.rankInjection=true>',count:4,rank:1}];
 }
 else if(b.action==='seller_profile' && b.operation==='read') data={nombre_publico:profile.nombre_publico||'',greeting:'',hours:'',away:false,photo:null};
 else if(b.action==='seller_profile' && b.operation==='save'){
  assert.deepEqual(Object.keys(b).sort(),['action','away','greeting','hours','nombre_publico','operation','photo']);
  if(failAlias){failAlias=false;return route.fulfill({status:503,json:{data:null,error:{message:'No se pudo guardar. Vuelve a intentar.'}}});}
  profile.nombre_publico=b.nombre_publico;data={id:profile.id,nombre_publico:profile.nombre_publico};
 }
 else if(b.action==='announcement')data={acknowledged:true};
 else if(b.action==='query'){
  try{validateQuery(b,req.headers().authorization?profile:null);}catch(e){return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({data:null,error:{message:e.message}})});}
  if(b.table==='productos'){productsAfterHero=heroFinished;}
  if(b.table==='productos')data=products.map(p=>({...p,comision:!req.headers().authorization?0:role==='subgestor'?15:50}));
  if(b.table==='productos'&&b.columns==='id, descripcion')data=data.map(product=>({...product,descripcion:'Descripción de prueba'}));
  if(b.table==='gestores')data=[parent,child,admin,{...parent,id:'33333333-3333-4333-8333-333333333333'}];
  if(b.table==='precios_personalizados')data=role==='subgestor'?products.map(p=>({gestor:parent.nombre,producto_id:p.id,nuevo_precio:p.precio,comision_subgestor:15,visible_subgestor:true})):[];
  for(const f of b.filters||[])if(f.method==='eq')data=data.filter(r=>r[f.column]===f.value);
  if(b.single){if(data.length>1){return route.fulfill({status:406,contentType:'application/json',body:JSON.stringify({data:null,error:{code:'PGRST116',message:'La consulta no devolvió un único registro.'}})});}data=data[0]||null;}
 }
 return route.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'https://paratuhogar.org'},body:JSON.stringify({data,error:null,count:0})});
 }
 if(url.hostname==='paratuhogar.org'){
 let rel=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(!/^(js\/vendor\/supabase-2\.57\.4\.js|index\.html|catalog-maker\.html|feedback\.html|log\.jpeg|js\/[\w.-]+\.(?:js|mjs)|css\/[\w.-]+\.css|assets\/(?:fonts\/Manrope\.ttf|(?:home-hero-[\w.-]+|icon-logo-96)\.(?:webp|avif))|icons\/[\w.-]+\.(?:svg|png))$/.test(rel))return route.fulfill({status:404,body:''});
 if(rel.startsWith('assets/home-hero-')){await new Promise(r=>setTimeout(r,1000));heroFinished=true;}
 if(rel==='js/sales-tools.min.js'&&failSalesTools){failSalesTools=false;return route.abort();}
 if(rel==='js/vendor/supabase-2.57.4.js')return route.fulfill({contentType:'application/javascript',body:sdk});
 const file=path.join(root,rel);if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
 return route.fulfill({body:rel==='index.html'&&baselineHtml?baselineHtml:fs.readFileSync(file),contentType:rel.endsWith('.html')?'text/html; charset=utf-8':/\.(js|mjs)$/.test(rel)?'application/javascript; charset=utf-8':rel.endsWith('.css')?'text/css':rel.endsWith('.ttf')?'font/ttf':'image/jpeg'});
 }
 if(url.hostname==='cdn.tailwindcss.com')return route.fulfill({contentType:'application/javascript',body:'window.tailwind={config:{}};'});
 if(url.hostname==='images.unsplash.com'){await new Promise(r=>setTimeout(r,1000));heroFinished=true;}
 if(url.href.includes('@supabase/supabase-js'))return route.fulfill({contentType:'application/javascript',body:sdk});
 if(req.resourceType()==='stylesheet')return route.fulfill({contentType:'text/css',body:'.material-symbols-outlined{display:inline-block;width:1em;overflow:hidden;white-space:nowrap}'});
 if(req.resourceType()==='image')return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jx1sAAAAASUVORK5CYII=','base64')});
 if(req.resourceType()==='script')return route.fulfill({contentType:'application/javascript',body:''});
 return route.fulfill({contentType:'application/json',body:'{"success":false}'});
 });
 await page.goto('https://paratuhogar.org/',{waitUntil:'domcontentloaded'});
 if(role==='admin'){await page.waitForFunction(()=>window.currentUserData?.rol==='admin');await page.evaluate(()=>PTHWorkView.switchView('gestor'));}
 try{await page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===30,{},{timeout:12000});}catch(e){throw Error(role+': '+errors.join(' | ')+' '+await page.locator('#productos-container').innerText());}
 if(baseline){assert.equal(navigations,2);assert.equal(productsAfterHero,true);console.log('BASELINE controlled fixture: 2 navigations; catalogue waits for delayed hero image');await context.close();continue;}
 assert.equal(productsAfterHero,false,'catalogue must start without waiting for hero');
 assert.equal(navigations,1,'root must not reload');assert.equal(new URL(page.url()).search,'');
 assert.equal(await page.locator('#splash-screen').count(),0);
 assert.equal(requests.some(u=>u.includes('/sales-tools')),false,'sales code is deferred until an explicit click');
 assert.equal(requests.some(u=>/cdn.tailwindcss|quilljs|chart\.js|sheetjs|jszip|jspdf/.test(u)),false,'no runtime CSS or heavy tools during startup');
 if(role==='visitor')assert.equal(requests.some(u=>/\/js\/(?:points-wallet|points-cash|personal-qr|gestor-ranking)\.js/.test(u)),false,'anonymous real storefront skips private points, QR and ranking code');
 if(role!=='visitor')await page.evaluate(()=>showSection('catalogo'));
 await page.waitForFunction(()=>document.querySelectorAll('#productos-container article').length===24);
 await page.evaluate(()=>loadMoreCatalogProducts());assert.equal(await page.locator('#productos-container article').count(),30);
 // Catalogue pagination keeps active sorting even when source names disagree with prices.
 await page.evaluate(()=>{window.catalogueBeforePaginationTest=productosRaw;productosRaw=Array.from({length:86},(_,i)=>({id:'sort'+i,nombre:'Equipo '+String(85-i).padStart(2,'0'),precio:17+i,comision:15,categoria:i%2?'COCINA':'HOGAR',disponible:'SI',thumbnail:'test.png',garantia:'1 mes'})).sort((a,b)=>a.nombre.localeCompare(b.nombre));activeCategory='TODOS';document.getElementById('search-bar').value='';document.getElementById(isGestorCatalogMode()?'sort-selector':'sort-selector-public').value='precio_asc';renderProducts();});
 const catalogueNames=()=>page.locator('#productos-container article h3').allTextContents();
 const firstSorted=await catalogueNames();assert.equal(firstSorted.length,24);assert.deepEqual(firstSorted.slice(0,4),['Equipo 85','Equipo 84','Equipo 83','Equipo 82']);
 if(role!=='visitor')await page.evaluate(()=>showSection('catalogo'));
 await page.locator('#productos-container button').filter({hasText:'Cargar más productos'}).click();
 const nextSorted=await catalogueNames();assert.equal(nextSorted.length,48);assert.deepEqual(nextSorted.slice(0,24),firstSorted);
 await page.evaluate(()=>{document.getElementById('search-bar').value='no-matching-product';activeCategory='COCINA';document.getElementById('filter-high-comm').checked=true;renderProducts();});
 await page.locator('#productos-container button').filter({hasText:'Ver todos los disponibles'}).click();assert.equal(await page.locator('#productos-container article').count(),24);
 assert.deepEqual(await page.evaluate(()=>({search:document.getElementById('search-bar').value,category:activeCategory,commission:document.getElementById('filter-high-comm').checked,sort:document.getElementById(isGestorCatalogMode()?'sort-selector':'sort-selector-public').value})),{search:'',category:'TODOS',commission:false,sort:'precio_asc'});
 await page.evaluate(()=>{productosRaw=window.catalogueBeforePaginationTest;delete window.catalogueBeforePaginationTest;renderProducts();});
 await page.evaluate(()=>filterByCategory('NEVERAS'));assert.equal(await page.locator('#productos-container article').count(),15);
 await page.evaluate(()=>{filterByCategory('TODOS');document.getElementById('search-bar').value='prueba 01';renderProducts();});assert.equal(await page.locator('#productos-container article').count(),1);
 await page.evaluate(()=>addProductFromCard('Nevera prueba 01'));assert.equal(await page.evaluate(()=>cart.length),1);
 assert.equal(await page.evaluate(()=>Number(productosRaw[0].comision)),role==='visitor'?0:role==='subgestor'?15:50);
 if(role!=='visitor'){
  assert.equal(await page.locator('#work-feedback-link').getAttribute('href'),'feedback.html');
  const helpLabel=role==='subgestor'?'Ayuda y reportes':'Problemas y mejoras';
  assert.equal((await page.locator('#work-feedback-link').textContent()).trim(),helpLabel);
  if(await page.locator('body.qo-mobile').count()){
   await page.evaluate(()=>toggleCartModal(false));
   await page.locator('#qo-more').click({timeout:3500});
   const feedback=page.locator('#qo-sheet [data-target="work-feedback-link"]');
   assert.ok((await feedback.textContent()).includes(helpLabel));
   assert.ok(await feedback.isVisible()&&await feedback.isEnabled(),'mobile feedback is accessible from Más');
   await page.keyboard.press('Escape');
  }else assert.equal(await page.locator('#work-feedback-link').isVisible(),true,'desktop feedback remains accessible');
  assert.equal(await page.locator('#admin-nav a[href="feedback.html"],#gestor-command-center a[href="feedback.html"]').count(),1,'one private feedback entry, no redundant catalogue strip');
 }
 if(role==='gestor'&&process.env.PTH_CAPTURE_FEEDBACK_ENTRY){
  await page.addStyleTag({content:"@font-face{font-family:Manrope;src:url('/assets/fonts/Manrope.ttf');font-weight:200 800}"});
  const previousCaptureState=await page.evaluate(()=>({search:document.getElementById('search-bar').value,cartOpen:!document.getElementById('cart-modal').classList.contains('hidden')}));
  await page.evaluate(()=>{toggleCartModal(false);showSection('catalogo');document.getElementById('search-bar').value='';renderProducts();});
  await page.locator('#admin-nav').scrollIntoViewIfNeeded();await page.evaluate(()=>document.fonts.ready);
  const nav=await page.locator('#admin-nav').boundingBox(),result=await page.locator('#gestor-catalog-result-label').boundingBox(),top=Math.max(0,Math.floor(nav.y-24));
  await page.evaluate(top=>{const e=document.createElement('div');e.id='fixture-feedback-capture-label';e.textContent='DEMOSTRACIÓN LOCAL · DATOS FICTICIOS';Object.assign(e.style,{position:'fixed',top:top+'px',left:'0',right:'0',height:'24px',lineHeight:'24px',zIndex:'2147483647',background:'#0b2550',color:'#fff',font:'bold 10px sans-serif',textAlign:'center',pointerEvents:'none'});document.body.append(e);},top);
  await page.screenshot({path:process.env.PTH_CAPTURE_FEEDBACK_ENTRY,clip:{x:0,y:top,width:390,height:Math.ceil(result.y+result.height+12-top)}});
  await page.evaluate(previous=>{document.getElementById('fixture-feedback-capture-label').remove();document.getElementById('search-bar').value=previous.search;renderProducts();toggleCartModal(previous.cartOpen);},previousCaptureState);
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+15),'no overflow beyond existing 15px carousel margin');
 if(role==='visitor'){
  assert.equal(secureRequests.some(body=>body.action==='ranking'),false,'public visitors never request the ranking');
  await page.goto('https://paratuhogar.org/?ref=Gestor%20Prueba&contact=5350000000',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===30);
  assert.equal(new URL(page.url()).searchParams.get('ref'),'Gestor Prueba');assert.equal(new URL(page.url()).searchParams.has('v'),false);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pth_referrer_smart')).nombre),'Gestor Prueba');
  // Real mobile checkout entrypoint; every request is intercepted with synthetic data.
  await page.evaluate(async()=>{
   window.checkoutIdentityAlerts=[];window.alert=message=>checkoutIdentityAlerts.push(message);
   cart=[{...productosRaw[1],qty:1}];
   document.getElementById('check-recogida').checked=true;
   document.getElementById('check-nombre').value='Synthetic Customer';document.getElementById('check-tel').value='5350000000';
   document.getElementById('check-ci').value='90010112345';
   await document.getElementById('checkout-form').onsubmit({preventDefault(){}});
   window.firstIdentityToken=sessionStorage.getItem('pth_checkout_submission_token');
   await document.getElementById('checkout-form').onsubmit({preventDefault(){}});
  });
  const identityAlerts=await page.evaluate(()=>checkoutIdentityAlerts);
  assert.equal(identityAlerts.length,2);
  assert.ok(identityAlerts.every(message=>/cuenta de atención/.test(message)&&/administración/.test(message)&&!/cuando tengas conexión/.test(message)));
  assert.equal(await page.locator('#final-submit-btn').isEnabled(),true);
  assert.equal(await page.evaluate(()=>cart.length),1);assert.equal(await page.locator('#check-nombre').inputValue(),'Synthetic Customer');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('pth_checkout_submission_token')===firstIdentityToken),true);
  assert.equal(secureRequests.some(body=>['pedidos','pedidos_subgestores'].includes(body.table)&&body.op==='insert'),false);
  assert.equal(context.pages().length,1,'ambiguous identity never opens WhatsApp');
  await page.evaluate(()=>{document.getElementById('log-user').value='synthetic-test-user';document.getElementById('log-pass').value='synthetic-test-only';return processLogin();});
  await page.waitForFunction(()=>window.currentUserData?.nombre==='Gestor Prueba'&&Number(productosRaw[0]?.comision)===50);
 }
 if(role!=='visitor'){
  await page.evaluate(()=>injectLinksSection(currentUserData.nombre));
  await page.evaluate(()=>{toggleCartModal(false);showSection('dashboard');showDashSection('resumen');});
  await page.waitForFunction(()=>document.getElementById('gestor-ranking')?.dataset.rankingState==='ready');
  assert.equal(await page.locator('#gestor-ranking').isVisible(),true,'beginner ranking is in Inicio, outside advanced analysis');
  assert.equal(await page.locator('#gestor-ranking img').count(),0,'alias is plain text');
  assert.equal(await page.evaluate(()=>window.rankInjection),undefined);
  assert.match(await page.locator('#gestor-ranking [data-ranking-period]').textContent(),/01\/10\/2026–31\/10\/2026.*Cuba/);
  assert.equal(await page.evaluate(()=>window.currentGestorLevel||0),0,'fixture has no sales but ranking is available');
  if(role!=='admin')assert.match(await page.locator('#gestor-ranking').textContent(),/Tu puesto#4.*Pedidos entregados2.*Próxima meta3/);
  else assert.match(await page.locator('#gestor-ranking').textContent(),/Administración.*esta cuenta no participa/);
  for(const width of [320,390,820]){await page.setViewportSize({width,height:844});assert.ok(await page.locator('#gestor-ranking').evaluate(node=>node.scrollWidth<=node.clientWidth),'ranking card fits '+width);}
  await page.setViewportSize({width:390,height:844});
  assert.equal(secureRequests.some(body=>body.table==='pedidos'&&body.columns==='gestor, comision_total, producto, fecha, estado'),false,'old attempted cross-account ranking query is gone');
  if(role==='gestor'||role==='subgestor'){
   await page.waitForFunction(()=>window.PTHDashboard);
   assert.equal(await page.locator('#dp-feedback').textContent(),role==='subgestor'?'Ayuda y reportes':'Problemas y mejoras');
   await page.evaluate(()=>PTHDashboard.enter('precios'));
   const chatLink=page.locator('#msg-instrucciones-seguro a[href="feedback.html#team-help"]');
   assert.equal(await chatLink.isVisible(),role==='subgestor');
   await page.evaluate(()=>PTHDashboard.enter('resumen'));
  }
  const beforeOfflineRanking=secureRequests.filter(body=>body.action==='ranking').length;
  await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{value:false,configurable:true});return PTHRanking.load(true);});
  assert.match(await page.locator('#gestor-ranking').textContent(),/Estás sin conexión/);
  assert.equal(secureRequests.filter(body=>body.action==='ranking').length,beforeOfflineRanking,'offline state makes no private request and invents no position');
  await page.evaluate(()=>{delete navigator.onLine;return PTHRanking.load(true);});
  await page.evaluate(async()=>{window.originalRanking=PTHSecureData.ranking;PTHSecureData.ranking=async()=>({data:null,error:{message:'Synthetic network error'}});await PTHRanking.load(true);});
  assert.match(await page.locator('#gestor-ranking').textContent(),/no mostraremos una posición sin verificar/);
  assert.equal(await page.locator('#gestor-ranking [data-ranking-top]').count(),0,'error clears positions instead of presenting stale results as current');
  await page.evaluate(()=>{PTHSecureData.ranking=originalRanking;});
  await page.getByRole('button',{name:'Reintentar clasificación'}).click();await page.waitForFunction(()=>document.getElementById('gestor-ranking').dataset.rankingState==='ready');
  await page.evaluate(()=>{window.heldRankingCalls=0;PTHSecureData.ranking=()=>{heldRankingCalls++;return new Promise(resolve=>window.releaseRanking=resolve);};window.pendingRanking=PTHRanking.load(true);PTHRanking.load(true);});
  assert.equal(await page.evaluate(()=>heldRankingCalls),1,'duplicate refresh reads are coalesced');
  await page.evaluate(async()=>{PTHRanking.clear();releaseRanking({data:{period:{},self:{id:currentUserData.id}}});await pendingRanking;PTHSecureData.ranking=originalRanking;});
  assert.equal(await page.locator('#gestor-ranking').textContent(),'','late response cannot resurrect a cleared private ranking');
  await page.evaluate(()=>PTHRanking.load(true));await page.waitForFunction(()=>document.getElementById('gestor-ranking').dataset.rankingState==='ready');
  await page.locator('#gestor-public-name button').click();
  const alias=page.locator('#sp-public input[name=nombre_publico]'),save=page.getByRole('button',{name:'Guardar cambios',exact:true});
  await alias.fill('Mi tienda de prueba');await save.click();
  await page.waitForFunction(()=>document.querySelector('#sp-public [role="status"]')?.textContent.includes('Vuelve a intentar'));
  assert.equal(await save.isEnabled(),true);
  await save.click();await page.waitForFunction(()=>currentUserData.nombre_publico==='Mi tienda de prueba');
  assert.match(await page.locator('#sp-public [role="status"]').textContent(),/Guardado.*Mi tienda/);
  assert.equal(await page.evaluate(()=>PTHAffiliate.read()?.id===currentUserData.id),false,'editing alias never reassigns referral ownership');
  assert.equal(await page.evaluate(()=>currentUserData.nombre),profile.nombre);
  for(const width of [320,390,820]){await page.setViewportSize({width,height:844});assert.ok(await page.locator('#seller-profile').evaluate(node=>node.scrollWidth<=node.clientWidth),'alias editor fits mobile');}
  await page.setViewportSize({width:390,height:844});
  await page.locator('#seller-profile .sp-close').click();
  const storeLink=await page.evaluate(()=>verifiedGestorStoreLink());assert.doesNotMatch(storeLink,/Gestor|Sub|tienda|Prueba/);
  assert.ok(await page.evaluate(async link=>new URL((await PTHShortLinks.resolve(new URL(link).searchParams.get('s'))).url).searchParams.get('ref')===currentUserData.id,storeLink),'short link destination uses the stable ID');
  await page.evaluate(()=>showSection('catalogo'));
  await page.evaluate(()=>{toggleCartModal(false);openDetail('Nevera prueba 01');});
  assert.match(new URL(page.url()).pathname,/^\/producto\//,'test Stories after opening the actual product detail');
  const storyAlerts=[];page.on('dialog',async dialog=>{storyAlerts.push(dialog.message());await dialog.dismiss();});
  await page.locator('#btn-story-maker').click();
  await page.waitForFunction(()=>document.querySelector('dialog [data-preview] img')?.naturalHeight===1920&&document.fonts.check('16px PTHManrope'));
  assert.equal(await page.locator('dialog [data-preview] img').getAttribute('alt'),'Diseño de Nevera prueba 01');
  assert.equal(await page.locator('dialog [data-select-results]').count(),0,'quick Story has no bulk editor controls');
  await page.evaluate(()=>{navigator.clipboard.writeText=async text=>{window.storyCopied=text;};});
  await page.locator('dialog [data-copy]').click();
  assert.ok(await page.evaluate(async()=>{
   const links=storyCopied.match(/https:\/\/paratuhogar\.org\/\?s=[A-Za-z0-9_-]+/g)||[];
   const resolved=await Promise.all(links.map(link=>PTHShortLinks.resolve(new URL(link).searchParams.get('s'))));
   return resolved.some(row=>new URL(row.url).searchParams.get('ref')===currentUserData.id);
  }),'Story copy uses a verified short product link belonging to this account');
  assert.doesNotMatch(await page.evaluate(()=>storyCopied),/Gestor Prueba|Sub Prueba/);
  assert.ok(requests.some(u=>new URL(u).pathname==='/assets/fonts/Manrope.ttf'),'real Story font loads successfully');
  assert.equal(requests.some(u=>/\/producto\/.*\/(?:js|css|assets)\//.test(new URL(u).pathname)),false,'tools and fonts must load from the root');
  assert.deepEqual(storyAlerts,[],'product Story opens without an asset-load alert');
  assert.equal(requests.some(u=>u.includes('content-studio.js')),false,'quick product Story does not load the full editor');
  await page.locator('dialog[open] [data-close]').click();
  assert.equal(await page.locator('dialog [data-preview]').count(),0,'real storefront Stories entrypoint closes cleanly');
  await page.evaluate(()=>closeDetail());
  await page.evaluate(()=>showSection('catalogo'));
  await page.locator('#productos-container [data-qa=more]').first().click();
  await page.locator('#qo-menu [data-option=story]').click();
  await page.waitForFunction(()=>document.querySelector('dialog [data-preview] img')?.naturalHeight===1920);
  await page.locator('dialog[open] [data-close]').click();
  // A failed download unlocks retry; double taps request/open the composer once.
  await page.locator('#qo-more').click();
  await page.locator('#qo-sheet [data-target=btn-copy-bulk]').click();
  await page.waitForFunction(()=>document.getElementById('btn-copy-bulk').disabled===false);
  assert.equal(await page.locator('#sales-composer-modal').count(),0);
  assert.ok(storyAlerts.some(message=>message.includes('No se pudo abrir la herramienta')));
  await page.evaluate(()=>Promise.all([copyCategoryOffers(),copyCategoryOffers()]));
  assert.equal(requests.filter(u=>u.includes('/sales-tools.min.js')).length,2,'one failed request and one successful retry');
  assert.equal(await page.locator('#sales-composer-modal').count(),1);
  await page.waitForFunction(()=>document.getElementById('sales-composer-preview')?.value.includes('Nevera prueba 01'));
  assert.match(await page.locator('#sales-composer-preview').inputValue(),/Nevera prueba 01/);
  assert.equal(await page.locator('#btn-copy-bulk').isEnabled(),true);
  await page.evaluate(()=>{window.syntheticShares=[];window.open=(url)=>{syntheticShares.push(url);return null;};});
  await page.locator('#sales-composer-modal button').filter({hasText:'WhatsApp'}).click();
  assert.match(await page.evaluate(()=>syntheticShares[0]),/^https:\/\/wa.me\//);
  await page.evaluate(()=>closeSalesComposer());
  await page.locator('#qo-more').click();
  await page.locator('#qo-sheet [data-target=btn-pdf-bulk]').click();
  await page.waitForURL('**/catalog-maker.html?v=20261002-catalog1',{waitUntil:'domcontentloaded'});
  assert.equal(context.pages().length,1,'PDF opens without relying on a delayed popup');
  assert.equal(await page.locator('#product-selector-list input').count(),1);
  const exportData=await page.evaluate(()=>JSON.parse(localStorage.getItem('pth_catalog_data')));
  assert.equal(exportData.ownerId,profile.id);assert.equal(exportData.products[0].nombre,'Nevera prueba 01');
  assert.equal(exportData.agent,'Mi tienda de prueba');assert.doesNotMatch(JSON.stringify(exportData),/Gestor Prueba|Sub Prueba/);
  assert.equal(Number(exportData.products[0].precio),1001);
  assert.equal(exportData.products.some(product=>Object.hasOwn(product,'comision')||Object.hasOwn(product,'costo_proveedor')),false);
 }
 assert.deepEqual(errors,[],'unexpected runtime errors');
 console.log(`PASS ${role}: one navigation, no heavy startup tools, 24/30 pagination, filters/search/cart, own pricing, feedback link, mobile${role!=='visitor'?', actual product-detail Story preview and same-tab PDF with selected product':''}`);
 await context.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
