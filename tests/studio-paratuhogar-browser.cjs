// Hermetic Studio integration. Set STUDIO_CATALOG to the local Magic-Fondos folder for photo review.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),jsQR=require('jsqr');
const {PNG}=require('pngjs'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),folder=process.env.STUDIO_CATALOG;
const actor={id:'11111111-1111-4111-a111-111111111111',nombre:'Nombre privado',nombre_publico:'Marcel',telefono:'55555555',estado:'activo',rol:'gestor'};
if(process.env.STUDIO_SUB)Object.assign(actor,{parent_id:"22222222-2222-4222-a222-222222222222",parent_nombre:"Principal"});
const catalog=folder?JSON.parse(fs.readFileSync(path.join(folder,'catalog.js'),'utf8').slice(12,-1)).slice(0,5):
 Array.from({length:5},(_,i)=>({name:'Equipo '+i,fn:'equipo'+i+'.jpg',price:123,w:'1 mes'}));
const products=catalog.map((p,i)=>({id:'product-'+i,nombre:p.name,thumbnail:p.fn,precio:p.price,garantia:p.w,categoria:'Hogar',disponible:'SI',mensajeria:'Mensajería por costo adicional'}));
(async()=>{
 const {validLibrary}=await import('../supabase/functions/studio-library/handler.mjs');
 const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1360,height:930}});
 const links=[],errors=[];
 page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(actor=>{
   localStorage.setItem('pth_secure_token','studio-test');localStorage.setItem('pth_session',JSON.stringify({data:actor}));
  },actor);
  await page.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.pathname.endsWith('/secure-data')){
    const q=req.postDataJSON();return route.fulfill({json:{data:q.action==='session'?{profile:actor}:q.table==='productos'?products:[],error:null}});
   }
   if(u.pathname.endsWith('/short_links')){
    links.push(req.postDataJSON()[0]);return route.fulfill({status:201,body:''});
   }
   if(u.hostname==='raw.githubusercontent.com'){
    const item=catalog.find(p=>p.fn===decodeURIComponent(path.basename(u.pathname)));
    return route.fulfill({headers:{'access-control-allow-origin':'*'},...folder?{path:path.join(folder,item.src)}:{contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640"><rect width="480" height="640" fill="#00a"/></svg>'}});
   }
   if(u.hostname!=='studio.test'||!fs.existsSync(path.join(root,u.pathname)))return route.abort();
   return route.fulfill({path:path.join(root,u.pathname)});
  });
  await page.goto('https://studio.test/studio.html');
  await page.waitForFunction(()=>window.PTHStudioPage?.products.length===5);
  await page.evaluate(()=>PTHStudioPage.select([PTHStudioPage.products.find(p=>p.id==='product-2')]));
  const modal=page.locator('.ms-library-dialog'),open=()=>page.locator('.ms-official-button:visible').click();
  await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
   const c=canvas.getContext('2d');
   c.fillStyle='white';c.fillRect(0,0,160,160);
   c.fillStyle='#333';c.fillRect(25,20,110,120);
   c.fillStyle='white';c.fillRect(50,50,30,30);
   const img=new Image();img.src=canvas.toDataURL();await img.decode();
   const o=PTHStudioPage.options(),p={id:'missing-mask'};
   const cut=await PTHOfficial.subject(img,p,o);
   if(cut.img===img)throw Error('Missing fallback cutout');
   const ctx=cut.img.getContext('2d');
   if(ctx.getImageData(0,0,1,1).data[3]||ctx.getImageData(55,55,1,1).data[3]!==255)throw Error('White label lost or paper retained');
   const full=await PTHOfficial.subject(img,p,{...o,style:{...o.style,fullPhoto:true}});
   if(full.img!==img)throw Error('Full photo setting ignored');
  });
  const box=page.locator('.ms-cutout:visible input');
  await box.check();
  if(folder)assert(await page.evaluate(async()=>{
   const A=PTHStudioArt,o=PTHStudioPage.options(),p=PTHStudioPage.selectedProducts()[0];
   const img=await A.load(A.source(p,o),null,true);
   return (await PTHOfficial.subject(img,p,o)).img!==img;
  }),"La foto de prueba debe quedar recortada");
  assert(await page.evaluate(()=>PTHStudioPage.options().style.cutout));
  await box.uncheck();
  await open();assert.equal(await modal.locator('.ms-poster-grid button').count(),10);
  assert.equal(await modal.locator('[data-pth=store]').inputValue(),'Marcel');
  await page.waitForFunction(()=>document.querySelectorAll('.ms-poster-grid button:enabled').length===10);
  if(folder)await modal.screenshot({path:path.join(folder,'Selector-Studio.png')});
  await modal.locator('.ms-poster-grid button').first().click();
  const style=await page.evaluate(()=>PTHStudioPage.editor.style);
  assert.equal(style.room,0);assert(style.qr&&style.affiliate);
  assert(validLibrary({'v:essential.story':style}));assert(!validLibrary({'v:essential.story':{...style,room:10}}));
  await page.locator('[data-ms=level1]').click();
  await page.locator('[data-edit=png]').check();
  for(const format of ['square','portrait','story']){
   await page.locator('[data-format]').selectOption(format);
   await page.locator('[data-prepare]').click();
   await page.waitForFunction(()=>PTHStudioPage.batch.valid());
   const {img,url,text}=await page.evaluate(async()=>{
    const r=PTHStudioPage.batch.ready,reader=new FileReader();
    const img=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result);reader.readAsDataURL(r.archive)});
    return {img,url:r.publications[0].link,text:r.text};
   });
   const bytes=Buffer.from(img.split(',')[1],'base64'),png=PNG.sync.read(bytes);
   assert.equal(png.height,{square:1080,portrait:1350,story:1920}[format]);
   assert.equal(jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data,url);
   assert(text.includes(url)&&!text.includes(actor.nombre));
   assert.equal(new URL(links.at(-1).original_url).searchParams.get('ref'),actor.id);
   if(folder&&format==='square'){
    const preview=await page.evaluate(async()=>{
     const o=PTHStudioPage.options(),canvas=document.createElement('canvas');
     await PTHStudioDesigns.single(canvas,PTHStudioPage.selectedProducts()[0],{...o,quick:true,publication:{link:'https://paratuhogar.org/'}});
     return canvas.toDataURL();
    });
    fs.writeFileSync(path.join(folder,'Studio-prueba.png'),Buffer.from(preview.split(',')[1],'base64'));
   }
  }
  await page.locator('[data-mode]').selectOption('series');
  await page.evaluate(()=>PTHStudioPage.select(PTHStudioPage.products));
  await page.locator('[data-prepare]').click();await page.waitForFunction(()=>PTHStudioPage.batch.valid());
  const {zip,urls}=await page.evaluate(async()=>{
   const r=PTHStudioPage.batch.ready,reader=new FileReader();
   const zip=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result);reader.readAsDataURL(r.archive)});
   return {zip,urls:r.publications.map(p=>p.link)};
  });
  const archive=await require('jszip').loadAsync(Buffer.from(zip.split(',')[1],'base64'),{checkCRC32:true});
  const files=archive.file(/\.png$/);
  assert.equal(files.length,5);assert.equal(new Set(urls).size,5);
  for(const [i,file] of files.entries()){
   const img=PNG.sync.read(await file.async('nodebuffer'));
   assert.equal(jsQR(new Uint8ClampedArray(img.data),img.width,img.height)?.data,urls[i]);
   const params=new URL(links.find(row=>urls[i].endsWith(row.slug)).original_url).searchParams;
   assert.equal(params.get('ref'),actor.id);
   assert.equal(params.get('search'),await page.evaluate(i=>PTHStudioPage.selectedProducts()[i].nombre,i));
  }
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>PTHStudioPage.editor.workspace.mobile);
  await page.evaluate(()=>PTHStudioPage.editor.workspace.go(1));await open();
  assert(await modal.evaluate(m=>m.scrollWidth<=m.clientWidth+1));
  await modal.locator('[data-pth=qr]').uncheck();await modal.locator('[data-pth=fullPhoto]').check();
  await modal.locator('.ms-poster-grid button').nth(2).click();
  assert(await page.evaluate(()=>{const s=PTHStudioPage.editor.style;return s.room===2&&s.fullPhoto&&!s.qr}));
  await page.evaluate(async()=>{
   const app=PTHStudioPage,o={...app.options(),quick:true,showPrice:false,showWarranty:false,showDelivery:false};
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),products=app.selectedProducts();
   const labels=[],write=ctx.fillText.bind(ctx);
   ctx.fillText=(label,...args)=>{labels.push(label);write(label,...args)};
   const backgrounds=new Set();
   for(let room=1;room<=9;room++){
    const style={...o.style,room,qr:false,fullPhoto:false,affiliate:false};
    await PTHStudioDesigns.single(canvas,products[0],{...o,style});
    backgrounds.add(canvas.toDataURL('image/jpeg',.3));
    if(canvas.regions.some(r=>['price','qr','conditions','badge'].includes(r.id)))throw Error('A hidden field is visible');
   }
   if(backgrounds.size!==9||labels.some(v=>/Nombre privado|USD|Garantía|afiliado/.test(v)))throw Error('Background or privacy setting failed');
   for(const mode of ['multi','compare','bundle']){
    await PTHStudioDesigns.composition(canvas,products.slice(0,3),{...o,mode,showPrice:true});
    if(canvas.regions.filter(r=>r.id.startsWith('item')).length!==3)throw Error(mode);
   }
  });
  await page.locator('.ms-classic:visible').click();
  assert.equal(await page.evaluate(()=>PTHStudioPage.editor.style.room),undefined);
  assert.deepEqual(errors,[]);console.log('PASS ParaTuHogar · nine rooms, auto, public signature, 3 formats, 5 unique product QR, mobile, validation');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
