// Local-only full panel and PostgreSQL. Never use production accounts here.
const {chromium,webkit}=require('playwright');
const {PGlite}=require('@electric-sql/pglite');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');

(async()=>{
 const db=new PGlite(), fixture=await startFixture();
 let browser;
 try{
  const {a,b}=fixture.actors;
  for(const [i,actor] of [a,b].entries()){
   actor.id=randomUUID();
   for(const table of ['pth_secure_sessions','pth_feedback_announcement_ack','pth_academy_announcement_ack'])
    fixture.f.rows[table][i].gestor_id=actor.id;
  }
  b.parent_id=a.id;
  const admin=randomUUID(),blocked=randomUUID(),expired=randomUUID();
  await db.exec(`create role anon; create role authenticated;
   create table gestores(id uuid primary key,parent_id uuid,rol text default 'gestor',activo boolean default true,estado text default 'activo',password text default 'test');
   insert into gestores(id,parent_id,rol,estado) values
    ('${a.id}',null,'gestor','activo'),('${b.id}','${a.id}','gestor','activo'),
    ('${admin}',null,'admin','activo'),('${blocked}',null,'gestor','bloqueado'),('${expired}',null,'gestor','activo');
   create table pth_secure_sessions as select id gestor_id, now()+case when id='${expired}' then interval '-1 minute' else interval '1 day' end expires_at,
    encode(sha256(convert_to(case when id='${a.id}' then '${fixture.tokens.a}' else '${fixture.tokens.b}' end,'UTF8')),'hex') token_hash,
    encode(sha256(convert_to(password,'UTF8')),'hex') credential_hash from gestores;`);
  await db.exec(fs.readFileSync('supabase/migrations/20261226104030_telegram_poll.sql','utf8'));
  const rpc=async(id,token,answer=null)=>(await db.query('select public.pth_telegram_poll($1,$2,$3) result',[id,token,answer])).rows[0].result;
  await db.exec('set role anon');
  await assert.rejects(db.query('select * from pth_telegram_poll.answers'),/permission denied/);
  for(const id of [a.id,admin,blocked,expired])await assert.rejects(rpc(id,fixture.tokens.b,'ventas'),/invalid session/);
  await assert.rejects(rpc(b.id,fixture.tokens.b,'bad'),/check constraint/);
  await db.exec(`reset role; update gestores set activo=false where id='${a.id}';set role anon`);
  await assert.rejects(rpc(b.id,fixture.tokens.b),/invalid session/);
  await db.exec(`reset role; update gestores set activo=true;set role anon`);
  assert.equal(await rpc(b.id,fixture.tokens.b),false);
  console.log('PASS private answers, invalid roles, parent, session, choices');
  browser=process.env.PTH_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
  const events=[];
  let lose=false,fail=false;
  async function open(who,width,answered=false){
   const context=await browser.newContext({viewport:{width,height:830},serviceWorkers:'block',hasTouch:width<700,isMobile:width<700});
   await context.route('**/*',async route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin!==fixture.origin)return route.abort();
    const file=url.pathname.slice(1);
    if(/^(assets\/fonts\/|assets\/icon-logo)/.test(file)&&fs.existsSync(file))return route.fulfill({path:file});
    if(!url.pathname.endsWith('/rpc/pth_telegram_poll'))return route.continue();
    const {p_id,p_token,p_answer}=req.postDataJSON();
    assert.equal(p_id,fixture.actors[who].id);
    events.push(p_answer);
    if(p_answer && fail){fail=false;return route.fulfill({status:400,json:{message:'test failure'}});}
    const result=await rpc(p_id,p_token,p_answer);
    if(p_answer && lose){lose=false;return route.abort();}
    return route.fulfill({json:result});
   });
   await context.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   },{actor:fixture.actors[who],token:fixture.tokens[who],until:fixture.until});
   const page=await context.newPage();
   page.on('pageerror',e=>console.error(e.message));
   page.setDefaultTimeout(10000);
   const before=events.length;
   await page.goto(fixture.origin);
   await page.locator('.qo-card').first().waitFor();
   assert.equal(events.length,before);
   if(width===390)await page.evaluate(()=>document.documentElement.classList.add('dark'));
   const checked=page.waitForResponse(r=>r.url().endsWith('/rpc/pth_telegram_poll'));
   await page.evaluate(()=>showSection('dashboard'));
   await checked;
   const card=page.locator('#dp-telegram');
   if(answered){
    await page.waitForFunction(id=>localStorage.getItem('pth_telegram_answered_v1:'+id)==='1',fixture.actors[who].id);
    assert.equal(await card.count(),0);
    return context.close();
   }
   await card.waitFor();
   await page.evaluate(()=>document.fonts.ready);
   assert.ok(await card.evaluate(el=>el.matches('dialog:modal')));
   assert.equal(await card.locator('button[value]').count(),4);
   assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().top<innerHeight));
   if(process.env.PTH_POLL_SHOTS)await page.screenshot({path:process.env.PTH_POLL_SHOTS+'/poll-'+width+'.png'});
   return {context,page,card};
  }
  const firstDevice=await open('a',390);
  await firstDevice.page.keyboard.press('Escape');
  await firstDevice.card.waitFor({state:'hidden'});
  await firstDevice.page.evaluate(()=>showSection('catalogo'));
  events.length=0;
  const {context,page,card}=await open('a',350);
  await card.getByRole('button',{name:'Ahora no'}).click();
  await page.locator('#btn-dash-pedidos').click();
  assert.ok(await card.isHidden());
  await page.locator('#btn-dash-resumen').click();
  assert.deepEqual(events,[null]);
  assert.ok(await card.isHidden());
  assert.equal(await rpc(a.id,fixture.tokens.a),false);
  await page.evaluate(()=>{showSection('catalogo');showSection('dashboard')});
  await card.waitFor();
  fail=true;
  await card.locator('[value=ventas]').click();
  await card.getByText(/No pudimos/).waitFor();
  assert.equal(await rpc(a.id,fixture.tokens.a),false);
  await card.locator('[value=ventas]').evaluate(el=>{el.click();el.click()});
  await card.waitFor({state:'detached'});
  assert.deepEqual(events,[null,null,'ventas','ventas']);
  await page.evaluate(()=>{showSection('catalogo');showSection('dashboard')});
  assert.equal(await card.count(),0);
  await context.close();
  await firstDevice.page.evaluate(()=>showSection('dashboard'));
  await firstDevice.page.waitForFunction(id=>localStorage.getItem('pth_telegram_answered_v1:'+id)==='1',a.id);
  assert.equal(await firstDevice.card.count(),0);
  await firstDevice.context.close();
  await open('a',1024,true);
  console.log('PASS seller, phone, network error, double tap, same account on new device');
  const child=await open('b',1024);
  lose=true;
  await child.card.locator('[value=instalaria]').click();
  await child.card.getByText(/No pudimos/).waitFor();
  await child.card.locator('[value=personal]').click();
  await child.card.waitFor({state:'detached'});
  await child.context.close();
  await open('b',320,true);
  await db.exec('reset role');
  const answers=(await db.query('select gestor_id,answer from pth_telegram_poll.answers')).rows;
  assert.deepEqual(Object.fromEntries(answers.map(r=>[r.gestor_id,r.answer])),{[a.id]:'ventas',[b.id]:'instalaria'});
  console.log('PASS subgestor, desktop, lost confirmation, first response wins, separate accounts');
 } finally {await browser?.close();await fixture.close();await db.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
