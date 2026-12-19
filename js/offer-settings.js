/* Private offer preferences. Loaded only for sales actions and Magic Studio. */
(function(root){
 'use strict';
 const empty={channel:'',group:'',invite:'off',signature:'',format:'card',tone:'auto'};
 const labels={off:'Sin invitación',group:'Mi grupo',channel:'Mi canal',both:'Grupo y canal'};
 function cleanLink(input,kind){
  const value=String(input||'').trim();
  if(!value)return '';
  const pattern=kind==='group'?/^https:\/\/chat\.whatsapp\.com\/[a-z0-9_-]{8,128}$/i:/^https:\/\/(?:www\.)?whatsapp\.com\/channel\/[a-z0-9_-]{8,128}$/i;
  const base=value.split(/[?#]/)[0].replace(/\/$/,'');
  return pattern.test(base)?base:null;
 }
 function choices(select,prefs,choice=prefs.invite){
  const keys=['off'];
  if(prefs.group)keys.push('group');
  if(prefs.channel)keys.push('channel');
  if(keys.length===3)keys.push('both');
  select.replaceChildren(...keys.map(k=>new Option(labels[k],k)));
  select.value=keys.includes(choice)?choice:'off';
 }
 const fields={price:'Precio',description:'Descripción comercial',specs:'Características técnicas',warranty:'Garantía',delivery:'Entrega y pago',link:'Enlace de afiliado',contact:'Contacto comercial',emoji:'Emojis',dividers:'Separadores'};
 const on=(prefs,key)=>prefs?.fields?.[key]!==false;
 const mark=(prefs,icon)=>on(prefs,'emoji')?icon+' ':'';
 const lines=(...parts)=>parts.filter(Boolean).join('\n');
 const blocks=(...parts)=>parts.filter(Boolean).join('\n\n');
 const bold=s=>'*'+s+'*';
 const plain=value=>String(value??'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&')
  .replace(/&quot;/gi,'"').replace(/&#39;/g,"'").replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069*]/g,' ').replace(/\s+/g,' ').trim();
 const publicText=value=>{
  const s=plain(value);
  return /^(?:null|undefined|n\/a)$/i.test(s)||/https?:|www\.|wa\.me|chat\.whatsapp|@|(?:\+?53[\s-]*)?[56](?:[\s-]*\d){7}\b|comisi[oó]n|ganancia|proveedor|precio (?:base|interno)|margen (?:interno|privado)|costo[_ ](?:interno|base)/i.test(s)?'':
   s.replace(/\bgestores\b/gi,'comerciales').replace(/\bgestor(?:a)?\b/gi,'comercial');
 };
 const key=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
 const money=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2})+' USD';
 const validPrice=n=>n!==''&&n!=null&&Number.isFinite(Number(n))&&Number(n)>=0;
 const categoryIcon=s=>/baño|sanitario|inodoro|lavabo/i.test(s)?'🚽':/nevera|refriger|split|congel|fr[ií]o/i.test(s)?'❄️':
  /televisor|\btv\b/i.test(s)?'📺':/solar|energ[ií]a/i.test(s)?'☀️':/lavadora|secadora/i.test(s)?'🧺':'📦';
 // Only extract stated attributes. Keep the source lines separate until duplicate facts are removed.
 function details(p,title){
  const spec=new Map(),features=[],seen=new Set([key(title)]);
  const add=(name,value)=>{
   const normalized=value.replace(/\s+/g,' ').trim();
   if(!normalized||spec.has(name)||seen.has(key(normalized)))return;
   spec.set(name,normalized);seen.add(key(normalized));seen.add(key(name+normalized));
  };
  const parts=String(p.descripcion||'').slice(0,8000).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
   .replace(/<(?:br\b[^>]*|\/?(?:li|p|div|h[1-6])\b[^>]*)>/gi,'\n')
   .replace(/&times;/gi,'×').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"')
   .split(/\r?\n|[✅✔☑🔹▪•🔸🔷;]| +[-–—] +|(?<=[.!?])\s+|\s+(?=(?:tama[ñn]o|medidas|dimensiones|color|material|funciones|S[- ]?Trap)\s*[:=])/i)
   .map(s=>publicText(s.replace(/^[\s•▪︎️\-–—]+|[,.\s]+$/g,'')))
   .filter(s=>s&&!/(?:[$€]|USD|CUP|precio|garant[ií]a|mensajer[ií]a|env[ií]o|entrega|tel[eé]fono|whatsapp|pago|gestor|contacto|comercial\b)/i.test(s));
  const source=[title,...parts].join(' ');
  const tests=[
   ['Medidas',/\b(\d+(?:[.,]\d+)?(?:\s*[x×]\s*\d+(?:[.,]\d+)?){1,2})\s*(mm|cm|m)\b/i],
   ['S-Trap',/\bs[- ]?trap\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)\b/i],
   ['P-Trap',/\bp[- ]?trap\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)\b/i],
   ['Capacidad',/\b(\d+(?:[.,]\d+)?)\s*(pies(?:\s+c[úu]bicos)?|cu\.?\s*ft|litros?|L|kg|Ah|mAh)\b/i],
   ['Climatización',/\b(\d[\d,.]*)\s*(BTU(?:\/h)?)\b/i],
   ['Potencia',/\b(\d+(?:[.,]\d+)?)\s*(kW|Wp|W|vatios?|watts?)\b/i],
   ['Voltaje',/\b(\d{1,3}(?:[.,]\d+)?(?:\s*[-/]\s*\d{2,3})?)\s*(V|voltios?)\b/i],
   ['Frecuencia',/\b(\d+(?:\/\d+)?)\s*(Hz)\b/i],
   ['Resolución',/\b(8K|4K(?: UHD)?|Full HD|FHD|UHD|1080p|720p|HD)\b/i],
   ['Sistema',/\b(Android TV|Google TV|webOS|Tizen|Roku TV)\b/i]
  ];
  if(/televisor|\btv\b|pantalla/i.test(source))tests.push(['Pantalla',/\b(\d+(?:[.,]\d+)?)\s*(pulgadas?\b|["″])/i]);
  for(const [name,re] of tests){
   const m=source.match(re);if(!m)continue;
   if(/\b(?:no admite|sin|no compatible con)\s*$/i.test(source.slice(0,m.index)))continue;
   const unit=name==='Pantalla'?'pulgadas':m[2]||'';
   add(name,m[1].replace(/\s*[×x]\s*/gi,' × ')+(unit?' '+unit:''));
   seen.add(key(m[0]));
  }
  if(/\binverter\b/i.test(source)&&!/\b(?:no|sin)\b[^.,;]{0,42}\binverter\b|\binverter\s*[:=-]?\s*no\b/i.test(source))add('Tecnología','Inverter');
  for(const part of parts){
   const m=part.match(/^(color|material|funciones?|conexi[oó]n|eficiencia|modelo|tipo de panel)\s*[:=]\s*(.+)$/i);
   if(m&&m[2].length<=104)add(m[1][0].toUpperCase()+m[1].slice(1).toLowerCase(),m[2]);
  }
  let intro='';
  for(const [i,part] of parts.entries()){
   let s=part;
   for(const [label,re] of tests)if(spec.has(label))s=s.replace(re,' ');
   s=s.replace(/^(?:tama[ñn]o|dimensiones|medidas|potencia|capacidad|voltaje|resoluci[oó]n|pantalla|sistema|frecuencia|tecnolog[ií]a|climatizaci[oó]n)\s*[:=]\s*/i,'')
    .replace(/^[\s,.:/+-]+|[\s,.:/+-]+$/g,'').replace(/\s+/g,' ');
   s=s.replace(/(\p{Ll}) Con /gu,'$1 con ').replace(/^(Inodoro): (\p{Lu})(?=\p{Ll})/u,(_,a,b)=>a+' con '+b.toLowerCase());
   if(!key(s)||s.length>160||seen.has(key(part))||seen.has(key(s))||/^(?:caracter[ií]sticas|especificaciones|inverter|sin|no|de|con|y|a|hasta|desde|para|para tu hogar)$/i.test(s))continue;
   seen.add(key(s));
   if(i===0&&!s.includes(':'))intro=s;
   else if(features.length<4)features.push(s);
  }
  return {intro,features,spec};
 }
 function sign(body,settings,choice=settings?.invite){
  const p=settings||empty,invites=[];
  if((choice==='group'||choice==='both')&&cleanLink(p.group,'group'))invites.push(mark(p,'💬')+'Únete a mi grupo de clientes\n'+cleanLink(p.group,'group'));
  if((choice==='channel'||choice==='both')&&cleanLink(p.channel,'channel'))invites.push(mark(p,'📣')+'Sigue mi canal de WhatsApp\n'+cleanLink(p.channel,'channel'));
  const invitation=invites.length?blocks(mark(p,'📢')+bold('¡Recibe nuestras próximas ofertas!'),...invites):'';
  return blocks(body.trim(),on(p,'contact')&&publicText(p.signature),invitation);
 }
 function tone(prefs,fallback='detail'){
  return ['short','detail','promo'].includes(prefs?.tone)?prefs.tone:fallback;
 }
 function productText(product,o,p,mode,compact){
  const name=publicText(product.nombre)||'Producto',icon=i=>mark(p,i);
  const price=o.showPrice!==false&&on(p,'price')&&validPrice(product.precio);
  const head=icon(categoryIcon(name+' '+product.categoria))+bold(name.toUpperCase());
  const value=price&&icon('💰')+bold(money(product.precio));
  const start=compact||mode==='short'?lines(head,value):blocks(head,value);
  const warranty=publicText(product.garantia),delivery=publicText(product.mensajeria);
  const conditions=[];
  if(o.showWarranty!==false&&on(p,'warranty')&&warranty){
   const label=/^no$/i.test(warranty)?'Sin garantía':/garant[ií]a/i.test(warranty)?warranty:
    /^\d/.test(warranty)?'Garantía de '+warranty:'Garantía · '+warranty;
   conditions.push(icon('🛡️')+bold(label));
  }
  if(o.showDelivery!==false&&on(p,'delivery')){
   const cost=delivery.replace(/^mensajer[ií]a por costo adicional/i,'Mensajería con costo adicional');
   const label=!cost?'Consulta el costo de mensajería':/mensajer[ií]a|env[ií]o|entrega|recogida|retiro/i.test(cost)?cost:'Mensajería · '+cost;
   conditions.push(icon('🚚')+bold(label));
   if(!compact&&!/pago|anticipo|anticipado|adelantado|prepago|dep[oó]sito/i.test(delivery+' '+(product.descripcion||'')))conditions.push(icon('💵')+bold('Pago al recibir'));
  }
  if(mode==='short')return {content:start,terms:lines(...conditions)};
  const {intro,features,spec}=details(product,name);
  const highlights=on(p,'description')&&features.length&&
   lines(icon('✨')+bold('Características principales'),...features.slice(0,compact?1:4).map(s=>(icon('✅')||'• ')+s));
  const specs=on(p,'specs')&&spec.size&&lines(icon('📐')+bold('Especificaciones'),
   ...Array.from(spec).slice(0,compact?3:9).map(([k,v])=>(icon('▪️')||'• ')+bold(k)+' · '+v));
  const description=on(p,'description')&&intro;
  const introLine=description&&(compact?'':icon('🔥'))+description;
  const info=mode==='promo'?blocks(introLine,highlights,specs):blocks(description,specs,highlights);
  const divider=on(p,'dividers')&&!compact&&info&&conditions.length?'────────────':'';
  return {content:blocks(start,info),terms:lines(divider,...conditions)};
 }
 // Each individual publication is complete. A multi-product caption uses one brand and one contact block.
 function combine(items){
  if(!items.length)return '';
  if(!items[0].brand)return items.map(item=>item.text).join('\n\n');
  return blocks(items[0].brand,...items.map(item=>item.body),items[0].footer);
 }
 function compose(products,o={}){
  const p=o.preferences||empty,mode=tone(p,o.defaultTone),icon=i=>mark(p,i);
  const brand=icon('🏠')+bold('PARA TU HOGAR'),multi=products.length>1;
  const banner=multi&&publicText(o.compositionTitle);
  const list=products.map(product=>productText(product,o,p,mode,multi||o.compact));
  const common=multi&&list.every(row=>row.terms===list[0].terms)&&list[0].terms;
  const items=list.map(row=>blocks(row.content,!common&&row.terms));
  const total=multi&&['bundle','multi'].includes(o.mode)&&o.showPrice!==false&&on(p,'price')&&products.every(v=>validPrice(v.precio))&&
   icon('💰')+bold('Total del conjunto · '+money(Number(o.promoPrice)||products.reduce((n,v)=>n+Number(v.precio),0)));
  const divider=mode!=='short'&&on(p,'dividers')&&!o.compact?'────────────':'';
  const action=multi?(mode==='promo'?'Ver ofertas y hacer mi pedido':'Ver catálogo y realizar pedido'):'Ver más fotos y realizar pedido';
  const link=on(p,'link')&&/^https:\/\/paratuhogar\.org\/\?s=[a-zA-Z0-9_-]{1,128}$/.test(o.link||'')&&
   lines(divider,icon('🛒')+bold(action),o.link);
  const heading=banner&&(mode==='promo'?icon('🔥'):'')+bold(banner);
  const body=blocks(heading,...items,total,common,link);
  const digits=String(o.phone||'').replace(/\D/g,'');
  const phone=o.showPhone!==false&&/^\d{8,15}$/.test(digits)&&'https://wa.me/'+(digits.length===8?'53':'')+digits;
  const alias=publicText(o.alias);
  const cta=publicText(o.style?.cta);
  const prompt=cta&&!/^(pídelo por whatsapp|consulta este equipo)$/i.test(cta)&&!/[\d$]/.test(cta)?cta:
   mode==='promo'?'¿Te interesa? Escríbeme para hacer tu pedido':'¿Tienes alguna duda? Escríbeme';
  const contact=on(p,'contact')&&(alias||phone)&&lines(phone&&icon('📲')+bold(prompt),alias&&icon('👤')+alias,phone);
  const footer=o.quick?contact:sign(contact||'',p);
  return {brand,body,footer,text:blocks(brand,body,footer)};
 }
 function preview(host,text){
  host.replaceChildren();
  host.style.whiteSpace='pre-wrap';
  host.style.overflowWrap='anywhere';
  const parts=text.split(/\*([^\s*](?:[^*\n]*[^\s*])?)\*/g);
  parts.forEach((part,i)=>{
   if(i%2){
    const strong=document.createElement('strong');strong.textContent=part;strong.style.fontWeight='800';host.append(strong);
   }else if(part)host.append(document.createTextNode(part));
  });
 }
 const valid=(account,token)=>token&&root.PTHSecureData?.token()===token&&
  (!root.PTHSecureData.accountId?.()||root.PTHSecureData.accountId()===account);
 async function request(account,action,extra={},token=root.PTHSecureData.token()){
  if(!account||!valid(account,token))throw Error('La sesión cambió.');
  const response=await fetch('https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/studio-library',{
   method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({...extra,action,account})
  });
  if(!response.ok)throw Object.assign(Error(response.status===409?'Tu cuenta cambió en otra ventana. Vuelve a cargar antes de guardar.':'No se pudo consultar tu cuenta.'),{status:response.status});
  const result=await response.json();
  if(!valid(account,token)||!Number.isSafeInteger(result?.revision))throw Error('No se pudo verificar la cuenta.');
  return {...result,preferences:{...empty,...result.preferences}};
 }
 async function profile(form,owner,active,lock){
  if(form.dataset.loading)return;
  form.dataset.loading='1';
  form.innerHTML='<p role="status" style="padding:16px">Consultando tu cuenta…</p>';
  const reload=()=>{delete form.dataset.loading;profile(form,owner,active,lock)};
  let data;
  try{data=await request(owner.id,'preferences',{},owner.token)}
  catch{
   if(!active())return;
   form.innerHTML='<p role="status" style="padding:16px">No se pudieron cargar tus preferencias.</p><footer><button type="button">Reintentar</button></footer>';
   form.querySelector('button').onclick=reload;return;
  }
  if(!active())return;
  form.innerHTML='<fieldset class="sp-edit"><p>Los enlaces son opcionales. Quien reciba la oferta podrá compartirlos con otras personas.</p>'+
   '<label>Grupo de clientes<input name="group" type="url" autocomplete="off" maxlength="512" placeholder="https://chat.whatsapp.com/…"></label>'+
   '<label>Canal de WhatsApp<input name="channel" type="url" autocomplete="off" maxlength="512" placeholder="https://whatsapp.com/channel/…"></label>'+
   '<label>Invitación en mis ofertas<select name="invite"></select></label>'+
   '<label>Firma comercial<input name="signature" maxlength="120" placeholder="Ej. Escríbeme para coordinar la entrega"></label>'+
   '<label>Al tocar WhatsApp<select name="format"><option value="card">Tarjeta + texto</option><option value="text">Solo texto</option><option value="story">Story rápida</option></select></label>'+
   '<label>Estilo del mensaje<select name="tone"><option value="auto">Automático según el uso</option><option value="short">Breve</option><option value="detail">Detallado</option><option value="promo">Promocional</option></select></label>'+
   '<p>Automático usa el mensaje breve en respuestas rápidas, el promocional en difusión y el detallado en las tarjetas.</p>'+
   '<details class="sp-includes"><summary>Qué incluir en el texto</summary><p>Para Tu Hogar siempre aparece. Las imágenes conservan el logo y el diseño elegido en Magic Studio.</p>'+
   Object.entries(fields).map(([key,label])=>'<label class="sp-show"><input type="checkbox" name="include-'+key+'">'+label+'</label>').join('')+
   '<p>El estilo breve omite la descripción y las características. Elige la invitación arriba. Los recibos y pedidos se mantienen sin cambios.</p></details></fieldset>'+
   '<footer><p role="status"></p><button type="button" hidden>Recargar</button><button type="submit">Guardar en mi cuenta</button></footer>';
  const f=form.elements,status=form.querySelector('[role=status]'),retry=form.querySelector('[type=button]'),submit=form.querySelector('[type=submit]');
  const read=()=>({
   ...Object.fromEntries(Object.keys(empty).map(k=>[k,k==='group'||k==='channel'?cleanLink(f[k].value,k):f[k].value.trim()])),
   fields:Object.fromEntries(Object.keys(fields).map(k=>[k,f['include-'+k].checked]))
  });
  const populate=()=>{
   choices(f.invite,data.preferences);
   for(const key of Object.keys(empty))f[key].value=data.preferences[key];
   for(const key of Object.keys(fields))f['include-'+key].checked=on(data.preferences,key);
  };
  populate();retry.onclick=reload;
  form.oninput=e=>{
   status.textContent='';
   if(['group','channel'].includes(e.target.name)){
    e.target.setCustomValidity('');choices(f.invite,read(),f.invite.value);
   }
  };
  form.onsubmit=async e=>{
   e.preventDefault();if(!active()||submit.disabled)return;
   const preferences=read();
   for(const key of ['group','channel'])if(preferences[key]===null){
    f[key].setCustomValidity(key==='group'?'Pega la invitación de chat.whatsapp.com.':'Pega un enlace de whatsapp.com/channel/.');f[key].reportValidity();return;
   }
   if(/[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(preferences.signature)){status.textContent='Revisa los símbolos de la firma.';return;}
   lock(true);form.querySelector('fieldset').disabled=submit.disabled=true;status.textContent='Guardando…';
   try{
    const res=await request(owner.id,'savePreferences',{revision:data.revision,preferences},owner.token);
    if(!active())return;
    if(!res.saved)throw Error();
    data={revision:res.revision,preferences};populate();status.textContent='Guardado en tu cuenta.';
   }catch(err){
    retry.hidden=err.status!==409;
    status.textContent=err.status===409?err.message:'No se guardó. Revisa tu conexión e inténtalo de nuevo.';
   }finally{if(active()){lock(false);form.querySelector('fieldset').disabled=submit.disabled=false}}
  };
 }
 root.PTHOffers={empty,profile,request,choices,sign,cleanLink,compose,combine,tone,preview};
})(window);
