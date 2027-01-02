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
    rows.gestores.forEach(row=>{if (row.estado==='pendiente') row.estado='bloqueado';});
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('admin-pending-count').textContent==='0');
    assert.equal(await dialog.isVisible(),false);
});
