// Real storefront/SDK and synthetic local gateway. No production traffic/orders.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
(async()=>{
 const fixture=await startFixture();
 const first={...fixture.f.rows.tarifas_mensajeria[0],id:'00000000-0000-4000-8000-000000000000'};
 fixture.f.rows.tarifas_mensajeria=Array.from({length:171},(_,i)=>({...first,id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),localidad:i?'Reparto '+i:'Centro'}));
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
  await context.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
  await page.addInitScript(()=>{sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');});
  await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2&&typeof tarifasMensajeriaAdminRaw!=='undefined'&&tarifasMensajeriaAdminRaw.length===171);
  assert.equal(await page.evaluate(()=>PTHSecureData.token()),null,'this is the anonymous catalogue');
  const elementsBefore=await page.locator('*').count();
  assert.equal(await page.locator('#list-admin-mensajeria tr').count(),0,'a public visitor must not build 171 hidden administrative rows');
  assert.equal(await page.evaluate(()=>tarifasMensajeria['Centro Habana'].Centro.pq),6,'the checkout tariff remains ready without its administrative table');
  assert.equal(await page.locator('#check-municipio option[value="Centro Habana"]').count(),1);
  await page.evaluate(()=>addProductFromCard('Equipo A'));
 await page.evaluate(()=>document.querySelector('#cart-modal[data-page="1"] #sf-full')?.click());
  await page.locator('#check-municipio').selectOption('Centro Habana');
  await page.locator('#check-localidad').selectOption('Centro');
  assert.match(await page.locator('#resumen-envio').innerText(),/6/);
  assert.match(await page.locator('#total-convertido').innerText(),/106/);
  await page.evaluate(()=>toggleCartModal(false));
  await context.close();
  // A separate, actually verified synthetic admin must still open/search/edit.
  fixture.f.rows.gestores[0].rol='admin';
  const admin=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await admin.newPage();
  await admin.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
  await p.addInitScript(({actor,token,until})=>{
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
   localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:true,data:{...actor,rol:'admin',password:'__session__'}}));
  },{actor:fixture.f.rows.gestores[0],token:fixture.tokens.a,until:fixture.until});
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());
  await p.goto(fixture.origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.currentUserData?.rol==='admin'&&!document.getElementById('sec-admin-master').classList.contains('hidden')&&typeof tarifasMensajeriaAdminRaw!=='undefined'&&tarifasMensajeriaAdminRaw.length===171);
  assert.equal(await p.locator('#list-admin-mensajeria tr').count(),0,'the inactive admin tab also stays unbuilt');
  const readsBefore=fixture.requests.filter(r=>r.table==='tarifas_mensajeria'||r.path==='/rest/v1/tarifas_mensajeria').length;
  await p.locator('#tab-mensajeria').click();
  await p.waitForFunction(()=>document.querySelectorAll('#list-admin-mensajeria tr').length===171);
  assert.equal(fixture.requests.filter(r=>r.table==='tarifas_mensajeria'||r.path==='/rest/v1/tarifas_mensajeria').length,readsBefore,'opening the tab reuses the already verified tariff read');
  await p.locator('#search-mensajeria').fill('Reparto 170');
  await p.waitForFunction(()=>document.querySelectorAll('#list-admin-mensajeria tr').length===1);
  await p.getByRole('button',{name:'Configurar Reparto 170',exact:true}).click();
  assert.equal(await p.locator('#mensajeria-editor').isVisible(),true);
  assert.equal(await p.locator('#m-localidad').inputValue(),'Reparto 170');
  assert.equal(await p.locator('#m-precio-pq').inputValue(),'6');
  await p.locator('#cancel-tariff-editor').click();
  await admin.close();
  assert.equal(fixture.f.writes,0,'diagnostic never submits an order or financial change');
  assert.deepEqual(errors,[]);
  console.log('PASS actual tariff UI: public hidden rows=0, checkout=$106, 171 administrative zones render/search/open on demand; initial DOM='+elementsBefore+' elements; zero writes');
 }finally{await browser.close();await fixture.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
