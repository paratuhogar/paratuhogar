// Real generated facade + loader + original tool body; only Excel's download
// boundary is synthetic. Every request stays on the disposable loopback server.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{minify}=require('terser');
const root=path.resolve(__dirname,'..');
(async()=>{
 const source=fs.readFileSync(path.join(root,'js/storefront.min.js'),'utf8');
 const {ast}=await minify(source,{compress:false,mangle:false,format:{ast:true,code:false}});
 const fn=ast.body.find(node=>node.TYPE==='Defun'&&node.name.name==='exportToExcel');
 const facade=source.slice(fn.start.pos,fn.end.pos+1);
 const requested=[];let hold=false,release,fail=false;
 const server=http.createServer(async(req,res)=>{
  const p=new URL(req.url,'http://fixture').pathname;requested.push(p);
  if(p==='/'){res.setHeader('content-type','text/html');return res.end('<!doctype html><html><head><script>window.fixtureToken="owner-a";window.fixtureId="a";window.PTHSecureData={token:()=>fixtureToken,accountId:()=>fixtureId};window.downloads=[];</script><script src="/js/internal-assets.js" defer></script><script>'+facade+'</script></head><body><table id="orders"><tr><td>Order 37</td></tr></table><button onclick="exportToExcel(\'orders\',\'orders-file\')">Excel</button></body></html>');}
  if(p==='/js/storefront-tools.min.js'&&hold)await new Promise(resolve=>release=resolve);
  if(p==='/js/storefront-tools.min.js'&&fail){fail=false;res.writeHead(503);return res.end();}
  if(p.endsWith('/xlsx.full.min.js')){res.setHeader('content-type','application/javascript');return res.end('window.XLSX={utils:{table_to_book:(table)=>({text:table.textContent})},writeFile:(book,name)=>downloads.push({book,name})};');}
  const file=path.resolve(root,'.'+p);if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end();}
  res.setHeader('content-type','application/javascript');res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  await context.route('https://cdn.sheetjs.com/**',route=>route.fulfill({contentType:'application/javascript',body:'window.XLSX={utils:{table_to_book:(table)=>({text:table.textContent})},writeFile:(book,name)=>downloads.push({book,name})};'}));
  const page=await context.newPage();page.on('dialog',dialog=>dialog.dismiss());
  await page.clock.setFixedTime(new Date('2026-11-28T12:00:00Z'));
  await page.goto(origin);assert.equal(requested.includes('/js/storefront-tools.min.js'),false,'public startup must not fetch tool implementations');
  await page.getByRole('button',{name:'Excel',exact:true}).click();await page.waitForFunction(()=>downloads.length===1);
  assert.equal(requested.includes('/js/storefront-tools.min.js'),true,'the original export implementation must be loaded only on demand');
  assert.deepEqual(await page.evaluate(()=>downloads[0]),{book:{text:'Order 37'},name:'orders-file_28-11-2026.xlsx'});
  await page.getByRole('button',{name:'Excel',exact:true}).click();await page.waitForFunction(()=>downloads.length===2);
  assert.equal(requested.filter(p=>p==='/js/storefront-tools.min.js').length,1,'repeat actions reuse the loaded module');
  await context.close();
  const late=await browser.newContext({serviceWorkers:'block'}),p=await late.newPage();
  await p.goto(origin);hold=true;const action=p.evaluate(()=>exportToExcel('orders','late'));
  while(!release)await new Promise(resolve=>setTimeout(resolve,5));
  await p.evaluate(()=>{fixtureToken='owner-b';fixtureId='b';});hold=false;release();release=null;await action;
  assert.equal(await p.evaluate(()=>downloads.length),0,'changing account during module load cannot export the old account table');
  await late.close();
  const recovery=await browser.newContext({serviceWorkers:'block'}),retry=await recovery.newPage();
  await recovery.route('https://cdn.sheetjs.com/**',route=>route.fulfill({contentType:'application/javascript',body:'window.XLSX={utils:{table_to_book:(table)=>({text:table.textContent})},writeFile:(book,name)=>downloads.push({book,name})};'}));
  retry.on('dialog',dialog=>dialog.dismiss());await retry.goto(origin);fail=true;
  await retry.evaluate(()=>exportToExcel('orders','retry'));
  assert.equal(await retry.evaluate(()=>downloads.length),0,'an unavailable module must not run the original action');
  await retry.evaluate(()=>exportToExcel('orders','retry'));
  assert.equal(await retry.evaluate(()=>downloads.length),1,'a later explicit retry remains usable');
  await recovery.close();
  console.log('PASS real core export: anonymous omission, original table/file preserved, single module download, account-change rejection');
 }finally{release?.();await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
