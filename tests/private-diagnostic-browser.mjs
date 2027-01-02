import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {readFileSync} from 'node:fs';
import {validateSubmission} from '../supabase/functions/secure-data/feedback.mjs';

const origin='https://tienda.test';
const incident={id:'12345678-1000-4000-8000-000000000000',kind:'problema',status:'pendiente_informacion',
 title:'Error automático #12345678',response:'Solicitud de diagnóstico\n¿Qué viste? <img src=x>',
 created_at:'2027-01-02T15:00:00Z',updated_at:'2027-01-02T16:00:00Z',page:'/index.html',need:'Prueba',workflow:'Prueba'};
for(const engine of [chromium,webkit])test(engine.name()+': respuesta privada a un fallo automático',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:720}});
 page.setDefaultTimeout(5000);
 const writes=[];
 let rows=[incident],owner=false;
 await page.addInitScript(()=>localStorage.setItem('pth_secure_token','a'.repeat(64)));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin===origin){
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<body></body>'});
   if(['/feedback.html','/js/secure-data.js','/js/feedback.mjs','/css/feedback.css'].includes(url.pathname)){
    const mime=url.pathname.endsWith('.html')?'text/html':url.pathname.endsWith('.css')?'text/css':'text/javascript';
    return route.fulfill({contentType:mime+'; charset=utf-8',body:readFileSync('.'+url.pathname)});
   }
   return route.abort();
  }
  const body=req.postDataJSON();
  let data;
  if(body.action==='session')data={profile:{id:'test',rol:'gestor',parent_id:'parent'}};
  else if(body.action==='announcement')data={acknowledged:true};
  else if(body.operation==='list')data={owner,rows,next:null};
  else {writes.push(body);data={id:body.id};}
  return route.fulfill({json:{data,error:null},headers:{'Access-Control-Allow-Origin':origin}});
 });
 async function show(){
  await page.goto(origin);
  await page.addStyleTag({path:'css/feedback-announcement.css'});
  for(const path of ['js/secure-data.js','js/feedback-announcement.js'])await page.addScriptTag({path});
  await page.evaluate(()=>window.PTHFeedbackAnnouncement.show());
  return page.locator('#feedback-announcement').isVisible();
 }
 owner=true;assert.equal(await show(),false);
 owner=false;rows=[{...incident,response:'Otro mensaje'}];assert.equal(await show(),false);
 rows=[incident];assert.equal(await show(),true);
 assert.equal(await page.locator('dialog img').count(),0);
 await page.getByText('Responder y adjuntar captura').click();
 await page.locator('#leave-diagnostic').waitFor();
 assert.equal(await page.locator('#title').inputValue(),'Diagnóstico #12345678');
 assert.equal(await page.locator('#kind-guide-text img').count(),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('#need').fill('Android y Chrome');
 await page.locator('#workflow').fill('Pantalla en blanco');
 const buffer=await page.locator('#form-heading').screenshot();
 await page.locator('#screenshot').setInputFiles({name:'prueba.png',mimeType:'image/png',buffer});
 await page.locator('#preview').waitFor();
 assert.equal(writes.length,0);
 await page.locator('#submit').click();
 await page.getByText('Envío recibido. Aquí verás nuestra respuesta.').waitFor();
 assert.equal(writes.length,1);
 assert.equal(writes[0].operation,'create');
 const answer=validateSubmission(writes[0],{id:'test'});
 assert.equal(answer.title,'Diagnóstico #12345678');
 assert.ok(answer.screenshot.startsWith('data:image/png;base64,'));
 assert.equal(await page.locator('#title').inputValue(),'');
 assert.equal(await show(),false);
 await page.goto(origin+'/feedback.html#historial');
 await page.locator('#reports').getByText('Responder y adjuntar captura').click();
 await page.locator('#leave-diagnostic').waitFor();
 await page.evaluate(()=>{localStorage.removeItem('pth_secure_token');dispatchEvent(new StorageEvent('storage',{key:'pth_secure_token'}));});
 assert.equal(await page.locator('#private').isVisible(),false);
 assert.doesNotMatch(await page.locator('body').textContent(),/Qué viste/);
 rows=[];
 await page.goto(origin+'/feedback.html?newSession=1#diagnostico-12345678');
 await page.getByText('Sección privada.',{exact:true}).waitFor();
 assert.equal(await page.locator('#leave-diagnostic').isVisible(),false);
 assert.equal(writes.length,1);
});
