// PTH_PDF_LIBS points to local copies of the jsPDF 2.5.1 and AutoTable 3.5.28
// bundles used by internal-assets.js. Only synthetic orders and loopback requests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),{startFixture}=require('./fixtures/offline-normal-http.cjs');
const directory=process.env.PTH_PDF_LIBS,output=process.env.PTH_PDF_OUTPUT;
const seller={slug:'sample1',tel:'5350000001'};
const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
(async()=>{
 const f=await startFixture(),rows=f.f.rows,a=f.actors.a;
 a.id=rows.pth_secure_sessions[0].gestor_id=rows.pth_feedback_announcement_ack[0].gestor_id=id;
 Object.assign(a,{telefono:seller.tel,nombre_publico:'Asesor de ventas'});
 const otherId='bbbbbbbb-bbbb-4bbb-abbb-bbbbbbbbbbbb';
 Object.assign(f.actors.b,{id:otherId,nombre_publico:'Gestora original'});
 const [washer,fan]=rows.productos;
 Object.assign(washer,{nombre:'Lavadora automática 10kg CHiQ',categoria:'LAVADORAS',thumbnail:'Lavadorachiq10kg.jpg',garantia:'3 meses',precio:270});
 Object.assign(fan,{nombre:'Ventilador recargable 12" EKO',categoria:'VENTILADORES',thumbnail:'ventilador-recargable-12-eko-premium-20261026.webp',garantia:'1 mes',precio:55});
 const order={id:'demo',cliente:'Laura Pérez',ci:'SECRET-ID',fecha:'2026-12-21T17:00:00Z',orden_dia:'PTH-DEMO-024',gestor:a.nombre,
  direccion:'Vedado (Plaza de la Revolución) [NOTA: interna [PAGO: USD (Efectivo)]]',municipio:'La Habana',
  total:335,costo_mensajeria:10,producto:'1x '+washer.nombre+' [USD] + 1x '+fan.nombre+' [USD]',
  garantia_venta:washer.nombre+': 3 meses | '+fan.nombre+': 1 mes'};
 const browser=process.env.PTH_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
 for(const width of [390,320,1280]){
  const ctx=await browser.newContext({acceptDownloads:true,serviceWorkers:'block',viewport:{width,height:840},isMobile:width<768,hasTouch:width<768});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push(d.message());d.dismiss()});
  await ctx.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='cdnjs.cloudflare.com'&&/jspdf.*\.js$/.test(u.pathname))return route.fulfill({path:path.join(directory,path.basename(u.pathname)),contentType:'application/javascript'});
   if(u.pathname.endsWith('/rest/v1/short_links')){
    assert.equal(route.request().method(),'GET');
    const original=u.searchParams.get('original_url').slice(3);
    const owner=width===1280?f.actors.b:a;
    assert.equal(new URL(original).searchParams.get('ref'),owner.id);
    return route.fulfill({json:[{original_url:original,slug:width===1280?'sample2':seller.slug,gestor:owner.nombre}]});
   }
   if(u.origin!==f.origin)return route.abort();
   if(/^\/(icons\/(?:icon-192\.png|brand-whatsapp\.svg)|assets\/icon-logo-96\.webp|log\.jpeg|img_productos\/optimized\/|assets\/fonts\/)/.test(u.pathname))return route.fulfill({path:path.join(process.cwd(),u.pathname)});
   return route.continue();
  });
  await page.addInitScript(({actor,token,until})=>{
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
   localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   Object.defineProperty(navigator,'canShare',{value:({files})=>innerWidth!==320&&files[0].type==='application/pdf'});
   Object.defineProperty(navigator,'share',{value:async({files})=>{if(!navigator.userActivation.isActive)throw Error('No click');window.shared=Array.from(new Uint8Array(await files[0].arrayBuffer()))}});
  },{actor:a,token:f.tokens.a,until:f.until});
  page.setDefaultTimeout(10000);
  await page.goto(f.origin);
  await page.waitForFunction(()=>window.PTHGestorOrder?.ready&&window.currentUserData?.nombre==='Synthetic seller A'&&productosRaw.length===2);
  assert.equal(await page.evaluate(()=>Boolean(window.PTHOrderDocument)),false);
  await page.evaluate(async order=>{
   window.PTH_IMAGE_VARIANTS={'Lavadorachiq10kg.jpg':{webp360:'/img_productos/optimized/9b11bb23625a28e0-360.webp'},'ventilador-recargable-12-eko-premium-20261026.webp':{webp360:'/img_productos/optimized/252f738fdaf6e5ef-360.webp'}};
   if(innerWidth===1280){
    // Simulate an administrator printing somebody else's order.
    window.isAdmin=true;pedidosRawAdmin=[order];inventoryRawAdmin=productosRaw;
   }else myOrdersData=[order];
   await prepararPDFDesdeHistorial(order.id,'compartir');
  },width===1280?{...order,gestor:f.actors.b.nombre}:order);
  assert.deepEqual(errors,[]);
  const dialog=page.locator('#pth-prefactura');
  await dialog.waitFor();
  assert.equal(await dialog.locator('h2').innerText(),'Factura lista');
  assert.match(await dialog.innerText(),/335 USD/);
  if(width===1280)assert.match(await dialog.innerText(),/Gestora original/);
  assert.doesNotMatch(await dialog.innerText(),/No se pudo verificar/);
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(output)await page.screenshot({path:path.join(output,'prefactura-'+width+'.png')});
  const share=dialog.locator('[data-share]');
  assert.equal(await share.isVisible(),width!==320);
  if(width!==320){
   await share.click();await page.waitForFunction(()=>!!window.shared);
  }
  const ready=page.waitForEvent('download');await dialog.locator('[data-save]').click();
  const file=await ready,bytes=fs.readFileSync(await file.path());
  assert.equal(file.suggestedFilename(),'Factura_PTH-DEMO-024.pdf');
  if(width!==320)assert(bytes.equals(Buffer.from(await page.evaluate(()=>window.shared))));
  if(output)fs.writeFileSync(path.join(output,'order-'+width+'.pdf'),bytes);
  await dialog.locator('header button').click();await dialog.waitFor({state:'detached'});
  if(width===390){
   const downloaded=page.waitForEvent('download');
   await page.evaluate(async order=>{
    const lines=Array.from({length:16},(_,i)=>({nombre:'Artículo '+i+' con un nombre descriptivo de varias palabras y más detalles',price:10,qty:1,garantia:'1 año'}));
    await generarComprobanteVenta({...order,referencias:['RO-12','AA-1'],direccion:'Almacén',sellerKey:order.gestor,items:lines,totalUSD:155.5,cupon:'SOL',descuento:4.5,recogida:true,pago:'Zelle'},'descargar');
   },order);
   const long=await downloaded;assert.equal(long.suggestedFilename(),'Factura_RO-12_AA-1.pdf');
   if(output)await long.saveAs(path.join(output,'long.pdf'));
  }
  assert.deepEqual(errors,[]);assert.equal(f.f.writes,0);
  console.log('PASS',width,'history, affiliate, native sharing or fallback, download');
  await ctx.close();
 }
 }finally{await browser.close();await f.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
