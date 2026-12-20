// Run from project root with Playwright and @electric-sql/pglite installed.
const { chromium } = require('playwright');
const { PGlite } = require('@electric-sql/pglite');
const fs = require('node:fs'),
    assert = require('node:assert/strict');
(async () => {
    const db = new PGlite();
    const browser = await chromium.launch({ executablePath:process.env.PTH_CHROMIUM||undefined });
    try {
        await db.exec(`create role anon;create role authenticated;
create table gestores(id uuid primary key,nombre text,password text,estado text,jefe_id text);
create table pedidos(id uuid,gestor text,fecha timestamptz,comision_total numeric,telefono text,estado text,subgestor_nombre text,fecha_entrega timestamptz,comision_subgestor numeric);
create table pedidos_subgestores(id uuid,subgestor_id uuid,created_at timestamptz,comision_subgestor numeric,telefono text,estado text);
create function es_admin_boveda(uuid,text) returns boolean language sql as 'select false';
insert into gestores values('00000000-0000-0000-0000-000000000001','Ana','test','activo',null);
alter table gestores add column activo boolean default true;
create table pth_secure_sessions as select id gestor_id,now()+interval '1 day' expires_at,encode(sha256(convert_to('test','UTF8')),'hex') token_hash,encode(sha256(convert_to(password,'UTF8')),'hex') credential_hash from gestores;`);
        await db.exec(
            fs.readFileSync('supabase/seguimientos-clientes.sql', 'utf8').replace(/create extension.*;/, ''),
        );
        await db.exec(fs.readFileSync('supabase/opportunities-v2.sql', 'utf8'));
        await db.exec(`create schema private;
create table private.shop_sets(id uuid primary key,owner uuid,kind text,created timestamptz default now(),items jsonb,title text);
create table private.shop_follow(offer uuid primary key references private.shop_sets(id) on delete cascade,due date not null);`);
        await db.exec(fs.readFileSync('supabase/migrations/20261220145000_opportunities_agenda.sql','utf8'));
        const uid = '00000000-0000-0000-0000-000000000001';
        const call = async (args = {}) =>
            (
                await db.query('select pth_opportunities($1,$2,$3,$4,$5) result', [
                    args.p_id || uid,
                    args.p_token || 'test',
                    args.p_rows ? JSON.stringify(args.p_rows) : null,
                    args.p_after || null,
                    args.p_open || false,
                ])
            ).rows[0].result;
        const delta=async (args={})=>(await db.query('select pth_op_delta($1,$2,$3,$4) result',[args.p_id||uid,args.p_token||'test',args.p_cursor||'0',args.p_more||false])).rows[0].result;
        await assert.rejects(delta({p_token:'bad'}),/invalid session/);
        await assert.rejects(delta({p_id:crypto.randomUUID()}),/invalid session/);
        await assert.rejects(call({ p_token: 'bad' }), /invalid session/);
        await assert.rejects(db.query("select * from pth_op_admin($1,'bad')", [uid]), /unauthorized/);
        const row = {
            id: crypto.randomUUID(),
            cliente: 'Lola',
            telefono: '55555555',
            estado: 'interesado',
            producto: 'Cafetera',
            proximo_contacto: '2020-01-01',
            updated_at: '2020-01-01',
        };
        await call({ p_rows: [row] });
        await assert.rejects(call({ p_rows: [{ ...row, cliente: 'Otro' }] }), /revision conflict/);
        const snapshot=await delta();
        assert.equal(snapshot.rows.length,1);
        assert.deepEqual((await delta({p_cursor:snapshot.cursor})).rows,[]);
        const other=crypto.randomUUID();
        await db.query("insert into gestores values ($1,'Celia','test','activo',null,true)",[other]);
        await db.query("insert into pth_secure_sessions select $1,expires_at,token_hash,credential_hash from pth_secure_sessions where gestor_id=$2",[other,uid]);
        assert.deepEqual((await delta({p_id:other})).rows,[]);
        const offer=crypto.randomUUID();
        await db.query("insert into private.shop_sets(id,owner,kind,items,title) values ($1,$2,'quote','[]','Oferta')",[offer,uid]);
        const quotes=(await delta()).quotes;
        assert.equal(quotes[0].id,offer);
        assert.equal(quotes[0].due,(await db.query("select ((now() at time zone 'America/Havana')::date+1)::text tomorrow")).rows[0].tomorrow);
        assert.deepEqual((await delta({p_id:other})).quotes,[]);
        await db.query("delete from private.shop_sets where id=$1",[offer]);
        assert.deepEqual((await delta()).quotes,[]);
        const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
        page.setDefaultTimeout(3000);
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.route('https://test.invalid/', (r) =>
            r.fulfill({
                contentType: 'text/html',
                body: '<meta name="viewport" content="width=device-width"><button id="btn-magic-studio">Studio</button>',
            }),
        );
        await page.goto('https://test.invalid/');
        await page.exposeFunction('runRpc', async (name,args) => ({data:await (name==='pth_op_delta'?delta:call)(args)}));
        await page.evaluate((id) => {
            localStorage.pth_session = JSON.stringify({ name: 'Ana', data: { id, password: 'test' } });
            window.PTHSecureData={token:()=> 'test'}; window.supabaseClient = { rpc: (n,a) => runRpc(n,a) };
            window.productosRaw = [{ nombre: 'Cafetera', disponible: 'SI', precio: 50, comision: 4 }];
            window.isProductCurrentlyAvailable = (p) => p.disponible === 'SI';
            window.getPermanentProductUrl = () => location.href;
            window.getAgentPhone = () => '5355555555';
            window.open = (url) => (window.link = url);
        }, uid);
        await page.addStyleTag({ path: 'css/client-followup.css' });
        await page.addScriptTag({ path: 'js/client-followup.js' });
        const click = (a) =>
            page
                .locator('[data-action="' + a + '"]:visible')
                .first()
                .click();
        await page.click('#btn-client-followup');
        await page.waitForSelector('.pth-followup-card');
        // The form must prepare the message for the edited number, never the previous one.
        await click('actions');
        await click('edit');
        await page.fill('input[name=telefono]','55555556');
        await click('whatsapp-form');
        await click('send');
        assert.match(await page.evaluate(() => window.link), /wa.me\/5355555556/);
        await page.click('[data-value=cancelar]');
        await page.evaluate(()=>PTHFollowups.sync());
        await page.context().setOffline(true);
        await click('actions');
        await click('edit');
        await page.fill('input[name=telefono]','55555555');
        await page.click('form.pth-followup-form [type=submit]');
        assert.equal((await call()).rows[0].telefono,'55555556');
        await page.context().setOffline(false);
        await page.evaluate(()=>PTHFollowups.sync());
        assert.equal((await call()).rows[0].telefono,'55555555');
        await click('guide');
        await click('send');
        assert.match(await page.evaluate(() => window.link), /wa.me\/5355555555/);
        assert.equal((await call()).summary.contacts, 0);
        await page.click('[data-value=cancelar]');
        assert.equal((await call()).summary.contacts, 0);
        await click('send');
        await page.click('[data-value=interesado]');
        await page.evaluate(() => PTHFollowups.sync());
        assert.equal((await call()).summary.contacts, 1);
        await page.click('[data-filter=proximos]');
        await click('whatsapp');
        await click('send');
        await page.click('[data-value=cita]');
        await page.fill('input[type=datetime-local]', '2035-01-01T10:00');
        await click('date');
        await page.evaluate(() => PTHFollowups.sync());
        assert.equal((await call()).rows[0].stage, 'cita');
        await page.evaluate(() =>
            PTHFollowups.scheduleProtectedCustomer({ telefono: '+53 55555555', cliente: 'Lola' }),
        );
        assert.equal((await call()).rows.length, 1);
        await click('whatsapp');
        await click('send');
        await page.locator('dialog.sheet details summary').click();
        page.once('dialog', (d) => d.accept());
        await page.click('[data-value=excluir]');
        await page.evaluate(() => PTHFollowups.sync());
        assert.equal((await call()).rows[0].optout, true);
        await page.click('[data-filter=cerrados]');
        assert.equal(await page.locator('[data-action=whatsapp]').count(), 0);
        await page.evaluate(() =>
            PTHFollowups.importProtectedCustomers(
                Array.from({ length: 210 }, (_, i) => ({
                    telefono: String(50000000 + i),
                    cliente: 'Cliente ' + i,
                })),
            ),
        );
        await page.click('[data-filter=proximos]');
        assert.equal(await page.locator('.pth-followup-card').count(), 20);
        await click('load');
        assert.equal(await page.locator('.pth-followup-card').count(), 40);
        await page.fill('.search input','Cliente 209');
        assert.equal(await page.locator('.pth-followup-card').count(),1);
        await page.fill('.search input','50000209');
        assert.equal(await page.locator('.pth-followup-card').count(),1);
        await click('clear');
        await page.locator('header [aria-label="Cerrar agenda"]').click();
        assert.equal(await page.locator('.pth-followup-card').count(),0);
        await page.evaluate(()=>PTHFollowups.sync());
        assert.equal(await page.locator('.pth-followup-card').count(),0);
        const sale = crypto.randomUUID();
        const lead = { ...row, id: crypto.randomUUID(), telefono: '51234567', history: [{ key: 'enviado' }] };
        await call({ p_rows: [lead] });
        await db.query(
            "insert into pedidos(id,gestor,telefono,fecha,estado,comision_total) values($1,'Ana','+5351234567',now(),'Entregado',8)",
            [sale],
        );
        await call({ p_rows: [{ ...lead, rev: 1, sale, estado: 'vendido' }] });
        assert.equal((await call()).summary.commission, 8);
        await db.query("update pedidos set estado='Cancelado'");
        assert.equal((await call()).summary.commission, 0);
        let latest=await delta();
        assert.equal(latest.rows.length,200);
        assert.equal(latest.more,true);
        while(latest.more)latest=await delta({p_cursor:latest.cursor,p_more:true});
        assert.ok(latest.rows.some(entry=>entry.id===lead.id&&entry.rev===2));
        await db.query('delete from public.pth_op_cards where id=$1',[lead.id]);
        const deletion=await delta({p_cursor:latest.cursor});
        assert.deepEqual(deletion.removed,[lead.id]);
        assert.deepEqual(deletion.rows,[]);
        assert.equal((await db.query("select has_table_privilege('anon','private.op_agenda_changes','select') can_read")).rows[0].can_read,false);
        await db.exec(
            "create or replace function es_admin_boveda(uuid,text) returns boolean language sql as 'select true'",
        );
        await page.evaluate(() => {
            document.body.insertAdjacentHTML(
                'beforeend',
                '<button id="op-report"></button><div id="op-data"></div>',
            );
            window.session = JSON.parse(localStorage.pth_session);
            window.supabaseClient = { rpc: () => getReport() };
        });
        await page.exposeFunction('getReport', async () => ({
            data: (await db.query("select * from pth_op_admin($1,'test')", [uid])).rows,
        }));
        await page.addScriptTag({ path: 'js/opportunities-admin.js' });
        await page.evaluate(() => document.getElementById('op-report').click());
        await page.waitForSelector('#op-data table');
        assert.match(await page.innerText('#op-data'), /Ana/);
        assert.deepEqual(errors, []);
        console.log('OK · permisos, conflictos, WhatsApp, citas, exclusiones, paginación y 210 clientes');
    } finally {
        await browser.close();
        await db.close();
    }
})().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
});
