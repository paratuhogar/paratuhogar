const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const {tab}=require('../scripts/academy-videos.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
 const f=await startFixture(),output=process.env.PTH_ACADEMY_SHOTS;
 try{
  for(const id of ['studio','servicios','admin']){
   const page=await tab(browser,f,id);
   const dialog=page.locator('#pth-academy');
   page.setDefaultTimeout(5000);
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   if(id==='admin'){
    await page.click('#qo-help');await dialog.locator('.exercise').waitFor();
    await dialog.locator('[data-action=home]').click();
    await dialog.locator('[data-action=progress]').click();
    const [download]=await Promise.all([page.waitForEvent('download'),dialog.locator('[data-action=export]').click()]);
    const bytes=fs.readFileSync(await download.path());
    assert.doesNotMatch(bytes.toString(),/PRIVATE_|telefono|535000|password|token/);
    await dialog.locator('[data-action=exit]').click();
    await page.evaluate(()=>{
     document.querySelector('#sec-admin-master').classList.remove('hidden');
     document.querySelector('#cnt-aprobaciones').classList.remove('hidden');
     window.PTHWorkView.isAdminView=()=>true;
     document.querySelector('#admin-academy').click();
    });
    const panel=page.locator('#academy-reports');
    await panel.locator('input').setInputFiles({name:'avance.json',mimeType:'application/json',buffer:bytes});
    await panel.locator('summary').waitFor();
    assert.match(await panel.locator('summary').innerText(),/0 de 22/);
    await panel.locator('summary').click();
    if(output)await page.screenshot({path:output+'/Administracion.png'});
    await page.evaluate(()=>window.dispatchEvent(new Event('pth:session-changed')));
    await panel.waitFor({state:'detached'});
   }else{
    await page.locator(id==='studio'?'.ms-top .ms-academy':'#account [aria-label="Ayuda de servicios"]').click();
    await dialog.locator('[data-action=show]').waitFor();
    assert.equal(await dialog.locator('[data-video]').count(),id==='studio'?1:2);
    await dialog.locator('[data-action=show]').click();await dialog.locator('.ring').waitFor();
    await dialog.locator('.tip [data-action=next]').click();await dialog.locator('.ring').waitFor();
    if(output)await page.screenshot({path:output+'/Guia-'+id+'.png'});
    await dialog.locator('[data-action=exit]').click();
   }
   console.log('PASS',id);assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser.close();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
