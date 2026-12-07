// Native form and real local queue, with synthetic data and no production API.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://fixture');
  if(['/feedback-online','/feedback-offline'].includes(url.pathname)){
   const html=fs.readFileSync(path.join(root,url.pathname==='/feedback-online'?'index.html':'offline-order.html'),'utf8');
   const form=html.match(/<form id="checkout-form" class=[\s\S]*?<\/form>/)[0];
   res.setHeader('Content-Type','text/html; charset=utf-8');
   res.end('<meta name="viewport" content="width=device-width,initial-scale=1">'+form+'<script>window.captureGhostLead=()=>{};window.verificarDuenioAlEscribir=()=>{};</script><script src="/js/checkout-form-shared.js"></script>');return;
  }
  if(['/online','/offline'].includes(url.pathname)){
   const html=fs.readFileSync(path.join(root,url.pathname==='/online'?'index.html':'offline-order.html'),'utf8');
   const input=html.match(/<input[^>]*id="check-ci"[^>]*>/)[0];
   res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<form id="identity-form">'+input+'</form><script src="/js/checkout-form-shared.js"></script><script src="/js/pending-checkout.js"></script>');return;
  }
  if(['/js/checkout-form-shared.js','/js/pending-checkout.js'].includes(url.pathname)){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(fs.readFileSync(path.join(root,url.pathname)));return;}
  res.writeHead(404);res.end();
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PTH_CHROMIUM||process.env.PTH_CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  for(const route of ['/online','/offline']){
   const page=await browser.newPage();page.on('pageerror',error=>console.error(error.stack));await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await page.goto(origin+route);
   const result=await page.evaluate(async()=>{
    const ci=document.getElementById('check-ci'),form=document.getElementById('identity-form');
    const checks=[!form.checkValidity()];ci.value='1234567890';checks.push(!form.checkValidity());ci.value='1234567890x';checks.push(!form.checkValidity());ci.value='00123456789';checks.push(form.checkValidity());
    const queue=PTHPendingCheckout.create(PTHPendingCheckout.indexedStore(indexedDB));
    const input={lines:[{id:'synthetic-product',qty:1,price:5}],form:{nombre:'Synthetic',tel:'50000000',pickup:true,moneda:'USD (Efectivo)',ci:''}};
    const old=await queue.save('synthetic-'+location.pathname,input);
    PTHCheckoutForm.setIdentityRequired(document,old.identityRequired===true);ci.value=old.form.ci;checks.push(form.checkValidity());
    ci.value='No especificado';checks.push(form.checkValidity());
    PTHCheckoutForm.setIdentityRequired(document,true);ci.value='';checks.push(!form.checkValidity());
    let code;try{await queue.save('synthetic-new-'+location.pathname,{...input,identityRequired:true});}catch(e){code=e.code;}
    const preserved=await queue.read('synthetic-'+location.pathname,old.id);
    return {checks,code,oldCI:preserved.form.ci,oldIntent:preserved.intentId===old.intentId};
   });
   assert.ok(result.checks.every(Boolean),JSON.stringify(result));assert.equal(result.code,'CI_REQUIRED');assert.equal(result.oldCI,'');assert.equal(result.oldIntent,true);await page.close();
  }
  for(const route of ['/feedback-online','/feedback-offline']){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await page.goto(origin+route);
   await page.evaluate(()=>{
    const form=document.getElementById('checkout-form');window.submissions=0;form.onsubmit=e=>{e.preventDefault();submissions++;};
    document.getElementById('check-nombre').value='Synthetic Customer';document.getElementById('check-tel').value='50000000';
    document.getElementById('check-recogida').checked=true;PTHCheckoutForm.bind(document);
    PTHCheckoutForm.bindValidationFeedback(document);PTHCheckoutForm.bindValidationFeedback(document);
   });
   await page.locator('#final-submit-btn').tap();
   assert.equal(await page.locator('#checkout-validation-summary').count(),1,'binding is idempotent');
   assert.match(await page.locator('#checkout-validation-summary').innerText(),/carnet.*11/i);
   assert.equal(await page.evaluate(()=>document.activeElement.id),'check-ci');assert.equal(await page.evaluate(()=>submissions),0);
   const box=await page.locator('#check-ci').boundingBox();assert.ok(box.y>=0&&box.y+box.height<=844,'invalid field is scrolled into the phone viewport');
   await page.locator('#check-ci').fill('00123456789');await page.locator('#final-submit-btn').tap();
   assert.equal(await page.evaluate(()=>submissions),1);assert.equal(await page.locator('#checkout-validation-summary').isVisible(),false);
   await page.locator('#check-ci').fill('');await page.locator('#final-submit-btn').tap();
   await page.evaluate(()=>document.getElementById('checkout-form').reset());
   assert.equal(await page.locator('[aria-invalid="true"]').count(),0);assert.equal(await page.locator('.pth-checkout-field-error').count(),0);
   assert.equal(await page.locator('#checkout-validation-summary').isVisible(),false);
   await page.evaluate(()=>{const form=document.getElementById('checkout-form');form.reportValidity();form.reset();});
   assert.equal(await page.locator('#checkout-validation-summary').isVisible(),false,'reset cancels invalid feedback queued in the same task');
   assert.equal(await page.locator('[aria-invalid="true"]').count(),0);
   await page.evaluate(()=>{document.getElementById('check-ci').required=true;document.getElementById('checkout-form').requestSubmit();});
   assert.match(await page.locator('#checkout-validation-summary').innerText(),/nombre/i,'a queued constraint change cannot swallow the first invalid notice');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'check-nombre');assert.equal(await page.evaluate(()=>submissions),1);
   await page.evaluate(()=>document.getElementById('checkout-form').reset());assert.equal(await page.locator('[aria-invalid="true"]').count(),0);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS native online/offline CI validation, visible feedback, focus, reset, initial zeros, legacy queue exemption and restored new-form constraints; no production requests');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
