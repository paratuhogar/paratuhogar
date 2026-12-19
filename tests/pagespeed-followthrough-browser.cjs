// Shipped page + real read-only gateway; synthetic loopback records only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
async function scenario(run,{account=false,saving=false}={}){
 const fixture=await startFixture(),browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM});
 const original=JSON.stringify(fixture.f.rows.productos);
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const requests=[],errors=[];
  await context.route('**/*',route=>new URL(route.request().url()).origin===fixture.origin?route.continue():route.abort());
  await context.addInitScript(({account,actor,token,until,saving})=>{
   if(saving)Object.defineProperty(navigator,'connection',{value:{downlink:0.25,effectiveType:'3g'}});
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   if(account){localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,data:{...actor,password:'__session__'}}));}
  },{account,saving,actor:fixture.actors.a,token:fixture.tokens.a,until:fixture.until});
  const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
  page.on('request',r=>requests.push({path:new URL(r.url()).pathname,body:r.method()==='POST'?r.postDataJSON():null}));
  await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);
  await run({page,context,fixture,requests});
  assert.deepEqual(errors,[]);assert.equal(fixture.f.writes,0,'performance work must never write commercial data');
  assert.equal(JSON.stringify(fixture.f.rows.productos),original,'server prices, commissions and descriptions remain untouched');
 }finally{await browser.close();await fixture.close();}
}
test('public catalogue excludes rich descriptions until a detail is opened and keeps commercial fields',async()=>{
 await scenario(async({page,fixture,requests})=>{
  const initial=await page.evaluate(()=>productosRaw.map(p=>({id:p.id,price:p.precio,commission:p.comision,hasDescription:Object.hasOwn(p,'descripcion')})));
  assert.equal(initial.every(p=>!p.hasDescription),true,'initial public rows must not download all rich descriptions');
  assert.deepEqual(initial.map(p=>[p.price,p.commission]),fixture.f.rows.productos.map(p=>[p.precio,0]));
  assert.equal(requests.some(r=>r.path==='/css/work-support.css'),false,'private styles are not a public render dependency');
  assert.equal(requests.some(r=>r.path==='/js/storefront-tools.min.js'),false);
  const product=fixture.f.rows.productos[0];
  await page.evaluate(name=>openDetail(name),product.nombre);
  await page.waitForFunction(id=>productosRaw.find(p=>p.id===id)?.descripcion==='Descripción equipo A',product.id);
  const descriptions=requests.filter(r=>r.body?.table==='productos'&&r.body.columns==='id, descripcion');
  assert.equal(descriptions.length,1,'detail hydrates just its missing description');
  assert.deepEqual(descriptions[0].body.filters.find(f=>f.column==='id').value,[product.id]);
  await page.waitForFunction(()=>Boolean(window.PTHStorefrontTools?.loadProductReviews));
  assert.equal(requests.filter(r=>r.path==='/js/storefront-tools.min.js').length,1,'optional review tools load once on detail');
 });
});
test('authenticated catalogue hydrates descriptions on demand and keeps signed prices and work styles',async()=>{
 await scenario(async({page,fixture,requests})=>{
  assert.equal(await page.evaluate(()=>productosRaw.every(p=>!Object.hasOwn(p,'descripcion'))),true);
  const product=fixture.f.rows.productos[0];
  await page.evaluate(name=>openDetail(name),product.nombre);
  await page.waitForFunction(id=>productosRaw.find(p=>p.id===id)?.descripcion==='Descripción equipo A',product.id);
  const descriptions=requests.filter(r=>r.body?.table==='productos'&&r.body.columns==='id, descripcion');
  assert.equal(descriptions.length,1);
  assert.deepEqual(descriptions[0].body.filters.find(f=>f.column==='id').value,[product.id]);
  await page.waitForFunction(()=>[...document.styleSheets].some(s=>s.href?.includes('/css/work-support.css')));
  assert.equal(requests.filter(r=>r.path==='/css/work-support.css').length,1);
  const actual=await page.evaluate(()=>productosRaw.map(p=>[p.id,p.precio,p.comision]));
  assert.deepEqual(actual,fixture.f.rows.productos.map(p=>[p.id,p.precio,p.comision]));
 },{account:true});
});
test('product links have product-specific accessible names and WhatsApp avoids animated shadows',async()=>{
 await scenario(async({page})=>{
  const links=await page.locator('#productos-container a').filter({hasText:'Ver detalles'}).evaluateAll(nodes=>nodes.map(n=>({label:n.getAttribute('aria-label'),name:n.closest('article').querySelector('h3')?.textContent})));
  assert.ok(links.length>0);
  for(const link of links)assert.ok(link.label?.includes(link.name),'screen reader link identifies the product');
  const shadows=await page.locator('#floating-agent-contact a').evaluate(el=>el.getAnimations().flatMap(a=>a.effect.getKeyframes()).filter(frame=>Object.hasOwn(frame,'boxShadow')));
  assert.deepEqual(shadows,[],'WhatsApp must not repaint an animated box-shadow');
 });
});

test('slow mobile can load high quality on demand when a preview is missing and preserves the manual override',async()=>{
 await scenario(async({page,requests})=>{
  const maps=()=>requests.filter(r=>r.path==='/js/image-variants.js').length;
  const cards=page.locator('#productos-container');
  assert.equal(maps(),0);
  assert.equal(await cards.locator('.pth-photo-button').count(),2);
  assert.equal(await page.locator('html[data-pth-light]').count(),1);
  assert.equal(requests.filter(r=>r.path==='/rest/v1/control_sistema').length,1);
  assert.ok(requests.filter(r=>r.path.endsWith('.js')).length<=16,'avoid reintroducing startup requests');
  await cards.locator('.pth-photo-button').first().click();
  await page.waitForFunction(()=>window.PTH_IMAGE_VARIANTS && document.querySelectorAll('#productos-container .pth-photo-button').length===1);
  assert.equal(maps(),1);
  await page.getByRole('button',{name:'Trabajo sin conexión y ahorro de datos'}).click();
  await page.locator('#pth-data-saving-toggle').click();
  await page.waitForFunction(()=>!window.PTHDataSaving.enabled());
  assert.equal(await cards.locator('.pth-photo-button').count(),0);
  assert.equal(maps(),1);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#productos-container article').length===2);
  assert.equal(await page.locator('html[data-pth-light]').count(),0);
  assert.equal(await page.evaluate(()=>PTHDataSaving.enabled()),false);
  assert.equal(maps(),2);
 },{saving:true});
});

// Hold the full application so these checks cannot pass on its later render.
async function firstScreen(run, {seller=false, cached=false, priceFailure=false, photos=false, paged=false}={}) {
 const fixture=await startFixture();
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM});
 let release, releaseProducts;
 const gate=new Promise(resolve=>{ release=resolve; });
 const productsGate=new Promise(resolve=>{ releaseProducts=resolve; });
 const requests=[],errors=[];
 try {
  const context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(5000);
  const child='22222222-2222-4222-8222-222222222222';
  const cover=require('../img_productos/optimized/mini/0.json');
  if (photos) {
    const [first,second]=Object.keys(cover.photos);
    const last=Object.keys(cover.index)[0];
    const rows=fixture.f.rows.productos;
    rows[0].thumbnail=['new','pending'].includes(photos) ? '\u200eFoto%20Nueva.webp' : first;
    rows[1].thumbnail=second;
    if (last) {
      for (let i=2;i<12;i++) rows.push({...rows[0],id:'item'+i,nombre:'Equipo Z'+i,thumbnail:i===11?last:first});
    }
  }
  if (paged) {
   const products=fixture.f.rows.productos;
   for (let i=2;i<28;i++) products.push({...products[0],id:'page'+i,nombre:'Equipo '+i});
  }
  if(seller) {
   const rows=fixture.f.rows;
   const parent=rows.gestores[0];
   rows.gestores[1]={...rows.gestores[1],id:child,parent_id:parent.id};
   rows.productos[0].precio_flexible='SI';
   rows.precios_personalizados=[
    {gestor:parent.nombre,producto_id:'pA',nuevo_precio:139,visible_subgestor:true},
    {gestor:parent.nombre,producto_id:'pB',nuevo_precio:0,visible_subgestor:false}
   ];
  }
  await context.addInitScript(({cached,seller})=>{
   Object.defineProperty(navigator,'connection',{value:{effectiveType:'2g',saveData:true,downlink:0.256}});
   sessionStorage.setItem('pth_entry_logged','true');
   if(cached||seller) localStorage.setItem('pth_offline_public_catalog_v1',JSON.stringify({
    version:1,savedAt:Date.now(),products:[{id:'pC',nombre:'Solo copia',precio:9,disponible:'SI'}]
   }));
  },{cached,seller});
  if (photos==='pending') await page.addInitScript(()=>{
   const timeout=window.setTimeout;
   window.setTimeout=(cb,ms,...args)=>timeout(cb,ms===12000?250:ms,...args);
  });
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   requests.push(url.pathname);
   if (['new','pending'].includes(photos) && url.hostname==='raw.githubusercontent.com') {
     if (photos==='pending' && !url.search) return route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}});
     assert.equal(req.headers().authorization,undefined);
     assert.equal(req.headers().referer,undefined);
     const file=Object.values(cover.photos)[0];
     return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},contentType:'image/webp',body:Buffer.from(file,'base64')});
   }
   if (url.origin!==fixture.origin) return route.abort();
   if (url.pathname==='/js/storefront.min.js') await gate;
   if (/^\/img_productos\/optimized\/mini\/\d+\.json$/.test(url.pathname)) {
     if (photos==='failure') return route.abort();
     return route.fulfill({json:require('..'+url.pathname)});
   }
   if (url.pathname==='/functions/v1/secure-data'&&req.method()==='POST') {
    const b=req.postDataJSON();
    if(cached&&b.table==='productos') await productsGate;
    if(paged&&b.table==='productos'&&b.filters?.[0]?.column==='disponible'&&b.range[1]!==15) {
      await productsGate;
      if(paged==='fail') return route.abort();
    }
    if(priceFailure&&b.table==='precios_personalizados')return route.fulfill({status:503,json:{error:{message:'sin red'}}});
   }
   return route.continue();
  });
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(fixture.origin+(seller?'/?ref='+child:'/'),{waitUntil:'commit'});
  const quick=page.locator('#pth-quick');
  await quick.waitFor({state:'visible'});
  await run({page,quick,requests,fixture,release,releaseProducts});
  assert.deepEqual(errors,[]);
  assert.equal(fixture.f.writes,0);
 } finally {releaseProducts(); release(); await browser.close(); await fixture.close();}
}

test('fast public search is usable before core and carries the query into the full shop',async()=>{
 await firstScreen(async({page,quick,requests,fixture,release})=>{
  await quick.locator('article strong').first().waitFor();
  assert.ok((await quick.locator('article').first().boundingBox()).y<500);
  assert.equal(await quick.locator('article').count(),2);
  assert.ok(!requests.some(p=>p.includes('home-hero')||p.includes('image-variants')));
  const reads=fixture.requests.filter(req=>req.table==='productos');
  assert.equal(reads.length,1,'the early read is consumed exactly once');
  assert.equal(reads[0].hasAuthorization,false);
  await quick.locator('input').fill('Equipo B');
  assert.equal(await quick.locator('article h3').innerText(),'Equipo B');
  release();
  await quick.waitFor({state:'detached'});
  assert.equal(await page.locator('#search-bar').inputValue(),'Equipo B');
  assert.equal(await page.locator('#productos-container article h3').innerText(),'Equipo B');
  assert.equal(await page.locator('.pth-home-intro').isVisible(),false);
  await page.locator('#productos-container button[data-shop="add"],#productos-container button[onclick*="addProductFromCard"]').click();
  await page.waitForFunction(()=>cart.length===1&&cart[0].id==='pB');
 });
});

test('fast child referral never shows base price, public history or hidden products and opens verified detail',async()=>{
 await firstScreen(async({page,quick,release})=>{
  await quick.locator('article strong').first().waitFor();
  assert.equal(await quick.locator('article').count(),1);
  assert.equal(await quick.locator('article strong').innerText(),'$139 USD');
  assert.equal(await quick.locator('article h3').innerText(),'Equipo A');
  await quick.getByRole('button',{name:'Ver detalles de Equipo A'}).click();
  release();
  await page.locator('#detail-modal').waitFor({state:'visible'});
  assert.equal(await page.locator('#detail-name').innerText(),'Equipo A');
  assert.deepEqual(await page.evaluate(()=>productosRaw.map(p=>[p.id,p.precio])),[['pA',139]]);
  assert.equal(await page.evaluate(()=>PTHAffiliate.checkoutReference()),'22222222-2222-4222-8222-222222222222');
 },{seller:true});
});

test('on a failed price lookup the fast referral cannot fall back to public prices',async()=>{
 await firstScreen(async({quick})=>{
  await quick.getByText('Comprobando el catálogo con la tienda…').waitFor();
  assert.equal(await quick.locator('article').count(),0);
 },{seller:true,priceFailure:true});
});

test('a recent public copy is labelled until fresh prices arrive, without replacing the offline copy with partial data',async()=>{
 await firstScreen(async({page,quick,releaseProducts})=>{
  await quick.getByText('Por confirmar').waitFor();
  assert.equal(await quick.locator('article h3').innerText(),'Solo copia');
  assert.equal(await quick.getAttribute('data-confirmed'),null);
  releaseProducts();
  await quick.getByText('Equipo A').waitFor();
  assert.equal(await quick.locator('article').count(),2);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pth_offline_public_catalog_v1')).products[0].id),'pC');
 },{cached:true});
});

test('first thumbnails decode before core, load once per visible group and survive the full shop',async()=>{
 await firstScreen(async({page,quick,requests,release})=>{
  const batches=()=>requests.filter(path=>path.includes('/mini/'));
  await page.waitForFunction(()=>document.querySelectorAll('#pth-quick[data-confirmed] img').length>=2);
  const image=quick.locator('article img').first();
  assert.ok(await image.evaluate(img=>img.complete&&img.naturalWidth>0));
  const cover=require('../img_productos/optimized/mini/0.json');
  const first=Object.keys(cover.photos)[0];
  const src='data:image/webp;base64,'+cover.photos[first];
  const firstRow=quick.locator('article').filter({hasText:'Equipo A'});
  assert.equal(await firstRow.locator('img').getAttribute('src'),src);
  assert.deepEqual(batches(),['/img_productos/optimized/mini/0.json']);
  if (Object.keys(cover.index).length) {
   await quick.locator('input').fill('Equipo Z11');
   await quick.locator('article img').waitFor();
   assert.equal(batches().length,2);
   assert.notEqual(await quick.locator('article img').getAttribute('src'),src);
  }
  await quick.locator('input').fill('Equipo A');
  await firstRow.locator('img').waitFor();
  release();
  await quick.waitFor({state:'detached'});
  const full=page.locator('#productos-container .pth-photo-button');
  await full.scrollIntoViewIfNeeded();
  await full.locator('img').waitFor();
  assert.equal(await full.locator('img').getAttribute('src'),src);
  assert.equal(batches().filter(p=>p.endsWith('/0.json')).length,1);
  assert.ok(!requests.includes('/js/image-variants.js'));
  await full.click();
  await page.waitForFunction(()=>!!window.PTH_IMAGE_VARIANTS);
  await full.waitFor({state:'detached'});
 },{photos:true});
});

test('a failed preview cannot block search or prices and never triggers a full photo download',async()=>{
 await firstScreen(async({quick,requests})=>{
  await quick.locator('input').fill('Equipo A');
  await quick.getByText('Sin miniatura').waitFor();
  assert.match(await quick.locator('article strong').innerText(),/USD/);
  assert.equal(await quick.locator('img').count(),0);
  assert.deepEqual(requests.filter(path=>path!=='/assets/icon-logo-96.webp' &&
    (path.includes('image-variants')||/\.(?:webp|png|avif|jpe?g)$/i.test(path))),[]);
 },{photos:'failure'});
});

// The photo repository produces this asset before the next grouped refresh.
test('a new product can use its standalone WebP without downloading the original',async()=>{
 await firstScreen(async({page,quick,requests,release})=>{
  const expected='/paratuhogar/paratuhogar-fotos/main/miniaturas/f05e847b41a6c3342bc8f84bc050a3254b19f073acfb07dfb1b1bc23b33dcae4.webp';
  const row=quick.locator('article').filter({hasText:'Equipo A'});
  await row.locator('img').waitFor();
  assert.ok(await row.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0));
  assert.match(await row.locator('strong').innerText(),/USD/);
  await quick.locator('input').fill('Equipo A');
  await row.locator('img').waitFor();
  release();
  await quick.waitFor({state:'detached'});
  const full=page.locator('#productos-container .pth-photo-button');
  await full.scrollIntoViewIfNeeded();
  await full.locator('img').waitFor();
  assert.deepEqual(requests.filter(path=>path.includes('paratuhogar-fotos')), [expected]);
  assert.equal(requests.includes('/js/image-variants.js'),false);
 },{photos:'new'});
});

test('a product saved during compression keeps its price and picks up the new thumbnail automatically',async()=>{
 await firstScreen(async({quick,requests})=>{
  const row=quick.locator('article').filter({hasText:'Equipo A'});
  await row.getByText('Preparando foto…').waitFor();
  assert.match(await row.locator('strong').innerText(),/USD/);
  await row.locator('img').waitFor();
  assert.equal(requests.filter(path=>path.includes('paratuhogar-fotos')).length,2);
  assert.equal(requests.includes('/js/image-variants.js'),false);
 },{photos:'pending'});
});

test('the newest 16 products arrive first and an in-progress search finds later products once loaded',async()=>{
 await firstScreen(async({quick,releaseProducts})=>{
  await quick.getByText(/Cargando más productos/).waitFor();
  assert.equal(await quick.locator('article').count(),16);
  await quick.locator('input').fill('Equipo 27');
  assert.doesNotMatch(await quick.locator('.qstatus').innerText(),/Sin resultados/);
  releaseProducts();
  await quick.getByText('Equipo 27',{exact:true}).waitFor();
  assert.equal(await quick.locator('article').count(),1);
  await quick.locator('input').fill('');
  await quick.getByText(/28 productos/).waitFor();
  await quick.getByRole('button',{name:'Ver más productos'}).click();
  const titles=await quick.locator('h3').allTextContents();
  assert.equal(titles.length,28);
  assert.equal(new Set(titles).size,28);
 },{paged:true});
});

test('when the full list is interrupted the first page stays searchable and identifies partial results',async()=>{
 await firstScreen(async({quick,releaseProducts})=>{
  await quick.getByText(/Cargando más productos/).waitFor();
  releaseProducts();
  await quick.getByText(/Catálogo parcial/).waitFor();
  await quick.locator('input').fill('Equipo A');
  assert.equal(await quick.locator('article').count(),1);
  assert.match(await quick.locator('article strong').innerText(),/100 USD/);
  assert.match(await quick.locator('.qstatus').innerText(),/Catálogo parcial/);
 },{paged:'fail'});
});
