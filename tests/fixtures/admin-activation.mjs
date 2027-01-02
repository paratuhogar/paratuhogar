// The storefront, secure client and Edge handler are real. Only the rows are synthetic.
import { sessionFixture } from './session-infrastructure.mjs';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export async function activationPage(browser, options = {}, account = {}) {
    const f = await sessionFixture();
    const { gestores } = f.rows;
    Object.assign(gestores[0], { rol: 'admin', nombre: 'Administración', telefono: '50000000', parent_id: null, ...account });
    f.rows.pth_secure_sessions[0].gestor_id = gestores[0].id;
    Object.assign(gestores[1], { nombre: 'Mario Pérez', telefono: '50000001', parent_id: null, activo: true });
    const seller = (id, nombre, telefono, estado, parent_id = null, activo = true) =>
        ({id, nombre, telefono, rol:'gestor', estado, parent_id, activo, password:'demo-' + id, created_at:'2026-12-01T16:00:00Z'});
    gestores.push(
        seller('child', 'Ana López', '50000002', 'pendiente_subgestor', 'parent', false),
        seller('blocked', 'Ana García', '+53 5000 0003', 'bloqueado', null, false),
        seller('pending', 'Diego Díaz', '50000004', 'pendiente'),
        seller('former', 'Marta Silva', '50000005', 'ausente_definitivo'),
        seller('disabled', 'Elena Suárez', '50000006', 'activo', null, false)
    );
    const page = await browser.newPage({serviceWorkers:'block', locale:'es-ES', ...options});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    const origin = 'http://127.0.0.1:8080';
    await page.addInitScript(token => localStorage.setItem('pth_secure_token',token), f.token);
    await page.routeWebSocket('**/*', () => {});
    await page.route('**/*', async route => {
        const request = route.request(), {origin:host, pathname} = new URL(request.url());
        const headers = {'Access-Control-Allow-Origin':origin};
        if (pathname === '/functions/v1/secure-data') {
            const body = request.postDataJSON();
            if (body.action === 'query' && body.table === 'gestores' || body.action === 'session') {
                const response = await f.request(body, request.headers().authorization?.slice(7) || null);
                return route.fulfill({status:response.status, headers, json:response});
            }
            return route.fulfill({headers, json:{data:[],error:null}});
        }
        if (pathname.startsWith('/rest/v1/')) return route.fulfill({headers,json:[]});
        if (host !== origin) return route.abort();
        const path = fileURLToPath(new URL('../..' + (pathname === '/' ? '/index.html' : pathname), import.meta.url));
        return existsSync(path) ? route.fulfill({path}) : route.abort();
    });
    await page.goto(origin);
    await page.locator('#tab-activacion').waitFor();
    await page.waitForFunction(() => document.getElementById('admin-pending-count').textContent === '1');
    return { ...f, page, errors, find: id => gestores.find(row => row.id === id) };
}
