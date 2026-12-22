// Full storefront, local gateway and synthetic sessions. No requests to production.
const {chromium,webkit} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {startFixture} = require('./fixtures/offline-normal-http.cjs');
const out = process.env.PTH_ACADEMY_SHOTS;

(async()=>{
 const f = await startFixture();
 const browser = await (process.env.PTH_WEBKIT ? webkit : chromium).launch(process.env.PTH_WEBKIT ? {} : {executablePath:process.env.PTH_CHROMIUM});
 const claims = () => f.requests.filter(r=>r.operation==='claim_academy').length;
 const records = f.f.rows.pth_academy_announcement_ack;
 const errors = [];
 async function visit(width,who='a',blocked=false) {
  const context = await browser.newContext({viewport:{width,height:width===320?568:844},isMobile:width<768,hasTouch:width<768,colorScheme:width===320?'dark':'light',serviceWorkers:'block'});
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{
   if(r.status()>=400&&r.url().includes('secure-data')&&r.request().postDataJSON().action==='announcement')errors.push(r.status());
  });
  await page.route('**/*',route=>{
   const url = new URL(route.request().url()), file = url.pathname.slice(1);
   if(url.origin!==f.origin)return route.abort();
   if(file==='functions/v1/secure-data'&&route.request().postDataJSON()?.action==='service_pilot'){
    return route.fulfill({json:{data:{published:{},zones:[]},error:null}});
   }
   if(/^(assets\/fonts\/|img_productos\/optimized\/|assets\/icon-logo|guias\/gestores\.json)/.test(file)&&fs.existsSync(file))return route.fulfill({path:file});
   return route.continue();
  });
  await page.addInitScript(({actor,token,until,blocked})=>{
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
   for(const k of ['info_precios_v1','sl_tutorial_completed_v1','pth_subgestor_onboarding_v1'])localStorage.setItem(k,'true');
   localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   if(blocked)document.addEventListener('DOMContentLoaded',()=>{
    const d=document.createElement('dialog');d.id='testing-overlay';document.body.append(d);d.showModal();
   });
  },{actor:f.actors[who],token:f.tokens[who],until:f.until,blocked});
  await page.goto(f.origin+'/');
  await page.locator('.qo-card').first().waitFor();
  return {page,context,popup:page.locator('#academy-announcement[open]')};
 }
 try {
  if(out)fs.mkdirSync(out,{recursive:true});
  for(const width of [390,320,1280]){
   records.length=0;
   const before = claims();
   const {page,context,popup} = await visit(width,'a',width===390);
   if(width===390){
    await page.waitForTimeout(800);
    assert.equal(claims(),before);
    await page.evaluate(()=>{document.querySelector('#testing-overlay').close();document.querySelector('#cart-modal').classList.remove('hidden');});
    await page.waitForTimeout(700);
    assert.equal(claims(),before);
    await page.evaluate(()=>document.querySelector('#cart-modal').classList.add('hidden'));
   }
   await popup.waitFor();
   assert.equal(await page.locator('dialog[open]').count(),1);
   assert.equal(await page.evaluate(()=>document.activeElement.id),'academy-news-title');
   assert.equal(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   for(const button of await popup.locator('button').all())assert.ok((await button.boundingBox()).height>=44);
   assert.equal(claims(),before+1);
   assert.deepEqual(records,[{gestor_id:f.actors.a.id}]);
   assert.equal(f.requests.some(r=>/\.mp4$/.test(r.path)),false);
   if(out){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:out+'/Aviso-'+width+'.png',animations:'disabled'});}
   if(width===390){
    await popup.locator('[data-start]').click();
    await page.locator('#pth-academy dialog[open]').waitFor();
   }else if(width===320)await page.keyboard.press('Escape');
   else await popup.getByText('Entendido').click();
   await popup.waitFor({state:'detached'});
   await page.reload();await page.locator('.qo-card').first().waitFor();
   await page.waitForTimeout(700);
   assert.equal(await popup.count(),0);
   await context.close();
   const fresh = await visit(width);
   await fresh.page.waitForTimeout(700);
   assert.equal(await fresh.popup.count(),0);
   assert.equal(claims(),before+1);
   await fresh.context.close();
   console.log('PASS',width,'px, one claim across reload and devices');
  }
  f.actors.b.parent_id=f.actors.a.id;
  const child=await visit(390,'b');
  await child.popup.waitFor();
  assert.equal(records.length,2);
  await child.popup.getByLabel('Cerrar aviso de la Academia').click();
  await child.popup.waitFor({state:'detached'});
  await child.context.close();
  records.length=0;
  const stale=await visit(390,'a',true);
  await stale.page.waitForTimeout(600);
  await stale.page.evaluate(()=>{PTHSecureData.clearSession();document.querySelector('#testing-overlay').close();});
  await stale.page.waitForTimeout(650);
  assert.equal(records.length,0);
  assert.equal(await stale.popup.count(),0);
  await stale.context.close();
  assert.deepEqual(errors,[]);
  assert.equal(f.f.writes,0);
  console.log('PASS separate subgestor, dismiss, logout while waiting, no sales');
 }catch(error){
  for(const ctx of browser.contexts())for(const page of ctx.pages()){
   console.error(errors,f.requests.filter(r=>r.action==='announcement'||r.path.includes('academy-announcement')),await page.evaluate(()=>[window.sellerAcademyAccount?.(),document.activeElement?.id,Array.from(document.querySelectorAll('dialog[open], [aria-modal=true], .fixed.inset-0, #cart-modal, #detail-modal, #referral-notice, #sec-catalogo')).filter(n=>n.getClientRects().length).map(n=>n.id)]));
   if(out)await page.screenshot({path:out+'/problem.png'});
  }
  throw error;
 }finally{await browser.close();await f.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
