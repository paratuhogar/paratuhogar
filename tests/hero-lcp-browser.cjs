// Real shipped HTML/CSS and images; only loopback synthetic data. No live writes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {startFixture} = require('./fixtures/offline-normal-http.cjs');
const root = path.resolve(__dirname, '..');

async function scenario(width, run, {holdApp = false} = {}) {
  const fixture = await startFixture();
  const browser = await chromium.launch({headless: true, executablePath: process.env.PTH_CHROMIUM || undefined});
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  try {
    const context = await browser.newContext({viewport: {width, height: 823}, deviceScaleFactor: 1.75, isMobile: width < 768, hasTouch: width < 768, serviceWorkers: 'block'});
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== fixture.origin) return route.abort();
      if (holdApp && (url.pathname === '/js/storefront.min.js' || url.pathname.startsWith('/functions/'))) await gate;
      if (url.pathname.startsWith('/assets/')) {
        const file = path.resolve(root, '.' + url.pathname);
        assert.ok(file.startsWith(path.join(root, 'assets') + path.sep));
        return route.fulfill({status: 200, body: fs.readFileSync(file), contentType: file.endsWith('.woff2') ? 'font/woff2' : file.endsWith('.avif') ? 'image/avif' : 'image/webp'});
      }
      return route.continue();
    });
    await context.addInitScript(() => {
      window.heroPaints = [];
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (entry.element?.matches('.pth-home-hero img')) heroPaints.push(entry.startTime);
      }).observe({type: 'largest-contentful-paint', buffered: true});
    });
    const page = await context.newPage();
    await run({page, fixture, release});
    assert.equal(fixture.f.writes, 0, 'presentation must not submit orders or financial changes');
  } finally {
    release();
    await browser.close();
    await fixture.close();
  }
}

async function paintStyles(page) {
  return page.evaluate(() => {
    const hero = document.querySelector('.pth-home-hero');
    const intro = hero.closest('section');
    const style = element => {
      const s = getComputedStyle(element);
      return {shadow: s.boxShadow, blur: s.backdropFilter, radius: s.borderRadius, border: s.borderTopWidth, outline: s.outlineStyle};
    };
    return {
      header: style(document.querySelector('header.wave-bg')),
      search: style(document.querySelector('#search-bar').parentElement),
      photo: style(hero.parentElement),
      advisor: style(intro.querySelector('#client-assigned-advisor-name').closest('.absolute')),
      cta: style(intro.querySelector('a[href="#category-list"]')),
      image: {src: hero.querySelector('img').currentSrc, width: hero.clientWidth, height: hero.clientHeight}
    };
  });
}

test('mobile first paint avoids expensive decorative filters/shadows without changing the photo', async () => {
  for (const width of [390, 412, 767]) await scenario(width, async ({page, fixture}) => {
    await page.goto(fixture.origin, {waitUntil: 'load'});
    await page.locator('.sf-card').first().waitFor();
    await page.locator('.pth-home-hero img').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('.pth-home-hero img').naturalWidth>0);
    const styles = await paintStyles(page);
    for (const name of ['header', 'photo', 'advisor', 'cta']) assert.equal(styles[name].shadow, 'none', name + ' has no blurred mobile shadow');
    for (const name of ['search', 'advisor']) assert.equal(styles[name].blur, 'none', name + ' has no mobile backdrop filter');
    assert.equal(styles.photo.radius, '24px', 'keep rounded photo framing');
    assert.equal(styles.photo.border, '4px');
    assert.equal(styles.image.height, width >= 640 ? 300 : 220);
    assert.ok(styles.image.width > 300);
    assert.match(styles.image.src, /home-hero-(720|1000)\.avif$/);
    await page.locator('section a[href="#category-list"]').first().focus();
    const focus = (await paintStyles(page)).cta;
    assert.ok(focus.outline !== 'none' || focus.shadow !== 'none', 'keyboard focus stays visible');
  });
});

test('desktop keeps its original decorative treatment and reserved hero height', async () => {
  for (const width of [768, 1280]) await scenario(width, async ({page, fixture}) => {
    await page.goto(fixture.origin, {waitUntil: 'load'});
    const styles = await paintStyles(page);
    for (const name of ['header', 'photo', 'advisor', 'cta']) assert.notEqual(styles[name].shadow, 'none', name + ' retains its desktop shadow');
    for (const name of ['search', 'advisor']) assert.match(styles[name].blur, /blur\(/);
    assert.equal(styles.image.height, 420);
  });
});

test('mobile delivery strip and secondary photo share one download, with the catalogue above the introduction', async () => {
  await scenario(412, async ({page, fixture, release}) => {
    await page.goto(fixture.origin, {waitUntil: 'commit'});
    await page.locator('#productos-container .loader').waitFor();
    assert.equal(await page.locator('.pth-home-hero').isVisible(), false);
    assert.equal(await page.locator('link[rel="preload"][href$="home-hero-720.avif"]').count(),1);
    assert.ok(await page.locator('#catalog-toolbar-shell').evaluate(el=>getComputedStyle(el,'::before').backgroundImage.includes('home-hero-720.avif')));
    assert.ok(await page.locator('#productos-container').evaluate(el=>el.getBoundingClientRect().top < 400));
    assert.deepEqual(await page.evaluate(()=>heroPaints),[]);
    release();
    await page.locator('.sf-card').first().waitFor();
    assert.ok(await page.evaluate(()=>document.querySelector('.sf-card').getBoundingClientRect().top < document.querySelector('.pth-home-hero').getBoundingClientRect().top));
    await page.locator('.pth-home-hero img').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('.pth-home-hero img')?.naturalWidth > 0);
    const state = await page.evaluate(() => {
      const img = document.querySelector('.pth-home-hero img');
      return {priority: img.fetchPriority, loading: img.loading, width: img.naturalWidth, height: img.height, hidden: !img.getClientRects().length, requests: performance.getEntriesByType('resource').filter(r => r.name.includes('/assets/home-hero-')).length};
    });
    assert.deepEqual(state, {priority: 'low', loading: 'lazy', width: 372, height: 220, hidden: false, requests: 1});
    assert.equal(fixture.requests.filter(r => r.action === 'insert' || r.operation === 'insert').length, 0);
  }, {holdApp: true});
});

test('services keeps its original photo but loads it only near the end of the catalogue', async () => {
  await scenario(390, async ({page, fixture}) => {
    const products = fixture.f.rows.productos;
    for (let i=0; i<30; i++) products.push({...products[0],id:'test-'+i,nombre:'Equipo prueba '+i});
    const requests = [];
    page.on('request', req => {
      if (new URL(req.url()).pathname === '/assets/services/home.webp') requests.push(req);
    });
    await page.goto(fixture.origin);
    await page.locator('.sf-card').first().waitFor();
    const photo = page.locator('#sf-services img');
    assert.ok((await photo.boundingBox()).y > 1600);
    assert.equal(await photo.getAttribute('src'), null);
    assert.equal(requests.length, 0);
    await page.locator('#sf-search').fill('Equipo prueba 29');
    await page.waitForFunction(()=>document.querySelector('#sf-services img').naturalWidth > 0);
    await photo.scrollIntoViewIfNeeded();
    assert.equal(requests.length, 1);
  });
});
