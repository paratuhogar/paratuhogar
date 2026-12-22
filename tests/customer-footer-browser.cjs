// Actual client code. The local fixture cannot open WhatsApp or submit a live order.
const {chromium,webkit}=require('playwright');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const output=process.env.PTH_FOOTER_OUTPUT;
(async()=>{
  const fixture=await startFixture(), ref=randomUUID();
  fixture.f.rows.gestores.push({...fixture.actors.a,id:ref,nombre:'Marcel',nombre_publico:'Marcel Montano',telefono:'5350000023'});
  for(let i=0;i<12;i++)fixture.f.rows.productos.push({...fixture.f.rows.productos[0],id:randomUUID(),nombre:'Equipo '+i});
  const browser=await (process.env.PTH_WEBKIT?webkit:chromium).launch();
  try {
    for (const [width,mode] of [[1280,'light'],[390,'light'],[320,'dark'],[768,'light'],[1440,'dark']]){
      const c=await browser.newContext({colorScheme:mode,viewport:{width,height:820},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block'});
      const page=await c.newPage(),errors=[];
      let rankings=0;
      const [first,second]=fixture.f.rows.productos.slice(-2);
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(6000);
      const review={id:'test',producto_nombre:'2 × Panel Solar SUN 630 W',producto_imagen_url:'panel_sun630W.jpg',
        fecha_entrega:'2026-06-18',comentario:'Muy complacida con la atención. Los equipos llegaron muy bien y los mensajeros fueron súper atentos, serviciales y educados.',
        mostrar_municipio:false,municipio:'MUNICIPIO_PRIVADO',foto_autorizada:false,foto_url:'privada.jpg'};
      await c.route('**/*',r=>{
        const url=new URL(r.request().url()),file=url.pathname.slice(1);
        if(url.origin!==fixture.origin)return r.abort();
        if(file==='rest/v1/rpc/pth_catalog_popularity'){
          rankings++;
          if(width===320)return r.fulfill({status:403,json:{message:'offline'}});
          return r.fulfill({json:[{id:first.id,vistas:2,ventas:1},{id:second.id,vistas:1,ventas:2}]});
        }
        if(file==='rest/v1/opiniones_verificadas'){
          assert.equal(url.searchParams.get('aprobada'),'eq.true');
          assert.equal(url.searchParams.get('consentimiento_publicacion'),'eq.true');
          return r.fulfill({json:width===768?[]:width===320?[review,{...review,comentario:'<em>Prueba 2</em>',valoracion_atencion:4}]:[review]});
        }
        if(/^(assets\/(fonts\/|services\/|home-hero|icon-logo)|img_productos\/optimized\/)/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});
        return r.continue();
      });
      await page.addInitScript(()=>{window.open=url=>{window.opened=url;return null;};});
      await page.goto(fixture.origin+'/?ref='+ref+'&contact=5350000023');
      await page.waitForFunction(()=>window.PTHShop?.ready && document.querySelector('#pth-inquiry-person').innerText.includes('Marcel'));
      const help=page.locator('.pth-advice'), footer=page.locator('#pth-store-footer'), form=page.locator('#pth-inquiry');
      await help.scrollIntoViewIfNeeded();
      await page.waitForSelector('#sf-advisor',{state:'hidden'});
      if(width===768)await page.getByText('Preparando opiniones verificadas').waitFor();
      else {
        await page.locator('.pth-customer-quote').waitFor();
        assert.doesNotMatch(await help.innerHTML(),/MUNICIPIO_PRIVADO|privada\.jpg/);
        assert.equal(await page.isVisible('#pth-review-nav'),width===320);
        if(width===320){
          await page.click('[aria-label="Opinión siguiente"]');
          assert.match(await help.innerText(),/<em>Prueba 2<\/em>/);
          await page.click('[aria-label="Opinión anterior"]');
        }
      }
      const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
      assert.ok(await fits(),'must fit '+width);
      if(output){
        await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#sf-services img,.pth-bought img')].map(i=>i.decode().catch(()=>{})))});
        await page.waitForTimeout(260);
        const snap=async(name,loc)=>loc.screenshot({path:path.join(output,name+'-'+width+'.png'),animations:'disabled'});
        await snap('Pie',footer);
        await snap('Consulta',help);
        await snap('Pasos',page.locator('.pth-steps'));
        if(width===1280) {
          const html=await page.evaluate(()=>['#sf-services','.pth-advice','.pth-steps','#pth-store-footer','#buy-guide','#modal-garantia'].map(s=>document.querySelector(s).outerHTML));
          fs.writeFileSync(path.join(output,'blocks.json'),JSON.stringify(html));
        }
      }
      await form.locator('input').fill('   ');
      await form.locator('button').click();
      assert.equal(await page.isVisible('#sf-dialog'),false);
      await form.locator('input').fill('una lavadora de 9 kg');
      await form.locator('button').click();
      await page.waitForSelector('#sf-dialog[open]');
      assert.equal(await page.evaluate(()=>window.opened),undefined);
      assert.match(await page.inputValue('#sf-message'),/lavadora de 9 kg/);
      await page.click('[data-question="1"]');
      assert.match(await page.inputValue('#sf-message'),/lavadora de 9 kg.*envío/);
      await page.fill('#sf-message','Consulta editada & prueba');
      await page.click('#sf-dialog [value="open"]');
      await page.waitForFunction(()=>window.opened);
      const url=new URL(await page.evaluate(()=>window.opened));
      assert.ok(url.pathname==='/5350000023'||url.searchParams.get('phone')==='5350000023',url.href);
      assert.equal(url.searchParams.get('text'),'Consulta editada & prueba');
      await page.click('#how-to-buy');
      await page.waitForSelector('#buy-guide[open]');await page.keyboard.press('Escape');
      await page.click('#footer-whatsapp');await page.waitForSelector('#sf-dialog[open]');await page.keyboard.press('Escape');
      await page.getByRole('button',{name:'Términos de garantía',exact:true}).click();
      await page.waitForSelector('#modal-garantia:not(.hidden)');await page.locator('#modal-garantia button').first().click();
      await page.locator('.pth-copyright a').click();
      await page.waitForFunction(()=>document.querySelector('#catalog-toolbar-shell').getBoundingClientRect().top < innerHeight);
      await page.waitForSelector('#sf-advisor',{state:'visible'});
      assert.equal(rankings,0);
      const sort=page.locator('#sort-selector-public'),note=page.locator('#sf-ranking-note');
      await sort.selectOption('vendidos');
      if(width===320){
        await note.getByText(/No pudimos actualizar/).waitFor();
        assert.equal(await sort.inputValue(),'nuevo');
      }else{
        await note.getByText(/unidades entregadas/).waitFor();
        const top=()=>page.locator('.sf-card').first().getAttribute('data-name');
        assert.equal(await top(),first.nombre);
        await sort.selectOption('demandados');
        assert.equal(await top(),second.nombre);
        await page.fill('#sf-search',first.nombre);
        await page.waitForFunction(name=>document.querySelector('.sf-card')?.dataset.name===name,first.nombre);
        assert.equal(await sort.inputValue(),'demandados');
        await sort.selectOption('precio_asc');
        assert.equal(await note.textContent(),'');
      }
      assert.equal(rankings,1);
      assert.ok(await fits());
      assert.deepEqual(errors,[]);assert.equal(fixture.f.writes,0);
      console.log('PASS',width,mode, browser.browserType().name());
      await c.close();
    }
    const other=randomUUID();
    fixture.f.rows.gestores.push({...fixture.actors.b,id:other,nombre:'Alba',telefono:'5350000024'});
    for(const id of [ref,other,null]){
      const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});
      page.setDefaultTimeout(8000);
      await page.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
      await page.goto(fixture.origin+(id?'/?ref='+id:'/'));
      await page.waitForSelector('#store-voices [data-intent=recommend]');
      if(id===ref)await page.evaluate(id=>{
        PTHAffiliate.remember({nombre:'Otra tienda',id});
        applySort();
      },other);
      await page.evaluate(()=>{
        window.shared=[];
        PTHShortLinks.shorten=async(url,{expectedRef})=>{window.shared.push({url,expectedRef});return 'https://paratuhogar.org/?s=example'};
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text},configurable:true});
        Object.defineProperty(navigator,'share',{value:async data=>window.nativeShare=data,configurable:true});
        window.__shopDemo=text=>window.sent=text;
      });
      for(const sel of ['#sf-service-entry','#sf-services','#pth-store-footer a[href*="servicios.html"]']){
        const href=new URL(await page.locator(sel).getAttribute('href'),fixture.origin);
        assert.equal(href.searchParams.get('ref'),id);
        assert.equal(href.hash,'#cliente');
      }
      for(const selector of ['#sf-share-store','#store-voices [data-intent=recommend]','.sf-card .sf-share-product','#store-detail [data-intent=share-product]']){
        const product=selector.includes('share-product');
        const href=new URL(product?await page.locator('.sf-card a').first().getAttribute('href'):'/',fixture.origin);
        if(product)assert.equal(href.searchParams.get('ref'),id);
        if(selector.startsWith('#store-detail')){
          await page.locator('.sf-card a').first().click();
          assert.equal(new URL(page.url()).searchParams.get('ref'),id);
        }
        await page.locator(selector).first().click();
        await page.click('#store-dialog .link');
        const copied=await page.evaluate(()=>window.copied);
        await page.click('#store-dialog .native');
        await page.click('#store-dialog .primary');
        const result=await page.evaluate(()=>({last:window.shared.at(-1),sent:window.sent,url:window.nativeShare.url}));
        assert.equal(result.url,copied);assert.ok(result.sent.endsWith(copied));
        if(id){assert.equal(result.last.expectedRef,id);assert.match(copied,/\?s=example$/)}
        else assert.equal(result.last,undefined);
        const target=new URL(id?result.last.url:copied);
        assert.equal(target.pathname,href.pathname);
        assert.deepEqual([...target.searchParams],id?[['ref',id]]:[]);
        await page.click('#store-dialog header button');
      }
      await page.context().close();
    }
    console.log('PASS store, product and service links for two sellers and direct visits');
  } finally {await browser.close();await fixture.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
