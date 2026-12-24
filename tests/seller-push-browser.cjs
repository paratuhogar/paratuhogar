// Real storefront on loopback. Stub the device and the network beyond the local gateway.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const id='11111111-1111-4111-8111-111111111111';
test('Mi perfil → Avisos is opt-in and lazy, supports test, editing, history, mobile, opt-out and blocked permissions',async()=>{
 const fixture=await startFixture();
 const {f,actors:{a},tokens,until,origin}=fixture;
 a.id=f.rows.pth_feedback_announcement_ack[0].gestor_id=f.rows.pth_secure_sessions[0].gestor_id='55555555-5555-4555-8555-555555555555';
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
 const errors=[],calls=[];
 let settings=null,modules=0;
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  p.setDefaultTimeout(6500);
  p.on('pageerror',err=>errors.push(err.message));
  p.on('dialog',d=>d.dismiss());
  await p.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url());
   if(url.origin!==origin)return r.abort();
   if(url.pathname==='/js/seller-push.mjs')modules++;
   if(url.pathname!=='/functions/v1/seller-push')return r.continue();
   if(req.headers().authorization!=='Bearer '+tokens.a)errors.push('Wrong session');
   const body=req.postDataJSON(); calls.push(body.op);
   const reply=json=>r.fulfill({json});
   switch(body.op){
    case 'config':return reply({enabled:true,publicKey:Buffer.from([4,...Array(64).fill(1)]).toString('base64url')});
    case 'save':settings=body;return reply({saved:true});
    case 'test':return reply({accepted:true});
    case 'status':return reply({active:!!settings,topics:settings?.topics,quiet:settings?.quiet});
    case 'history':return reply({history:[{id,created_at:new Date().toISOString(),items:[{kind:'referral'},{kind:'commission'}]}]});
    case 'remove':settings=null;return reply({removed:true,shared:false});
    default:errors.push(body.op);return r.abort();
   }
  });
  await p.addInitScript(({a,token,until})=>{
   sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
   for(const k of ['sl_tutorial_completed_v1','pth_subgestor_onboarding_v1','info_precios_v1'])localStorage.setItem(k,'true');
   localStorage.setItem('pth_last_seen_level','0');localStorage.setItem('pth_secure_token',token);
   localStorage.setItem('pth_secure_token_expires_at',String(until));
   localStorage.setItem('pth_session',JSON.stringify({name:a.nombre,isAdmin:false,data:{...a,password:'__session__'}}));
   window.prompts=0;
   Object.defineProperty(window,'Notification',{value:{permission:localStorage.fakePermission||'default',async requestPermission(){window.prompts++;return this.permission=localStorage.fakePermission='granted'}}});
   const sub={endpoint:'https://fcm.googleapis.com/fcm/send/test',toJSON(){return {endpoint:this.endpoint,keys:{p256dh:'B'.repeat(87),auth:'a'.repeat(22)}}},async unsubscribe(){localStorage.removeItem('fakePush');return true}};
   const reg=Object.assign(new EventTarget(),{active:{state:'activated',scriptURL:location.origin+'/service-worker.js?v=20261006-ready1',postMessage(msg,ports){if(msg.type==='PTH_SELLER_PUSH_READY')ports[0].postMessage(true)}},
    pushManager:{getSubscription:async()=>localStorage.fakePush?sub:null,async subscribe(opts){
     if(!opts.userVisibleOnly||opts.applicationServerKey[0]!==4)throw Error('bad key');
     localStorage.fakePush='1';return sub;
    }}});
   Object.defineProperty(navigator,'serviceWorker',{value:Object.assign(new EventTarget(),{getRegistration:async()=>reg,register:async()=>reg,ready:Promise.resolve(reg)})});
  },{a,token:tokens.a,until});
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  const open=()=>p.locator('#gestor-profile-open').click();
  await open();assert.equal(modules,0);assert.deepEqual(calls,[]);
  const tab=p.locator('[aria-controls=sp-alerts]'),panel=p.locator('#seller-profile'),alerts=p.locator('#sp-alerts');
  const save=alerts.locator('[data-save]'),pilot=alerts.locator('[data-test]');
  await tab.click();
  await save.waitFor();
  await alerts.getByText(/catálogo se agrupan cada 30 minutos/).waitFor();
  assert.equal(await p.evaluate(()=>window.prompts),0);
  assert.equal(modules,1);
  assert.deepEqual(calls,['config']);
  if(process.env.PUSH_TMP)await panel.screenshot({path:process.env.PUSH_TMP+'/avisos.png'});
  await alerts.locator('summary').first().click();
  await alerts.locator('[value=empty]').uncheck();
  await save.click();await pilot.waitFor();
  assert.equal(await p.evaluate(()=>window.prompts),1);
  assert.equal(settings.topics.length,11);assert.ok(settings.topics.includes('points'));
  assert.equal(settings.topics.includes('empty'),false);assert.equal(settings.quiet,true);
  await pilot.click();await alerts.getByText(/Prueba enviada/).waitFor();
  assert.equal(calls.filter(op=>op==='test').length,1);
  assert.match(await alerts.locator('[role=status]').innerText(),/Para Tu Hogar · Notificaciones/);
  await alerts.locator('[data-quiet]').uncheck();
  await save.click();await alerts.getByText(/Preferencias guardadas/).waitFor();assert.equal(settings.quiet,false);
  for(const width of [320,360,390,1120]){
   await p.setViewportSize({width,height:810});
   assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'profile overflows at '+width);
  }
  await p.goto(origin+'/?aviso='+id,{waitUntil:'domcontentloaded'});
  await alerts.locator('[data-open]').getByText(/Pedido por tu enlace/).waitFor();
  assert.ok(!p.url().includes('aviso='));
  assert.equal(await alerts.locator('[value=empty]').isChecked(),false);
  assert.equal(await alerts.locator('[data-quiet]').isChecked(),false);
  await p.locator('#pth-theme').evaluate(el=>el.click());
  await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--night').trim()!=='');
  if(process.env.PUSH_TMP)await panel.screenshot({path:process.env.PUSH_TMP+'/avisos-dark.png'});
  await alerts.locator('[data-stop]').click();await alerts.getByText(/Avisos desactivados/).waitFor();
  assert.equal(settings,null);assert.equal(await p.evaluate(()=>!!localStorage.fakePush),false);
  await p.evaluate(()=>localStorage.fakePermission='denied');
  await p.reload({waitUntil:'domcontentloaded'});await open();await tab.click();
  await alerts.getByText(/bloqueadas/).waitFor();assert.equal(await save.isVisible(),false);
  assert.equal(await p.evaluate(()=>window.prompts),0);
  assert.deepEqual(errors,[]);
 } finally{await browser.close();await fixture.close()}
});
