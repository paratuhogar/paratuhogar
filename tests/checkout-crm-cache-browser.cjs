// Real worker on a loopback static fixture. No accounts, gateway or customer data.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PTH_PLAYWRIGHT_MODULE||'playwright');const root=path.resolve(__dirname,'..');
const template=fs.readFileSync(path.join(root,'index.html'),'utf8');
const scripts=new Map([...template.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([,src])=>{const u=new URL(src,'http://fixture');return[u.pathname,u.pathname+u.search];}));
const expectedShell=fs.readFileSync(path.join(root,'js/pending-checkout-storefront.js'),'utf8').match(/const shellVersion = '([^']+)'/)[1];
const resources={html:'/index.html',shared:scripts.get('/js/checkout-form-shared.js'),storefront:scripts.get('/js/storefront.min.js'),pending:scripts.get('/js/pending-checkout-storefront.min.js'),assets:scripts.get('/js/internal-assets.js'),supportCSS:'/css/storefront-support.css?v=20261128-perf2'};
for(const [name,url]of Object.entries(resources))assert.ok(url,`${name} is included in the shipped public template`);
(async()=>{
 const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://fixture');if(url.pathname==='/fixture'){res.setHeader('content-type','text/html');return res.end('<!doctype html><title>Synthetic worker fixture</title>');}const relative=url.pathname.slice(1);if(!/^(?:index\.html|log\.jpeg|offline(?:-catalog|-order)?\.html|service-worker\.js|js\/[\w./-]+\.(?:js|mjs)|css\/[\w.-]+\.css|icons\/[\w.-]+\.(?:svg|png))$/.test(relative)||relative.includes('..')){res.writeHead(404);return res.end();}const file=path.join(root,relative);if(!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('content-type',relative.endsWith('.html')?'text/html':relative.endsWith('.css')?'text/css':relative.endsWith('.js')?'application/javascript':'image/png');res.setHeader('cache-control','no-store');res.end(fs.readFileSync(file));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.PTH_CHROMIUM?{executablePath:process.env.PTH_CHROMIUM}:{})});
 try{const context=await browser.newContext({serviceWorkers:'allow'});await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const page=await context.newPage();await page.goto(origin+'/fixture');
 await page.evaluate(async()=>{for(const name of ['pth-public-static-2026-10-09-session1','pth-public-images-v1','unrelated-synthetic-cache'])await(await caches.open(name)).put('/sentinel',new Response('public synthetic sentinel'));await navigator.serviceWorker.register('/service-worker.js',{scope:'/',updateViaCache:'none'});await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Synthetic worker install timeout')),10000))]);});
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
 const names=await page.evaluate(()=>caches.keys());assert.equal(names.includes('pth-public-static-2026-10-09-session1'),false);assert.ok(names.includes(expectedShell),'worker cache agrees with the shipped checkout reader');assert.ok(names.includes('pth-public-images-v1'));assert.ok(names.includes('unrelated-synthetic-cache'));
 const result=await page.evaluate(()=>new Promise(resolve=>{const channel=new MessageChannel();channel.port1.onmessage=e=>resolve(e.data);navigator.serviceWorker.controller.postMessage({type:'PTH_CHECK_OFFLINE_SHELL'},[channel.port2]);}));assert.equal(result.ready,true);
 await context.setOffline(true);
 const content=await page.evaluate(async urls=>Object.fromEntries(await Promise.all(Object.entries(urls).map(async([name,url])=>[name,await(await fetch(url)).text()]))),resources);
 for(const [name,url]of Object.entries(resources))assert.equal(content[name],fs.readFileSync(path.join(root,new URL(url,'http://fixture').pathname.slice(1)),'utf8'),`${name} is the current shipped file, served offline at its actual versioned URL`);
 assert.match(content.shared,/function bindClients/);assert.match(content.storefront,/PTHCheckoutForm\.bindClients/);
 console.log('PASS real worker installs coherent CRM scripts, removes old static cache, preserves image/unrelated caches, acknowledges complete shell and serves new assets offline; no accounts/API');await context.close();
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
