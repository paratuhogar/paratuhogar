// Browser coverage of the real panel and gateway client. All responses and writes are local.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const host='https://panel.invalid';
const parent={id:'root',nombre:'Ana Morales',telefono:'55555555',estado:'activo',rol:'admin'};
const names=['Laura Díaz','Miguel Suárez','Sofía Peña','Ernesto Ramos','Irene Pérez','Marcos León','Daniel Ríos','Lucía Campos','David Vega','Rocío Ruiz'];
const products=['Refrigerador Royal 7.3 pies','Batidora de cristal EKO','Ventilador de pedestal 16 pulgadas','Minibar Rudenko 3.2 pies'];
const clients=['Claudia Torres','Andrés Castillo','Daniela Ruiz','José Luis Pérez','Isabel García','José Sánchez','Marta López'];
const created_at='2026-12-24T18:00:00Z';
const members=names.map((nombre,i)=>({nombre,id:'m'+i,parent_id:'root',telefono:'5555000'+i,created_at,estado:i<7?'activo':i===7?'bloqueado':'pendiente_subgestor'}));
const order=i=>({id:'p'+i,cliente:clients[i%7],telefono:'55550200',direccion:'Calle 12, n.º 184, entre 5ta y 7ma',municipio:'Playa',producto:products[i%4],created_at,
 total:[380,45,52,200][i%4],ci:'00000000000',orden_dia:'CA-'+(1826-i),comision_total:15,comision_subgestor:9,subgestor_nombre:names[i%7],subgestor_id:'m'+(i%7),parent_gestor_id:parent.id,gestor:parent.nombre});
let queue=clients.slice(0,5).map((n,i)=>({...order(i),review_version:'a'.repeat(32)}));
const orders=Array.from({length:13},(_,i)=>({...order(i+7),fecha:created_at,estado:i<11?'Entregado':'Pendiente',pago_subgestor:i<7?'Pendiente':'Pagado'}));
const requests=[],errors=[];
let offline=false,profile=parent;
async function intercept(route) {
 const req=route.request(),url=new URL(req.url()),file=url.pathname.slice(1);
 if(url.origin===host && /^(subgestores\.html|css\/|js\/|assets\/)/.test(file)&&fs.existsSync(file)) return route.fulfill({path:file});
 const reply=data=>route.fulfill({json:{data,error:null}});
 if(file==='rest/v1/short_links')return route.fulfill({json:[{slug:url.searchParams.get('original_url').includes('/gestores.html')?'bienvenida':'registro'}]});
 if(file!=='functions/v1/secure-data')return route.abort();
 const body=req.postDataJSON();
 requests.push(body);
 if(body.action==='session')return reply({profile,expiresAt:new Date(Date.now()+3600000).toISOString()});
 if(body.action==='subgestor_review'){
  if(body.operation==='list')return reply({rows:queue.slice(body.offset,body.offset+50).concat({...order(501),parent_gestor_id:'other',cliente:'Otra red'}),hasMore:queue.length>body.offset+50});
  const row=queue.find(r=>r.id===body.id);
  assert.equal(body.expected,row.review_version);
  if(body.operation==='edit')Object.assign(row,body.changes);
  else queue=queue.filter(r=>r.id!==body.id);
  return reply({id:body.id});
 }
 const team=body.table==='gestores';
 assert.ok(['gestores','pedidos'].includes(body.table));
 assert.ok(body.filters.some(f=>f.column===(team?'parent_id':'gestor')&&f.value===(team?parent.id:parent.nombre)));
 if(!team && offline)return route.fulfill({json:{error:{message:'simulated'}}});
 const rows=team?members:orders;
 if(body.op==='select')return reply(rows.slice(body.range[0],body.range[1]+1));
 const item=rows.find(row=>row.id===body.filters.find(f=>f.column==='id').value);
 if(body.op==='delete')rows.splice(rows.indexOf(item),1);
 else Object.assign(item,body.values);
 return reply(item);
}
(async()=>{
 const browser=await (process.env.PTH_WEBKIT?webkit:chromium).launch();
 const page=await browser.newPage({viewport:{width:1440,height:940},locale:'es-ES'});
 page.setDefaultTimeout(4000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.route('**/*',intercept);
 await page.addInitScript(()=>{
  localStorage.setItem('pth_secure_token','a'.repeat(64));
  localStorage.setItem('pth_secure_token_expires_at',String(Date.now()+3600000));
  window.open=url=>{window.lastUrl=url;return {location:{set href(value){window.lastUrl=value;}}}};
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
 });
 const shot=async name=>{
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(175);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
  if(process.env.VOUT)await page.screenshot({path:path.join(process.env.VOUT,name+'.png'),fullPage:true});
 };
 const click=selector=>page.locator(selector).first().click();
 const text=selector=>page.locator(selector).first().innerText();
 const ready=()=>page.waitForFunction(()=>!writing && !parentReviewBusy && document.querySelector('#desk[aria-busy=false]'));
 const resize=(width,height=844)=>page.setViewportSize({width,height});
 try {
  await page.goto(host+'/subgestores.html');await ready();
  assert.equal(await text('#counter-pedidos'),'5');
  assert.equal(await text('#counter-equipo'),'8');
  assert.equal(await text('#counter-solicitudes'),'2');
  assert.match(await text('#counter-nominas'),/63/);
  assert.equal(requests.length,4);
  await shot('escritorio');
  await resize(390);await shot('movil');
  await click('.entry');await shot('detalle');
  await click('.mobile-back');
  await page.fill('#query','andres');assert.equal(await page.locator('.entry').count(),1);
  await click('.entry');await click('[data-action=edit]');await page.fill('#edit-vuelto','100');await click('#editor .primary');
  await page.waitForSelector('#editor',{state:'hidden'});await ready();
  assert.match(queue[1].direccion,/VUELTO: 100/);
  await click('.mobile-back');assert.equal(await page.inputValue('#query'),'andres');
  await page.fill('#query','');await click('#tab-equipo');await click('.entry');await click('[data-action=history]');
  await shot('equipo');await click('[data-action=chat]');assert.match(await page.evaluate(()=>window.lastUrl),/phone=5355550000/);
  await click('[data-action=status]');await ready();assert.equal(members[0].estado,'bloqueado');
  await click('[data-action=status]');await ready();assert.equal(members[0].estado,'activo');
  await click('#tab-nominas');await page.selectOption('#filter','pagado');assert.equal(await page.locator('.entry').count(),4);
  await page.selectOption('#filter','pendiente');assert.equal(await page.locator('.entry').count(),7);
  await click('.entry');await shot('nomina');
  await click('[data-action=voucher]');assert.match(await page.evaluate(()=>decodeURIComponent(window.lastUrl)),/NUEVO PEDIDO/);
  const beforePay=requests.length;
  await click('[data-action=pay]');await ready();assert.match(await text('#counter-nominas'),/54/);
  assert.deepEqual(requests.slice(beforePay).map(r=>r.op),['update','select']);
  await click('#tab-solicitudes');await click('.entry');await click('[data-action=accept]');await ready();assert.equal(members[8].estado,'activo');
  assert.equal(await text('#counter-solicitudes'),'1');
  await click('#invite');await page.waitForFunction(()=>document.querySelector('#input-invite-link').value.endsWith('s=bienvenida'));
  await click('summary');await click('[onclick="copiarLinkRegistroDirecto()"]');assert.match(await page.evaluate(()=>window.copied),/s=registro$/);
  await page.selectOption('#channel','facebook');await click('[onclick^="copyField"]');assert.match(await page.evaluate(()=>window.copied),/s=bienvenida/);
  await click('#btn-toggle-grupos-web');await page.fill('#group-search','Timbirichi');assert.ok(await page.locator('#grid-grupos-whatsapp a').count());
  await click('#btn-toggle-grupos-web');await resize(1320,950);await shot('invitar');
  await click('#tab-aprobaciones');await click('[data-action=approve]');await ready();assert.equal(queue.length,4);
  await click('[data-action=reject]');await page.fill('#reason','Duplicado');await click('#reject-form .danger');await ready();
  assert.equal(queue.length,3);
  offline=true;await click('#refresh');await ready();assert.equal(await text('#counter-nominas'),'—');
  offline=false;await click('#errors button');await ready();assert.equal(await text('#errors'),'');
  queue=Array.from({length:56},(_,i)=>({...order(i),review_version:'a'.repeat(32)}));queue[0].cliente='<img src=x onerror=alert(1)>';
  await click('#refresh');await ready();assert.equal(await text('#counter-pedidos'),'56');assert.equal(await page.locator('#desk img').count(),0);
  await click('#next');assert.equal(await text('#page'),'2 de 4');
  queue=[];await click('#refresh');await ready();await shot('vacio');
  for (const width of [320,360,412,768,1024]){
   await resize(width);await click('#tab-equipo');await shot('equipo-'+width);await click('#invite');await shot('invitar-'+width);
  }
  await resize(320);await click('#tab-equipo');await click('.entry');await shot('perfil-320');
  await click('#help');await click('#advance');await page.keyboard.press('Escape');assert.ok(!await page.isVisible('#tour'));
  await page.evaluate(()=>{localStorage.removeItem('pth_secure_token');dispatchEvent(new StorageEvent('storage',{key:'pth_secure_token'}))});
  assert.equal(await page.locator('.entry').count(),0);
  for (profile of [{...parent,parent_id:'other'},{...parent,estado:'bloqueado'},null]){
   const count=requests.length;
   await page.reload();await page.waitForSelector('#alert-access-denied');
   assert.equal(requests.length,count+1);
  }
  assert.deepEqual(errors,[]);console.log('PASS Subgestores • 7 anchos, roles, cola, pagos, invitaciones, errores y sesión');
 }catch(e){console.error(errors,(await text('body')).slice(-350),requests.slice(-2));throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
