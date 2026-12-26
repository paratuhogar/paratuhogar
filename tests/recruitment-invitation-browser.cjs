// All network and database writes are isolated. Reads use the real protected gateway;
// registration is captured at its transport boundary, never sent to production.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const parent='11111111-1111-4111-a111-111111111111';
const other='22222222-2222-4222-a222-222222222222';
let browser,fixture;
before(async()=>{
 ({fixture}=await import(pathToFileURL(path.join(root,'tests/fixtures/new-checkout.mjs')).href));
 browser=await chromium.launch({headless:true,...(process.platform==='darwin'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{})});
});
after(async()=>{await browser?.close();});
async function scenario(t,{blockedStorage=false,profile={},queryFailure=false,search='?s=invite01',prior=null,direct=false}={}){
 const f=await fixture(),inserts=[],errors=[];
 f.rows.gestores=[{id:parent,nombre:'José Alfredo Prueba',telefono:'5350000001',estado:'activo',activo:true,rol:'gestor',parent_id:null,...profile}];
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 t.after(()=>context.close());
 await context.routeWebSocket('**',s=>s.close());
 await context.addInitScript(({blockedStorage,prior})=>{
  sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
  if(prior)localStorage.setItem('pth_invitado_por_id',prior);
  if(blockedStorage){const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if((blockedStorage==='both'||this===localStorage)&&k==='pth_invitado_por_id')throw new DOMException('blocked','SecurityError');return original.call(this,k,v);};}
  window.alert=()=>{};
 },{blockedStorage,prior});
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.pathname==='/rest/v1/short_links')return route.fulfill({json:[{slug:direct?'direct1':'invite01',original_url:direct?'https://paratuhogar.org/index.html?invitado_por='+parent+'&registro=comercial':'https://paratuhogar.org/gestores.html?invitado_por='+parent,gestor:'José Alfredo Prueba'}]});
  if(url.pathname==='/functions/v1/secure-data'){
   const body=req.postDataJSON();
   if(body.action==='announcement')return route.fulfill({json:{data:{acknowledged:true},error:null}});
   if(body.action==='query'&&body.table==='gestores'&&body.op==='insert'){
    inserts.push(body.values);
    return route.fulfill({json:{data:null,error:null}});
   }
   if(body.action==='query'&&(!body.op||body.op==='select')){
    if(queryFailure&&body.table==='gestores')return route.fulfill({json:{data:null,error:{message:'synthetic unavailable'}}});
    return route.fulfill({json:await f.request(body,null)});
   }
   return route.fulfill({json:{data:null,error:{message:'Unexpected test write blocked'}}});
  }
  if(url.pathname.startsWith('/rest/v1/'))return route.fulfill({json:[]});
  if(url.origin==='https://paratuhogar.org'){
   let rel=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
   if(rel.endsWith('/'))rel+='index.html';
   const file=path.resolve(root,rel);
   if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({body:fs.readFileSync(file),contentType:file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.mp4')?'video/mp4':file.endsWith('.webp')?'image/webp':file.endsWith('.json')?'application/json':'application/octet-stream'});
  }
  return route.fulfill({body:'',contentType:req.resourceType()==='stylesheet'?'text/css':'application/json'});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto('https://paratuhogar.org/index.html'+search);
 return {page,f,inserts,errors};
}
async function catalog(s){
 await s.page.waitForURL('**/vender.html?**');
 await s.page.getByRole('link',{name:'Explorar catálogo completo'}).click();
 await s.page.waitForFunction(()=>typeof processRegister==='function');
}
async function register(s){
 await s.page.evaluate(()=>{document.getElementById('login-overlay').classList.remove('hidden');toggleLoginMode('register');});
 await s.page.locator('#reg-name').fill('Synthetic applicant');
 await s.page.locator('#reg-tel').fill('50000831');
 await s.page.locator('#reg-pass').fill('synthetic-only');
 await s.page.evaluate(()=>processRegister());
}
test('browsing the catalog keeps the invitation and submits only to the principal',async t=>{
 const s=await scenario(t);await catalog(s);
 assert.equal(new URL(s.page.url()).searchParams.get('invitado_por'),parent);
 await register(s);
 assert.equal(s.inserts.length,1);
 assert.equal(s.inserts[0][0].parent_id,parent);
 assert.equal(s.inserts[0][0].estado,'pendiente_subgestor');
 assert.equal(s.inserts[0][0].questionnaire,undefined);
 assert.match(await s.page.locator('#form-register').innerText(),/Solicitud Enviada/i);
 assert.equal(await s.page.locator('#reg-team-name').innerText(),'José Alfredo Prueba');
 assert.equal(s.f.writes,0,'no database writes, even to the shared checkout fixture');
 assert.equal(await s.page.evaluate(()=>PTHAffiliate.checkoutReference()),null,'recruitment is not a sales link');
 assert.deepEqual(s.errors,[]);
});
for(const width of [320,390])test('direct registration via short link completes with the verified team at '+width+'px',async t=>{
 const s=await scenario(t,{search:'?s=direct1',direct:true});
 const p=s.page;
 p.setDefaultTimeout(5000);
 await p.setViewportSize({width,height:650});
 await p.locator('#reg-name').fill('Persona de prueba');
 await p.locator('#reg-tel').fill('50000831');
 await p.locator('#reg-pass').fill('synthetic-only');
 await p.getByRole('button',{name:'Enviar solicitud al equipo'}).click();
 await p.locator('#reg-team-name').waitFor();
 assert.equal(await p.locator('#reg-team-name').innerText(),'José Alfredo Prueba');
 assert.equal(s.inserts.length,1);
 assert.equal(s.inserts[0][0].parent_id,parent);
 assert.equal(s.inserts[0][0].estado,'pendiente_subgestor');
 assert.deepEqual(s.errors,[]);
});
test('direct invitation rejects a short password and an existing phone without confirming a new request',async t=>{
 const s=await scenario(t,{search:'?invitado_por='+parent+'&registro=comercial'});
 const p=s.page;
 p.setDefaultTimeout(4500);
 await p.locator('#reg-name').fill('Persona de prueba');
 await p.locator('#reg-tel').fill('5350000001');
 await p.locator('#reg-pass').fill('123');
 await p.locator('#reg-submit').click();
 await p.getByText(/al menos 6 caracteres/).first().waitFor({timeout:3000});
 await p.locator('#reg-pass').fill('synthetic-only');
 await p.locator('#reg-submit').click();
 await p.waitForFunction(()=>document.querySelector('#reg-status').textContent.includes('ya está registrado'),null,{timeout:3000});
 assert.equal(s.inserts.length,0);
 assert.equal(await p.locator('#reg-team-name').count(),0);
 assert.equal(await p.locator('#reg-submit').isEnabled(),true);
 assert.equal(await p.locator('#pth-analytics-banner').isVisible(),false);
 await p.evaluate(()=>closeLogin());
 await p.locator('#pth-analytics-banner').waitFor({state:'visible'});
 await p.getByRole('button',{name:'Rechazar',exact:true}).click();
 assert.equal(await p.locator('#pth-analytics-banner').isVisible(),false);
 assert.deepEqual(s.errors,[]);
});
test('reloading preserves invitation even when writing invitation storage is blocked',async t=>{
 const s=await scenario(t,{blockedStorage:true});await catalog(s);await s.page.reload();
 await s.page.waitForFunction(()=>typeof processRegister==='function');await register(s);
 assert.equal(s.inserts.length,1);assert.equal(s.inserts[0][0].parent_id,parent);assert.deepEqual(s.errors,[]);
});
for(const options of [{queryFailure:true},{profile:{estado:'inactivo'}},{profile:{parent_id:other}},{search:'?invitado_por=invalid&registro=gestor'}])test('unverifiable invitation never becomes an independent registration '+JSON.stringify(options),async t=>{
 const s=await scenario(t,options);if(options.search)await s.page.waitForFunction(()=>typeof processRegister==='function');else await catalog(s);
 await register(s);assert.equal(s.inserts.length,0);assert.match(await s.page.locator('#reg-status').innerText(),/invitación|invitado|gestor principal/i);
});
test('a fresh explicit invitation supersedes the previous principal',async t=>{
 const s=await scenario(t,{prior:other});await catalog(s);await register(s);
 assert.equal(s.inserts.length,1);assert.equal(s.inserts[0][0].parent_id,parent);
});
test('landing product and catalog links carry the invitation without changing sales referral memory',async t=>{
 const s=await scenario(t);await s.page.waitForURL('**/vender.html?**');
 const links=await s.page.locator('a[href]').evaluateAll(nodes=>nodes.filter(a=>new URL(a.href).origin===location.origin&&!a.getAttribute('href').startsWith('#')).map(a=>a.href));
 assert.ok(links.some(u=>new URL(u).pathname.startsWith('/producto/')));
 for(const url of links)assert.equal(new URL(url).searchParams.get('invitado_por'),parent,url);
 assert.equal(await s.page.evaluate(()=>localStorage.getItem('pth_referrer_smart')),null);
});
test('the direct registration CTA remains open after catalog startup and identifies the principal',async t=>{
 const s=await scenario(t);await s.page.waitForURL('**/vender.html?**');
 await s.page.locator('.register-link').first().click();
 await s.page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);
 assert.equal(await s.page.locator('#form-register').isVisible(),true);
 assert.equal(await s.page.locator('#login-overlay').isVisible(),true);
 await s.page.waitForFunction(()=>document.getElementById('reg-invitation').textContent.includes('José Alfredo'));
 assert.match(await s.page.locator('#reg-invitation').innerText(),/José Alfredo/);
});
for(const blockedStorage of [true,'both'])test('product browsing and returning to the catalog retain the principal with blocked invitation storage: '+blockedStorage,async t=>{
 const s=await scenario(t,{blockedStorage});await s.page.waitForURL('**/vender.html?**');
 await s.page.locator('a[href*="/producto/"]').first().click();
 await s.page.getByRole('link',{name:'Ver catálogo',exact:true}).click();
 await s.page.waitForFunction(()=>typeof processRegister==='function');
 assert.equal(await s.page.evaluate(()=>PTHGestorInvitation.current()),parent);
 await register(s);
 assert.equal(s.inserts.length,1,await s.page.evaluate(()=>document.getElementById('reg-status')?.textContent));assert.equal(s.inserts[0][0].parent_id,parent);
});
test('another tab changing local invitation storage cannot reparent the open application',async t=>{
 const s=await scenario(t);await catalog(s);
 await s.page.evaluate(other=>localStorage.setItem('pth_invitado_por_id',other),other);
 await register(s);assert.equal(s.inserts.length,1);assert.equal(s.inserts[0][0].parent_id,parent);
});
test('opening a catalog detail preserves invitation in its history URL, not in share URLs',async t=>{
 const s=await scenario(t,{blockedStorage:'both'});await catalog(s);
 await s.page.waitForFunction(()=>typeof productosRaw!=='undefined'&&productosRaw.length===2);
 await s.page.evaluate(()=>openDetail('Equipo A'));
 assert.equal(new URL(s.page.url()).searchParams.get('invitado_por'),parent);
 assert.equal(await s.page.evaluate(()=>new URL(getPermanentProductUrl(productosRaw[0]),location.origin).searchParams.has('invitado_por')),false,'sharing is not recruiting');
});
test('recruitment channel survives short link and sends the verified parent with the application',async t=>{
 const s=await scenario(t,{search:'?s=invite01&canal=facebook'});
 await s.page.waitForURL('**/vender.html?**');
 await s.page.waitForFunction(()=>document.querySelector('#host').textContent.includes('José Alfredo'),null,{timeout:3500});
 assert.equal(await s.page.locator('#principal-estimate').count(),0);
 assert.doesNotMatch(await s.page.locator('body').innerText(),/gestor/i);
 await s.page.fill('#unit','3.50');await s.page.fill('#units','2');
 assert.equal(await s.page.innerText('#estimate'),'7.00 USD');
 await catalog(s);await register(s);
 assert.doesNotMatch(await s.page.locator('#form-register').innerText(),/gestor/i);
 assert.equal(s.inserts[0][0].team_source,'facebook');
 assert.equal(s.inserts[0][0].parent_id,parent);
});
test('legacy invitation, public copy, mobile layout and local shop preview',async t=>{
 const s=await scenario(t,{search:'?s=invite01&canal=qr'});
 const p=s.page;
 await p.waitForURL('**/vender.html?**');
 await p.goto('https://paratuhogar.org/gestores.html?invitado_por='+parent+'&canal=qr');
 await p.waitForURL('**/vender.html?**');
 await p.locator('#contact').waitFor();
 assert.match(await p.locator('#contact').getAttribute('href'),/^https:\/\/wa.me\/5350000001/);
 for(const width of [390,320,360,768,1440]){
  await p.setViewportSize({width,height:width>900?930:844});
  await p.evaluate(()=>document.fonts.ready);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.doesNotMatch(await p.locator('body').textContent(),/gestor/i);
  assert.doesNotMatch(await p.title(),/gestor/i);
  for(const href of await p.locator('.register-link').evaluateAll(links=>links.map(a=>a.href))){
   assert.equal(new URL(href).searchParams.get('invitado_por'),parent);
   assert.equal(new URL(href).searchParams.get('registro'),'comercial');
  }
  if(process.env.LANDING_SHOTS)await p.screenshot({path:process.env.LANDING_SHOTS+'/venta-'+width+'.png',fullPage:false});
 }
 await p.click('#customize');
 await p.fill('#trial-name','Mi tienda de prueba');await p.selectOption('#trial-style',{index:2});
 await p.click('dialog button');
 assert.equal(await p.innerText('#trial-person'),'Mi tienda de prueba');
 await p.fill('#unit','3,50');await p.fill('#units','2');
 assert.equal(await p.innerText('#estimate'),'7.00 USD');
 await p.fill('#units','-2');assert.equal(await p.innerText('#estimate'),'Revisa las cantidades');
 await p.locator('.register-link').first().click();
 await p.waitForURL('**/index.html?registro=comercial**');
 await p.locator('#reg-invitation').waitFor();
 await p.waitForFunction(()=>document.querySelector('#reg-invitation').textContent.includes('José Alfredo'));
 assert.doesNotMatch(await p.locator('#login-overlay').innerText(),/gestor/i);
 assert.deepEqual(s.errors,[]);
});

test('escaparate · anuncios, conversación y comisión sin registros ni pedidos reales',async t=>{
 const {page:p,errors,inserts,f}=await scenario(t);
 await p.waitForURL('**/vender.html?**');
 await p.locator('.numbers').waitFor({timeout:7000});
 const clips=[],writes=[];
 p.on('request',r=>{
  if(r.url().includes('/academia/'))clips.push(r.url());
  if(r.method()==='POST'&&r.url().includes('/functions/')&&!['stories','image','visit'].includes(r.postDataJSON().op||r.postDataJSON().operation))writes.push(r.url());
 });
 assert.equal(await p.locator('.catalog article').count(),6);
 assert.equal(await p.locator('#lesson video').getAttribute('src'),null);
 await p.locator('.catalog button').first().click();
 await p.fill('#brand-name','Tienda de Ana');
 for(let i=0;i<6;i++){
  await p.selectOption('#featured',String(i));
  await p.waitForFunction(()=>!document.querySelector('#save').disabled);
  assert.match(await p.getAttribute('#poster','aria-label'),/Tienda de Ana/);
  assert.equal(await p.evaluate(()=>document.querySelector('#poster').height),1280);
 }
 await p.selectOption('#featured','1');
 await p.locator('input[value=square]').check();
 await p.waitForFunction(()=>document.querySelector('#poster').height===720&&!document.querySelector('#save').disabled);
 const downloaded=p.waitForEvent('download');await p.click('#save');
 const file=await downloaded;
 assert.match(file.suggestedFilename(),/publicacion/);
 assert.ok(fs.statSync(await file.path()).size>5000);
 assert.equal(await p.innerText('#chat-name'),'Tienda de Ana');
 for(let i=0;i<3;i++)await p.click('#advance');
 assert.match(await p.innerText('.thread'),/Pedido entregado/);
 await p.click('#advance');assert.equal(await p.locator('.thread p:visible').count(),1);
 await p.fill('#unit','0,29');await p.fill('#units','3');
 assert.equal(await p.innerText('#month'),'3.48 USD');
 await p.fill('#rate-range','5');await p.fill('#count-range','20');
 assert.equal(await p.innerText('#month'),'400.00 USD');
 assert.equal(await p.locator('[data-clip]').count(),9);
 assert.deepEqual(clips,[]);
 await p.click('[data-clip=studio]');await p.waitForSelector('#lesson[open]');
 assert.match(await p.getAttribute('#lesson video','src'),/studio\.mp4/);
 await p.click('#lesson button');await p.waitForFunction(()=>!document.querySelector('#lesson video').hasAttribute('src'));
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(inserts,[]);assert.equal(f.writes,0);
 if(process.env.LANDING_SHOTS){
  for(const width of [390,1366]){
   await p.setViewportSize({width,height:860});
   for(const id of ['productos','studio','comision','pasos','academia']){
    await p.locator('#'+id).evaluate(el=>el.scrollIntoView());
    await p.screenshot({path:process.env.LANDING_SHOTS+'/'+id+'-'+width+'.png'});
   }
  }
 }
});
