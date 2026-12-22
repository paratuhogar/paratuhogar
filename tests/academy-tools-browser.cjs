const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const {tab,captureRect}=require('../scripts/academy-videos.cjs');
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
    if(id==='servicios'){
     await page.click('#directory');
     await page.click('dialog [data-group=climate][data-job=install]');
     await page.locator('#create').evaluate(form=>form.reportValidity());
    }else{
     await page.locator('[data-ms=cloud]').evaluate(el=>{el.textContent='Sin conexión';el.dataset.state='error'});
    }
    await page.click('[data-guide-tip='+id+']');
    await dialog.locator('.exercise').waitFor();
    assert.equal(await dialog.locator('.steps [aria-current=step]').innerText(),id==='servicios'?'4':'3');
    await dialog.locator('header .back').click();
    await dialog.waitFor({state:'detached'});
    if(id==='servicios')assert.ok(await page.isVisible('#create'));
   }
   console.log('PASS',id);assert.deepEqual(errors,[]);await page.close();
  }
  // Linux can size a native input a few pixels wider. An offset viewport must still
  // point to the centre of the visible frame, not to the layout viewport.
  const team=await tab(browser,f,'equipo');
  await team.addStyleTag({content:'body::after{display:block;content:"";width:399px;height:1px}'});
  const summary=team.locator('#tour-recruitment-box details summary');
  await summary.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await team.waitForFunction(()=>visualViewport.offsetTop>0,null,{timeout:3000});
  const [,y,,h]=await summary.evaluate(captureRect);
  assert.ok(Math.abs(y+h/2-367)<=1);
  await team.close();
  console.log('PASS coordenadas con desplazamiento del área visible');
  // A selection of two eligible rows is only used in the preview. The real selection stays empty.
  for(const p of f.f.rows.productos)p.categoria='HOGAR';
  const page=await tab(browser,f,'comparar'),a=page.locator('#pth-academy');
  await page.waitForSelector('#qc-tray',{state:'attached'});
  await page.click('#qo-more');await page.click('[data-academy-open]');
  await a.locator('#guides [data-guide=comparar]').click();
  await a.locator('.steps [data-step="2"]').click();
  await a.locator('[data-action=show]').click();
  await a.locator('.ring').waitFor();
  await page.waitForSelector('#qc-tray:not([hidden]) [data-c=show]');
  await a.locator('.ring').click();
  await page.waitForSelector('#qc-dialog[open][inert] [data-c=prepare]');
  await a.locator('.ring').waitFor();
  if(output)await page.screenshot({path:output+'/Comparacion.png'});
  await a.locator('[data-action=exit]').click();
  assert.equal(await page.locator('#qc-dialog[open],#qc-tray:not([hidden]),.qc-picked').count(),0);
  await page.evaluate(()=>showSection('dashboard'));await page.click('#dp-store');
  await page.click('.sh [data-do=tab-offers]');
  await page.fill('.sh [name=title]','Prueba sin enviar');
  await page.click('.sh form .primary');
  await page.click('.sh [data-guide-tip=cotizar]');
  await a.locator('.exercise').waitFor();
  assert.equal(await a.locator('.exercise h2').innerText(),'Selecciona equipos');
  await a.locator('[data-action=show]').click();await a.locator('.ring').waitFor();
  if(output)await page.screenshot({path:output+'/Ayuda-cotizacion.png'});
  await a.locator('[data-action=exit]').click();
  assert.equal(await page.inputValue('.sh [name=title]'),'Prueba sin enviar');
  assert.equal(f.f.writes,0);
  console.log('PASS comparación, ayuda contextual y conservación del borrador');
  await page.close();
 }finally{await browser.close();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
