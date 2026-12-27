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
