/* Optional tools are fetched only when used; startup never waits on their CDNs. */
(function(root){
 'use strict';
 const pending=new Map();
 let retryNotice=null,retryOwner=null;
 const session=()=>({token:root.PTHSecureData?.token(),id:root.PTHSecureData?.accountId?.()||root.currentUserData?.id});
 const same=owner=>{const next=session();return owner.token&&owner.id&&owner.token===next.token&&owner.id===next.id;};
 function clearRetry(owner){if(!owner||retryOwner?.token===owner.token&&retryOwner?.id===owner.id){retryNotice?.remove();retryNotice=retryOwner=null;}}
 function offerRetry(owner){
  if(!same(owner))return;
  clearRetry();retryOwner=owner;
  const notice=document.createElement('aside');notice.setAttribute('role','status');
  notice.style.cssText='margin:12px;padding:12px;border:1px solid #bfdbfe;border-radius:12px;background:#eff6ff;color:#1e3a5f;display:flex;align-items:center;gap:12px;flex-wrap:wrap;font:600 13px/1.5 sans-serif';
  const text=document.createElement('span');text.textContent='Algunas herramientas no se pudieron cargar. Puedes reintentarlo sin salir.';
  const retry=document.createElement('button');retry.type='button';retry.textContent='Reintentar herramientas';retry.style.cssText='min-height:44px;padding:8px 14px;border:0;border-radius:10px;background:#1a4789;color:white;font:700 13px sans-serif';
  retry.onclick=()=>{if(same(owner)){clearRetry(owner);scheduleSession();}};
  notice.append(text,retry);retryNotice=notice;
  const header=document.querySelector('header');if(header)header.insertAdjacentElement('afterend',notice);else document.body.prepend(notice);
 }
 const definitions={
  sellerTools:[['script','js/seller-tools.js?v=20261222-academia4','pth-seller-tools-js']],
  sellerSearch:[['script','js/vendor/minisearch-7.2.0.min.js','pth-seller-search-js']],
  sellerPhotos:[['style','css/photoswipe-5.4.4.css','pth-seller-zoom-css'],['script','js/vendor/photoswipe-5.4.4.min.js','pth-seller-zoom-js']],
  sellerComparison:[['script','js/vendor/html-to-image-1.11.13.js','pth-compare-image-js'],['script','js/studio-jobs.js?v=20261221-ventas1','pth-studio-jobs-js']],
  workStyles:[['style','css/work-support.css?v=20261222-academia4','pth-work-support-css']],
  storefrontTools:[['script','js/storefront-tools.min.js?v=20261225-perf2','pth-storefront-tools-js',30000]],
  rewards:[['style','css/rewards.css?v=20261224-cabecera1','pth-rewards-css'],['script','js/rewards.js?v=20261224-cabecera1','pth-rewards-js']],
  privateWidgets:[['script','js/points-cash.js?v=20261128-fast3','pth-points-cash-js',30000],['script','js/points-wallet.js?v=20261224-cabecera1','pth-points-wallet-js',30000],['script','js/personal-qr.js?v=20261128-fast3','pth-personal-qr-js',30000],['script','js/gestor-ranking.js?v=20261222-academia4','pth-ranking-js',30000]],
  pointsStyles:[['style','css/points-wallet.css?v=20261122-workui1','pth-points-wallet-css'],['style','css/points-cash.css?v=20261122-cash1','pth-points-cash-css']],
  personalQRStyles:[['style','css/personal-qr.css?v=20261122-couponsqr1','pth-personal-qr-css']],
  adminActivation:[['style','css/admin-activation.css?v=20261215-activate1','pth-activation-css'],['script','js/admin-activation.js?v=20261215-activate1','pth-activation-js']],
  subgestorReview:[['style','css/subgestor-review.css?v=20261027-subreview1','pth-subgestor-review-css'],['script','js/subgestor-review.js?v=20261027-subreview1','pth-subgestor-review-js']],
  sales:[['script','js/sales-tools.min.js?v=20261222-academia4','pth-sales-tools-js',30000]],
  resend:[['script','js/order-whatsapp.js?v=20261219-reenvio1','pth-order-whatsapp-js']],
  offers:[['script','js/offer-settings.js?v=20261219-texto1','pth-offers-js']],
  offerQR:[['script','js/vendor/qrcode-generator-2.0.4.js?v=20261219-studio1','pth-offer-qr-js']],
  framing:[['style','css/studio-frame.css?v=20261221-foto1','pth-frame-css'],['script','js/studio-frame.js?v=20261221-foto1','pth-frame-js']],
  story:[['style','css/quick-story.css?v=20261221-boton1','pth-offer-css'],['script','js/studio-designs.js?v=20261219-marca1','pth-studio-designs-js'],['script','js/studio-jobs.js?v=20261221-ventas1','pth-studio-jobs-js'],['script','js/studio-paratuhogar.js?v=pth1','pth-official-js'],['script','js/studio-art.js?v=pth1','pth-art-js'],['script','js/quick-story.js?v=20261221-boton1','pth-quick-story-js']],
  studio:[['style','css/content-studio.css?v=20261221-boton1','pth-content-studio-css'],['script','js/studio-designs.js?v=20261219-marca1','pth-studio-designs-js'],['script','js/studio-jobs.js?v=20261221-ventas1','pth-studio-jobs-js'],['script','js/studio-collection.js?v=20261219-texto1','pth-studio-collection-js'],['script','js/content-studio.js?v=20261221-boton1','pth-content-studio-js']],
  results:[['style','css/gestor-results.css?v=20261223-puntos2','pth-results-css'],['script','js/gestor-results.js?v=20261223-puntos2','pth-results-js']],
  charts:[['script','https://cdn.jsdelivr.net/npm/chart.js','pth-chart-js']],
  xlsx:[['script','https://cdn.sheetjs.com/xlsx-0.19.3/package/dist/xlsx.full.min.js','pth-xlsx-js']],
  zip:[['script','https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js','pth-jszip-js']],
  prefactura:[['script','js/order-prefactura.js?v=20261223-factura1','pth-order-pdf']],
  pdf:[['script','https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js','pth-jspdf-js'],['script','https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.28/jspdf.plugin.autotable.min.js','pth-jspdf-autotable-js']],
  qr:[['script','https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js','pth-qrcode-js']],
  editor:[['style','https://cdn.quilljs.com/1.3.6/quill.snow.css','pth-quill-css'],['script','https://cdn.quilljs.com/1.3.6/quill.js','pth-quill-js']],
  traffic:[['script','admin-stats.js?v=20261002-admin1','pth-admin-stats-js']],
  session:[['script','subgestor-tutorial.js?v=20261001-fast1','pth-subgestor-tutorial-js'],['script','js/client-followup.js?v=20261220-agenda1','pth-client-followup-js']]
 };
 function resource([kind,url,id,timeout=8000]){
  if(pending.has(id))return pending.get(id);
  const assetURL=new URL(url,new URL('/',document.baseURI)).href;
  const existing=document.getElementById(id)||(kind==='style'?[...document.querySelectorAll('link[rel="stylesheet"]')].find(link=>new URL(link.href).pathname===new URL(assetURL).pathname):null);
  if(existing?.dataset.loaded==='true'||kind==='style'&&existing?.sheet)return Promise.resolve();
  const promise=new Promise((resolve,reject)=>{
   const node=existing||document.createElement(kind==='style'?'link':'script');if(!existing)node.id=id;
   // Product details change the document URL with pushState. Local tools still
   // live at the site root, independently of the currently open product.
   if(!existing){if(kind==='style'){node.rel='stylesheet';node.href=assetURL;}else{node.src=assetURL;node.async=true;}}
   const timer=setTimeout(()=>finish(Error('La herramienta tardó demasiado en cargar.')),timeout);
   const loaded=()=>finish(),failed=()=>finish(Error('No se pudo cargar la herramienta.'));
   const finish=error=>{clearTimeout(timer);node.removeEventListener('load',loaded);node.removeEventListener('error',failed);if(error){node.remove();pending.delete(id);reject(error);}else{node.dataset.loaded='true';resolve();}};
   node.addEventListener('load',loaded);node.addEventListener('error',failed);
   if(!existing)document.head.appendChild(node);
  });pending.set(id,promise);return promise;
 }
 async function load(name){
  const resources=definitions[name];if(!resources)throw Error('Herramienta desconocida.');
  if(name==='story'){
   // Start dependent downloads together, retaining ordered execution and retry on failure.
   for(const [,url,id] of resources.slice(2)){
    if(pending.has(id)||document.getElementById(id+'-preload'))continue;
    const hint=document.createElement('link');
    hint.rel='preload';hint.as='script';hint.id=id+'-preload';hint.href=new URL('/'+url,document.baseURI);
    hint.onerror=()=>hint.remove();document.head.append(hint);
   }
   await Promise.all([resource(resources[0]),load('offers'),load('framing'),(async()=>{for(const item of resources.slice(1,3))await resource(item)})()]);
   for(const item of resources.slice(3,-1))await resource(item);
   return resource(resources.at(-1));
  }
  if(name==='privateWidgets'){
   const owner=session(),failures=[];
   // Cash precedes its wallet view; QR/ranking remain independent on a bad link.
   await Promise.all([[...definitions.rewards,resources[0],resources[1]],[resources[2]],[resources[3]]].map(async chain=>{
    for(const item of chain){if(!same(owner))return;try{await resource(item);}catch(error){failures.push(error);if(!definitions.rewards.includes(item))return;}}
   }));
   if(same(owner)&&root.currentUserData?.id===owner.id)void root.PTHRanking?.load();
   if(failures.length&&same(owner))throw failures[0];
   return;
  }
  // PDF plugin requires its core; all other downloads are independent.
  if(name==='pdf'||name==='studio'){for(const item of resources)await resource(item);}else await Promise.all(resources.map(resource));
 }
 async function ensure(name){try{await load(name);return true;}catch(error){root.alert(error.message+' Comprueba la conexión y vuelve a intentarlo.');return false;}}
 async function invoke(group,name,receiver,args){
  if(group!=='storefrontTools')throw Error('Herramienta desconocida.');
  const owner=session();
  if(!await ensure(group))return;
  const now=session();
  if(owner.token!==now.token||owner.id!==now.id)return;
  const tools=root.PTHStorefrontTools;
  if(!tools||!Object.hasOwn(tools,name)||typeof tools[name]!=='function')throw Error('Herramienta no disponible.');
  return Reflect.apply(tools[name],receiver,args);
 }
 // Optional invitation. Only start after the seller's catalogue is usable.
 let ideaTimer;
 function scheduleIdea(){
  clearTimeout(ideaTimer);
  const owner=session();
  if(!owner.token||!owner.id)return;
  const key='pth_idea_shown_v1:'+owner.id;
  try{if(root.localStorage.getItem(key))return}catch{}
  const check=async()=>{
   if(!same(owner))return;
   const user=root.currentUserData;
   if(!user||user.id!==owner.id||!['gestor','subgestor'].includes(user.rol)||root.isAdmin)return;
   if(!root.PTHStoreReady||!document.getElementById('admin-nav')?.getClientRects().length)return;
   try{
    const {invite}=await import('./seller-idea.mjs');
    if(same(owner))invite(owner,key);
   }catch{} // An optional question must never block a sale.
  };
  ideaTimer=root.setTimeout(check,4500);
 }
 root.addEventListener('pth:catalogue-ready',scheduleIdea);
 function scheduleSession(){
  scheduleIdea();
  const owner=session();if(!owner.token){clearRetry();return;}
  if(retryOwner&&!same(retryOwner))clearRetry();
  const run=()=>{if(same(owner)){load('session').catch(error=>console.warn(error.message));Promise.all([load('workStyles'),load('privateWidgets')]).then(()=>clearRetry(owner)).catch(()=>offerRetry(owner));}};
  // On slow links give signed product and price reads priority over optional
  // reports. The account guard in run still applies if the session changes.
  if(root.PTHSalesStart && !root.PTHStoreReady && document.documentElement.hasAttribute('data-pth-light')){
   const finish=()=>{clearTimeout(timer);root.removeEventListener('pth:catalogue-ready',finish);run();};
   const timer=setTimeout(finish,6000);
   root.addEventListener('pth:catalogue-ready',finish,{once:true});
  }else if(root.requestIdleCallback)root.requestIdleCallback(run,{timeout:2500});else setTimeout(run,250);
 }
 root.addEventListener('pth:session-changed',scheduleSession);
 root.PTHAssets={load,ensure,invoke,scheduleSession};
 if(document.documentElement?.hasAttribute?.('data-pth-work-loading')) {
  load('workStyles').catch(()=>{}); // setupSession can retry after verification.
 }
})(window);
