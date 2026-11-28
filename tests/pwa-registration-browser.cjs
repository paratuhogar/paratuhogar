// Actual service worker installation on a disposable loopback origin. No API/data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
(async()=>{
 let releaseHero;const requested=[];
 const server=http.createServer(async(req,res)=>{
  requested.push(req.url);
  if(req.url==='/')return res.end('<!doctype html><html><head><script defer src="/js/pwa.js"></script></head><body><img src="/hero.svg" width="400" height="220" alt="Hero"><h1>Catálogo</h1></body></html>');
  if(req.url==='/hero.svg'){await new Promise(resolve=>releaseHero=resolve);res.setHeader('content-type','image/svg+xml');return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220"><rect width="400" height="220" fill="blue"/></svg>');}
  if(req.url.startsWith('/service-worker.js')){res.setHeader('content-type','application/javascript');return res.end("self.addEventListener('install',e=>e.waitUntil(fetch('/offline-precache')));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));");}
  if(req.url==='/js/pwa.js'){res.setHeader('content-type','application/javascript');return res.end(fs.readFileSync(require('node:path').join(__dirname,'../js/pwa.js')));}
  res.end('public static');
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(300);
  assert.equal(requested.some(url=>url.startsWith('/service-worker.js')),false,'offline installation cannot compete with an unfinished hero on the first visit');
  releaseHero();releaseHero=null;
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  assert.equal(requested.includes('/offline-precache'),true,'offline installation still completes after the initial load');
  assert.equal(requested.filter(url=>url.startsWith('/service-worker.js')).length,1,'one registration only');
  console.log('PASS actual PWA: no registration during delayed initial image; installation and control still complete after load');
 }finally{releaseHero?.();await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
