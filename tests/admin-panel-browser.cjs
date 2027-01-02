const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const bodyClass=html.match(/<body class="([^"]*)"/)[1];
const nav=html.match(/<nav id="admin-master-nav"[\s\S]*?<\/nav>/)[0];
const review=html.match(/<aside id="admin-pending-review"[\s\S]*?<\/aside>/)[0];
const pending=html.slice(html.indexOf('<div id="cnt-aprobaciones"'),html.indexOf('    <!-- BLOQUE 2: ACTIVOS -->',html.indexOf('<div id="cnt-aprobaciones"')))+'</div>';
const css=['css/tailwind.min.css','css/admin-panel.css'].map(p=>fs.readFileSync(path.join(root,p),'utf8')).join('\n');
const storefront=fs.readFileSync(path.join(root,'js/storefront.js'),'utf8'),extras=fs.readFileSync(path.join(root,'js/storefront-extras.js'),'utf8');
const tabCode=storefront.slice(storefront.indexOf('function changeAdminTab(tab)'),storefront.indexOf('// Registro de estadísticas',storefront.indexOf('function changeAdminTab(tab)')));
const pendingCode=extras.slice(extras.indexOf('let pendingGestoresCache'),extras.indexOf('// 2. RENDERIZADO DE TABLA'));
const sdk=`var calls=[],failTraffic=false,failCharts=false,hangTraffic=false,actions=[],chartConfigs=[];
var supabaseClient={from(table){let start=0,end=499,filters=[],columns='*',head=false;
const q={select(c,o={}){columns=c;head=o.head;return q},gte(c,v){filters.push(['gte',c,v]);return q},lte(c,v){filters.push(['lte',c,v]);return q},order(c,o){return q},range(a,b){start=a;end=b;return q},abortSignal(s){q.signal=s;return q},then(ok,no){calls.push({table,start,end,filters,columns,head});if(hangTraffic&&table==='link_analytics')return new Promise(()=>{}).then(ok,no);const time=new Date(Date.now()-86400000).toISOString();let result=table==='pedidos'?{data:null,count:800,error:null}:{data:Array.from({length:table==='link_analytics'?1601:1100},(_,id)=>table==='link_analytics'?{id,timestamp:time,agent_name:'<img src=x onerror="window.executed=true">',pais:'Cuba',os:'Android'}:{id,fecha:time,nombre_producto:'__proto__'}).slice(start,end+1),error:null};if(failTraffic&&table==='link_analytics'&&start>=500)result={data:null,error:{message:'secret text'}};return Promise.resolve(result).then(ok,no)}};return q;}};
window.PTHAssets={load(name){if(name==='charts'&&failCharts)return Promise.reject(Error('CDN unavailable'));return Promise.resolve()}};
window.Chart=function(ctx,config){chartConfigs.push(config);this.destroy=()=>{}};
var approveGestorOnly=(id,name)=>actions.push(['activate',id,name]),approveGestor=(id,state)=>actions.push(['reject',id,state]);`;
function contrast(color,bg){const lum=c=>{const a=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};const a=[lum(color),lum(bg)].sort((a,b)=>b-a);return (a[0]+.05)/(a[1]+.05);}
(async()=>{const browser=await chromium.launch({executablePath:process.env.PTH_BROWSER_EXECUTABLE||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
 for(const width of [360,390,1280])for(const dark of [false,true]){
  const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.abort());
  await page.setContent(`<!doctype html><html lang="es" class="${dark?'dark':''}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body class="${bodyClass}"><section style="padding:16px">${review}${nav}<div id="cnt-logistica" class="tab-cnt"></div><div id="cnt-inventario" class="tab-cnt hidden"></div>${pending}<div id="cnt-trafico" class="tab-cnt hidden"></div></section><script>${sdk}</script><script>${fs.readFileSync(path.join(root,'js/admin-panel-data.js'),'utf8')}</script><script>${tabCode}\n${pendingCode}</script><script>${fs.readFileSync(path.join(root,'admin-stats.js'),'utf8')}</script></body></html>`);
  assert.equal(await page.locator('#tab-trafico').count(),1);assert.equal(await page.locator('#admin-master-nav button button').count(),0);
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'js/admin-work-view.js'),'utf8')});
  const pilot=page.locator('#service-pilot-link'),settings=page.locator('#service-settings-link');
  assert.equal(await pilot.isVisible(),false);
  assert.equal(await settings.isVisible(),false);
  await page.evaluate(()=>PTHWorkView.syncButtons({id:'test',estado:'activo',rol:'logistica'},true));
  assert.equal(await pilot.isVisible(),false);
  assert.equal(await settings.isVisible(),false);
  await page.evaluate(()=>PTHWorkView.syncButtons({id:'test',estado:'activo',rol:'admin'},true));
  assert.equal(await pilot.count(),0);
  assert.equal(await settings.isVisible(),true);
  assert.equal(await settings.getAttribute('href'),'servicios.html#configuracion');
  const controls=await page.locator('#admin-master-nav > *').evaluateAll(ns=>ns.map(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return {left:r.left,right:r.right,width:r.width,height:r.height,scroll:n.scrollWidth,client:n.clientWidth,color:s.color,bg:s.backgroundColor};}));
  for(const c of controls){assert.ok(c.height>=44&&c.width>=44&&c.left>=0&&c.right<=width);assert.ok(c.scroll<=c.client);assert.ok(contrast(c.color,c.bg)>=4.5);}
  await page.locator('#tab-logistica').focus(); await page.keyboard.press('Tab');
  assert.equal(await page.locator('#tab-subgestores').evaluate(n=>n===document.activeElement && getComputedStyle(n).outlineWidth==='3px'),true);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('#tab-mensajeria').evaluate(n=>n===document.activeElement && getComputedStyle(n).outlineWidth==='3px'),true);
  await page.click('#tab-inventario');assert.equal(await page.locator('#tab-inventario').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#tab-logistica').getAttribute('aria-pressed'),'false');
  await page.click('#tab-aprobaciones');await page.evaluate(()=>{const now=Date.now();window.fixturePendingTime=now;Date.now=()=>window.fixturePendingTime;pendingGestoresCache=[{id:'recent',estado:'pendiente',created_at:new Date(now-1000).toISOString(),nombre:'<img src=x onerror="window.executed=true">',telefono:'prueba'},{id:'boundary',estado:'pendiente',created_at:new Date(now-7*86400000).toISOString(),nombre:'Límite de siete días'},{id:'old',estado:'pendiente',created_at:new Date(now-70*86400000).toISOString(),nombre:'Anterior',telefono:'demo-phone',email:'demo@example.test'},{id:'missing',estado:'pendiente',created_at:null,nombre:'Sin fecha'},{id:'future',estado:'pendiente',created_at:new Date(now+86400000).toISOString(),nombre:'Fecha futura'},{id:'recent',estado:'pendiente',created_at:new Date(now-1000).toISOString(),nombre:'Duplicado'},{id:'approved',estado:'activo',nombre:'Carlos demo aprobado',created_at:new Date(now-80*86400000).toISOString()},{id:'rejected',estado:'bloqueado',nombre:'Demo rechazado'},{id:'child',estado:'pendiente',parent_id:'parent',nombre:'Demo subgestor'}];renderPendingGestores()});
  assert.equal(await page.locator('#admin-pending-order').inputValue(),'oldest');
  assert.equal(await page.locator('#list-admin-aprobaciones tr').count(),5);assert.equal(await page.locator('#admin-pending-count').textContent(),'5');assert.equal(await page.locator('#list-admin-aprobaciones img').count(),0);
  assert.equal(await page.locator('#admin-pending-review').isVisible(),true);assert.equal(await page.locator('#admin-pending-review-total').textContent(),'5');
  assert.equal(await page.locator('#admin-pending-review-label').textContent(),'pendientes');
  assert.equal(await page.locator('#admin-pending-headline').textContent(),'2 llevan más de 48 horas sin revisar');
  assert.equal(await page.locator('#admin-pending-review-age').textContent(),'La más antigua lleva 70 días en espera.');
  const bodyBackground=await page.locator('body').evaluate(n=>getComputedStyle(n).backgroundColor);
  const sectionHeading=await page.locator('#cnt-aprobaciones h4').first().evaluate(n=>getComputedStyle(n).color);assert.ok(contrast(sectionHeading,bodyBackground)>=4.5);
  const sectionNote=await page.locator('#admin-pending-summary').evaluate(n=>getComputedStyle(n).color);assert.ok(contrast(sectionNote,bodyBackground)>=4.5);
  assert.ok((await page.locator('#admin-pending-review-age').getAttribute('title')).includes('2 registradas hace más de 24 horas · 2 hace más de 48 horas'));
  const cardColors=await page.locator('#admin-pending-review').evaluate(n=>{const s=getComputedStyle(n);return {bg:s.backgroundColor,color:s.color,animation:s.animationName,duration:s.animationDuration};});
  assert.ok(contrast(cardColors.color,cardColors.bg)>=4.5);assert.equal(cardColors.animation,'admin-pending-breathe');assert.equal(cardColors.duration,'4s');
  const noteColors=await page.locator('#admin-pending-review-age').evaluate(n=>getComputedStyle(n).color);assert.ok(contrast(noteColors,cardColors.bg)>=4.5);
  const badge = page.locator('#admin-pending-count');
  const badgeStyle = await badge.evaluate(n => {
   const s = getComputedStyle(n);
   return {color:s.color, bg:s.backgroundColor, animation:s.animationName};
  });
  assert.equal(badgeStyle.bg,'rgb(196, 22, 50)');
  assert.ok(contrast(badgeStyle.color,badgeStyle.bg)>=4.5);
  assert.equal(badgeStyle.animation,'admin-pending-pulse');
  const totalColors=await page.locator('.pending-total').evaluate(n=>[getComputedStyle(n).color,getComputedStyle(n).backgroundColor]);
  assert.ok(contrast(...totalColors)>=4.5);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('#admin-pending-review').evaluate(n=>getComputedStyle(n).animationName),'none');
  assert.equal(await badge.evaluate(n=>getComputedStyle(n).animationName),'none');
  assert.equal(await page.locator('#admin-pending-review-title').evaluate(n=>getComputedStyle(n,'::before').animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#list-admin-aprobaciones button').first().click();assert.equal((await page.evaluate(()=>actions))[0][1],'old');
  assert.ok((await page.locator('#list-admin-aprobaciones').textContent()).includes('demo@example.test'));
  assert.ok((await page.locator('#list-admin-aprobaciones').textContent()).includes('Fecha por revisar'));
  assert.ok(!(await page.locator('#list-admin-aprobaciones').textContent()).includes('Carlos demo aprobado'));
  assert.ok(!(await page.locator('#list-admin-aprobaciones').textContent()).includes('Demo rechazado'));
  await page.selectOption('#admin-pending-order','newest');assert.equal(await page.locator('#list-admin-aprobaciones tr').count(),5);assert.equal(await page.locator('#admin-pending-count').textContent(),'5');assert.ok((await page.locator('#list-admin-aprobaciones tr').first().textContent()).includes('<img'));
  await page.selectOption('#admin-pending-order','oldest');assert.ok((await page.locator('#list-admin-aprobaciones tr').first().textContent()).includes('Anterior'));
  await page.click('#tab-inventario');assert.equal(await page.locator('#admin-pending-review').isVisible(),true,'pending card persists across admin tabs');
  const reviewButton=page.getByRole('button',{name:'Revisar ahora',exact:true});
  const cta=await reviewButton.evaluate(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return {height:r.height,color:s.color,bg:s.backgroundColor};});
  assert.ok(cta.height>=44);assert.ok(contrast(cta.color,cta.bg)>=4.5);
  await reviewButton.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#admin-pending-order').inputValue(),'oldest');assert.equal(await page.locator('#list-admin-aprobaciones tr').count(),5);assert.equal(await page.locator('#admin-pending-order').evaluate(n=>n===document.activeElement),true);
  if(process.env.PTH_ADMIN_SCREENSHOTS){fs.mkdirSync(process.env.PTH_ADMIN_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.PTH_ADMIN_SCREENSHOTS,`all-pending-card-${width}-${dark?'dark':'light'}.png`),fullPage:true});}
  await page.evaluate(()=>{fixturePendingTime+=1;renderPendingGestores()});assert.equal(await page.locator('#admin-pending-count').textContent(),'5');assert.equal(await page.locator('#list-admin-aprobaciones tr').count(),5,'age never removes a pending request');
  await page.evaluate(async()=>{const previous=supabaseClient.from;supabaseClient.from=()=>{throw Error('private database detail')};await loadPendingGestores();supabaseClient.from=previous;});
  assert.equal(await page.locator('#admin-pending-count').isVisible(),false);assert.equal(await page.locator('#admin-pending-review').isVisible(),false);assert.ok((await page.locator('#admin-pending-review-state').textContent()).includes('última consulta'));assert.ok(!(await page.locator('#admin-pending-review-state').textContent()).includes('private'));
  await page.selectOption('#admin-pending-order','newest');assert.equal(await page.locator('#admin-pending-count').isVisible(),false);assert.ok((await page.locator('#admin-pending-review-state').textContent()).includes('última consulta'),'changing the order does not claim stale data was refreshed');
  assert.equal(await page.locator('#admin-pending-review').isVisible(),false);
  await page.click('#tab-trafico');await page.waitForFunction(()=>document.getElementById('stat-total-clicks')?.textContent==='1,601');
  assert.equal(await page.locator('#stat-orders').textContent(),'800');assert.equal(await page.locator('#traffic-table-0 img').count(),0);assert.equal(await page.evaluate(()=>window.executed),undefined);
  const calls=await page.evaluate(()=>calls);assert.equal(calls.filter(c=>c.table==='link_analytics').length,4);assert.equal(calls.filter(c=>c.table==='metricas_vistas').length,3);assert.ok(calls.every(c=>c.filters.length===2));assert.ok(calls.every(c=>!c.columns.includes('ip_address')));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(process.env.PTH_ADMIN_SCREENSHOTS){fs.mkdirSync(process.env.PTH_ADMIN_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.PTH_ADMIN_SCREENSHOTS,`admin-${width}-${dark?'dark':'light'}.png`),fullPage:true});}
  await page.evaluate(()=>{failCharts=true;return refreshTrafficDashboard()});assert.equal(await page.locator('#stat-total-clicks').textContent(),'1,601');assert.ok((await page.locator('#traffic-chart-status').textContent()).includes('No se pudieron'));
  await page.evaluate(()=>{failTraffic=true;return refreshTrafficDashboard()});assert.equal(await page.locator('#stat-total-clicks').textContent(),'—');assert.equal(await page.locator('#traffic-refresh').isDisabled(),false);assert.ok(!(await page.locator('#traffic-status').textContent()).includes('secret'));
  await page.evaluate(()=>{failTraffic=false;failCharts=false;return refreshTrafficDashboard()});assert.equal(await page.locator('#stat-total-clicks').textContent(),'1,601');
  await page.selectOption('#traffic-period','7');await page.waitForFunction(()=>document.getElementById('traffic-refresh').disabled===false);assert.ok((await page.evaluate(()=>calls.at(-1).filters[0][2])).length>10);
  await page.evaluate(()=>{hangTraffic=true;refreshTrafficDashboard()});await page.click('#tab-inventario');await page.waitForTimeout(50);assert.equal(await page.locator('#cnt-trafico').isVisible(),false);assert.equal(await page.evaluate(()=>pthTrafficRefreshTimer===null),true);
  await page.evaluate(()=>{pendingGestoresRefreshFailed=false;pendingGestoresCache=[{id:'history-only',estado:'pendiente',nombre:'Historial conservado',created_at:new Date(Date.now()-8*86400000).toISOString()}];renderPendingGestores()});assert.equal(await page.locator('#admin-pending-review').isVisible(),true);assert.equal(await page.locator('#admin-pending-count').textContent(),'1');await page.click('#tab-aprobaciones');await page.selectOption('#admin-pending-order','oldest');assert.ok((await page.locator('#list-admin-aprobaciones').textContent()).includes('Historial conservado'));
  await page.evaluate(()=>{pendingGestoresCache=[];renderPendingGestores()});assert.equal(await page.locator('#admin-pending-review').isVisible(),false);assert.equal(await page.locator('#admin-pending-count').isVisible(),false);
  await page.evaluate(()=>{pendingGestoresCache=[{id:'private-request',estado:'pendiente',nombre:'private name',created_at:new Date().toISOString()}];renderPendingGestores();window.dispatchEvent(new Event('pth:session-changed'))});assert.equal(await page.locator('#admin-pending-review').isVisible(),false);assert.equal(await page.locator('#list-admin-aprobaciones').textContent(),'');assert.equal(await page.locator('#admin-pending-review-age').textContent(),'');
  if(width===390&&!dark){
   await page.evaluate(()=>{window.lateQueryCalls=[];supabaseClient.from=table=>{lateQueryCalls.push(table);const q={select(){return q},in(){return q},order(){return q},range(){return q},then(ok,no){return new Promise(resolve=>window.settlePrivateQuery=resolve).then(ok,no)}};return q;};window.privateRead=loadPendingGestores();});
   await page.waitForFunction(()=>typeof window.settlePrivateQuery==='function');
   await page.evaluate(async()=>{window.dispatchEvent(new Event('pth:session-changed'));settlePrivateQuery({data:[{id:'late-private',estado:'pendiente',nombre:'Late private response',created_at:new Date().toISOString()}],error:null});await privateRead;});
   assert.equal(await page.locator('#admin-pending-review').isVisible(),false);assert.equal(await page.locator('#list-admin-aprobaciones').textContent(),'');assert.equal(await page.locator('#admin-pending-order').inputValue(),'oldest');assert.deepEqual(await page.evaluate(()=>lateQueryCalls),['gestores']);
  }
  assert.deepEqual(errors,[]);await page.close();console.log(`PASS admin ${width}px ${dark?'dark':'light'}: navigation, contrast, all pending dates and order, inert text/actions, uncapped windowed reads, recovery and interrupted navigation`);
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
