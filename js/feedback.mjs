const $=id=>document.getElementById(id);
const form=$('feedback-form');
const reviewOnly=new URLSearchParams(location.search).get('view')==='review';
if(reviewOnly){document.body.classList.add('review-embedded');form.hidden=true;}
let rows=[],owner=false,next=null,busy=false,imageBusy=false,screenshot=null,requestId=crypto.randomUUID(),dirty=false;
let generation=0,diagnostic=null;
const diagnosticPrefix='Solicitud de diagnóstico\n';
function isDiagnostic(row){
 return owner===false&&!reviewOnly&&row.status==='pendiente_informacion'&&
  row.title?.startsWith('Error automático #')&&row.response?.startsWith(diagnosticPrefix);
}
function startDiagnostic(row){
 if(!isDiagnostic(row)||busy||imageBusy||sessionToken!==PTHSecureData.token())return;
 if(dirty){message('Termina tu envío actual antes de responder.');form.scrollIntoView();return;}
 if($('report-area').hidden)$('show-report').click();
 diagnostic=row;
 form.elements.kind.value='problema';
 form.elements.title.value='Diagnóstico #'+row.id.slice(0,8).toUpperCase();
 form.elements.kind.onchange();
 $('form-heading').focus();form.scrollIntoView();
}
$('leave-diagnostic').onclick=()=>{
 if(dirty&&!confirm('¿Descartar esta respuesta y la captura adjunta?'))return;
 diagnostic=null;dirty=false;form.reset();removeImage();form.elements.kind.onchange();
 history.replaceState(null,'','#feedback-form');$('kind').focus();
};
const sessionToken=window.PTHSecureData.token();
const stateLabels={nuevo:'Nuevo',en_revision:'En revisión',pendiente_informacion:'Necesita más información',planificado:'Planificado',resuelto:'Resuelto',descartado:'No se realizará',duplicado:'Agrupado con otro reporte'};
const statuses=['nuevo','en_revision','pendiente_informacion','planificado','resuelto','descartado','duplicado'];
const knownPages=new Set(['/','/index.html','/subgestores.html','/gestores.html','/studio.html','/master.html']);
let page='/feedback.html';
try{const ref=new URL(document.referrer);if(ref.origin===location.origin&&knownPages.has(ref.pathname))page=ref.pathname;}catch{}
$('page-label').textContent='La fecha y la página se añaden automáticamente.';
const message=text=>{$('message').textContent=text;};
function clearPrivate(){
 $('team-help').hidden=true;$('team-chat').onclick=null;$('team-name').textContent='';$('team-status').textContent='';
 diagnostic=null;form.elements.kind.onchange();removeImage();
 generation++;rows=[];cards=new WeakMap();owner=false;next=null;filter='';
 $('search').value='';$('states').replaceChildren();$('summary').textContent='';$('form-result').textContent='';$('list-result').textContent='';screenshot=null;form.reset();$('preview').removeAttribute('src');$('reports').replaceChildren();$('private').hidden=true;dirty=false;}
function teamPhone(value){
 const phone=String(value??'').trim().replace(/[ ()-]/g,'');
 if(/^0?[1-9]\d{7}$/.test(phone))return '53'+phone.slice(-8);
 if(/^(?:\+|0)?53[1-9]\d{7}$/.test(phone))return phone.slice(-10);
 return /^\+[1-9]\d{8,14}$/.test(phone)&&!phone.startsWith('+53')?phone.slice(1):'';
}
function showTeamHelp(profile){
 const chat=$('team-chat'),status=$('team-status'),toggle=$('show-report');
 const name=profile.parent_nombre?.trim(),phone=teamPhone(profile.parent_telefono);
 $('team-name').textContent=name||'responsable de tu equipo';
 $('team-help').hidden=false;
 $('page-title').textContent='Ayuda y reportes';
 const link=document.querySelector('a[href="#feedback-form"]');
 link.href='#team-help';link.textContent='Consultar a mi comercial principal';
 $('report-area').hidden=true;
 $('kind').options[0].textContent='Reportar un fallo técnico';
 toggle.onclick=()=>{
  const area=$('report-area');
  area.hidden=!area.hidden;
  toggle.setAttribute('aria-expanded',String(!area.hidden));
  toggle.textContent=area.hidden?'Reportar un fallo técnico o proponer una mejora':'Cerrar el formulario de reportes';
  if(!area.hidden)$('kind').focus();
 };
 if(!phone||!name||!profile.id||profile.parent_id===profile.id){
  chat.hidden=true;
  $('team-guide').textContent='No pudimos verificar el contacto de tu comercial principal. Pídele que revise el teléfono de su cuenta.';
  return;
 }
 // Only the verified session determines the chat. Never forward a report or attachment.
 chat.onclick=async()=>{
  if(chat.disabled)return;
  chat.disabled=true;status.textContent='Verificando el contacto…';
  try{
   if(sessionToken!==PTHSecureData.token())throw Error();
   const current=await PTHSecureData.refresh();
   if($('private').hidden)return;
   if(!current||sessionToken!==PTHSecureData.token()||current.id!==profile.id||
      current.parent_id!==profile.parent_id||current.parent_nombre?.trim()!==name||
      teamPhone(current.parent_telefono)!==phone){
    clearPrivate();message('Cambió la cuenta o el contacto de tu comercial principal. Vuelve a abrir esta página.');
    return;
   }
   status.textContent='';
   location.assign('https://wa.me/'+phone);
  }catch{
   if(sessionToken!==PTHSecureData.token()){clearPrivate();message('La sesión cambió. Vuelve a entrar.');}
   else status.textContent='No pudimos confirmar el contacto. Comprueba tu conexión e inténtalo de nuevo.';
  }finally{chat.disabled=false;}
 };
}
async function api(body){
 if(sessionToken!==PTHSecureData.token()){clearPrivate();throw Error('La sesión cambió. Vuelve a entrar.');}
 const result=await PTHSecureData.feedback(body);
 if(sessionToken!==PTHSecureData.token()){clearPrivate();throw Error('Tu sesión venció o cambió. Vuelve a entrar.');}
 if(result.error)throw Error(result.error.message);
 return result.data;
}
function element(tag,text){const node=document.createElement(tag);node.textContent=text;return node;}
function field(label,value,options){const wrap=element('label',label),input=document.createElement(options?'select':'textarea');if(options)for(const option of options){const el=element('option',stateLabels[option]||option.replaceAll('_',' '));el.value=option;input.append(el);}input.value=value||'';wrap.append(input);return {wrap,input};}
let filter='',cards=new WeakMap();
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function action(text,className=''){
 const button=element('button',text);
 button.type='button';button.className=className;
 return button;
}
function review(row){
 const details=element('details','');
 details.append(element('summary','Responder y cambiar estado'));
 const state=field('Estado',row.status,statuses),priority=field('Prioridad',row.priority,['baja','normal','alta']);
 const response=field('Respuesta que verá el comercial',row.response),note=field('Nota privada · solo para revisión',row.owner_note);
 const duplicate=field('Referencia del reporte original',row.duplicate_of);
 response.input.maxLength=2000;note.input.maxLength=4000;duplicate.input.maxLength=36;
 response.input.placeholder='Explica qué cambió o qué información necesitas.';
 note.wrap.className='internal-note';
 const updateDuplicate=()=>{duplicate.wrap.hidden=state.input.value!=='duplicado';};
 state.input.onchange=updateDuplicate;updateDuplicate();
 const options=element('div','');options.className='review-options';options.append(state.wrap,priority.wrap);
 const save=action('Guardar revisión','button-primary'),result=element('span','');
 result.setAttribute('role','status');
 save.onclick=async()=>{
  if(save.disabled)return;
  const values={status:state.input.value,priority:priority.input.value,response:response.input.value.trim(),
   owner_note:note.input.value.trim(),duplicate_of:duplicate.wrap.hidden?null:duplicate.input.value.trim()||null};
  const controls=details.querySelectorAll('select,textarea,button');
  controls.forEach(c=>c.disabled=true);save.textContent='Guardando…';result.textContent='';
  try{
   await api({operation:'triage',id:row.id,revision:row.revision,...values});
   if(!rows.includes(row))return;
   Object.assign(row,values,{revision:row.revision+1});
   cards.delete(row);render();
   $('list-result').textContent='Revisión guardada.';
   const saved=cards.get(row);
   if(saved?.isConnected){
    saved.querySelector('summary').focus({preventScroll:true});
    saved.scrollIntoView({block:'nearest'});
   }else $('list-result').scrollIntoView({block:'nearest'});
  }catch(e){result.textContent=e.message;}
  finally{controls.forEach(c=>c.disabled=false);save.textContent='Guardar revisión';}
 };
 details.append(options,duplicate.wrap,response.wrap,note.wrap,save,result);
 return details;
}
function report(row){
 if(cards.has(row))return cards.get(row);
 const brief=row.kind==='mejora'&&row.title==='Idea para vender más'&&row.workflow==='Pregunta breve del catálogo'&&row.page==='/';
 const problem=row.kind==='problema',article=element('article',''),meta=element('div','');
 const badge=element('span',stateLabels[row.status]||row.status);badge.className='status';badge.dataset.state=row.status;
 meta.className='report-meta';
 const date=new Date(row.created_at).toLocaleString('es',{timeZone:'America/Havana',dateStyle:'short',timeStyle:'short',hourCycle:'h23'});
 meta.append(badge,element('strong',problem?'Problema':'Mejora'),element('time',date+' (Cuba)'));
 article.append(meta,element('h3',brief?row.need:row.title));
 function line(label,value){
  const p=element('p','');p.append(element('strong',label+' '),document.createTextNode(value));article.append(p);
 }
 if(!brief){
  line(problem?'Objetivo':'Propuesta',row.need);
  line(problem?'Qué pasó':'Cómo lo hace ahora',row.workflow);
  if(row.benefit)line('Beneficio',row.benefit);
 }
 if(row.response){
  const reply=element('div','');reply.className='reply';
  reply.append(element('strong',owner?'Respuesta para el comercial':'Respuesta del equipo'),element('p',row.response));article.append(reply);
 }
 const tools=element('div','');tools.className='report-tools';
 if(!brief){
  const imageButton=action('Ver captura privada');
  imageButton.onclick=async()=>{
   imageButton.disabled=true;imageButton.textContent='Cargando…';
   try{
    const data=await api({operation:'screenshot',id:row.id});
    if(data.screenshot){
     const image=document.createElement('img');image.alt='Captura adjunta al reporte';image.src=data.screenshot;
     tools.before(image);imageButton.remove();
    }else imageButton.textContent='Sin captura';
   }catch(e){message(e.message);imageButton.textContent='Reintentar captura';imageButton.disabled=false;}
  };
  tools.append(imageButton);
 }
 if(isDiagnostic(row)){
  const respond=action('Responder y adjuntar captura','button-secondary');
  respond.onclick=()=>startDiagnostic(row);tools.append(respond);
 }
 const refButton=action('Ver referencia'),ref=element('small',row.id+' · '+row.page);
 ref.hidden=true;refButton.setAttribute('aria-expanded','false');
 refButton.onclick=()=>{
  ref.hidden=!ref.hidden;refButton.setAttribute('aria-expanded',String(!ref.hidden));
  refButton.textContent=ref.hidden?'Ver referencia':'Ocultar referencia';
 };
 tools.append(refButton,ref);article.append(tools);
 if(owner)article.append(review(row));
 cards.set(row,article);
 return article;
}
function render(){
 const search=fold($('search').value);
 const counts={};for(const row of rows)counts[row.status]=(counts[row.status]||0)+1;
 if(!counts[filter])filter='';
 const states=$('states');states.replaceChildren();
 for(const item of [states,$('search'),document.querySelector('label[for=search]')])item.hidden=!rows.length;
 for(const state of ['',...statuses.filter(key=>counts[key])]){
  const button=action((stateLabels[state]||'Todos')+' · '+(state?counts[state]:rows.length));
  button.dataset.state=state;button.setAttribute('aria-pressed',String(filter===state));
  button.onclick=()=>{filter=state;render();states.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});};
  states.append(button);
 }
 const matches=rows.filter(r=>(!filter||r.status===filter)&&[r.title,r.need,r.workflow,r.benefit,r.response,r.id].some(v=>fold(v).includes(search)));
 $('summary').textContent=rows.length?'Mostrando '+matches.length+' de '+rows.length+(next!==null?' cargados · Hay más envíos':''):'';
 $('list-result').textContent='';
 $('reports').replaceChildren(...matches.map(report));
 if(!matches.length)$('reports').append(element('p',rows.length?'No hay coincidencias. Prueba con otro estado o cambia la búsqueda.':owner?'Aún no hay reportes.':'Aquí verás tus envíos y las respuestas del equipo.'));
 $('more').hidden=next===null;
}
async function load(append=false){
 const current=++generation,button=$(append?'more':'refresh'),label=button.textContent;
 $('refresh').disabled=true;$('more').disabled=true;button.textContent=append?'Cargando…':'Actualizando…';
 try{
  const data=await api({operation:'list',offset:append?next:0});
  if(current!==generation)return;
  if(reviewOnly&&data.owner!==true){
   clearPrivate();throw Error('Tu cuenta no tiene acceso a la revisión de reportes privados. Consulta tus envíos en Problemas y mejoras desde tu panel.');
  }
  if(!append||owner!==data.owner)cards=new WeakMap();
  rows=append&&owner===data.owner?[...rows,...data.rows.filter(r=>!rows.some(old=>old.id===r.id))]:data.rows;
  owner=data.owner;next=data.next;
  $('list-title').textContent=owner?'Revisión de reportes y mejoras':'Mis envíos y respuestas';
  $('list-help').textContent=owner?'Filtra por estado y abre «Responder y cambiar estado» en el envío que quieras atender.':'Selecciona un estado o busca tu envío para ver la respuesta del equipo.';
  render();
 }finally{button.textContent=label;$('refresh').disabled=false;$('more').disabled=false;}
}
$('refresh').onclick=()=>load().catch(e=>message(e.message));$('more').onclick=()=>load(true).catch(e=>message(e.message));$('search').oninput=render;
form.elements.kind.onchange=()=>{
 const answering=Boolean(diagnostic);
 $('form-heading').textContent=answering?'Responder al equipo de soporte':'Nuevo envío';
 $('leave-diagnostic').hidden=!answering;
 for(const el of form.querySelectorAll('label[for=kind], #kind, label[for=title], #title, #title-help'))el.hidden=answering;
 $('kind-guide-text').style.whiteSpace=answering?'pre-line':'';
 if(answering){
  $('kind-guide-title').textContent=form.elements.title.value;
  $('kind-guide-text').textContent=diagnostic.response.slice(diagnosticPrefix.length);
  $('need-label').textContent='Teléfono y navegador';
  $('need-help').textContent='Indica el modelo, la versión del sistema y la aplicación que usaste para abrir la tienda.';
  form.elements.need.placeholder='Si sabes la versión del navegador, inclúyela también.';
  $('workflow-label').textContent='¿Qué hiciste y qué viste en pantalla?';
  $('workflow-help').textContent='Si no viste ningún error, también nos sirve saberlo.';
  form.elements.workflow.placeholder='Cuéntanos si al abrir la tienda directamente en Chrome pasó lo mismo.';
  $('benefit-wrap').hidden=true;form.elements.benefit.required=false;
  $('submit').textContent='Enviar respuesta';
  return;
 }
 const improvement=form.elements.kind.value==='mejora';
 $('kind-guide-title').textContent=improvement?'Propón una mejora':'Reporta un problema';
 $('kind-guide-text').textContent=improvement?'Describe el cambio y qué ganarías con él.':'Describe qué intentaste hacer y qué salió mal.';
 $('title-help').textContent=improvement?'Resume tu idea en una frase para encontrarla fácilmente.':'Resume el problema en una frase para encontrarlo fácilmente.';
 form.elements.title.placeholder=improvement?'Compartir varias ofertas':'No puedo copiar el enlace';
 $('need-label').textContent=improvement?'¿Qué te gustaría poder hacer?':'¿Qué intentabas hacer?';
 $('need-help').textContent=improvement?'Cuéntanos qué necesitas.':'Explica qué querías conseguir y en qué parte de la web estabas.';
 form.elements.need.placeholder=improvement?'Ej.: Me gustaría elegir varias ofertas y compartirlas juntas.':'Ej.: Quería copiar el enlace para compartir mi tienda.';
 $('workflow-label').textContent=improvement?'¿Cómo lo haces ahora?':'¿Qué pasó en realidad?';
 $('workflow-help').textContent=improvement?'¿Qué parte te lleva más tiempo?':'Si viste un error, escribe el mensaje sin datos privados.';
 form.elements.workflow.placeholder=improvement?'Ej.: Hoy tengo que abrir cada producto y copiar su enlace uno por uno.':'Ej.: Pulsé «Copiar enlace», pero no apareció la confirmación.';
 $('benefit-wrap').hidden=!improvement;form.elements.benefit.required=improvement;
 $('submit').textContent=improvement?'Enviar mejora':'Enviar problema';
};
form.elements.kind.onchange();
form.oninput=()=>{dirty=true;};
function removeImage(){screenshot=null;$('preview').hidden=true;$('preview').removeAttribute('src');$('remove-image').hidden=true;$('screenshot').value='';}
$('remove-image').onclick=removeImage;
$('screenshot').onchange=async()=>{const file=$('screenshot').files[0];removeImage();if(!file)return;imageBusy=true;$('submit').disabled=true;try{
 if(!['image/png','image/jpeg'].includes(file.type)||file.size>5*1024*1024)throw Error('Selecciona una imagen PNG o JPEG de hasta 5 MB.');
 const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 let data=canvas.toDataURL('image/png');while(data.length>110000&&canvas.width>240){const copy=document.createElement('canvas');copy.width=Math.round(canvas.width*.75);copy.height=Math.round(canvas.height*.75);copy.getContext('2d').drawImage(canvas,0,0,copy.width,copy.height);canvas.width=copy.width;canvas.height=copy.height;canvas.getContext('2d').drawImage(copy,0,0);data=canvas.toDataURL('image/png');}
 if(data.length>110000)throw Error('Recorta la captura a la parte necesaria y vuelve a adjuntarla.');
 if($('private').hidden||sessionToken!==PTHSecureData.token())return;
 screenshot=data;$('preview').src=data;$('preview').hidden=false;$('remove-image').hidden=false;dirty=true;
}catch(e){message(e.message);}finally{imageBusy=false;$('submit').disabled=false;}};
form.onsubmit=async event=>{event.preventDefault();if(busy||imageBusy||!form.reportValidity())return;busy=true;$('submit').disabled=true;const controls=[...form.elements];controls.forEach(c=>c.disabled=true);$('submit').textContent='Enviando…';$('submit').setAttribute('aria-busy','true');$('form-result').textContent='';try{
 const values=Object.fromEntries(['kind','title','need','workflow','benefit'].map(k=>[k,form.elements[k].value]));await api({operation:'create',id:requestId,...values,page,screenshot});
 if(diagnostic){diagnostic=null;history.replaceState(null,'','#historial');}
 requestId=crypto.randomUUID();form.reset();removeImage();dirty=false;filter='';$('search').value='';
 $('submit').textContent='✓ Envío recibido';message('Envío recibido.');
 try{
  await load();$('list-result').textContent='Envío recibido. Aquí verás nuestra respuesta.';$('historial').focus();
 }catch(e){$('form-result').textContent='Recibimos tu envío. Pulsa «Actualizar lista» para verlo.';}
}catch(e){
 const error=e.message+' Si el envío quedó pendiente, vuelve a pulsar Enviar. Así no se creará un duplicado.';
 message(error);$('form-result').textContent=error;
}finally{busy=false;controls.forEach(c=>c.disabled=false);$('submit').removeAttribute('aria-busy');form.elements.kind.onchange();}};
window.addEventListener('beforeunload',event=>{if(dirty||busy){event.preventDefault();event.returnValue='';}});
window.addEventListener('storage',event=>{if((!event.key||event.key==='pth_secure_token')&&sessionToken!==PTHSecureData.token()){clearPrivate();message('La sesión cambió. Vuelve a entrar.');}});
try{const profile=await PTHSecureData.restore();if(!profile||!sessionToken||sessionToken!==PTHSecureData.token()||profile.rol==='mensajero')throw Error('Entra como comercial desde ParaTuHogar para consultar esta sección.');
 if(profile.parent_id&&!reviewOnly)showTeamHelp(profile);
 $('private').hidden=false;await load();message('Sección privada.');
 const requested=rows.find(row=>isDiagnostic(row)&&location.hash==='#diagnostico-'+row.id.slice(0,8));
 if(requested)startDiagnostic(requested);
 if(location.hash==='#historial'){$('historial').focus();$('historial').scrollIntoView();}}catch(e){message(e.message);}

window.addEventListener('pagehide',clearPrivate);
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
