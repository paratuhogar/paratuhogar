// Seller-only tools. All selection and export data stays in memory for this session.
(function(root){
 'use strict';
 const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
 const fold=s=>clean(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const money=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const category=p=>fold(p.categoria)||'varios';
 const eligible=p=>p&&Number.isFinite(Number(p.precio))&&Number(p.precio)>0;
 const aliases=[
  ['nevera','neveras refrigerador refrigeradores refrigeradora freezer congelador refri'],
  ['lavadora','lavadoras lavadora lavasecadora'],
  ['ventilador','ventiladores ventilador abanico'],
  ['split','split climatizador aire acondicionado'],
  ['televisor','tv televisores televisor television']
 ];
 function vocab(name){
  const terms=fold(name).split(/[^a-z0-9]+/);
  return aliases.filter(([key,words])=>terms.includes(key)||words.split(' ').some(w=>terms.includes(w)&&w!=='aire')).map(([key,words])=>key+' '+words).join(' ');
 }
 const units=s=>s.replace(/(\d+(?:[.,]\d+)?)\s*(kilos?|kg|litros?|l|pies|btu|watts?|w|pulgadas?|["″])(?=\s|$|[^a-z0-9])/gi,
   (_,n,u)=>n.replace(',','.')+(/^(k)/i.test(u)?'kg':/^l/i.test(u)?'l':/^w/i.test(u)?'w':/^(pul|["″])/i.test(u)?'in':u.toLowerCase()));
 // A model number or "10 kg" alone is never a budget.
 function parse(query,tariffs={}){
  let text=fold(query).slice(0,320).replace(/(\d)[.,](?=\s|$)/g,'$1').replace(/\b(\d{1,3})[.,](\d{3})\b/g,'$1$2'),max=null,strict=false,place=null;
  const delivery=/\b(envio|incluid[ao]|entrega|mensajeria|domicilio)\b/.test(text);
  if(/\b(?:en|para|hasta|a)\s/.test(text)){
   const candidates=[];
   for(const [municipio,areas] of Object.entries(tariffs)){
    for(const localidad of Object.keys(areas)){
     const name=fold(localidad);
     if(!name||name.length<3||!text.includes(name))continue;
     const pattern=new RegExp('(?:^|\\s)(?:en|para|hasta|a) (?:el |la )?'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[\\s.,!?])');
     if(pattern.test(text))candidates.push({municipio,localidad,name,pattern});
    }
   }
   candidates.sort((a,b)=>b.name.length-a.name.length);
   if(candidates.length){
    const chosen=candidates[0];
    if(candidates.length===1||chosen.name.length>candidates[1].name.length)place=chosen;
    text=text.replace(chosen.pattern,' ');
   }
  }
  if(!/\b(?:cup|pesos?|mn|eur)\b/.test(text)){
   text=text.replace(/(?:\b(menos de|por debajo de|hasta|no mas de|maximo|tope|presupuesto(?: de)?|con|por)\s*\$?\s*(\d{1,7}(?:[.,]\d{1,2})?)(?![\d.,]|\s*(?:kg|kilos?|l\b|litros?|pies|btu|watts?|w\b|pulgadas?|["″]))|\$\s*(\d{1,7}(?:[.,]\d{1,2})?)\b|\b(\d{1,7}(?:[.,]\d{1,2})?)\s*(?:usd|dolares|\$))(?:\s*(?:usd|dolares|\$))?/g,
    (_,prefix,a,b,c)=>{max=Number((a||b||c).replace(',','.'));strict=prefix==='menos de'||prefix==='por debajo de';return ' ';});
  }
  const relevant=units(text).replace(/\b(?:necesito|quisiera|quiero|cuesta|cuanto|cuestan|tienen|tienes|busco|buscando|estoy|hola|buenas|puedes|mostrar|muestrame|una|unas|unos|un|alguna|algun|los|las|de|que|sea|para|con|en|por|favor|me|a|casa|mi|al|del|el|la|y|incluid[ao]|domicilio|mensajeria|envio|entrega|presupuesto|dolares|usd)\b/g,' ').replace(/[¡!¿?;:]|[.,](?!\d)/g,' ');
  return {words:clean(relevant),max,strict,place,delivery};
 }
 const tokens=s=>s.split(/[^a-z0-9.]+/).filter(Boolean);
 function buildIndex(rows,MiniSearch){
  const index=new MiniSearch({fields:['title','category','aliases'],tokenize:tokens});
  index.addAll(rows.map((p,id)=>({id,title:units(fold(p.nombre)),category:fold(p.categoria),aliases:vocab(p.nombre)})));
  return index;
 }
 function lookup(index,words){
  if(!index||!words)return [];
  return index.search(words,{combineWith:'AND',boost:{title:3,category:1.2},prefix:t=>t.length>1&&!/\d/.test(t),
   fuzzy:t=>/^[a-z]{5,}$/.test(t)?(t.length>=8?2:1):false});
 }
 function quote(p,zone,tariffs,rules){
  if(rules.requiresPickup(p))return {pickup:true,fee:0,fast:false};
  if(!zone)return {pickup:false,fee:null,fast:false};
  const args={lines:[{...p,qty:1}],municipio:zone.municipio,localidad:zone.localidad,tariffs};
  const fast=zone.express&&rules.expressOffer(args);
  return {pickup:false,fee:fast?fast.price:rules.shipping(args),fast:!!fast};
 }
 // A comparison is two mutually exclusive one-unit quotes, never a basket.
 function customerRow(p,delivery,rules){
  const price=Number(p.precio),{fee,fast,pickup}=delivery;
  const size=/(\d+(?:[.,]\d+)?)\s*(kg|litros?|l\b|pies|btu|watts?|w\b|pulgadas?|["″])/i.exec(p.nombre);
  return {name:clean(p.nombre),price,warranty:rules.warrantyLabel(p.garantia),
   spec:size?size[1]+' '+size[2].toLowerCase():'',photo:p.thumbnail||p.image1||p.image2||p.image3||'',
   fee,pickup,fast,total:fee===null?null:round(price+fee)};
 }
 function caption(rows,place){
  const [a,b]=rows,save=round(b.total-a.total);
  const note=a.pickup?'para recoger en almacén':'con entrega '+(a.fast?'exprés ':'')+'en '+place;
  const warranty=s=>s==='Por confirmar'?'Garantía por confirmar':/garant/i.test(s)?s:s+' de garantía';
  return 'Te paso dos opciones '+note+'.\n\n'+rows.map(x=>'• '+x.name+' por '+money(x.total)+' USD · '+warranty(x.warranty)).join('\n')+
   '\n\n'+(save?'Con la primera ahorras '+money(save)+' USD.':'Ambas cuestan lo mismo.')+' ¿Cuál te interesa más?';
 }
 function create({delivery,key,html,glyph,icon,whatsapp,grid,section,summary,products,tariffs,current,online,available,changeList,original,client,refresh}){
  const $=id=>document.getElementById(id),input=$('search-bar'),rules=root.PTHCheckoutForm;
  const compareIcon=icon('M3 4h7v16H3ZM14 4h7v16h-7Z');
  const tray=document.createElement('div'),hint=document.createElement('div'),dialog=document.createElement('dialog');
  tray.id='qc-tray';tray.hidden=true;
  tray.innerHTML='<button type="button" data-c="show">'+compareIcon+'<span></span></button><button type="button" aria-label="Quitar selección" data-c="clear">'+glyph('close')+'</button>';
  section.append(tray);
  hint.id='qc-match';hint.hidden=true;hint.setAttribute('role','status');$('qo-results').before(hint);
  dialog.id='qc-dialog';dialog.setAttribute('aria-labelledby','qc-title');
  document.body.append(dialog);
  const toast=document.createElement('p');toast.id='qc-toast';toast.hidden=true;toast.setAttribute('role','status');document.body.append(toast);
  let toastTimer,workspace,asset,stage,job,serial=0,zoomSerial=0,gallery,ids=[],timer;
  let lastPlan,lastQuery,lastTariffs,rows,index,loading,cache,accounts,attemptedZone='';
  const token=()=>root.PTHSecureData.token();
  const identity=()=>current()+'|'+(token()||'');
  function notify(text){
   toast.hidden=false;toast.textContent=text;clearTimeout(toastTimer);
   toastTimer=setTimeout(()=>{toast.hidden=true},3400);
  }
  function plan(q){
   const raw=fold(q);
   if(lastQuery!==raw||lastTariffs!==tariffs()){
    lastQuery=raw;lastTariffs=tariffs();lastPlan=parse(raw,lastTariffs);
   }
   return lastPlan;
  }
  function loadSearch(){
   if(root.MiniSearch||loading||!current())return;
   loading=root.PTHAssets.load('sellerSearch').then(()=>{
    if(current()&&input.value.trim())changeList();
   }).catch(()=>{}).finally(()=>{loading=null;});
  }
  function matcher(q){
   if(!current()||!q)return null;
   const {words,max,strict}=plan(q);
   if(rows!==products()){rows=products();index=cache=null;}
   if(!root.MiniSearch)loadSearch();
   if(!index&&root.MiniSearch){index=buildIndex(rows,root.MiniSearch);cache=null;}
   if(cache?.words!==words){
    const results=lookup(index,words);
    const matches=new Set(results.map(hit=>rows[hit.id]));
    const originalMatch=root.PTHCatalogSearch.match(words);
    // Exact capacity avoids matching 10 kg within 110 kg in substring search.
    const measures=tokens(words).filter(w=>/^\d+(?:\.\d+)?(?:kg|l|pies|btu|w|in)$/.test(w));
    const legacy=p=>originalMatch(p)&&measures.every(w=>tokens(units(fold(p.nombre))).includes(w));
    const normalized=words.split(' ').map(term=>{
     if(!results.length||!/^[a-z]{5,}$/.test(term)||results[0].terms.includes(term))return term;
     const best=lookup(index,term)[0];
     return best?.terms.find(t=>!t.startsWith(term)&&best.match[t]?.includes('title'))||term;
    }).join(' ');
    cache={words,matches,legacy,normalized};
   }
   const {matches,legacy}=cache;
   return p=>{
    if(words&&!matches.has(p)&&!legacy(p))return false;
    if(max===null)return true;
    if(!eligible(p))return false;
    const fee=delivery.zone?quote(p,delivery.zone,tariffs(),rules).fee:0;
    if(fee==null)return false;
    const amount=round(Number(p.precio)+fee);
    return strict?amount<max:amount<=max;
   };
  }
  function detectZone(){
   const {place}=plan(input.value);
   if(!place){attemptedZone='';return;}
   const code=place.municipio+'|'+place.localidad;
   if(code!==attemptedZone){
    attemptedZone=code;
    delivery.useZone(place.municipio,place.localidad);
   }
  }
  let showExample=false;
  function listChanged(){
   if(!current())return;
   const q=input.value.trim(),{words,max,strict,place,delivery:needsZone}=plan(q);
   const notes=[];
   // Don't insert a new row on lazy load, or remove it between pointerdown and click.
   if(q||delivery.zone)showExample=false;
   if(showExample)notes.push('Prueba «lavadora hasta $320 en Vedado»');
   if(words&&cache?.words===words&&cache.normalized!==words)notes.push('Buscamos «'+cache.normalized+'»');
   if(max!==null)notes.push((strict?'Menos de ':'Hasta ')+money(max)+' USD'+(delivery.zone?' con entrega':' sin mensajería'));
   const ask=(!delivery.zone&&(max!==null||needsZone||place));
   if(ask&&!notes.length)notes.push('Incluye la entrega en tu búsqueda');
   hint.hidden=!notes.length;
   hint.innerHTML=notes.length?glyph('spark')+'<span>'+html(notes.join(' · '))+'</span>'+(ask?'<button type="button">Elegir zona</button>':''):'';
   if(dialog.open&&!dialog.inert&&workspace!==fingerprint())render();
  }
  input.addEventListener('focus',()=>{
   loadSearch();
   if(current()&&!input.value&&!delivery.zone){showExample=true;listChanged()}
  });
  input.addEventListener('input',()=>{if(current())detectZone()});
  hint.onclick=e=>{if(e.target.closest('button'))$('qo-rates-open').click()};
  function zoneChanged(){
   if(!current())return;
   detectZone();
   if(dialog.open&&!dialog.inert)render();
   if(input.value.trim())queueMicrotask(()=>{if(current())changeList()});
   else listChanged();
  }
  function picked(){
   return ids.map(id=>products().find(p=>key(p)===id&&available(p)&&eligible(p))).filter(Boolean);
  }
  function compatible(a,b){return category(a)===category(b)&&rules.requiresPickup(a)===rules.requiresPickup(b);}
  const trayTitle=n=>n===2?'Comparar y enviar · 2':'Elige otro equipo · 1 de 2';
  function attach(){
   if(!current())return;
   const selected=picked();
   if(selected.length!==ids.length||selected.length===2&&!compatible(...selected)){
    ids=[];hide();notify('La selección cambió. Revisa la disponibilidad de ambos equipos.');
   }
   for(const el of grid.querySelectorAll('.qo-card')){
    const id=el.dataset.equipment,on=ids.includes(id);
    let button=el.querySelector('[data-qa=compare]');
    if(!button){
     button=document.createElement('button');
     button.type='button';button.dataset.qa='compare';
     el.querySelector('.qo-meta').append(button);
    }
    button.setAttribute('aria-pressed',String(on));
    button.setAttribute('aria-label',(on?'Quitar de la comparación · ':'Comparar · ')+el.querySelector('h3').textContent);
    button.innerHTML=(on?glyph('check'):compareIcon)+(on?'Elegido':'Comparar');
    el.classList.toggle('qc-picked',on);
   }
   tray.hidden=!ids.length;
   tray.querySelector('span').textContent=trayTitle(ids.length);
   tray.querySelector('[data-c=show]').disabled=ids.length!==2;
   if(!accounts){accounts=identity();if(input.value.trim()){detectZone();changeList()}}
  }
  const lift=()=>tray.style.setProperty('--cart-height',summary.offsetHeight+'px');
  if(root.ResizeObserver)new ResizeObserver(lift).observe(summary);
  function pick(p){
   if(!current()||!products().includes(p)||!available(p)||!eligible(p))return notify('Este equipo ya no está disponible para comparar.');
   const id=key(p);
   if(ids.includes(id))ids=ids.filter(i=>i!==id);
   else if(ids.length===2)return notify('Quita uno de los dos equipos elegidos para cambiarlo.');
   else if(ids.length&&(!picked()[0]||!compatible(picked()[0],p)))return notify('Elige otro equipo de la misma categoría y con el mismo tipo de entrega.');
   else ids.push(id);
   lift();attach();
  }
  tray.onclick=e=>{
   if(!current())return;
   const action=e.target.closest('button')?.dataset.c;
   if(action==='clear'){ids=[];attach();}
   if(action==='show'&&picked().length===2){
    render();dialog.showModal();dialog.scrollTop=0;
   }
  };

  // Resolve only public catalogue photos. Prefer the same-origin map so that
  // mobile users don't download camera originals for every result.
  function variants(file,large){
   const url=original(file);
   let name;
   try{name=decodeURIComponent(url.split('/').pop())}catch{return []}
   const map=root.PTH_IMAGE_VARIANTS?.[name];
   const small=map?.webp360,normal=map?.webp720;
   const best=large?map?.webpDetail:null;
   const safe=path=>/^\/img_productos\/optimized\/[a-f0-9]{16}-(360|720|1664)\.webp$/.test(path||'');
   const choices=(root.PTHDataSaving?.enabled()?[small,normal]:[best,normal,small]).filter(safe);
   if(online()&&/^https:\/\/raw\.githubusercontent\.com\/paratuhogar\/paratuhogar-fotos\/main\/img_productos\/[^/?#]+\.(?:jpe?g|png|webp|avif)$/i.test(url))choices.push(url);
   return [...new Set(choices)];
  }
  async function loadPhoto(paths,signal){
   for(const url of paths){
    if(signal?.aborted)break;
    const image=new Image();
    image.crossOrigin='anonymous';image.decoding='async';
    const loaded=await new Promise(resolve=>{
     const cancel=()=>{image.removeAttribute('src');finish(false)};
     const finish=ok=>{
      clearTimeout(deadline);signal?.removeEventListener('abort',cancel);
      image.onload=image.onerror=null;resolve(ok);
     };
     const deadline=setTimeout(cancel,8500);
     signal?.addEventListener('abort',cancel,{once:true});
     image.onload=()=>finish(image.naturalWidth>0);image.onerror=()=>finish(false);
     image.src=url;
    });
    if(loaded)return image;
   }
   return null;
  }
  let zoomJob;
  async function zoom(p,button,fallback){
   if(button.getAttribute('aria-busy')==='true'||gallery)return;
   const who=identity(),ticket=++zoomSerial;
   const valid=()=>current()&&who===identity()&&ticket===zoomSerial&&products().includes(p)&&section.style.display!=='none';
   const files=[...new Set([p.thumbnail,p.image1,p.image2,p.image3].filter(Boolean))];
   if(!files.length)return fallback();
   zoomJob?.abort();zoomJob=new AbortController();
   const {signal}=zoomJob;
   button.setAttribute('aria-busy','true');
   try{
    const photos=async()=>{
     if(root.PTHLoadPhotoMap&&!root.PTHPhotoMapSettled)await root.PTHLoadPhotoMap().catch(()=>{});
     return Promise.all(files.map(file=>loadPhoto(variants(file,true),signal)));
    };
    const [images]=await Promise.all([photos(),root.PTHAssets.load('sellerPhotos')]);
    if(!valid())return;
    const dataSource=images.filter(Boolean).map(img=>({src:img.src,width:img.naturalWidth,height:img.naturalHeight,alt:clean(p.nombre)}));
    if(!dataSource.length)return fallback();
    const viewer=new root.PhotoSwipe({dataSource,mainClass:'qc-lightbox',bgOpacity:1,loop:false,wheelToZoom:true,
     padding:{top:58,bottom:76,left:10,right:10},initialZoomLevel:'fit',secondaryZoomLevel:l=>l.fit*2.2,maxZoomLevel:l=>l.fit*5,
     showHideAnimationType:'fade',imageClickAction:'zoom',tapAction:'zoom',doubleTapAction:'zoom',
     closeTitle:'Cerrar',zoomTitle:'Ampliar',arrowPrevTitle:'Anterior',arrowNextTitle:'Siguiente',errorMsg:'No se pudo abrir esta foto.'});
    viewer.on('uiRegister',()=>viewer.ui.registerElement({name:'label',order:10,appendTo:'wrapper',isButton:false,onInit(el){
     el.className='qc-photo-label';el.textContent=clean(p.nombre)+' · Toca para ampliar';
    }}));
    viewer.on('destroy',()=>{if(gallery===viewer)gallery=null});
    gallery=viewer;viewer.init();
   }catch{if(valid()){gallery=null;fallback()}}
   finally{button.removeAttribute('aria-busy')}
  }

  function comparison(){
   return picked().map(p=>customerRow(p,quote(p,delivery.zone,tariffs(),rules),rules));
  }
  function fingerprint(){
   return JSON.stringify([ids,delivery.zone,online(),comparison()]);
  }
  const heading=title=>'<header><h2 id="qc-title">'+title+'</h2><button type="button" aria-label="Cerrar" data-c="close">'+glyph('close')+'</button></header>';
  const control=(name,text,style='')=>'<button type="button" class="'+style+'" data-c="'+name+'">'+text+'</button>';
  const address=()=>delivery.zone?[delivery.zone.localidad,delivery.zone.municipio].join(', '):'';
  const placeLabel=pair=>pair[0].pickup?'Recogida en almacén':address()||'Sin zona de entrega';
  function offer(pair){
   const [a,b]=pair;
   const complete=pair.every(p=>p.total!=null) && a.fast===b.fast;
   const saving=complete?round(b.total-a.total):null;
   const line=(label,format)=>'<div class="qc-spec"><b>'+html(format(a))+'</b><span>'+label+'</span><b>'+html(format(b))+'</b></div>';
   const heading=a.pickup?'Total al recoger':a.fast?'Total con exprés':'Total con entrega';
   const total=p=>'<div><small>'+heading+'</small><strong>'+money(p.total)+' <em>USD</em></strong></div>';
   const unit=p=>units(p.spec).replace(/[0-9,. ]/g,'');
   const comparable=pair.every(p=>p.spec)&&unit(a)===unit(b);
   const label=({kg:'Capacidad',l:'Capacidad',pies:'Capacidad',w:'Potencia',btu:'Capacidad'})[unit(a)]||'Tamaño';
   return '<div class="qc-offer" dir="ltr"><div class="qc-brand"><span class="qc-logo"></span>ParaTuHogar<small>'+html(placeLabel(pair))+'</small></div>'+
    '<div class="qc-inner"><div class="qc-pair">'+pair.map(p=>'<div><div class="qc-face">Sin foto</div><b>'+html(p.name)+'</b></div>').join('')+'</div>'+
    (complete?'<div class="qc-pair qc-totals">'+pair.map(total).join('')+'</div>':'')+
    (comparable?line(label,p=>p.spec):'')+line('Garantía',p=>p.warranty)+line('Equipo',p=>money(p.price))+
    (a.pickup?'':line(a.fast&&b.fast?'Exprés':'Mensajería',p=>p.fee==null?'Por confirmar':p.fee===0?'Gratis':'+'+money(p.fee)))+
    '</div><div class="qc-footnote">'+
    (complete?'<p class="qc-saving">'+(saving?'Con la primera opción ahorras '+money(saving)+' USD.':'Las dos opciones cuestan lo mismo.')+'</p>':'')+
    '<p class="qc-legend">Precios en USD · Una unidad por opción</p></div></div>';
  }
  function clearAsset(){
   serial++;job?.abort();job=null;clearTimeout(timer);
   if(asset?.url)URL.revokeObjectURL(asset.url);
   stage?.remove();stage=asset=null;
  }
  function close(){
   clearAsset();dialog.close();dialog.replaceChildren();workspace=null;
  }
  function hide(){
   zoomSerial++;zoomJob?.abort();gallery?.close();close();toast.hidden=true;
  }
  function reset(){
   hide();ids=[];rows=index=cache=accounts=lastPlan=lastTariffs=lastQuery=null;attemptedZone='';
   showExample=false;tray.hidden=hint.hidden=true;hint.replaceChildren();
  }
  function fillComparison(pair){
   const pickup=pair[0].pickup;
   const note=!online()?'Estimación con datos guardados. Conéctate para verificar la oferta.':
    !pickup&&!delivery.zone?'Elige una zona para incluir la entrega de cada equipo.':
    pair.some(p=>p.total==null)?'Falta una tarifa. Elige otra zona o actualiza la mensajería.':
    pair[0].fast!==pair[1].fast?'Solo uno admite entrega exprés. Elige entrega ordinaria para ambos.':'';
   dialog.innerHTML=heading('Comparar y enviar')+'<div class="qc-body">'+
    (pickup?'':control('zone',glyph('pin')+'<span>'+html(address()||'Elegir zona de entrega')+'</span>'+glyph('down'),'qc-zone'))+
    offer(pair)+'</div><footer><p id="qc-status" role="status"></p>'+
    control('prepare',whatsapp+'Preparar para WhatsApp','qc-main')+'</footer>';
   const status=$('qc-status');status.textContent=note;
   const prepareButton=dialog.querySelector('[data-c=prepare]');prepareButton.disabled=!!note;
  }
  // Use existing compatible catalogue rows without changing ids, generating assets or requesting prices.
  function practice(step){
   if(!current()||dialog.open)return;
   let chosen=picked();
   if(chosen.length!==2){
    const rows=products().filter(p=>eligible(p)&&available(p));
    const groups=new Map();
    for(const p of rows){
     const group=JSON.stringify([category(p),rules.requiresPickup(p)]);
     const a=chosen[0]||groups.get(group);
     if(a&&key(a)!==key(p)&&compatible(a,p)){chosen=[a,p];break}
     groups.set(group,p);
    }
    if(chosen.length!==2)return;
   }
   if(step===2){
    if(!tray.hidden)return;
    const label=tray.querySelector('span'),previous=label.textContent;
    const control=tray.querySelector('[data-c=show]'),disabled=control.disabled;
    label.textContent=trayTitle(2);control.disabled=false;tray.hidden=false;
    return ()=>{if(!ids.length){tray.hidden=true;label.textContent=previous;control.disabled=disabled}};
   }
   if(dialog.childElementCount)return;
   fillComparison(chosen.map(p=>customerRow(p,quote(p,delivery.zone,tariffs(),rules),rules)).sort((a,b)=>(a.total??a.price)-(b.total??b.price)));
   return ()=>dialog.replaceChildren();
  }
  function render(){
   clearAsset();
   const pair=comparison().sort((a,b)=>(a.total??a.price)-(b.total??b.price));
   if(!current()||pair.length!==2||!compatible(...picked()))return close();
   workspace=fingerprint();
   fillComparison(pair);
   if($('qc-status').textContent)root.sellerGuideTip?.($('qc-status'),'comparar',2,'Comparar la entrega');
   const logo=document.createElement('img');logo.alt='';logo.src='/assets/icon-logo-96.webp';
   dialog.querySelector('.qc-logo').append(logo);
   dialog.querySelectorAll('.qc-face').forEach((slot,i)=>{
    const file=pair[i].photo;
    if(!file)return;
    const paths=variants(file,false);
    const img=document.createElement('img');img.alt=pair[i].name;
    const next=()=>{if(paths.length)img.src=paths.shift();else slot.textContent='Sin foto'};
    img.onload=()=>slot.replaceChildren(img);img.onerror=next;
    slot.textContent='Cargando…';next();
   });
  }
  async function liveRows(zone,signal){
   // The same verified prices and visibility as Magic Studio. Refresh this
   // zone only, without changing the checkout, cached catalogue or cart.
   const rates=zone?await root.PTHStudioJobs.wait(client.from('tarifas_mensajeria').select('*').eq('municipio',zone.municipio).eq('localidad',zone.localidad).forSession(token()),signal):{data:[]};
   if(signal.aborted)throw Error('cancelled');
   if(rates.error||!Array.isArray(rates.data))throw Error('tariffs');
   const map=Object.create(null);
   if(zone){
    const row=rates.data.find(r=>r.municipio===zone.municipio&&r.localidad===zone.localidad);
    if(row)map[zone.municipio]={[zone.localidad]:{...row,pq:row.precio_pequeno,md:row.precio_mediano,gr:row.precio_grande}};
   }
   const fresh=await root.PTHStudioJobs.catalogue(client,signal,{ids:[...ids],deliveryFor:p=>quote(p,zone,map,rules)});
   if(fresh.token!==token()||String(fresh.profile.id)!==current())throw Error('scope');
   const found=ids.map(id=>fresh.products.find(p=>key(p)===id));
   if(found.some(p=>!eligible(p)||!available(p))||!compatible(...found))return null;
   return found.map(p=>customerRow(p,p.delivery,rules));
  }
  async function imageFile(pair,signal){
   const box=document.createElement('div');
   stage=box;box.className='qc-print';box.setAttribute('aria-hidden','true');box.innerHTML=offer(pair);
   document.body.append(box);
   const node=box.firstElementChild;
   const photos=await Promise.all([loadPhoto(['/assets/icon-logo-96.webp'],signal),...pair.map(p=>loadPhoto(p.photo?variants(p.photo,false):[],signal))]);
   if(signal.aborted)throw Error('cancelled');
   const rect=node.getBoundingClientRect();
   // Keep remote images out of SVG foreignObject. Decode separately for
   // WebKit, then fit them into the reserved slots of the public card only.
   const slots=[...node.querySelectorAll('.qc-logo,.qc-face')].map((slot,i)=>{
    const img=photos[i],r=slot.getBoundingClientRect();
    if(!img)return null;
    slot.textContent='';
    const ratio=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);
    const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
    return {img,w,h,x:r.left-rect.left+(r.width-w)/2,y:r.top-rect.top+(r.height-h)/2};
   });
   const canvas=await root.htmlToImage.toCanvas(node,{pixelRatio:2,backgroundColor:'#fff',skipFonts:true});
   if(signal.aborted)throw Error('cancelled');
   const ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.imageSmoothingQuality='high';
   for(const s of slots)if(s)ctx.drawImage(s.img,s.x,s.y,s.w,s.h);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!blob||signal.aborted)throw Error('cancelled');
   box.remove();
   return {file:new File([blob],'ParaTuHogar-comparacion.png',{type:'image/png'}),missing:!photos[1]||!photos[2]};
  }
  async function prepare(){
   if(job||!current()||!online()||!dialog.open)return;
   if(workspace!==fingerprint())return render();
   const who=identity(),revision=++serial,zone=delivery.zone&&{...delivery.zone};
   const controller=new AbortController();
   job=controller;
   const {signal}=controller;
   const button=dialog.querySelector('[data-c=prepare]'),status=$('qc-status');
   const valid=()=>current()&&identity()===who&&dialog.open&&serial===revision;
   const stillReady=()=>{
    if(!valid())return false;
    if(!online()||workspace!==fingerprint()){render();return false}
    return true;
   };
   button.disabled=true;button.textContent='Verificando precios…';button.setAttribute('aria-busy','true');
   status.textContent='';
   const deadline=setTimeout(()=>controller.abort(),35000);
   try{
    await root.PTHAssets.load('sellerComparison');
    if(!stillReady())return;
    const pair=await liveRows(zone,signal);
    if(!stillReady())return;
    if(!pair||pair.some(row=>row.total===null)||JSON.stringify(pair)!==JSON.stringify(comparison())){
     status.textContent='Cambió el precio, la disponibilidad o la entrega. Actualiza el catálogo antes de compartir.';
     button.textContent='Actualizar catálogo';button.dataset.c='refresh';button.disabled=false;
     return;
    }
    pair.sort((a,b)=>a.total-b.total);
    button.textContent='Preparando imagen…';
    const {file,missing}=await imageFile(pair,signal);
    if(!stillReady())return;
    const text=caption(pair,placeLabel(pair)),url=URL.createObjectURL(file);
    asset={file,url,text,who,until:Date.now()+120000};
    const native=canShare(file);
    dialog.innerHTML=heading('Vista previa para el cliente')+'<div class="qc-chat"><img alt="Comparación de equipos"><details><summary>Texto para el cliente</summary><p></p></details></div>'+
     '<footer><p id="qc-status" role="status"></p>'+control('share',whatsapp+(native?'Compartir por WhatsApp':'Abrir WhatsApp con el texto'),'qc-main')+
     '<div class="qc-actions">'+control('copy',glyph('file')+'Copiar texto')+control('save',glyph('photo')+'Guardar imagen')+'</div>'+
     control('back','Volver a comparar','qc-return')+'</footer>';
    const preview=dialog.querySelector('.qc-chat img');
    preview.alt=text;preview.src=url;dialog.querySelector('.qc-chat p').textContent=text;
    $('qc-status').textContent=(missing?'Falta una foto en la imagen. ':'')+(native?'Elige WhatsApp y revisa la imagen y el texto.':'Guarda la imagen para adjuntarla al chat.');
    dialog.scrollTop=0;
    timer=setTimeout(()=>{if(valid())render()},120000);
   }catch{
    if(!valid())return;
    status.textContent='No pudimos preparar una comparación verificada. Comprueba la conexión e inténtalo de nuevo.';
    button.disabled=false;button.textContent='Reintentar';
   }finally{
    clearTimeout(deadline);button.removeAttribute('aria-busy');
    if(serial===revision){job=null;stage?.remove();stage=null}
   }
  }
  function canShare(file){
   try{return !!(navigator.share&&navigator.canShare?.({files:[file]}))}catch{return false}
  }
  async function send(action,button){
   if(!asset||asset.who!==identity()||!current())return close();
   if(!online()||asset.until<=Date.now()||workspace!==fingerprint())return render();
   const ready=asset,status=$('qc-status'),label=button.innerHTML;
   const {file,text,url}=ready;
   button.disabled=true;
   try{
    if(action==='save'){
     const link=document.createElement('a');link.download=file.name;link.href=url;
     dialog.append(link);link.click();link.remove();status.textContent='Imagen lista para adjuntar al chat.';
    }else if(action==='copy'){
     button.textContent='Copiando…';
     await navigator.clipboard.writeText(text);
     if(ready===asset){button.textContent='✓ Copiado';status.textContent='Texto copiado.'}
    }else if(action==='share'){
     if(canShare(file)){
      button.textContent='Compartiendo…';
      await navigator.share({files:[file],text});
     }else{
      window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener,noreferrer');
     }
    }
   }catch(error){
    if(error.name==='AbortError'||asset!==ready)return;
    if(action==='copy'){
     dialog.querySelector('.qc-chat details').open=true;
     const r=new Range();r.selectNodeContents(dialog.querySelector('.qc-chat p'));
     const selection=root.getSelection();selection.removeAllRanges();selection.addRange(r);status.textContent='Copia el texto seleccionado.';
    }else status.textContent='Guarda la imagen y copia el texto para compartirlos en WhatsApp.';
   }finally{
    if(asset===ready){
     const resetButton=()=>{button.innerHTML=label;button.disabled=false};
     if(action==='copy')setTimeout(resetButton,1400);else resetButton();
    }
   }
  }
  dialog.onclick=async e=>{
   const button=e.target.closest('button[data-c]');
   if(!button||button.disabled)return;
   const act=button.dataset.c;
   if(!current()||act==='close')return close();
   if(act==='back')return render();
   if(act==='zone')return $('qo-rates-open').click();
   if(act==='prepare')return prepare();
   if(act==='refresh'){
    close();ids=[];attach();
    try{await refresh()}catch{notify('No se pudo actualizar. Comprueba la conexión.')}
    return;
   }
   return send(act,button);
  };
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  root.addEventListener('storage',e=>{if(e.key==='pth_secure_token')reset()});
  root.addEventListener('pagehide',reset);
  root.addEventListener('pageshow',e=>{if(e.persisted&&current())attach()});
  return {attach,matcher,pick,zoom,hide,zoneChanged,listChanged,reset,practice};
 }
 const api={parse,buildIndex,lookup,quote,customerRow,caption,create};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PTHSellerTools=api;
})(globalThis);
