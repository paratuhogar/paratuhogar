import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium, webkit} from 'playwright';
import {activationPage} from './fixtures/admin-activation.mjs';

let browser;
before(async () => { browser = await (process.env.PTH_BROWSER === 'webkit' ? webkit : chromium).launch(); });
after(async () => browser?.close());

async function setup(t, width = 390) {
    const f = await activationPage(browser, {viewport:{width, height:820}, isMobile:width < 600, hasTouch:width < 600});
    const {page} = f;
    t.after(async () => { await page.close(); assert.deepEqual(f.errors, []); });
    async function open() {
        await page.click('#tab-activacion');
        await page.waitForFunction(() => document.querySelector('#activation-search').oninput !== null);
    }
    const list = page.locator('#activation-results');
    const search = page.locator('#activation-search');
    const save = page.locator('#activation-save');
    const status = page.locator('#activation-status');
    const updates = () => f.state.requests.filter(r => r.op === 'update');
    return {...f, open, list, search, save, status, updates};
}

for (const width of [360,1280]) test('activate one subgestor, keeping the team and confirming login at ' + width, async t => {
    const {page, open, list, search, save, status, updates, request, find} = await setup(t, width);
    if (width === 1280) await page.evaluate(() => document.documentElement.classList.add('dark'));
    const account = find('child');
    const login = () => request({action:'login', username:account.telefono, password:account.password}, null);
    assert.equal((await login()).status,401);
    await open();
    assert.equal(await list.innerText(),'');
    await search.fill('ana');
    assert.equal(await list.locator('li').count(),2);
    assert.match(await list.innerText(),/Equipo de Mario Pérez/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector('#activation-title').getBoundingClientRect().top > document.querySelector('header').getBoundingClientRect().bottom), true);
    await search.fill('LOPEZ');
    const select = list.getByRole('button',{name:/Activar a Ana López/});
    await select.click();
    assert.match(await page.getByRole('dialog').innerText(),/50000002[\s\S]+Mario Pérez/);
    await page.click('#activation-cancel');
    assert.equal(updates().length,0);
    await search.fill('+53 5000-0002');
    await select.click();
    await save.evaluate(button => { button.click(); button.click(); });
    await status.getByText('Cuenta activa · Ana López').waitFor();
    assert.equal(updates().length,1);
    assert.deepEqual(updates()[0].values,{estado:'activo',activo:true});
    assert.equal(account.parent_id,'parent');
    assert.equal(find('blocked').estado,'bloqueado');
    assert.equal(await list.locator('button').count(),0);
    const result = await login();
    assert.equal(result.data.profile.id,'child');
    assert.equal(result.data.profile.parent_id,'parent');
    assert.equal(result.data.profile.parent_nombre,'Mario Pérez');
    assert.equal(await page.locator('#admin-pending-count').innerText(),'1');
    assert.equal(await page.locator('#list-admin-activos').getByText('Ana López').count(),0);
    await page.click('#tab-logistica');
    assert.equal(await search.inputValue(),'');
    assert.equal(await list.textContent(),'');
    await open();
    await search.fill('Ana López');
    assert.match(await list.innerText(),/Cuenta activa/);
});

test('reactivates blocked, absent and disabled sellers, excluding staff and preserving other fields',async t => {
    const {open, list, search, save, status, updates, find, page} = await setup(t);
    find('blocked').nombre = 'Ana <img src=x> García';
    await open();
    await search.fill('Administración');
    assert.equal(await list.locator('li').count(),0);
    for (const id of ['blocked','former','disabled']) {
        const previous = {...find(id)};
        await search.fill(id === 'blocked' ? '50000003' : previous.nombre);
        assert.equal(await list.locator('img').count(),0);
        await list.getByRole('button',{name:/Reactivar/}).click();
        await save.click();
        await status.getByText('Cuenta activa · ' + previous.nombre).waitFor();
        assert.deepEqual(find(id), {...previous,estado:'activo',activo:true});
    }
    await page.waitForFunction(() => document.getElementById('list-admin-activos').textContent.includes('Elena Suárez'));
    assert.equal(await page.locator('#list-admin-activos img').count(),0);
    assert.equal(updates().length,3);
});

test('pending applications use the same dialog and leave the queue only on success', async t => {
    const {page, save, updates, find} = await setup(t);
    page.on('dialog', d => d.accept());
    await page.click('#tab-aprobaciones');
    const approve = page.locator('#list-admin-aprobaciones').getByRole('button',{name:'Activar',exact:true});
    await approve.click();
    await save.click();
    await page.waitForFunction(() => document.getElementById('admin-pending-count').textContent === '0');
    assert.equal(find('pending').estado,'activo');
    assert.equal(updates().length,1);
    assert.match(await page.locator('#list-admin-activos').innerText(),/Diego Díaz/i);
});

test('blocked principal, changed team and server failure never yield false success', async t => {
    const {page, open, search, list, save, status, updates, find} = await setup(t);
    await open();
    await search.fill('Ana López');
    const activate = list.locator('button');
    await activate.click();
    find('parent').activo = false;
    await save.click();
    await status.getByText(/principal ya no está disponible/).waitFor();
    assert.equal(updates().length,0);
    await page.click('#activation-refresh');
    await list.getByText(/debe estar activo/).waitFor();
    assert.equal(await activate.count(),0);
    find('parent').activo = true;
    await page.click('#activation-refresh');
    await activate.click();
    find('child').parent_id = 'owner';
    await save.click();
    await status.getByText(/cuenta cambió/).waitFor();
    assert.equal(find('child').estado,'pendiente_subgestor');
    assert.equal(find('child').parent_id,'owner');
    await page.click('#activation-refresh');
    await activate.click();
    await page.route('**/functions/v1/secure-data', route => route.request().postDataJSON().op === 'update' ? route.abort() : route.fallback());
    await save.click();
    await status.getByText(/No se pudo confirmar/).waitFor();
    assert.equal(find('child').estado,'pendiente_subgestor');
    await page.click('#activation-refresh');
    await activate.waitFor();
    assert.equal(updates().length,1);
});

test('the search reaches later pages, handles homonyms and clears private results on logout', async t => {
    const {page, open, search, list, rows, find, updates} = await setup(t);
    rows.gestores.push(...Array.from({length:1000},(_,i)=>({...find('parent'),id:'x'+i})),
        {...find('child'),id:'extra',telefono:'50000007'});
    await open();
    await search.fill('Ana López');
    assert.equal(await list.locator('li').count(),2);
    await list.getByRole('button',{name:/50000007/}).click();
    await page.evaluate(() => PTHSecureData.clearSession());
    assert.equal(await page.locator('#activation-confirm').isVisible(),false);
    assert.equal(await page.locator('#activation-details').textContent(),'');
    assert.equal(await search.inputValue(),'');
    assert.equal(await list.textContent(),'');
    assert.equal(updates().length,0);
});

test('a non-admin session cannot use the activation write, including a parent of the selected subgestor',async t => {
    const {open,find,search,list,save,status,updates,request} = await setup(t);
    await open();
    await search.fill('Ana López');
    await list.locator('button').click();
    await save.click();
    await status.getByText(/Cuenta activa/).waitFor();
    const write = updates()[0];
    find('child').estado = 'pendiente_subgestor';
    find('child').activo = false;
    const session = await request({action:'login',username:find('parent').telefono,password:find('parent').password},null);
    for (const token of [null,session.data.token]) {
        const result = await request(write,token);
        assert.ok(result.error);
        assert.equal(find('child').activo,false);
    }
});
