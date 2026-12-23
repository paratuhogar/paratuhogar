// The gateway and SDK are local. Only blacklist responses and the live channel are simulated.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium, webkit} = require('playwright');
const {startFixture} = require('./fixtures/offline-normal-http.cjs');
const shots = process.env.PTH_RADAR_SHOTS;

const examples = [
    ['50001001', 'Envió un comprobante de pago alterado.', 'Daniela Ríos'],
    ['5350001002', 'No se presentó en dos entregas acordadas.', 'Luis Pérez'],
    ['13055550123', 'Solicitó un reembolso por una transferencia que no se recibió.', 'Camila Díaz'],
    ['5350001004', 'Cambió la dirección cuando el mensajero ya estaba en camino.', 'Óscar Gómez'],
    ['34600000005', 'Usó los datos de otra persona para hacer un pedido.', 'Isabel Torres'],
    ['5350001006', 'Rechazó el pedido al recibirlo.', 'Daniela Ríos']
];
function sample(i) {
    const [telefono, motivo, reportado_por] = examples[i] || ['535' + String(i).padStart(7,'0'), 'Pedido sin recoger', 'Agente demo'];
    return {telefono, motivo, reportado_por, tipo: i % 2 ? 'Complicado' : 'Estafador',
        created_at:new Date(Date.UTC(2026,11,23,16) - i*86400000).toISOString()};
}

(async () => {
    const errors = [];
    let data, reads, checks, inserts, fail;
    const f = await startFixture({
        assets: new Set(['radar-riesgos.html']),
        transform(body, file) {
            if (file !== 'js/vendor/supabase-2.57.4.js') return body;
            return Buffer.from(String(body) + `
              ;const makeClient = supabase.createClient;
              supabase.createClient = (...args) => {
                const client = makeClient(...args);
                if (location.pathname !== '/radar-riesgos.html') return client;
                client.channel = () => ({
                  on(kind, params, fn) { window.alertRow = row => fn({new:row});return this; },
                  subscribe(fn) { window.signal = fn; fn('SUBSCRIBED');return this; }
                });
                client.removeChannel = () => {};
                return client;
              };`);
        },
        async route(req,res,url) {
            if (url.pathname !== '/rest/v1/blacklist') return false;
            const send = (body, status=200, headers={}) => {
                res.writeHead(status, {'Content-Type':'application/json',...headers});
                res.end(JSON.stringify(body));
                return true;
            };
            const q = url.searchParams;
            if (req.method === 'POST') {
                let body = '';
                for await (const chunk of req) body += chunk;
                const [row] = JSON.parse(body);
                inserts.push(row);
                const record = {...row,created_at:'2026-12-24T12:00:00.000Z'};
                data.unshift(record);
                return send(record,201);
            }
            if (q.has('telefono')) {
                checks.push(q.get('telefono'));
                return send(data.filter(row => checks.at(-1).includes(row.telefono)).slice(0,1));
            }
            reads++;
            if (fail) return send({message:'simulated'},500);
            const offset = Number(q.get('offset'));
            const rows = data.slice(offset,offset+Number(q.get('limit')));
            return send(rows, 200, {'Content-Range':`${offset}-${offset + rows.length - 1}/${data.length}`});
        }
    });
    const browser = await (process.env.PTH_WEBKIT ? webkit : chromium).launch();
    try {
        if (shots) fs.mkdirSync(shots, {recursive:true});
        for (const width of [1360,390,320,768,940]) {
            data = Array.from({length: 38}, (_,i) => sample(i));
            reads = 0; checks = []; inserts = []; fail = false;
            const actor = f.actors.a;
            actor.nombre = 'Gestora demo';
            actor.parent_id = width === 390 || width === 320 ? f.actors.b.id : null;
            const context = await browser.newContext({viewport:{width,height: width > 1000 ? 920 : 844},
                isMobile:width < 700,hasTouch:width < 700,serviceWorkers:'block',colorScheme:width===320?'dark':'light'});
            const page = await context.newPage();
            page.setDefaultTimeout(4500);
            page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)});
            await context.route('**/*', route => {
                const url = new URL(route.request().url());
                if (url.origin !== f.origin) return route.abort();
                if (/^\/assets\/(fonts|icon-logo)/.test(url.pathname)) return route.fulfill({path:url.pathname.slice(1)});
                return route.continue();
            });
            const snap = async name => {
                await page.evaluate(()=>document.fonts.ready);
                assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
                    [...document.querySelectorAll('dialog[open],#reports li')].every(e=>e.scrollWidth<=e.clientWidth+1)),name+' '+width);
                if(shots) await page.screenshot({path:`${shots}/${name}-${width}.png`,animations:'disabled'});
            };
            const url = f.origin+'/radar-riesgos.html';
            const first = page.locator('#reports li').first();
            const search = page.locator('#risk-search');
            const count = page.locator('#reports li');
            await page.goto(url);
            await page.waitForSelector('#login');
            assert.equal(reads,0);
            await page.evaluate(token=>localStorage.setItem('pth_secure_token',token),f.tokens.a);
            await page.reload();
            await first.waitFor();
            await snap('lista');
            assert.equal(await count.count(),12);
            assert.equal(reads,1);
            await page.click('#forward');
            assert.match(await page.innerText('#total-count'),/13–24/);
            await page.click('#prev');
            await search.fill('\u200e+53 (5000)-1001');
            assert.equal(await count.count(),1);
            await page.click('[data-type=Complicado]');
            await page.waitForSelector('#empty');
            await page.click('#reset');
            await search.fill('oscar');
            assert.equal(await count.count(),1);
            await first.locator('.view').click();
            await page.waitForSelector('#detail[open]');
            const link = async () => new URL(await page.getAttribute('#share-link','href')).searchParams.get('text');
            assert.match(await link(),/5000 1004/);
            assert.ok(!(await link()).includes('dirección'));
            await page.check('#share-reason');
            assert.match(await link(),/dirección/);
            await snap('detalle');
            await page.click('#detail .close');
            await page.click('#export');
            await page.evaluate(()=>Object.defineProperty(navigator, 'canShare', {value:()=>false,configurable:true}));
            const [download] = await Promise.all([page.waitForEvent('download'),page.click('#download-vcf')]);
            const file = fs.readFileSync(await download.path(),'utf8');
            assert.match(file, /TEL;TYPE=CELL:\+5350001004\r\n/);
            assert.equal(file.match(/BEGIN:VCARD/g).length,1);
            assert.ok(!file.includes('NOTE'));
            await search.fill('50001001');
            await page.click('#new-report');
            await page.click('#form-report [type=submit]');
            assert.match(await page.innerText('#form-report .error'),/ya está/);
            await page.fill('#r-tel','55');
            await page.click('#form-report [type=submit]');
            assert.match(await page.innerText('#form-report .error'),/8 dígitos/);
            await page.fill('#r-tel','+53 5000 1400');
            await page.selectOption('#r-tipo','Complicado');
            await page.fill('#r-motivo','No acudió a la entrega acordada.');
            assert.equal(await page.innerText('#form-report .error'),'');
            assert.equal(await page.inputValue('#r-tel'),'50001400');
            assert.ok((await page.locator('#r-pais').boundingBox()).height >= 44);
            await snap('reporte');
            await page.click('#form-report [type=submit]');
            await snap('confirmar');
            assert.equal(inserts.length,0);
            assert.equal(reads,1);
            await page.click('#edit');
            await page.click('#form-report [type=submit]');
            await page.click('#form-report [type=submit]');
            await page.waitForSelector('#report',{state:'hidden'});
            assert.equal(checks[0],'in.(5350001400,50001400)');
            assert.equal(inserts.length,1);
            assert.equal(inserts[0].reportado_por,actor.nombre);
            assert.match(await first.innerText(),/5000 1400/);
            await page.evaluate(row=>window.alertRow(row),{...data[0],created_at:'2026-12-24T12:00:00+00:00'});
            assert.match(await page.innerText('#total-count'),/39 reportes/);
            const added = {...sample(1),telefono:'5350007000',created_at:'2026-12-25T16:00:00Z',motivo:'<b>Solo texto</b>'};
            await page.evaluate(row=>window.alertRow(row),added);
            assert.match(await first.innerText(),/<b>Solo texto/);
            assert.equal(reads,1);
            if (width===1360) {
                fail = true;
                await page.click('#refresh-list');
                await page.waitForSelector('#retry');
                fail = false;
                data = Array.from({length:1002},(_,i)=>sample(i));
                data[1001].motivo='Último caso del lote';
                await page.click('#retry');
                await first.waitFor();
                await search.fill('ultimo caso');
                assert.equal(await count.count(),1);
                assert.equal(reads,4);
                await page.click('#clear');
                await page.selectOption('#order','asc');
                assert.match(await first.innerText(),/Último caso/);
                await page.evaluate(()=>window.signal('CHANNEL_ERROR'));
                assert.equal(await page.innerText('#connection'),'Sin alertas');
                data = [];
                await page.evaluate(()=>window.signal('SUBSCRIBED'));
                await page.waitForSelector('#empty');
                assert.equal(reads,5);
                assert.ok(await page.isDisabled('#export'));
                for (const [prefix, input] of [['1','3055550123'],['34','600000005'],['52','5512345678'],['otro','+573000000000']]) {
                    await page.click('#new-report');
                    await page.selectOption('#r-pais',prefix);
                    await page.fill('#r-tel',input);
                    await page.selectOption('#r-tipo','Estafador');
                    await page.fill('#r-motivo','Ejemplo de prueba');
                    await page.click('#form-report [type=submit]');
                    await page.waitForSelector('#confirmation');
                    assert.equal((await page.innerText('#confirm-phone')).replace(/\s/g,''),prefix==='otro'?input:'+'+prefix+input);
                    await page.click('#report .close');
                }
                assert.equal(inserts.length,1);
            }
            await page.evaluate(()=>window.PTHSecureData.clearSession());
            await page.waitForSelector('#login');
            assert.equal(await count.count(),0);
            if (width === 390 || width === 1360) {
                data = [sample(0)];
                await page.evaluate(({actor,token,until}) => {
                    for (const key of ['pth_intro_vista','pth_entry_logged']) sessionStorage.setItem(key,'true');
                    for (const key of ['info_precios_v1','sl_tutorial_completed_v1','pth_subgestor_onboarding_v1']) localStorage.setItem(key,'true');
                    localStorage.setItem('pth_secure_token',token);
                    localStorage.setItem('pth_secure_token_expires_at',String(until));
                    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
                },{actor,token:f.tokens.a,until:f.until});
                await page.goto(f.origin+'/');
                await page.locator('.qo-card').first().waitFor();
                await page.click('#qo-more');
                const [radar] = await Promise.all([
                    page.waitForEvent('popup'),
                    page.click('#qo-sheet [data-target=btn-radar-riesgos]')
                ]);
                await radar.waitForSelector('#reports li',{timeout:5000});
                assert.equal(radar.url(),url);
                await Promise.all([radar.waitForEvent('close',{timeout:5000}),radar.click('#close-radar')]);
                assert.equal(await page.evaluate(()=>cart.length),0);
                assert.equal(f.f.writes,0);
            }
            assert.deepEqual(errors,[]);
            await context.close();
            console.log('PASS Radar',width,actor.parent_id?'subgestor':'gestor');
        }
    } finally {
        await browser.close();
        await f.close();
    }
})().catch(error=>{console.error(error);process.exitCode=1;});
