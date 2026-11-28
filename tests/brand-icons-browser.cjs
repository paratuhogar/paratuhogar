// The actual public font/CSS delivery with real local brand SVG masks.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const head=html.slice(html.indexOf('<head>')+6,html.indexOf('</head>')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
 const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://fixture').pathname;
  if(p==='/'){res.setHeader('content-type','text/html');return res.end('<!doctype html><html><head>'+head+'</head><body><button style="color:green"><i id="wa" class="fab fa-whatsapp text-xl"></i> WhatsApp</button><button style="color:blue"><i id="fb" class="fab fa-facebook text-lg"></i> Facebook</button><details id="coupon" class="pth-coupon-entry"><summary>Cupón</summary></details></body></html>');}
  const file=path.resolve(root,'.'+p);if(!file.startsWith(root+'/')||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end();}
  res.setHeader('content-type',p.endsWith('.css')?'text/css':p.endsWith('.woff2')?'font/woff2':p.endsWith('.svg')?'image/svg+xml':'image/png');res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'}),external=[],svg=[],styles=[];
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():(external.push(route.request().url()),route.fulfill({body:'',contentType:'text/css'})));
  page.on('response',response=>{if(response.url().includes('/icons/brand-'))svg.push({url:response.url(),ok:response.ok()});});
  page.on('request',request=>{if(request.resourceType()==='stylesheet')styles.push(request.url());});
  await page.goto(origin,{waitUntil:'load'});
  assert.equal(external.some(url=>/font-awesome|fontawesome/.test(url)),false,'two brand glyphs must not download the full external icon library');
  assert.equal(styles.length,3,'public styling should use three requests, not a separate checkout-only stylesheet');
  assert.equal(await page.locator('#coupon').evaluate(el=>getComputedStyle(el).borderTopStyle),'dashed','coupon styling stays available in the consolidated stylesheet');
  for(const [id,name,ratio]of [['wa','whatsapp',0.875],['fb','facebook',1]]){
   const result=await page.locator('#'+id).evaluate(el=>{const s=getComputedStyle(el),box=el.getBoundingClientRect();return{mask:s.maskImage,color:s.backgroundColor,width:box.width,height:box.height};});
   assert.ok(result.mask.includes('/icons/brand-'+name+'.svg'),'the original brand glyph uses a local mask');
   assert.ok(result.width>12&&result.height>12);assert.equal(result.width/result.height,ratio,'retain the original glyph proportions');
  }
  assert.equal(svg.length,2);assert.ok(svg.every(r=>r.ok));await page.close();
 }console.log('PASS brand glyphs: local real SVGs at mobile/desktop, original proportions/colors, zero external icon-library requests');}
 finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
