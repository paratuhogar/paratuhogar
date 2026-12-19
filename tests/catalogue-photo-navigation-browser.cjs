// Real shipped UI/SDK, loopback data only; no real accounts, orders or prices.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');

(async()=>{
 const fixture=await startFixture();
 const base=fixture.f.rows.productos[1];
 for(let i=0;i<58;i++)fixture.f.rows.productos.push({...base,id:randomUUID(),nombre:'Equipo energía '+String(i).padStart(2,'0')});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
  for(const width of [390,1280]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block'});
   await context.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
   await context.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   },{actor:fixture.actors.a,token:fixture.tokens.a,until:fixture.until});
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());
   const ready=async()=>{
    await p.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===60&&window.currentUserData?.nombre==='Synthetic seller A');
    await p.waitForFunction(()=>document.getElementById('tab-dash').getAttribute('aria-pressed')==='true'||document.getElementById('tab-cat').getAttribute('aria-pressed')==='true');
    await p.locator('#tab-cat').click();
   };
   const open=async()=>{
    await p.locator('#productos-container article').filter({hasText:'Equipo B'}).getByText('Ver información completa',{exact:true}).click();
    await p.locator('#detail-main-img').click();
    await p.locator('#detail-image-preview').waitFor({state:'visible'});
   };
   const checkView=async y=>{
    assert.equal(await p.evaluate(()=>activeCategory),'ENERGIA');
    await p.waitForFunction(y=>Math.abs(scrollY-y)<5,y);
    assert.equal(await p.locator('#detail-modal').isVisible(),false);
    assert.equal(await p.locator('#detail-image-preview').isVisible(),false);
   };
   await p.goto(fixture.origin+'/__storage');
   await p.goto(fixture.origin,{waitUntil:'domcontentloaded'});await ready();
   await p.locator('.qo-card').first().waitFor();
   if (width < 768) {
    await p.locator('[data-categories]').click();
    await p.locator('#qo-sheet [data-category="ENERGIA"]').click();
   } else await p.locator('#category-list button').filter({hasText:'ENERGIA'}).click();
   await open();const y=await p.evaluate(()=>scrollY);
   // Regression: Back must close the zoom, not leave it covering the catalogue.
   await p.goBack();
   await p.locator('#detail-image-preview').waitFor({state:'hidden'});
   assert.equal(await p.locator('#detail-modal').isVisible(),true);
   assert.equal(await p.evaluate(()=>activeCategory),'ENERGIA');
   await p.goBack();await checkView(y);
   // Forward restores the same two layers without adding navigation entries.
   await p.goForward();await p.locator('#detail-modal').waitFor({state:'visible'});
   await p.goForward();await p.locator('#detail-image-preview').waitFor({state:'visible'});
   await p.getByRole('button',{name:'Cerrar imagen ampliada',exact:true}).click();
   await p.locator('#detail-image-preview').waitFor({state:'hidden'});
   await p.waitForFunction(()=>history.state?.pthProductView?.layer!=='image');
   await p.locator('#detail-modal [aria-label="Volver al catálogo"]').click();await checkView(y);
   await p.reload({waitUntil:'domcontentloaded'});await ready();await checkView(y);
   // Returning from a deep page must retain enough products to reach that spot.
   await p.getByRole('button',{name:/Cargar más productos/}).click();
   assert.equal(await p.locator('#productos-container article').count(),48);
   await p.locator('#productos-container article').nth(40).getByText('Ver información completa',{exact:true}).click();
   const deepY=await p.evaluate(()=>scrollY);
   await p.locator('#detail-main-img').click();
   await p.getByRole('button',{name:'Cerrar imagen ampliada',exact:true}).click();
   await p.waitForFunction(()=>history.state?.pthProductView?.layer!=='image');
   await p.locator('#detail-modal [aria-label="Volver al catálogo"]').click();await checkView(deepY);
   await p.reload({waitUntil:'domcontentloaded'});await ready();await checkView(deepY);
   assert.equal(await p.locator('#productos-container article').count(),48);
   // Two fast closing gestures must not stack traversals past the catalogue.
   await open();
   await p.evaluate(()=>{closeDetailImagePreview();closeDetail();});
   const leftCatalogue=await p.waitForURL('**/__storage',{timeout:700}).then(()=>true,error=>{if(error.name!=='TimeoutError')throw error;return false;});
   assert.equal(leftCatalogue,false,'rapid X then return must not leave the catalogue');
   await p.waitForURL(fixture.origin+'/');
   assert.equal(await p.evaluate(()=>activeCategory),'ENERGIA');
   // An explicit shared department wins over an older per-tab view.
   await p.goto(fixture.origin+'/?catalog_category=HOGAR',{waitUntil:'domcontentloaded'});await ready();
   assert.equal(await p.evaluate(()=>activeCategory),'HOGAR');
   assert.equal(await p.locator('#productos-container article').count(),1);
   // The same explicit department must not wipe its own saved deep position.
   await p.goto(fixture.origin+'/?catalog_category=ENERGIA',{waitUntil:'domcontentloaded'});await ready();
   await p.getByRole('button',{name:/Cargar más productos/}).click();
   await p.locator('#productos-container article').nth(40).getByText('Ver información completa',{exact:true}).click();
   const sharedY=await p.evaluate(()=>scrollY);
   await p.locator('#detail-modal [aria-label="Volver al catálogo"]').click();
   await p.waitForURL(fixture.origin+'/?catalog_category=ENERGIA');
   await p.reload({waitUntil:'domcontentloaded'});await ready();
   assert.equal(await p.locator('#productos-container article').count(),48,'reloading the same shared department retains pagination');
   await checkView(sharedY);
   assert.deepEqual(errors,[]);
   await context.close();console.log('PASS photo/category navigation '+width+': Back, Forward, X, return, reload, deep pagination and explicit shared department');
  }
  assert.equal(fixture.f.writes,0,'navigation cannot submit orders or financial writes');
 }finally{await browser.close();await fixture.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
