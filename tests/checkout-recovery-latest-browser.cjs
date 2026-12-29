// Actual SW, anonymous public reader and checkout; local HTTP and synthetic DB only.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=process.env.PTH_FIXTURE_ROOT||path.resolve(__dirname,'..');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jx1sAAAAASUVORK5CYII=','base64');
(async()=>{
 const {fixture}=await import('./fixtures/new-checkout.mjs');let f=await fixture({couponsEnabled:process.env.PTH_DIRECT_COUPONS==='1'});
 if(process.env.PTH_DIRECT_COUPONS==='1'){
  const rpc=f.db.rpc;
  f.db.rpc=async(name,args)=>{
   const coupon={id:'33333333-3333-4333-a333-333333333333',revision:1,code:'OFFER',subtotal_cents:30000,discount_cents:900,allocations:[{proveedor:'A',gross_cents:10000,discount_cents:300,net_cents:9700},{proveedor:'B',gross_cents:20000,discount_cents:600,net_cents:19400}]};
   if(name==='pth_coupon_quote')return {data:coupon,error:null};
   if(name==='pth_insert_coupon_checkout')return rpc('pth_insert_checkout',{p_table:'pedidos',p_rows:args.p_rows.map(row=>{const a=coupon.allocations.find(x=>x.proveedor===row.proveedor);return {...row,total:a.net_cents/100+row.costo_mensajeria,subtotal_productos:a.gross_cents/100,descuento_productos:a.discount_cents/100,cupon_codigo:coupon.code};})});
   return rpc(name,args);
  };
 }
 const trace=[];let origin,dropSubmitResponse=false;
 const products=Array.from({length:430},(_,i)=>({id:'public-'+i,nombre:'Equipo público '+i,precio:100+i,categoria:i%2?'COCINA':'HOGAR',disponible:'SI',garantia:'1 año',thumbnail:'sample.jpg'}));
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,origin);trace.push({path:url.pathname,method:req.method});
  if(url.pathname==='/mock-secure-data'){
   let body='';for await(const data of req)body+=data;const b=JSON.parse(body);
   trace[trace.length-1].action=b.action;trace[trace.length-1].operation=b.operation;trace[trace.length-1].authorization=Boolean(req.headers.authorization);trace[trace.length-1].cookie=Boolean(req.headers.cookie);
   let result;
   if(b.action==='announcement')result={data:{acknowledged:true},error:null};
   else if(req.headers['x-public-fixture']==='yes')result={data:products,error:null};
   else result=await f.request(b,req.headers.authorization?.replace(/^Bearer /,'')||null);
   if(b.action==='checkout'&&b.operation==='submit'&&dropSubmitResponse){res.destroy();return;}
   const bytes=zlib.gzipSync(Buffer.from(JSON.stringify(result)));res.writeHead(200,{'Content-Type':'application/json','Content-Encoding':'gzip','Cache-Control':'no-store'});res.end(bytes);return;
  }
  if(/^\/img_productos\//.test(url.pathname)){res.writeHead(200,{'Content-Type':'image/png'});res.end(png);return;}
  const rel=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(!/^(?:[\w-]+\.html|service-worker\.js|manifest\.webmanifest|log\.jpeg|(?:js|css|icons)\/[\w.-]+\.(?:js|mjs|css|svg|png))$/.test(rel)||!fs.existsSync(path.join(root,rel))){res.writeHead(404);res.end();return;}
  let bytes=fs.readFileSync(path.join(root,rel));
  if(rel==='js/secure-data.js'||rel==='js/secure-data.min.js'||rel==='js/public-catalog-api.js')bytes=Buffer.from(bytes.toString().replace('https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/secure-data',origin+'/mock-secure-data'));
  const type=/\.html$/.test(rel)?'text/html; charset=utf-8':/\.(js|mjs)$/.test(rel)?'application/javascript':rel.endsWith('.css')?'text/css':rel.endsWith('.png')?'image/png':rel.endsWith('.svg')?'image/svg+xml':'image/jpeg';
  if(/html|javascript|css/.test(type)){bytes=zlib.gzipSync(bytes);res.setHeader('Content-Encoding','gzip');}
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});res.end(bytes);
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const sdk=`window.supabase={createClient(){return {from(table){let single=false;const q={then(ok,no){let data=table==='control_sistema'?{valor:'fixture-v1'}:table==='tarifas_mensajeria'?[{municipio:'Centro Habana',localidad:'Centro',precio_pequeno:6,precio_grande:10}]:[];return Promise.resolve({data:single?Array.isArray(data)?data[0]||null:data:data,error:null,count:0}).then(ok,no)}};for(const n of ['select','eq','neq','gt','gte','lt','lte','order','limit','range','in','is','not','or','insert','update','delete','upsert'])q[n]=()=>q;for(const n of ['single','maybeSingle'])q[n]=()=>{single=true;return q};return q;},rpc(name,p){return Promise.resolve({data:name==='reservar_consecutivo_pedido'?p.p_proveedor+String(++window.fixtureSequence):[],error:null})},channel(){const q={on:()=>q,subscribe:()=>q};return q;},removeChannel(){}}}};window.fixtureSequence=0;`;
  async function context(anonymous=false){
    const c=await browser.newContext({viewport:{width:Number(process.env.PTH_PENDING_WIDTH)||390,height:844},hasTouch:process.env.PTH_VALIDATION_FEEDBACK==='1',colorScheme:process.env.PTH_PENDING_DARK?'dark':'light'}),errors=[];
    c.on('page',p=>p.on('pageerror',e=>{errors.push(e.stack||e.message);console.error('PAGE',e.stack||e.message);}));
    await c.route('**/*',route=>{const url=new URL(route.request().url());if(url.pathname==='/js/vendor/supabase-2.57.4.js')return route.fulfill({contentType:'application/javascript',body:sdk});if(url.origin===origin)return route.continue();if(url.href.includes('@supabase/supabase-js'))return route.fulfill({contentType:'application/javascript',body:sdk});if(route.request().resourceType()==='stylesheet')return route.fulfill({contentType:'text/css',body:'.material-symbols-outlined{display:inline-block;width:1em;overflow:hidden}'});if(route.request().resourceType()==='image')return route.fulfill({contentType:'image/png',body:png});return route.fulfill({contentType:'application/json',body:'{"data":[],"error":null}'});});
    await c.addInitScript(profile=>{if(window.top!==window||!/^http:\/\/(127\.0\.0\.1|localhost)/.test(location.href))return;if(!localStorage.getItem('fixture-initialized')){localStorage.setItem('fixture-initialized','true');sessionStorage.setItem('pth_intro_vista','true');localStorage.setItem('pth_last_seen_level','0');localStorage.setItem('info_precios_v1','true');localStorage.setItem('sl_tutorial_completed_v1','true');localStorage.setItem('pth_data_saving_v1','on');if(profile){localStorage.setItem('pth_secure_token','a'.repeat(64));localStorage.setItem('pth_session',JSON.stringify({name:profile.nombre,isAdmin:false,data:profile}));}}},anonymous?null:f.rows.gestores[0]);
    return {c,errors};
  }
  async function main(c,defaultDashboard=false,reference='',direct=false){const p=await c.newPage();await p.goto(origin+'/'+(reference?'?ref='+reference:''),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);await p.evaluate(({dashboard,reference,direct})=>{document.getElementById('feedback-announcement')?.remove();showSection(dashboard?'dashboard':'catalogo');window.checkoutAlerts=[];window.alert=message=>checkoutAlerts.push(message);window.confirm=()=>true;if(!reference&&!direct)obtenerDuenoReal=async()=> 'Shared Seller';},{dashboard:defaultDashboard,reference,direct});if(defaultDashboard)await p.locator('#sec-dashboard').waitFor({state:'visible'});return p;}
  async function row(p,account='actor-a'){return p.evaluate(async account=>PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB)).read(account),account);}
  async function waitState(p,state){const deadline=Date.now()+45000;while(Date.now()<deadline){const current=await row(p);if(current?.state===state)return;await p.waitForTimeout(200);}const current=await row(p);throw Error('Expected '+state+', got '+current?.state+' code='+current?.code+' message='+current?.message);}
  async function fillCart(p){await p.evaluate(()=>{addProductFromCard('Equipo A');addProductFromCard('Equipo B');toggleCartModal(true);document.querySelector('#cart-modal[data-page="1"] #sf-full')?.click();document.getElementById('check-recogida').checked=true;toggleRecogidaEnAlmacen();document.getElementById('check-nombre').value='Synthetic Customer';document.getElementById('check-tel').value='synthetic-phone';document.getElementById('check-ci').value='00123456789';document.getElementById('check-notas').value='<script>untrusted submitted text</script>';});}


  // Pause real checkout requests in the synthetic gateway. No real sale or WhatsApp.
  if(process.env.PTH_BUTTONS==='1'){
   for(const width of [320,390,1280]){
    f=await fixture();const {c,errors}=await context(),p=await main(c);
    await p.setViewportSize({width,height:844});await fillCart(p);
    if(width===320)await p.emulateMedia({reducedMotion:'reduce'});
    if(width===1280)await p.evaluate(()=>document.documentElement.classList.add('dark'));
    const button=p.locator('#final-submit-btn');
    await p.evaluate(()=>{
     window.open=()=>null;generarComprobanteVenta=()=>{};
     const checkout=PTHSecureData.checkout.bind(PTHSecureData);
     window.ops=[];
     PTHSecureData.checkout=async data=>{
      ops.push(data.operation);
      await new Promise(resolve=>window['release'+data.operation]=resolve);
      return checkout(data);
     };
    });
    const start=await p.evaluate(()=>{
     const form=document.getElementById('checkout-form'),submit=document.getElementById('final-submit-btn');
     submit.click();const immediate=submit.disabled&&submit.getAttribute('aria-busy')==='true';
     submit.click();return immediate;
    });
    assert.ok(start,'lock on first click, before the Web Lock resolves');
    await p.waitForFunction(()=>window.releasequote);
    for(const [operation,label] of [['quote','Verificando total…'],['submit','Enviando pedido…']]){
     await p.evaluate(()=>PTHPendingCheckoutUI.render());
     assert.equal(await button.innerText(),label);
     assert.equal(await button.isDisabled(),true);
     assert.equal(await p.locator('#checkout-action-status').textContent(),label);
     assert.equal(await button.evaluate(b=>b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().right<=innerWidth+1),true);
     if(width===320)assert.equal(await button.evaluate(b=>getComputedStyle(b,'::before').animationName),'none');
     if(process.env.PTH_BUTTON_SHOTS)await p.locator('#sf-footer').screenshot({path:path.join(process.env.PTH_BUTTON_SHOTS,operation+width+'.png')});
     await p.evaluate(op=>window['release'+op](),operation);
     if(operation==='quote')await p.waitForFunction(()=>window.releasesubmit);
    }
    await p.waitForFunction(()=>!checkoutInFlight);
    assert.deepEqual(await p.evaluate(()=>ops),['quote','submit']);
    assert.equal(f.writes,1);assert.equal(await button.textContent(),'✓ Pedido confirmado');
    assert.equal(await button.getAttribute('aria-busy'),'false');
    assert.match(await p.locator('#pth-checkout-confirmations').textContent(),/Pedido recibido/);
    await fillCart(p);assert.equal(await button.isEnabled(),true);
    assert.equal(await button.innerText(),'Confirmar por WhatsApp');
    assert.deepEqual(errors,[]);await c.close();console.log('PASS checkout button',width);
   }
   return;
  }
  if(process.env.PTH_VALIDATION_FEEDBACK==='1'){
    for(const width of [390,486,1280]){
      f=await fixture();const {c,errors}=await context(),p=await main(c);await p.setViewportSize({width,height:844});await fillCart(p);
      if(width===486)await p.evaluate(()=>document.documentElement.classList.add('dark'));
      const checkoutTrafficStart=trace.filter(request=>request.action==='checkout').length;
      await p.evaluate(()=>{
        document.getElementById('check-nombre').value='';document.getElementById('check-ci').value='';
        window.validationSubmits=0;document.getElementById('checkout-form').addEventListener('submit',()=>validationSubmits++);
        window.openedUrls=[];window.open=url=>openedUrls.push(url);generarComprobanteVenta=()=>{};
      });
      const before=await p.evaluate(()=>({lines:cart.map(({id,qty,precio_venta})=>({id,qty,precio_venta})),total:document.getElementById('total-convertido').textContent}));
      await p.locator('#final-submit-btn').tap();
      const summary=p.locator('#checkout-validation-summary');
      assert.equal(await summary.count(),1,'an invalid native submission must explain what needs completing');
      assert.equal(await summary.isVisible(),true);assert.equal(await summary.getAttribute('role'),'alert');assert.match(await summary.innerText(),/nombre/i);
      assert.equal(await p.evaluate(()=>document.activeElement.id),'check-nombre','first invalid field receives focus, not the last');
      assert.equal(await p.locator('#check-nombre').getAttribute('aria-invalid'),'true');
      assert.equal(await p.evaluate(()=>validationSubmits),0);assert.equal(f.writes,0);
      await p.locator('#check-nombre').fill('Synthetic Customer');
      await p.locator('#final-submit-btn').tap();
      assert.match(await summary.innerText(),/carnet.*11/i);assert.equal(await p.evaluate(()=>document.activeElement.id),'check-ci');
      const describedBy=await p.locator('#check-ci').getAttribute('aria-describedby');
      assert.ok(describedBy,'the field announces its inline error');
      const inline=await p.evaluate(id=>document.getElementById(id.split(/\s+/).at(-1))?.textContent,describedBy);
      assert.match(inline,/carnet.*11/i);
      const contrast=await p.evaluate(id=>{
        const node=document.getElementById(id.split(/\s+/).at(-1));
        const rgb=value=>value.match(/[\d.]+/g).map(Number);
        const luminance=([r,g,b])=>[r,g,b].map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0);
        let parent=node,background;while(parent){const color=rgb(getComputedStyle(parent).backgroundColor);if(color.length===3||color[3]!==0){background=color;break;}parent=parent.parentElement;}
        const a=luminance(rgb(getComputedStyle(node).color)),b=luminance(background||[255,255,255]);return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
      },describedBy);
      assert.ok(contrast>=4.5,'inline errors remain legible in light and dark checkout: '+contrast);
      await p.locator('#check-ci').fill('0012345678');await p.locator('#final-submit-btn').tap();
      assert.equal(await p.locator('#check-ci').getAttribute('aria-invalid'),'true');assert.equal(f.writes,0);
      await p.locator('#check-ci').fill('00123456789');
      assert.equal(await summary.isVisible(),false);assert.equal(await p.locator('#check-ci').getAttribute('aria-invalid'),null);
      assert.deepEqual(await p.evaluate(()=>({lines:cart.map(({id,qty,precio_venta})=>({id,qty,precio_venta})),total:document.getElementById('total-convertido').textContent})),before);
      // Restoring an old queue row can make CI optional; feedback cannot change that rule.
      await p.evaluate(()=>PTHCheckoutForm.setIdentityRequired(document,false));await p.locator('#check-ci').fill('');
      assert.equal(await p.evaluate(()=>document.getElementById('checkout-form').reportValidity()),true);
      assert.equal(await summary.isVisible(),false);
      await p.evaluate(()=>{PTHCheckoutForm.setIdentityRequired(document,true);document.getElementById('checkout-form').requestSubmit();});
      assert.match(await summary.innerText(),/carnet.*11/i);assert.equal(await p.evaluate(()=>validationSubmits),0);assert.equal(f.writes,0);
      await p.locator('#check-ci').fill('00123456789');
      await p.evaluate(()=>{const ci=document.getElementById('check-ci');ci.setAttribute('aria-describedby','existing-help');const help=document.createElement('p');help.id='existing-help';help.textContent='Existing help';ci.after(help);});
      await p.locator('#check-ci').fill('');await p.locator('#final-submit-btn').tap();
      assert.match(await p.locator('#check-ci').getAttribute('aria-describedby'),/existing-help/);
      await p.locator('#check-ci').fill('00123456789');assert.equal(await p.locator('#check-ci').getAttribute('aria-describedby'),'existing-help');
      // Changing delivery to pickup removes obsolete address errors, but not CI requirements.
      await p.locator('#check-recogida').uncheck();
      await p.evaluate(()=>{document.getElementById('check-municipio').value='';document.getElementById('check-houseNumber').value='';document.getElementById('check-dir').value='';});
      await p.locator('#final-submit-btn').tap();
      assert.match(await summary.innerText(),/municipio/i);assert.equal(await p.evaluate(()=>document.activeElement.id),'check-municipio');
      assert.equal(await p.locator('#check-houseNumber').getAttribute('aria-invalid'),'true');
      if(width===486){
        await p.evaluate(()=>{cart[0].categoria='B2B';renderCart();});
        assert.equal(await p.evaluate(()=>document.getElementById('checkout-form').checkValidity()),true);
        assert.equal(await summary.isVisible(),false,'programmatic retail-to-B2B rendering clears obsolete delivery errors');
        await p.evaluate(()=>{cart[0].categoria=productosRaw.find(row=>row.id===cart[0].id).categoria;renderCart();});
      }
      await p.locator('#check-recogida').check();
      assert.equal(await summary.isVisible(),false);assert.equal(await p.locator('#check-houseNumber').getAttribute('aria-invalid'),null);
      assert.equal(await p.evaluate(()=>document.getElementById('check-ci').required),true);
      assert.equal(trace.filter(request=>request.action==='checkout').length,checkoutTrafficStart,'invalid forms cannot quote or submit an order');
      if(width===390){
        await p.locator('#check-ci').fill('');await p.locator('#final-submit-btn').tap();
        await p.evaluate(async()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>'Synthetic Customer 00123456789 50000000'}});await magicPaste();});
        assert.equal(await p.locator('#pp-apply').isDisabled(),true,'never replace an existing phone silently');
        await p.locator('[data-choice="tel"]').last().click();
        await p.locator('#pp-apply').click();
        assert.equal(await p.locator('#check-ci').inputValue(),'00123456789');
        assert.equal(await p.locator('#check-ci').getAttribute('aria-invalid'),null,'the real clipboard helper clears obsolete feedback even with its non-bubbling input event');
        assert.equal(await summary.isVisible(),false);
        await p.locator('#check-ci').fill('');await p.locator('#final-submit-btn').tap();
        const saved=await p.evaluate(async()=>{
          const queue=PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB));
          const row=await queue.save('actor-a',{lines:[{id:'pA',qty:1,price:100}],form:{nombre:'Legacy Row',tel:'50000000',ci:'',pickup:true,moneda:'USD (Efectivo)'}});
          await queue.patch('actor-a',row.id,{state:'blocked'});toggleCartModal(false);await PTHPendingCheckoutUI.render();
          document.getElementById('pth-pending-order-panel').open=true;return row;
        });
        const openReview=async()=>{await p.evaluate(()=>{toggleCartModal(false);document.getElementById('pth-pending-order-panel').open=true;});await p.locator('[data-pending-id="'+saved.id+'"]').getByRole('button',{name:'Revisar pendiente'}).click();};
        await openReview();
        assert.equal(await p.evaluate(()=>document.getElementById('check-ci').required),false);
        assert.equal(await p.locator('#check-ci').getAttribute('aria-invalid'),null,'a valid legacy CI cannot inherit a new draft error');
        assert.equal(await summary.isVisible(),false);
        await p.locator('#pth-leave-pending-review').click();await p.evaluate(()=>{toggleCartModal(true);document.querySelector('#cart-modal[data-page="1"] #sf-full')?.click();});
        await p.locator('#check-ci').fill('00123456789');await openReview();
        await p.locator('#check-nombre').fill('');await p.locator('#final-submit-btn').tap();
        assert.match(await summary.innerText(),/nombre/i);await p.locator('#pth-leave-pending-review').click();
        assert.equal(await p.locator('#check-nombre').inputValue(),'Synthetic Customer');
        assert.equal(await p.locator('#check-nombre').getAttribute('aria-invalid'),null,'restoring the valid live cart clears a different pending-row error');
        assert.equal(await summary.isVisible(),false);assert.equal(f.writes,0);await p.evaluate(()=>{toggleCartModal(true);document.querySelector('#cart-modal[data-page="1"] #sf-full')?.click();});
      }
      await p.locator('#final-submit-btn').tap();await p.waitForFunction(()=>document.getElementById('pth-checkout-confirmations'));
      assert.equal(f.writes,1);assert.equal(await p.evaluate(()=>validationSubmits),1);
      assert.deepEqual(f.rows.pedidos.slice(1).map(row=>row.total),[100,200]);assert.deepEqual(f.rows.pedidos.slice(1).map(row=>row.comision_total),[10,20]);
      assert.deepEqual(f.rows.pedidos[0],f.historical);assert.equal(await p.evaluate(()=>cart.length),0);
      assert.deepEqual(errors,[]);await c.close();console.log('PASS visible native checkout validation, touch/focus, legacy CI, delivery and one unchanged synthetic order',width);
    }
    return;
  }
  if(process.env.PTH_DIRECT_COUPONS==='1'){
    const {c,errors}=await context(true),p=await main(c,false,'',true);await fillCart(p);
    await p.evaluate(()=>{document.getElementById('check-tel').value='51234567';window.openedUrls=[];window.open=url=>openedUrls.push(url);generarComprobanteVenta=value=>window.pdfPayload=value;});
    await p.locator('#pth-coupon-entry summary').click();await p.getByRole('button',{name:'Aplicar',exact:true}).click();assert.equal(f.writes,0);
    await p.locator('#pth-coupon-code').fill('OFFER');await p.getByRole('button',{name:'Aplicar',exact:true}).click();
    await p.waitForFunction(()=>document.getElementById('pth-coupon-status')?.textContent.includes('aplicado'));
    assert.equal(f.writes,0,'Apply cannot authorize an insert');assert.match(await p.locator('#total-convertido').innerText(),/291/);
    await p.locator('#final-submit-btn').click();await p.waitForFunction(()=>document.getElementById('pth-checkout-confirmations'));
    assert.equal(f.writes,1);assert.deepEqual(f.rows.pedidos.slice(1).map(row=>row.total),[97,194]);
    await p.waitForFunction(()=>!!window.pdfPayload);assert.equal(await p.evaluate(()=>pdfPayload.totalUSD),291);assert.equal(await p.evaluate(()=>pdfPayload.descuento),9);
    assert.match(await p.evaluate(()=>decodeURIComponent(openedUrls[0])),/Descuento \(OFFER\)/);assert.deepEqual(errors,[]);
    await c.close();console.log('PASS real anonymous storefront empty Apply, quote-only Apply, explicit Confirm, net WhatsApp/PDF and unchanged shipping; no production API');return;
  }
  if(process.env.PTH_QR_REFERRAL==='1'){
    const parent='11111111-1111-4111-a111-111111111111',child='22222222-2222-4222-a222-222222222222';
    f.rows.gestores.push({id:parent,nombre:'Synthetic parent',rol:'gestor',estado:'activo',activo:true,telefono:'50000001'},
      {id:child,nombre:'Synthetic child',rol:'gestor',estado:'activo',activo:true,parent_id:parent,telefono:'50000002'});
    f.rows.precios_personalizados=f.rows.productos.map(p=>({gestor:'Synthetic parent',producto_id:p.id,comision_subgestor:3,visible_subgestor:true}));
    const {c,errors}=await context(true),p=await main(c,false,child);await fillCart(p);
    await p.evaluate(()=>{window.preparedRequest=null;PTHSecureData.checkout=async body=>{window.preparedRequest=body;return {data:null,error:{code:'TEST_PREPARED',message:'Stop before transmission'}};};});
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    const prepared=await p.evaluate(()=>preparedRequest);
    assert.ok(prepared,JSON.stringify(await p.evaluate(()=>checkoutAlerts)));
    assert.equal(prepared.table,'pedidos_subgestores');assert.ok(prepared.inputs.every(row=>row.subgestor_id===child&&row._referral_reference===child));
    assert.equal(await p.evaluate(()=>PTHSecureData.token()),null);assert.equal(f.writes,0);assert.deepEqual(errors,[]);
    await c.close();console.log('PASS fresh anonymous child QR link reaches real storefront checkout preparation with child UUID only; no order submitted');return;
  }
  if(process.env.PTH_EXPRESS_SHIPPING==='1'){
    f=await fixture({houseNumberRequiredFrom:0});
    Object.assign(f.rows.tarifas_mensajeria[0],{precio_expres_pequeno:12,minutos_expres_pequeno:60});
    const {c,errors}=await context();const p=await main(c);await fillCart(p);
    await p.evaluate(async()=>{
      await loadTarifasMensajeria();
      document.getElementById('check-recogida').checked=false;toggleRecogidaEnAlmacen();
      document.getElementById('check-municipio').value='Centro Habana';actualizarLocalidades();
      document.getElementById('check-localidad').value='Centro';document.getElementById('check-dir').value='Synthetic address';
      recalcularTotalFinal();window.openedUrls=[];window.open=url=>openedUrls.push(url);
      generarComprobanteVenta=()=>{};
    });
    const house=p.getByLabel('Número de casa o vivienda');
    assert.equal(await house.evaluate(el=>el.required&&!el.checkValidity()),true);
    await house.fill('   ');
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    assert.equal(f.writes,0);assert.match(await p.evaluate(()=>checkoutAlerts.at(-1)),/número de casa/);
    await house.fill('123-A');
    const service=p.locator('#check-shipping-service');
    assert.equal(await service.inputValue(),'ordinary');
    await p.evaluate(()=>{
      const checkout=PTHSecureData.checkout;
      PTHSecureData.checkout=async request=>{
        const result=await checkout(request);
        if(request.operation==='quote'){document.getElementById('check-shipping-service').value='express';recalcularTotalFinal();}
        return result;
      };
      window.restoreCheckout=()=>{PTHSecureData.checkout=checkout;};
    });
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    assert.equal(f.writes,0);assert.match(await p.evaluate(()=>checkoutAlerts.at(-1)),/Cambió el servicio/);
    assert.equal(await service.inputValue(),'express');
    await p.evaluate(()=>{
      restoreCheckout();window.confirm=message=>!message.includes('Confirmar envío exprés');
    });
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    assert.equal(f.writes,0);
    await p.evaluate(()=>{
      window.confirm=()=>true;
      const checkout=PTHSecureData.checkout;
      PTHSecureData.checkout=async request=>{
        const result=await checkout(request);
        return request.operation==='submit'?{data:null,error:{code:'ORDER_OUTCOME_UNKNOWN'}}:result;
      };
      window.restoreCheckout=()=>{PTHSecureData.checkout=checkout;};
    });
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    assert.equal(f.writes,1);
    await p.evaluate(()=>{restoreCheckout();document.getElementById('check-shipping-service').value='ordinary';});
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    assert.equal(f.writes,1);
    const saved=f.rows.pedidos.slice(1);
    assert.deepEqual(saved.map(r=>[r.servicio_mensajeria,r.plazo_mensajeria_minutos,r.costo_mensajeria]),[['express',60,12],['express',60,0]]);
    assert.ok(saved.every(row=>row.direccion.startsWith('N.º 123-A, Synthetic address')));
    assert.match(await p.locator('#pth-checkout-confirmations').innerText(),/Exprés · 60 min estimados/);
    assert.deepEqual(errors,[]);await c.close();console.log('PASS express selection, confirmation, atomic charge and lost receipt');
    return;
  }
  if(process.env.PTH_ATOMIC_NUMBERING==='1')for(const width of [390,1280]){
    const delivery=process.env.PTH_PHONE_CLOCK_TEST!=='1'&&width===390;
    f=await fixture({houseNumberRequiredFrom:0});const {c,errors}=await context();const p=await main(c);await p.setViewportSize({width,height:844});
    if(process.env.PTH_PHONE_CLOCK_TEST==='1')await p.evaluate(hours=>{const original=Date.now;Date.now=()=>original()+hours*3600000;},width===390?1:-1);
    await fillCart(p);
    // Wait for the real startup load instead of racing it with a second tariff request.
    if(delivery)await p.locator('#check-municipio option[value="Centro Habana"]').waitFor({state:'attached'});
    if(delivery)await p.evaluate(()=>{
      document.getElementById('check-recogida').checked=false;toggleRecogidaEnAlmacen();
      document.getElementById('check-municipio').value='Centro Habana';actualizarLocalidades();
      document.getElementById('check-localidad').value='Centro';document.getElementById('check-dir').value='Synthetic address';
      document.getElementById('check-houseNumber').value='123-A';recalcularTotalFinal();
    });
    await p.evaluate(()=>{
      const rpc=supabaseClient.rpc.bind(supabaseClient);supabaseClient.rpc=(name,...args)=>{if(name==='reservar_consecutivo_pedido')throw Error('RESERVATION_FORBIDDEN');return rpc(name,...args);};
      window.openedUrls=[];window.open=url=>openedUrls.push(url);
      generarComprobanteVenta=(value,action)=>{window.pdfPayload=value;window.pdfAction=action;};
    });
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    assert.equal(f.writes,1,'checkout must work without a reservation RPC');
    if(process.env.PTH_PHONE_CLOCK_TEST==='1'){
      const issued=f.rows.pedidos.find(row=>row.submission_token?.startsWith('pthn2.')).submission_token.split('.')[1];
      assert.ok(Math.abs(Number(issued)-Date.now())<5000,'attempt timestamp must follow server, not simulated phone');
    }
    assert.match(await p.locator('#pth-checkout-confirmations').innerText(),/A-1.*B-1/);
    await p.locator('#pth-checkout-confirmations').getByRole('button',{name:'Enviar pedido por WhatsApp'}).click();
    const message=await p.evaluate(()=>decodeURIComponent(openedUrls.at(-1)));
    assert.match(message,/#A-1/);assert.match(message,/#B-1/);assert.doesNotMatch(message,/undefined|FORGED|PENDIENTE/);
    await p.waitForFunction(()=>Boolean(window.pdfPayload));assert.deepEqual(await p.evaluate(()=>pdfPayload.referencias),['A-1','B-1']);
    assert.equal(await p.evaluate(()=>pdfAction),'descargar');
    await p.getByRole('button',{name:'Compartir factura'}).click();
    assert.equal(await p.evaluate(()=>pdfAction),'compartir');
    assert.equal(f.writes,1,'sharing the receipt never submits another order');
    if(delivery){
      assert.match(message,/Dirección: N\.º 123-A, Synthetic address/);
      assert.match(await p.evaluate(()=>pdfPayload.direccion),/^N\.º 123-A, Synthetic address/);
    }
    assert.equal(await p.evaluate(()=>cart.length),0);assert.deepEqual(errors,[]);
    await c.close();console.log('PASS atomic numbering, no reservation, confirmed WhatsApp references',width);
  }
  if(process.env.PTH_ATOMIC_NUMBERING==='1')return;
  for(const width of [390,1280]) {
    f=await fixture();const {c,errors}=await context();let p=await main(c);await p.setViewportSize({width,height:844});await fillCart(p);
    const baseline=process.env.PTH_REPRO_BASELINE==='1';
    await p.evaluate(baseline=>{
      if(!baseline){const wait=PTHCheckoutSubmitGuard.waitForCheckout;PTHCheckoutSubmitGuard.waitForCheckout=value=>wait(value,150);}
      const original=supabaseClient.from.bind(supabaseClient);window.originalFrom=original;
      supabaseClient.from=table=>{if(table!=='blacklist')return original(table);const q={then:resolve=>{window.releaseRisk=()=>resolve({data:[],error:null});}};for(const key of ['select','in','limit'])q[key]=()=>q;return q;};
      window.submitDone=false;document.getElementById('checkout-form').onsubmit({preventDefault(){}}).then(()=>window.submitDone=true);
    },baseline);
    await p.waitForFunction(()=>typeof releaseRisk==='function');
    if(baseline){await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>submitDone),false);assert.equal(await p.locator('#final-submit-btn').innerText(),'PROCESANDO...');assert.equal(f.writes,0);console.log('REPRO baseline: unresolved risk read leaves PROCESANDO and active lock',width);await c.close();continue;}
    await p.waitForFunction(()=>submitDone);assert.equal(await p.locator('#final-submit-btn').isDisabled(),false);assert.equal(f.writes,0);
    await p.evaluate(()=>{supabaseClient.from=originalFrom;releaseRisk();});
    await p.waitForTimeout(100);assert.equal(f.writes,0,'late read cannot resume timed-out checkout');
    // Server accepts but response never reaches the caller. Recovery uses saved attempt.
    await p.evaluate(()=>{const original=PTHSecureData.checkout.bind(PTHSecureData);window.checkoutOriginal=original;PTHSecureData.checkout=async value=>{const result=await original(value);if(value.operation==='submit'){window.lateSubmit=()=>result;return new Promise(resolve=>{window.resolveSubmit=()=>resolve(result);});}return result;};});
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));
    assert.equal(f.writes,1);assert.ok(await p.evaluate(()=>readNewCheckoutOutcome()?.attempt));assert.equal(await p.locator('#final-submit-btn').isDisabled(),false);
    assert.equal(await p.locator('#final-submit-btn').innerText(),'Verificar y reintentar');
    assert.equal(await p.locator('#final-submit-btn').getAttribute('aria-busy'),'false');
    assert.equal(await p.locator('#pth-checkout-confirmations').count(),0);
    await p.evaluate(()=>{PTHSecureData.checkout=checkoutOriginal;});
    await p.evaluate(()=>document.getElementById('checkout-form').onsubmit({preventDefault(){}}));assert.equal(f.writes,1);assert.equal(await p.evaluate(()=>cart.length),0);
    await p.evaluate(()=>resolveSubmit());await p.waitForTimeout(100);assert.equal(f.writes,1);
    await p.evaluate(()=>{for(const reference of ['A-340','A-343'])PTHCheckoutConfirmation.show({owner:'actor-a',table:'pedidos',phone:'5356071095',receipts:[{reference}]});PTHCheckoutConfirmation.show({owner:'actor-a',table:'pedidos',phone:'5356071095',receipts:[{reference:'A-344'},{reference:'B-50'}]});});
    assert.equal(await p.locator('#pth-checkout-confirmations section').count(),1);assert.match(await p.locator('#pth-checkout-confirmations').innerText(),/A-344.*B-50/);
    await p.locator('#pth-checkout-confirmations').getByRole('button',{name:'Cerrar',exact:true}).click();assert.equal(await p.locator('#pth-checkout-confirmations').count(),0);
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);await p.evaluate(()=>PTHCheckoutConfirmation.restore());assert.equal(await p.locator('#pth-checkout-confirmations').count(),0);await p.screenshot({path:'/tmp/pth-checkout-'+width+'.png',fullPage:true});assert.deepEqual(errors,[]);await c.close();console.log('PASS recovery + latest receipts',width);
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
