const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = 'https://paratuhogar.org';
const snapshot = require('../assets/gestores/corte.json');

async function check(){
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({reducedMotion:'reduce',permissions:['clipboard-write','clipboard-read']});
  p.setDefaultTimeout(4000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
   const url=new URL(route.request().url());
   const file=path.resolve(root,'.'+url.pathname);
   if(url.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
   return route.fulfill({path:file});
  });
  await p.goto(origin+'/gestores.html');
  await p.locator('#results').waitFor();
  assert.equal((await p.innerText('#orders')).replace(/\D/g,''),String(snapshot.entregas));
  for(const width of [1366,820,390,320]){
   await p.setViewportSize({width,height:844});
   await p.evaluate(()=>document.fonts.ready);
   assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
   await p.click('#calc-modes button:nth-child(2)');
   await p.fill('#target','101');
   await p.selectOption('#trial-item','1');
   assert.match(await p.innerText('#trial-total'),/7 unidades.*105 USD/);
   await p.fill('#target','0');
   assert.match(await p.innerText('#trial-total'),/meta entera/);
   await p.click('#calc-modes button:last-child');
   assert.match(await p.innerText('#trial-total'),/14 uds.*100 USD/);
   await p.click('#calc-modes button:first-child');
   await p.fill('#trial-qty','4');
   assert.match(await p.innerText('#trial-total'),/60 USD/);
  }
  await p.click('#mode-tabs button:last-child');
  assert.match(await p.innerText('#modalidades .trio'),/Forma tu equipo/);
  await p.click('#mode-tabs button:first-child');
  assert.match(await p.innerText('#modalidades .trio'),/Comparte tu enlace/);
  await p.fill('#search','freidora hasta 70 en Vedado');
  await p.click('#items button');
  await p.click('#prepare');
  assert.match(await p.innerText('#copytext'),/65 USD/);
  assert.doesNotMatch(await p.innerText('#copytext'),/comisión/);
  assert.equal(new URL(await p.locator('.support').evaluate(a=>a.href)).hostname,'wa.me');
  await p.click('footer a[href="condiciones-comerciales.html"]');
  assert.match(await p.innerText('#cobro'),/pago/);
  assert.equal(await p.evaluate(()=>document.body.scrollWidth),320);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
