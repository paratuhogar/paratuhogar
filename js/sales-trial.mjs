import {$,esc,money,api,photo} from './sales-api.mjs';
const examples=[
 ['Freidora de aire · 4,2 L','freidora-de-aire-4-2l-sankey.jpeg',60,5],
 ['Lavadora automática · 7 kg','lavadora-automatica-7kg-premium.jpg',280,15],
 ['Arrocera con vaporera · 1 L','arrocera-decakila-1-litros-con-vaporera.jpeg',28,5]
].map(([name,file,price,fee])=>({name,src:'assets/gestores/'+file,price,fee}));
const zones={'Plaza de la Revolución':{Vedado:5,'Nuevo Vedado':6},Playa:{Miramar:7,'Santa Fe':10},Marianao:{Pogolotti:8,'Los Ángeles':9}};
const town=$('#town'),area=$('#area'),search=$('#search');
const fill=(select,names)=>select.replaceChildren(...names.map(n=>new Option(n,n)));
fill(town,Object.keys(zones));
const areas=()=>fill(area,Object.keys(zones[town.value]));
areas();
let choice=examples[0],message='';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function quote(detect=false){
 let q=norm(search.value);
 const cap=q.match(/(menos de|hasta|maximo|\$)\s*\$?(\d+)/);
 if(cap)q=q.replace(cap[0],'');
 for(const [municipality,places] of Object.entries(zones)){
  const match=Object.keys(places).sort((a,b)=>b.length-a.length).find(n=>q.includes(norm(n)));
  if(match||q.includes(norm(municipality))){
   if(detect){town.value=municipality;areas();if(match)area.value=match}
   q=q.replace(norm(municipality),'').replace(norm(match||''),'');break;
  }
 }
 const shipping=zones[town.value][area.value];
 const words=q.split(/\s+/).filter(w=>!['en','con','entrega','usd','el','la','de','una','para','dolares'].includes(w));
 const results=examples.filter(p=>words.every(w=>norm(p.name).includes(w))&&(!cap||p.price+shipping<=Number(cap[2])-(cap[1]==='menos de'?1:0)));
 $('#empty').hidden=results.length>0;
 $('#items').replaceChildren();
 for(const p of results){
  const btn=document.createElement('button');
  btn.innerHTML='<span class="photo"><img alt="" src="'+p.src+'"></span><span>'+esc(p.name)+'</span><b>'+money(p.price)+'</b>';
  btn.onclick=()=>{choice=p;updateBill();step(1)};
  $('#items').append(btn);
 }
}
function updateBill(){
 const shipping=zones[town.value][area.value];
 $('#notice').textContent='';
 $('#picked').textContent=choice.name;
 $('#cost').textContent='Entrega de '+money(shipping)+' · Total de '+money(choice.price+shipping);
 const bill=$('#bill');
 const {name,price,fee}=choice;
 bill.innerHTML='<small>3. Revisa tu oferta · '+esc(area.value)+'</small><h3>'+esc(name)+'</h3><p>Producto <b>'+money(price)+'</b></p><p>Mensajería <b>'+money(shipping)+'</b></p><p class="total">Total <b>'+money(price+shipping)+'</b></p><p>Tu comisión privada <b>'+money(fee)+'</b></p>';
 message='¡Hola! Te comparto una oferta de ejemplo. '+name+' por '+money(price)+'. Entrega en '+area.value+' por '+money(shipping)+'. Total con entrega de '+money(price+shipping)+'.';
}
function step(index){
 ['pick','delivery','offer'].forEach((id,i)=>{
  $('#'+id).hidden=i!==index;
  $('.steps').children[i].setAttribute('aria-current',i===index?'step':'false');
 });
 $('#back').hidden=!index;
 if(index===0)quote(true);
 const panel=$('#wizard');
 panel.tabIndex=-1;panel.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});
}
search.oninput=()=>quote(true);
town.onchange=()=>{areas();updateBill()};area.onchange=updateBill;
quote();
$('#prepare').onclick=()=>{
 $('#copytext').textContent=message;
 $('#trial-item').value=examples.indexOf(choice);estimate();step(2);
};
$('#back').onclick=()=>step($('#offer').hidden?0:1);
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(message);$('#notice').textContent='Oferta copiada.'}
 catch{$('#notice').textContent='Selecciona el mensaje y cópialo manualmente.'}
};
let offline=false;
$('#switch').onclick=()=>{
 offline=!offline;
 $('#network').textContent=offline?'Sin conexión · Borrador guardado':'Con conexión';
 $('#saved').textContent=offline?'Freidora · 1 unidad. Pendiente de revisar precio y disponibilidad.':'Se recuperó la señal. Revisa los datos antes de confirmar el pedido.';
 $('#switch').textContent=offline?'Simular reconexión':'Simular pérdida de señal';
};
for(const id of ['#creative','#trial-item'])examples.forEach((p,i)=>$(id).add(new Option(p.name,i)));
function draw(){
 const p=examples[$('#creative').value];
 $('.poster').dataset.design=$('#trial-style').selectedIndex;
 $('#trial-person').textContent=$('#trial-name').value.trim()||'Tu tienda';
 $('#poster-img').src=p.src;$('#poster-name').textContent=p.name;$('#poster-price').textContent=money(p.price);
}
$('#prueba').oninput=draw;draw();
const mix=examples.map((p,i)=>{
 const row=document.createElement('label'),input=document.createElement('input');
 row.textContent=p.name+' · '+money(p.fee)+' por unidad';
 input.type='number';input.min=0;input.max=99;input.value=[6,3,5][i];
 row.append(input);$('#mix').append(row);return input;
});
function estimate(){
 const total=$('#trial-total'),p=examples[$('#trial-item').value];
 if(!$('#mix').hidden){
  if(mix.some(n=>!n.value||!n.validity.valid)){total.textContent='Usa entre 0 y 99 unidades enteras por equipo.';return}
  const units=mix.reduce((sum,n)=>sum+n.valueAsNumber,0);
  const income=mix.reduce((sum,n,i)=>sum+n.valueAsNumber*examples[i].fee,0);
  total.textContent=units+' uds. · '+money(income)+' al mes';
 }else if(!$('#target-label').hidden){
  const goal=$('#target');
  if(!goal.value||!goal.validity.valid){total.textContent='Escribe una meta entera de 1 a 100 000 USD.';return}
  const units=Math.ceil(goal.valueAsNumber/p.fee);
  total.textContent=units+' '+(units===1?'unidad':'unidades')+' × '+money(p.fee)+' = '+money(units*p.fee);
 }else{
  const q=$('#trial-qty').valueAsNumber;
  total.textContent=Number.isInteger(q)&&q>=1&&q<=99?q+' × '+money(p.fee)+' = '+money(p.fee*q):'Elige entre 1 y 99 entregas.';
 }
}
[...$('#calc-modes').children].forEach((btn,i)=>btn.onclick=()=>{
 selectButton(btn);
 $('#single').hidden=i===2;
 $('#sales-count').hidden=i!==0;
 $('#target-label').hidden=i!==1;
 $('#mix').hidden=i!==2;
 estimate();
});
$('#principal-estimate').oninput=e=>{
 if(e.target.id==='quantity')$('#trial-qty').value=e.target.value;
 if(e.target.id==='trial-qty')$('#quantity').value=e.target.value;
 estimate();
};estimate();
$('a[href="#atribucion"]').onclick=()=>{$('#atribucion').open=true};
const observer=new IntersectionObserver(async rows=>{
 if(!rows.some(r=>r.isIntersecting))return;observer.disconnect();
 try{
  const {reviews}=await api('stories');
  for(const r of reviews.slice(0,3)){
   const a=document.createElement('article');a.className='card';
   a.innerHTML='<h3>'+esc(r.alias)+'</h3><p>'+esc(r.quote)+'</p>';
   $('#seller-stories .product-showcase').append(a);$('#seller-stories').hidden=false;
   if(r.photo){const el=document.createElement('div');a.prepend(el);api('image',{id:r.id}).then(url=>photo(el,url)).catch(()=>{})}
  }
 }catch{}
});
observer.observe($('#experience'));

const store=$('#store'),toggle=$('#store-view');
function preview(){
 const style=$('#store-style').selectedIndex;
 store.dataset.style=style;
 $('#shop-name').textContent=$('#trial-name').value.trim()||'Tu tienda';
 const selected=examples[$('#creative').value];
 const products=style===2?[selected]:examples;
 $('#shelf').innerHTML=products.map(p=>'<div><span class="photo"><img loading="lazy" alt="" src="'+p.src+'"></span><b>'+esc(p.name)+'</b> '+money(p.price)+'</div>').join('');
}
function showStore(open){
 store.hidden=!open;
 toggle.setAttribute('aria-expanded',open);
 toggle.textContent=open?'Cerrar vista de tienda':'Probar mi tienda';
 if(open){preview();store.scrollIntoView({block:'nearest'})}
}
toggle.onclick=()=>showStore(store.hidden);
$('#store-style').onchange=()=>showStore(true);
$('#prueba').addEventListener('input',()=>{if(!store.hidden)preview()});

const menu=$('#menu');
function toggleMenu(open){
 menu.setAttribute('aria-expanded',open);
 $('#links').classList.toggle('shown',open);
}
menu.onclick=()=>toggleMenu(menu.getAttribute('aria-expanded')!=='true');
$('#links').onclick=()=>toggleMenu(false);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('#links').classList.contains('shown')){toggleMenu(false);menu.focus()}
});
function sticky(){
 const visible=el=>el.getBoundingClientRect().top<innerHeight&&el.getBoundingClientRect().bottom>0;
 $('.mobile').hidden=$('.actions').getBoundingClientRect().bottom>65||
  visible($('#wizard'))||visible($('.final'))||document.activeElement.matches('input,select')||
  $('dialog').open||(!store.hidden&&visible(store));
}
for(const event of ['scroll','resize','focusin','focusout'])window.addEventListener(event,sticky,{passive:true});
sticky();

function selectButton(btn){
 for(const sibling of btn.parentElement.querySelectorAll('button'))sibling.setAttribute('aria-pressed',sibling===btn);
}
const titles={studio:'De la foto al anuncio.',conexion:'¿Se fue la señal?',seguimiento:'Retoma tus conversaciones.',academia:'Aprende con la Academia.'};
function panel(id){
 selectButton($('[data-panel="'+id+'"]'));
 for(const el of document.querySelectorAll('.panel'))el.hidden=el.id!==id;
 $('#tools-title').textContent=titles[id];
 if(id!=='studio')showStore(false);
}
for(const btn of $('#tools').children)btn.onclick=()=>panel(btn.dataset.panel);
for(const btn of [$('#expert'),$('#newbie')])btn.onclick=()=>{
 const novice=btn.id==='newbie';
 selectButton(btn);
 $('#path').textContent=novice?'Practica con un producto, calcula tu primera comisión y aprende a compartir tu tienda con la Academia.':'Cotiza sin pedir la dirección completa, crea anuncios y retoma clientes cuando vuelva un equipo.';
 $('#start').href=novice?'#prueba':'#como-funciona';
 $('#start').textContent=novice?'Ver las clases →':'Cotizar con entrega →';
 $('#prompt').textContent=novice?'Elige un equipo. Después selecciona el reparto y mira cómo queda el mensaje para tu cliente.':'«¿Tienes una freidora por menos de 70 USD con entrega en el Vedado?»';
 panel(novice?'academia':'studio');
 const tabs=$('#tools');tabs.prepend($('[data-panel="'+(novice?'academia':'studio')+'"]'));
};
const pictures=['','img_productos/Freidoradeaire4.2LSankey.jpg','assets/gestores/freidora-de-aire-4-2l-sankey.jpg','assets/gestores/Royal-story.png'];
[...$('#gallery').children].forEach((btn,i)=>btn.onclick=()=>{
 selectButton(btn);
 $('.poster').hidden=i!==0;
 $('#real').hidden=i===0;
 if(i)$('#artwork').src=pictures[i];
});
$('#studio').addEventListener('input',()=>$('#gallery').firstElementChild.click());

const dialog=$('dialog'),video=$('video');
const lessons={puntos:'Elegir una meta',buscar:'Buscar por precio',entrega:'Calcular mensajería',comparar:'Comparar dos productos',studio:'Crear una historia',comisiones:'Consultar comisiones',seguimiento:'Programar un aviso'};
for(const [key,title] of Object.entries(lessons)){
 const btn=document.createElement('button');
 btn.textContent='▶  '+title;btn.dataset.video=key;$('#lessons').append(btn);
}
for(const btn of document.querySelectorAll('[data-video]'))btn.onclick=()=>{
 const key=btn.dataset.video;
 const demo=key==='demo';
 video.replaceChildren();
 if(demo){
  const track=document.createElement('track');
  track.kind='captions';track.srclang='es';track.src='assets/gestores/demo.vtt';track.default=true;
  video.append(track);
 }
 $('#caption').textContent='Academia · '+(demo?'Recorrido de 36 s':lessons[key]||'Trabajar sin conexión')+' · Datos de práctica';
 video.src=demo?'assets/gestores/demo.mp4':'assets/academia/'+key+'.mp4';
 dialog.showModal();sticky();
 video.play().catch(()=>{if(dialog.open)$('#caption').textContent='Pulsa reproducir para iniciar el vídeo.'});
};
$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>{video.pause();video.removeAttribute('src');video.replaceChildren();video.load();sticky()};

// Public snapshot only. No database requests or customer records in the calculator.
async function showResults(){
 const res=await fetch('assets/gestores/corte.json',{cache:'no-cache'});
 if(!res.ok)return;
 const data=await res.json();
 if(!/^\d{4}-\d\d-\d\d$/.test(data.fecha)||![data.entregas,data.liquidados,data.productos].every(n=>Number.isSafeInteger(n)&&n>=0))return;
 const date=new Date(data.fecha+'T12:00:00Z');
 $('#asof').textContent=date.toLocaleDateString('es-CU',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Havana'});
 $('#asof').dateTime=data.fecha;
 $('#orders').textContent=data.entregas.toLocaleString('es-CU');
 $('#paid').textContent=data.liquidados.toLocaleString('es-CU');
 $('#catalog').textContent=data.productos;
 $('#results').hidden=false;
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Havana'}).format(new Date());
 for(const item of data.premios||[]){
  if(item.ends<today||!Number.isSafeInteger(item.price)||item.price<1)continue;
  const line=document.createElement('p');
  line.textContent=item.name+' · '+item.price+' puntos al '+$('#asof').textContent;
  $('#prizes').append(line);
 }
}
showResults().catch(()=>{ /* Keep the page usable without a snapshot. */ });

const narrow=matchMedia('(max-width:800px)');
function arrangeModes(){
 const tabs=$('#mode-tabs');
 tabs.hidden=!narrow.matches;
 document.querySelectorAll('#modalidades article').forEach((card,i)=>{
  card.hidden=narrow.matches&&tabs.children[i].getAttribute('aria-pressed')!=='true';
 });
}
for(const btn of $('#mode-tabs').children)btn.onclick=()=>{selectButton(btn);arrangeModes()};
narrow.addEventListener('change',arrangeModes);
arrangeModes();
