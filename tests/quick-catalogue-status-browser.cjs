const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');

test('public savings mode distinguishes saved and refreshed prices without losing the detail action',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  for(const width of [320,390,1366]){
    const page=await browser.newPage({viewport:{width,height:844}});
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>'}));
    await page.goto('http://localhost/');
    await page.evaluate(()=>{
      window.PTHQuickEligible=()=>true;
      window.PTHQuickProducts=new Promise(resolve=>window.refreshPrices=resolve);
      window.sample={id:'1',nombre:'Lavadora semiautomática 16kg Godline',disponible:'SI',precio:280};
      localStorage.setItem('pth_offline_public_catalog_v1',JSON.stringify({version:1,savedAt:Date.now(),products:[window.sample]}));
    });
    await page.addScriptTag({content:fs.readFileSync('js/quick-catalogue.min.js','utf8')});
    assert.match(await page.innerText('.qstatus'),/Guardada el/);
    assert.equal(await page.locator('article a').count(),0);
    await page.evaluate(()=>window.refreshPrices([{...window.sample,precio:300}]));
    await page.waitForSelector('[data-confirmed]');
    assert.equal(await page.getAttribute('article a','href'),'/producto/lavadora-semiautomatica-16kg-godline/');
    assert.match(await page.innerText('article'),/300 USD/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await page.click('article a');
    assert.equal(await page.evaluate(()=>window.PTHQuick.finish().selected.precio),300);
    await page.close();
  }
});
