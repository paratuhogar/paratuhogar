// Exercise the real Academia from a synthetic seller session with no external requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const release=JSON.parse(fs.readFileSync('guias/gestores.json'));
const pdf=fs.readFileSync(process.env.PTH_GUIDE_TEST_PDF||'guias/guia-gestores.pdf');
(async()=>{
 let current=release,heads=0,gets=0,metadata=0,status=200,contentType='application/pdf',length=pdf.length,delay;
 const f=await startFixture({async route(req,res,u){
  if(u.pathname==='/guias/gestores.json'){
   metadata++;
   if(delay)await delay;
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
   res.end(JSON.stringify(current));return true;
  }
  if(u.pathname===release.path){
   if(req.method==='HEAD')heads++;else gets++;
   res.writeHead(status,{'Content-Type':contentType,'Content-Length':length,'Cache-Control':'no-store'});
   res.end(req.method==='HEAD'?undefined:pdf);return true;
  }
 }});
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM||chromium.executablePath()});
 let finish;
 try{
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.dismiss());
  await page.route('**/*',r=>new URL(r.request().url()).origin===f.origin?r.continue():r.abort());
  await page.addInitScript(({actor,token,until})=>{
   sessionStorage.setItem('pth_intro_vista','true');
   localStorage.setItem('pth_secure_token',token);
   localStorage.setItem('pth_secure_token_expires_at',String(until));
   localStorage.setItem('sl_tutorial_completed_v1','true');
   localStorage.setItem('info_precios_v1','true');
   localStorage.setItem('pth_session',JSON.stringify({data:{...actor,password:'__session__'},name:actor.nombre,isAdmin:false}));
  },{actor:f.actors.a,token:f.tokens.a,until:f.until});
  await page.goto(f.origin+'/');
  await page.locator('.qo-card').first().waitFor();
  await page.evaluate(()=>showSection('dashboard'));
  await page.locator('#dp-academy').waitFor();
  assert.deepEqual([metadata,heads,gets],[0,0,0]);
  assert.equal(await page.locator('#pth-guide-download').count(),0);
  const academy=page.locator('#pth-academy'),link=academy.locator('#download a');
  const open=async()=>{
   await page.click('#dp-academy');
   await academy.locator('dialog[open]').waitFor();
  };
  const close=()=>academy.locator('[data-action=exit]').click();
  for(const invalid of [{published:false},{status:'pending'},{revision:'bad'},{path:'/other'},{bytes:5000001},{sha256:''},{lessonsSha256:''}]){
   current={...release,...invalid};
   await open();
   assert.equal(await link.count(),0);
   await close();
  }
  assert.equal(heads,0);
  current=release;
  for([status,contentType,length] of [[404,'application/pdf',pdf.length],[200,'text/html',pdf.length],[200,'application/pdf',pdf.length+1]]){
   const checked=page.waitForResponse(r=>r.request().method()==='HEAD'&&r.url().includes(release.path));
   await open();await checked;
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await link.count(),0);
   await close();
  }
  length=pdf.length;
  await open();await link.waitFor();
  assert.equal(await link.getAttribute('href'),release.path+'?v='+release.revision);
  assert.equal(gets,0);
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:700});
   await page.emulateMedia({colorScheme:width===320?'dark':'light'});
   await link.focus();
   assert.ok(await link.evaluate(a=>a.getRootNode().activeElement===a&&a.getBoundingClientRect().height>=44&&a.closest('dialog').scrollWidth<=a.closest('dialog').clientWidth+1));
  }
  const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
  assert.deepEqual(fs.readFileSync(await download.path()),pdf);
  await close();
  delay=new Promise(resolve=>finish=resolve);
  const started=page.waitForRequest(r=>r.url().includes('/guias/gestores.json'));
  await page.click('#dp-academy');await started;
  await page.evaluate(()=>{window.currentUserData=null;window.dispatchEvent(new Event('pth:session-changed'))});
  finish();await academy.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log('PASS Academia PDF · lazy load, release gates, layout, exact bytes and logout during loading');
 }finally{finish?.();await browser.close();await f.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
