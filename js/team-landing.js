'use strict';
(()=>{
 const byId=id=>document.getElementById(id);
 const owner=window.PTHGestorInvitation?.current();
 const registrations=document.querySelectorAll('.register-link');
 const notice=byId('notice');
 const trial=byId('trial-name'),brand=byId('brand-name'),style=byId('trial-style');
 const dialog=document.querySelector('dialog');
 const cards=[...document.querySelectorAll('.catalog article')];
 const featured=byId('featured'),poster=byId('poster'),save=byId('save'),status=byId('save-status');
 const phone=document.querySelector('.screen');
 const colors=['#123eaa','#066455','#6439a7','#ab370e','#152641'];
 const neutral='La imagen se crea en tu móvil. No se publica ni se guardan tus datos.';
 const products=cards.map(card=>({
  name:card.querySelector('h3').textContent,model:card.querySelector('.spec span').textContent,
  src:card.querySelector('img').src,slug:card.querySelector('a').getAttribute('href').split('/')[1],
  tag:card.dataset.tag,question:card.dataset.question,price:'',contrast:card.dataset.contrast
 }));
 let started=false,renderId=0;
 const shopName=()=>brand.value.trim()||'Mi tienda';
 const selected=()=>products[featured.selectedIndex];
 const shape=()=>document.querySelector('[name="shape"]:checked').value;
 function display(){
  const item=selected(),name=shopName();
  byId('trial-person').textContent=name;
  byId('chat-name').textContent=name;
  phone.dataset.design=style.selectedIndex;
  phone.querySelector('img').src=byId('chat-img').src=item.src;
  phone.querySelector('.product').textContent=item.name;
  byId('phone-price').textContent=item.price||item.model;
  byId('chat-product').textContent=item.name+' · '+item.model;
  byId('reply').textContent='¡Hola! '+item.question;
  byId('question').textContent=item.question;
  byId('customize').firstChild.textContent=brand.value.trim()?'Cambiar mi tienda ':'Probar con mi nombre ';
  byId('customize').setAttribute('aria-label',name+'. '+byId('customize').textContent);
  if(started)draw();
 }
 byId('customize').onclick=()=>{trial.value=brand.value;dialog.showModal();};
 dialog.querySelector('form').onsubmit=()=>{brand.value=trial.value;display();};
 dialog.addEventListener('cancel',()=>{style.selectedIndex=Number(phone.dataset.design)||0;});
 function start(){if(!started){started=true;draw();}}
 cards.forEach((card,i)=>{
  const item=products[i];
  featured.add(new Option(item.name+' · '+item.model,i));
  const button=card.querySelector('button');
  button.setAttribute('aria-label','Probar anuncio de '+item.name);
  button.onclick=()=>{
   featured.selectedIndex=i;started=true;display();
   byId('studio').querySelector('h2').focus({preventScroll:true});
   byId('studio').scrollIntoView();
  };
 });
 featured.onchange=display;
 brand.oninput=display;
 byId('style-change').onclick=()=>{style.selectedIndex=(style.selectedIndex+1)%colors.length;display();};
 for(const radio of document.querySelectorAll('[name=shape]'))radio.onchange=display;
 const rail=document.querySelector('.catalog');
 function arrows(){
  byId('prev').disabled=rail.scrollLeft<=1;
  byId('next').disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-1;
 }
 rail.onscroll=arrows;
 window.addEventListener('resize',arrows);
 for(const id of ['prev','next'])byId(id).onclick=()=>{
  rail.scrollBy({left:(id==='prev'?-1:1)*(cards[1].offsetLeft-cards[0].offsetLeft)});
 };
 arrows();display();
 // The public snapshot is refreshed with the catalog. A missing price never becomes a zero-price offer.
 fetch('producto/vitrina.json',{cache:'no-cache',priority:'low'}).then(r=>r.json()).then(data=>{
  if(!Number.isInteger(data.count)||!Number.isInteger(data.categories)||!data.prices)return;
  byId('items').textContent=data.count;byId('categories').textContent=data.categories;
  document.querySelector('.numbers').hidden=false;
  products.forEach((item,i)=>{
   const price=data.prices[item.slug];
   if(Number.isFinite(price)&&price>0)item.price='$'+Number(price.toFixed(2))+' USD';
   cards[i].querySelector('b').textContent=item.price||'Consultar';
  });
  display();
 }).catch(()=>{});
 if('IntersectionObserver' in window){
  const lazy=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){lazy.disconnect();start();}
  },{rootMargin:'280px'});
  lazy.observe(byId('studio'));
 }else start();

 async function draw(){
  const id=++renderId,item=selected(),img=new Image();
  const story=shape()==='story',size=story?1280:720;
  save.disabled=true;status.textContent=neutral;
  img.src=item.src;
  try{await Promise.all([img.decode(),document.fonts.ready]);}
  catch{
   if(id===renderId){poster.width=720;status.textContent='Falta la foto. Elige otro producto o comprueba tu conexión.';}
   return;
  }
  if(id!==renderId)return;
  const ctx=poster.getContext('2d');
  poster.height=size;
  const color=colors[style.selectedIndex],white='#fff',accent='#ffdc59';
  const text=(label,y,px,fill=white,width=612)=>{
   ctx.fillStyle=fill;ctx.font='800 '+px+'px Manrope, sans-serif';ctx.textAlign='center';
   ctx.fillText(label,360,y,width);
  };
  ctx.fillStyle=color;ctx.fillRect(0,0,720,size);
  ctx.save();ctx.globalAlpha=.10;ctx.strokeStyle=white;ctx.lineWidth=6;
  for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(700,0,120+i*55,0,Math.PI);ctx.stroke();}
  ctx.restore();
  text(shopName(),story?98:58,story?40:29);
  text(item.tag,story?222:135,story?73:60,accent);
  const h=story?580:300,y=story?285:169;
  ctx.fillStyle=white;ctx.beginPath();ctx.roundRect(54,y,612,h,42);ctx.fill();
  const scale=Math.min(554/img.width,(h-36)/img.height);
  const w=img.width*scale;
  if(item.contrast)ctx.filter='contrast('+item.contrast+')';
  ctx.drawImage(img,360-w/2,y+(h-img.height*scale)/2,w,img.height*scale);
  ctx.filter='none';
  text(item.name+' · '+item.model,story?958:535,story?41:33);
  text(item.price||'Consulta el precio',story?1080:615,story?83:57,accent);
  text('Escríbeme para consultar disponibilidad',story?1160:663,story?29:22);
  text('MUESTRA  /  PARA TU HOGAR',size-26,19);
  poster.setAttribute('aria-label','Anuncio de ejemplo de '+shopName()+', '+item.name+' '+item.model+' '+item.price);
  save.disabled=false;
 }
 save.onclick=()=>{
  start();if(save.disabled)return;
  const id=renderId,format=shape()==='story'?'estado':'publicacion';
  poster.toBlob(blob=>{
   if(id!==renderId)return;
   if(!blob){status.textContent='No se pudo crear la imagen. Vuelve a intentarlo.';return;}
   const a=document.createElement('a');
   a.href=URL.createObjectURL(blob);a.download='Ejemplo-'+format+'-ParaTuHogar.jpg';
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
   status.textContent='Ejemplo preparado. Confirma los datos antes de compartir una oferta real.';
  },'image/jpeg',.92);
 };

 const amount=byId('unit'),qty=byId('units'),rate=byId('rate-range'),count=byId('count-range');
 function calculate(){
  const value=amount.value.trim().replace(',','.');
  const valid=/^\d{1,6}(\.\d{1,2})?$/.test(value)&&Number(value)<=100000&&qty.value&&qty.validity.valid;
  const cents=Math.round(Number(value)*100)*qty.valueAsNumber;
  for(const [output,weeks] of [['estimate',1],['month',4]]){
   byId(output).textContent=!value?'— USD':valid?(weeks*cents/100).toFixed(2)+' USD':'Revisa las cantidades';
  }
  if(valid){
   rate.max=Math.max(50,Math.ceil(Number(value)));rate.value=value;count.value=qty.value;
  }
 }
 amount.oninput=qty.oninput=calculate;
 rate.oninput=()=>{amount.value=rate.value;calculate();};
 count.oninput=()=>{qty.value=count.value;calculate();};
 calculate();
 const steps=[...document.querySelectorAll('#pasos li button')];
 const notes=document.querySelectorAll('.thread p');
 const advance=byId('advance');
 let stage=0;
 function conversation(n){
  stage=n;steps.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===n));
  notes.forEach((note,i)=>note.hidden=i>[0,2,3,4][stage]);
  const thread=document.querySelector('.thread');
  thread.scrollTop=thread.scrollHeight;
  advance.scrollIntoView({block:'nearest'});
  advance.textContent=['Ver la respuesta','Registrar pedido de ejemplo','Simular entrega','Volver a empezar'][n];
 }
 steps.forEach((btn,i)=>btn.onclick=()=>conversation(i));
 advance.onclick=()=>conversation((stage+1)%steps.length);
 const lesson=byId('lesson'),video=lesson.querySelector('video');
 for(const btn of document.querySelectorAll('[data-clip]'))btn.onclick=()=>{
  byId('lesson-title').textContent=btn.querySelector('b').textContent;
  byId('instructions').textContent=btn.querySelector('span').lastChild.textContent;
  video.src='assets/academia/'+btn.dataset.clip+'.mp4';
  lesson.showModal();video.play().catch(()=>{});
 };
 lesson.onclose=()=>{video.pause();video.removeAttribute('src');video.load();};
 function message(text){
  notice.textContent=text;
  notice.hidden=false;
 }
 if(!owner){
  message('Abre el enlace que te envió tu comercial para solicitar acceso a su equipo.');
  byId('access-copy').textContent=notice.textContent;
  for(const link of registrations){link.textContent='Ver catálogo';link.href='index.html';}
  return;
 }
 const src=new URLSearchParams(location.search).get('canal');
 const channel=/^(estado|facebook|directo|grupo\d{0,3}|telegram|clasificados|seguimiento|reactivar|pagina|qr)(?:-[1-8]-[1-4])?$/.test(src)?src:'pagina';
 try{sessionStorage.setItem('pth-channel:'+owner,channel);}catch{}
 for(const link of registrations)link.href='index.html?registro=comercial';
 PTHGestorInvitation.carry(document);
 async function verify(){
  let profile;
  try{
   profile=await PTHGestorInvitation.verify(PTHSecureData.publicInvitationClient);
  }catch{
   message('No pudimos comprobar tu invitación. Revisa la conexión o pide otro enlace a tu comercial. Al registrarte volveremos a comprobarlo.');
   return;
  }
  byId('host').textContent=(profile.nombre_publico||profile.nombre)+' te invita a su equipo';
  const tel=String(profile.telefono||'').replace(/\D/g,'');
  if(/^\d{8,15}$/.test(tel)){
   const link=byId('contact');
   link.href='https://wa.me/'+(tel.length===8?'53':'')+tel+'?text='+encodeURIComponent('Hola, me interesa vender con Para Tu Hogar. ¿Cómo se acuerdan las comisiones y las fechas de pago?');
   link.removeAttribute('aria-hidden');
   const name=String(profile.nombre_publico||profile.nombre);
   byId('person').textContent=name;
   byId('avatar').textContent=name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase();
   byId('ask').href=link.href;byId('mentor').hidden=false;
  }
  const key='pth-visit:'+owner+':'+channel;
  try{
   if(sessionStorage.getItem(key))return;
   const result=await PTHSecureData.team({operation:'visit',owner,channel});
   if(!result.error)sessionStorage.setItem(key,'1');
  }catch{/* El recuento es opcional. */}
 }
 verify();
 // Defer the existing public reviews until the visitor reaches the calculator.
 if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(async entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return;
   observer.disconnect();
   try{
    const {api,photo}=await import('./sales-api.mjs');
    const {reviews}=await api('stories');
    for(const item of reviews){
     if(/gestor/i.test(item.alias+' '+item.quote))continue;
     const review=document.createElement('article'),name=document.createElement('h3'),quote=document.createElement('p');
     name.textContent=item.alias;quote.textContent=item.quote;
     review.append(name,quote);document.querySelector('.reviews').append(review);
     byId('stories').hidden=false;
     if(item.photo){
      const box=document.createElement('div');review.prepend(box);
      api('image',{id:item.id}).then(url=>photo(box,url)).catch(()=>{});
     }
    }
   }catch{/* Sin reseñas públicas disponibles. */}
  });
  observer.observe(byId('comision'));
 }
})();
