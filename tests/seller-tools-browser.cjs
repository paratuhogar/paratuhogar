// Real storefront, verification gateway, rates and libraries. No external writes or messages.
const {chromium,webkit}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const out=process.env.PTH_SELLER_OUTPUT;
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=process.env.PTH_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
 for(const width of [390,320,1280]){
  const f=await startFixture(),rows=f.f.rows;
  const context=await browser.newContext({colorScheme:process.env.PTH_DARK?'dark':'light',viewport:{width,height:850},isMobile:width<700,hasTouch:width<700,serviceWorkers:'block'});
  try{
   const p=await context.newPage(),errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.warn(e.message)});
   p.setDefaultTimeout(7000);
   const shot=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await p.waitForTimeout(300);await p.screenshot({path:path.join(out,'ventas-'+width+'-'+name+'.png')})}};
   const [a,b]=rows.productos;
   Object.assign(a,{nombre:'Lavadora automática CHiQ 10 kg',categoria:'LAVADORAS',thumbnail:'Lavadorachiq10kg.jpg',image1:'Lavadorachiq10kgopen.jpg',garantia:'3 meses',precio:260,precio_flexible:'SI',tamaño_envio:'Mediano'});
   Object.assign(b,{nombre:'Lavadora automática Samsung Inverter 9 kg',categoria:'LAVADORAS',thumbnail:'LavadoraAuto9kgInverter.jpg',garantia:'1 mes',precio:300,tamaño_envio:'Grande'});
   const price={gestor:f.actors.a.nombre,producto_id:a.id,nuevo_precio:270,visible_subgestor:true,comision_subgestor:3};
   rows.precios_personalizados.push(price);
   rows.tarifas_mensajeria.push({municipio:'Plaza de la Revolución',localidad:'Vedado',precio_pequeno:3,precio_mediano:5,precio_grande:10},
    {municipio:'Playa',localidad:'Miramar',precio_pequeno:5,precio_mediano:7,precio_grande:15});
   await context.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.hostname==='raw.githubusercontent.com'){
     const file=path.join(process.env.PTH_TEST_PHOTOS||'',path.basename(u.pathname));
     const photo=fs.existsSync(file)?file:path.join(root,'assets/icon-logo-96.webp');
     return r.fulfill({path:photo,headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if(u.origin!==f.origin)return r.abort();
    const file=path.join(root,u.pathname);
    if(/^\/(assets\/(fonts\/|icon-logo)|img_productos\/optimized\/)/.test(u.pathname)&&fs.existsSync(file))return r.fulfill({path:file});
    return r.continue();
   });
   await p.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v] of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
    Object.defineProperty(navigator,'canShare',{value:()=>innerWidth!==320});
    Object.defineProperty(navigator,'share',{value:async data=>{window.shared={text:data.text,type:data.files[0].type}}});
    window.open=url=>{window.opened=url};
   },{actor:f.actors.a,token:f.tokens.a,until:f.until});
   await p.goto(f.origin);
   await p.waitForFunction(()=>window.PTHGestorOrder?.ready&&window.PTHSellerTools);
   await p.click('#tab-cat');
   const search=p.locator('#search-bar'),cards=p.locator('article.qo-card');
   const first=cards.filter({hasText:'CHiQ'}),second=cards.filter({hasText:'Samsung'});
   const match=async n=>p.waitForFunction(n=>document.querySelectorAll('article.qo-card').length===n,n);
   const c=s=>p.locator(s).first().click();
   const valid=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.qo-card,#qc-dialog[open],.qc-offer')].every(el=>el.scrollWidth<=el.clientWidth+1)),'responsive layout');
   const choice='[data-qa=compare]',sheet='#qc-dialog';
   await search.fill('busco una labadora hasta $320 con mensajería');
   await p.waitForFunction(()=>!!window.MiniSearch);await match(2);
   await c('#qc-match button');await p.fill('#qr-search','Vedado');await c('#qr-list [data-use]');
   await p.waitForFunction(()=>document.getElementById('qc-match').textContent.includes('con entrega'));
   await search.fill('labadora hasta $300');await match(1);
   assert.match(await first.innerText(),/275/);
   await search.fill('labadora hasta $310 en Miramar');
   await p.waitForFunction(()=>document.querySelector('.qo-card [data-qa=delivery]')?.textContent.includes('277'));
   await match(1);
   await search.fill('labadora hasta $310 en el Vedado');await match(2);
   assert.match(await second.innerText(),/310/);
   await search.fill('labadora hasta $320');await match(2);
   await first.locator('.qo-photo').click();await p.waitForSelector('.qc-lightbox.pswp--open');
   // The second slide is mounted only once PhotoSwipe has finished opening.
   await p.waitForFunction(()=>document.querySelectorAll('.pswp--zoom-allowed .pswp__zoom-wrap').length>=2);
   await c('.pswp__button--zoom');
   await p.waitForSelector('.pswp--zoomed-in');
   await c('.pswp__button--arrow--next');
   await p.waitForFunction(()=>document.querySelector('.pswp__counter')?.textContent.trim().startsWith('2'));
   await p.waitForFunction(()=>document.querySelector('.pswp__item[aria-hidden="false"] img.pswp__img')?.naturalWidth>0);
   await shot('foto');
   await c('.pswp__button--close');await p.waitForSelector('.qc-lightbox',{state:'detached'});
   await first.locator(choice).click();await second.locator(choice).click();await valid();
   await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await shot('catalogo');
   await c('#qc-tray [data-c=show]');await valid();await shot('comparacion');
   assert.deepEqual(await p.locator('.qc-totals small').allTextContents(),['Total con entrega','Total con entrega']);
   assert.ok(await p.evaluate(()=>{
    const prices=document.querySelector('.qc-totals'),detail=document.querySelector('.qc-spec');
    return prices.getBoundingClientRect().bottom<=detail.getBoundingClientRect().top &&
      parseFloat(getComputedStyle(prices.querySelector('strong')).fontSize)>parseFloat(getComputedStyle(detail).fontSize);
   }),'the delivered totals should precede the detail rows and use larger type');
   const checkText=async text=>{
    assert.match(text,/275/);assert.match(text,/310/);assert.match(text,/35/);
    assert.doesNotMatch(text,/comisi|ganancia|cliente privado|Synthetic|260|gestor/i);
   };
   await checkText(await p.locator('.qc-offer').innerText());
   await c('[data-c=zone]');await p.fill('#qr-search','miramar');await c('#qr-list [data-use]');
   assert.match(await p.locator('.qc-offer').innerText(),/38/);
   await c('[data-c=zone]');await p.fill('#qr-search','Vedado');await c('#qr-list [data-use]');
   await c('[data-c=prepare]');
   try{await p.waitForSelector('.qc-chat img',{timeout:10000})}
   catch(e){console.log('Preparation:',await p.locator(sheet).innerText());throw e}
   await p.locator('.qc-chat img').evaluate(el=>el.decode());await valid();await shot('whatsapp');
   await c('.qc-chat summary');await checkText(await p.innerText('.qc-chat p'));await c('.qc-chat summary');
   assert.ok(await p.locator('.qc-chat img').evaluate(img=>img.naturalWidth===1080&&img.naturalHeight>600));
   await c('[data-c=copy]');await checkText(await p.evaluate(()=>window.copied));
   await c('[data-c=share]');
   if(width===320)assert.match(await p.evaluate(()=>window.opened),/^https:\/\/wa\.me\//);
   else{assert.equal(await p.evaluate(()=>window.shared.type),'image/png');await checkText(await p.evaluate(()=>window.shared.text))}
   const download=p.waitForEvent('download');await c('[data-c=save]');const file=await download;
   assert.match(file.suggestedFilename(),/\.png$/);if(out)await file.saveAs(path.join(out,'ventas-'+width+'-png.png'));
   await c('[data-c=back]');price.nuevo_precio=299;
   await c('[data-c=prepare]');await p.waitForSelector('[data-c=refresh]');
   assert.equal(await p.locator('.qc-chat').count(),0);
   assert.equal(await p.evaluate(()=>cart.length),0);
   assert.equal(f.f.writes,0);assert.deepEqual(errors,[]);
   await p.evaluate(()=>window.PTHSecureData.clearSession());
   assert.equal(await p.locator('#qc-dialog[open]').count(),0);
   assert.equal(await p.locator('#qc-tray').isVisible(),false);
   console.log('PASS',width,'search, exact price and delivery, zone, gallery, export, handoff, stale price, session and empty cart');
  }finally{await context.close();await f.close()}
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
