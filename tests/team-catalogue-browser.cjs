// Public landing -> team login on a slow phone. Only the local synthetic gateway is reachable.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {startFixture} = require('./fixtures/offline-normal-http.cjs');

test('team login supersedes a public read and refresh updates visibility and gains without a page reload', async () => {
 const f = await startFixture();
 const {a:member,b:owner} = f.actors;
 member.parent_id = owner.id;
 const rows = f.f.rows;
 rows.productos = Array.from({length:139}, (_,i)=>({...rows.productos[0], id:'p'+i,nombre:'Equipo '+i}));
 rows.precios_personalizados = rows.productos.slice(0,137).map(({id},i)=>({
  gestor:owner.nombre,producto_id:id,nuevo_precio:100,visible_subgestor:i<38,comision_subgestor:i<54?7:0
 }));
 const browser = await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
 const pending = Promise.withResolvers(), release = Promise.withResolvers();
 try {
  const c = await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const p = await c.newPage(), errors=[];
  p.setDefaultTimeout(8500);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
   const req=route.request(), url=new URL(req.url());
   if(url.origin!==f.origin)return route.abort();
   if(url.pathname==='/functions/v1/secure-data' && !req.headers().authorization){
    const body=req.postDataJSON();
    if(body.table==='productos' && body.columns.includes('comision')){
     pending.resolve();
     await release.promise;
    }
   }
   return route.continue();
  });
  await p.goto(f.origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof processLogin==='function' && !window.gestorName);
  await Promise.race([pending.promise,p.waitForTimeout(5000).then(()=>{throw Error('Public read missing');})]);
  assert.equal(await p.locator('#team-catalogue').isVisible(),false);
  await p.evaluate(async ({nombre,password})=>{
   document.getElementById('log-user').value=nombre;
   document.getElementById('log-pass').value=password;
   await processLogin();
  },member);
  const count=p.locator('#team-catalogue-count');
  await count.waitFor({state:'visible'});
  assert.equal(await count.innerText(),'38 de 40 con ganancia');
  release.resolve();
  await p.locator('.qo-gain').first().waitFor({state:'visible'});
  await p.waitForLoadState('networkidle');
  assert.equal(await p.evaluate(()=>productosRaw.length),40);
  assert.equal(await p.evaluate(()=>productosRaw.some(p=>Number(p.id.slice(1))>=38 && Number(p.id.slice(1))<137)),false);
  assert.equal(await p.evaluate(()=>productosRaw.filter(p=>Number(p.comision)===7).length),38);
  assert.match(await p.locator('.qo-gain').allInnerTexts().then(t=>t.join(' ')),/Tu ganancia\s*\$7/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await p.locator('#pth-welcome-skip').click();
  await p.evaluate(()=>openTeamPreview());
  assert.equal(await p.locator('#team-preview').count(),0);
  assert.equal(await p.locator('#team-preview-home').evaluate(n=>n.style.display),'none');
  rows.precios_personalizados[0].visible_subgestor=false;
  rows.precios_personalizados[1].comision_subgestor=9;
  await p.locator('#team-catalogue button').click();
  await p.waitForFunction(()=>document.getElementById('team-catalogue-count').textContent==='37 de 39 con ganancia');
  assert.equal(await p.evaluate(()=>productosRaw.some(p=>p.id==='p0')),false);
  assert.equal(await p.evaluate(()=>productosRaw.find(p=>p.id==='p1').comision),'9.00');
  assert.deepEqual(errors,[]);
 } finally {
  release.resolve();
  await browser.close();
  await f.close();
 }
});

test('private preview shows team prices only, separates hidden products and never modifies the seller cart',async()=>{
 const f=await startFixture(), owner=f.actors.a;
 const {productos}=f.f.rows;
 Object.assign(productos[0],{nombre:'Ventilador',precio_flexible:'SI'});
 Object.assign(productos[1],{nombre:'Batería para triciclo 75Ah'});
 productos.push({...productos[0],nombre:'Sin configurar',id:'new'},{...productos[0],nombre:'Sin stock',id:'sold',disponible:'NO'});
 f.f.rows.precios_personalizados=[
  {gestor:owner.nombre,producto_id:'pA',nuevo_precio:115,comision_subgestor:7,visible_subgestor:true},
  {gestor:owner.nombre,producto_id:'pB',nuevo_precio:200,comision_subgestor:17,visible_subgestor:false}
 ];
 const {webkit}=require('playwright');
 const browser=await (process.env.PTH_WEBKIT?webkit:chromium).launch(process.env.PTH_WEBKIT?{}:{executablePath:process.env.PTH_CHROMIUM});
 try{
  for(const width of [320,390,1280]){
   const c=await browser.newContext({viewport:{width,height:730},hasTouch:true,isMobile:width<600,serviceWorkers:'block'});
   const p=await c.newPage(),errors=[];
   p.setDefaultTimeout(6500);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('dialog',d=>{errors.push(d.message());d.dismiss()});
   await c.route('**/*',r=>new URL(r.request().url()).origin===f.origin?r.continue():r.abort());
   await p.addInitScript(({owner,token,until,width})=>{
    sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v] of Object.entries({pth_secure_token:token,pth_secure_token_expires_at:until,pth_session:JSON.stringify({name:owner.nombre,data:owner}),sl_tutorial_completed_v1:true,info_precios_v1:true,pth_last_seen_level:0,'pth-theme':width===320?'dark':'light'}))localStorage.setItem(k,v);
   },{owner,token:f.tokens.a,until:f.until,width});
   await p.goto(f.origin);
   await p.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===4);
   await p.evaluate(()=>showSection('dashboard'));
   await p.waitForSelector('#sec-dashboard[data-panel=resumen]');
   const before=()=>p.evaluate(()=>JSON.stringify([cart,productosRaw,window.PTHSecureData.accountId(),location.href]));
   const initial=await before(),start=f.requests.length;
   await p.locator('#team-preview-home').click();
   const modal=p.locator('#team-preview');
   await modal.locator('li').first().waitFor();
   assert.equal(await modal.locator('li').count(),2);
   assert.match(await modal.innerText(),/Tu ganancia · \$7.00/);
   assert.match(await modal.innerText(),/Precio de venta · \$115.00/);
   assert.match(await modal.innerText(),/Sin comisión asignada/);
   assert.doesNotMatch(await modal.innerText(),/triciclo|Sin stock|\$17.00|\$25.00/);
   assert.equal(await modal.evaluate(d=>d.scrollWidth<=d.clientWidth && d.getBoundingClientRect().width<=innerWidth),true);
   if(process.env.PTH_TEAM_SHOT)await p.screenshot({path:'/private/tmp/pth-team-check-'+width+'.png'});
   await modal.locator('input').fill('bateria 75');
   assert.match(await modal.innerText(),/Revisa la pestaña Ocultos/);
   await modal.getByRole('button',{name:/Ocultos/}).click();
   assert.match(await modal.innerText(),/Batería para triciclo/);
   assert.doesNotMatch(await modal.innerText(),/Tu ganancia|\$17.00/);
   const reads=f.requests.slice(start).filter(r=>['productos','precios_personalizados'].includes(r.table));
   assert.equal(reads.filter(r=>r.table==='precios_personalizados').length,1);
   assert.ok(reads.every(r=>r.hasAuthorization));
   await modal.getByRole('button',{name:'Cerrar'}).click();
   assert.equal(await before(),initial);
   await p.locator('#btn-dash-precios').click();
   await p.waitForSelector('#input-price-pA');
   await p.locator('#team-preview-prices').click();
   await modal.locator('li').first().waitFor();
   await p.evaluate(()=>window.dispatchEvent(new Event('pth:session-changed')));
   await modal.waitFor({state:'detached'});
   assert.deepEqual(errors,[]);
   await c.close();
  }
 } finally {await browser.close();await f.close()}
});
