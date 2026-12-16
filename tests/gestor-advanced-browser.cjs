const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html').replace(/<script\b[^>]*>[^]*?<\/script>/gi, '');
const source = read('js/storefront.js');
const handlers = ['prepareGestorDashboardLayout', 'toggleGestorAdvanced', 'requestCommissionSettlement',
    'closeCommissionRequestModal', 'resetCommissionRequestForm', 'gestorSafeText']
    .map(name => source.match(new RegExp('function ' + name + '\\([^]*?\\n}'))[0]).join('\n');

test('advanced analysis and commission requests open independently on mobile and desktop', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    for (const width of [390, 1280]) {
        const page = await browser.newPage({ viewport: { width, height: 850 } });
        await page.route('**/*', route => route.abort());
        await page.setContent(html);
        await page.addStyleTag({ content: read('css/tailwind.min.css') });
        await page.addScriptTag({ content: handlers + `
            let commissionSelectedOrderIds, commissionPayoutDetailsLoaded = true;
            const getCommissionCenterData = () => ({pendingTotal: 20, pending: [{id: 'test'}]});
            const isPayoutRequestWindowOpen = () => true;
            const getCommissionOrderReference = () => 'Prueba';
            const getOrderCommission = () => 20;
            const dashboard = document.getElementById('sec-dashboard');
            document.body.replaceChildren(dashboard);
            dashboard.classList.remove('hidden');
            prepareGestorDashboardLayout();
        ` });
        const modal = page.locator('#commission-request-modal');
        const orders = page.locator('#list-mis-pedidos');
        const arrow = page.locator('#gestor-advanced-icon');
        assert.equal(await modal.isVisible(), false);
        for (const open of [true, false, true]) {
            await arrow.click({timeout: 3000});
            assert.equal(await modal.isVisible(), false, 'analysis opened payout form at width ' + width);
            assert.equal(await orders.evaluate(el => !el.closest('.gestor-legacy-block').classList.contains('hidden')), open);
        }
        await page.locator('#sub-dash-comisiones').evaluate(el => el.classList.remove('hidden'));
        await page.locator('#commission-request-button').click({timeout: 3000});
        assert.equal(await modal.isVisible(), true);
        assert.equal(await page.locator('#commission-modal-available').textContent(), '$20.00');
        await modal.locator('[onclick="closeCommissionRequestModal()"]').click({timeout: 3000});
        assert.equal(await modal.isVisible(), false);
        await page.close();
    }
});
