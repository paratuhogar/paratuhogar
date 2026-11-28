// Real private display modules; no accounts, API calls or remote resources.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const requested=[];let holdCash=false,releaseCash,failWallet=false;
 const server=http.createServer(async(req,res)=>{
  const p=new URL(req.url,'http://fixture').pathname;
  requested.push(p);
  if(p==='/'){res.setHeader('content-type','text/html');return res.end('<!doctype html><html><head><script src="/js/internal-assets.js" defer></script></head><body><h1>Public catalogue</h1></body></html>');}
  if(p==='/js/points-cash.js'&&holdCash)await new Promise(r=>releaseCash=r);
  if(p==='/js/points-wallet.js'&&failWallet){failWallet=false;res.writeHead(503);res.end('Unavailable');return;}
  const file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end();}
  res.setHeader('content-type',p.endsWith('.css')?'text/css':'application/javascript');res.end(fs.readFileSync(file));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
  await page.addInitScript(()=>{
   window.fakeToken='';window.fakeId='';window.PTHSecureData={token:()=>fakeToken,accountId:()=>fakeId};
  });
  await page.goto(origin);await page.evaluate(()=>PTHAssets.scheduleSession());await page.waitForTimeout(100);
  assert.equal(requested.some(p=>/points-|personal-qr|gestor-ranking/.test(p)),false,'anonymous startup cannot download internal wallet/QR/ranking code');
  await page.evaluate(()=>{fakeToken='a'.repeat(64);fakeId='11111111-1111-4111-8111-111111111111';currentUserData={id:fakeId};});
  let error;
  try{await page.evaluate(()=>Promise.all([PTHAssets.load('privateWidgets'),PTHAssets.load('privateWidgets')]))}catch(e){error=e.message;}
  assert.equal(error,undefined,'private tools are an existing lazy resource group');
  assert.deepEqual(await page.evaluate(()=>[!!PTHPointsCash,!!PTHPointsWallet,!!PTHPersonalQR,!!PTHRanking]),[true,true,true,true]);
  for(const name of ['points-cash','points-wallet','personal-qr','gestor-ranking'])assert.equal(requested.filter(p=>p==='/js/'+name+'.js').length,1,'concurrent loads deduplicate '+name);
  await context.close();
  const late=await browser.newContext({serviceWorkers:'block'}),p=await late.newPage();
  await p.addInitScript(()=>{window.fakeToken='b'.repeat(64);window.fakeId='22222222-2222-4222-8222-222222222222';window.currentUserData={id:fakeId};window.PTHSecureData={token:()=>fakeToken,accountId:()=>fakeId};});
  await p.goto(origin);holdCash=true;const count=requested.filter(p=>p==='/js/points-wallet.js').length;
  const pending=p.evaluate(()=>PTHAssets.load('privateWidgets'));
  while(!releaseCash)await new Promise(r=>setTimeout(r,5));
  await p.evaluate(()=>{fakeToken='';fakeId='';currentUserData=null;dispatchEvent(new Event('pth:session-changed'));});
  holdCash=false;releaseCash();releaseCash=null;await pending;
  assert.equal(requested.filter(p=>p==='/js/points-wallet.js').length,count,'logout during the first module stops remaining downloads');
  assert.equal(await p.evaluate(()=>typeof PTHPointsWallet),'undefined');await late.close();
  const recovery=await browser.newContext({serviceWorkers:'block'}),retryPage=await recovery.newPage();
  await retryPage.addInitScript(()=>{window.fakeToken='c'.repeat(64);window.fakeId='33333333-3333-4333-8333-333333333333';window.currentUserData={id:fakeId};window.PTHSecureData={token:()=>fakeToken,accountId:()=>fakeId};});
  await retryPage.goto(origin);failWallet=true;
  await retryPage.evaluate(()=>PTHAssets.scheduleSession());
  await retryPage.getByRole('button',{name:'Reintentar herramientas',exact:true}).waitFor({state:'visible'});
  assert.equal(await retryPage.getByRole('button',{name:'Reintentar herramientas',exact:true}).count(),1,'a failed optional chunk leaves an actionable retry');
  assert.deepEqual(await retryPage.evaluate(()=>[!!window.PTHPersonalQR,!!window.PTHRanking]),[true,true],'wallet failure does not block unrelated display modules');
  await retryPage.getByRole('button',{name:'Reintentar herramientas',exact:true}).click();
  await retryPage.waitForFunction(()=>!!window.PTHPointsWallet);
  await retryPage.waitForTimeout(50);
  assert.equal(await retryPage.getByRole('button',{name:'Reintentar herramientas',exact:true}).count(),0);
  for(const [file,key]of [['points-cash','PTHPointsCash'],['points-wallet','PTHPointsWallet'],['gestor-ranking','PTHRanking']]){
   await retryPage.evaluate(key=>window.previousModule=window[key],key);
   await retryPage.addScriptTag({path:path.join(root,'js',file+'.js')});
   assert.equal(await retryPage.evaluate(key=>previousModule===window[key],key),true,'a late duplicate '+file+' cannot reset live views or add listeners');
  }
  await recovery.close();
  console.log('PASS private display code: zero anonymous downloads, real modules on verified session, deduplication, logout stops remaining modules');
 }finally{releaseCash?.();await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
