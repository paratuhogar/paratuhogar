// The actual storefront and static page. No production session, order or outgoing message.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const slug='/producto/nevera-7-pies-haitech/';
const photo='NeveraHaitech5.6pies.jpg';
const asset=process.env.PTH_TEST_PHOTO || path.join(root,'img_productos/optimized',
 fs.readdirSync(path.join(root,'img_productos/optimized')).find(x=>x.endsWith('-720.webp')));
const capture=async(page,name)=>{
 if(process.env.PTH_SHOTS) await page.screenshot({path:path.join(process.env.PTH_SHOTS,name+'.png')});
};
(async()=>{
 const fixture=await startFixture();
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
  const order=randomUUID();
  const a=fixture.actors.a;
  a.id=fixture.f.rows.pth_secure_sessions[0].gestor_id=fixture.f.rows.pth_feedback_announcement_ack[0].gestor_id=randomUUID();
  a.nombre='Sofía Pérez';
  fixture.f.rows.pedidos.find(r=>r.id==='own-a').gestor=a.nombre;
  Object.assign(fixture.f.rows.productos[1],{thumbnail:'Refrigeradorroyal7.3.png',nombre:'Refrigerador 7.3 pies Royal',precio:370,categoria:'MUNDO FRIO'});
  const first=fixture.f.rows.productos[0];
  Object.assign(first,{nombre:'Nevera 5.6 pies Haitech',categoria:'MUNDO FRIO',precio:250,comision:20,thumbnail:photo,garantia:'1 mes',mensajeria:'Mensajería por costo adicional'});
  fixture.f.rows.pedidos.push({...fixture.f.rows.pedidos.find(r=>r.id==='own-a'),id:order,cliente:'Compra por enlace',origen:'Enlace Compartido',producto:first.nombre,estado:'Pendiente'});
  for(const width of [390,1280]){
   const c=await browser.newContext({viewport:{width,height:width===390?844:900},colorScheme:'dark',serviceWorkers:'block'});
   const p=await c.newPage(),errors=[],photos=[],notices=[];
   p.on('pageerror',err=>errors.push(err.message));
   p.on('console',msg=>{if(msg.text().includes('aviso de pedido')) console.log(msg.text());});
   p.on('dialog',d=>d.dismiss());
   p.setDefaultTimeout(6500);
   let read=false,welcome=true,delayNotice;
   const links=[];
   await c.route('**/*',async r=>{
    const url=new URL(r.request().url());
    if(url.pathname.includes('/miniaturas/')&&process.env.PTH_TEST_MINI)return r.fulfill({path:process.env.PTH_TEST_MINI,headers:{'access-control-allow-origin':'*'}});
    if(url.pathname.endsWith('/'+photo)){photos.push(url.href);return r.fulfill({path:asset});}
    if(url.origin!==fixture.origin)return r.abort();
    if(url.pathname===slug)return r.fulfill({path:path.join(root,slug,'index.html')});
    if(url.pathname==='/rest/v1/short_links'){
     if(r.request().method()==='POST'){links.push(r.request().postDataJSON()[0]);return r.fulfill({status:201,body:''});}
     return r.fulfill({json:[]});
    }
    if(/^\/(assets\/(fonts\/|icon-logo)|img_productos\/optimized\/)/.test(url.pathname)&&fs.existsSync(path.join(root,url.pathname)))return r.fulfill({path:path.join(root,url.pathname)});
    if(url.pathname==='/functions/v1/studio-library')return r.fulfill({json:{revision:1,preferences:{}}});
    if(url.pathname==='/functions/v1/order-notices'){
     const data=r.request().postDataJSON();
     if(delayNotice)await delayNotice;
     notices.push(data);
     if(r.request().headers().authorization!=='Bearer '+fixture.tokens.a)return r.fulfill({status:401});
     if(data.seen.includes(order))read=true;
     if(data.welcomeSeen)welcome=false;
     return r.fulfill({json:{purchases:read?[]:[[order],['own-b']],welcome}});
    }
    return r.continue();
   });
   await p.goto(fixture.origin+slug);
   assert.equal(await p.locator('html.dark').count(),1);
   assert.equal(await p.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(12, 21, 36)');
   assert.equal(await p.locator('#pth-theme').getAttribute('aria-label'),'Activar modo claro');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.equal(notices.length,0);
   assert.equal(await p.locator('link[href*="night.css"]').count(),0);
   await capture(p,'ficha-'+width);
   await p.locator('#pth-theme').click();
   await p.reload();
   assert.equal(await p.locator('html.light').count(),1);
   await p.locator('#pth-theme').click();
   await p.emulateMedia({colorScheme:'light'});
   await p.evaluate(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true',pth_data_saving_v1:'off'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   },{actor:a,token:fixture.tokens.a,until:fixture.until});
   photos.length=0;
   await p.goto(fixture.origin,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.currentUserData?.nombre==='Sofía Pérez'&&typeof productosRaw!=='undefined'&&productosRaw.length===2);
   assert.equal(await p.locator('html.dark').count(),1);
   const banner=p.locator('#referral-notice');
   await banner.waitFor({state:'visible'}).catch(async error=>{
    console.log('diagnostic',errors,notices,await p.evaluate(()=>({ready:commissionAccount?.ordersReady,started:commissionAccount?.noticesStarted,orders:myOrdersData.map(r=>r.id),current:isCommissionAccountCurrent(commissionAccount)})));
    throw error;
   });
   assert.match(await banner.innerText(),/Nuevo pedido por tu enlace/i);
   assert.equal(photos.length,0,'catalogue did not request an original');
   const welcomeCard=p.locator('#referral-welcome');
   await welcomeCard.waitFor().catch(async error=>{
    console.log('visible panels',await p.evaluate(()=>[...document.querySelectorAll('dialog[open], [aria-modal="true"], .fixed.inset-0')].filter(i=>i.getClientRects().length).map(i=>i.id)));
    throw error;
   });
   assert.ok(await welcomeCard.evaluate(el=>el.open&&el.matches(':modal')&&el.contains(document.activeElement)));
   assert.match(await welcomeCard.innerText(),/100 %/);
   assert.match(await welcomeCard.innerText(),/la comisión es tuya\./);
   assert.equal(await welcomeCard.locator('mark').innerText(),'dentro de 10 años, también.');
   assert.match(await welcomeCard.innerText(),/El cliente es tuyo\. Nosotros protegemos esa relación\./);
   assert.doesNotMatch(await welcomeCard.innerText(),/única tienda/i);
   assert.ok(await welcomeCard.evaluate(el=>el.scrollWidth<=el.clientWidth));
   if(width>=390)assert.ok(await welcomeCard.evaluate(el=>el.scrollHeight<=el.clientHeight));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await p.evaluate(()=>document.fonts.ready);
   await p.waitForFunction(()=>document.querySelector('#referral-welcome img')?.complete);
   await capture(p,'bienvenida-'+width);
   const crossTabTheme=value=>p.evaluate(value=>dispatchEvent(new StorageEvent('storage',{key:'pth-theme',newValue:value})),value);
   await crossTabTheme('light');
   await p.locator('html.light').waitFor();
   await capture(p,'bienvenida-clara-'+width);
   await crossTabTheme('dark');
   await p.evaluate(()=>{
    window.open=()=>({location:{replace:url=>window.shared=url},close:()=>{}});
    window.result='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.result=text}});
   });
   if(width===390){
    await welcomeCard.locator('[data-share]').click();
    await p.waitForFunction(()=>window.shared);
    const destination=new URL(await p.evaluate(()=>window.shared));
    assert.equal(destination.host,'wa.me');
    assert.ok(links.some(link=>destination.searchParams.get('text').includes('?s='+link.slug)));
   }else{
    await welcomeCard.locator('[data-copy]').click();
    await p.waitForFunction(()=>window.result.startsWith('https://paratuhogar.org/?s='));
   }
   assert.ok(links.some(link=>new URL(link.original_url).searchParams.get('ref')===a.id));
   await welcomeCard.waitFor({state:'detached'});
   await capture(p,'aviso-'+width);
   await banner.locator('[data-view]').click();
   await banner.waitFor({state:'hidden',timeout:3000}).catch(async error=>{
    console.log('diagnostic',errors,notices,await banner.innerText(),await p.evaluate(()=>({dash:!!window.PTHDashboard,filter:currentMyOrdersFilter,ready:commissionAccount?.ordersReady,started:commissionAccount?.noticesStarted})));
    throw error;
   });
   assert.deepEqual(notices,[{seen:[]},{seen:[],welcomeSeen:true},{seen:[order]}]);
   assert.equal(await p.locator('#list-mis-pedidos article').count(),1);
   assert.match(await p.locator('#list-mis-pedidos').innerText(),/Compra por enlace/);
   assert.ok(await p.locator('#list-mis-pedidos').isVisible());
   await p.locator('#my-orders-tabs button').first().click();
   assert.equal(await p.locator('#list-mis-pedidos article').count(),2);
   await p.evaluate(()=>showSection('catalogo'));
   await p.evaluate(name=>openDetail(name),first.nombre);
   await p.waitForFunction(()=>document.querySelector('#detail-main-img').naturalWidth>120);
   assert.equal(photos.length,1,'only selected original was requested');
   if(process.env.PTH_TEST_PHOTO)assert.equal(await p.locator('#detail-main-img').evaluate(i=>i.naturalWidth),1080);
   assert.equal(await p.locator('.detail-back').isVisible(),width<768);
   assert.equal(await p.locator('.detail-x').isVisible(),width>=768);
   assert.equal(await p.locator('#detail-related-section').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(30, 49, 75)');
   await capture(p,'detalle-'+width);
   // Wide DC-box photo: neither the 144px preview nor the full PNG is the
   // normal detail. Framing must follow the selected image, not the dialog.
   const box=await p.evaluate(async()=>{
    const img=document.getElementById('detail-main-img');
    const url=fixDriveUrl('cajacombinadoraspanelsolar.png');
    const saving=window.PTHDataSaving;
    const measure=async()=>{
     await PTHProductImages.detail(img,url);
     await img.decode();
     return {src:img.getAttribute('src'),width:img.naturalWidth,ratio:img.width/img.height,fit:getComputedStyle(img).objectFit};
    };
    const full=await measure();
    window.PTHDataSaving={enabled:()=>true};
    const small=await measure();
    window.PTHDataSaving=saving;
    return {full,small,zoom:PTHProductImages.detailSource(url)};
   });
   assert.equal(box.full.width,1664);
   assert.equal(box.full.fit,'cover');
   assert.ok(box.full.ratio>=.95&&box.full.ratio<1.8);
   assert.equal(box.zoom,box.full.src);
   assert.equal(box.small.width,360);
   const state=await p.evaluate(async original=>{
    const img=document.getElementById('detail-main-img');
    const src='/img_productos/optimized/1111111111111111-720.webp';
    window.PTH_IMAGE_VARIANTS={[original.split('/').pop()]:{webp720:src}};
    await PTHProductImages.detail(img,original);
    await new Promise((resolve,reject)=>{img.onload=resolve;setTimeout(()=>reject(Error('Failed to recover original')),3500);});
    const fallback=img.getAttribute('src');
    window.PTHDataSaving={enabled:()=>true};
    window.PTHMiniPhotos={preview:async()=>'/icons/product-placeholder.svg'};
    await PTHProductImages.detail(img,original);
    const saving=img.getAttribute('src');
    window.PTHDataSaving={enabled:()=>false};
    window.PTH_IMAGE_VARIANTS={};window.PTHPhotoMapSettled=false;
    let resume;
    window.PTHLoadPhotoMap=()=>new Promise(r=>resume=r);
    const pending=PTHProductImages.detail(img,original);
    window.PTHPhotoMapSettled=true;
    await PTHProductImages.detail(img,'https://other.invalid/untrusted.jpg');
    resume();await pending;
    return {fallback,saving,latest:img.getAttribute('src')};
   },photos[0]);
   assert.equal(state.fallback,photos[0]);
   assert.equal(await p.locator('#detail-main-img').evaluate(img=>getComputedStyle(img).objectFit),'scale-down');
   assert.equal(state.saving,'/icons/product-placeholder.svg');
   assert.equal(state.latest,state.saving);
   await p.reload({waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>typeof commissionAccount!=='undefined'&&commissionAccount?.noticesStarted);
   await p.waitForLoadState('networkidle');
   assert.deepEqual(notices.at(-1),{seen:[]});
   assert.equal(await banner.isVisible(),false);
   assert.equal(await welcomeCard.count(),0);
   // First visit without an order. Seeing the welcome alone is enough to remember it.
   welcome=true;
   const ack=p.waitForResponse(r=>r.url().endsWith('/order-notices')&&r.request().postDataJSON().welcomeSeen);
   await p.reload({waitUntil:'domcontentloaded'});
   await welcomeCard.waitFor();
   await ack;
   assert.equal(await banner.isVisible(),false);
   assert.equal(welcome,false);
   await welcomeCard.locator(width===390?'[data-skip]':'[data-close]').click();
   await welcomeCard.waitFor({state:'detached'});
   welcome=true;
   await p.reload({waitUntil:'domcontentloaded'});
   await welcomeCard.waitFor();
   await p.evaluate(()=>setCommissionAccount(null));
   assert.equal(await welcomeCard.count(),0);
   // A slow notification service must not delay catalog clicks or cover the cart.
   welcome=true;
   let release;
   delayNotice=new Promise(resolve=>{release=resolve;});
   const waiting=p.waitForRequest(r=>r.url().endsWith('/order-notices'));
   await p.reload({waitUntil:'domcontentloaded'});
   await waiting;
   try{
    await p.locator('.qo-card [data-qa=add]').first().click();
    await p.locator('#qo-summary [data-review]').click();
    await p.locator('#cart-modal').waitFor({state:'visible'});
   }finally{release();}
   await p.waitForLoadState('networkidle');
   assert.ok(await p.locator('#cart-modal').isVisible());
   assert.equal(await welcomeCard.count(),0);
   assert.equal(welcome,true);
   assert.deepEqual(errors,[]);
   await c.close();
   console.log('PASS',width,'theme, photo fallback, data saver, stale selection, order notices, history');
  }
 }finally{await browser.close();await fixture.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
