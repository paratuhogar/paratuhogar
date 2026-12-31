import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium,webkit} from 'playwright';
import {fixture} from './fixtures/new-checkout.mjs';
import {createHandler} from '../supabase/functions/secure-data/handler.mjs';
import {startPointsPostgres} from './helpers/points-postgres.cjs';
import {mkdir,readFile} from 'node:fs/promises';

import {setupServices,serviceRPC} from './helpers/service-launch.mjs';

let pg,server,url,browser;
const snapshots=process.env.PTH_PILOT_SCREENSHOTS;
const admin={id:randomUUID(),nombre:'Administración Demo',estado:'activo',rol:'superadmin',parent_id:null};
const token='c'.repeat(64);
let role;
before(async()=>{
  const {createPreview}=await import('../scripts/service-preview.mjs');
  pg=await startPointsPostgres();
  await setupServices(pg);
  server=createPreview(pg,async bearer=>bearer==='Bearer '+token?{...admin,rol:role}:null);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  url='http://127.0.0.1:'+server.address().port;
  browser=await (process.env.PTH_PILOT_BROWSER==='webkit'?webkit:chromium).launch();
  if(snapshots)await mkdir(snapshots,{recursive:true});
});
after(async()=>{await browser?.close();server?.close();await pg?.stop()});
async function pageFor(t,width){
  role='superadmin';
  const context=await browser.newContext({viewport:{width,height:width>600?960:844},locale:'es-ES',hasTouch:width<600});
  const p=await context.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  t.after(async()=>{await context.close();assert.deepEqual(errors,[])});
  p.setDefaultTimeout(4500);
  await p.route('https://**/*',async route=>{
    const req=route.request(),body=req.postDataJSON();
    assert.ok(['session','login','logout'].includes(body.action));
    const data={profile:{...admin,rol:role},expiresAt:new Date(Date.now()+3600000).toISOString(),token};
    return route.fulfill({status:200,json:{data,error:null},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await p.goto(url+'/servicios.html');
  return p;
}
async function shot(p,name,fullPage=true){
  await p.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0);});
  if(snapshots)await p.screenshot({path:snapshots+'/'+name+'.png',fullPage});
}
async function login(p){
  await p.getByLabel('Teléfono o usuario').fill('Demo');
  await p.getByLabel('Contraseña',{exact:true}).fill('synthetic');
  await p.getByRole('button',{name:'Entrar'}).click();
}
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const field=(p,name)=>p.locator('[name="'+name+'"]:visible');
async function customer(p){
  for(const [k,v] of Object.entries({name:'Cliente de prueba',phone:'50000000',address:'Calle de ejemplo'}))await field(p,k).fill(v);
  if(await p.locator('select[name=municipality]').count()){
    await field(p,'municipality').selectOption('Playa');
    await field(p,'locality').selectOption('Atabey');
  }else await field(p,'municipality').fill('Playa');
}
test('preview fails closed before login, for logistics, revoked and forged sessions',async t=>{
  const p=await pageFor(t,390);
  await p.getByLabel('Contraseña',{exact:true}).waitFor();
  const logo=p.getByRole('img',{name:'Logo Paratuhogar'});
  assert.equal(await logo.getAttribute('src'),'assets/icon-logo-96.webp');
  await logo.evaluate(img=>img.decode());
  await shot(p,'acceso');
  assert.equal(await button(p,'Nuevo pedido').count(),0);
  assert.equal(await p.locator('#catalog').count(),0);
  const anon=await fetch(url+'/api/service-pilot',{method:'POST',headers:{origin:url,'Content-Type':'application/json'},body:'{"operation":"list"}'});
  assert.equal(anon.status,401);
  role='logistica';await login(p);
  await p.getByText(/reservad.*administraci/i).first().waitFor();
  assert.equal(await button(p,'Nuevo pedido').count(),0);
  role='admin';await p.reload();
  await login(p);
  await button(p,'Nuevo pedido').waitFor();
  role='gestor';
  await button(p,'Pedidos').click();
  await p.getByText(/reservad.*administraci/i).first().waitFor();
  assert.equal(await button(p,'Nuevo pedido').count(),0);
  assert.equal((await fetch(url+'/supabase/functions/secure-data/handler.mjs')).status,404);
});
test('administrator creates an estimated visit, quotes it and sees original price after tariff change',async t=>{
  const p=await pageFor(t,1366);
  await login(p);
  await button(p,'Nuevo pedido').click();
  await field(p,'task').selectOption('both');await field(p,'tons').selectOption('1.5');
  await field(p,'floor').fill('2');await customer(p);
  assert.match(await p.locator('#quote').innerText(),/45[,.]00/);
  await shot(p,'clima');
  await button(p,'Crear pedido de prueba').click();
  await p.getByText('Cliente de prueba',{exact:true}).first().waitFor();
  await field(p,'state').selectOption('quoted');
  await field(p,'price').fill('54');
  await button(p,'Guardar estado').click();
  await p.getByText('Presupuestado',{exact:true}).first().waitFor();
  await shot(p,'pedido');
  await button(p,'Ajustes').click();
  await field(p,'install1.5').fill('35');
  await button(p,'Guardar tarifas').click();
  await p.getByText(/Tarifas guardadas/).waitFor();
  await shot(p,'tarifas');
  await p.reload();await button(p,'Pedidos').click();
  await p.getByText('Cliente de prueba').first().click();
  await p.getByText(/45[,.]00/).first().waitFor();
  await p.getByText(/54[,.]00/).first().waitFor();
  await button(p,'Nuevo pedido').click();
  await field(p,'task').selectOption('both');await field(p,'tons').selectOption('1.5');
  assert.match(await p.locator('#quote').innerText(),/50[,.]00/);
  await button(p,'Cerrar sesión').click();await p.getByLabel('Contraseña',{exact:true}).waitFor();
  assert.equal(await p.getByText(/Cliente de prueba/).count(),0);
});
test('phone supports incomplete solar and delivery orders, with no contact data in browser storage',async t=>{
  const p=await pageFor(t,390);
  await login(p);
  await button(p,'Instalación solar').tap();
  for(const [k,v] of Object.entries({panels:'4',cable:'20',power:'8.5'}))await field(p,k).fill(v);
  await customer(p);
  assert.match(await p.locator('#quote').innerText(),/350[,.]00/);
  await p.getByRole('link',{name:/Ver estimado.*350/}).waitFor();
  await shot(p,'solar-movil',false);
  await p.getByRole('link',{name:/Ver estimado/}).tap();
  assert.ok(await p.locator('#quote').evaluate(el=>el.getBoundingClientRect().top<innerHeight));
  await p.locator('#mobile-total').waitFor({state:'hidden'});
  if(snapshots)await p.screenshot({path:snapshots+'/resumen-movil.png'});
  await field(p,'power').fill('5');
  assert.match(await p.locator('#quote').innerText(),/150[,.]00/);
  await button(p,'Crear pedido de prueba').tap();
  await p.getByText('Cliente de prueba',{exact:true}).first().waitFor();
  await button(p,'Nuevo pedido').tap();
  await button(p,'Mensajería').tap();
  await field(p,'origin').fill('Origen de ejemplo');
  await field(p,'goods').fill('Bulto mediano');
  await customer(p);
  assert.match(await p.locator('#quote').innerText(),/Por valorar/);
  await button(p,'Crear pedido de prueba').tap();
  await p.getByText('Bulto mediano',{exact:true}).waitFor();
  await button(p,'Pedidos').tap();
  await p.getByText('Cliente de prueba',{exact:true}).first().waitFor();
  await shot(p,'lista-movil');
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify([sessionStorage,localStorage])),/Cliente de prueba/);
  for(const width of [320,390,768,810]){
    await p.setViewportSize({width,height:844});
    for(const label of ['Servicios','Nuevo pedido','Ajustes','Pedidos']){
      await button(p,label).tap();
      await p.locator('#app > div:not([aria-busy])').waitFor();
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' at '+width);
    }
  }
});

test('battery-only quote on mobile has no phantom inverter or panel stage',async t=>{
  const p=await pageFor(t,390);
  await login(p);
  await button(p,'Instalación solar').tap();
  for(const [k,v] of Object.entries({inverters:'0',cable:'5',batteries:'1',capacity:'5'}))await field(p,k).fill(v);
  const quote=await p.locator('#quote').innerText();
  assert.match(quote,/Batería de 5 kWh/);
  assert.doesNotMatch(quote,/inversor|paneles/i);
  assert.ok(await field(p,'power').isDisabled());
});
test('returning to a tab preserves the form layout while checking the session',async t=>{
  const p=await pageFor(t,390);
  await login(p);
  await button(p,'Nuevo pedido').click();
  assert.ok(await p.evaluate(()=>{
    const app=document.querySelector('#app'), height=app.offsetHeight;
    for(const value of [true,false]){
      Object.defineProperty(document,'hidden',{configurable:true,value});
      document.dispatchEvent(new Event('visibilitychange'));
    }
    return height>0&&app.offsetHeight===height;
  }));
});
test('the order screen is cleared on logout in a hidden tab and can be reopened',async t=>{
  const p=await pageFor(t,390);
  await login(p);
  await button(p,'Nuevo pedido').waitFor();
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    PTHSecureData.clearSession();
    Object.defineProperty(document,'hidden',{configurable:true,value:false});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.getByLabel('Contraseña',{exact:true}).waitFor();
  assert.equal(await button(p,'Nuevo pedido').count(),0);
  await login(p);
  await button(p,'Nuevo pedido').waitFor();
});
test('a fresh pilot does not trust a stored profile or accept an unverified session',async t=>{
  const p=await pageFor(t,360);
  await p.getByLabel('Contraseña',{exact:true}).waitFor();
  await p.evaluate(profile=>{
    sessionStorage.setItem('pth_session',JSON.stringify({data:profile,isAdmin:true}));
    sessionStorage.setItem('pth_secure_token','b'.repeat(64));
  },admin);
  await p.route('https://**/*',route=>route.fulfill({status:401,json:{data:null,error:{message:'Sesión caducada'}}}));
  await p.reload();
  await p.getByLabel('Contraseña',{exact:true}).waitFor();
  assert.equal(await button(p,'Nuevo pedido').count(),0);
});

test('service form has accessible quantity shortcuts, shows the client and clears drafts only on confirmation',async t=>{
  const p=await pageFor(t,1440);
  await p.getByLabel('Contraseña',{exact:true}).waitFor();
  await shot(p,'entrada-escritorio');
  await button(p,'Mostrar contraseña').click();
  assert.equal(await field(p,'password').getAttribute('type'),'text');
  await button(p,'Ocultar contraseña').click();
  await login(p);
  await button(p,'Montaje de split').click();
  await button(p,'Aumentar cantidad de equipos').click();
  assert.equal(await field(p,'quantity').inputValue(),'2');
  assert.match(await p.locator('#quote').innerText(),/40,00/);
  await customer(p);
  await field(p,'phone').fill('-------1');
  assert.equal(await field(p,'phone').evaluate(e=>e.checkValidity()),false);
  await field(p,'phone').fill('+53 (5) 000-0000');
  assert.equal(await field(p,'phone').evaluate(e=>e.checkValidity()),true);
  await p.locator('#create aside').getByText('Cliente de prueba',{exact:true}).waitFor();
  await button(p,'Limpiar formulario').click();
  await p.getByRole('dialog').getByText('Seguir editando').click();
  await p.locator('dialog').waitFor({state:'detached'});
  assert.equal(await field(p,'quantity').inputValue(),'2');
  await button(p,'Ajustes').click();
  await button(p,'Nuevo pedido').click();
  assert.equal(await field(p,'name').inputValue(),'Cliente de prueba');
  await button(p,'Limpiar formulario').click();
  await p.getByRole('dialog').getByText('Descartar borrador').click();
  await p.locator('dialog').waitFor({state:'detached'});
  assert.equal(await field(p,'name').inputValue(),'');
  assert.equal(await field(p,'quantity').inputValue(),'1');
  await shot(p,'nuevo');
});
test('rates compare capacities and allow reviewing and reverting all unsaved edits',async t=>{
  const p=await pageFor(t,390);await login(p);
  await button(p,'Ajustes').click();
  await p.getByRole('table',{name:'Tarifas de climatización'}).waitFor();
  const old=await field(p,'install1').inputValue();
  await field(p,'install1').fill('27');
  await field(p,'cable').fill('0.7');
  await p.getByText('2 cambios sin guardar').waitFor();
  await shot(p,'tarifas-movil',false);
  await button(p,'Pedidos').click();
  await button(p,'Ajustes').click();
  assert.equal(Number(await field(p,'install1').inputValue()),27);
  await button(p,'Deshacer cambios').click();
  assert.equal(await field(p,'install1').inputValue(),old);
  assert.equal(await button(p,'Guardar tarifas').isDisabled(),true);
});
test('order filters narrow by category and persist when returning from a detail',async t=>{
  const p=await pageFor(t,1340);await login(p);
  await button(p,'Mensajería').click();
  await field(p,'origin').fill('Punto de prueba');
  await field(p,'goods').fill('Caja de ejemplo');await customer(p);
  await field(p,'name').fill('Lucía Ejemplo');
  await button(p,'Crear pedido de prueba').click();
  await p.getByText('Caja de ejemplo',{exact:true}).waitFor();
  await button(p,'Pedidos').click();
  await p.getByLabel('Filtrar por servicio').selectOption('solar');
  await p.getByLabel('Buscar pedidos').fill('lucia');
  assert.equal(await p.getByText('Lucía Ejemplo',{exact:true}).count(),0);
  await button(p,'Quitar filtros').click();
  await shot(p,'pedidos');
  await p.getByLabel('Filtrar por servicio').selectOption('delivery');
  await p.getByLabel('Buscar pedidos').fill('lucia');
  await p.getByText('Lucía Ejemplo',{exact:true}).click();
  await button(p,'Volver a pedidos').click();
  await p.getByText('Lucía Ejemplo',{exact:true}).waitFor();
  assert.equal(await p.getByLabel('Filtrar por servicio').inputValue(),'delivery');
  assert.equal(await p.getByLabel('Buscar pedidos').inputValue(),'lucia');
});

test('web services stay locked until published, then support requests, completion and withdrawal',async t=>{
  const origin='https://paratuhogar.org';
  const context=await browser.newContext({locale:'es-ES',serviceWorkers:'block'});
  t.after(()=>context.close());
  t.after(()=>pg.query("update pth_service_pilot.settings set commissions='{}',published_rules='{}'"));
  const f=await fixture(),actor={...admin,id:randomUUID()};
  f.rows.tarifas_mensajeria.push(
    {municipio:'Playa',localidad:'Atabey',precio_mediano:'5'},
    {municipio:'Playa',localidad:'Miramar',precio_mediano:'9'},
    {municipio:'Plaza de la Revolución',localidad:'Vedado',precio_mediano:'7'});
  Object.assign(f.rows.gestores[0],actor);
  f.rows.pth_secure_sessions[0].gestor_id=actor.id;
  await pg.query('insert into gestores(id,nombre,rol) values($1,$2,$3)',[actor.id,actor.nombre,actor.rol]);
  const seller={...actor,id:randomUUID(),nombre:'Carlos Demo',rol:'gestor'};
  await pg.query('insert into gestores(id,nombre,rol) values($1,$2,$3)',[seller.id,seller.nombre,seller.rol]);
  const db={...f.db,rpc:serviceRPC(pg)};
  const handle=createHandler({db}),actions=[],chats=[];
  let failNext=false;
  const read=file=>readFile(new URL('../'+file,import.meta.url),'utf8');
  const index=await read('index.html');
  const logistics=index.slice(index.indexOf('<p id="admin-refresh-status"'),index.indexOf('<!-- Contenido: Inventario -->'));
  // Every request stays local. Only the browser's origin and session storage differ from the preview.
  await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.hostname==='api.whatsapp.com'){
      chats.push(u);
      return route.fulfill({contentType:'text/html',body:'Mensaje interceptado'});
    }
    if(u.origin===origin){
      if(u.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="es"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>${await read('css/tailwind.min.css')}\n${await read('css/work-support.css')}</style></head>
        <body style="background:#f4f7fb;padding:2%;font-family:Manrope,system-ui,sans-serif">
        <main id="sec-admin-master">${logistics}</main>
        <script src="js/secure-data.js"></script><script src="js/admin-work-view.js"></script></body></html>`});
      if(u.pathname==='/js/admin-work-view.js')return route.fulfill({contentType:'text/javascript',body:await read('js/admin-work-view.js')});
      const res=await fetch(url+u.pathname);
      return route.fulfill({status:res.status,contentType:res.headers.get('content-type'),body:Buffer.from(await res.arrayBuffer())});
    }
    if(u.pathname!=='/functions/v1/secure-data')return route.abort();
    const body=req.postDataJSON();
    actions.push(body.operation||body.action);
    if(failNext&&body.operation==='submit'){
      failNext=false;
      return route.fulfill({status:422,headers:{'Access-Control-Allow-Origin':origin},json:{data:null,error:{message:'Rechazo de prueba'}}});
    }
    const res=await handle(new Request(req.url(),{method:'POST',headers:{...req.headers(),origin},body:req.postData()}));
    return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
  });
  await context.addInitScript(site=>{
    if(location.origin===site&&location.hash!=='#cliente')localStorage.setItem('pth_secure_token','a'.repeat(64));
  },origin);
  const p=await context.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  p.setDefaultTimeout(7500);
  await p.goto(origin+'/servicios.html');
  await p.getByRole('link',{name:'Volver al panel'}).waitFor();
  const switchTo=async (user,hash='')=>{
    Object.assign(f.rows.gestores[0],user);
    f.rows.pth_secure_sessions[0].gestor_id=user.id;
    await p.goto('about:blank');
    await p.goto(origin+'/servicios.html'+hash);
    await p.getByRole('link',{name:'Volver al panel'}).waitFor();
  };
  assert.ok(actions.includes('publication')&&actions.includes('config'));
  assert.equal(await button(p,'Nuevo pedido').count(),0);
  assert.equal(await button(p,'Pedidos').count(),0);
  await button(p,'Lanzamiento').click();
  assert.ok(await button(p,'Lanzar servicios').isDisabled());
  await button(p,'Comisiones').click();
  await field(p,'type-climate.install').selectOption('percent');
  await field(p,'value-climate.install').fill('5');
  await button(p,'Guardar comisiones').click();
  await p.getByText(/Configuración guardada/).first().waitFor();
  await switchTo(seller,'#configuracion');
  await p.getByRole('heading',{name:'Servicios en construcción'}).waitFor();
  await button(p,'Simular pedido').waitFor();
  assert.equal(await p.locator('.categories button').count(),8);
  assert.equal(await button(p,'Ajustes').count(),0);
  await shot(p,'en-construccion');
  for(const width of [320,390,768]){
    await p.setViewportSize({width,height:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'locked screen '+width);
    if(width===390)await shot(p,'en-construccion-movil',false);
  }
  await button(p,'Ver todos').click();
  assert.equal(await p.locator('.directory button').count(),11);
  await p.locator('.directory [data-group=climate][data-job=install]').click();
  await customer(p);
  await field(p,'quantity').fill('2');
  assert.match(await p.locator('#quote').innerText(),/45,00 USD/);
  assert.doesNotMatch(await p.locator('#quote').innerText(),/5 %/);
  assert.ok(await p.locator('#create [type=submit]').isDisabled());
  await p.locator('#create').evaluate(form=>form.requestSubmit());
  assert.ok(!actions.includes('submit')&&!actions.includes('create'));
  await shot(p,'simulador');
  // Keep a form open across a release and a pause. Its draft must not submit itself.
  const rpc=serviceRPC(pg);
  const adminOp=async(p_operation,p_body={})=>{
    const {data,error}=await rpc('pth_services',{p_actor_id:actor.id,p_operation,p_body});
    assert.equal(error,null);
    return data;
  };
  const saved=(await rpc('pth_service_pilot',{p_actor_id:actor.id,p_operation:'config',p_body:{}})).data;
  const active=await adminOp('publish',{revision:(await adminOp('publication')).launchRevision,
    commissionRevision:saved.commissionRevision,rateRevision:saved.revision});
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await button(p,'Solicitar servicio').waitFor();
  assert.equal(await field(p,'quantity').inputValue(),'2');
  await adminOp('pause',{revision:active.launchRevision});
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await button(p,'Envío no disponible').waitFor();
  assert.ok(!actions.includes('submit'));
  await p.locator('[data-service=solar]').click();
  await field(p,'panels').fill('4');
  assert.match(await p.locator('#quote').innerText(),/140,00 USD/);
  await p.locator('[data-service=delivery]').click();
  assert.ok(await field(p,'goods').isVisible());
  assert.ok(await p.locator('#create [type=submit]').isDisabled());
  await button(p,'Mis pedidos').click();
  await p.getByText('Aún no hay pedidos').waitFor();
  await switchTo(actor,'#gestion');
  await button(p,'Simular pedido').click();
  assert.ok(await p.locator('#create [type=submit]').isDisabled());
  await switchTo(actor,'#configuracion');
  await button(p,'Lanzamiento').click();
  await p.setViewportSize({width:320,height:844});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'launch fits on mobile');
  await p.setViewportSize({width:1120,height:880});
  await shot(p,'lanzamiento');
  await button(p,'Lanzar servicios').click();
  await p.locator('dialog [value=yes]').click();
  await button(p,'Pausar servicios').waitFor();
  await p.setViewportSize({width:390,height:844});
  await switchTo(seller);
  await p.locator('#service-title .service-brand').waitFor();
  assert.match(await p.locator('.hero p').innerText(),/comisión/);
  assert.equal(await p.locator('.categories button').count(),1);
  assert.equal(await p.locator('#family-climate').textContent(),'Refrigeración y clima');
  await button(p,'Ver todos').click();
  assert.equal(await p.locator('.directory button').count(),11);
  assert.match(await p.locator('.directory [data-job=repair]').innerText(),/Simulación/);
  await p.locator('dialog [aria-label=Cerrar]').click();
  await p.locator('.hero img').evaluate(img=>img.decode());
  for(const width of [1440,390]){
    await p.setViewportSize({width,height:844});
    await shot(p,'gestor-servicios-'+width,false);
    if(snapshots)await p.locator('.hero').screenshot({path:snapshots+'/portada-'+width+'.png'});
  }
  await button(p,'Nuevo pedido').click();
  assert.equal(await p.locator('#f-task option').count(),6);
  assert.equal(await p.locator('[data-service]').count(),3);
  await field(p,'task').selectOption('remove');
  assert.ok(await p.locator('#create [type=submit]').isDisabled());
  await field(p,'task').selectOption('install');
  assert.ok(await p.locator('#create [type=submit]').isEnabled());
  await customer(p);
  await field(p,'name').fill('Lucía Ejemplo');
  assert.equal(chats.length,0);
  await button(p,'Solicitar servicio').click();
  await button(p,'Seguir editando').click();
  assert.equal(context.pages().length,1);
  assert.equal(actions.includes('submit'),false);
  failNext=true;
  await button(p,'Solicitar servicio').click();
  const blank=context.waitForEvent('page',{timeout:5500});
  await button(p,'Enviar solicitud').click();
  await p.locator('#notice').getByText(/Rechazo de prueba/).waitFor();
  const failedTab=await blank;
  if(!failedTab.isClosed())await failedTab.waitForEvent('close',{timeout:5500});
  assert.equal(chats.length,0);
  const waitChat=async trigger=>{
    const pending=context.waitForEvent('page',{timeout:5500});
    await button(p,trigger).click();
    const chat=await pending;
    await chat.waitForURL('https://api.whatsapp.com/**',{timeout:5500});
    assert.equal(await chat.evaluate(()=>window.opener===null),true);
    await chat.close();
    await p.bringToFront();
  };
  await button(p,'Solicitar servicio').click();
  await waitChat('Enviar solicitud');
  await p.locator('#notice').getByText(/enviado para valoración/).waitFor();
  const savedOrder=(await adminOp('queue')).orders[0];
  assert.equal(chats[0].searchParams.get('phone'),'5356071095');
  const msg=chats[0].searchParams.get('text');
  for(const part of ['#SRV-'+savedOrder.id,'Lucía Ejemplo','Carlos Demo','Montaje de split','5 %','1,25 USD'])assert.ok(msg.includes(part),part);
  assert.match(msg,/Transporte incluido: 5,00 USD/);
  await shot(p,'whatsapp-eli');
  await button(p,'Mis pedidos').click();
  await p.locator('.order').first().click();
  await waitChat('Abrir WhatsApp de Eli');
  assert.equal(chats[1].href,chats[0].href);
  assert.equal(actions.filter(a=>a==='submit').length,2);
  assert.equal((await adminOp('queue')).orders.length,1);
  await p.locator('dd').filter({hasText:'Lucía Ejemplo'}).waitFor();
  assert.equal(await p.locator('#transition').count(),0);
  // Browsers may block the new tab. A saved order must still be accessible and retryable.
  await p.evaluate(()=>{window.originalOpen=window.open;window.open=()=>null;});
  await button(p,'Nuevo pedido').click();
  await customer(p);
  await field(p,'name').fill('Daniel Ejemplo');
  await field(p,'municipality').selectOption('Plaza de la Revolución');
  assert.equal(await field(p,'locality').inputValue(),'');
  await field(p,'locality').selectOption('Vedado');
  await field(p,'tons').selectOption('2');
  await button(p,'Solicitar servicio').click();
  await button(p,'Enviar solicitud').click();
  await p.getByText(/Usa el botón de WhatsApp/).waitFor();
  assert.equal(chats.length,2);
  await p.evaluate(()=>{window.open=window.originalOpen;});
  await waitChat('Abrir WhatsApp de Eli');
  assert.match(chats[2].searchParams.get('text'),/Daniel Ejemplo/);
  const afterRetry=(await adminOp('queue')).orders;
  assert.equal(afterRetry.length,2);
  await adminOp('progress',{id:afterRetry[0].id,revision:afterRetry[0].revision,state:'review'});
  assert.equal(actions.filter(a=>a==='submit').length,3);
  await switchTo(actor,'#configuracion');
  await button(p,'Lanzamiento').click();
  await button(p,'Pausar servicios').click();
  await p.locator('dialog [value=yes]').click();
  await button(p,'Lanzar servicios').waitFor();
  await switchTo(actor,'#gestion');
  await button(p,'Mis pedidos').click();
  await p.getByText('Aún no hay pedidos').waitFor();
  assert.equal(await p.locator('.order').count(),0);
  // The logistics panel uses the same orders, even with the launch paused.
  await p.goto(origin+'/index.html');
  await p.evaluate(async()=>{
    window.currentUserData=await PTHSecureData.refresh();
    PTHWorkView.syncButtons({...currentUserData,rol:'logistica'},true);
  });
  assert.equal(await button(p,'Servicios').isVisible(),false);
  await p.evaluate(()=>PTHWorkView.syncButtons(currentUserData,true));
  await p.setViewportSize({width:1280,height:860});
  await p.locator('#f-municipio').evaluate(el=>el.selectedIndex=1);
  await button(p,'Servicios').click();
  await p.locator('.order').first().waitFor();
  assert.equal(await p.locator('#f-municipio').isVisible(),false);
  assert.equal(await p.locator('#create,#rates,#withdraw').count(),0);
  const firstOrder=p.locator('.order').filter({hasText:'Lucía Ejemplo'});
  const summary=await firstOrder.innerText();
  for(const part of ['SRV-'+savedOrder.id,'Lucía Ejemplo','Playa','Carlos Demo','5 %','1,25 USD','Nuevo'])assert.ok(summary.includes(part),part);
  await shot(p,'logistica-servicios');
  await p.locator('#cnt-logistica').evaluate(el=>el.classList.add('hidden'));
  await p.locator('.order').first().waitFor({state:'detached'});
  await p.locator('#cnt-logistica').evaluate(el=>el.classList.remove('hidden'));
  await button(p,'Servicios').click();
  await firstOrder.waitFor();
  await button(p,'Equipos').click();
  assert.equal(await p.locator('.order').count(),0);
  assert.equal(await p.locator('#f-municipio').evaluate(el=>el.selectedIndex),1);
  await button(p,'Servicios').click();
  await p.getByLabel('Buscar pedidos').fill('carlos demo');
  await p.getByLabel('Filtrar por estado').selectOption('quoted');
  await p.getByText('Sin coincidencias').waitFor();
  await button(p,'Quitar filtros').click();
  for(const width of [768,390,320]){
    await p.setViewportSize({width,height:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'logistics list '+width);
    if(width===390)await shot(p,'logistica-movil');
  }
  await firstOrder.click();
  await p.locator('#transition').waitFor();
  assert.match(await p.locator('.predicted-fee').innerText(),/1,25 USD/);
  assert.equal(await p.locator('#service-chat').count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'logistics detail');
  await p.setViewportSize({width:1280,height:880});
  await shot(p,'logistica-detalle');
  for(const state of ['quoted','scheduled','done']){
    await field(p,'state').selectOption(state);
    if(state==='quoted')await field(p,'price').fill('80');
    await button(p,'Guardar estado').click();
    if(state==='done')await p.locator('dialog [value=yes]').click();
    await p.locator('.state.'+state).waitFor();
    if(state==='quoted')assert.match(await p.locator('.predicted-fee').innerText(),/4,00 USD/);
  }
  await button(p,'Volver a pedidos').click();
  await p.locator('.order').getByText(/4,00 USD/).waitFor();
  await p.evaluate(()=>window.dispatchEvent(new Event('pth:session-changed')));
  assert.equal(await p.locator('.order').count(),0);
  await switchTo(seller);
  await button(p,'Simular pedido').click();
  assert.ok(await p.locator('#create [type=submit]').isDisabled());
  await button(p,'Mis pedidos').click();
  await p.locator('.order').first().waitFor();
  assert.match(await p.locator('#available').innerText(),/4,00 USD/);
  await firstOrder.click();
  assert.equal(await p.locator('#service-chat').count(),0);
  await button(p,'Solicitar cobro').waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'withdrawal fits on mobile');
  await shot(p,'solicitar-cobro');
  await button(p,'Solicitar cobro').click();
  await p.locator('dialog [value=yes]').click();
  await p.getByText(/Cobro solicitado/).first().waitFor();
  assert.match(await p.locator('#available').innerText(),/0,00 USD/);
  f.rows.gestores[0].rol='logistica';
  await button(p,'Actualizar').click();
  await p.getByText(/no tiene acceso/i).first().waitFor();
  assert.equal(await p.getByText('Lucía Ejemplo',{exact:true}).count(),0);

  // The same admin session sells as a gestor. Only unauthenticated customers order directly.
  await adminOp('publish',{revision:(await adminOp('publication')).launchRevision,
    commissionRevision:saved.commissionRevision,rateRevision:saved.revision});
  await switchTo(actor,'#gestion');
  await button(p,'Nuevo pedido').click();
  await p.locator('[data-service=solar]').click();
  await field(p,'panels').fill('4');
  await field(p,'power').fill('3');
  await field(p,'inverters').fill('2');
  const quote=p.locator('#quote');
  for(const part of ['Por panel','Inversor de menos de 5 kW','Por cada inversor adicional','340,00 USD'])
    assert.ok((await quote.innerText()).includes(part),part);
  assert.ok(await p.locator('#create [type=submit]').isDisabled());
  await shot(p,'dos-inversores');
  await field(p,'power').fill('5');
  assert.match(await quote.innerText(),/Inversor de 5 kW\s+Por valorar/);
  await p.locator('[data-service=climate]').click();
  await field(p,'quantity').fill('2');
  assert.ok(await p.locator('#create [type=submit]').isEnabled());
  await customer(p);
  await p.evaluate(()=>document.activeElement.blur());
  await p.setViewportSize({width:390,height:844});
  await p.waitForFunction(()=>window.innerWidth===390);
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.getByRole('link',{name:/Ver estimado/}).click();
  assert.equal(new URL(p.url()).hash,'#gestion');
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await p.setViewportSize({width:1280,height:880});
  await shot(p,'pedido-administracion');
  await button(p,'Solicitar servicio').click();
  await waitChat('Enviar solicitud');
  await p.locator('#service-chat').waitFor();
  assert.equal(await p.locator('#transition').count(),0);
  const adminMessage=chats.at(-1).searchParams.get('text');
  assert.match(adminMessage,/Comercial: Administración Demo/);
  assert.match(adminMessage,/Comisión del comercial: 5 %/);
  assert.match(adminMessage,/Comisión estimada: 2,25 USD/);
  const adminSale=(await adminOp('queue')).orders[0];
  assert.equal(adminSale.source,'seller');
  assert.equal(adminSale.author,actor.nombre);
  await button(p,'Mis pedidos').click();
  await p.locator('.order').first().waitFor();
  assert.equal(await p.locator('.order').count(),1);
  await p.evaluate(()=>localStorage.clear());
  await p.goto('about:blank');
  await p.setViewportSize({width:390,height:844});
  // The referral offers assistance. Only a signed-in seller can register a commissioned order.
  f.rows.gestores.push({...seller,telefono:'50000088',estado:'activo'});
  await p.goto(origin+'/servicios.html?ref='+seller.id+'&contact=50000011#cliente');
  const advice=p.locator('#service-advisor a');
  await advice.waitFor();
  assert.equal(await p.locator('#service-title .service-brand').textContent(),'Para Tu Hogar.');
  await shot(p,'cliente-servicios',false);
  assert.equal(new URL(await advice.getAttribute('href')).pathname,'/5350000088');
  assert.match(await p.locator('#account a').getAttribute('href'),new RegExp(seller.id));
  await p.locator('.categories button').first().click();
  const message=new URL(await advice.getAttribute('href')).searchParams.get('text');
  assert.match(message,/montaje de split/);
  assert.doesNotMatch(await p.innerText('body'),/comisión/i);
  await p.goto('about:blank');
  const beforePublic=actions.length;
  await p.goto(origin+'/servicios.html#cliente');
  await p.locator('#catalog').waitFor();
  assert.equal(await advice.isVisible(),false);
  assert.equal(await p.locator('.categories button').count(),1);
  assert.equal(await p.locator('[data-page=list], [data-page=rates]').count(),0);
  await p.locator('.categories button').click();
  assert.equal(await p.locator('#f-task option').count(),1);
  assert.equal(await p.locator('[data-service]').count(),1);
  await customer(p);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const directQuote=p.locator('#quote');
  assert.match(await directQuote.innerText(),/Estimado según la zona/);
  assert.match(await directQuote.innerText(),/25,00 USD/);
  assert.doesNotMatch(await directQuote.innerText(),/transporte|traslado|20,00 USD/i);
  await field(p,'locality').selectOption('Miramar');
  assert.match(await directQuote.innerText(),/29,00 USD/);
  const miramar=f.rows.tarifas_mensajeria.find(z=>z.localidad==='Miramar');
  miramar.precio_mediano='8';
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await directQuote.getByText('28,00 USD').waitFor();
  assert.equal(await field(p,'locality').inputValue(),'Miramar');
  miramar.precio_mediano='9';
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await directQuote.getByText('29,00 USD').waitFor();
  await shot(p,'pedido-cliente');
  await p.getByRole('link',{name:/Ver estimado/}).click();
  assert.equal(new URL(p.url()).hash,'#cliente');
  await button(p,'Solicitar servicio').click();
  await waitChat('Enviar solicitud');
  await p.locator('#service-chat').waitFor();
  assert.equal(await p.locator('#transition,#withdraw,.fee-detail').count(),0);
  assert.doesNotMatch(await p.locator('body').innerText(),/comisión|gestor/i);
  const receipt=chats.at(-1).searchParams.get('text');
  assert.match(receipt,/Pedido directo del cliente/);
  assert.match(receipt,/Cliente de prueba/);
  assert.match(receipt,/29,00 USD/);
  assert.match(receipt,/Reparto: Miramar/);
  assert.doesNotMatch(receipt,/comisión|gestor|datos internos|transporte|traslado/i);
  assert.doesNotMatch(await p.locator('body').innerText(),/transporte|traslado|20,00 USD/i);
  assert.equal((await adminOp('queue')).orders[0].source,'customer');
  assert.ok(actions.slice(beforePublic).every(action=>['public_catalog','direct'].includes(action)));
  await button(p,'Volver a servicios').click();
  // Publish only in this isolated database. The public customer sees an inclusive amount.
  const addSolar=await rpc('pth_service_pilot',{p_actor_id:actor.id,p_operation:'commissions',
    p_body:{revision:saved.commissionRevision,commissions:{'solar.install':{type:'fixed',value:500}}}});
  f.rows.tarifas_mensajeria.push(
    {municipio:'Diez de Octubre',localidad:'Lawton',precio_mediano:'6'},
    {municipio:'Diez de Octubre',localidad:'Víbora',precio_mediano:'6'});
  await adminOp('publish',{revision:(await adminOp('publication')).launchRevision,
    commissionRevision:addSolar.data.commissionRevision,rateRevision:saved.revision});
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await button(p,'Instalación solar').click();
  for(const [key,value] of Object.entries({name:'Cliente de prueba',phone:'50000000',address:'Calle de ejemplo',panels:'18',power:'3',batteries:'1',capacity:'5.12'}))
    await field(p,key).fill(value);
  const municipality=field(p,'municipality'),locality=field(p,'locality');
  assert.equal(await field(p,'date').count(),0);
  assert.match(await p.locator('#create').innerText(),/El instalador coordinará la fecha/);
  assert.ok(await locality.isDisabled());
  assert.equal(await municipality.locator('option[value="Playa"]').count(),1);
  await municipality.selectOption('Playa');
  assert.equal(await locality.inputValue(),'');
  assert.equal(await locality.locator('option[value="Lawton"]').count(),0);
  assert.equal(await locality.getAttribute('required'),'');
  await locality.selectOption('Miramar');
  assert.match(await p.locator('#quote').innerText(),/807,00 USD/);
  await locality.selectOption('Atabey');
  assert.match(await p.locator('#quote').innerText(),/795,00 USD/);
  for(const [key,value] of Object.entries({panels:'',capacity:'',batteries:'0'}))await field(p,key).fill(value);
  const inverterQuote=await p.locator('#quote').innerText();
  assert.match(inverterQuote,/1 día/);
  assert.match(inverterQuote,/155,00 USD/);
  assert.doesNotMatch(inverterQuote,/transporte/i);
  for(const [key,value] of Object.entries({panels:'18',batteries:'1',capacity:'5.12'}))await field(p,key).fill(value);
  await municipality.selectOption('Diez de Octubre');
  assert.equal(await locality.inputValue(),'');
  assert.equal(await locality.locator('option[value="Atabey"]').count(),0);
  assert.match(await p.locator('#quote').innerText(),/780,00 USD/);
  assert.ok(!await p.locator('#create').evaluate(f=>f.checkValidity()));
  await locality.selectOption('Lawton');
  assert.match(await p.locator('#preview-contact').innerText(),/Lawton/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await field(p,'days').count(),0);
  assert.equal(await p.locator('[name=usage],[name=complexity]').count(),0);
  await field(p,'system').fill('Paneles en la azotea');
  assert.doesNotMatch(await field(p,'system').getAttribute('placeholder'),/uso previsto|complejidad/i);
  assert.match(await p.locator('#create').innerText(),/El instalador evaluará la complejidad/);
  assert.match(await p.locator('#quote').innerText(),/3 días/);
  assert.match(await p.locator('#quote').innerText(),/798,00 USD/);
  assert.doesNotMatch(await p.locator('#quote').innerText(),/transporte/i);
  await shot(p,'solar-cliente');
  await button(p,'Solicitar servicio').click();
  await waitChat('Enviar solicitud');
  await p.locator('#service-chat').waitFor();
  const solarMessage=chats.at(-1).searchParams.get('text');
  assert.match(solarMessage,/Duración estimada: 3 días/);
  assert.match(solarMessage,/Municipio: Diez de Octubre/);
  assert.match(solarMessage,/Reparto: Lawton/);
  assert.doesNotMatch(solarMessage,/Fecha preferida/);
  assert.match(solarMessage,/Detalles de la instalación: Paneles en la azotea/);
  assert.doesNotMatch(solarMessage,/uso previsto|complejidad/i);
  assert.equal((await adminOp('queue')).orders[0].job.system,'Paneles en la azotea');
  assert.match(solarMessage,/798,00 USD/);
  assert.doesNotMatch(solarMessage,/comisión|gestor|transporte/i);
  assert.equal((await adminOp('queue')).orders[0].estimate.lines.at(-1).amount,1800);
  await button(p,'Volver a servicios').click();
  await adminOp('pause',{revision:(await adminOp('publication')).launchRevision});
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await p.getByText('Servicios en pausa').waitFor();
  assert.equal(await p.locator('.categories button, [data-page=new]').count(),0);
});

test('the service catalog opens the selected task, including all technical visits, and keeps customer data in memory',async t=>{
  const p=await pageFor(t,1440);
  await login(p);
  await p.locator('#catalog').waitFor();
  assert.equal(await p.locator('#create').count(),0);
  assert.equal(await p.locator('.categories button').count(),8);
  await p.locator('.hero img').evaluate(img=>img.decode());
  await shot(p,'servicios');
  await button(p,'Solicitar montaje de split').click();
  assert.equal(await field(p,'task').inputValue(),'install');
  await customer(p);
  await button(p,'Servicios').click();
  await button(p,'Ver todos').click();
  const dialog=p.getByRole('dialog');
  assert.equal(await dialog.locator('button[data-job]').count(),11);
  await shot(p,'todos');
  await dialog.getByText('Levantamiento previo',{exact:true}).click();
  assert.equal(await field(p,'task').inputValue(),'survey');
  assert.equal(await field(p,'name').inputValue(),'Cliente de prueba');
  await button(p,'Servicios').click();
  await button(p,'Continuar pedido').click();
  assert.equal(await field(p,'task').inputValue(),'survey');
  await button(p,'Limpiar formulario').click();
  await p.getByRole('dialog').getByText('Descartar borrador').click();
  await p.locator('dialog').waitFor({state:'detached'});
  await button(p,'Servicios').click();
  for(const width of [1280,1024,900,810,768,430,390,375,360,320]){
    await p.setViewportSize({width,height:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'catalog at '+width);
    assert.ok(await p.locator('.service-brand').evaluate(brand=>{
      const r=brand.getBoundingClientRect(),hero=brand.closest('.hero').getBoundingClientRect();
      return brand.textContent==='Para Tu Hogar.'&&r.right<hero.right&&r.height<parseFloat(getComputedStyle(brand).lineHeight)*1.1;
    }),'the entire brand fits on the second line at '+width);
    if([1024,768,390,320].includes(width))await shot(p,'servicios-'+width);
  }
  await button(p,'Ver todos').click();
  await dialog.getByText('Mantenimiento básico',{exact:true}).click();
  assert.equal(await field(p,'task').inputValue(),'maintenance');
  await field(p,'recurring').waitFor();
  await button(p,'Servicios').click();
  for(const [name,service,task] of [
    ['Montaje de split','climate','install'],['Desmontaje','climate','remove'],
    ['Mantenimiento','climate','maintenance'],['Reparación','climate','repair'],
    ['Dictamen','climate','diagnosis'],['Instalación solar','solar','install'],
    ['Revisión solar','solar','review'],['Mensajería','delivery','freight']
  ]){
    await button(p,name).click();
    assert.equal(await field(p,'task').inputValue(),task);
    assert.equal(await p.locator('[data-service][aria-pressed=true]').getAttribute('data-service'),service);
    await button(p,'Servicios').click();
  }
  await button(p,'Crear pedido').click();
  await field(p,'goods').waitFor();
});

test('admin settings link opens service pricing and eleven unset commission rules',async t=>{
  const p=await pageFor(t,1280);
  await p.goto(url+'/servicios.html#configuracion');
  await login(p);
  await p.getByRole('heading',{name:'Configuración de servicios'}).waitFor();
  await shot(p,'ajustes');
  await button(p,'Comisiones').click();
  const options=p.locator('#commissions select');
  assert.equal(await options.count(),11);
  assert.ok(await options.evaluateAll(list=>list.every(s=>s.value==='')));
  assert.equal(await p.locator('#commissions input:enabled').count(),0);
  await shot(p,'comisiones');
  const mode=field(p,'type-solar.install'),value=field(p,'value-solar.install');
  const save=button(p,'Guardar comisiones');
  await mode.selectOption('percent');
  assert.equal(await value.inputValue(),'');
  await value.fill('101');
  assert.equal(await value.evaluate(input=>input.validity.valid),false);
  await value.fill('1.23');
  await button(p,'Tarifas').click();
  await button(p,'Comisiones').click();
  assert.equal(await value.inputValue(),'1.23');
  await save.click();
  await p.getByText(/Configuración guardada/).first().waitFor();
  await p.reload();
  await button(p,'Comisiones').click();
  assert.equal(await mode.inputValue(),'percent');
  assert.equal(await value.inputValue(),'1.23');
  await mode.selectOption('fixed');
  assert.equal(await value.inputValue(),'');
  await mode.selectOption('');
  await save.click();
  await p.getByText(/Configuración guardada/).first().waitFor();
  for(const width of [320,390,768]){
    await p.setViewportSize({width,height:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'settings at '+width);
    if(width===390)await shot(p,'comisiones-movil',false);
  }
});

test('admin edits battery bands, productivity and refrigeration rates with responsive previews',async t=>{
  const p=await pageFor(t,390);
  await login(p);
  await button(p,'Ajustes').click();
  for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:850});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'pricing at '+width);
  }
  await field(p,'coldMaintenance').fill('19');
  await field(p,'batteryMax1').fill('5.12');
  assert.ok(await field(p,'batteryPrice1').evaluate(el=>el.required));
  await field(p,'batteryPrice1').fill('20');
  await button(p,'Añadir tramo').click();
  await field(p,'batteryMax2').fill('4');
  assert.equal(await field(p,'batteryMax2').evaluate(el=>el.validity.valid),false);
  await field(p,'batteryMax2').fill('16');
  await field(p,'batteryPrice2').fill('40');
  await field(p,'batteriesPerDay').fill('2');
  await button(p,'Guardar tarifas').click();
  await p.getByText(/Tarifas guardadas/).waitFor();
  assert.equal(Number(await field(p,'batteryMax1').inputValue()),5.12);
  await button(p,'Nuevo pedido').click();
  await field(p,'task').selectOption('maintenance');
  await field(p,'equipment').selectOption('fridge');
  assert.equal(await field(p,'tons').count(),0);
  await field(p,'applianceModel').fill('Modelo de ejemplo');
  await field(p,'quantity').fill('2');
  assert.match(await p.locator('#quote').innerText(),/38,00 USD/);
  await shot(p,'refrigeracion');
  await field(p,'task').selectOption('install');
  assert.ok(await field(p,'tons').isVisible());
  await p.locator('[data-service=solar]').click();
  for(const [key,value] of Object.entries({panels:'18',power:'3',batteries:'2',capacity:'5.12'}))await field(p,key).fill(value);
  assert.match(await p.locator('#quote').innerText(),/820,00 USD/);
  assert.match(await p.locator('#quote').innerText(),/3 días/);
  await field(p,'capacity').fill('10');
  assert.match(await p.locator('#quote').innerText(),/860,00 USD/);
  await shot(p,'instalacion');
  await customer(p);
  await button(p,'Crear pedido de prueba').click();
  await p.locator('.duration').waitFor();
  assert.match(await p.locator('.ticket').innerText(),/860,00 USD/);
});
