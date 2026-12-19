// Synthetic seller and order only. Throttle interactions after the local fixture has booted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const fs=require('node:fs');
(async()=>{
 const f=await startFixture();
 const name='Refrigerador9.5SankeyInverter.png';
 Object.assign(f.f.rows.productos[0],{thumbnail:name,precio_flexible:'SI'});
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
 for(const speed of [128,256]){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,serviceWorkers:'block'});
  const errors=[],requests=[],writes=[],checkout=[];
  const pair=(id,n,share)=>({id,gestor:f.actors.a.nombre,producto_id:'pB',nuevo_precio:n,comision_subgestor:share,visible_subgestor:true});
  f.f.rows.precios_personalizados=[pair('30000000-0000-4000-8000-000000000001',200,5),pair('30000000-0000-4000-8000-000000000002',200,8)];
  let lose=true,actual=null;
  await c.route('**/*',async r=>{
   const req=r.request(),url=new URL(req.url());requests.push(url.pathname);
   if(url.origin!==f.origin)return r.abort();
   if(url.pathname.startsWith('/img_productos/optimized/')&&fs.existsSync('.'+url.pathname))
     return r.fulfill({path:'.'+url.pathname});
   if(url.pathname==='/functions/v1/secure-data'){
    const b=req.postDataJSON();
    if(b.action==='save_seller_price'){
     writes.push(b);actual={id:'a1175122-9999-4444-8000-000000000001',nuevo_precio:b.price,comision_subgestor:b.share,visible_subgestor:b.visible};
     if(lose){lose=false;return r.abort('connectionreset');}
     return r.fulfill({json:{data:actual,error:null}});
    }
    if(b.action==='checkout'&&b.attempt==='synthetic-attempt'){
     checkout.push(b.operation);
     if(b.operation==='submit')return r.abort('connectionreset');
     return r.fulfill({json:{data:{complete:true,confirmed:[{proveedor:'A',reference:'A001'}]},error:null}});
    }
   }
   return r.continue();
  });
  await c.addInitScript(({a,token,until})=>{
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   for(const[k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
   localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
   localStorage.setItem('pth_session',JSON.stringify({name:a.nombre,isAdmin:false,data:{...a,password:'__session__'}}));
  },{a:f.actors.a,token:f.tokens.a,until:f.until});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());
  await p.goto(f.origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2&&window.currentUserData?.nombre==='Synthetic seller A');
  await p.locator('#tab-cat').click();
  const net=await c.newCDPSession(p);
  await net.send('Network.enable');
  await net.send('Network.emulateNetworkConditions',{offline:false,latency:450,downloadThroughput:speed*125,uploadThroughput:speed*62.5,connectionType:'cellular3g'});
  await p.evaluate(()=>openDetail('Equipo A'));
  await p.waitForFunction(()=>document.querySelector('#detail-main-img').complete);
  assert.equal(requests.some(x=>x.endsWith(name)),false,'automatic full-size download');
  assert.equal(await p.locator('#list-gestor-precios input').count(),0,'hidden editor rendered');
  await p.waitForFunction(()=>document.querySelector('#detail-main-img').naturalWidth>0);
  assert.match(await p.locator('#admin-comm-badge').innerText(),/\$10\.00\s*$/);
  assert.ok(await p.locator('#detail-main-img').evaluate(img=>img.currentSrc.startsWith('data:image/webp')||img.currentSrc.endsWith('.webp')),'decoded product image, not placeholder');
  await p.locator('#detail-main-img').click();
  await p.waitForFunction(()=>document.getElementById('detail-image-preview-img').src.endsWith('.png'));
  await p.evaluate(()=>{document.getElementById('tab-dash').click();showDashSection('precios');});
  await p.waitForSelector('#input-price-pA',{state:'attached'});
  const save=()=>p.evaluate(()=>{const field=document.querySelector('#input-price-pA');field.value='115';field.dispatchEvent(new Event('input'));document.querySelector('#save-price-pA').click();});
  await save();
  await p.waitForFunction(()=>document.querySelector('#price-status-pA').innerText.includes('Pendiente'));
  await p.evaluate(()=>window.dispatchEvent(new Event('online')));
  await p.waitForFunction(()=>document.querySelector('#price-status-pA').innerText.includes('Guardado'));
  assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);assert.equal(actual.nuevo_precio,115);
  assert.equal(await p.evaluate(()=>productosRaw.find(x=>x.id==='pA').precio),115);
  await p.evaluate(()=>document.querySelector('#save-price-pB').click());
  assert.equal(writes.length,2,'ambiguous row cannot save without a choice');
  await p.evaluate(()=>{const menu=document.querySelector('#price-choice-pB');menu.value='1';menu.onchange();
    window.confirm=()=>false;document.querySelector('#save-price-pB').click();});
  assert.equal(writes.length,2,'cancel keeps both configurations');
  await p.evaluate(()=>{window.confirm=()=>true;document.querySelector('#save-price-pB').click();});
  await p.waitForFunction(()=>document.querySelector('#price-status-pB').textContent.includes('Guardado'));
  assert.equal(writes[2].confirm,true);assert.equal(writes[2].share,8);assert.equal(writes[2].expected.length,2);
  const result=await p.evaluate(()=>PTHSecureData.checkout({operation:'submit',attempt:'synthetic-attempt'}));
  assert.equal(result.data?.complete,true);assert.deepEqual(checkout,['submit','receipt']);
  assert.deepEqual(errors,[]);
  console.log('PASS '+speed+' kbps + 450 ms, photo, prices, lost replies, single order submit');await c.close();
 }
 }finally{await browser.close();await f.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
