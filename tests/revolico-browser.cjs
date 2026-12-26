const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('index.html','utf8');
const js = fs.readFileSync('js/storefront.js','utf8');
const functions = ['normalizeCommercialPhone','parseCommercialNumber','isProductCurrentlyAvailable','getProductForQuickAction','revolicoFields','openRevolico']
    .map(name => js.match(new RegExp('function '+name+'\\([^]*?\\n}'))[0]).join('\n');

(async () => {
    const browser = await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {});
    try {
        const page = await browser.newPage({viewport:{width:360,height:640}});
        await page.setContent(html.match(/<dialog id="revolico-ad"[^]*?<\/dialog>/)[0]);
        await page.addScriptTag({content: functions + `
            const product = {nombre:'TV 42"', precio:'120,50', disponible:'SI', comision:25};
            const productosRaw = [product];
            window.currentUserData = {telefono:'51234567'};
            window.PTHAffiliate = {current:()=>currentUserData, publicName:()=> 'Ana'};
            function isGestorCatalogMode(){return true}
            window.copies = [];
            Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>copies.push(t)}});
            openRevolico(product.nombre);
        `});
        const buttons = page.locator('button[type=button]');
        for(let i=0;i<3;i++) await buttons.nth(i).click();
        const copies = await page.evaluate(()=>window.copies);
        assert.deepEqual(copies.slice(0,2),['TV 42"','120.5']);
        assert.match(copies[2],/Disponible.*[^]*Ana · WhatsApp \+5351234567/);
        assert.doesNotMatch(copies[2],/25|comisi/i);
        await page.evaluate(()=>product.precio=140);
        await buttons.nth(1).click();
        assert.equal(await page.evaluate(()=>copies.length),3);
        await buttons.nth(1).click();
        assert.equal(await page.evaluate(()=>copies.at(-1)),'140');
        await page.evaluate(()=>navigator.clipboard.writeText=()=>Promise.reject());
        await buttons.first().click();
        assert.match(await page.locator('[role=status]').innerText(),/manualmente/);
        await page.evaluate(()=>product.disponible='NO');
        await buttons.first().click();
        assert.equal(await page.locator('dialog').isVisible(),false);
        await page.evaluate(()=>{product.disponible='SI';currentUserData.telefono='';openRevolico(product.nombre)});
        assert.equal(await page.locator('dialog').isVisible(),false);
    } finally { await browser.close(); }
})();
