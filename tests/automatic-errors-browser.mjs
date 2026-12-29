import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium,webkit} from 'playwright';
import {validateSubmission} from '../supabase/functions/secure-data/feedback.mjs';

for(const file of ['secure-data.js','secure-data.min.js'])
for(const engine of [chromium,webkit])test(engine.name()+' '+file+' reports native exceptions and rejected promises without form or URL data',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const page=await browser.newPage();
 const origin='https://shop.test';
 const reports=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname==='/js/'+file)return route.fulfill({path:'js/'+file,contentType:'text/javascript'});
  if(url.pathname==='/js/storefront.min.js')return route.fulfill({contentType:'text/javascript',body:[
   "document.querySelector('#broken').onclick=()=>{",
   '  missingOrderButton();',
   '};',
   "document.querySelector('#async').onclick=async()=>{",
   '  missingAsyncButton();',
   '};'
  ].join('\n')});
  return route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8">
   <div id="sec-dashboard" data-panel="pedidos"><input value="clientePrivado">
   <button id="broken">Prueba</button><button id="async">Promesa</button></div>
   <script src="/js/${file}"></script>
   <script src="/js/storefront.min.js?v=20261229-test1"></script>`});
 });
 await page.goto(origin+'/index.html?ref=refPrivada#tokenPrivado');
 await page.exposeFunction('capture',body=>reports.push(validateSubmission(body,{id:'gestor'})));
 await page.evaluate(async()=>{
  window.received=0;
  window.fetch=async(_,options)=>{
   const body=JSON.parse(options.body);
   if(body.action==='login')return Response.json({data:{profile:{id:'gestor',nombre:'nombrePrivado'},token:'tokenSecreto'}});
   await window.capture(body);
   window.received++;
   return Response.json({data:{id:body.id}});
  };
  await window.PTHSecureData.login('prueba','prueba');
 });
 await page.click('#broken');
 await page.click('#async');
 await page.waitForFunction(()=>window.received===2,null,{timeout:4000});
 assert.equal(reports.length,2);
 assert.doesNotMatch(JSON.stringify(reports),/privad|secreto|shop\.test|\?v=/i);
 for(const [stage,symbol,line] of [['Error de aplicación','missingOrderButton',2],['Operación sin completar','missingAsyncButton',5]]){
  const row=reports.find(r=>r.title.endsWith(stage+' · ReferenceError'));
  assert.ok(row,JSON.stringify(reports));
  assert.match(row.workflow,/Tienda 20261229-test1 · Sección Panel \/ pedidos/);
  assert.ok(row.workflow.includes('Identificador '+symbol),row.workflow);
  assert.match(row.workflow,new RegExp('js/storefront[.]min[.]js:'+line+':[1-9][0-9]*$'));
 }
});
