// Only local assets, two independent browser contexts and an isolated session gateway.
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=process.env.PTH_STUDIO_TEST_OUTPUT;
const actor={id:'11111111-1111-4111-a111-111111111111',nombre:'Gestor',telefono:'55555555',rol:'gestor',estado:'activo'};
const products=['Refrigerador Royal 7.3 pies','Ventilador EKO 12″','Lavadora secadora EKO'].map((nombre,i)=>({
 id:'product-'+i,nombre,precio:[370,55,570][i],disponible:'SI',categoria:['Mundo frío','Ventiladores','Lavadoras'][i],
 comision:50,costo_proveedor:99,thumbnail:i+'.jpg',image1:((i+1)%3)+'.jpg',descripcion:'Prueba. 110 V.',
 garantia:'1 mes',mensajeria:'Mensajería por costo adicional',created_at:new Date().toISOString()
}));
const photos=['3cca6262fb70530c','252f738fdaf6e5ef','e3823336aebbdbd4'];
(async()=>{
 const {createHandler}=await import('../supabase/functions/studio-library/handler.mjs');
 const browser=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.PTH_CHROMIUM});
 const errors=[];let revision=0,items={},offline=false,conflicts=0;
 const handler=createHandler({rpc:async(_,body)=>{
  assert.equal(body.p_owner,actor.id);
  if(body.p_items&&body.p_revision===revision){
   items=structuredClone(body.p_items);return {data:{saved:true,revision:++revision}};
  }

  return {data:{items,revision,saved:false}};
 }},async auth=>auth==='Bearer test-studio-session'?actor.id:null);
 async function create(width,catalog=products){
  const p=await browser.newPage({isMobile:width<800,hasTouch:true,viewport:{width,height:844}});
  p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(actor=>{
   localStorage.setItem('pth_secure_token','test-studio-session');
   localStorage.setItem('pth_session',JSON.stringify({data:actor}));
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async txt=>window.pasted=txt}});
  },actor);
  await p.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),resource=url.pathname;
   if(resource.endsWith('/secure-data')){
    const b=req.postDataJSON();
    return route.fulfill({json:{data:b.action==='session'?{profile:actor}:b.table==='productos'?catalog:[],error:null}});
   }
   if(resource.endsWith('/studio-library')){
    if(offline)return route.abort();
    const r=await handler(new Request(url,{method:req.method(),headers:req.headers(),body:req.postData()}));
    if(r.status===409)conflicts++;
    if(r.status===422)errors.push('Rejected design '+Object.keys(req.postDataJSON().items).join(','));
    return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});
   }
   if(resource.endsWith('/short_links'))return route.fulfill({status:201,body:''});
   if(resource.endsWith('/studio-insights'))return route.fulfill({json:{rows:[
    {name:'Lavadora',publication:'aaaaaa1',visits:5,orders:0,conversions:0},
    {name:'Lavadora',publication:'aaaaaa2',visits:4,orders:1,conversions:1},
    {name:'Nevera',publication:'aaaaaa3',visits:7,orders:3,conversions:3}
   ].map(row=>({...row,slug:row.publication,created_at:new Date().toISOString()}))}});
   if(url.hostname==='raw.githubusercontent.com'){
    const i=Number(path.basename(resource,'.jpg'));
    return route.fulfill({path:path.join(root,'img_productos/optimized/'+photos[i]+'-720.webp'),headers:{'access-control-allow-origin':'*'}});
   }
   if(url.origin!=='https://paratuhogar.org'||!fs.existsSync(path.join(root,resource)))return route.abort();
   return route.fulfill({path:path.join(root,resource)});
  });
  await p.goto('https://paratuhogar.org/studio.html');
  await sync(p);
  return p;
 }
 const sync=async p=>p.locator('[data-ms=cloud][data-state=ok]').waitFor({state:'attached'});
 const rendered=p=>p.waitForFunction(()=>document.querySelector('[data-preview] canvas')?.regions?.length);
 const click=(p,selector)=>p.locator(selector).first().click();
 try{
  const p=await create(390),ms=k=>'[data-ms="'+k+'"]';
  const tap=async s=>{
   if(s.startsWith('.ms-bar nav')||s===ms('cloud'))await click(p,'.ms-more');
   await click(p,s);
   if(s===ms('cloud'))await click(p,'.ms-sheet [aria-label="Cerrar"]');
  };
  async function shot(name,phone=p){
   if(!out)return;
   fs.mkdirSync(out,{recursive:true});await phone.waitForTimeout(160);
   await phone.screenshot({path:path.join(out,name+'.png')});
  }
  const layout=async()=>assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('body,#studio-app,.ms-mobile,.ms-scroll,.ms-edit,.ms-progress,.ms-bar,.pth-studio-actions')).filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>n.className)),[]);
  const choose='.pth-studio-product-choice';
  const catalog=[...products,...Array.from({length:19},(_,i)=>({...products[0],id:'fridge-'+i,nombre:'Refrigerador Royal '+(8+i)+' pies'}))];
  const large=await create(390,catalog),press=s=>click(large,s);
  const total=()=>large.evaluate(()=>PTHStudioPage.selected.size);
  await press('.ms-filter-link');await shot('filters',large);await large.locator('[data-category]').selectOption('Mundo frío');
  await press('.ms-filters .pth-studio-primary');
  assert.equal(await large.locator('[data-select-results]').innerText(),'Seleccionar 20 resultados');
  await shot('category',large);await press('[data-select-results]');assert.equal(await total(),20);
  await shot('picked20',large);
  assert.equal(await large.locator('.pth-studio-product-choice[aria-pressed=true]').count(),20);
  const check=large.locator('[data-picked=true] .pth-studio-mark').first();
  assert.equal(await check.innerText(),'✓');assert.equal(await check.evaluate(n=>getComputedStyle(n).color),'rgb(255, 255, 255)');
  await large.setViewportSize({width:320,height:568});await shot('sm20',large);
  await press('.ms-review');await shot('review',large);await press('.ms-sheet>button.pth-studio-primary');
  await press('[data-select-all]');assert.equal(await total(),22);
  await press('[data-clear]');assert.equal(await total(),0);
  await press('.ms-chips button');assert.equal(await large.locator('[data-select-results]').isVisible(),false);
  await press('[data-select-all]');assert.equal(await total(),22);await press('[data-clear]');
  await press('.pth-studio-favorite');await press('.ms-quick button:nth-child(2)');
  assert.equal(await large.locator(choose).count(),1);
  await press('[data-select-results]');assert.equal(await total(),1);
  await press('.ms-quick button:first-child');assert.equal(await large.locator(choose).count(),22);
  await press('.ms-next');await rendered(large);await press('.ms-customize');
  const color=large.locator('[data-edit=banner]'),original=await color.inputValue();
  await press('[data-hex="#104547"]');assert.equal(await color.inputValue(),'#104547');
  await press('.ms-tool-heading button');assert.equal(await color.inputValue(),original);
  await large.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async()=>{}});
  await press('[data-prepare]');await large.waitForFunction(()=>PTHStudioPage.batch.valid());
  await shot('smallshare',large);await large.setViewportSize({width:390,height:844});await shot('shareone',large);
  await large.close();
  await tap(choose+' >> nth=1');await shot('pick');await tap('.ms-next');await rendered(p);
  await tap('.ms-formats button:nth-child(2)');await rendered(p);await shot('design');
  await tap('.ms-customize');await shot('appearance');await tap('.ms-tools button:nth-child(2)');
  await p.locator('[data-edit=store]').fill('Mi firma');await tap('.ms-store');await sync(p);
  await p.locator('[data-edit=store]').fill('Prueba temporal');
  await tap('.ms-customize');
  await tap('.ms-fave');await sync(p);
  assert.equal(await p.locator('[data-edit=store]').inputValue(),'Mi firma');
  await tap('.ms-more');await shot('menu');await tap('.ms-sheet [aria-label="Cerrar"]');
  await tap('.ms-bar nav button:nth-child(2)');await p.locator(ms('name')).fill('Vertical');await tap(ms('save'));await sync(p);
  assert.equal(items.favorite.key,'essential.portrait');assert.equal(items['preset:card'].key,items.favorite.key);assert.equal(items.favorite.brand.store,'Mi firma');
  await shot('library');
  const desktop=await create(1330);
  assert.equal(await desktop.locator(ms('templates')+' option').innerText(),'Vertical');
  assert.equal(await desktop.locator('[data-edit=store]').inputValue(),'Mi firma');
  await click(desktop,ms('duplicate'));await sync(desktop);
  await tap(ms('duplicate'));await sync(p);
  assert.equal(conflicts,1);assert.equal(await p.locator(ms('templates')+' option').count(),3);
  offline=true;await tap(ms('delete'));await p.locator('[data-ms=cloud][data-state=error]').waitFor({state:'attached'});
  await p.reload();await p.locator('[data-ms=cloud][data-state=error]').waitFor({state:'attached'});
  assert.equal(await p.locator(ms('templates')+' option').count(),2);
  offline=false;await tap(ms('cloud'));await sync(p);await desktop.reload();await sync(desktop);
  assert.equal(await desktop.locator(ms('templates')+' option').count(),2);
  desktop.once('dialog',dialog=>dialog.accept());
  await desktop.locator(ms('name')).fill('Copia revisada');
  await click(desktop,ms('update'));await sync(desktop);await tap(ms('cloud'));await sync(p);
  assert.equal(await p.locator(ms('templates')+' option').filter({hasText:'Copia revisada'}).count(),1);
  items.wa={group:'https://chat.whatsapp.com/GrupoDePrueba',channel:'',signature:'Firma en ofertas',invite:'group',format:'card',tone:'detail'};
  revision++;await tap(ms('cloud'));await sync(p);
  await tap(choose);await tap(choose+' >> nth=1');
  await p.locator('[data-mode]').selectOption('carousel');await p.locator('.ms-choose').evaluate(n=>n.scrollTop=0);await shot('multi');
  await tap('.ms-review');await tap('[aria-label^="Adelantar "]:enabled');await tap('.ms-sheet>button.pth-studio-primary');await tap('.ms-next');await rendered(p);
  await tap('.ms-customize');await tap('.ms-tools button:last-child');
  await tap(ms('move2'));await rendered(p);await tap('.ms-customize');
  await tap('[data-prepare]');await p.waitForFunction(()=>PTHStudioPage.batch.valid()||document.querySelector('[data-status]').dataset.error==='true',null,{timeout:15000});
  assert.equal(await p.evaluate(()=>PTHStudioPage.batch.valid()),true,await p.locator('[data-status]').innerText());await rendered(p);
  await sync(p);await shot('ready');await tap(ms('singleCopy'));assert.doesNotMatch(await p.evaluate(()=>window.pasted),/ganancia|comisi[oó]n|costo_proveedor/i);
  assert.match(await p.evaluate(()=>window.pasted),/Firma en ofertas[\s\S]+GrupoDePrueba/);
  assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes('GrupoDePrueba')),false);
  await sync(p);await shot('send');
  await tap('.ms-bar nav button:nth-child(3)');assert.equal(await p.locator('.ms-history article').count(),2);await tap('.ms-history article button');
  assert.match(await p.evaluate(()=>window.pasted),/^https:\/\/paratuhogar.org\/\?s=[a-z0-9]{7}$/);
  await tap('.ms-bar nav button:nth-child(4)');await p.locator('[data-ms=metrics] article').first().waitFor();
  const ranking=p.locator('[data-ms=metrics] article').first();
  assert.match(await ranking.innerText(),/Lavadora[\s\S]+9 visitas/);
  await p.locator('[data-ms=metrics] select').selectOption('orders');
  assert.match(await ranking.innerText(),/Nevera[\s\S]+3 pedidos/);
  await tap('.ms-bar nav button');await tap('.ms-another');await tap('[data-select-all]');
  assert.equal(await p.locator('[data-picked=true]').count(),3);
  for(const [width,height] of [[320,568],[360,740],[390,844],[768,900]]){
   await p.setViewportSize({width,height});await layout();
   await tap('.ms-next');await rendered(p);await layout();await tap('.ms-customize');
   for(let i=1;i<=4;i++){await tap('.ms-tools button:nth-child('+i+')');await layout()}
   await tap('.ms-progress button');
  }
  await p.setViewportSize({width:1280,height:900});await p.locator('[data-mode]').waitFor();
  await p.setViewportSize({width:390,height:844});await p.locator('.ms-filter-link').waitFor();
  await p.evaluate(()=>window.dispatchEvent(new Event('pth:session-changed')));
  await p.waitForFunction(()=>PTHStudioPage.expired);
  assert.equal(await p.locator('.ms-mobile').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile, desktop, offline, CAS, history, multiple selection, sharing, expiry.',revision);
 }catch(error){console.log(errors.slice(0,2));throw error}
 finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
