const {start}=require('../scripts/preview-shop.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const jsQR=require('jsqr');
const {PNG}=require('pngjs');
const fs=require('node:fs');

(async()=>{
 const app=await start();
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  ctx.setDefaultTimeout(5500);
  const calls=[],errors=[],messages=[];
  let rows=[{id:'orden-0',rev:0,stage:'pending',fresh:true}];
  await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==app.origin)return route.abort();
   if(url.pathname==='/rest/v1/rpc/pth_aftercare'){
    const {p_id,p_action,p_ids}=req.postDataJSON();
    assert.equal(p_id,app.owner);calls.push(p_action);
    const json={cards:rows,stats:{reviews:0,orders:2,visits:6,delivered:1}};
    if(p_action==='seen'){
     json.ids=p_ids;rows.forEach(c=>c.fresh=false);
    }else if(!['list','inbox'].includes(p_action)){
     const c=rows.find(c=>c.id===p_ids[0]);
     c.stage=p_action;if(p_action==='exclude')c.blocked=true;json.revision=++c.rev;
    }
    return route.fulfill({json});
   }
   if(url.searchParams.get('demo')==='gestor'){
    const res=await route.fetch();
    return route.fulfill({response:res,body:(await res.text()).replace("setTimeout(()=>openSalesHub(role==='gestor'?'store':'admin'),480)","")});
   }
   return route.continue();
  });
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const click=key=>p.locator('[data-ac="'+key+'"]').click();
  const shot=async key=>{if(process.env.PTH_REVIEW_SHOTS)await p.screenshot({path:process.env.PTH_REVIEW_SHOTS+'/'+key+'.png'})};
  try{
   await p.goto(app.origin+'/?demo=gestor');
   await p.waitForSelector('.ac [data-ac=recommend]');
   await p.exposeFunction('recordMessage',text=>messages.push(text));
   await p.evaluate(()=>{
    window.__shopDemo=window.recordMessage;
    PTHShortLinks.shorten=async (url,opts)=>{
     if(new URL(url).searchParams.get('ref')!==currentUserData.id||!url.includes('utm_source=posventa')||opts.expectedRef!==currentUserData.id)throw Error('Invalid reference');
     return 'https://paratuhogar.org/?s=demo234';
    };
   });
   await p.waitForFunction(()=>document.querySelector('.ac .ac-ticket img')?.complete);
   await shot('venta');
   assert.match(await p.innerText('.ac'),/Laura Demo.*recibió/);
   assert.deepEqual(calls,['inbox','seen']);
   await click('recommend');
   await p.waitForSelector('.ac textarea');await shot('mensaje');
   const msg=await p.inputValue('.ac textarea');
   assert.match(msg,/Laura.*Lavadora LG/);assert.doesNotMatch(msg,/gestor|comisi|25.00/i);
   await p.fill('.ac textarea','subGestor');await click('send');
   assert.equal(messages.length,0);await p.fill('.ac textarea',msg);await click('send');
   await p.waitForSelector('[data-ac="save:pending"]');await click('save:pending');
   assert.deepEqual(messages,[msg]);
   await click('list');await click('detail:orden-0');await click('outcome');await click('save:issue');
   await p.waitForSelector('[data-ac=warranty]');
   assert.equal(await p.locator('.ac [data-ac=recommend]').count(),0);
   await click('save:resolved');await click('list');
   await p.waitForSelector('.ac-stats');await shot('lista');
   await click('card');await p.waitForSelector('.ac-card');
   const bytes=await p.evaluate(async()=>Array.from(new Uint8Array(await(await fetch(document.querySelector('.ac-card').src)).arrayBuffer())));
   const img=PNG.sync.read(Buffer.from(bytes));
   assert.equal(jsQR(new Uint8ClampedArray(img.data),img.width,img.height).data,'https://paratuhogar.org/?s=demo234');
   if(process.env.PTH_REVIEW_SHOTS)fs.writeFileSync(process.env.PTH_REVIEW_SHOTS+'/qr.png',Buffer.from(bytes));
   await click('close');
   await p.evaluate(()=>openSalesHub('store'));
   await p.locator('.sh [data-do=aftercare]').click();
   await p.waitForSelector('.ac-stats');
   await click('close');
   await p.evaluate(()=>openAftercare(false));
   assert.equal(calls.filter(x=>x==='inbox').length,1);
   await p.setViewportSize({width:320,height:680});
   rows=[{id:'orden-1',stage:'pending',fresh:true,rev:0}];
   await p.evaluate(()=>{document.getElementById('gestor-balance').classList.add('qo-private');myOrdersData.find(o=>o.id==='orden-1').municipio='Almacén';return openAftercare()});
   await p.waitForSelector('[data-ac=service]');
   assert.doesNotMatch(await p.innerText('.ac'),/USD|comisión generada/i);
   await shot('recogida');
   await click('service');assert.match(await p.inputValue('.ac textarea'),/recogiste/);
   assert.ok(await p.evaluate(()=>document.querySelector('.ac').scrollWidth<=document.querySelector('.ac').clientWidth));
   await click('close');
   await p.setViewportSize({width:1280,height:800});
   rows=[{id:'orden-1',team:true,stage:'pending',fresh:true,rev:0},{id:'orden-2',stage:'pending',fresh:true,rev:0}];
   await p.evaluate(()=>openAftercare());await p.waitForSelector('.ac-party');
   assert.match(await p.innerText('.ac'),/2 ventas exitosas/);
   await shot('grupo');
   await click('list');await p.waitForSelector('.ac-stats');assert.equal(await p.locator('[data-ac="detail:orden-1"]').count(),0);
   await click('detail:orden-2');await click('outcome');await click('save:exclude');
   await p.waitForSelector('.ac h2:text("No contactar")');
   await click('list');await click('detail:orden-2');
   assert.equal(await p.locator('.ac [data-ac=recommend]').count(),0);
   await p.evaluate(()=>setCommissionAccount(null));assert.equal(await p.locator('.ac[open]').count(),0);
   assert.equal(calls.filter(x=>x==='seen').length,3);
   assert.deepEqual(errors,[]);
   console.log('Posventa, privacidad, incidencias, agrupación y QR verificados',calls);
  }catch(e){console.log({calls,errors},await p.locator('dialog[open]').allInnerTexts(),await p.evaluate(()=>({orders:typeof myOrdersData==='undefined'?null:myOrdersData.map(o=>o.id),ready:!!window.currentUserData})));await shot('error');throw e}
 }finally{await browser?.close();await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
