// Pending receipt presentation: real form, gateway and queue; synthetic DB/local HTTP only.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jx1sAAAAASUVORK5CYII=','base64');
(async()=>{
 const {fixture}=await import('./fixtures/new-checkout.mjs');let f=await fixture();
 const trace=[];let origin,dropSubmitResponse=false,dropSubmitIntent=null,holdSubmit=false,releaseSubmit=null;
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
   if(b.action==='checkout'&&b.operation==='submit'&&holdSubmit)await new Promise(resolve=>{releaseSubmit=resolve});
   // Also lose the automatic receipt lookup until connectivity is restored.
   if(b.action==='checkout'&&b.operation==='receipt'&&dropSubmitResponse){res.destroy();return;}
   if(b.action==='checkout'&&b.operation==='submit'&&dropSubmitResponse){if(dropSubmitIntent===null)dropSubmitIntent=b.intentId;if(b.intentId===dropSubmitIntent){res.destroy();return;}}
   const bytes=zlib.gzipSync(Buffer.from(JSON.stringify(result)));res.writeHead(200,{'Content-Type':'application/json','Content-Encoding':'gzip','Cache-Control':'no-store'});res.end(bytes);return;
  }
  if(/^\/img_productos\//.test(url.pathname)){res.writeHead(200,{'Content-Type':'image/png'});res.end(png);return;}
  let rel=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(!/^(?:[\w-]+\.html|service-worker\.js|manifest\.webmanifest|log\.jpeg|(?:js|css|icons)\/[\w.-]+\.(?:js|mjs|css|svg|png))$/.test(rel)||!fs.existsSync(path.join(root,rel))){res.writeHead(404);res.end();return;}
  let bytes=fs.readFileSync(path.join(root,rel));
  if(rel==='index.html'&&!bytes.toString().includes('js/checkout-form-shared.js'))bytes=Buffer.from(bytes.toString().replace('<script src="js/storefront.min.js', '<script src="js/checkout-form-shared.js" defer></script><script src="js/offline-checkout-copy.js" defer></script><script src="js/storefront.min.js'));
  if(rel==='js/secure-data.js'||rel==='js/secure-data.min.js'||rel==='js/public-catalog-api.js')bytes=Buffer.from(bytes.toString().replace('https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/secure-data',origin+'/mock-secure-data'));
  const type=/\.html$/.test(rel)?'text/html; charset=utf-8':/\.(js|mjs)$/.test(rel)?'application/javascript':rel.endsWith('.css')?'text/css':rel.endsWith('.png')?'image/png':rel.endsWith('.svg')?'image/svg+xml':'image/jpeg';
  if(/html|javascript|css/.test(type)){bytes=zlib.gzipSync(bytes);res.setHeader('Content-Encoding','gzip');}
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});res.end(bytes);
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({...(process.env.PTH_CHROMIUM_PATH?{executablePath:process.env.PTH_CHROMIUM_PATH}:process.platform==='linux'?{executablePath:'/usr/bin/chromium'}:{}),headless:true,args:['--no-sandbox']}).catch(async error=>{await new Promise(resolve=>server.close(resolve));throw error;});
 try{
  const sdk=`window.supabase={createClient(){return {from(table){let single=false;const q={then(ok,no){let data=table==='control_sistema'?{valor:'fixture-v1'}:table==='tarifas_mensajeria'?[{municipio:'Centro Habana',localidad:'Centro',precio_pequeno:6,precio_grande:10}]:[];return Promise.resolve({data:single?Array.isArray(data)?data[0]||null:data:data,error:null,count:0}).then(ok,no)}};for(const n of ['select','eq','neq','gt','gte','lt','lte','order','limit','range','in','is','not','or','insert','update','delete','upsert'])q[n]=()=>q;for(const n of ['single','maybeSingle'])q[n]=()=>{single=true;return q};return q;},rpc(name,p){return Promise.resolve({data:name==='reservar_consecutivo_pedido'?p.p_proveedor+String(++window.fixtureSequence):[],error:null})},channel(){const q={on:()=>q,subscribe:()=>q};return q;},removeChannel(){}}}};window.fixtureSequence=0;`;
  async function context(){
    const c=await browser.newContext({viewport:{width:Number(process.env.PTH_PENDING_WIDTH)||390,height:844},colorScheme:process.env.PTH_PENDING_DARK?'dark':'light'}),errors=[];
    c.on('page',p=>p.on('pageerror',e=>errors.push(e.stack||e.message)));
    await c.route('**/*',route=>{const url=new URL(route.request().url());if(url.pathname.includes('/js/vendor/supabase-'))return route.fulfill({contentType:'application/javascript',body:sdk});if(url.origin===origin)return route.continue();if(url.href.includes('@supabase/supabase-js'))return route.fulfill({contentType:'application/javascript',body:sdk});if(route.request().resourceType()==='stylesheet')return route.fulfill({contentType:'text/css',body:'.material-symbols-outlined{display:inline-block;width:1em;overflow:hidden}'});if(route.request().resourceType()==='image')return route.fulfill({contentType:'image/png',body:png});return route.fulfill({contentType:'application/json',body:'{"data":[],"error":null}'});});
    await c.addInitScript(profile=>{if(window.top!==window||!/^http:\/\/(127\.0\.0\.1|localhost)/.test(location.href))return;if(!localStorage.getItem('fixture-initialized')){localStorage.setItem('fixture-initialized','true');sessionStorage.setItem('pth_intro_vista','true');localStorage.setItem('pth_last_seen_level','0');localStorage.setItem('info_precios_v1','true');localStorage.setItem('sl_tutorial_completed_v1','true');localStorage.setItem('pth_data_saving_v1','on');localStorage.setItem('pth_secure_token','a'.repeat(64));localStorage.setItem('pth_session',JSON.stringify({name:profile.nombre,isAdmin:false,data:profile}));}},f.rows.gestores[0]);
    return {c,errors};
  }
  async function main(c,defaultDashboard=false){const p=await c.newPage();await p.goto(origin+'/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);await p.evaluate(dashboard=>{document.getElementById('feedback-announcement')?.remove();if(!dashboard)showSection('catalogo');window.checkoutAlerts=[];window.alert=message=>checkoutAlerts.push(message);window.confirm=()=>true;obtenerDuenoReal=async()=> 'Shared Seller';},defaultDashboard);if(defaultDashboard)await p.locator('#sec-dashboard').waitFor({state:'visible'});
    // Losing connectivity before startup preparation finishes intentionally
    // cannot queue; these scenarios require a genuinely persisted local copy.
    await p.waitForFunction(()=>Boolean(PTHSecureData.offlineProfile()&&window.PTHOfflineCheckoutCopy));
    assert.ok(await p.evaluate(async()=>PTHOfflineCheckoutCopy.create(indexedDB).read('actor-a',{profile:PTHSecureData.offlineProfile()})),'copy is actually persisted before simulated outage');
    return p;}
  async function list(p,account='actor-a'){return p.evaluate(async account=>PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB)).list(account),account);}
  async function waitForRows(p,predicate,label){const deadline=Date.now()+45000;while(Date.now()<deadline){const rows=await list(p);if(predicate(rows))return rows;await p.waitForTimeout(100);}throw Error(label+': '+JSON.stringify(await list(p)));}
  async function fill(p,{product='Equipo A',name='Synthetic Customer',pickup=true}={}){await p.evaluate(({product,name,pickup})=>{addProductFromCard(product);toggleCartModal(true);document.getElementById('check-recogida').checked=pickup;toggleRecogidaEnAlmacen();if(!pickup){document.getElementById('check-municipio').value='Centro Habana';actualizarLocalidades();document.getElementById('check-localidad').value='Centro';document.getElementById('check-dir').value='Synthetic address';document.getElementById('check-houseNumber').value='123-A';}document.getElementById('check-nombre').value=name;document.getElementById('check-tel').value='50000002';document.getElementById('check-ci').value='00000000000';document.getElementById('check-notas').value='<img src=x onerror=alert(1)> untreated customer text';recalcularTotalFinal();},{product,name,pickup});}
  async function submitOffline(p){if(!await p.isVisible('#final-submit-btn')&&await p.isVisible('#sf-full'))await p.click('#sf-full');await p.locator('#final-submit-btn').click();try{await p.waitForFunction(()=>document.getElementById('cart-modal').classList.contains('hidden'));}catch(error){console.error(await p.evaluate(()=>({message:document.getElementById('pth-pending-message').textContent,form:PTHCheckoutForm.readForm(document),valid:document.getElementById('checkout-form').checkValidity(),cart,handler:document.getElementById('checkout-form').onsubmit.toString().slice(0,300)})));throw error;}}


  async function resendButton(p){
    if(await p.isVisible('#qo-more')){
      await p.click('#qo-more');
      return p.locator('#qo-sheet [data-target="pth-saved-receipts-link"]');
    }
    return p.locator('#pth-saved-receipts-link');
  }
  const evidence=[];
  async function snapshot(p,label){await p.evaluate(()=>PTHPendingCheckoutUI.render());const rows=await list(p);const ui=await p.evaluate(()=>{const panel=document.getElementById('pth-pending-order-panel');return {visible:Boolean(panel&&!panel.hidden&&getComputedStyle(panel).display!=='none'),text:panel?.innerText||'',heading:panel?.querySelector('summary')?.textContent||'',guidance:panel?.querySelector('.pth-pending-guidance')?.textContent||'',actions:panel?[...panel.querySelectorAll('button,a')].map(n=>n.textContent):[],formMessage:document.getElementById('pth-pending-message')?.textContent||'',online:navigator.onLine,receiptsLink:(()=>{const a=document.getElementById('pth-saved-receipts-link');return {visible:Boolean(a&&!a.hidden&&(getComputedStyle(a).display!=='none'||document.body.classList.contains('qo-mobile'))),text:a?.textContent||'',href:a?.getAttribute('href')||''};})()};});const result={label,rows:rows.map(r=>({state:r.state,hasCustomerData:Boolean(r.form||r.lines),receiptCount:r.receipts?.length||0})),writes:f.writes,ui};evidence.push(result);console.log(JSON.stringify(result));return result;}
  {
   f=await fixture();const {c,errors}=await context(),p=await main(c);let state=await snapshot(p,'empty-online');assert.equal(state.ui.visible,false);assert.equal(state.ui.receiptsLink.visible,false);
   await c.setOffline(true);await fill(p);await submitOffline(p);await p.waitForFunction(()=>!PTHPendingCheckoutUI.localForm());state=await snapshot(p,'queued-offline');assert.equal(state.rows[0].state,'queued');assert.match(state.ui.guidance,/todavía sin confirmar/);
   holdSubmit=true;await c.setOffline(false);await p.evaluate(()=>{void PTHPendingCheckoutUI.tick()});await waitForRows(p,r=>r[0]?.state==='sending','sending');while(!releaseSubmit)await p.waitForTimeout(50);state=await snapshot(p,'sending-online-held-response');assert.equal(state.rows[0].state,'sending');assert.ok(state.ui.visible);
   holdSubmit=false;releaseSubmit();releaseSubmit=null;await waitForRows(p,r=>r[0]?.state==='confirmed','confirmed');await p.waitForFunction(()=>!PTHPendingCheckoutUI.localForm());state=await snapshot(p,'confirmed-no-pending');assert.equal(state.ui.visible,false,'confirmed-only block must hide');assert.deepEqual(state.ui.receiptsLink,{visible:true,text:'Reenviar por WhatsApp',href:''});assert.ok((await (await resendButton(p)).boundingBox()).height>=44);await p.keyboard.press('Escape');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(state.rows[0].hasCustomerData,false);assert.equal(state.rows[0].receiptCount,1);assert.equal(f.writes,1);
   await p.evaluate(()=>PTHPendingCheckoutUI.tick());state=await snapshot(p,'confirmed-after-next-tick');assert.equal(state.ui.visible,false);assert.equal(state.ui.receiptsLink.visible,true);assert.equal(f.writes,1);
   await p.reload();await p.waitForFunction(()=>PTHSecureData.accountId()==='actor-a'&&Boolean(PTHPendingCheckoutUI));state=await snapshot(p,'confirmed-after-reload');assert.equal(state.ui.visible,false);assert.equal(state.ui.receiptsLink.visible,true);await (await resendButton(p)).click();await p.locator('#pth-resend [data-list] button').waitFor();assert.match(await p.locator('#pth-resend [data-list]').innerText(),/A-1/);assert.equal(await p.locator('#pth-resend form').count(),0);await p.goto(origin+'/');await p.waitForFunction(()=>Boolean(PTHPendingCheckoutUI));await p.waitForFunction(()=>document.querySelector('#pth-saved-receipts-link:not([hidden])'));await p.evaluate(()=>PTHSecureData.clearSession());await p.locator('#pth-saved-receipts-link').waitFor({state:'hidden'});assert.equal(await p.locator('#pth-pending-order-panel').isVisible(),false);assert.equal(f.writes,1);assert.deepEqual(errors,[]);await c.close();
  }
  {
   f=await fixture();dropSubmitResponse=false;dropSubmitIntent=null;const {c,errors}=await context(),p=await main(c);await c.setOffline(true);await fill(p,{name:'Lost response synthetic'});await submitOffline(p);await p.waitForFunction(()=>!PTHPendingCheckoutUI.localForm());dropSubmitResponse=true;await c.setOffline(false);await p.evaluate(()=>PTHPendingCheckoutUI.tick());await waitForRows(p,r=>r[0]?.state==='uncertain','uncertain');let state=await snapshot(p,'online-lost-response');assert.equal(state.ui.visible,true);assert.match(state.ui.guidance,/todavía sin confirmar/);assert.equal(f.writes,1);
   dropSubmitResponse=false;await p.evaluate(()=>PTHPendingCheckoutUI.tick());await waitForRows(p,r=>r[0]?.state==='confirmed','recovered receipt');state=await snapshot(p,'lost-response-receipt-recovered');assert.equal(state.ui.visible,false);assert.equal(state.ui.receiptsLink.visible,true);assert.equal(state.ui.guidance,'');assert.equal(f.writes,1);assert.deepEqual(errors,[]);await c.close();
  }
  {
   f=await fixture();const {c,errors}=await context(),p=await main(c);await c.setOffline(true);await fill(p,{name:'Blocked synthetic',product:'Equipo B',pickup:false});await submitOffline(p);await p.waitForFunction(()=>!PTHPendingCheckoutUI.localForm());await fill(p,{name:'Confirmed synthetic',product:'Equipo A'});await submitOffline(p);await p.waitForFunction(()=>!PTHPendingCheckoutUI.localForm());f.rows.tarifas_mensajeria[0].precio_pequeno=10;await c.setOffline(false);await p.evaluate(()=>PTHPendingCheckoutUI.tick());await waitForRows(p,r=>r.some(x=>x.state==='blocked')&&r.some(x=>x.state==='confirmed'),'remaining blocked');let state=await snapshot(p,'confirmed-plus-blocked-remainder');assert.equal(state.ui.visible,true);assert.equal(state.ui.heading,'1 pedido pendiente en este teléfono · Revisar');assert.equal(state.rows.filter(r=>r.state==='confirmed').length,1);assert.equal(state.rows.filter(r=>r.state==='blocked').length,1);await p.locator('#pth-pending-order-panel summary').click();assert.match(await p.locator('#pth-pending-order-panel').innerText(),/Necesita revisión/);assert.equal(f.writes,1);assert.deepEqual(errors,[]);await c.close();
  }
  
  {
   f=await fixture();const {c,errors}=await context(),p=await main(c);await c.setOffline(true);await fill(p);await submitOffline(p);await p.waitForFunction(()=>!PTHPendingCheckoutUI.localForm());await fill(p,{name:'Receipt history fixture',product:'Equipo B'});await submitOffline(p);await p.waitForFunction(()=>!PTHPendingCheckoutUI.localForm());await p.evaluate(async()=>{const q=PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB)),rows=await q.list('actor-a');await q.confirmed('actor-a',rows[1].id,[{reference:'SYNTHETIC-RECEIPT-B',proveedor:'B'}]);});
   for(const stateName of ['queued','sending','uncertain','blocked','paused','expired','unknown']){
    await p.evaluate(async state=>{const q=PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB)),row=(await q.list('actor-a'))[0];await q.patch('actor-a',row.id,{state});},stateName);
    const state=await snapshot(p,'attention-'+stateName);assert.equal(state.ui.visible,true);assert.equal(state.ui.receiptsLink.visible,true);assert.ok(state.rows.some(row=>row.state==='confirmed'&&row.receiptCount===1));
   }
   await p.evaluate(async()=>{const q=PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB)),row=(await q.list('actor-a'))[0];await q.patch('actor-a',row.id,{outcome:{attempt:'synthetic-only-attempt'}});await q.cancel('actor-a',row.id);});let state=await snapshot(p,'paused-without-form');assert.equal(state.ui.visible,true);
   await p.evaluate(async()=>{const q=PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB)),row=(await q.list('actor-a'))[0];await q.patch('actor-a',row.id,{state:'confirmed',receipts:[]});});state=await snapshot(p,'missing-receipt-evidence');assert.equal(state.ui.visible,true,'missing receipt evidence cannot hide a row');assert.equal(state.ui.receiptsLink.visible,true,'other valid receipt remains accessible');
   await p.evaluate(()=>PTHSecureData.clearSession());await p.waitForFunction(()=>document.getElementById('pth-pending-order-panel')?.hidden);state=await snapshot(p,'logout');assert.equal(state.ui.visible,false);assert.equal(state.ui.receiptsLink.visible,false);assert.equal(f.writes,0);assert.deepEqual(errors,[]);await c.close();
  }
  console.log('PASS synthetic banner lifecycle: empty, queued, sending, confirmed, rerender/reload, uncertain receipt recovery and blocked remainder; receipt/dedup preserved');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
