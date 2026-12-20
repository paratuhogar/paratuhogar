// Real shipped UI/SDK, loopback data only; no real accounts, orders or prices.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {startFixture}=require('./fixtures/offline-normal-http.cjs');

(async()=>{
 const fixture=await startFixture();
 const fs=require("node:fs"),path=require("node:path"),out=process.env.PTH_OP_SHOTS;
 const photos=['Refrigeradorroyal7.3.png','ventilador-recargable-12-eko-premium-20261026.webp','LavadotaSecadora11kgEKO.png'];
 const names=['REFRIGERADOR 7.3 pies ROYAL','Ventilador EKO recargable 12″','Lavadora secadora EKO'];
 const base=fixture.f.rows.productos[1];
 const actor=fixture.actors.a;
 actor.id=fixture.f.rows.pth_secure_sessions[0].gestor_id=fixture.f.rows.pth_feedback_announcement_ack[0].gestor_id=randomUUID();
 fixture.f.rows.productos.push({...base,id:randomUUID()});
 fixture.f.rows.productos.forEach((product,i)=>Object.assign(product,{nombre:names[i]||product.nombre,precio:[370,55,570][i]||product.precio,comision:[50,8,77][i]||product.comision,precio_flexible:i?'NO':'SI',thumbnail:photos[i%3],garantia:'1 mes',mensajeria:'Mensajería por costo adicional'}));
 const browser=process.env.PTH_WEBKIT?await webkit.launch():await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||undefined});
 try{
  for(const width of [390,1280,320]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,serviceWorkers:'block'});
   const quote={id:randomUUID(),kind:'quote',title:'Cotización de prueba',items:[{id:fixture.f.rows.productos[0].id,qty:2}]};
   let quotes=[];
   await context.route('**/*',r=>{
    const url=new URL(r.request().url()),file=url.pathname.slice(1);
    if(url.pathname.endsWith('/rpc/pth_op_delta')){
     const rows=['Ana García','Carlos Pérez','Laura Díaz','Jorge Herrera'].map((cliente,i)=>({
       id:randomUUID(),cliente,telefono:'5555500'+i,estado:'interesado',stage:i%2?'cita':'manual',
       producto:names[i%3],rev:1,nota_corta:'Prefiere hablar por la tarde.',
       proximo_contacto:new Date(Date.now()+[-86400000,-60000,-600000,86400000][i]).toISOString()
     }));
     return r.fulfill({json:{rows:r.request().postDataJSON().p_cursor==='0'?rows:[],cursor:'4',quotes,removed:[],more:false,summary:{contacts:0,unique_name:true}}});
    }
    if(url.pathname.endsWith('/functions/v1/sales-hub')){
      const payload=r.request().postDataJSON();
      if(payload.op==='mine')return r.fulfill({json:{data:{sets:[quote]}}});
      if(payload.op==='follow'&&payload.id===quote.id){
        quotes=payload.due?[{...quotes[0],due:payload.due}]:[];
        return r.fulfill({json:{data:{ok:true}}});
      }
      return r.abort();
    }
    if(url.pathname.endsWith('/rest/v1/short_links'))return r.fulfill(r.request().method()==='POST'?{status:201,body:''}:{json:[]});
    if(url.pathname.endsWith('/rpc/pth_opportunities'))return r.fulfill({json:{saved:[]}});
    if(url.origin===fixture.origin&&/^(assets\/(fonts\/|icon-logo)|img_productos\/optimized\/)/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});
    return new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort();
   });
   await context.route('https://raw.githubusercontent.com/**',r=>r.fulfill({path:'img_productos/optimized/3cca6262fb70530c-720.webp',headers:{'access-control-allow-origin':'*'}}));
   await context.addInitScript(({actor,token,until})=>{
    sessionStorage.setItem('pth_intro_vista','true');sessionStorage.setItem('pth_entry_logged','true');
    for(const [k,v]of Object.entries({pth_last_seen_level:'0',info_precios_v1:'true',sl_tutorial_completed_v1:'true',pth_subgestor_onboarding_v1:'true'}))localStorage.setItem(k,v);
    localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
    localStorage.setItem('pth_session',JSON.stringify({name:actor.nombre,isAdmin:false,data:{...actor,password:'__session__'}}));
    localStorage.setItem('pth_followups_v2_'+actor.id+'_catalog',JSON.stringify({
     refrigerador_7_3_pies_royal:{available:false,price:370},lavadora_secadora_eko:{available:true,price:600}
    }));
    window.open=u=>{window.shared=u;return {}};
   },{actor:fixture.actors.a,token:fixture.tokens.a,until:fixture.until});
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7000);
   let alerts=[];p.removeAllListeners('dialog');p.on('dialog',async d=>{alerts.push(d.message());await d.accept()});
   await p.goto(fixture.origin);
   await p.waitForFunction(()=>window.currentUserData?.nombre==='Synthetic seller A'&&typeof productosRaw!=='undefined'&&productosRaw.length===3);
   await p.locator('#tab-cat').click();
   const open=()=>p.locator('#btn-client-followup').click();
   await open();
   const agenda=p.locator('.pth-agenda'),cards=agenda.locator('.pth-followup-card');
   const shot=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await p.waitForTimeout(250);await p.screenshot({path:path.join(out,'agenda-real-'+name+'.png')})}};
   const act=(s,a)=>s.locator('[data-action="'+a+'"]:visible').first().click();
   try{
    await cards.first().waitFor();
    const fridge=cards.filter({hasText:'Ana García'});
    assert.equal(await cards.count(),3);
    assert.equal(await p.locator('#pth-followup-launcher-badge').textContent(),'3');
    if(width>=768)await act(fridge,'select');
    await p.waitForTimeout(200);
    await shot(width===390?'movil':width===320?'compacta':'escritorio');
    assert.match(await fridge.innerText(),/Volvió a entrar/);
    assert.match(await cards.last().locator('..').innerText(),/Bajó \$30/);
    assert.equal(await agenda.evaluate(n=>n.scrollWidth<=n.clientWidth),true);
    await act(agenda,'filter');
    await agenda.locator('[data-action=apply][data-value=baja]').click();
    assert.equal(await cards.count(),1);
    assert.match(await cards.innerText(),/Laura Díaz/);
    await act(agenda,'clear');
    await agenda.locator('[data-filter=proximos]').click();
    assert.equal(await cards.count(),1);
    await agenda.locator('[data-filter=hoy]').click();
    if(width===390){
      await act(agenda,'theme');
      await p.waitForSelector('html.dark');
      await shot('noche');
      await act(agenda,'theme');
      quotes=[{id:quote.id,title:quote.title,count:1,product:quote.items[0].id,due:'2021-01-01'}];
      await p.evaluate(()=>PTHFollowups.sync());
      const reminder=cards.filter({hasText:quote.title});
      await act(reminder,'quote');
      assert.match(await p.inputValue('#set-link textarea'),/2 × REFRIGERADOR/i);
      await p.locator('.sh header button').first().click();
      await open();
      await act(reminder,'schedule');
      await act(agenda,'snooze');
      await reminder.waitFor({state:'hidden'});
      await agenda.locator('[data-filter=proximos]').click();
      await act(reminder,'actions');
      await act(agenda,'quote-done');
      await reminder.waitFor({state:'hidden'});
      assert.deepEqual(quotes,[]);
      await agenda.locator('[data-filter=hoy]').click();
      await act(fridge,'whatsapp');
      await act(agenda,'send');
      const target=new URL(await p.evaluate(()=>window.shared));
      assert.equal(target.pathname,'/5355555000');
      const text=target.searchParams.get('text');
      assert.ok(text.includes(actor.id));
      assert.doesNotMatch(text,/comisión|prefiere hablar|gestor/i);
      await agenda.locator('[data-value=cancelar]').click();
    }else if(width===1280){
      const option=agenda.locator('.right [data-link]');
      await option.uncheck();
      await p.evaluate(()=>PTHFollowups.sync());
      assert.equal(await option.isChecked(),false);
      await act(agenda,'send');
      assert.doesNotMatch(new URL(await p.evaluate(()=>window.shared)).searchParams.get('text'),/https?:/);
      await agenda.locator('[data-value=cancelar]').click();
    }
    if(width===320){
      await act(fridge,'whatsapp');
      await shot('whatsapp');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
      await p.locator('.qo-card [data-qa=add]').first().click();
      await open();
    }
    if(width<768)await act(fridge,'actions');
    await act(agenda,'cart');
    if(width===320){
      assert.match(alerts.at(-1),/pedido anterior/);
      assert.equal(await p.evaluate(()=>cart.length),1);
    }else{
      await p.locator('#check-nombre').waitFor();
      assert.equal(await p.inputValue('#check-nombre'),'Ana García');
      assert.equal(await p.inputValue('#check-tel'),'55555000');
      assert.deepEqual(await p.evaluate(()=>cart.map(x=>[x.nombre,x.qty])),[[names[0],1]]);
      assert.deepEqual(alerts,[]);
    }
    await p.evaluate(()=>{
     localStorage.removeItem('pth_secure_token');
     localStorage.removeItem('pth_session');
     window.dispatchEvent(new Event('pth:session-changed'));
    });
    assert.equal(await agenda.count(),0);
    assert.equal(await p.evaluate(()=>PTHFollowups.getStats().now),0);
    assert.deepEqual(errors,[]);
    console.log('PASS agenda, filtros, carrito',width);
   }catch(e){await shot('fallo');console.log(errors,alerts,await p.evaluate(()=>document.body.innerText.slice(-360)));throw e}
   await context.close();
  }
 }finally{await browser.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
