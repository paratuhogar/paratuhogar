import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium, webkit} from 'playwright';
import {activationPage} from './fixtures/admin-activation.mjs';

let browser;
before(async () => { browser = await (process.env.PTH_BROWSER === 'webkit' ? webkit : chromium).launch(); });
after(async () => browser?.close());

for (const [id, rol, width] of [
    ['6193f310-1e3f-4404-b874-977d0e23a6a0', 'superadmin', 390],
    ['4d197246-54f3-4c7c-8b82-f16ef02136a3', 'admin', 1280],
    ['other', 'superadmin', 360],
]) test('pending reminder on panel entry at ' + width, async t => {
    const reduced = width === 1280;
    const f = await activationPage(browser, {viewport:{width,height:830}, reducedMotion:reduced?'reduce':'no-preference'}, {id,rol});
    const {page, rows, state} = f;
    t.after(async () => { await page.close(); assert.deepEqual(f.errors, []); });
    const dialog = page.locator('#admin-pending-alert');
    if (id === 'other') return assert.equal(await dialog.isVisible(), false);
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /1 solicitud de comercial\b/);
    assert.equal(await dialog.locator('svg').evaluate(el=>getComputedStyle(el).animationName), reduced?'none':'pending-blink');
    assert.equal(state.requests.filter(r=>r.table==='gestores' && r.filters.some(x=>x.method==='in' && x.column==='estado')).length, 1);
    await dialog.getByText('Más tarde').click();
    await page.evaluate(()=>loadPendingGestores(true));
    assert.equal(await dialog.isVisible(), false);
    const pending = f.find('pending');
    rows.gestores.push({...pending,id:'another'}, {...pending,id:'old',created_at:'2025-01-01T10:00:00Z'},
        {...pending,id:'child2',parent_id:'parent'});
    await page.reload();
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /3 solicitudes de comerciales/);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth===el.clientWidth));
    if (process.env.PTH_ALERT_PREVIEW) {
        await page.evaluate(dark=>document.documentElement.classList.toggle('dark',dark), reduced);
        await page.screenshot({path:process.env.PTH_ALERT_PREVIEW+width+'.png',animations:'disabled'});
    }
    await dialog.getByText('Revisar ahora').click();
    assert.equal(await page.locator('#cnt-aprobaciones').isVisible(), true);
    assert.equal(await page.locator('#admin-pending-order').evaluate(el=>el===document.activeElement), true);
    assert.equal(state.requests.some(r=>r.op==='update'),false);
    await page.evaluate(()=>PTHWorkView.switchView('gestor'));
    await page.evaluate(()=>PTHWorkView.switchView('admin'));
    await dialog.waitFor();
    await page.evaluate(local=>window.dispatchEvent(local ? new Event('pth:session-changed')
        : new StorageEvent('storage', {key:'pth_secure_token'})), reduced);
    assert.equal(await dialog.isVisible(),false);
    assert.equal(await dialog.locator('h3').textContent(),'');
    // Let the simulated requests from switching views finish before WebKit tears down the page.
    await page.waitForLoadState('networkidle');
    rows.gestores.forEach(row=>{if (row.estado==='pendiente') row.estado='bloqueado';});
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('admin-pending-count').textContent==='0');
    assert.equal(await dialog.isVisible(),false);
});

test('the card and tab follow the oldest valid request without polling or replacing the table', async t => {
    const {page, state, errors} = await activationPage(browser, {viewport:{width:390,height:900}});
    t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
    const card = page.locator('#admin-pending-review');
    const badge = page.locator('#admin-pending-count');
    const headline = page.locator('#admin-pending-headline');
    const age = page.locator('#admin-pending-review-age');
    assert.ok(await card.evaluate(node=>node.getBoundingClientRect().bottom < document.querySelector('#m-stat-ventas').getBoundingClientRect().top));
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now()+3000));
    await page.evaluate(()=>{
        pendingGestoresCache[0].created_at = new Date(Date.now()-86400000+1000).toISOString();
        renderPendingGestores();
        window.initialRow=document.querySelector('#list-admin-aprobaciones tr');
    });
    const reads=()=>state.requests.filter(r=>r.table==='gestores').length;
    const before=reads();
    async function check(level, pulse) {
        assert.equal(await card.getAttribute('data-urgency'),level);
        assert.equal(await page.locator('#tab-aprobaciones').getAttribute('data-urgency'),level);
        assert.equal(await badge.evaluate(node=>getComputedStyle(node).animationName),pulse?'admin-pending-pulse':'none');
        assert.equal(await card.evaluate(node=>node.scrollWidth<=node.clientWidth),true);
    }
    await check('new',false);
    assert.equal(await age.innerText(),'Lleva 23 horas en espera.');
    await page.clock.fastForward(1000);
    await check('waiting',true);
    assert.equal(await headline.innerText(),'1 lleva 24 horas o más sin revisar');
    await page.clock.fastForward(86400000);
    await check('waiting',true);
    await page.clock.fastForward(10);
    await check('urgent',true);
    assert.equal(await headline.innerText(),'1 lleva más de 48 horas sin revisar');
    assert.equal(await page.evaluate(()=>initialRow===document.querySelector('#list-admin-aprobaciones tr')),true);
    assert.equal(reads(),before);
    await page.evaluate(()=>{pendingGestoresCache[0].created_at=null;renderPendingGestores()});
    assert.equal(await age.innerText(),'No se pudo determinar el tiempo de espera.');
    await page.evaluate(()=>window.dispatchEvent(new Event('pth:session-changed')));
    assert.equal(await card.isVisible(),false);
    assert.equal(await headline.textContent(),'');
    assert.equal(await age.getAttribute('title'),null);
});

for (const width of [320, 390, 1280]) test('pending review sticks below the header and expands on return at '+width, async t => {
    const height = width === 320 ? 568 : 800;
    const {page, errors} = await activationPage(browser, {viewport:{width,height}});
    t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
    const card = page.locator('#admin-pending-review');
    const header = page.locator('#store-header');
    const button = card.getByRole('button', {name:'Revisar ahora'});
    const order = page.locator('#admin-pending-order');
    await page.evaluate(()=>document.fonts.ready);
    const initial = await card.boundingBox();
    async function checkPinned() {
        await page.waitForFunction(()=>{
            const banner = document.querySelector('#admin-pending-review.pinned');
            const bottom = document.querySelector('#store-header').getBoundingClientRect().bottom;
            return banner && Math.abs(banner.getBoundingClientRect().top - bottom - 6) < 1;
        });
        const box = await card.boundingBox();
        assert.ok(box.height < 85 && box.x >= 0 && box.x + box.width <= width);
        assert.ok(await card.evaluate(node=>node.scrollWidth <= node.clientWidth));
        assert.ok(await button.isVisible());
    }
    await page.evaluate(y=>scrollTo(0,y), initial.y - (await header.boundingBox()).height + 5);
    await checkPinned();
    await page.evaluate(()=>scrollBy(0,400));
    await header.evaluate(el=>el.style.height='96px');
    await checkPinned();
    for (const expanded of [false,true]) {
        if (expanded) {
            await page.evaluate(()=>scrollTo(0,0));
            await page.locator('#admin-pending-review:not(.pinned)').waitFor();
            assert.ok(await page.locator('#admin-pending-review-age').isVisible());
        }
        await button.click();
        await checkPinned();
        const box = await card.boundingBox(), target = await order.boundingBox();
        assert.ok(target.y > box.y + box.height && target.y + target.height < height);
        assert.equal(await order.evaluate(node=>node===document.activeElement),true);
    }
    await page.evaluate(()=>{ pendingGestoresCache=[]; renderPendingGestores(); });
    assert.equal(await card.isVisible(),false);
});
