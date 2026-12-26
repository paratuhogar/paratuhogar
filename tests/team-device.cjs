// Local mobile smoke fixture. Only public UI files are served; no outgoing requests.
const http=require('node:http'),fs=require('node:fs');
function phoneTest(){
 const send=fetch.bind(window);
 const post=body=>send('/result',{method:'POST',body:JSON.stringify(body)});
 const parent={id:'root',nombre:'Demo',estado:'activo',teamVersion:2};
 const members=Array.from({length:1000},(_,i)=>({id:'m'+i,nombre:'Comercial '+i,estado:i?'activo':'pendiente_subgestor',parent_id:'root',created_at:new Date().toISOString()}));
 const orders=[{id:'a',member_id:'m1',estado:'Entregado',comision_subgestor:6,subgestor_nombre:'Comercial 1',matches:1}];
 localStorage.setItem('pth_secure_token','a'.repeat(64));
 localStorage.setItem('pth_secure_token_expires_at',Date.now()+3600000);
 let calls=0,fail=false,lcp=0,cls=0;
 for(const type of ['largest-contentful-paint','layout-shift']){
  try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(type==='layout-shift'){if(!e.hadRecentInput)cls+=e.value;}else lcp=e.startTime;}).observe({type,buffered:true});}catch{}
 }
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 window.fetch=async(url,options)=>{
  if(fail)throw Error('offline');
  await wait(170);
  if(String(url).includes('short_links'))return Response.json([{slug:'demo123'}]);
  const body=JSON.parse(options.body);calls++;
  const data={session:{profile:parent,expiresAt:new Date(Date.now()+3600000).toISOString()},list:{rows:[]},summary:{members,totals:[{member_id:'m1',due:6,earned:6,delivered:1,orders:1}],due:6,notes:[]},payroll:orders,report:{rows:[]}}[body.operation||body.action];
  return Response.json({data,error:null});
 };
 window.open=()=>null;
 window.addEventListener('error',e=>post({error:e.message}));
 window.addEventListener('load',async()=>{
  const el=q=>document.querySelector(q);
  const check=async(q,fn=()=>true)=>{
   for(let i=0;i<130;i++){
    if(el(q)&&fn(el(q)))return el(q);
    await wait(50);
   }
   throw Error(q);
  };
  const click=async q=>{(await check(q)).click();await wait(110);if(document.documentElement.scrollWidth>innerWidth)throw Error('overflow '+q);};
  try{
   await check('#counter-equipo',e=>e.textContent==='999');
   const ms=Math.round(performance.now()),startup=calls;
   await wait(900);
   const initial={lcp,cls};
   await click('#dock [data-tab=equipo]');await click('.entry');await check('[data-action=coach]');
   await click('#dock [data-tab=nominas]');await check('.entry');
   await click('#dock [data-tab=invitar]');await check('#message',e=>e.value.includes('demo123'));
   await click('[data-share=qr]');await check('#poster');el('#tool').close();
   await click('#btn-toggle-grupos-web');await check('.group');
   fail=true;await click('#refresh');await check('#errors button');
   fail=false;dispatchEvent(new Event('online'));await check('#counter-equipo',e=>e.textContent==='999');
   await wait(350);
   await post({pass:startup===3,width:innerWidth,height:innerHeight,ms,startup,initial,includingScriptedNavigation:{lcp,cls},calls});
   document.body.textContent='Para Tu Hogar · Prueba móvil completada. Puedes cerrar esta pestaña.';
  }catch(e){await post({failed:e.message});}
  finally{localStorage.removeItem('pth_secure_token');localStorage.removeItem('pth_session');}
 });
}
const server=http.createServer((req,res)=>{
 const file=req.url.slice(1).split('?')[0];
 if(file==='result'&&req.method==='POST'){
  let body='';req.on('data',x=>body+=x);req.on('end',()=>{console.log(body.slice(0,500));res.end();server.close();});return;
 }
 if(!/^(subgestores\.html|(?:css|assets|js)\/[\w./-]+\.(?:js|css|woff2|webp))$/.test(file)||file.includes('..')||!fs.existsSync(file)){res.writeHead(404);return res.end();}
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'");
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Type',({js:'text/javascript',html:'text/html',css:'text/css',webp:'image/webp',woff2:'font/woff2'})[file.split('.').pop()]);
 if(file==='subgestores.html')res.end(fs.readFileSync(file,'utf8').replace('</head>','<script>('+phoneTest.toString()+')()</script></head>'));
 else fs.createReadStream(file).pipe(res);
});
server.listen(18742,'127.0.0.1',()=>console.log('READY'));
setTimeout(()=>server.close(),90000).unref();
