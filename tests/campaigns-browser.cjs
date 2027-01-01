const {start}=require('../scripts/preview-shop.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function run(browser,child){
 const app=await start({child}),origin=app.origin;
 const ctx=await browser.newContext({viewport:{width:child?390:1280,height:850},serviceWorkers:'block'});
 const page=await ctx.newPage(),errors=[],creates=[];
 page.setDefaultTimeout(9500);
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 page.on('pageerror',err=>errors.push(err.message));
 page.on('response',async r=>{
  if(r.url().endsWith('/sales-hub')&&r.request().method()==='POST'&&r.request().postDataJSON().op==='campaign-create'){
   const d=await r.json();if(!r.ok())errors.push(d.error);else creates.push(d.data.slugs);
  }
 });
 try{
  await page.goto(origin+'/?demo=gestor');
  await page.click('[data-do=tab-campaigns]');
  await page.waitForSelector('.cp-empty');
  const select=(name,value)=>page.selectOption('.campaigns [name='+name+']',value);
  assert.doesNotMatch(await page.innerText('.campaigns'),/marketplace/i);
  await select('destination','pick');await select('product','pA');
  await select('channel','estado');
  await page.fill('.cp-create input[name=campaignName]','Ofertas de enero');
  const generate=async()=>{
   await page.click('.cp-create button[type=submit]');
   await page.waitForSelector('.cp-ready input');
   const url=await page.inputValue('.cp-ready input');
   assert.equal(url,origin+'/?s='+creates.at(-1)[0]);
   const target=await page.evaluate(async url=>(await PTHShortLinks.resolve(new URL(url).searchParams.get('s'))).url,url);
   const p=new URL(target).searchParams;
   assert.equal(p.get('ref'),app.owner);assert.equal(p.get('ms'),creates.at(-1)[0]);
   assert.equal(p.get('search'),'Lavadora LG 9 kg');assert.ok(!target.includes('enero'));
   return url;
  };
  const first=await generate();
  const visitor=await ctx.newPage();
  const visits=[];
  visitor.setDefaultTimeout(7500);
  visitor.on('request',req=>{if(req.url().endsWith('/studio-insights'))visits.push(req.postDataJSON())});
  await visitor.goto(first);await visitor.waitForSelector('#detail-modal:not(.hidden)');
  assert.equal(await visitor.innerText('#detail-name'),'Lavadora LG 9 kg');
  assert.equal(visits.length,0);
  const [event]=await Promise.all([visitor.waitForResponse(r=>r.url().endsWith('/studio-insights')),visitor.getByRole('button',{name:'Aceptar estadísticas'}).click()]);
  assert.equal(event.status(),202);
  assert.equal(visits[0].slug,creates[0][0]);
  await visitor.close();
  await page.click('.campaigns [data-refresh]');
  await page.waitForSelector('.cp-report td[data-label=Visitas]:text-is("1")');
  await select('destination','url');await page.fill('.cp-create input[name=url]',first);
  await select('channel','revolico');assert.notEqual(first,await generate());
  await page.waitForSelector('.cp-report tbody tr:nth-child(2)');
  await select('days','7');await page.waitForSelector('.cp-report tbody tr:nth-child(2)');
  await select('group','name');await select('filter','Ofertas de enero');
  await page.click('.cp-help summary');
  assert.match(await page.innerText('.cp-help'),/proveedores/);
  assert.ok(await page.locator('.sh main').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.goto(origin+'/studio.html?equipo=pA&equipo=pB');
  await page.waitForFunction(()=>window.PTHStudioPage?.selected?.size===2);
  if(await page.isVisible('.ms-next'))await page.click('.ms-next');
  await page.click('.ms-campaign summary');
  await page.selectOption('.ms-campaign select','telegram');
  await page.fill('.ms-campaign input','Lavado y frío');
  if(process.env.PTH_REVIEW_SHOTS&&child)await page.screenshot({path:process.env.PTH_REVIEW_SHOTS+'/magic-studio.png'});
  await page.click('[data-prepare]');
  await page.waitForFunction(()=>PTHStudioPage.batch.valid()||document.querySelector('[data-status]').dataset.error==='true',null,{timeout:20000});
  assert.ok(await page.evaluate(()=>PTHStudioPage.batch.valid()),await page.innerText('[data-status]'));
  const pubs=await page.evaluate(()=>PTHStudioPage.batch.ready.publications.map(p=>[p.id,p.link]));
  assert.equal(creates.length,3);assert.ok(pubs.length);
  assert.deepEqual(pubs,creates[2].map(id=>[id,'https://paratuhogar.org/?s='+id]));
  await page.goto(origin+'/?demo=gestor&tab=campaigns');
  await page.waitForSelector('.cp-report tbody tr:nth-child(3)');
  await select('group','name');
  assert.match(await page.innerText('.cp-report'),/Lavado y frío/);
  assert.deepEqual(errors,[]);
  console.log('OK',child?'equipo':'principal',pubs.length,'publicaciones');
 }catch(e){
  console.error(errors,(await page.innerText('body')).replace(/\s+/g,' ').slice(-680));
  await page.screenshot({path:'/private/tmp/pth-campaign-error.png'});throw e;
 }finally{await ctx.close();await app.close()}
}
async function examples(browser){
 const app=await start({campaignExamples:true});
 const page=await browser.newPage({viewport:{width:1180,height:1010},serviceWorkers:'block'});
 try{
  await page.route('**/*',r=>new URL(r.request().url()).origin===app.origin?r.continue():r.abort());
  await page.goto(app.origin+'/?demo=gestor&tab=campaigns');
  await page.waitForSelector('.cp-report tbody tr:nth-child(4)');
  await page.click('.cp-create summary');
  const actual=await page.locator('.cp-report tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,x=>x.textContent)));
  assert.deepEqual(actual.map(r=>r.slice(0,4)),[['Revolico','180','16','14'],['Estados de WhatsApp','320','18','15'],['Grupos de WhatsApp','540','12','8'],['Telegram','240','7','5']]);
  assert.match(actual[0][4],/210[.,]00 USD/);
  for(const width of [1180,390,320]){
   await page.setViewportSize({width,height:width===1180?1010:850});
   await page.evaluate(()=>document.fonts.ready);
   assert.ok(await page.locator('.sh main').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   if(process.env.PTH_REVIEW_SHOTS)await page.locator('.sh').screenshot({path:process.env.PTH_REVIEW_SHOTS+'/panel-'+width+'.png'});
  }
  console.log('OK informe con entregas en 1180, 390 y 320 px');
 }finally{await page.close();await app.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
 try{for(const child of [false,true])await run(browser,child);await examples(browser)}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
