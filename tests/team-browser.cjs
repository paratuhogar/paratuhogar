const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs');
const jsQR=require('jsqr');
const id=n=>'12345678-1234-4111-8111-'+String(n).padStart(12,'0');
const owner={id:id(1),nombre:'Ana Morales',telefono:'55555555',estado:'activo',teamVersion:2};
const child={id:id(2),parent_id:owner.id,nombre:'Leo',estado:'activo',telefono:'55556666',created_at:'2026-11-20'};
const applicant={...child,id:id(3),estado:'pendiente_subgestor',nombre:'Rosa'};
test('equipo comercial móvil · QR, informes, seguimiento y recibos',async t=>{
 const browser=await require('playwright')[process.env.PTH_WEBKIT?'webkit':'chromium'].launch();
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:740}});
 page.setDefaultTimeout(4500);
 const errors=[],calls=[],receipts=[],notes=[];
 let empty=true;
 const rows=Array.from({length:16},(_,i)=>({id:id(i+10),member_id:child.id,subgestor_nombre:'Leo',estado:'Entregado',orden_dia:'A'+i,fecha:'2026-12-21',comision_subgestor:4,comision_total:8,total:50,cliente:'Cliente',producto:'Cocina',matches:16}));
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.addInitScript(()=>{
  localStorage.setItem('pth_secure_token','a'.repeat(64));
  localStorage.setItem('pth_secure_token_expires_at',String(Date.now()+3600000));
 });
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url()),file=url.pathname.slice(1);
  if(url.origin==='https://team.invalid'&&fs.existsSync(file))return route.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
  if(file==='rest/v1/short_links')return route.fulfill({json:[{slug:'abc1234'}]});
  if(file!=='functions/v1/secure-data')return route.abort();
  const b=req.postDataJSON(),reply=data=>route.fulfill({json:{data,error:null}});
  calls.push(b.operation||b.action);
  if(b.action==='session')return reply({profile:owner,expiresAt:new Date(Date.now()+3600000).toISOString()});
  if(b.action==='subgestor_review')return reply({rows:[]});
  if(b.action==='query'){assert.equal(b.table,'gestores');assert.doesNotMatch(b.columns,/password|\*/);return reply([child,applicant]);}
  switch(b.operation){
   case 'summary':if(empty)return reply({members:[],visits:{pagina:5,estado:2},notes:[],totals:[],due:0});
    return reply({members:b.roster?[child,applicant]:null,notes,due:receipts.length?0:64,totals:[{member_id:child.id,orders:16,delivered:16,pending:0,due:receipts.length?0:64}]});
   case 'report':return reply({rows:[{recent:true,orders:16,delivered:16,volume:800,subgestor_nombre:'Leo'}]});
   case 'history':return reply(rows.slice(b.offset,b.offset+10));
   case 'notes':notes.push({...b,member_id:b.member});return reply(true);
   case 'due':return reply(rows);
   case 'payroll':return reply(rows.slice(b.offset,b.offset+15));
   case 'pay':
    assert.equal(b.amount,64);assert.equal(b.ids.length,16);
    receipts.push({id:id(54),member_id:b.member,details:{seller:'Leo',owner:'Ana',...b},amount:b.amount,items:rows.map(r=>({ref:r.orden_dia,cut:4}))});
    return reply(receipts[0]);
   case 'receipts':return reply(receipts);
   default:throw Error(b.action);
  }
 });
 const click=sel=>page.locator(sel).first().click();
 const shot=async name=>{
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
  if(process.env.VOUT)await page.screenshot({path:process.env.VOUT+'/'+name+'.png'});
 };
 await page.goto('https://team.invalid/subgestores.html');
 await page.waitForSelector('#desk[aria-busy=false]');
 assert.deepEqual([...calls].sort(),['list','session','summary']);
 await click('#detail button:has-text("Revisar solicitudes")');
 assert.equal(await page.innerText('#dock [data-tab=solicitudes]'),'Solicitudes');
 assert.match(await page.innerText('#detail'),/7 visitas registradas · 0 registros/);
 assert.match(await page.innerText('#detail'),/Tú apruebas/);
 await shot('sin-solicitudes');
 await click('[data-action=direct]');
 await page.waitForSelector('#direct-registration[open] input');
 assert.ok(await page.inputValue('#input-direct-invite-link'));
 await click('#close-invite');
 empty=false;
 const previous=calls.length;
 await click('[data-action=refresh-team]');
 await page.waitForFunction(()=>document.getElementById('counter-solicitudes').textContent==='1');
 assert.deepEqual(calls.slice(previous),['summary']);
 await click('#overview');await page.getByText('$800',{exact:false}).first().waitFor();await shot('resultados');
 await click('#invite');await page.waitForFunction(()=>document.querySelector('#message').value.includes('s=abc1234'));
 await click('[data-share=qr]');await page.waitForSelector('#poster');await shot('codigo');
 const png=require('pngjs').PNG.sync.read(Buffer.from(await page.locator('#poster').evaluate(c=>c.toDataURL().split(',')[1]),'base64'));
 assert.equal(jsQR(png.data,png.width,png.height).data,'https://team.invalid/index.html?s=abc1234&canal=qr');
 await click('#tool .topline button');await click('[data-share=art]');await page.selectOption('#size',{index:3});await shot('poster');
 await click('#tool .topline button');await click('#video');await page.waitForSelector('.sh #download[href]');await click('.sh header button');
 await click('#tab-solicitudes');await click('.entry');await click('[data-action=decline]');
 await page.fill('#note','Revisar después');await click('#follow button');
 await page.waitForFunction(()=>document.querySelector('#counter-solicitudes').textContent==='0');
 await click('[data-action=archived]');await page.waitForSelector('.entry');
 assert.equal(await page.inputValue('#filter'),'Archivada');
 await page.selectOption('#filter','Archivada');await page.waitForSelector('.entry');
 await click('#tab-equipo');await click('.entry');await click('[data-action=history]');await page.waitForSelector('.sale');await shot('perfil');
 await click('#tab-nominas');await page.waitForSelector('.entry');await click('#next');await page.waitForFunction(()=>document.querySelector('#page').textContent==='2 de 2');
 await click('#batch');await page.waitForSelector('#settle');await shot('pago');
 await click('#settle button');await page.waitForSelector('#csv');assert.match(await page.innerText('#tool pre'),/64/);assert.doesNotMatch(await page.innerText('#tool pre'),/gestor/i);
 await click('#tool .topline button');await click('#receipts');await click('[data-slip]');await page.waitForSelector('#csv');
 assert.deepEqual(errors,[]);
});
