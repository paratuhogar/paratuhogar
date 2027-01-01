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
 fixture.f.rows.tarifas_mensajeria.push({municipio:'Playa',localidad:'Miramar',precio_pequeno:8,precio_grande:15,precio_mediano:null});
 fixture.f.rows.productos[3].categoria=fixture.f.rows.productos[0].categoria;
 fixture.f.rows.tarifas_mensajeria[0].precio_mediano=9;
 Object.assign(fixture.f.rows.productos[3],{tamaño_envio:'Mediano',nombre:'Refrigerador Sankey 9.5 pies',thumbnail:'Refrigerador9.5SankeyInverter.png'});
 const ref=randomUUID();
 fixture.f.rows.gestores.push({...fixture.actors.a, id:ref, nombre:'Paula',nombre_publico:'Paula Ríos',telefono:'5350000023'});
 const previous=fixture.f.rows.pedidos.find(p=>p.id==='own-a');
 Object.assign(previous,{producto:'Refrigerador Royal 7.3 pies',estado:'Pendiente',total:376,comision_total:50,cliente:'Laura Pérez',direccion:'N.º 124, Calle 12 (Centro) [NOTA: anterior]'});
 const browser=process.env.PTH_WEBKIT?await webkit.launch():await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
  for(const [width,seller] of [[390,false],[390,true],[320,false],[768,false],[1280,false]]){
   const context=await browser.newContext({colorScheme:process.env.PTH_DARK?'dark':'light',viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block'});
   await context.route('**/*',r=>{
    const url=new URL(r.request().url()),file=url.pathname.slice(1);
    if(url.origin===fixture.origin&&/^(assets\/(fonts\/|home-hero|icon-logo)|img_productos\/optimized\/)/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});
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
    assert.equal(await p.evaluate(()=>typeof window.PTHDashboard),'undefined');
    await p.evaluate(()=>showSection('dashboard'));
    await p.waitForSelector('#sec-dashboard[data-panel=resumen]');
    await p.waitForSelector('#gestor-today-panel');await shot('panel');
    assert.ok(await p.evaluate(()=>document.querySelector('#gestor-today-panel').getBoundingClientRect().top<480));
    assert.ok(!await p.isVisible('#pth-offline-work'));
    await click('#gestor-today-orders');
    assert.equal(await p.locator('#my-orders-tabs .active').innerText(),'Activos');
    await click('#btn-dash-resumen');
    await click('#dp-recent button');
    assert.equal(await p.locator('#my-orders-tabs .active').innerText(),'Todos');
    await p.waitForSelector('#list-mis-pedidos .dp-order');
    assert.doesNotMatch(await p.innerText('#list-mis-pedidos'),/undefined|NaN/);
    assert.match(await p.innerText('#list-mis-pedidos'),/376 USD/);
    await shot('orders');
    await p.fill('#search-mi-historial','perez');
    await p.getByRole('button',{name:'Entregados',exact:true}).click();
    assert.equal(await p.locator('.dp-order').count(),0);
    await p.getByRole('button',{name:'Pendientes',exact:true}).click();
    assert.equal(await p.locator('.dp-order').count(),1);
    await click('[data-order-action=options]');assert.ok(await p.isVisible('[data-order-action=share]'));
    await click('[data-order-action=options]');assert.ok(!await p.isVisible('[data-order-action=cancel]'));
    await click('[data-order-action=edit]');await p.waitForSelector('#modal-gestor-edit');
    await click('#modal-gestor-edit button');
    await p.fill('#search-mi-historial','');await click('#my-orders-tabs button:first-child');
    assert.equal(await p.locator('#btn-dash-pedidos').getAttribute('aria-pressed'),'true');
    await click('#btn-dash-comisiones');await p.waitForSelector('#sub-dash-comisiones');
    await click('#btn-dash-rendimiento');await p.waitForSelector('#gestor-kpi-active');
    await click('#btn-dash-precios');await p.waitForSelector('#dp-prices-filter input');
    await p.fill('#dp-prices-filter input','royal');
    await p.selectOption('#dp-prices-filter select','fijo');
    assert.equal(await p.locator('[data-price-kind]:visible').count(),0);
    await p.selectOption('#dp-prices-filter select','flexible');
    assert.equal(await p.locator('[data-price-kind]:visible').count(),1);
    assert.ok(await p.isVisible('#input-price-pA'));
    await shot('prices');
    await click('#btn-dash-mas');await p.waitForSelector('#dp-more');await shot('more');
    await click('.dp-group summary');assert.ok(await p.isVisible('[onclick="openGestorTool(\'mensaje\')"]'));
    await click('#btn-dash-resumen');await p.waitForSelector('#gestor-ranking');
    await click('#dp-return');await p.locator('.qo-card').first().waitFor();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width===390){
     await p.evaluate(()=>{
      lowConnectivity.saveDraft(newCartOwner,[{id:'pB',qty:1}]);
      renderLowConnectivityPanel();
     });
     await p.locator('#pth-low-data-panel [data-draft-units]').waitFor();
    }
    await p.evaluate(()=>addProductFromCard(productosRaw.find(p=>p.id==='pA').nombre));
   } else {
    await p.locator('.sf-card').first().waitFor();
    await checkPublic();
    await p.waitForFunction(()=>document.getElementById('sf-person').textContent.includes('Paula'));
    assert.match(await p.locator('#sf-person').innerText(),/Tu comercial/);
    assert.equal(await p.evaluate(()=>typeof window.PTHPaste),'undefined');
    assert.equal(await p.evaluate(()=>typeof window.PTHShopOptions),'undefined');
    assert.equal(await p.locator('#search-bar:visible,#sf-search:visible').count(),1);
    assert.ok(await p.isVisible('#sf-choose'));
    await shot('landing');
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
    assert.equal(await p.locator('.sf-landed').count(),0,'an unknown zone must not turn the unit price into a delivered total');
    await shot('store');
    await click('[data-shop="detail"]');
    await checkPublic();await shot('detail');
    await click('#sf-detail-cost [data-zone]');
    await p.selectOption('#sf-area','Centro Habana');await p.selectOption('#sf-place','Centro');
    assert.match(await p.innerText('#sf-quote'),/376 USD/);
    await shot('zone');await click('#sf-accept');
    assert.match(await p.innerText('#sf-detail-cost'),/376 USD/);
    await shot('delivery-price');
    await click('#sf-detail-cost [data-compare]');await checkPublic();
    assert.match(await p.innerText('#sf-options-dialog'),/376 USD/);await shot('compare');
    await click('#sf-pick');await p.selectOption('#sf-area','Playa');await p.selectOption('#sf-place','Miramar');await click('#sf-accept');
    assert.match(await p.innerText('#sf-options-dialog'),/376 USD/);
    assert.match(await p.innerText('#sf-options-dialog'),/Por confirmar/);
    assert.match(await p.innerText('.sf-compare-totals'),/Por confirmar/);
    assert.equal(await p.locator('.sf-compare-totals strong').count(),1,'a missing tariff cannot create a second total');
    await click('#sf-options-dialog [aria-label="Cerrar"]');
    await click('#detail-client-consult');await click('[data-question="1"]');
    assert.match(await p.inputValue('#sf-message'),/envío/);
    await checkPublic();await shot('ask');await click('#sf-dialog button[value=open]');
    const target=decodeURIComponent(await p.evaluate(()=>window.lastContact));
    assert.match(target,/5350000023/);assert.match(target,/ROYAL/);assert.doesNotMatch(target,/gestor/i);
    await click('#detail-modal [aria-label="Volver al catálogo"]');
    assert.match(await p.innerText('#sf-cart'),/376 USD/);
    const landed=p.locator('.sf-card').filter({hasText:/ROYAL/}).locator('.sf-landed');
    assert.match(await landed.innerText(),/Total con entrega/);
    assert.match(await landed.locator('strong').innerText(),/376 USD/);
    const photoHeights=await p.locator('.sf-card>a').evaluateAll(photos=>photos.map(el=>el.clientHeight));
    assert.ok(Math.max(...photoHeights)-Math.min(...photoHeights)<=1,'cards with and without a rate keep their photos aligned');
    await checkPublic();
    await shot('store-with-delivery');
    if(!await p.isVisible('#sf-max'))await click('#sf-filter');
    await p.fill('#sf-max','375');
    const royal=p.locator('.sf-card').filter({hasText:/ROYAL/});
    assert.equal(await royal.count(),1);
    await p.check('#sf-include');
    assert.equal(await royal.count(),0);
    await p.fill('#sf-max','376');
    assert.equal(await royal.count(),1);
    await click('#sf-reset');
    // The fixture's small item is billed at the supplier's $6 rate in Playa.
    for(let i=0;i<3;i++)await click('[data-shop="add"]');
    await p.waitForFunction(()=>document.querySelector('#sf-cart .sf-extra-fee').textContent.includes('$9 USD'));
    assert.match(await p.innerText('#sf-cart'),/1,489 USD/);
    for(let i=0;i<3;i++)await click('[data-shop="minus"]');
    await click('#sf-cart button');
   }
   await p.locator('#sf-next').waitFor();
   if(!seller)assert.match(await p.innerText('#sf-delivery-status'),/6 USD/);
   await shot('data');
   const summary=await p.locator('#sf-edit').evaluate(el=>{
    const photo=el.firstElementChild;
    const preview=document.createElement('button');
    preview.className='pth-photo-button';
    preview.innerHTML='<img alt="" style="width:100%;height:100%;object-fit:contain">';
    const title=el.querySelector('b');
    const original=title.textContent;
    title.textContent='Cable solar adaptador de 1 m MC4 a XT60i';
    photo.replaceWith(preview);
    const sizes=[preview.offsetWidth,preview.offsetHeight,title.parentElement.offsetWidth];
    preview.replaceWith(photo);
    title.textContent=original;
    return sizes;
   });
   assert.deepEqual(summary.slice(0,2),[44,50]);
   assert.ok(summary[2]>=120,JSON.stringify(summary));
   if(seller){
     await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>'[8:06, 19/12/26] Remitente: Hola, soy Alicia García\nCI: 00123456789\nTel: +53 5000 0001 o 5000 0002\nAvenida 41 #124 entre 20 y 22\nReparto: Miramar, Playa'}}));
     await click('[onclick="magicPaste()"]');
     await p.waitForSelector('#pp-apply');
     assert.ok(await p.isDisabled('#pp-apply'));
     assert.equal(await p.inputValue('#check-nombre'),'');
     await click('[data-choice="tel"][data-index="1"]');
     assert.equal(await p.inputValue('#pp-nombre'),'Alicia García');
     await shot('paste');await click('#pp-apply');
     assert.equal(await p.inputValue('#check-tel'),'50000002');
     assert.equal(await p.inputValue('#check-houseNumber'),'124');
     assert.equal(await p.inputValue('#check-dir'),'Avenida 41 entre 20 y 22');
     assert.equal(await p.inputValue('#check-localidad'),'Miramar');
     await click('.pp-notice button');assert.equal(await p.inputValue('#check-ci'),'');
     await p.evaluate(()=>{navigator.clipboard.readText=()=>Promise.reject(Error('permission'))});
     await click('[onclick="magicPaste()"]');await p.fill('#pp-text','Soy Juan Díaz\nTel: 50000000');
     await click('#pp-parse');await click('#pp-ask');
     assert.match(await p.inputValue('#pp-missing'),/carnet/);assert.doesNotMatch(await p.inputValue('#pp-missing'),/teléfono/);
     await click('#pp-close');
     const contact={name:previous.cliente,phone:'5351111111',orders:1,delivered:0,amount:0,matches:1};
     await p.route('**/functions/v1/sales-hub',r=>{
       const {op,query}=r.request().postDataJSON();
       if(op==='desk-clients')return r.fulfill({json:{data:{rows:query==='51111111'?[contact]:[]}}});
       if(op==='desk-card')return r.fulfill({json:{data:{...contact,orders:[{...previous,ci:undefined}],addresses:[],quotes:[],products:[]}}});
       return r.fallback();
     });
     await click('#sf-find');await p.fill('.sd [name=query]','51111111');
     await click('.sd [data-form=find] button');await click('.sd [data-desk="view:0"]');
     await click('.sd [data-form=prepare] button');
     await p.locator('.sd').waitFor({state:'hidden'});
     assert.equal(await p.inputValue('#check-ci'),'');
     await p.fill('#check-ci','00123456789');
     assert.equal(await p.inputValue('#check-tel'),'5351111111');
     assert.equal(await p.inputValue('#check-dir'),'Calle 12');
     assert.equal(await p.inputValue('#check-localidad'),'Centro');
     await click('#sf-next');
     assert.equal(await p.inputValue('#check-houseNumber'),'124');
     await click('#sf-next');
     await p.locator('#sf-recap [data-step="1"]').click();
     await click('#sf-new');
   }else{
     await checkPublic();
     assert.equal(await p.inputValue('#check-localidad'),'Miramar');
     assert.ok(!await p.isVisible('#sf-find'));
   }
   await click('#sf-next');
   await p.waitForFunction(()=>document.activeElement.id==='check-nombre');
   assert.equal(await p.locator('#cart-modal [data-guide-tip=pedido]').count(),seller?1:0);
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
     const ticket='00000000-0000-4000-8000-000000000005';
     let proof;
     await p.route('**/functions/v1/sales-hub',r=>{
       const data=r.request().postDataJSON();
       if(data?.op!=='ticket')return r.fallback();
       proof=data.proof;
       return r.fulfill({json:{data:{id:ticket}},headers:{'access-control-allow-origin':'*'}});
     });
     await click('#final-submit-btn');
     await p.waitForFunction(()=>document.getElementById('pth-checkout-confirmations'));
     assert.equal(fixture.f.writes,before+1);
     const track=await p.locator('#pth-checkout-confirmations [data-track] a').getAttribute('href');
     assert.equal(track,'/seguimiento.html#'+ticket);
     assert.match(proof,/^pthn[12]\./);
     assert.equal(fixture.f.rows.pedidos.at(-1).total,376);
     await p.waitForFunction(()=>cart.length===0);
     if(!seller)await checkPublic();
     const receipt=p.locator('#pth-checkout-confirmations');
     const actions=receipt.locator('button,a');
     assert.deepEqual(await actions.allTextContents(),['Enviar pedido por WhatsApp','Compartir factura','Seguir pedido','Copiar enlace privado','Cerrar']);
     assert.equal(await p.locator('#pth-low-data-panel [data-draft-units]').count(),0);
     for(const size of [390,320,768]){
      await p.setViewportSize({width:size,height:844});
      await receipt.scrollIntoViewIfNeeded();
      const bounds=await actions.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
      for(const [i,box] of bounds.entries()){
       assert.ok(box.left>=0 && box.right<=size && box.height>=44);
       for(const other of bounds.slice(i+1))assert.ok(box.right+8<=other.left || box.bottom+8<=other.top);
      }
      assert.equal(bounds[0].width,bounds[1].width);
      if(out)await receipt.screenshot({path:path.join(out,'receipt-'+size+'-'+(seller?'seller':'visitor')+'.png')});
     }
     // On return only the order number and the two persistent actions survive.
     const reference=await receipt.locator('h3 span').innerText();
     await p.setViewportSize({width:390,height:844});
     await p.reload({waitUntil:'domcontentloaded'});
     await p.waitForFunction(()=>window.PTHShop?.ready);
     if(seller)await click('#tab-cat');
     await receipt.waitFor({state:'visible'});
     assert.equal(await receipt.locator('h3 span').innerText(),reference);
     assert.deepEqual(await actions.allTextContents(),['Enviar pedido por WhatsApp','Cerrar']);
     const [send,close]=await actions.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
     assert.ok(send.width>=300 && send.width===close.width && send.left===close.left);
     assert.ok(send.height>=44 && close.height>=44 && close.top>=send.bottom+8);
     if(out)await receipt.screenshot({path:path.join(out,'receipt-restored-'+(seller?'seller':'visitor')+'.png')});
     await receipt.getByRole('button',{name:'Cerrar',exact:true}).click();
     assert.equal(await receipt.count(),0);
     assert.equal(fixture.f.writes,before+1);
     assert.deepEqual(errors,[]);
   }
   await context.close();
   console.log('ok',width,seller);
  }
  Object.assign(fixture.f.rows.productos[0],{mensajeria:'Recogida en almacén',garantia:'0'});
  Object.assign(fixture.f.rows.productos[1],{mensajeria:'Gratis',garantia:'Sin garantía'});
  const deliveryPage=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  deliveryPage.setDefaultTimeout(4500);
  await deliveryPage.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
  await deliveryPage.goto(fixture.origin+'/?ref='+ref);
  const add=async name=>deliveryPage.locator('.sf-card').filter({hasText:name}).locator('[data-shop="add"]').first().click();
  await add(names[1]);
  assert.match(await deliveryPage.innerText('#sf-cart'),/gratis/i);
  await add(names[0]);
  assert.match(await deliveryPage.innerText('#sf-cart'),/Recogida/i);
  await deliveryPage.locator('#sf-cart button').first().click();
  await deliveryPage.click('#sf-next');
  await deliveryPage.fill('#check-nombre','Laura Pérez');
  await deliveryPage.fill('#check-tel','50000001');
  await deliveryPage.fill('#check-ci','00123456789');
  await deliveryPage.click('#sf-next');
  assert.ok(await deliveryPage.isChecked('#check-recogida'));
  assert.ok(!await deliveryPage.isVisible('[data-pick="0"]'));
  assert.match(await deliveryPage.innerText('#sf-delivery'),/pedido separado/);
  await deliveryPage.click('#sf-next');
  assert.match(await deliveryPage.innerText('#sf-recap'),/Recogida en almacén/);
  await deliveryPage.close();
  assert.equal(fixture.f.writes,2);
 }finally{await browser.close();await fixture.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
