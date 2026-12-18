// Real subset/fallback font bytes; all traffic stays on this loopback fixture.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const head=html.slice(html.indexOf('<head>')+6,html.indexOf('</head>')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
 const proof=JSON.parse(fs.readFileSync(path.join(root,'assets/fonts/home-font-sources.json'),'utf8'));
 const fallback=proof.files.find(f=>f.role==='fallback');
 assert.ok(fallback,'retain a complete font for future dynamic icons');
 const requests=[];
 const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://fixture').pathname;
  requests.push(p);
  if(p==='/'){res.setHeader('content-type','text/html');return res.end(`<!doctype html><html><head>${head}<script src="/js/icon-names.js" defer></script><script src="/js/icon-font.js" defer></script></head><body><span id="icon" class="material-symbols-outlined">shopping_cart</span></body></html>`);}
  const file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+'/')||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end();}
  res.setHeader('content-type',p.endsWith('.js')?'application/javascript':p.endsWith('.woff2')?'font/woff2':p.endsWith('.css')?'text/css':'image/png');res.end(fs.readFileSync(file));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.fulfill({contentType:'text/css',body:''}));
  await page.goto(origin,{waitUntil:'load'});
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(requests.includes(fallback.local),false,'the complete 465KB font must not enter ordinary startup');
  assert.match(await page.locator('#icon').evaluate(e=>getComputedStyle(e).fontFamily),/PTH Store Icons/);
  assert.equal(requests.includes('/assets/fonts/pth-9212d0bd4f6e9bf3.woff2'),false);
  const before=await page.evaluate(()=>{const c=document.createElement('canvas').getContext('2d');c.font='24px '+getComputedStyle(document.getElementById('icon')).fontFamily;return c.measureText('shopping_cart').width;});
  assert.ok(before>=20&&before<=25,'known icon remains a real ligature');
  await page.evaluate(()=>document.getElementById('icon').textContent='screen_rotation_up');
  await page.waitForTimeout(100);
  assert.match(await page.locator('#icon').evaluate(e=>getComputedStyle(e).fontFamily),/PTH Material Symbols Full/,'an unknown dynamic name selects the complete fallback automatically');
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(requests.includes(fallback.local),true,'only the unknown icon needs the complete font');
  const after=await page.evaluate(()=>{const c=document.createElement('canvas').getContext('2d');c.font='24px "PTH Material Symbols Full"';return c.measureText('screen_rotation_up').width;});
  assert.ok(after>=20&&after<=25,'fallback renders an actual glyph, not its textual name');
  await page.evaluate(()=>document.getElementById('icon').textContent='shopping_cart');
  await page.waitForTimeout(50);
  assert.doesNotMatch(await page.locator('#icon').evaluate(e=>getComputedStyle(e).fontFamily),/PTH Material Symbols Full/);
  console.log('PASS real icon subset: ordinary startup skips complete font; future dynamic icons render through automatic fallback; known names recover');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
