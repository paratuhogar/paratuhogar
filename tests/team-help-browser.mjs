import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {readFileSync} from 'node:fs';

const origin='https://tienda.test';
const actor={id:'child',rol:'gestor',parent_id:'parent',parent_nombre:'Comercial de prueba',parent_telefono:'5 123 4567'};
async function fixture(browser,profile=actor){
 const page=await browser.newPage({viewport:{width:360,height:800}});
 const state={profile,opens:[],writes:[],sessions:0};
 page.setDefaultTimeout(5000);
 await page.addInitScript(()=>{
  localStorage.setItem('pth_secure_token','a'.repeat(64));
  localStorage.setItem('pth_session',JSON.stringify({data:{parent_telefono:'50000000'}}));
 });
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin===origin&&['/feedback.html','/js/secure-data.js','/js/feedback.mjs','/css/feedback.css'].includes(url.pathname)){
   const mime=url.pathname.endsWith('.html')?'text/html':url.pathname.endsWith('.css')?'text/css':'text/javascript';
   return route.fulfill({contentType:mime+'; charset=utf-8',body:readFileSync('.'+url.pathname)});
  }
  if(url.origin==='https://ljqwaovevfatkiigirhf.supabase.co'&&url.pathname==='/functions/v1/secure-data'){
   const body=req.postDataJSON();
   let data;
   if(body.action==='session'){
    state.sessions++;
    if(state.offline)return route.abort();
    if(state.pause)await state.pause;
    data={profile:state.profile};
   }else if(body.action==='feedback'&&body.operation==='list')data={owner:false,rows:[],next:null};
   else{state.writes.push(body);data={id:body.id}}
   return route.fulfill({json:{data,error:null},headers:{'Access-Control-Allow-Origin':origin}});
  }
  state.opens.push(req.url());
  return route.fulfill({contentType:'text/html',body:'Chat simulado'});
 });
 await page.goto(origin+'/feedback.html?parent_id=otro&phone=51111111');
 await page.getByText('Sección privada.',{exact:true}).waitFor();
 return {page,state};
}
for(const engine of [chromium,webkit])test(engine.name()+': solo el contacto verificado del comercial principal recibe las consultas',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const {page,state}=await fixture(browser);
 assert.equal(await page.locator('#team-name').textContent(),actor.parent_nombre);
 assert.equal(await page.locator('#feedback-form').isVisible(),false);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.match(await page.locator('#team-help').innerText(),/tu comercial principal/);
 assert.doesNotMatch(await page.locator('body').innerText(),/\b(?:sub)?gestor(?:a|es|as)?\b/i);
 assert.equal(state.sessions,1);
 await page.click('#team-chat');
 await page.waitForURL('https://wa.me/5351234567');
 assert.deepEqual(state.opens,['https://wa.me/5351234567']);
 assert.deepEqual(state.writes,[]);
 assert.equal(state.sessions,2);
});
test('la ayuda no desvía fallos técnicos, mejoras ni el historial al comercial principal',async t=>{
 const browser=await chromium.launch();
 t.after(()=>browser.close());
 const {page,state}=await fixture(browser);
 await page.click('#show-report');
 await page.fill('#title','Fallo técnico');
 await page.fill('#need','Abrir el catálogo');
 await page.fill('#workflow','No carga');
 await page.click('#submit');
 await page.locator('#list-result').filter({hasText:'Envío recibido'}).waitFor();
 assert.equal(state.writes.length,1);
 assert.equal(state.writes[0].kind,'problema');
 assert.equal(state.writes[0].operation,'create');
 assert.doesNotMatch(JSON.stringify(state.writes),/51234567|parent_id|Comercial de prueba/);
 await page.selectOption('#kind','mejora');
 assert.equal(await page.isVisible('#benefit'),true);
 assert.deepEqual(state.opens,[]);
});
test('sin contacto, cambio de equipo, fallo de red y cierre de sesión no abren otro chat',async t=>{
 const browser=await chromium.launch();
 t.after(()=>browser.close());
 for(const phone of [null,'','123','https://wa.me/50000000','+53 5 123']){
  const {page}=await fixture(browser,{...actor,parent_telefono:phone});
  assert.equal(await page.isVisible('#team-chat'),false);
  assert.match(await page.innerText('#team-guide'),/verificar/);
  await page.close();
 }
 for(const change of [{parent_id:'other'},{id:'other'},{parent_telefono:'52222222'},{parent_id:null}]){
  const {page,state}=await fixture(browser);
  state.profile={...actor,...change};
  await page.click('#team-chat');
  await page.locator('#private').waitFor({state:'hidden'});
  assert.equal(await page.textContent('#team-name'),'');
  assert.deepEqual(state.opens,[]);
  assert.deepEqual(state.writes,[]);
  await page.close();
 }
 const {page,state}=await fixture(browser);
 state.offline=true;
 await page.click('#team-chat');
 await page.locator('#team-status').filter({hasText:'conexión'}).waitFor();
 assert.deepEqual(state.opens,[]);
 state.offline=false;
 let release;
 state.pause=new Promise(resolve=>release=resolve);
 await Promise.all([page.waitForRequest(r=>r.method()==='POST'),page.click('#team-chat')]);
 await page.evaluate(()=>localStorage.removeItem('pth_secure_token'));
 release();
 await page.locator('#private').waitFor({state:'hidden'});
 assert.deepEqual(state.opens,[]);
 assert.deepEqual(state.writes,[]);
});
