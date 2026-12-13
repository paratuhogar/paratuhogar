import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium,webkit} from 'playwright';
import {fixture} from './fixtures/new-checkout.mjs';
import {createHandler} from '../supabase/functions/secure-data/handler.mjs';
import {startPointsPostgres} from './helpers/points-postgres.cjs';
import {readFile,mkdir} from 'node:fs/promises';

let pg,server,url,browser;
const snapshots=process.env.PTH_PILOT_SCREENSHOTS;
const admin={id:randomUUID(),nombre:'Administración Demo',estado:'activo',rol:'superadmin',parent_id:null};
const token='c'.repeat(64);
let role;
before(async()=>{
  const {createPreview}=await import('../scripts/service-preview.mjs');
  pg=await startPointsPostgres();
  await pg.query(await readFile(new URL('../supabase/migrations/20261213212150_service_orders_pilot.sql',import.meta.url),'utf8'));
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
  for(const [k,v] of Object.entries({name:'Cliente de prueba',phone:'50000000',municipality:'Playa',address:'Calle de ejemplo'}))await field(p,k).fill(v);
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

test('web entry uses the panel session and secure-data, with access revoked on the next operation',async t=>{
  const origin='https://paratuhogar.org';
  const context=await browser.newContext({locale:'es-ES',serviceWorkers:'block'});
  t.after(()=>context.close());
  const f=await fixture(),actor={...admin,id:randomUUID()};
  Object.assign(f.rows.gestores[0],actor);
  f.rows.pth_secure_sessions[0].gestor_id=actor.id;
  await pg.query('insert into gestores(id,nombre,rol) values($1,$2,$3)',[actor.id,actor.nombre,actor.rol]);
  const db={...f.db,async rpc(name,{p_actor_id,p_operation,p_body}){
    assert.equal(name,'pth_service_pilot');
    assert.equal(p_actor_id,actor.id);
    const r=await pg.service('select public.pth_service_pilot($1,$2,$3) result',[p_actor_id,p_operation,p_body]);
    return {data:r.rows[0].result,error:null};
  }};
  const handle=createHandler({db}),actions=[];
  // Every request stays local. Only the browser's origin and session storage differ from the preview.
  await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin===origin){
      const res=await fetch(url+u.pathname);
      return route.fulfill({status:res.status,contentType:res.headers.get('content-type'),body:Buffer.from(await res.arrayBuffer())});
    }
    if(u.pathname!=='/functions/v1/secure-data')return route.abort();
    const body=req.postDataJSON();
    actions.push(body.operation||body.action);
    const res=await handle(new Request(req.url(),{method:'POST',headers:{...req.headers(),origin},body:req.postData()}));
    return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
  });
  await context.addInitScript(()=>localStorage.setItem('pth_secure_token','a'.repeat(64)));
  const p=await context.newPage();
  p.setDefaultTimeout(5500);
  await p.goto(origin+'/servicios.html');
  await p.getByRole('link',{name:'Volver al panel'}).waitFor();
  assert.deepEqual(actions,['session','config']);
  await button(p,'Nuevo pedido').click();
  await customer(p);
  await field(p,'name').fill('Pedido de integración');
  await button(p,'Crear pedido de prueba').click();
  await p.getByText('Pedido de integración',{exact:true}).waitFor();
  await p.reload();
  await button(p,'Pedidos').click();
  await p.getByText('Pedido de integración',{exact:true}).waitFor();
  assert.deepEqual(actions.slice(2),['create','session','config','list']);
  f.rows.gestores[0].rol='gestor';
  await button(p,'Actualizar').click();
  await p.getByText(/reservad.*administraci/i).first().waitFor();
  assert.equal(await p.getByText('Pedido de integración',{exact:true}).count(),0);
  assert.equal(await button(p,'Ajustes').count(),0);
  await p.reload();
  await p.getByText(/reservad.*administraci/i).first().waitFor();
  assert.equal(await button(p,'Nuevo pedido').count(),0);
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
