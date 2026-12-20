// Real page with isolated actors, catalogue, short links, assets and statistics.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),jsQR=require('jsqr'),{PNG}=require('pngjs');
const root=path.resolve(__dirname,'..'),out=process.env.PTH_STUDIO_TEST_OUTPUT||'/tmp/pth-studio-tested';
const actor={id:'11111111-1111-4111-a111-111111111111',nombre:'Private name',telefono:'55555555',rol:'gestor',estado:'activo'};
const products=['Ventilador recargable EKO 12″','Refrigerador Royal Side by Side 20 pies','Smart TV EKO 50 pulgadas'].map((nombre,i)=>({
 id:'product-'+i,nombre,precio:[89,890,446][i],disponible:'SI',categoria:['Ventiladores','Mundo frío','Smart TV'][i],
 comision:15,costo_proveedor:99,thumbnail:i+'.jpg',image1:((i+1)%3)+'.jpg',descripcion:'Modelo de prueba. 110 V, 78 W.',
 garantia:'3 meses',mensajeria:i?'Mensajería por costo adicional':'Gratis',created_at:new Date().toISOString()
}));
const examples=['ventilador-recargable-12-eko-premium-20261026.webp','refrigerador_royal_side_by_side_20_pies_portada.jpg','SmartTV50EKO.jpeg'];
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="900"><rect x="150" y="120" width="340" height="620" rx="16" fill="#356"/></svg>';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM});
 const page=await browser.newPage({viewport:{width:1440,height:940}}),links=[],errors=[];
 page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 fs.mkdirSync(out,{recursive:true});
 try {
  await page.addInitScript(()=>{
   // Collect the actual text and image used by both preview and export.
   const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage,write=proto.fillText;
   proto.drawImage=function(img,...args){
    if(img.src?.endsWith('/icons/icon-192.png'))this.canvas.shopMark=true;
    return draw.call(this,img,...args);
   };
   proto.fillText=function(value,...args){
    if(value==='Para Tu Hogar')this.canvas.shopTitle=true;
    return write.call(this,value,...args);
   };
   const encode=HTMLCanvasElement.prototype.toBlob;
   window.brandChecks=[];
   HTMLCanvasElement.prototype.toBlob=function(...args){
    if(this.width===1080)window.brandChecks.push(!!this.shopMark&&!!this.shopTitle);
    return encode.apply(this,args);
   };
   localStorage.setItem('pth_secure_token','fake-token-for-studio');
   localStorage.setItem('pth_session',JSON.stringify({data:{id:'11111111-1111-4111-a111-111111111111',nombre:'Private name',rol:'gestor'}}));
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async txt=>window.pasted=txt}});
  });
  let logoFailure=false;
  await page.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url());
   if(logoFailure&&['/icons/icon-192.png','/assets/icon-logo-96.webp'].includes(url.pathname))return route.abort();
   if(url.pathname.endsWith('/secure-data')){
    const b=req.postDataJSON();assert.ok(['session','query'].includes(b.action));
    return route.fulfill({json:{data:b.action==='session'?{profile:actor}:b.table==='productos'?products:[],error:null}});
   }
   if(url.pathname.endsWith('/short_links')){
    const [row]=req.postDataJSON();links.push(row);return route.fulfill({status:201,body:''});
   }
   if(url.pathname.endsWith('/studio-insights'))return route.fulfill({json:{rows:[]}});
   if(url.hostname==='raw.githubusercontent.com'){
    const i=Number(path.basename(url.pathname,'.jpg'));
    const image=process.env.PTH_TEST_PHOTOS&&path.join(process.env.PTH_TEST_PHOTOS,examples[i]);
    return route.fulfill({body:image?fs.readFileSync(image):svg,contentType:image?(i?'image/jpeg':'image/webp'):'image/svg+xml',headers:{'access-control-allow-origin':'*'}});
   }
   if(url.origin!=='https://studio.test')return route.abort();
   return route.fulfill({path:path.join(root,url.pathname)});
  });
  await page.goto('https://studio.test/studio.html');
  const ms=k=>page.locator('[data-ms="'+k+'"]'),edit=k=>page.locator('[data-edit="'+k+'"]');
  const choose=(k,v)=>page.locator('[data-'+k+']').selectOption(v);
  const ready=()=>page.waitForFunction(()=>window.PTHStudioPage?.batch.valid());
  const rendered=()=>page.waitForFunction(()=>document.querySelector('[data-preview] canvas')?.regions?.length);
  await page.waitForFunction(()=>window.PTHStudioPage?.products.length===3);
  await page.evaluate(()=>PTHStudioPage.select([PTHStudioPage.products.find(p=>p.id==='product-0')]));
  await ms('level1').click();await edit('store').fill('Casa Aurora');await edit('qr').check();await edit('png').check();
  await ms('name').fill('Azul de casa');await ms('save').click();
  await choose('format','portrait');assert.equal(await edit('store').inputValue(),'');
  await edit('store').fill('Vertical');await ms('use').click();assert.equal(await edit('store').inputValue(),'Casa Aurora');
  await ms('brand').click();await ms('delete').click();await ms('recover').click();
  await page.reload();await page.waitForFunction(()=>window.PTHStudioPage?.products.length===3);
  assert.equal(await edit('store').inputValue(),'Casa Aurora');assert.equal(await ms('templates').inputValue(),'0');
  await page.evaluate(()=>PTHStudioPage.select([PTHStudioPage.products.find(p=>p.id==='product-0')]));
  await rendered();await page.screenshot({path:path.join(out,'editor.png')});
  // A personal logo, previous coordinates or an overlapping photo cannot cover the official header.
  const header=()=>page.evaluate(()=>{
   const canvas=document.querySelector('[data-preview] canvas');
   if(!canvas.shopMark||!canvas.shopTitle)throw Error('Missing fixed brand');
   const sample=document.createElement('canvas');sample.width=636;sample.height=185;
   sample.getContext('2d').drawImage(canvas,0,0);
   return sample.toDataURL();
  });
  const before=await header();
  await ms('level1').click();
  await ms('upload').setInputFiles({name:'firma.png',mimeType:'image/png',buffer:PNG.sync.write({width:10,height:10,data:Buffer.alloc(400,255)})});
  await ms('unlogo').waitFor();await rendered();
  await page.evaluate(()=>{
   const s=PTHStudioPage.editor.style;
   s.offsets={brand:[100,400],logo:[-30,60],photo:[-40,-700],title:[-40,-700]};
   PTHStudioPage.preview();
  });
  await rendered();assert.equal(await header(),before);
  await ms('unlogo').click();await rendered();assert.equal(await header(),before);
  await page.evaluate(()=>{PTHStudioPage.editor.style.offsets={};PTHStudioPage.preview();});
  await rendered();
  await ms('level2').click();
  assert.equal(await ms('part').locator('option[value="brand"],option[value="logo"]').count(),0);
  await ms('part').selectOption('photo');await ms('move2').click();
  assert.deepEqual(await page.evaluate(()=>PTHStudioPage.editor.style.offsets.photo),[8,0]);
  await ms('center').click();await rendered();
  const canvas=page.locator('[data-preview] canvas'),rect=await canvas.boundingBox();
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();
  await page.mouse.move(rect.x+rect.width/2+4,rect.y+rect.height/2+9,{steps:3});await page.mouse.up();
  assert.ok(await page.evaluate(()=>PTHStudioPage.editor.style.offsets.photo[1]>0));
  await ms('center').click();await ms('compare').click();assert.equal(await page.locator('[data-prepare]').isDisabled(),true);
  await ms('compare').click();await ms('apply').click();
  await ms('photos').getByRole('button').last().click();
  assert.equal(await page.evaluate(()=>PTHStudioPage.options().photos['product-0']),'1.jpg');
  await ms('photos').getByRole('button').first().click();
  const samples=[];
  for(const theme of ['essential','premium','technical','editorial'])for(const format of ['story','portrait','square']){
   await choose('theme',theme);await choose('format',format);
   await ms('reset').click();await edit('png').check();await edit('qr').check();
   await page.locator('[data-prepare]').click();await ready();await rendered();
   const {data,link,text}=await page.evaluate(async()=>{
    const r=PTHStudioPage.batch.ready,reader=new FileReader();
    const data=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result);reader.readAsDataURL(r.archive);});
    return {data,link:r.publications[0].link,text:r.text};
   });
   const png=PNG.sync.read(Buffer.from(data.split(',')[1],'base64'));
   assert.equal(png.height,{story:1920,portrait:1350,square:1080}[format]);
   assert.equal(jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data,link);
   assert.match(text,/^🏠 \*PARA TU HOGAR\*\n/);
   assert.equal(await page.locator('.ms-text strong').first().textContent(),'PARA TU HOGAR');
   assert.ok(text.includes(link));assert.match(text,/wa.me\/5355555555/);assert.doesNotMatch(text,/Private name|comisi[oó]n/);
   samples.push(data);
  }
  await page.evaluate(async samples=>{
   const board=document.createElement('canvas');board.width=1100;board.height=1140;board.id='proof';
   const ctx=board.getContext('2d');
   for(const [i,data] of samples.entries()){
    const img=new Image();img.src=data;await img.decode();
    ctx.drawImage(img,275*Math.floor(i/3),[0,485,838][i%3],264,264*img.height/1080);
   }
   document.body.append(board);
  },samples);
  await page.locator('#proof').screenshot({path:path.join(out,'twelve.png')});
  await page.locator('#proof').evaluate(n=>n.remove());
  await ms('all').click();await ready();
  const zip=await page.evaluate(async()=>{
   const b=await PTHStudioPage.batch.ready.archive.arrayBuffer();
   return Array.from(new Uint8Array(b).filter((_,i)=>i<80));
  });
  assert.match(Buffer.from(zip).toString(),/Mundo frío\//);
  await choose('mode','carousel');await page.locator('[aria-label^="Adelantar "]:enabled').first().click();
  const ids=await page.evaluate(()=>PTHStudioPage.selectedProducts().map(p=>p.nombre));
  await page.locator('[data-prepare]').click();await ready();
  const message=await page.evaluate(()=>PTHStudioPage.batch.ready.text);
  assert.equal(message.match(/PARA TU HOGAR/g).length,1);
  assert.equal(message.match(/wa\.me\//g).length,1);
  assert.equal(message.match(/paratuhogar\.org\/\?s=/g).length,3);
  assert.deepEqual(links.slice(-3).map(row=>new URL(row.original_url).searchParams.get('search')),ids);
  assert.ok(links.every(row=>{const u=new URL(row.original_url);return u.searchParams.get('ref')===actor.id&&u.searchParams.get('ms')===row.slug;}));
  await ms('active').selectOption('product-2');await ms('singleCopy').click();await ms('link').click();
  assert.ok(await page.evaluate(()=>PTHStudioPage.editor.publication.text.includes(window.pasted)));
  await ms('stats').click();await ms('metrics').locator('article').first().waitFor();
  for(const width of [320,390,768,1140,1366]){
   await page.setViewportSize({width,height:844});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow '+width);
   await page.waitForFunction(()=>document.querySelector('#studio-app').classList.contains('ms-narrow')===matchMedia('(max-width:1039px)').matches);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow after layout '+width);
   if(width===390)await page.screenshot({path:path.join(out,'phone.png'),fullPage:true});
  }
  await edit('affiliate').uncheck();await edit('qr').uncheck();await edit('png').uncheck();
  for(const mode of ['multi','bundle','compare']){
   await choose('mode',mode);await page.locator('[data-prepare]').click();await ready();
   assert.equal(await page.evaluate(()=>PTHStudioPage.batch.ready.archive.type),'image/jpeg');
  }
  const checks=await page.evaluate(()=>window.brandChecks);
  assert.ok(checks.length>=21 && checks.every(Boolean),'Fixed logo and shop name on every card');
  // If the official logo and its alternate cannot load, do not create
  // a link, enable downloads, or silently keep an unbranded export.
  const linkCount=links.length;
  logoFailure=true;
  await page.reload();await page.waitForFunction(()=>window.PTHStudioPage?.products.length===3);
  await page.evaluate(()=>PTHStudioPage.select([PTHStudioPage.products[0]]));
  await page.locator('[data-prepare]').click();await page.waitForFunction(()=>!PTHStudioPage.preparing);
  assert.match(await page.locator('[data-status]').innerText(),/logo de Para Tu Hogar/);
  assert.equal(await page.locator('[data-download]').isVisible(),false);
  assert.equal(links.length,linkCount);
  logoFailure=false;
  await page.locator('[data-prepare]').click();await ready();
  assert.equal(links.length,linkCount+1);
  assert.deepEqual(errors,[]);console.log('PASS 12 templates, actual PNG QR decoding, brand, persistence, positions, photos, ZIP folders, carousel, copy, responsive layout.');
 }catch(e){console.error(errors,await page.locator('[data-status]').textContent().catch(()=>''));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
