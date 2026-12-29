// Local review only. No Supabase credentials, writes or Internet requests.
const {startFixture}=require('../tests/fixtures/offline-normal-http.cjs');
const {shopDb,people,products,orders}=require('../tests/fixtures/shop-db.cjs');
const fs=require('node:fs');
const path=require('node:path');
async function start({child=false}={}){
 const db=await shopDb();
 const {createHandler}=await import('../supabase/functions/sales-hub/handler.mjs');
 const {summary}=await import('../tests/fixtures/ranking.mjs');
 const storage=new Map(),shortLinks=new Map();
 const roles=['gestor','admin'];
 const assets=new Set(['sala/index.html','sala/guacamayo.jpg',...['three.core.min','three.module.min','OrbitControls','RoomEnvironment'].map(name=>'ar/lib/'+name+'.js'),'gestores.html','vender.html','studio.html','assets/fonts/Manrope.ttf','icons/icon-192.png','assets/icon-logo-96.webp','img_productos/Arrocera1LconVaporeraDecakila.jpg','img_productos/Arrocera1.8LconVaporeraDecakila.jpg',...products.map(p=>p.thumbnail.slice(1)),
 ...fs.readdirSync(path.resolve(__dirname,'../assets/fonts')).filter(n=>n.endsWith('.woff2')).map(n=>'assets/fonts/'+n)]);
 for(const [,file] of fs.readFileSync(path.resolve(__dirname,'../gestores.html'),'utf8').matchAll(/<img [^>]*src="(img_productos\/[\w.\-]+\.jpg)"/g))assets.add(file);
 let handler,login,fixture;
 const demo=await startFixture({assets,
  async route(req,res,url,origin){
   if(req.headers.host!==new URL(origin).host){res.writeHead(403);res.end();return true}
   res.setHeader('Content-Security-Policy',`default-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; form-action 'self'; frame-ancestors ${url.pathname==='/sala/index.html'?"'self'":"'none'"};worker-src 'none'`);
   if(url.pathname.startsWith('/__')||url.pathname==='/service-worker.js'){res.writeHead(404);res.end();return true}
   if(url.pathname==='/producto/vitrina.json'||/^\/assets\/academia\/[a-z]+\.mp4$/.test(url.pathname)){
    const local=path.join(__dirname,'..',url.pathname);
    if(fs.existsSync(local)){
     res.setHeader('content-type',url.pathname.endsWith('.json')?'application/json':'video/mp4');
     res.end(fs.readFileSync(local));return true;
    }
   }
   if(/^\/img_productos\/optimized\/(?:mini\/[\da-f]+\.json|[\da-f]+-\d+\.(?:webp|avif))$/.test(url.pathname)){
    const pathLocal=path.join(__dirname,'..',url.pathname);
    if(fs.existsSync(pathLocal)){
     res.setHeader('content-type',url.pathname.endsWith('json')?'application/json':'image/'+path.extname(pathLocal).slice(1));
     res.end(fs.readFileSync(pathLocal));return true;
    }
   }
   if(url.pathname==='/revision'){
    res.setHeader('Content-Type','text/html;charset=utf-8');
    res.end(`<!doctype html><html lang="es"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Revisión local · Para Tu Hogar</title><style>body{background:#f1f6fc;color:#142d54;max-width:700px;margin:6vh auto;padding:16px;font:17px/1.5 system-ui}img{width:72px;border-radius:14px}a{display:block;background:white;padding:14px;color:#164883;border:1px solid #cfdded;margin:10px 0;border-radius:15px;text-decoration:none;font-weight:650}a:hover{background:#e4effc}small{display:block;color:#526985;font-weight:400}h1{letter-spacing:-1.5px;line-height:1.1}</style><img src="/assets/icon-logo-96.webp" alt="Para Tu Hogar"><h1>Prueba tu tienda</h1><p>Entorno local con cuentas, testimonios y pedidos ficticios. Los cambios se comparten entre estas vistas hasta detener la demostración. Usa solo datos de prueba.</p>
    <a target="_blank" rel="noopener" href="/?demo=gestor">Mi tienda y ventas →<small>Ana · Plantillas, testimonios, cotizaciones, estados y resultados</small></a>
    <a target="_blank" rel="noopener" href="/?ref=${people[0].id}">Lo que ve un cliente de Ana →<small>Consulta una oferta o solicita un equipo. Si modificas la tienda, actualiza esta pestaña.</small></a>
    <a target="_blank" rel="noopener" href="/">Tienda principal →<small>Solo opiniones con permiso para esta vista.</small></a>
    <a target="_blank" rel="noopener" href="/?demo=admin">Revisión administrativa →<small>Aprueba o retira testimonios y revisa cancelaciones.</small></a>
    <a target="_blank" rel="noopener" href="/gestores.html#prueba">Captación de gestores →<small>Prueba una tienda y estima comisiones.</small></a>
    <a target="_blank" rel="noopener" href="/studio.html?equipo=pA&amp;equipo=pB">Magic Studio →<small>Abre Publicaciones para crear una tarjeta de testimonio. En el móvil entra por el menú superior.</small></a>
    <p>La demostración simula WhatsApp. Los enlaces y códigos QR de prueba solo sirven en este equipo. No se envían pedidos reales.</p></html>`);return true;
   }
   if(url.pathname==='/rest/v1/short_links'){
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    if(req.method==='POST'){
     let raw='';
     for await(const chunk of req){raw+=chunk;if(raw.length>4096){res.writeHead(413);res.end();return true}}
     const [row]=JSON.parse(raw);
     if(shortLinks.has(row.slug)){res.writeHead(409);res.end(JSON.stringify({code:'23505'}));return true}
     shortLinks.set(row.slug,row);res.writeHead(201);res.end();return true;
    }
    const q=url.searchParams;
    const row=q.has('slug')?shortLinks.get(q.get('slug').slice(3)):
     [...shortLinks.values()].find(r=>q.get('gestor')==='eq.'+r.gestor&&q.get('original_url')==='eq.'+r.original_url);
    res.end(JSON.stringify(row?[row]:[]));return true;
   }
   if(url.pathname==='/functions/v1/sales-hub'){
    let bytes=0;const parts=[];
    for await(const chunk of req){bytes+=chunk.length;if(bytes>560000){res.writeHead(413);res.end();return true}parts.push(chunk)}
    const r=await handler(new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(parts):undefined}));
    res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));return true;
   }
   if(url.pathname.startsWith('/functions/v1/')&&!url.pathname.endsWith('/secure-data')){
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({rows:[],data:[],items:[],designs:[],revision:0}));return true;
   }
   return false;
  },
  transform(data,file,origin){
   // Exercise the real shortener, but keep both ends of the demo on loopback.
   if(['js/storefront-support.min.js','js/short-links.js'].includes(file))return Buffer.from(String(data)+`
    ;(()=>{
     const links=window.PTHShortLinks,{shorten,resolve}=links;
     const local=value=>{const u=new URL(value);return location.origin+u.pathname+u.search+u.hash};
     links.shorten=async(...args)=>local(await shorten(...args));
     links.resolve=async slug=>{const hit=await resolve(slug);return {...hit,url:local(hit.url)}};
    })();`);
   if(file==='js/sala-sales.mjs')return Buffer.from(String(data).replace("'https://paratuhogar.org/?s='","location.origin+'/?s='"));
   if(file==='js/mini-photos.js')return Buffer.from(String(data).replace('async function preview(slot, url) {',"async function preview(slot, url) { if(url?.startsWith('/img_productos/')) return url;"));
   if(['js/storefront.min.js','js/studio-designs.js'].includes(file))return Buffer.from(String(data).replace(/https:\/\/raw\.githubusercontent\.com\/[^\x60"']+?\/img_productos\//g,'/img_productos/'));
   if(!file.endsWith('.html')||file==='sala/index.html')return data;
   const init=`<script src="/js/mini-photos.js"></script><script>
   Object.defineProperty(window,'localStorage',{value:sessionStorage,configurable:true});
   window.__shopDemo=text=>alert('Simulación local de WhatsApp\\n\\n'+text);
   const oldOpen=window.open;
   window.open=(url,...rest)=>{const u=new URL(url||'/',location.href);if(u.origin===location.origin||u.protocol==='blob:')return oldOpen.call(window,url,...rest);window.__shopDemo(u.searchParams.get('text')||'Enlace externo desactivado');return null};
   document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&a.href&&!a.download&&a.origin!==location.origin){e.preventDefault();e.stopImmediatePropagation();window.__shopDemo('Enlace externo desactivado')}},true);
   const query=new URLSearchParams(location.search),role=query.get('demo'),demoLogins=${JSON.stringify(login)};
   const studio=location.pathname==='/studio.html';
   const rec=studio?demoLogins.gestor:demoLogins[role];
   if(!rec&&query.has('ref'))for(const key of ['pth_secure_token','pth_secure_token_expires_at','pth_session'])localStorage.removeItem(key);
   if(rec){
    localStorage.setItem('pth_secure_token',rec.token);localStorage.setItem('pth_secure_token_expires_at',rec.expires);
    localStorage.setItem('pth_session',JSON.stringify({name:rec.profile.nombre,isAdmin:role==='admin',data:rec.profile}));
    if(!studio)window.addEventListener('load',()=>{let n=0;const t=setInterval(()=>{if(++n>200)clearInterval(t);if(!window.currentUserData||!PTHSecureData.accountId()||role==='gestor'&&(!window.PTHShop?.ready||typeof productosRaw==='undefined'||!productosRaw.length))return;clearInterval(t);
     if(role==='gestor')showSection('dashboard');
     if(query.get('tab')!=='inicio')setTimeout(()=>openSalesHub(role==='gestor'?(query.get('tab')==='sala'?'sala':'store'):'admin'),480)
    },100)});
   }
   for (const k of ['sl_tutorial_completed_v1','pth_subgestor_onboarding_v1','info_precios_v1','pth_intro_vista','pth_entry_logged'])localStorage.setItem(k,'true');
   if('serviceWorker' in navigator)Object.defineProperty(navigator,'serviceWorker',{value:undefined});
   <\/script>`;
   return Buffer.from(String(data).replaceAll('https://ljqwaovevfatkiigirhf.supabase.co',origin).replace('<head>','<head>'+init));
  }
 });
 fixture=demo.f;const a=demo.actors.a,b=demo.actors.b;
 for(const [i,person] of [a,b].entries()){
  Object.assign(person,people[i?2:0],{nombre_publico:i?'Administración':'Ana',activo:true});
  fixture.rows.pth_secure_sessions[i].gestor_id=person.id;
  fixture.rows.pth_feedback_announcement_ack[i].gestor_id=person.id;
 }
 fixture.rows.productos=structuredClone(products);fixture.rows.pedidos=structuredClone(orders);
 const old=fixture.db.rpc;
 fixture.db.rpc=async(name,args)=>{
  if(['pth_service_pilot','pth_services'].includes(name)&&['portal','public_catalog'].includes(args.p_operation)){
   return {data:{published:{},commissions:{},revision:0,launchRevision:0,zones:[]},error:null};
  }
  if(name==='pth_ranking_summary'){
   const data=summary(args.p_actor_id);
   data.period={kind:'created-delivered-30d',timeZone:'America/Havana',key:'2026-12-19',startDate:'2026-11-20',endDate:'2026-12-19',startAt:'2026-11-20T05:00:00Z',endAt:'2026-12-20T02:00:00Z',cacheUntil:'2026-12-20T05:00:00Z'};
   data.updatedAt=data.period.endAt;return {data,error:null}
  }
  return old(name,args)
 };
 if(child){
  const parent=people[1];
  fixture.rows.gestores.push({...parent,estado:'activo',activo:true});
  Object.assign(a,{parent_id:parent.id,parent_nombre:parent.nombre,rol:'subgestor'});
  await db.db.query("update gestores set parent_id=$1,rol='subgestor' where id=$2",[parent.id,a.id]);
  fixture.rows.precios_personalizados=[{gestor:parent.nombre,producto_id:'792c93c8-e59f-4d2e-a830-4aa9b1cb9ae5',visible_subgestor:false}];
 }
 login=Object.fromEntries(roles.map((r,i)=>[r,{token:i?demo.tokens.b:demo.tokens.a,expires:String(demo.until),profile:{...(i?b:a),password:'__session__'}}]));
 handler=createHandler({localOrigin:demo.origin,session:async auth=>Object.values(login).find(x=>'Bearer '+x.token===auth)?.profile.id,rateKey:async(_,op)=>'demo-'+op,
  call:async(id,args)=>{try{return await db.call(id,args)}catch(e){if(e.code!=='P0001')console.warn('Base de prueba',e.code,e.message.slice(0,140));throw e}},
  images:{write:async(k,v)=>storage.set(k,v),remove:async k=>storage.delete(k),read:async k=>storage.get(k)}});
 const ana=people[0].id,admin=people[2].id;
 await db.call(ana,{op:'save',settings:{theme:'vitrina',color:'azul',intro:'Te ayudo a elegir el equipo ideal para tu hogar',picks:['pA','pB','pC'],categories:[],channel:'',group:''}});
 if(!child)for(const [i,alias,quote] of [[0,'Laura · Ejemplo','Me ayudó a comprobar las medidas antes de pedirla. Entró justo en el espacio que tenía.'],[1,'Carlos · Ejemplo','Me explicaron cuánto costaba el envío antes de confirmar. Pagué al recibir la nevera.']]){
  const {id}=await db.call(ana,{op:'review',kind:'product',order:orders[i].id,product:products[i].id,quote,alias,permission:true,main:!i,share:true});
  await db.call(admin,{op:'moderate',id,status:'approved'});
 }
 return {origin:demo.origin,owner:ana,close:async()=>{await demo.close();await db.close()}};
}
module.exports={start};
if(require.main===module)start().then(app=>{
 const link=app.origin+'/revision';
 console.log(link);
 if(process.argv.includes('--open')&&process.platform==='darwin')require('node:child_process').execFile('open',[link],()=>{});
 process.on('SIGINT',async()=>{await app.close();process.exit()});
}).catch(e=>{console.error(e.message);process.exit(1)});
