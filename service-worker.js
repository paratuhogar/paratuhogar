const PTH_CACHE_VERSION = 'pth-public-static-2026-12-30-offline1';
const PTH_IMAGE_CACHE = 'pth-public-images-v1';
const PTH_IMAGE_LIMIT = 100;
const PTH_CACHE_PREFIX = 'pth-public-static-';
const PTH_OFFLINE_URL = '/offline.html';
const PTH_SHELL_URL = '/offline-catalog.html';
const PTH_ORDER_SHELL_URL = '/offline-order.html';
const PTH_APP_SHELL_URL = '/index.html';
// This is the checked-in public template: no rendered customer/API data.
const PTH_NORMAL_BOOT = [PTH_APP_SHELL_URL,
  '/js/storefront-support.min.js?v=20261229-posventa1',
  '/css/home-fonts.css?v=20261128-fast3',
  '/js/vendor/supabase-2.57.4.js',
  '/js/checkout-form-shared.js?v=20261230-offline1',
  '/js/offline-checkout-copy.js?v=20261230-offline1',
  '/css/sala.css?v=tvrojo1',
  '/js/storefront.min.js?v=20261230-offline1',
  '/js/storefront-extras.min.js?v=20261225-perf5',
  '/js/pending-checkout-storefront.min.js?v=20261230-offline1',
  '/js/pwa.js?v=20261230-offline1',
  '/css/tailwind.min.css?v=20261128-fast3',
  '/css/storefront-support.css?v=20261128-perf2', '/css/shop-flow.css?v=20261225-recibo1',
  '/js/internal-assets.js?v=20261229-posventa1',
  '/log.jpeg', '/icons/product-placeholder.svg'];
// Public templates, local SDK and display code only. No private responses.
const PTH_QUICK_QUOTE = ['/css/gestor-order.css?v=20261222-academia4', '/js/gestor-order.js?v=20261223-puntos2'];
const PTH_MINIMAL_SHELL = [...PTH_NORMAL_BOOT, ...PTH_QUICK_QUOTE,
  '/js/quick-catalogue.min.js?v=20261230-offline1', PTH_SHELL_URL, PTH_OFFLINE_URL, PTH_ORDER_SHELL_URL,
  '/css/work-support.css?v=20261222-academia4',
  '/js/storefront-tools.min.js?v=20261229-posventa1',
  '/icons/brand-whatsapp.svg', '/icons/brand-facebook.svg',
  '/js/gestor-ranking.js?v=20261222-academia4',
  '/js/points-wallet.js?v=20261224-cabecera1',
  '/js/points-cash.js?v=20261128-fast3',
  '/js/personal-qr.js?v=20261229-posventa1',
  '/css/points-wallet.css?v=20261122-workui1',
  '/css/points-cash.css?v=20261122-cash1',
  '/css/personal-qr.css?v=20261122-couponsqr1',
  '/js/theme.js?v=20261219-ficha1',
  '/css/night.css?v=20261219-ficha1',
  '/css/offline-order.css?v=20261003-pending2',
  '/js/pending-checkout.js?v=20261230-offline1',
  '/js/checkout-paste.js?v=20261219-entrega1', '/js/shop-options.js?v=20261221-diseno1',
  '/js/pending-checkout-page.js?v=20261221-boton1',
  '/js/secure-data.min.js?v=20261230-offline1',
  '/js/low-connectivity.js?v=20261230-offline1',
  '/js/public-catalog-api.js?v=20261218-mini3',
  '/js/offline-catalog.js?v=20261002-lowdata2',
  '/css/offline-catalog.css?v=20261002-lowdata1',
  '/js/image-variants.js?v=20261219-caja1',
  '/js/product-images.js?v=20261219-caja1'];
const PTH_PUBLIC_ASSETS = [...PTH_MINIMAL_SHELL,
  '/js/rewards.js?v=20261224-cabecera1',
  '/css/rewards.css?v=20261224-cabecera1',
  '/js/gestor-panel.js?v=20261229-tvrojo1',
  '/js/gestor-results.js?v=20261223-puntos2',
  '/css/gestor-results.css?v=20261223-puntos2',
  '/js/seller-tools.js?v=20261222-academia4',
  '/js/order-prefactura.js?v=20261223-factura1',
  '/js/vendor/minisearch-7.2.0.min.js',
  '/css/photoswipe-5.4.4.css', '/js/vendor/photoswipe-5.4.4.min.js',
  '/js/vendor/html-to-image-1.11.13.js', '/js/studio-jobs.js?v=20261221-ventas1',
  '/js/order-whatsapp.js?v=20261219-reenvio1',
  '/js/sales-start.min.js?v=20261230-offline1',
  '/assets/fonts/store-icons.woff2?v=20261218-speed1',
  '/css/coupons.css?v=20261125-couponscope1',
  '/assets/fonts/pth-9212d0bd4f6e9bf3.woff2',
  "/assets/fonts/pth-347c589d57130c68.woff2",
  "/assets/fonts/pth-93bef303b8220d2f.woff2",
  "/assets/fonts/pth-6b478f45d63e1835.woff2",
  "/assets/fonts/pth-ddbf28cebf2fbbf8.woff2",
  "/assets/fonts/pth-27eccb1f8944bc26.woff2",
  "/assets/fonts/pth-8bd97e6bbbc1f602.woff2",
  "/assets/fonts/pth-a3d5c0dadafc44da.woff2",
  "/assets/fonts/pth-f52d179d55090e94.woff2",
  "/assets/fonts/pth-e8dbeb7ec5d3c9b1.woff2",
  "/assets/fonts/pth-8dd77e3310adcae5.woff2",
  "/assets/fonts/pth-6464c05505c4a3bc.woff2",
  "/assets/fonts/pth-4745b75b6e92d917.woff2",
  "/assets/fonts/pth-3477c6df9ea3e3ec.woff2",
  "/assets/fonts/pth-bdf7c1b3c51cfc37.woff2",
  "/assets/fonts/pth-35f7e628ec8e7dd3.woff2",
  "/assets/fonts/pth-cc1a99ba7dbdbe10.woff2",
  "/assets/fonts/pth-0b49d495ac765440.woff2",
  "/assets/fonts/pth-7597c31a957ae3d2.woff2",
  "/assets/fonts/pth-04fd201535e4aa30.woff2",
  '/assets/icon-logo-96.webp',
  '/assets/home-hero-360.avif', '/assets/home-hero-720.avif', '/assets/home-hero-1000.avif',
  '/assets/home-hero-360.webp', '/assets/home-hero-720.webp', '/assets/home-hero-1000.webp',
  '/js/vendor/qrcode-generator-2.0.4.js',
  '/js/subgestor-review.js?v=20261103-numbering1',
  '/css/subgestor-review.css?v=20261103-numbering1',
  '/js/pending-checkout-storefront.min.js?v=20261230-offline1',
  PTH_SHELL_URL,
  PTH_OFFLINE_URL,
  '/js/secure-data.min.js?v=20261230-offline1',
  '/js/storefront.min.js?v=20261230-offline1',
  '/css/low-connectivity.css?v=20261003-pending2',
  '/js/storefront-extras.min.js?v=20261225-perf5',
  '/js/internal-assets.js?v=20261229-posventa1',
  '/js/feedback-announcement.js?v=20261001-1',
  '/css/feedback-announcement.css?v=20261001-1',
  '/css/work-navigation.css?v=20261220-panel1',
  '/css/admin-panel.css?v=20261113-tariffs1',
  '/manifest.webmanifest',
  '/css/tailwind.min.css?v=20261002-lowdata1',
  '/css/client-followup.css?v=4',
  '/js/image-variants.js?v=20261219-caja1',
  '/js/pwa.js?v=20261230-offline1',
  '/log.jpeg',
  '/icons/product-placeholder.svg',
  '/icons/icon-192.png',
  '/icons/seller-badge-96.png',
  '/icons/icon-512.png'
];

importScripts('/js/admin-push-worker.js?v=20261002-reminders1');

// Only topic names and an opaque batch ID are sent to the device. Do not
// display untrusted copy, identifiers, links, prices or customer information.
const sellerSales = {
  points:['Mis puntos','Hay novedades en tus puntos y recompensas. Abre Mis puntos para consultarlas.'],
  referral:['Pedidos','Recibiste un pedido por tu enlace. Revisa los detalles en Mis pedidos.'],
  available:['Comisiones','Tienes una comisión disponible para cobrar. Revisa tu saldo.'],
  paid:['Comisiones','Se registró un pago de comisiones. Consulta el movimiento en tu cuenta.'],
  commission:['Comisiones','Se generó una comisión por una entrega. Consulta tu saldo.'],
  delivered:['Pedidos','Uno de tus pedidos figura como entregado. Revisa el estado en Mis pedidos.']
};
const sellerCatalog = {
  interest:'reposiciones con clientes interesados',
  back:'reposiciones',new:'equipos nuevos',empty:'equipos agotados',
  drop:'bajadas de precio',raise:'aumentos de comisión'
};
function sellerMessage(kinds,test){
  if(test)return ['Notificaciones','Has activado los avisos de tu cuenta comercial. Puedes cambiarlos en Mi perfil → Avisos.'];
  const sales=Object.keys(sellerSales).filter(k=>kinds.includes(k));
  const catalog=Object.keys(sellerCatalog).filter(k=>kinds.includes(k));
  if(sales.length){
    const [first]=sales;
    const [area,summary]=sellerSales[first];
    const combined=first==='available'&&sales.includes('delivered');
    const body=combined?'Pedido entregado. Tienes una comisión disponible para cobrar.':summary;
    const more=sales.some(k=>k!==first&&!(combined&&k==='delivered')&&!(first==='available'&&k==='commission'));
    return [area,body+(more||catalog.length?' Hay más novedades en Avisos.':'')];
  }
  if(!catalog.length)return;
  if(catalog.length===1&&catalog[0]==='interest')return ['Catálogo','Volvió un equipo con clientes interesados. Revisa tus seguimientos.'];
  const labels=catalog.slice(0,2).map(k=>sellerCatalog[k]);
  if(catalog.length>2)labels.push('otros cambios');
  const last=labels.pop();
  return ['Catálogo','Resumen de '+(labels.length?labels.join(', ')+' y ':'')+last+'. Consulta los equipos en Avisos.',true];
}
self.addEventListener('push',event=>{
  let data;
  try { data=event.data?.json(); } catch { return; }
  if(data?.version!==2||!Array.isArray(data.kinds))return;
  const test=data.kinds.length===1&&data.kinds[0]==='test';
  if(!test&&(typeof data.batch!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(data.batch)))return;
  const message=sellerMessage(data.kinds,test);
  if(!message)return;
  const [area,body,digest]=message;
  const batch=test?'test':data.batch;
  if(data.kinds.some(kind=>kind==='commission'||kind==='delivered')&&self.clients.matchAll){
    event.waitUntil(self.clients.matchAll({type:'window'}).then(tabs=>{
      const active=tabs.find(tab=>tab.focused&&tab.visibilityState==='visible');
      active?.postMessage({type:'PTH_DELIVERY_CHANGED'});
    }));
  }
  event.waitUntil(self.registration.showNotification('Para Tu Hogar · '+area,{
    body,lang:'es',icon:'/icons/icon-192.png',badge:'/icons/seller-badge-96.png',
    tag:digest?'pth-seller-catalog':'pth-seller-'+batch,
    renotify:false,data:{sellerBatch:batch}
  }));
});
self.addEventListener('notificationclick',event=>{
  const batch=event.notification.data?.sellerBatch;
  if(!/^(test|[0-9a-f-]{36})$/.test(batch||''))return;
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL('/index.html?aviso='+batch,self.location.origin).href));
});
self.addEventListener('message',event=>{
  if(event.data?.type==='PTH_SELLER_PUSH_READY')event.ports?.[0]?.postMessage(true);
  if(event.data?.type==='PTH_PUSH_LOGOUT'||event.data?.type==='PTH_CLEAR_SELLER_ALERTS'){
    event.waitUntil(self.registration.getNotifications().then(rows=>rows.filter(n=>n.tag?.startsWith('pth-seller-')).forEach(n=>n.close())));
  }
});

function publicRequest(url,signal){
  return new Request(new URL(url,self.location.origin),{
    method:'GET',credentials:'omit',mode:'same-origin',redirect:'error',cache:'reload',signal
  });
}
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(PTH_CACHE_VERSION);
    // Keep basic sales available on a first installation if only the quick
    // quote module fails. Never replace a working release with a partial one.
    const core=PTH_MINIMAL_SHELL.filter(url=>!PTH_QUICK_QUOTE.includes(url));
    await Promise.all([
      cache.addAll(core.map(url=>publicRequest(url))),
      cache.addAll(PTH_QUICK_QUOTE.map(url=>publicRequest(url))).catch(()=>{})
    ]);
    const status=await offlineShellStatus(cache);
    if(!status.ready&&(!status.quoteOnly||self.registration?.active))throw Error('Invalid offline resources');
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(PTH_CACHE_PREFIX) && key !== PTH_CACHE_VERSION)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Repair only missing or invalid checked-in public resources. Never clear storage or
// accept URLs/cache names from a page; concurrent retries share one repair.
let pthShellRepair=null;
const PTH_TEMPLATE_VERSION='20261006-ready1';
const PTH_TEMPLATE_DEPENDENCIES={
  '/index.html':[...PTH_NORMAL_BOOT.filter(url=>/\.(?:js|mjs|css)(?:\?|$)/.test(url)),'/js/secure-data.min.js?v=20261230-offline1','/js/pending-checkout.js?v=20261230-offline1'],
  '/offline-catalog.html':['/js/theme.js?v=20261219-ficha1','/css/offline-catalog.css?v=20261002-lowdata1','/js/low-connectivity.js?v=20261230-offline1','/js/public-catalog-api.js?v=20261218-mini3','/js/offline-catalog.js?v=20261002-lowdata2'],
  '/offline-order.html':['/js/theme.js?v=20261219-ficha1','/css/tailwind.min.css?v=20261128-fast3','/css/offline-order.css?v=20261003-pending2','/js/secure-data.min.js?v=20261230-offline1','/js/pending-checkout.js?v=20261230-offline1','/js/checkout-form-shared.js?v=20261230-offline1','/js/offline-checkout-copy.js?v=20261230-offline1','/js/checkout-paste.js?v=20261219-entrega1','/js/pending-checkout-page.js?v=20261221-boton1'],
  '/offline.html':[]
};
function templateAttribute(tag,name){
  const match=tag.match(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'=<>`]+))','i'));
  return match?match.slice(1).find(value=>value!==undefined):null;
}
async function compatibleOfflineTemplate(url,response){
  const path=new URL(url,self.location.origin).pathname,required=PTH_TEMPLATE_DEPENDENCIES[path];
  if(!required)return false;
  const html=await response.clone().text(),tags=html.match(/<(?:script|link|meta|base)\b[^>]*>/gi)||[];
  if(!tags.some(tag=>/^<meta\b/i.test(tag)&&templateAttribute(tag,'name')==='pth-offline-shell-version'&&templateAttribute(tag,'content')===PTH_TEMPLATE_VERSION))return false;
  const references=new Set();
  for(const tag of tags){
    if(/^<base\b/i.test(tag)&&templateAttribute(tag,'href')!=='/')return false;
    const script=/^<script\b/i.test(tag),stylesheet=(templateAttribute(tag,'rel')||'').toLowerCase().split(/\s+/).includes('stylesheet');
    if(!script&&!stylesheet)continue;
    const attribute=templateAttribute(tag,script?'src':'href');if(attribute===null)continue;
    let reference;try{reference=new URL(attribute,new URL(url,self.location.origin));}catch(_){return false;}
    if(reference.origin!==self.location.origin){
      // Only the existing optional fonts/icons may be absent offline.
      if(!script&&(reference.origin==='https://fonts.googleapis.com'&&reference.pathname==='/css2'||reference.href==='https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css'))continue;
      return false;
    }
    const key=reference.pathname+reference.search;
    if(key==='/js/google-measurement.js?v=20261229-sala')continue;
    if(!PTH_MINIMAL_SHELL.includes(key))return false;
    references.add(key);
  }
  return required.every(key=>references.has(key));
}
function validResource(url,response){
  if(!response?.ok||response.status!==200||response.redirected||!response.body||
    response.headers.get('content-length')==='0')return false;
  if(response.url&&(response.type!=='basic'||response.url!==new URL(url,self.location.origin).href))return false;
  const path=url.split('?')[0];
  const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(path.endsWith('.html'))return mime==='text/html';
  if(path.endsWith('.css'))return mime==='text/css';
  if(/\.(?:js|mjs)$/.test(path))return /^(?:text|application)\/(?:javascript|ecmascript|x-javascript)$/.test(mime);
  return mime.startsWith('image/');
}
async function offlineShellStatus(cache,repair=[]){
  let incompatible=false;
  await Promise.all(PTH_MINIMAL_SHELL.map(async url=>{
    const response=await cache.match(url);
    if(response&&url.endsWith('.html')){
      // A template from a different release requires a coordinated upgrade.
      if(!validResource(url,response)||!await compatibleOfflineTemplate(url,response))incompatible=true;
    }else if(!validResource(url,response))repair.push(url);
  }));
  const quoteOnly=!incompatible&&repair.length>0&&repair.every(url=>PTH_QUICK_QUOTE.includes(url));
  return {ready:!repair.length&&!incompatible,version:PTH_CACHE_VERSION,missingCount:repair.length,
    ...(quoteOnly?{quoteOnly:true}:{}),...(incompatible?{reason:'update'}:{})};
}
function repairOfflineShell() {
  if(pthShellRepair)return pthShellRepair;
  pthShellRepair=(async()=>{
    const cache=await caches.open(PTH_CACHE_VERSION);
    const missing=[];
    await offlineShellStatus(cache,missing);
    let restoredCount=0,updateNeeded=false;
    await Promise.all(missing.map(async url=>{
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
      try{
        const response=await fetch(publicRequest(url,controller.signal));
        if(response.type!=='basic'||!validResource(url,response))return;
        const path=url.split('?')[0];
        if(path.endsWith('.html')&&!await compatibleOfflineTemplate(url,response)){updateNeeded=true;return;}
        await cache.put(url,response);restoredCount++;
      }catch(_){/* Keep every existing resource and report the remaining gaps. */}
      finally{clearTimeout(timeout);}
    }));
    return {...await offlineShellStatus(cache),restoredCount,...(updateNeeded?{reason:'update'}:{})};
  })().catch(()=>({ready:false,version:PTH_CACHE_VERSION,reason:'storage'})).finally(()=>{pthShellRepair=null;});
  return pthShellRepair;
}
self.addEventListener('message', event => {
  if (event.data?.type === 'PTH_CHECK_OFFLINE_SHELL') {
    event.waitUntil((async () => {
      const cache = await caches.open(PTH_CACHE_VERSION);
      event.ports?.[0]?.postMessage(await offlineShellStatus(cache));
    })().catch(()=>event.ports?.[0]?.postMessage({ready:false,version:PTH_CACHE_VERSION,reason:'storage'})));
  }
  if(event.data?.type==='PTH_REPAIR_OFFLINE_SHELL')event.waitUntil(repairOfflineShell().then(result=>event.ports?.[0]?.postMessage(result)));
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'CLEAR_PUBLIC_CACHE') {
    event.waitUntil(Promise.all([caches.delete(PTH_CACHE_VERSION), caches.delete(PTH_IMAGE_CACHE)]));
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Only immutable, generated public thumbnails. No originals, queries, API,
  // pricing, screenshots or authenticated requests enter this runtime cache.
  if (request.destination === 'image' && !url.search
      && !request.headers?.has('authorization')
      && /^\/img_productos\/optimized\/[a-f0-9]{16}-((360|720)\.(avif|webp)|1664\.webp)$/.test(url.pathname)) {
    event.respondWith((async () => {
      let cache;
      try {
        cache = await caches.open(PTH_IMAGE_CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
      } catch (_) { /* Storage is optional. */ }
      const response = await fetch(request);
      if (cache && response.ok && response.type === 'basic') {
        try {
          await cache.put(request, response.clone());
          const keys = await cache.keys();
          await Promise.all(keys.slice(0, Math.max(0, keys.length - PTH_IMAGE_LIMIT)).map(key => cache.delete(key)));
        } catch (_) { /* Quota/privacy mode must not break a fetched image. */ }
      }
      return response;
    })());
    return;
  }

  // The normal route reopens its generic checked-in template. Own device data
  // stays in account-scoped IndexedDB; no API response or private route is cached.
  // Compatibility readers remain available at their explicit existing paths.
  if (request.mode === 'navigate') {
    if (/^\/(?:functions|rest|auth|storage|api)\//.test(url.pathname)) return;
    event.respondWith((async () => {
      const connection = self.navigator?.connection;
      const constrained = connection?.saveData || request.headers?.get?.('Save-Data') === 'on' ||
        ['slow-2g','2g'].includes(connection?.effectiveType) ||
        (connection?.downlink > 0 && connection.downlink <= 0.35);
      // Serve only the installed version of the generic home template. The
      // same document handles referral parameters and verifies live prices.
      // Never serve snapshots of private pages. Reload still checks the server.
      if (constrained && (url.pathname === '/' || url.pathname === PTH_APP_SHELL_URL) &&
          !['reload','no-store','no-cache'].includes(request.cache) && !request.headers?.has?.('authorization')) {
        try {
          const cache = await caches.open(PTH_CACHE_VERSION);
          const shell = await cache.match(PTH_APP_SHELL_URL);
          if (validResource(PTH_APP_SHELL_URL,shell) && await compatibleOfflineTemplate(PTH_APP_SHELL_URL, shell)) return shell;
        } catch (_) { /* Storage failure must not block the network. */ }
      }
      const home=url.pathname==='/'||url.pathname===PTH_APP_SHELL_URL||url.pathname.startsWith('/producto/');
      const template=home?PTH_APP_SHELL_URL:[PTH_ORDER_SHELL_URL,PTH_SHELL_URL,PTH_OFFLINE_URL].includes(url.pathname)?url.pathname:null;
      const canFallback=template&&!request.headers?.has?.('authorization');
      async function cachedPage(){
        try{
          const cache=await caches.open(PTH_CACHE_VERSION);
          const page=await cache.match(template);
          if(validResource(template,page)&&await compatibleOfflineTemplate(template,page))return page;
        }catch(_){/* Keep the network result if storage is unavailable. */}
      }
      let timer;
      try{
        const network=fetch(request);
        if(!canFallback)return await network;
        const response=await Promise.race([network,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),5500);})]);
        if(response&&![500,502,503,504].includes(response.status))return response;
        // Leave the original request usable if the device has no intact copy.
        return await cachedPage()||response||await network;
      }catch(error){
        if(canFallback){
          const page=await cachedPage();
          if(page)return page;
        }
        const generic=await (await caches.open(PTH_CACHE_VERSION)).match(PTH_OFFLINE_URL);
        if(validResource(PTH_OFFLINE_URL,generic)&&await compatibleOfflineTemplate(PTH_OFFLINE_URL,generic))return generic;
        throw error;
      }finally{clearTimeout(timer);}
    })());
    return;
  }

  const assetKey = `${url.pathname}${url.search}`;
  if (!PTH_PUBLIC_ASSETS.includes(assetKey)||request.headers?.has?.('authorization')) return;
  const required=PTH_MINIMAL_SHELL.includes(assetKey);

  // This public map is maintained independently of app releases. Revalidate it
  // online so new photos do not remain stuck on an older worker's mapping.
  // Only this exact allowlisted static resource is mutable; no API is cached.
  if (url.pathname === '/js/image-variants.js') {
    event.respondWith((async () => {
      let cache;
      try { cache = await caches.open(PTH_CACHE_VERSION); } catch (_) { /* Optional storage. */ }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      try {
        const response = await fetch(request, {cache: 'no-cache', signal: controller.signal});
        if (!validResource(assetKey,response)) throw Error('Image map unavailable');
        if (cache) try { await cache.put(request, response.clone()); } catch (_) { /* Quota. */ }
        return response;
      } catch (error) {
        const cached = cache && await cache.match(request);
        if (validResource(assetKey,cached)) return cached;
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    })());
    return;
  }

  event.respondWith((async () => {
    let cache;
    try{
      cache=await caches.open(PTH_CACHE_VERSION);
      const cached=await cache.match(request);
      if(cached&&(!required||validResource(assetKey,cached)))return cached;
    }catch(_){/* Fall through to the network. */}
    const response=await fetch(request);
    if(cache&&response.ok&&(!required||validResource(assetKey,response))){
      try{await cache.put(request,response.clone());}catch(_){/* Keep online sales usable at quota. */}
    }
    return response;
  })());
});
