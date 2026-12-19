// Run the production storefront and gateway on loopback with an isolated RPC stub.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {startFixture} = require('./fixtures/offline-normal-http.cjs');

test('Mi perfil, public WhatsApp, credential confirmation and removal',async()=>{
    const fixture = await startFixture();
    const {f,actors:{a},tokens,until,origin} = fixture;
    a.nombre = 'María López';
    a.id = f.rows.pth_feedback_announcement_ack[0].gestor_id = f.rows.pth_secure_sessions[0].gestor_id = '55555555-5555-4555-8555-555555555555';
    const original = f.db.rpc;
    let changes=0;
    f.db.rpc = async (name,args)=>{
        if (name==='pth_save_seller_profile') {
            assert.equal(args.p_id,a.id);
            a.nombre_publico = args.p_name;
            f.rows.pth_seller_profiles = [{gestor_id:a.id,greeting:args.p_greeting,hours:args.p_hours,away:args.p_away,photo:args.p_photo}];
            return {data:true,error:null};
        }
        if (name==='pth_change_seller_password') {
            changes++;
            return {data:args.p_id===a.id && args.p_current===a.password,error:null};
        }
        return original(name,args);
    };
    const browser = await (process.env.PTH_WEBKIT?webkit:chromium).launch({
        headless:true,executablePath:process.env.PTH_WEBKIT?undefined:process.env.PTH_CHROMIUM
    });
    const errors = [];
    async function visit(internal) {
        const page = await browser.newPage({viewport:{width:internal?1280:390,height:844},serviceWorkers:'block'});
        page.setDefaultTimeout(8000);
        page.on('pageerror',e=>errors.push(e.stack));
        page.on('dialog',d=>d.dismiss());
        await page.route('**/*',route=>{
            const url = new URL(route.request().url());
            if (url.origin!==origin) return route.abort();
            if (url.pathname.startsWith('/assets/')) {
                const local = path.resolve(__dirname,'..','.'+url.pathname);
                if (fs.existsSync(local)) return route.fulfill({path:local});
            }
            return route.continue();
        });
        await page.addInitScript(({internal,a,token,until})=>{
            sessionStorage.setItem('pth_intro_vista','true');
            sessionStorage.setItem('pth_entry_logged','true');
            for (const key of ['sl_tutorial_completed_v1','pth_subgestor_onboarding_v1','info_precios_v1']) localStorage.setItem(key,'true');
            localStorage.setItem('pth_last_seen_level','0');
            if (!internal || localStorage.getItem('pth_session')) return;
            localStorage.setItem('pth_secure_token',token);
            localStorage.setItem('pth_secure_token_expires_at',String(until));
            localStorage.setItem('pth_session',JSON.stringify({name:a.nombre,isAdmin:false,data:{...a,password:'__session__'}}));
        },{internal,a,token:tokens.a,until});
        await page.goto(origin+(internal?'':'/?ref='+a.id+'&contact=5353333333'),{waitUntil:'domcontentloaded'});
        return page;
    }
    const screenshot=async(node,name)=>{
        if (process.env.PTH_PROFILE_SHOTS) await node.screenshot({animations:'disabled',path:path.join(process.env.PTH_PROFILE_SHOTS,name+'.png')});
    };
    try {
        const page = await visit(true);
        const open = page.locator('#gestor-profile-open');
        const form = page.locator('#sp-public');
        const button = form.locator('[type=submit]');
        await open.click();
        await form.locator('[name=nombre_publico]').fill('María');
        await form.locator('[name=greeting]').fill('¡Hola! ¿Te ayudo a elegir un equipo?');
        await form.locator('[name=hours]').fill('Lunes a sábado · 9 a. m. a 6 p. m.');
        assert.equal(await form.locator('.sp-whatsapp b').textContent(),'WhatsApp · María');
        await screenshot(page.locator('#seller-profile'),'perfil');
        await form.locator('[name=away]').selectOption('yes');
        const input = form.locator('[type=file]');
        await input.setInputFiles({name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid')});
        await form.locator('.sp-error').waitFor();
        await input.setInputFiles(path.resolve(__dirname,'../assets/icon-logo-96.webp'));
        await form.locator('.sp-photo img').waitFor();
        await button.click();
        await page.waitForFunction(()=>document.querySelector('#sp-public [role=status]').textContent.includes('Guardado')||document.querySelector('#sp-public .sp-error'));
        assert.match(await form.locator('[role=status]').textContent(),/Guardado/);
        assert.equal(await open.locator('img').evaluate(n=>n.naturalWidth),256);
        assert.equal(await page.evaluate(()=>currentUserData.nombre),a.nombre);
        assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('/9j/')),false);
        for(const width of [320,390,701,844]){
            await page.setViewportSize({width,height:740});
            assert.ok(await page.locator('#seller-profile').evaluate(el=>el.scrollWidth<=el.clientWidth),'fits '+width);
        }
        await page.setViewportSize({width:390,height:844});
        await screenshot(page.locator('#seller-profile'),'movil');
        await page.locator('[aria-controls=sp-security]').click();
        const security=page.locator('#sp-security');
        await screenshot(page.locator('#seller-profile'),'seguridad');
        await security.locator('[name=current]').fill(a.password);
        await security.locator('[name=next]').fill('Test-pass-07');
        await security.locator('[name=confirm]').fill('Test-pass-08');
        await security.locator('[type=submit]').click();
        assert.equal(changes,0);
        assert.match(await security.locator('[role=status]').textContent(),/no coinciden/);
        await security.locator('[name=confirm]').fill('Test-pass-07');
        await security.locator('[type=submit]').click();
        await security.getByText(/Contraseña actualizada/).waitFor();
        assert.equal(changes,1);
        assert.equal(await security.locator('[name=current]').inputValue(),'');
        assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('Test-pass-07')),false);
        await page.locator('.sp-close').click();
        await page.reload({waitUntil:'domcontentloaded'});
        await open.locator('img').waitFor();
        const visitor = await visit(false);
        const wa = visitor.locator('#floating-agent-contact a');
        const advisor=visitor.locator('#sf-advisor');
        await advisor.locator('img').waitFor();
        assert.equal(await advisor.locator('img').evaluate(n=>n.naturalWidth),256);
        assert.equal(await advisor.locator('img').getAttribute('src'),await wa.locator('img').getAttribute('src'));
        await advisor.getByText('María',{exact:true}).waitFor();
        await advisor.getByText(/Respondo más tarde/).waitFor();
        assert.match(await wa.getAttribute('href'),/wa\.me\/5350000001/);
        assert.match(await wa.textContent(),/Respondo más tarde.*WhatsApp · María/s);
        assert.match(await visitor.locator('#client-assigned-advisor-status').textContent(),/Lunes a sábado/);
        await visitor.emulateMedia({reducedMotion:'reduce'});
        await screenshot(advisor,'whatsapp');
        await advisor.locator('#sf-ask').click();
        await visitor.locator('#sf-contact img').waitFor();
        await visitor.locator('[aria-label="Cerrar consulta"]').click();
        await open.click();
        await form.locator('.sp-remove').click();
        await button.click();
        await form.getByText(/Guardado/).waitFor();
        assert.equal(await open.locator('img').count(),0);
        await visitor.reload({waitUntil:'domcontentloaded'});
        await advisor.getByText(/Respondo más tarde/).waitFor();
        assert.equal(await advisor.locator('img').count(),0);
        assert.equal(await wa.locator('[data-wa-avatar]').textContent(),'M');
        await page.evaluate(()=>PTHSecureData.clearSession());
        assert.equal(await page.locator('#seller-profile').isVisible(),false);
        assert.deepEqual(errors,[]);
    } finally {
        await browser.close();
        await fixture.close();
    }
});
