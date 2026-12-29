// Exercise the shipped page on loopback with synthetic accounts and read-only commission fixtures.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, webkit } = require('playwright');
const { startFixture } = require('./fixtures/offline-normal-http.cjs');

async function scenario(role, check, withNotice=false) {
    const fixture = await startFixture();
    const actor = fixture.actors.a;
    const child = role === 'subgestor';
    const admin = ['admin','administrador','superadmin'].includes(role);
    if (admin) actor.rol=role;
    if (child) actor.parent_id = fixture.actors.b.id;
    if (role === 'staff') Object.assign(actor, {nombre: 'Marcel Montano', rol:'superadmin'});
    const orders = [
        ['libre', 'Entregado', role==='staff' ? 125.25 : 10.25, 'Pendiente'],
        ['reservado', 'Entregado', 52, 'Pendiente'],
        ['pagado', 'Entregado', 70, 'Pagado'],
        ['activo', 'Pendiente', 15, 'Pendiente']
    ].map(([id, estado, amount, paid]) => ({
        id, estado, cliente:'Ejemplo', telefono:'5350000003', producto: id, total:150, fecha:'2026-12-01', gestor: child ? fixture.actors.b.nombre : actor.nombre,
        orden_dia:id==='libre'?'DEMO-421':null, subgestor_nombre: child ? actor.nombre : null, comision_total:amount, pago_gestor:paid,
        comision_subgestor: amount/5, pago_subgestor:paid
    }));
    for (const order of fixture.f.rows.pedidos) order.producto = 'Equipo de prueba';
    fixture.f.rows.pedidos.push(...orders);
    let sequence = 0;
    const state = {aftercareReads:0, reserved:['reservado'], calls:0, personalReads:0, current:actor, addCommission(amount) {
        fixture.f.rows.pedidos.push({...orders[0],id:'new-'+(++sequence),comision_total:amount,comision_subgestor:amount/5});
    }};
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
            if(url.pathname==='/rest/v1/rpc/pth_aftercare'){
                state.aftercareReads++;
                if(!withNotice)return route.fulfill({json:{cards:[]}});
                const {p_id,p_action,p_ids}=req.postDataJSON();
                assert.equal(p_id,actor.id);
                return route.fulfill({json:p_action==='seen'?{ids:p_ids}:{cards:[{id:'libre',fresh:true,stage:'pending',rev:0}]}});
            }
            if (url.pathname === '/functions/v1/secure-data') {
                const body = req.postDataJSON();
                if(role==='staff' && body.action==='points_wallet' && body.operation==='summary') {
                    assert.equal(body.beneficiaryId,undefined);
                    state.personalReads++;
                    return route.fulfill({json:{data:{enabled:true,beneficiary:state.current,balance:7,cash:{available:0},pending:0,reversed:0,movements:[]},error:null}});
                }
                if (body.action === 'rpc' && ['mis_solicitudes_cobro','mis_pedidos_solicitudes_cobro'].includes(body.name)) {
                    assert.equal(body.params.p_gestor_id, state.current.id);
                    state.calls++;
                    if (state.hold) await state.hold;
                    const data=body.name==='mis_solicitudes_cobro' ? [] : state.reserved.map(pedido_id=>({pedido_id}));
                    return route.fulfill({json:state.error ? {error:{message:'Error simulado'},data:null} : {data,error:null}});
                }
            }
            return route.continue();
        });
        state.switchTo = async id => {
            state.current = fixture.actors[id];
            await page.evaluate(id => sessionStorage.setItem('testActor', id), id);
            await reopen(page);
        };
        await page.addInitScript(({actors,tokens,until,role})=>{
            const id=sessionStorage.getItem('testActor') || 'a', actor=actors[id], token=tokens[id];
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
            if(['staff','admin','administrador','superadmin'].includes(role)) localStorage.setItem('pth_work_view:'+actor.id,'gestor');
        }, {actors:fixture.actors,tokens:fixture.tokens,until:fixture.until,role});
        await page.goto(fixture.origin,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-pth-work-loading') && typeof productosRaw!=='undefined' && productosRaw.length>0);
        const balance = page.locator('#gestor-balance');
        if(role!=='visitor') {
            await page.waitForFunction(()=>document.getElementById('gestor-balance-value').textContent !== '—');
            await page.locator('#gestor-profile-open').waitFor({state:'visible'});
            await page.locator('#btn-logout:not(.hidden)').waitFor({state:'attached'});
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
    for (const width of [320, 375, 390, 650, 651, 768, 1000, 1001, 1024, 1199, 1200, 1280, 1306, 1327, 1440]) {
        await page.setViewportSize({width,height:844});
        await page.waitForFunction(()=>!window.PTHGestorOrder?.ready || document.body.classList.contains('qo-mobile') === (innerWidth<768 && document.getElementById('tab-cat').getAttribute('aria-pressed')==='true'));
        const rects = await page.locator('#store-header button, #gestor-display-name, #search-bar').evaluateAll(nodes=>nodes.filter(n=>n.offsetWidth).map(n=>{
            const {left,right,top,bottom}=n.getBoundingClientRect();
            return {left,right,top,bottom,id:n.id};
        }));
        for(const rect of rects) assert.ok(rect.left>=0 && rect.right<=width+0.5, width+' '+JSON.stringify(rect));
        const button=rects.find(r=>r.id==='gestor-balance'), name=rects.find(r=>r.id==='gestor-display-name') || rects.find(r=>r.id==='gestor-profile-open' && width<768);
        if(role==='staff'){
            const points=rects.find(r=>r.id==='rw-open');
            assert.ok(points&&button.right<=points.left&&points.right<=name.left&&Math.abs(points.top-button.top)<=2, 'staff points next to Saldo at '+width);
        }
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
    assert.match(await page.locator('#commission-center-list').innerText(),/libre[\s\S]*#DEMO-421/);
    assert.match(await page.locator('#list-mis-pedidos').textContent(),/#DEMO-421/);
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
    assert.match(await page.locator('#commission-center-list').innerText(),/#DEMO-421/);
    await page.locator('#dp-nav #btn-dash-precios').click();
    await page.locator('#list-gestor-precios [data-price-kind]').first().waitFor();
    assert.equal(await page.locator('#list-gestor-precios :is(button,input:enabled)').count(),0);
    assert.match(await page.locator('#list-gestor-precios').innerText(),/Comisión asignada/);
    assert.doesNotMatch(await page.locator('#list-gestor-precios').innerText(),/Comisión base/);
}));

test('extra staff controls fit and the private balance disappears in admin mode',()=>scenario('staff',async(page,balance,state)=>{
    const points=page.locator('#gestor-account #rw-open');
    await points.filter({hasText:'0 pts'}).waitFor({state:'visible'});
    await checkWidths(page,'staff');
    await page.setViewportSize({width:1327,height:844});
    await page.locator('#tab-dash').click();
    await page.locator('#gestor-home > #pth-points-open').waitFor({state:'visible'});
    assert.equal(await page.locator('#pth-points-badge').textContent(),'0');
    assert.equal(state.personalReads,1,'reuse the personal summary on the dashboard');
    if(process.env.PTH_BALANCE_SHOTS)await page.screenshot({path:path.join(process.env.PTH_BALANCE_SHOTS,'staff-dashboard.png')});
    await points.click();
    await page.locator('#pth-points-dialog[data-view=own] #pth-points-balance').waitFor();
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#btn-master-vault').isVisible());
    assert.equal(await page.locator('#btn-radar-secret, #btn-war-room').count(),0);
    await page.locator('#btn-sales-to-admin').click();
    await page.waitForFunction(()=>window.isAdmin);
    assert.equal(await balance.isVisible(),false);
    assert.equal(await points.isVisible(),false);
    await page.locator('#btn-admin-to-sales').click();
    await points.filter({hasText:'0 pts'}).waitFor({state:'visible'});
    assert.equal(await points.count(),1);
    assert.equal(await page.locator('#btn-radar-secret, #btn-war-room').count(),0);
}));

// A reload uses the same browser storage but a newly verified account and freshly read orders.
async function reopen(page) {
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-pth-work-loading')
        && document.getElementById('gestor-balance-value').textContent !== '—');
}

test('returning seller sees the previous balance, the combined increase once, then the confirmed amount',()=>scenario('seller', async(page,balance,state)=>{
    const value=page.locator('#gestor-balance-value');
    state.addCommission(2.75);
    state.addCommission(2.25);
    await reopen(page);
    assert.equal(await value.textContent(),'10,25');
    assert.equal(await page.locator('#commission-center-pending').textContent(),'$15.25');
    const name=await page.locator('#gestor-profile-open').boundingBox();
    await page.evaluate(()=>renderCommissionCenter());
    await page.waitForTimeout(1150);
    assert.equal(await value.textContent(),'10,25');
    await page.locator('#gestor-balance.is-credit').waitFor();
    assert.equal(await value.textContent(),'15,25');
    assert.equal(await page.locator('#gestor-balance-gain').textContent(),'+5,00');
    assert.deepEqual(await page.locator('#gestor-profile-open').boundingBox(),name);
    assert.ok(await page.locator('.balance-reel').count()>0);
    if (process.env.PTH_BALANCE_SHOTS) {
        await page.waitForTimeout(850);
        await page.locator('#store-header').screenshot({path:path.join(process.env.PTH_BALANCE_SHOTS,'aumento.png')});
    }
    await page.locator('#gestor-balance.is-credit').waitFor({state:'detached'});
    assert.equal(await value.textContent(),'15,25');
    await reopen(page);
    assert.equal(await value.textContent(),'15,25');
    assert.equal(await balance.getAttribute('data-previous'),null);
    state.addCommission(100.75);
    await reopen(page);
    assert.equal(await value.textContent(),'15,25');
    await balance.click();
    assert.ok(await page.locator('#sub-dash-comisiones').isVisible());
    assert.equal(await page.locator('#commission-center-pending').textContent(),'$116.00');
    assert.equal(await value.textContent(),'116,00');
    await reopen(page);
    assert.equal(await value.textContent(),'116,00');
}));

test('reconnection refreshes immediately, survives a failed read and respects reduced motion',()=>scenario('subgestor',async(page,balance,state)=>{
    await page.emulateMedia({reducedMotion:'reduce'});
    const value=page.locator('#gestor-balance-value');
    state.addCommission(5);
    state.error=true;
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await page.waitForFunction(()=>!commissionAccount.loading && !commissionPayoutDetailsLoaded);
    assert.equal(await value.textContent(),'—');
    state.error=false;
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await page.waitForFunction(()=>document.getElementById('commission-center-pending').textContent==='$3.05');
    assert.equal(await value.textContent(),'2,05');
    await page.locator('#gestor-balance.is-credit').waitFor();
    assert.equal(await value.textContent(),'3,05');
    assert.equal(await page.locator('#gestor-balance-gain').textContent(),'+1,00');
    assert.equal(await balance.evaluate(b=>b.getAnimations({subtree:true}).length),0);
}));

test('hidden or interrupted returns cannot silently consume the increase or leak it after logout',()=>scenario('staff',async(page,balance,state)=>{
    const value=page.locator('#gestor-balance-value');
    await page.addInitScript(()=>Object.defineProperty(document,'hidden',{configurable:true,value:true}));
    state.addCommission(100.50);
    await reopen(page);
    await page.waitForTimeout(2500);
    assert.equal(await value.textContent(),'125,25');
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await page.waitForTimeout(550);
    assert.equal(await value.textContent(),'125,25');
    await page.evaluate(()=>PTHSecureData.clearSession());
    await page.waitForTimeout(2400);
    assert.equal(await balance.isVisible(),false);
    assert.equal(await value.textContent(),'—');
    assert.doesNotMatch(await balance.evaluate(b=>b.outerHTML),/125,25|225,75|100,50/);
    await reopen(page);
    assert.equal(await value.textContent(),'125,25');
}));

test('two sellers sharing a browser never see the other account’s previous amount',()=>scenario('seller',async(page,balance,state)=>{
    const value=page.locator('#gestor-balance-value');
    await state.switchTo('b');
    assert.equal(await value.textContent(),'0,00');
    state.addCommission(5);
    await state.switchTo('a');
    assert.equal(await value.textContent(),'10,25');
    assert.equal(await page.locator('#commission-center-pending').textContent(),'$15.25');
    await balance.click();
    assert.equal(await value.textContent(),'15,25');
    await state.switchTo('b');
    assert.equal(await value.textContent(),'0,00');
    assert.equal(await balance.getAttribute('data-previous'),null);
}));

test('subgestor can contact their customer and sees only their own commission in the popup',()=>scenario('subgestor',async page=>{
    const popup=page.locator('dialog.ac[open]');
    await popup.waitFor();
    assert.match(await popup.innerText(),/2\.05 USD/);
    assert.doesNotMatch(await popup.innerText(),/10\.25/);
    await popup.locator('[data-ac=review]').click();
    assert.doesNotMatch(await popup.locator('textarea').inputValue(),/gestor|comisi|2\.05|10\.25/i);
    await popup.locator('[data-ac=close]').click();
},true));

async function checkPresentation(page,state,role) {
    const intro=page.locator('dialog.pth-posventa-intro[open]');
    const panel=page.locator('dialog.ac[open]');
    const replay=panel.getByRole('button',{name:'Ver presentación'});
    await replay.waitFor();
    if(role==='administrador') {
        assert.equal(state.aftercareReads,0);
        assert.equal(await panel.locator('.ac-filters,.ac-row,.ac-stats').count(),0);
    } else await panel.locator('[data-ac="filter:later"]').click();
    const count=state.aftercareReads;
    if(process.env.PTH_REVIEW_SHOTS)await page.screenshot({path:path.join(process.env.PTH_REVIEW_SHOTS,role+'-panel.png')});
    for(const close of ['button','escape']){
        await replay.click();
        await intro.getByRole('heading').waitFor();
        assert.equal(await intro.locator('video').count(),0);
        if(close==='button')await intro.getByText('Volver a Posventa').click();
        else await page.keyboard.press('Escape');
        await intro.waitFor({state:'detached'});
        assert.ok(await replay.evaluate(el=>document.activeElement===el));
    }
    if(role!=='administrador')assert.equal(await panel.locator('[data-ac="filter:later"]').getAttribute('aria-pressed'),'true');
    assert.equal(state.aftercareReads,count);
}

for(const role of ['admin','administrador','superadmin']){
    test(role+' sees the notice only in sales view and can replay it locally',()=>scenario(role,async(page,balance,state)=>{
        const intro=page.locator('dialog.pth-posventa-intro[open]');
        await page.locator('#qo-more').click();
        await page.locator('#qo-sheet [data-target="btn-sales-to-admin"]').click();
        await page.locator('#btn-admin-to-sales').waitFor();
        await page.waitForTimeout(2200);
        assert.equal(await intro.count(),0);
        await page.locator('#btn-admin-to-sales').click();
        await intro.locator('[data-explore]').waitFor();
        if(process.env.PTH_REVIEW_SHOTS)await page.screenshot({path:path.join(process.env.PTH_REVIEW_SHOTS,role+'-intro.png')});
        await intro.locator('[data-explore]').click();
        await checkPresentation(page,state,role);
        if(role==='administrador'){
            await page.locator('dialog.ac [data-ac=close]').click();
            await page.locator('#qo-more').click();
            await page.locator('#qo-sheet [data-target="tab-dash"]').click();
            await page.locator('#dp-store').click();
            await page.locator('dialog.ac [data-ac=intro]').waitFor();
            assert.equal(state.aftercareReads,0);
        }
        await page.locator('dialog.ac [data-ac=intro]').click();
        await page.evaluate(()=>setCommissionAccount(null));
        assert.equal(await page.locator('dialog.pth-posventa-intro[open],dialog.ac[open]').count(),0);
    }));
}

test('child seller can replay the presentation without reading sales again',()=>scenario('subgestor',async(page,balance,state)=>{
    await page.locator('.pth-posventa-intro [data-explore]').click();
    await checkPresentation(page,state,'subgestor');
}));

test('launch notice is local, optional and scoped to the current account',()=>scenario('seller',async(page,balance,state)=>{
    const intro=page.locator('.pth-posventa-intro[open]'), downloads=[];
    page.on('request',req=>{if(req.url().includes('/assets/posventa/'))downloads.push(req.url())});
    await intro.locator('[data-explore]').waitFor();
    assert.equal(await intro.locator('video,[data-play]').count(),0);
    assert.deepEqual(downloads,[]);
    if(process.env.PTH_REVIEW_SHOTS)await page.screenshot({path:process.env.PTH_REVIEW_SHOTS+'/aviso.png'});
    await intro.getByText('Ahora no').click();
    await reopen(page);
    await page.waitForTimeout(2400);
    assert.equal(await intro.count(),0);
    await state.switchTo('b');
    await intro.locator('[data-explore]').waitFor();
    assert.deepEqual(downloads,[]);
    await intro.locator('[data-explore]').click();
    await page.locator('dialog.ac[open]').getByRole('heading',{name:'Atención posventa'}).waitFor();
    await page.locator('.ac [data-ac=card]').waitFor();
    await checkPresentation(page,state,'gestor');
    assert.equal(await page.locator('.ac [data-ac=film],.ac video').count(),0);
    assert.deepEqual(downloads,[]);
    await page.evaluate(()=>setCommissionAccount(null));
    assert.equal(await page.locator('dialog.pth-posventa-intro[open],dialog.ac[open]').count(),0);
}));

test('first sale explains the controls once without activating WhatsApp',()=>scenario('subgestor',async page=>{
    const popup=page.locator('dialog.ac[open]');
    await popup.locator('[data-ac-step="0"]').waitFor();
    if(process.env.PTH_REVIEW_SHOTS)await page.screenshot({path:process.env.PTH_REVIEW_SHOTS+'/recorrido.png'});
    for(const [i,key] of ['recommend','review','outcome'].entries()){
        assert.equal(await popup.locator('.ac-highlight').getAttribute('data-ac'),key);
        await popup.locator('[data-ac="step:'+(i+1)+'"]').click();
    }
    assert.equal(await popup.locator('textarea,[data-ac-step],.ac-highlight').count(),0);
    await popup.locator('[data-ac=close]').click();
    await reopen(page);
    await popup.locator('[data-ac=recommend]').waitFor();
    assert.equal(await popup.locator('[data-ac-step]').count(),0);
    assert.equal(await page.locator('.pth-posventa-intro[open]').count(),0);
},true));
