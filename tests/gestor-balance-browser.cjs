// Exercise the shipped page on loopback with synthetic accounts and read-only commission fixtures.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, webkit } = require('playwright');
const { startFixture } = require('./fixtures/offline-normal-http.cjs');

async function scenario(role, check) {
    const fixture = await startFixture();
    const actor = fixture.actors.a;
    const child = role === 'subgestor';
    if (child) actor.parent_id = fixture.actors.b.id;
    if (role === 'staff') Object.assign(actor, {nombre: 'Marcel Montano', rol:'superadmin'});
    const orders = [
        ['libre', 'Entregado', role==='staff' ? 125.25 : 10.25, 'Pendiente'],
        ['reservado', 'Entregado', 52, 'Pendiente'],
        ['pagado', 'Entregado', 70, 'Pagado'],
        ['activo', 'Pendiente', 15, 'Pendiente']
    ].map(([id, estado, amount, paid]) => ({
        id, estado, cliente:'Ejemplo', telefono:'5350000003', producto: id, total:150, fecha:'2026-12-01', gestor: child ? fixture.actors.b.nombre : actor.nombre,
        subgestor_nombre: child ? actor.nombre : null, comision_total:amount, pago_gestor:paid,
        comision_subgestor: amount/5, pago_subgestor:paid
    }));
    for (const order of fixture.f.rows.pedidos) order.producto = 'Equipo de prueba';
    fixture.f.rows.pedidos.push(...orders);
    const state = {reserved:['reservado'], calls:0};
    const browser = await (process.env.PTH_WEBKIT ? webkit : chromium).launch({
        headless:true, executablePath:process.env.PTH_WEBKIT ? undefined : process.env.PTH_CHROMIUM
    });
    try {
        const page = await browser.newPage({ viewport:{width:390,height:844}, serviceWorkers:'block' });
        page.setDefaultTimeout(6500);
        const errors=[];
        page.on('pageerror', error => errors.push(error.stack));
        page.on('dialog', d => d.dismiss());
        await page.route('**/*', async route => {
            const req=route.request(), url=new URL(req.url());
            if (url.origin !== fixture.origin) return route.abort();
            if (url.pathname.startsWith('/assets/')) {
                const file=path.resolve(__dirname,'..','.'+url.pathname);
                if (fs.existsSync(file)) return route.fulfill({path:file});
            }
            if (url.pathname === '/functions/v1/secure-data') {
                const body = req.postDataJSON();
                if (body.action === 'rpc' && ['mis_solicitudes_cobro','mis_pedidos_solicitudes_cobro'].includes(body.name)) {
                    assert.equal(body.params.p_gestor_id, actor.id);
                    state.calls++;
                    if (state.hold) await state.hold;
                    const data=body.name==='mis_solicitudes_cobro' ? [] : state.reserved.map(pedido_id=>({pedido_id}));
                    return route.fulfill({json:state.error ? {error:{message:'Error simulado'},data:null} : {data,error:null}});
                }
            }
            return route.continue();
        });
        await page.addInitScript(({actor,token,until,role})=>{
            sessionStorage.setItem('pth_intro_vista','true');
            sessionStorage.setItem('pth_entry_logged','true');
            localStorage.setItem('sl_tutorial_completed_v1','true');
            localStorage.setItem('pth_subgestor_onboarding_v1','true');
            localStorage.setItem('pth_last_seen_level','0');
            localStorage.setItem('info_precios_v1','true');
            if(role==='visitor') return;
            localStorage.setItem('pth_secure_token',token);
            localStorage.setItem('pth_secure_token_expires_at',String(until));
            localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
            if(role==='staff') localStorage.setItem('pth_work_view:'+actor.id,'gestor');
        }, {actor,token:fixture.tokens.a,until:fixture.until,role});
        await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-pth-work-loading') && typeof productosRaw!=='undefined' && productosRaw.length>0);
        const balance = page.locator('#gestor-balance');
        if(role!=='visitor') {
            await page.waitForFunction(()=>document.getElementById('gestor-balance-value').textContent !== '—');
            await page.locator('#btn-logout').waitFor({state:'visible'});
            const expected = child?'2,05':role==='staff'?'125,25':'10,25';
            assert.equal(await page.locator('#gestor-balance-value').textContent(),expected);
            assert.equal(await page.locator('#commission-center-pending').textContent(),'$'+expected.replace(',','.'));
            assert.equal(await page.locator('#gestor-display-name').textContent(),actor.nombre);
        }
        await check(page,balance,state);
        assert.deepEqual(errors,[]);
        assert.equal(fixture.f.writes,0);
    } finally { await browser.close(); await fixture.close(); }
}

async function checkWidths(page,role) {
    for (const width of [320, 375, 390, 650, 651, 768, 1000, 1001, 1024, 1199, 1200, 1280, 1306, 1440]) {
        await page.setViewportSize({width,height:844});
        const rects = await page.locator('#store-header button, #gestor-display-name, #search-bar').evaluateAll(nodes=>nodes.filter(n=>n.offsetWidth).map(n=>{
            const {left,right,top,bottom}=n.getBoundingClientRect();
            return {left,right,top,bottom,id:n.id};
        }));
        for(const rect of rects) assert.ok(rect.left>=0 && rect.right<=width+0.5, width+' '+JSON.stringify(rect));
        const button=rects.find(r=>r.id==='gestor-balance'), name=rects.find(r=>r.id==='gestor-display-name');
        assert.ok(button.right<name.left && button.top<=name.top && button.bottom>=name.bottom);
        assert.ok(button.bottom-button.top>=44);
        if (width > 1000) {
            const header = await page.locator('#store-header').boundingBox();
            assert.ok(header.height <= 70, 'a three-digit balance must not wrap at '+width);
            for (const r of rects) assert.ok(r.top < button.bottom && r.bottom > button.top, r.id+' on a separate line');
            assert.ok(await page.locator('#gestor-display-name').evaluate(n=>n.scrollWidth<=n.clientWidth), 'name clipped at '+width);
        }
        if (process.env.PTH_BALANCE_SHOTS && [320,390,651,768,1024,1200,1280,1306,1440].includes(width))
            await page.locator('#store-header').screenshot({path:path.join(process.env.PTH_BALANCE_SHOTS,role+'-'+width+'.png')});
    }
}

test('guest has no commission header or payout queries',()=>scenario('visitor',async(page,balance,state)=>{
    assert.equal(await balance.isVisible(),false);
    assert.equal(state.calls,0);
}));

test('seller can open available commissions from catalogue and dashboard, retry and refresh safely',()=>scenario('seller',async(page,balance,state)=>{
    await checkWidths(page,'seller');
    await page.setViewportSize({width:390,height:844});
    await page.locator('#tab-cat').click();
    await balance.click();
    const panel=page.locator('#sub-dash-comisiones');
    assert.ok(await panel.isVisible());
    assert.ok((await balance.boundingBox()).y >= 0);
    assert.ok((await panel.boundingBox()).y >= (await page.locator('#store-header').boundingBox()).height);
    assert.equal(await page.locator('#commission-center-list article').count(),1);
    assert.match(await page.locator('#commission-center-list').innerText(),/libre/);
    await page.locator('[data-commission-filter="paid"]').click();
    await balance.press('Enter');
    assert.equal(await page.locator('[data-commission-filter="pending"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('#sub-dash-comisiones h2')),true);
    if(process.env.PTH_BALANCE_SHOTS) await page.screenshot({path:path.join(process.env.PTH_BALANCE_SHOTS,'comisiones-movil.png')});
    state.reserved.push('libre');
    await page.evaluate(()=>{
        commissionAccount.updatedAt = 0;
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>document.getElementById('gestor-balance-value').textContent==='0,00');
    assert.equal(await page.locator('#gestor-balance-value').textContent(),'0,00');
    state.error=true;
    await page.evaluate(()=>loadMyPayoutRequests());
    assert.equal(await page.locator('#gestor-balance-value').textContent(),'—');
    state.error=false;
    state.reserved=[];
    await balance.click();
    await page.waitForFunction(()=>document.getElementById('gestor-balance-value').textContent==='62,25');
    let release;
    state.hold=new Promise(resolve=>release=resolve);
    await page.evaluate(()=>{ window.testRefresh=loadMyPayoutRequests(); });
    assert.equal(await page.locator('#gestor-balance-value').textContent(),'—');
    await page.evaluate(()=>PTHSecureData.clearSession());
    release();
    await page.evaluate(()=>window.testRefresh);
    assert.equal(await balance.isVisible(),false);
    assert.equal(await page.locator('#gestor-balance-value').textContent(),'—');
}));

test('child sees only their assigned amount',()=>scenario('subgestor',async(page,balance)=>{
    await balance.click();
    assert.match(await page.locator('#commission-center-list').innerText(),/2\.05/);
}));

test('extra staff controls fit and the private balance disappears in admin mode',()=>scenario('staff',async(page,balance)=>{
    await checkWidths(page,'staff');
    assert.ok(await page.locator('#btn-master-vault').isVisible());
    assert.equal(await page.locator('#btn-radar-secret, #btn-war-room').count(),0);
    await page.locator('#btn-sales-to-admin').click();
    await page.waitForFunction(()=>window.isAdmin);
    assert.equal(await balance.isVisible(),false);
    assert.equal(await page.locator('#btn-radar-secret, #btn-war-room').count(),0);
}));
