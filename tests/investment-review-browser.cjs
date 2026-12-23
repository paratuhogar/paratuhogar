// A closed loop: no real account, live endpoint or checkout is used.
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const site = 'https://paratuhogar.org';
const entry = '/inversiones.html';
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const privateFixture = process.env.PTH_REVIEW_FIXTURE;
const sample = privateFixture ? fs.readFileSync(privateFixture,'utf8') :
  '<h1>Test</h1><script>window.parent.postMessage("untrusted","*")</script>';
const master = read('master.html').match(/<div id="private-review-entry"[\s\S]*?investment-review\.js[^>]*><\/script>/)[0];

(async()=>{
  const {createHandler} = await import('../supabase/functions/investment-review/handler.mjs');
  const ids = [1,2,3].map(n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'));
  const handler = createHandler(async auth => {
    const index = 'abc'.indexOf(auth.slice(-1));
    return index < 0 ? null : {
      profile:{id:ids[index],rol:'superadmin',estado:'activo',activo:true},
      expiresAt:new Date(Date.now()+60000).toISOString(),
    };
  }, ids.slice(0,2), sample);
  for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
      const context = await browser.newContext({viewport:{width:390,height:832}});
      const page = await context.newPage();
      const errors=[], calls=[];
      let delay, outage=false;
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(10000);
      await context.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.origin===site){
          if(url.pathname==='/master.html')return route.fulfill({contentType:'text/html',body:master});
          if([entry,'/js/investment-review.js','/js/investment-panel.js','/assets/icon-logo-96.webp'].includes(url.pathname))
            return route.fulfill({path:path.join(root,url.pathname)});
        } else if(url.pathname==='/functions/v1/investment-review'){
          const r=await handler(new Request(url,{method:req.method(),headers:req.headers()}));
          if(req.method()==='POST'){
            calls.push(url.search);
            if(delay)await delay;
            if(outage) return route.abort();
          }
          return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()}).catch(()=>{});
        }
        return route.abort();
      });
      await page.goto(site+entry);
      const token=char=>page.evaluate(c=>{
        localStorage.setItem('pth_session',JSON.stringify({data:{rol:'superadmin'}}));
        localStorage.setItem('pth_secure_token',c.repeat(64));
      },char);
      const frame=page.locator('iframe'), link=page.locator('#private-review-entry a');
      const status=text=>page.getByRole('status').filter({hasText:text}).waitFor();
      await status('Inicia sesión');
      assert.equal(calls.length,0);
      await token('c'); await page.reload(); await status('no tiene acceso');
      assert.equal(await frame.count(),0);
      await page.goto(site+'/master.html');
      assert(await link.isHidden());
      await token('a'); await page.reload(); await link.waitFor();
      assert.equal(calls.at(-1),'?check=1');
      await link.click(); await frame.waitFor();
      assert.equal(await frame.getAttribute('sandbox'),'');
      const content=page.frameLocator('iframe');
      await content.locator('h1').waitFor();
      if(privateFixture){
        const product = content.locator('#lots > .item').first();
        const person = content.locator('#admin > .item').first();
        const fits = async () => assert(await content.locator('body').evaluate(node=>node.scrollWidth<=window.innerWidth));
        const before = calls.length;
        await product.locator('summary').click();
        await product.locator('.inside').waitFor();
        const history = await product.locator('.sale').allInnerTexts();
        for(const width of [320,390,768,1280]){
          await page.setViewportSize({width,height:920});
          await fits();
        }
        await content.locator('#step1').check();
        assert.deepEqual(await product.locator('.sale').allInnerTexts(),history);
        await product.locator('summary').click();
        assert(await product.locator('.inside').isHidden());
        await content.locator('#history > summary').click();
        assert(await content.locator('#history[open]').count());
        await content.locator('#history > summary').click();
        await content.locator('#view1').check();
        await content.locator('#admin').waitFor();
        await person.locator('summary').click();
        await person.locator('.inside').waitFor();
        await content.locator('#step2').check();
        assert.match(await content.locator('#amount').innerText(),/USD/);
        for(const width of [320,390,768,1280]){
          await page.setViewportSize({width,height:920});
          await fits();
        }
        await person.locator('summary').click();
        await content.locator('#view0').check();
        assert(await content.locator('#admin').isHidden());
        await content.locator('#step0').check();
        assert.equal(calls.length,before);
        await content.locator('.brand').scrollIntoViewIfNeeded();
        for(const width of [320,390,1280]){
          await page.setViewportSize({width,height:920});
          assert(await content.locator('body').evaluate(node=>node.scrollWidth<=window.innerWidth));
          if(process.env.PTH_REVIEW_SCREENSHOTS&&engine===chromium&&width!==320)
            await page.screenshot({path:path.join(process.env.PTH_REVIEW_SCREENSHOTS,'review-'+width+'.png')});
        }
      }
      const retry=()=>page.locator('#review-retry').click();
      await page.locator('#lock-review').click();assert.equal(await frame.count(),0);
      await token('b');await retry();await frame.waitFor();
      assert.equal(await page.evaluate(()=>Object.keys(localStorage).length),2);
      const other=await context.newPage();
      await other.goto(site+'/master.html');
      await other.evaluate(()=>localStorage.removeItem('pth_secure_token'));
      await frame.waitFor({state:'detached'});
      await other.close();await page.bringToFront();
      await token('a');outage=true;await retry();await status('No se pudo');
      outage=false;
      let release;
      delay=new Promise(done=>release=done);
      await Promise.all([page.waitForRequest(r=>r.method()==='POST'),retry()]);
      await token('c');release();delay=null;await status('oculta');
      assert.equal(await frame.count(),0);
      await retry();await status('no tiene acceso');
      assert.deepEqual(errors,[]);
      console.log('PASS',engine.name(),'restricted link, anonymous and unrelated accounts, both reviewers, sandbox, manual lock, logout, network failure, account switch');
    } finally { await browser.close(); }
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
