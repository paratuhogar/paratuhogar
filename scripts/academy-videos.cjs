// Capture with the actual site, a synthetic seller, intercepted requests and no live checkout.
if(require.main===module&&process.argv.includes('--ci-visual')&&process.env.CI!=='true')process.exit(0);
const {chromium}=require('playwright');
const {startFixture}=require('../tests/fixtures/offline-normal-http.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const work=process.env.PTH_VIDEO_WORK||fs.mkdtempSync(path.join(os.tmpdir(),'pth-clips-'));
const dest='assets/academia';
const checking=process.argv.includes('--check-visual')||process.argv.includes('--ci-visual');
const visual=require('./academy-visual.cjs');
const assets=['252f738fdaf6e5ef','3cca6262fb70530c'];
const image=i=>'img_productos/optimized/'+assets[i]+'-360.webp';
const products=assets.map((_,i)=>({id:'p'+i,nombre:i?'Refrigerador Royal':'Ventilador de mesa',categoria:i?'MUNDO FRIO':'HOGAR',disponible:'SI',precio:i?370:55,comision:5,thumbnail:i+'.jpg',garantia:'1 año',descripcion:'Ejemplo de catálogo',created_at:new Date().toISOString()}));
const actor={id:'11111111-1111-4111-a111-111111111111',nombre:'Demo',telefono:'55555555',rol:'gestor',estado:'activo'};
const config={published:{'climate.install':{type:'fixed',value:5},'solar.install':{type:'fixed',value:5}},zones:[],rates:{install1:2000,"install1.5":2500,install2:3000}};
const tasks={
 inicio:[['#qo-more','Abre Más'],['#qo-sheet [data-target=tab-dash]','Entra en Mi dashboard'],['#dp-academy','Vuelve a la Academia']],
 cliente:[['#sort-selector-public','Ordena por menor precio'],['.sf-card [data-shop=add]','Añade un producto disponible'],['#sf-cart .sf-primary','Revisa la solicitud de compra']],
 cartera:[['.sd input[name=query]','Busca por teléfono o por nombre sin tildes'],['.sd [data-desk="view:0"]','Comprueba el contacto y abre su ficha']],
 gestion:[['.dp-order [data-order-action=options]','Abre Opciones en un pedido entregado'],['.dp-order [data-order-action=repeat]','Revisa antes de repetir el pedido']],
 campanas:[['.cp-fields select','Elige dónde vas a publicar'],['.cp-fields input','Ponle un nombre a la campaña'],['.cp-create button[type=submit]','Crea el enlace para ese canal']],
 cotizar:[['#dp-store','Entra en Mi tienda y ventas'],['.sh [data-do=tab-offers]','Abre Cotizar y compartir'],['.sh [data-do^="pick:"]','Selecciona un equipo para la cotización'],['.sh button[type=submit]','Revisa el total antes de crear el enlace']],
 seguimiento:[['.sh [data-do=tab-offers]','Entra en Cotizar y compartir'],['.sh [data-do^="remind:"]','En Mis enlaces pulsa Recordar'],['.sh input[name=due]','Elige cuándo retomar la oferta']],
 historial:[['#btn-dash-pedidos','Entra en Pedidos'],['.dp-order [data-order-action=options]','Abre las opciones del pedido'],['.dp-order [data-order-action=download]','Descarga la factura en PDF']],
 garantia:[['.dp-order:has([data-state=Entregado]) [data-order-action=options]','Busca una entrega y abre Opciones'],['.dp-order [data-order-action=warranty]','Inicia el reporte de garantía']],
 precios:[['#btn-dash-precios','Abre Precios'],['#dp-prices-filter input','Busca por modelo o categoría'],['#dp-prices-filter select','Filtra por tipo de precio']],
 resultados:[['#btn-dash-rendimiento','Entra en Resultados'],['#gr-dates [data-days="30"]','Elige los últimos 30 días'],['#gr-available','Deja solo los disponibles'],['#gr-sort [data-sort="commission"]','Ordena por comisión acumulada'],['#gr-rows .gr-product:first-child [data-view]','Revisa entregas y abre la ficha']],
 ranking:[['#btn-dash-resumen','Abre Inicio del panel'],['#gestor-ranking .ranking-rules summary','Consulta cómo cuenta cada entrega']],
 actividad:[['#btn-dash-resumen','Abre Inicio en Mi dashboard'],['#rw-open','Toca Mis puntos junto a Saldo'],['.rw [data-rw=list][data-id=disputes]','Consulta tus reclamaciones'],['.rw-dispute summary','Explica la diferencia con la referencia']],
 puntos:[['#btn-dash-resumen','Abre Inicio en Mi dashboard'],['#pth-points-open','Toca la tarjeta Mis puntos'],['#rw-rules summary','Comprueba qué ventas suman'],['.rw [data-tab=prizes]','Compara los premios disponibles'],['.rw [data-rw=goal]','Elige una meta sin gastar puntos']],
 equipo:[['#invite','Pulsa Invitar en Mi equipo'],['#tour-recruitment-box details summary','Despliega el registro directo'],['button[onclick="copiarLinkRegistroDirecto()"]','Copia el enlace para tu comercial']],
 conexion:[['#btn-dash-mas','Abre Más en el panel'],['#dp-connection','Entra en Conexión y ahorro de datos'],['#pth-offline-help summary','Consulta cómo trabajar sin conexión']],
 ayuda:[['#title','Resume el problema'],['#workflow','Explica qué pasó y cómo repetirlo'],['#screenshot','Adjunta solo capturas sin datos privados']],
 buscar:[['.qo-tools','Abre Filtros'],['#qo-sheet [data-value=precio_asc]','Elige Menor precio'],['#qo-apply','Muestra los equipos ordenados']],
 favoritos:[['.qo-card [data-qa=favorite]','Marca la estrella'],['[data-collection=favorites]','Consulta tus favoritos']],
 oferta:[['.qo-card [data-qa=more]','Abre las opciones del equipo'],['#qo-menu [data-option=link]','Copia el enlace de tu cuenta']],
 pedido:[['.qo-card [data-qa=add]','Añade el equipo'],['.qo-card [data-qa=plus]','Aumenta a dos unidades'],['#qo-summary [data-review]','Revisa el pedido antes de continuar']],
 comparar:[['.qo-card [data-qa=compare]','Marca el primer equipo'],['.qo-card [data-qa=compare] >> nth=1','Selecciona el segundo'],['#qc-tray [data-c=show]','Abre la comparación']],
 entrega:[['#qo-rates-open','Abre Mensajería'],['#qr-areas','Elige el municipio'],['#qr-search','Busca el reparto']],
 difusion:[['#qo-more','Abre Más'],['#qo-sheet [data-target=btn-copy-bulk]','Elige Crear mensaje']],
 tienda:[['#qo-more','Abre Más'],['#qo-sheet [data-target=tab-dash]','Entra en Mi dashboard'],['#dp-links [onclick*=copyGestorStoreLink]','Copia el enlace de tu tienda']],
 comisiones:[['#gestor-balance','Abre tu saldo'],['[data-commission-filter=paid]','Consulta las comisiones liquidadas'],['[data-commission-filter=pipeline]','Revisa las ventas en proceso']],
 studio:[['.pth-studio-product-choice','Selecciona un equipo'],['.ms-next','Abre el editor'],['.ms-formats button:nth-child(2)','Elige el formato vertical']],
 servicios:[['#directory','Abre todos los servicios'],['dialog [data-group=climate][data-job=install]','Elige Montaje de split']],
 solar:[['#directory','Abre todos los servicios'],['dialog [data-group=solar][data-job=install]','Elige Instalación solar']]
};
async function tab(browser,f,key){
 const client=key==='cliente',staticView={equipo:'subgestores.html',ayuda:'feedback.html'}[key];
 const external=['studio','servicios','solar'].includes(key),studio=key==='studio';
 const page=await browser.newPage({viewport:{width:390,height:734},hasTouch:true,isMobile:true,serviceWorkers:'block',locale:'es-ES',reducedMotion:'reduce'});
 page.setDefaultTimeout(5500);
 page.on('dialog',d=>d.dismiss());
 page.on('pageerror',e=>console.error('page',e.message));
 await page.addInitScript(({actor,token,until,client})=>{
  if(client)return;
  for(const k of ['pth_intro_vista','pth_entry_logged'])sessionStorage.setItem(k,'true');
  for(const k of ['info_precios_v1','sl_tutorial_completed_v1','pth_subgestor_onboarding_v1'])localStorage.setItem(k,'true');
  localStorage.setItem('pth_secure_token',token);localStorage.setItem('pth_secure_token_expires_at',String(until));
  localStorage.setItem('pth_session',JSON.stringify({data:{...actor,password:'__session__'},name:actor.nombre,isAdmin:false}));
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}});
  window.open=()=>{throw Error('External navigation blocked')};
 },{client,actor:external?actor:f.actors.a,token:f.tokens.a,until:f.until});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),file=url.pathname.slice(1);
  // Isolate the actual form markup. No feedback submissions or live invitation links.
  if(staticView&&file===staticView){
   let html=fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
   if(key!=='equipo')html=html.replace('</head>','<link rel="stylesheet" href="/css/home-fonts.css"></head>');
   return route.fulfill({body:html,contentType:'text/html'});
  }
  if(file.endsWith('/sales-hub')&&req.postDataJSON().op==='desk-clients')return route.fulfill({json:{data:{rows:[{name:'Ana · Ejemplo',phone:'53 •••• ••••',orders:3,delivered:2,amount:110,matches:1}]}}});
  if(file.endsWith('/sales-hub')&&req.postDataJSON().op==='campaign-stats')return route.fulfill({json:{data:{rows:[]}}});
  if(file.endsWith('/sales-hub'))return route.fulfill({json:{data:{sets:[{id:'ejemplo',title:'Oferta de ventilador',kind:'quote',items:[{id:'pA',qty:1}]}],orders:[],requests:[],reviews:[],today:new Date().toISOString().slice(0,10),due:{}}}});
  if(req.method()==='POST'&&file.endsWith('/secure-data')){
   const body=req.postDataJSON();
   if(body.action==='points_wallet'&&body.operation==='rewards'&&['inicio','tienda','cotizar','historial','precios','ranking','resultados','conexion','puntos','actividad','comisiones'].includes(key)&&['badge','center','disputes'].includes(body.payload?.screen)){
    const data={rows:[],cfg:{enabled:true,team:true,settlement:true,visit_bonus:1,creative_bonus:10,creative_cap:3},available:8,approved:1,
     today:'2026-12-23',clicks:160,team:[],pending_orders:[],challenges:[],exchanges:[],creations:[],gallery:[],
     prizes:[{id:'demo',name:'Ventilador de mesa',price:12,remaining:2,starts:'2026-12-01',ends:'2026-12-31'}]};
    return route.fulfill({json:{data,error:null}});
   }
   if(body.action==='points_wallet')return route.fulfill({json:{data:{balance:8,pending:2,reversed:0,enabled:true,movements:[]},error:null}});
   if(body.action==='ranking'){
    const self={id:f.actors.a.id,rank:1,participates:true,identityReliable:true,count:4,lifetimeCount:5,alias:'Demo',nextHigherCount:null};
    return route.fulfill({json:{data:{self,updatedAt:new Date().toISOString(),period:{kind:'created-delivered-30d',startDate:'2026-11-23',endDate:'2026-12-22',endAt:'2026-12-22T19:00:00Z'},nearby:[],top:[self],leaderCount:1},error:null}});
   }
  }
  if(external&&file.endsWith('/secure-data')){
   const body=req.postDataJSON();
   const data=body.action==='session'?{profile:actor}:body.action==='service_pilot'?config:body.table==='productos'?products:[];
   return route.fulfill({json:{data,error:null}});
  }
  if(file.endsWith('/studio-library'))return route.fulfill({json:{items:{},revision:0,saved:false}});
  if(/(?:^|\/)[01]\.jpg$/.test(file)||file.includes('product-placeholder'))return route.fulfill({path:image(file.endsWith('1.jpg')?1:0),headers:{'access-control-allow-origin':'*'}});
  if(url.origin===f.origin&&!external){
   if(req.method()==='POST'&&req.postDataJSON()?.name?.startsWith('mis_'))return route.fulfill({json:{data:[],error:null}});
   if(!file.startsWith('assets/')&&!file.startsWith('img_productos/'))return route.continue();
  }
  if((url.origin==='https://academia.invalid'||url.origin===f.origin)&&/^(studio\.html|servicios\.html|js\/|css\/|assets\/|guias\/|img_productos\/|supabase\/functions\/secure-data\/service-model.mjs)/.test(file)&&fs.existsSync(file))
    return route.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
  return route.abort();
 });
 if(staticView){
  await page.goto(f.origin+'/'+staticView);
  await page.evaluate(key=>{
   if(key==='equipo'){
    document.querySelector('#parent-dashboard-content').classList.remove('hidden');
    document.querySelector('#loading').hidden=true;
    document.querySelector('#help').disabled=false;
    document.querySelector('#desk').hidden=true;
    document.querySelector('#tour-recruitment-box').hidden=false;
    document.querySelector('#invite').onclick=()=>{
     document.querySelector('#tab-aprobaciones').setAttribute('aria-pressed','false');
     document.querySelector('#invite').setAttribute('aria-pressed','true');
    };
    document.querySelectorAll('#sections strong').forEach(n=>n.textContent='0');
    document.querySelector('#counter-nominas').textContent='$0.00';
    document.querySelector('#message').value='Te invito a conocer mi equipo de Para Tu Hogar.\n\nhttps://ejemplo.invalid/equipo';
    document.querySelector('#label-parent-name').textContent='Comercial principal · Demo';
    document.querySelector('#input-invite-link').value='https://ejemplo.invalid/equipo';
    document.querySelector('#input-direct-invite-link').value='https://ejemplo.invalid/registro';
   }else{
    document.querySelector('#private').hidden=false;
    document.querySelector('#message').hidden=true;
   }
  },key);
  await page.addStyleTag({content:'html{ text-rendering:geometricPrecision } input,select,textarea,button{ text-rendering:inherit }'});
  await page.evaluate(async key=>{
   const faces=await document.fonts.load('700 14px Manrope','Copiar');
   if(!faces.length)throw Error('Falta la tipografía local de '+key);
   await document.fonts.ready;
  },key);return page;
 }
 await page.goto(external?'https://academia.invalid/'+(studio?'studio.html':'servicios.html#gestion'):f.origin+'/');
 if(client){await page.locator('.sf-card').first().waitFor();return page}
 await page.locator(external?(studio?'.pth-studio-product-choice':'#directory'):'.qo-card').first().waitFor();
 if(['cartera','gestion','campanas','cotizar','seguimiento','historial','garantia','precios','ranking','resultados','puntos','actividad','conexion'].includes(key)){
  await page.evaluate(()=>showSection('dashboard'));
  await page.waitForSelector('#dp-store');
  if(key==='resultados'){
   await page.waitForFunction(()=>commissionAccount?.ordersReady&&!commissionAccount.loading);
   await page.clock.setFixedTime(new Date('2026-12-23T17:30:00Z'));
   await page.evaluate(()=>{
    const example=myOrdersData[0];
    myOrdersData=['Ventilador de mesa','Ventilador de mesa','Refrigerador Royal'].map((producto,i)=>({
     ...example,id:'venta-'+i,producto,fecha:'2026-12-'+(20+i)+'T12:00:00Z',total:i===2?370:55,comision_total:i===2?15:5
    }));
   });
  }
  if(key==='cartera'){await page.click('#dp-clients');await page.waitForSelector('.sd article')}
  if(key==='gestion')await page.click('#btn-dash-pedidos');
  if(key==='campanas'){
   await page.click('#dp-store');await page.click('.sh [data-do=tab-campaigns]');
   await page.waitForSelector('.cp-empty');
  }
  if(key==='seguimiento')await page.click('#dp-store');
  if(key==='garantia')await page.click('#btn-dash-pedidos');
  if(['gestion','garantia','historial'].includes(key))await page.evaluate(orders=>{myOrdersData=orders;renderMyOrdersList(orders)},f.f.rows.pedidos);
 }
 await page.evaluate(()=>document.fonts.ready);
 return page;
}
// The frame is cropped to the visual viewport. Hit testing and the fixed outline
// use layout coordinates, which can differ on mobile after scrolling or focusing.
function captureRect(n){
 const r=n.getBoundingClientRect();
 if(!n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))throw Error('El control no está a la vista: '+n.innerText);
 const v=window.visualViewport;
 return [r.x-(v?.offsetLeft||0),r.y-(v?.offsetTop||0),r.width,r.height].map(Math.round);
}
async function record(page,id,steps,check){
 const all=[],frames=[];
 for(const [index,[selector,caption]] of steps.entries()){
  if(selector.startsWith('.dp-order'))await page.evaluate(()=>{
   if(!document.querySelector('.dp-order'))renderMyOrdersList(myOrdersData);
  });
  const locator=page.locator(selector).first();
  await locator.waitFor();
  if(id==='servicios'||id==='solar'){
   if(!index)await page.addStyleTag({content:'body,button{ text-rendering:geometricPrecision }'});
   await page.evaluate(async()=>{
    await document.fonts.load('650 15px Manrope','Instalación solar');
    await document.fonts.ready;
   });
  }
  await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(260);
  if(!['studio','servicios','solar'].includes(id)){
   const examples=assets.map((_,i)=>'data:image/webp;base64,'+fs.readFileSync(image(i)).toString('base64'));
   await page.evaluate(async photos=>Promise.all(Array.from(document.querySelectorAll('.qo-photo img,.sf-card img'),async img=>{
    if(img.naturalWidth)return;
    img.parentElement.querySelectorAll('source').forEach(s=>s.remove());
    img.removeAttribute('srcset');img.loading='eager';img.src=photos[img.alt.includes('Royal')?1:0];await img.decode();
   })),examples);
  }
  // Use explicit framing for native inputs and for the directory, whose autofocus can
  // otherwise scroll a few pixels after the first paint depending on the operating system.
  if(index&&(id==='solar'||id==='servicios'))await locator.evaluate(n=>n.closest('dialog').scrollTo({top:0,behavior:'instant'}));
  const rect=await locator.boundingBox();
  if(id==='equipo'||(id==='ayuda'&&index<2)||rect.y<70||rect.y+rect.height>656)
   await locator.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForTimeout(160);
  const [x,y,w,h]=await locator.evaluate(captureRect);
  assert.ok(x>=-1&&x+w<=392&&y>=0&&y+h<=736);
  assert.doesNotMatch(await page.locator('body').innerText(),/PRIVATE_|Synthetic seller|535000000|5351111111|11111111111|5352222222/);
  frames.push({caption,rect:[x,y,w,h]});
  const shots=[];
  for(const stage of check?[0]:[0,1,2]){
   await locator.evaluate((n,stage)=>{
    const p=n.closest('dialog')||document.body;
    p.querySelector('.capture-overlay')?.remove();
    const r=n.getBoundingClientRect(),d=document.createElement('div');
    d.className='capture-overlay';
    d.style.cssText=`position:fixed;z-index:2147483000;pointer-events:none;border:3px solid #ffdb42;border-radius:13px;box-shadow:0 0 0 1px #714a00,0 0 0 1800px #061e405c;left:${Math.max(2,r.x-3)}px;top:${r.y-3}px;width:${Math.min(innerWidth-4,r.width+6)}px;height:${r.height+6}px;box-sizing:border-box`;
    const dot=document.createElement('i'),size=[20,13,26][stage];
    dot.style.cssText=`position:absolute;left:${Math.max(12,r.width-10)}px;top:${r.bottom>718?r.height-11:r.height-1}px;transform:translate(-50%,-50%);width:${size}px;height:${size}px;background:#ffcb24;border:3px solid white;border-radius:50%;box-shadow:0 0 0 2px #573700,0 0 0 ${stage===1?9:3}px #ffbd2288`;
    d.append(dot);p.append(d);
   },stage);
   const png=await page.screenshot({animations:'disabled'});
   if(!check&&stage===0)fs.writeFileSync(path.join(work,id+'-'+index+'.png'),png);
   if(check)await check(id,index,frames[index],png,()=>locator.screenshot({animations:'disabled',style:'.capture-overlay{visibility:hidden!important}'}));
   else shots.push(png);
  }
  if(!check)for(const n of [0,0,0,0,0,0,0,1,2,0,0,0])all.push(shots[n]);
  await page.evaluate(()=>document.querySelector('.capture-overlay')?.remove());
  if(index<steps.length-1){
   if(selector==='.sd input[name=query]')await locator.fill('Ana');
   else if(selector==='.cp-fields select')await locator.selectOption('estado');
   else if(selector==='.cp-fields input')await locator.fill('Freidoras de enero');
   else if(selector==='#sort-selector-public')await locator.selectOption('precio_asc');
   else if(selector==='#qr-areas')await locator.selectOption({index:1});
   else await locator.click();
   if(selector==='.ms-next')await page.waitForFunction(()=>document.querySelector('[data-preview] canvas')?.regions?.length);
  }
 }
 const file=id+'.mp4';
 if(!check&&!process.env.PTH_FRAMES_ONLY){
  execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','5','-f','image2pipe','-vcodec','png','-i','pipe:0','-an','-vf','scale=390:734:flags=lanczos','-c:v','libx264','-preset','slow','-crf',['campanas','cartera','gestion'].includes(id)?'32':['puntos','actividad','cotizar','resultados','inicio','tienda','garantia','historial','comisiones','pedido','cliente','comparar','entrega'].includes(id)?'31':'28','-g','12','-pix_fmt','yuv420p','-movflags','+faststart',path.join(work,file)],{input:Buffer.concat(all)});
 }
 return frames;
}
async function build(){
 fs.mkdirSync(work,{recursive:true});
 const check=checking?visual.checker(JSON.parse(fs.readFileSync(dest+'/clips.json')),tasks):null;
 const f=await startFixture();
 f.actors.a.nombre='Demo';f.f.rows.pedidos=[{id:'ejemplo',gestor:'Demo',cliente:'Cliente de ejemplo',estado:'Entregado',fecha:new Date().toISOString(),producto:'Ventilador de mesa',total:55,comision_total:5}];
 f.f.rows.productos.forEach((p,i)=>Object.assign(p,{...products[i],id:p.id,thumbnail:'https://academia.invalid/'+i+'.jpg',categoria:'HOGAR',mensajeria:'Mensajería por costo adicional'}));
 const browser=await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
 try{
  for(const [id,steps] of Object.entries(tasks)){
   if(!process.argv.includes('--ci-visual')&&process.env.PTH_ONLY&&!process.env.PTH_ONLY.split(',').includes(id))continue;
   let page;
   try{
    page=await tab(browser,f,id);
    const frames=await record(page,id,steps,check);
    if(!check)fs.writeFileSync(path.join(work,id+'.json'),JSON.stringify(frames));
    console.log('OK',id);
   }catch(e){
    console.error('FAIL',id,e.message.slice(0,400),'·',work);process.exitCode=1;
    await (page||browser.contexts().at(-1)?.pages()[0])?.screenshot({path:path.join(work,'error-'+id+'.png')});
   }finally{await page?.close()}
  }
 }finally{await browser.close();await f.close()}
}
function publish(){
 fs.mkdirSync(dest,{recursive:true});
 const clips={};
 let total=0;
 for(const id of Object.keys(tasks)){
  const file=id+'.mp4',source=path.join(work,file),bytes=fs.readFileSync(source);
  const steps=JSON.parse(fs.readFileSync(path.join(work,id+'.json')));
  assert.ok(bytes.length<225000);
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',source]));
  assert.ok(streams.length===1&&streams[0].codec_name==='h264'&&streams[0].pix_fmt==='yuv420p'&&Math.abs(Number(streams[0].duration)-steps.length*2.4)<0.05);
  clips[id]={steps,bytes:bytes.length,hash:createHash('sha256').update(bytes).digest('hex').slice(0,16)};
  total+=bytes.length;
 }
 assert.ok(total<2000000,'Más de 2 MB de vídeo');
 for(const id of Object.keys(clips)){
  const file=id+'.mp4';
  fs.copyFileSync(path.join(work,file),path.join(dest,file));
 }
 visual.buildReferences(clips);
 fs.writeFileSync(dest+'/clips.json',JSON.stringify(clips,null,2)+'\n');
}
if(require.main===module){
 if(process.argv.includes('--publish-local'))publish();
 else build().catch(e=>{console.error(e);process.exitCode=1});
}
module.exports={tab,captureRect};
