// Exercise shipped seller pages with an isolated database and synthetic accounts.
const {chromium}=require('playwright');
const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const out=process.env.PTH_IDEA_SHOTS;
(async()=>{
 const db=new PGlite(),fixture=await startFixture();
 const actor=fixture.actors.a;
 actor.id=fixture.f.rows.pth_secure_sessions[0].gestor_id=fixture.f.rows.pth_feedback_announcement_ack[0].gestor_id=randomUUID();
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
  const child=randomUUID(),other=randomUUID(),admin=randomUUID(),expired=randomUUID();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create table gestores(id uuid primary key,parent_id uuid,nombre text,rol text,activo boolean default true,estado text default 'activo',password text default 'test');
   insert into gestores(id,parent_id,nombre,rol) values ('${actor.id}',null,'A','gestor'),('${child}','${actor.id}','B','subgestor'),
    ('${other}',null,'C','gestor'),('${admin}',null,'D','admin'),('${expired}',null,'E','gestor');
   create table pth_secure_sessions as select id gestor_id, now() + case when id='${expired}' then interval '-1 minute' else interval '1 day' end expires_at,
    encode(sha256(convert_to(case when id='${actor.id}' then '${fixture.tokens.a}' else 'child' end,'UTF8')),'hex') token_hash,
    encode(sha256(convert_to(password,'UTF8')),'hex') credential_hash from gestores;`);
  await db.exec(fs.readFileSync('supabase/proposals/gestor-feedback.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/migrations/20261220160036_seller_idea_prompt.sql','utf8'));
  const rpc=async(id,token,ticket,text=null)=>(await db.query('select public.pth_seller_idea($1,$2,$3,$4) result',[id,token,ticket,text])).rows[0].result;
  const count=async()=>Number((await db.query('select count(*) n from pth_feedback')).rows[0].n);
  const ticket=randomUUID();
  await db.exec('set role anon');
  for(const table of ['pth_sales_ideas.shown','public.pth_feedback'])await assert.rejects(db.query('select * from '+table),/permission denied/);
  for(const id of [actor.id,admin,expired])await assert.rejects(rpc(id,'child',ticket),/invalid session/);
  assert.equal((await rpc(child,'child',ticket)).show,true);
  assert.equal((await rpc(child,'child',randomUUID())).show,false);
  await assert.rejects(rpc(other,'child',ticket,'otra idea'),/invalid invitation/);
  for(const text of [' ','\t\n','x'.repeat(2001)])await assert.rejects(rpc(child,'child',ticket,text),/invalid idea/);
  assert.equal((await rpc(child,'child',ticket,'Idea de prueba')).saved,true);
  assert.equal((await rpc(child,'child',ticket,'otra idea')).saved,false);
  assert.equal((await rpc(child,'child',ticket)).show,false);
  await db.exec('reset role');
  assert.equal((await db.query('select team_id from pth_feedback')).rows[0].team_id,actor.id);
  assert.equal(await count(),1);
  console.log('PASS isolated sessions, access controls, validation, one ticket, team assignment');
  let lost=true;
  async function open(width,mode){
   const context=await browser.newContext({viewport:{width,height:width===320?620:840},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block'});
   const events=[],errors=[];
   await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),file=url.pathname.slice(1);
    if(url.pathname.endsWith('/rpc/pth_seller_idea')){
      const body=req.postDataJSON();events.push(body.p_text===null?'claim':'submit');
      const result=await rpc(body.p_id,body.p_token,body.p_ticket,body.p_text);
      if(lost&&body.p_text){lost=false;return route.abort()}
      return route.fulfill({json:result});
    }
    if(url.origin===fixture.origin&&/^(assets\/(fonts\/|icon-logo)|img_productos\/optimized\/)/.test(file)&&fs.existsSync(file))return route.fulfill({path:file});
    return url.origin===fixture.origin?route.continue():route.abort();
   });
   if(mode!=='public')await context.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
   },{actor,token:fixture.tokens.a,until:fixture.until});
   const p=await context.newPage();p.setDefaultTimeout(12500);p.on('pageerror',e=>errors.push(e.message));
   await p.goto(fixture.origin);
   const dialog=p.locator('#seller-idea');
   const shot=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await p.screenshot({path:path.join(out,name+'.png')})}};
   if(mode==='public'){
    await p.waitForTimeout(5500);
    assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('seller-idea'))),false);
    assert.deepEqual(events,[]);return context.close();
   }
   await p.locator('.qo-card').first().waitFor();
   assert.deepEqual(events,[]);
   if(mode==='cart')await p.locator('.qo-card [data-qa=add]').first().click();
   if(['repeat','cart'].includes(mode)){
    await p.waitForTimeout(6500);
    assert.deepEqual(events,mode==='repeat'?['claim']:[]);
    assert.equal(await dialog.count(),0);return context.close();
   }
   if(width===320)await p.evaluate(()=>document.documentElement.classList.add('dark'));
   try{
    await dialog.waitFor();
    assert.equal(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth),true);
    assert.equal(await p.locator('dialog[open]').count(),1);
    const send=dialog.locator('button[type=submit]'),input=dialog.locator('textarea');
    assert.ok(await send.isDisabled());
    await shot('idea-'+width);
    await input.fill('   ');assert.ok(await send.isDisabled());
    const answer='Poder comparar equipos. <img onerror=alert(1)>';
    await input.fill(answer);
    if(mode==='send'){
      await send.click();
      await dialog.locator('[role=status]').filter({hasText:'Vuelve a intentarlo'}).waitFor();
      assert.equal(await input.inputValue(),answer);
      await send.click();
      await dialog.locator('#idea-receipt').waitFor();
      assert.equal(await count(),2);
      const record=(await db.query('select * from pth_feedback where author_id=$1',[actor.id])).rows[0];
      assert.deepEqual([record.need,record.kind,record.status,record.title],[answer,'mejora','nuevo','Idea para vender más']);
      await shot('gracias');
      await dialog.getByText('Volver al catálogo').click();
    }else if(mode==='logout')await p.evaluate(()=>PTHSecureData.clearSession());
    else if(mode==='later')await dialog.getByText('Ahora no').click();
    else if(mode==='escape')await p.keyboard.press('Escape');
    else await dialog.locator('[aria-label="Cerrar pregunta"]').click();
    await dialog.waitFor({state:'detached'});
    if(mode!=='send')assert.equal(await count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,mode);
   }catch(e){
    await shot('failure');
    console.log(events,errors,await p.evaluate(()=>({ready:PTHStoreReady,hasUser:!!window.currentUserData,role:window.currentUserData?.rol,
     loaded:performance.getEntriesByType('resource').filter(r=>r.name.includes('seller-idea')).map(r=>r.name),
     overlays:[...document.querySelectorAll('dialog[open],.fixed.inset-0,[aria-modal=true]')].filter(n=>n.getClientRects().length).map(n=>n.id)})));
    throw e;
   }finally{await context.close()}
  }
  for(const [width,mode] of [[390,'later'],[320,'escape'],[1280,'close'],[390,'logout'],[390,'send']]){
    await db.query('delete from pth_sales_ideas.shown where owner_id=$1',[actor.id]);
    await open(width,mode);
    if(mode==='later')await open(width,'repeat');
  }
  await open(1280,'repeat');
  await open(390,'cart');
  await open(390,'public');
  console.log('PASS second device suppressed, checkout and public browsing unaffected');
 }finally{await browser.close();await db.close();await fixture.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
