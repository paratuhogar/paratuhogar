// Local fixtures only. All outgoing traffic is intercepted.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFileSync} from 'node:fs';
import {createHandler} from '../supabase/functions/investment-review/handler.mjs';
import {investmentService} from '../supabase/functions/investment-review/service.mjs';
const base='https://paratuhogar.org/inversiones.html';
const ids=[1,2].map(x=>'00000000-0000-4000-8000-'+String(x).padStart(12,'0'));
const sample={people:['Ejemplo A','Ejemplo B'],lots:[{title:'Prueba',funds:[3000,2000],shipping:100,items:[
  {id:'sample',name:'Prueba',title:'Artículo A',cost:1200,price:2500,comm:300,icon:'logo',units:10,start:'2025-01-01T05:00:00Z'}
]}]};
const match={id:'catalog',nombre:'Artículo de catálogo',precio:35,comision:3};
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const c=await browser.newContext({viewport:{width:390,height:820}});
  let db={revision:0,plan:sample};
  const assets={license:'',logo:readFileSync('assets/icon-logo-96.webp','base64'),font:readFileSync('assets/fonts/pth-8bd97e6bbbc1f602.woff2','base64')};
  const api=investmentService(sample,assets,{load:async()=>db,save:async(rev,plan)=>{assert.equal(rev,db.revision);db={plan,revision:rev+1};},
    get:async()=>match,search:async()=>[match]},async()=>({orders:[],products:[match]}));
  const handler=createHandler(async()=>({profile:{id:ids[0],rol:'superadmin',estado:'activo'},expiresAt:new Date(Date.now()+60000).toISOString()}),
    ids,()=>api.open(0),api);
  await c.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(['/inversiones.html','/js/investment-panel.js','/js/investment-review.js','/assets/icon-logo-96.webp'].includes(url.pathname))
      return r.fulfill({path:path.join(process.cwd(),url.pathname)});
    if(url.pathname==='/functions/v1/investment-review'){
      const res=await handler(new Request(url,{headers:req.headers(),body:req.postData(),method:req.method()}));
      return r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
    }
    return r.abort();
  });
  const page=await c.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept(d.type()==='prompt'?'Corrección de prueba':undefined));
  page.setDefaultTimeout(4800);
  await page.goto(base);
  await page.evaluate(()=>localStorage.setItem('pth_secure_token','a'.repeat(64)));
  await page.reload();
  const l=s=>page.locator(s),click=s=>l(s).click(),fill=(s,v)=>l(s).fill(v);
  const submit=async n=>{await click('#panelForm .save');await saved(n);};
  async function saved(n){
    try{await page.getByText('Cambios guardados. Versión '+n+'.',{exact:true}).waitFor();}
    catch(e){console.error(await page.locator('body').innerText(),errors);throw e;}
    assert.equal(db.revision,n);
  }
  const toggle=l('#toggle-panel');
  await toggle.waitFor();
  assert.equal(await l('nav #toggle-panel').count(),0);
  await page.getByRole('button',{name:'Abrir panel de gestión'}).waitFor();
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:820});
    const nav=await l('nav').boundingBox(), button=await toggle.boundingBox();
    assert(button.y>=nav.y+nav.height && button.height>=44 && button.width>=width*.8);
    if(process.env.PTH_REVIEW_SCREENSHOTS && engine===chromium)
      await page.screenshot({path:path.join(process.env.PTH_REVIEW_SCREENSHOTS,'open-panel-'+width+'.png')});
  }
  await click('#toggle-panel');
  await page.getByRole('button',{name:'Volver al resumen'}).waitFor();
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:820});
   for(const i of [0,1,2,3]){
    await click('#tab'+i);
    assert(await l('#panel-page').evaluate(el=>el.scrollWidth<=el.clientWidth),'width '+width+' tab '+i);
    if(process.env.PTH_REVIEW_SCREENSHOTS&&width===390&&engine===chromium)
      await page.screenshot({path:path.join(process.env.PTH_REVIEW_SCREENSHOTS,'panel-'+i+'.png')});
   }
  }
  await page.setViewportSize({width:390,height:820});
  await click('#tab0');await fill('#fund0','32,50');await fill('#person','Persona C');await fill('#newFund','50');await submit(1);
  assert.deepEqual(db.plan.lots[0].funds,[3250,2000,5000]);
  await click('#tab2');await fill('#units','2');await fill('#price','30');await click('#confirm');await submit(2);
  assert.equal(db.plan.lots[0].items[0].offline[0].price,3000);
  await click('#void0');await saved(3);
  await click('#tab1');await click('#newLot');
  await fill('#lotTitle','Otro lote');await fill('#title','Otro artículo');await fill('#units','12');await fill('#cost','15');await fill('#price','19');await submit(4);
  assert.equal(db.plan.lots[1].items[0].localOnly,true);
  await click('#add');await l('#source').selectOption('web');await fill('#query','Artículo');await click('#search');await click('#match0');
  await fill('#units','15');await fill('#cost','20');await submit(5);
  assert.equal(db.plan.lots[1].items[1].id,'catalog');
  await click('#tab3');await click('#issue');await saved(6);
  const code=await l('#issued').inputValue();
  assert.match(code,/^inv-/);
  await click('#toggle-panel');
  assert.equal(await l('#panel-page input').count(),0);
  await page.evaluate(()=>localStorage.clear());
  await page.goto(base+'#consulta');
  await fill('#guest-code',code);await click('#guest-form button');
  const guest=page.frameLocator('iframe');
  await guest.getByText('Mis inversiones',{exact:true}).waitFor();
  await guest.getByText('Condiciones de inversión',{exact:true}).click();
  await guest.getByText('a los 15 días',{exact:true}).waitFor();
  assert(!/Ejemplo B|Persona C|Otro lote/.test(await guest.locator('body').innerText()));
  assert(await l('#toggle-panel').isHidden()&&await l('#vault-link').isHidden());
  await click('#lock-review');assert.equal(await l('iframe').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),'funds, sale, reversal, new lot, new SKU, restricted guest and lock');
 }finally{await browser.close();}
}
