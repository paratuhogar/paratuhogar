// Both entry points use one set of framing preferences. No network or real accounts.
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.PTH_STUDIO_TEST_OUTPUT,dir=process.env.PTH_FRAME_PHOTOS;
const actor={id:'11111111-1111-4111-a111-111111111111',nombre:'Demo',telefono:'+53 5000 0000',rol:'gestor',estado:'activo'};
const pics=['Bateria15kwmust.jpeg','exhibidoraroyal8.5.png'];
const products=pics.map((photo,i)=>({
 id:'p'+i,thumbnail:photo,image1:pics[1-i],nombre:i?'Nevera exhibidora vertical 8.5 pies Royal':'Batería MUST 15 kWh',
 categoria:i?'Mundo frío':'Energía',precio:i?520:2500,disponible:'SI',garantia:'1 mes',mensajeria:'Mensajería con costo adicional'
}));
const svg=i=>'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="800"><rect width="1000" height="800" fill="#f7f8fa"/>'+
 (i?'<rect x="250" y="110" width="225" height="565" fill="#ac8567"/><rect x="505" y="100" width="220" height="600" fill="#80bad5"/>':
 '<rect x="400" y="150" width="200" height="550" fill="#ddd"/><rect x="490" y="70" width="6" height="100" fill="black"/>')+'</svg>';
const fixture='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="/js/vendor/supabase-2.57.4.js"></script><script src="/js/secure-data.js"></script><script src="/js/short-links.js"></script><script src="/js/internal-assets.js"></script><button id="open">Story</button><script>window.client=supabase.createClient("https://ljqwaovevfatkiigirhf.supabase.co","test");openStory=async options=>{await PTHAssets.load("story");window.story=PTHQuickStory.open(client,options)}</script>';
(async()=>{
 const browser=await (process.env.WEBKIT?webkit:chromium).launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 if(out)fs.mkdirSync(out,{recursive:true});
 const errors=[],queries=[],requests=[],links=[];
 page.setDefaultTimeout(6500);
 page.on('pageerror',err=>errors.push(err.message));
 const shot=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,name+'.png')})}};
 try{
  await page.addInitScript(actor=>{
   localStorage.setItem('pth_secure_token','demo-frame');
   localStorage.setItem('pth_session',JSON.stringify({data:actor}));
   const proto=CanvasRenderingContext2D.prototype,original=proto.drawImage;
   window.draws=[];
   proto.drawImage=function(img,...args){
    if(this.canvas.width===1080&&img.src?.includes('/img_productos/'))draws.push(args);
    return original.call(this,img,...args);
   };
  },actor);
  await page.route(/^https?:/,async route=>{
   const req=route.request(),u=new URL(req.url()),p=u.pathname;
   if(p.endsWith('/secure-data')){
    const b=req.postDataJSON();if(b.action==='session')return route.fulfill({json:{data:{profile:actor}}});
    assert.equal(b.action,'query');queries.push(b);
    let rows=b.table==='productos'?products:[];
    for(const f of b.filters||[])if(f.column==='id')rows=rows.filter(r=>f.method==='eq'?r.id===f.value:f.value.includes(r.id));
    return route.fulfill({json:{data:rows,error:null}});
   }
   if(p.endsWith('/studio-library'))return route.fulfill({json:{revision:1,items:{},preferences:{format:'card'}}});
   if(p.endsWith('/short_links')){
    links.push(req.postDataJSON()[0]);return route.fulfill({status:201,body:''});
   }
   if(u.hostname==='raw.githubusercontent.com'){
    const index=pics.indexOf(decodeURIComponent(path.basename(p)));assert.ok(index>=0);
    requests.push(index);
    return route.fulfill({headers:{'access-control-allow-origin':'*'},...(dir?{path:path.join(dir,pics[index])}:{contentType:'image/svg+xml',body:svg(index)})});
   }
   if(p==='/quick')return route.fulfill({contentType:'text/html',body:fixture});
   if(u.hostname!=='frame.test'||!fs.existsSync(path.join(root,p)))return route.abort();
   return route.fulfill({path:path.join(root,p)});
  });
  const L=sel=>page.locator(sel),click=sel=>L(sel).click(),last=()=>page.evaluate(()=>draws.at(-1));
  const ready=()=>page.waitForFunction(()=>window.story?.ready()&&document.querySelector('[data-preview] img')?.naturalWidth===1080);
  const edit=async()=>{await click('[data-frame]');await L('.pth-frame .pf-area').waitFor()};
  const apply=async()=>{await click('.pth-frame [data-apply]');await ready()};
  const record=async name=>{
   const a=await last();
   assert.ok(Math.abs(a[6]/a[7]-a[2]/a[3])<.00001);
   if(out){
    const data=await page.evaluate(async()=>{const r=new FileReader();return new Promise(resolve=>{r.onload=()=>resolve(r.result);r.readAsDataURL(story.batch.ready.files[0])})});
    fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
   }
   console.log(name,a.map(Math.round));
   return a;
  };
  await page.goto('https://frame.test/quick');
  await page.evaluate(()=>openStory({productId:'p0'}));await ready();
  const a=await record('must');
  assert.ok(a[7]>1300&&a[1]<(dir?108:70)&&a[1]+a[3]>(dir?924:700),'thin antenna and base');
  assert.deepEqual(queries.map(q=>q.table).sort(),['precios_personalizados','productos']);
  assert.ok(queries.every(q=>q.filters.some(f=>f.column===(q.table==='productos'?'id':'producto_id')&&f.value==='p0')));
  await click('[data-kind=card]');await ready();await record('must-tarjeta');
  assert.equal(requests.length,1);assert.equal(links.length,1);
  await click('[data-close]');await page.evaluate(()=>openStory({productId:'p1',whatsapp:true}));await ready();
  await click('[data-kind=story]');await ready();
  const both=await record('royal-caja');assert.ok(both[6]>950&&both[7]>1060);
  await edit();
  const side=L('[data-preset=right]');
  assert.ok(await side.isVisible(),'side choice on separated objects');
  await side.click();await shot('encuadrar');
  const area=L('.pf-area'),handle=L('[data-edge=left]');
  const before=await area.boundingBox(),h=await handle.boundingBox();
  await page.mouse.move(h.x+h.width/2,h.y+h.height/2);await page.mouse.down();
  await page.mouse.move(h.x+h.width/2+12,h.y+h.height/2,{steps:4});await page.mouse.up();
  assert.ok((await area.boundingBox()).x>before.x+7);
  await click('.pf-actions [data-cancel]');assert.deepEqual(await last(),both);
  await edit();await side.click();await apply();
  const single=await record('royal');assert.ok(single[2]<both[2]*.62&&single[7]>1290);
  if(dir)assert.ok(single[0]>=787&&single[0]<=793,'exclude box and keep the entire foot');
  assert.equal(links.length,2);assert.equal(requests.length,2);
  await shot('oferta');
  await click('[data-picker] summary');await L('[data-product-id=p0]').waitFor();
  assert.equal(queries.filter(q=>q.table==='productos').length,3);
  await click('[data-close]');
  await page.goto('https://frame.test/studio.html?equipo=p1');
  const rendered=()=>page.waitForFunction(()=>document.querySelector('[data-preview] canvas')?.regions?.length);
  await rendered();assert.deepEqual((await last()).slice(0,4),single.slice(0,4));
  if(!await L('[data-ms=mobileFrame]').isVisible())await click('.ms-progress button:nth-of-type(2)');
  await click('[data-ms=mobileFrame]');await L('.pth-frame .pf-area').waitFor();
  assert.equal(await side.getAttribute('aria-pressed'),'true');
  await click('[data-preset=full]');await click('.pth-frame [data-apply]');await rendered();
  assert.deepEqual((await last()).slice(0,2),[0,0]);
  await page.setViewportSize({width:1280,height:900});
  await click('[data-ms=frame]');await click('[data-preset=auto]');await click('.pth-frame [data-apply]');await rendered();
  assert.deepEqual((await last()).slice(0,4),both.slice(0,4));
  await click('[data-ms=photos] button:last-child');await rendered();
  assert.deepEqual((await last()).slice(0,4),a.slice(0,4));
  await click('[data-ms=frame]');await L('.pth-frame .pf-area').waitFor();
  await page.evaluate(()=>{localStorage.setItem('pth_secure_token','other');dispatchEvent(new Event('pth:session-changed'))});
  assert.equal(await L('dialog.pth-frame').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS automatic trim, manual crop, undo, photo isolation, reuse, scoped queries, quick offers, Studio and session change');
 }catch(e){console.log(errors,await page.evaluate(()=>[document.querySelector('[data-status]')?.textContent,document.querySelector('[data-preview] img')?.naturalWidth,window.story?.batch.ready?.files[0]?.size]));await shot('frame-error');throw e}
 finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
