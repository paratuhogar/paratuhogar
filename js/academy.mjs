import {preview,tourNavigation} from './academy-tours.mjs?v=20261229-posventa2';
import {answer,clipNames,videoIds,showVideo,reportFile} from './academy-tools.mjs?v=20261224-inicio1';
import {pathway,recommend,passMark,examQuestions,grade,solutions} from './academy-learning.mjs?v=20261224-inicio1';
let groups,lessons;

const icons={
 school:'M2 9l10-5 10 5-10 5L2 9ZM6 11v6q6 5 12 0v-6m4-2v8',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-3 5-5 3 3-5z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 shop:'M4 11v10h16V11M4 3h16l2 5q-1 6-5 2-3 4-5 0-3 4-5 0-4 4-5-2zM9 21v-6h6v6',
 send:'M3 10 21 3l-7 18-3-8zM11 13 21 3',
 truck:'M2 17V5h12v12H8M14 9h5l3 5v3h-2m-4 0h-2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 compare:'M2 4h8v15H2zM14 4h8v15h-8zM5 15h2m10 0h2',
 spark:'M10 4q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9ZM19 2v6M16 5h6',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h5',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 cart:'M2 3h3l3 13h11l3-9H6m5 13a1 1 0 1 1-2 0 1 1 0 1 1 2 0m9 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 tools:'M14 5a5.5 5.5 0 0 0-3 7l-8 7 2 2 8-7a5.5 5.5 0 0 0 7-7l-4 4-3-1-1-3 4-4z',
 shield:'M12 2l9 4v6q-1 7-9 10-8-3-9-10V6zM8 12l3 3 5-6',
 wallet:'M20 7V4H5Q2 4 2 7v11q0 2 2 2h16V8H4m17 4h-6v4h6z',
 tag:'M3 3h9l10 10-9 9L3 12zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 star:'M12 2l3 7 7 .5-5 5 1 7-6-3-6 3 1-7-5-5L9 9z',
 team:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21q0-6 8-6t8 6m0-17q6 4 0 8m1 4q3 1 3 5',
 wifi:'M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-3 8 0M11 20h2',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1',
 next:'M9 5l7 7-7 7',back:'M20 12H4l7-7m-7 7 7 7',close:'M6 6l12 12M6 18 18 6',
 ok:'M4 12l5 5L20 6',download:'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5',
 link:'M10 14l4-4M8 10l-4 4a5 5 0 0 0 7 7l4-4M9 7l4-4a5 5 0 0 1 7 7l-4 4'
};
const icon=key=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`;
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const find=s=>s&&document.querySelector(s);
const allowed=node=>node&&!node.disabled&&!node.hidden&&!node.classList.contains('hidden')&&node.style.display!=='none';
const visible=node=>allowed(node)&&node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden';
const textOf=node=>{
 const copy=node.cloneNode(true);
 copy.querySelectorAll('svg,small,.material-symbols-outlined,[hidden],.pth-followup-badge,.pth-points-badge,b').forEach(n=>n.remove());
 return copy.textContent.trim().replace(/\s+/g,' ').slice(0,80);
};
// Only named, static navigation controls. Never index a cart, an order row or a customer.
const surfaces=[
 ['#admin-nav, .pth-sales-shortcuts, .qo-tabs, .qo-search-line','Catálogo'],
 ['#dp-nav, #dp-links','Mi dashboard'],['#dp-extras','Mi dashboard → Más']
];
const known=new Set(('tab-cat tab-dash gestor-services-link work-feedback-link btn-magic-studio btn-client-followup qo-more qo-help qo-rates-open dp-store dp-services dp-learn dp-academy dp-connection dp-feedback pth-welcome-reopen btn-open-subgestores pth-points-open btn-dash-resumen btn-dash-pedidos btn-dash-precios btn-dash-comisiones btn-dash-mas btn-dash-rendimiento btn-copy-bulk flash btn-zip-bulk btn-pdf-bulk connection').split(' '));
const topics={'btn-radar-riesgos':'Consulta las alertas disponibles antes de continuar con la operación.','pth-saved-receipts-link':'Busca un pedido registrado y revisa el destinatario antes de reenviar el comprobante.','pth-theme':'Cambia el aspecto de la pantalla con el selector de tema.','btn-open-gen':'Revisa tus preferencias de cuenta y confirma únicamente los cambios que necesites.'};

export function availableGuides(){
 const access={services:allowed(find('#gestor-services-link'))&&!window.currentUserData?.parent_id,
  network:allowed(find('#btn-open-subgestores'))&&!window.currentUserData?.parent_id,
  points:allowed(find('#pth-points-open'))};
 const list=lessons.filter(item=>!item.requires||access[item.requires]);
 const seen=new Set(known);
 const add=(node,place)=>{
  const key=node.dataset.academyKey||node.dataset.target||node.id;
  if(!allowed(node)||!key||seen.has(key)||!/^[\w-]+$/.test(key)||['btn-master-vault','btn-logout','btn-sales-to-admin'].includes(key))return;
  const name=node.dataset.academyTitle||textOf(node);
  if(!name||node.querySelector('.material-symbols-outlined')?.textContent.trim()==='lock')return;
  seen.add(key);
  const description=node.dataset.academyHelp||topics[key];
  list.push({id:'acceso-'+key,group:'Accesos',icon:'compass',title:name,keywords:place,auto:true,steps:[
   [place,'Encontrarás esta opción en '+place+'.'],
   [name,description||'Selecciona «'+name+'» para abrir la herramienta. Revisa las indicaciones de la pantalla antes de confirmar cambios.',node.id?'#'+CSS.escape(node.id):null]
  ]});
 };
 for(const [selector,place] of surfaces)for(const parent of document.querySelectorAll(selector))
  for(const node of parent.querySelectorAll(':scope > button, :scope > a'))add(node,place);
 const menu=document.createElement('template');
 menu.innerHTML=window.PTHGestorOrder?.moreMenu?.()||'';
 for(const node of menu.content.querySelectorAll('[data-target]'))add(node,'Catálogo → Más');
 for(const node of document.querySelectorAll('[data-academy-key]'))if(visible(node))add(node,node.dataset.academyPlace||'Mi dashboard');
 return list;
}
function label([name,,selector]){
 const node=find(selector);
 // Dynamic counts, addresses, and product names never become lesson copy.
 if(!node||!selector.match(/^#btn-dash-|^#dp-store$|^#qo-(toolbar|menu)|^#tab-cat$|^#btn-magic-studio$|^#btn-client-followup$/))return name;
 return textOf(node)||name;
}
const versionOf=g=>{let h=0;for(const ch of JSON.stringify(g))h=(Math.imul(h,31)+ch.charCodeAt(0))|0;return String(h)};
let mounted;
export async function open({id,current,trigger,focus,scope,contextStep}){
 if(mounted||id!==current())return;
 const host=document.createElement('div');
 host.id='pth-academy';
 const root=host.attachShadow({mode:'open'});
 const css=document.createElement('link'),box=document.createElement('dialog');
 css.rel='stylesheet';css.href='/css/academy.css?v=20261222-d1';
 const ready=new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject});
 root.append(css,box);document.body.append(host);mounted=host;
 const $=s=>root.querySelector(s);
 const lifetime=new AbortController(),on=(el,type,fn)=>el.addEventListener(type,fn,{signal:lifetime.signal});
 const storageKey='pth_academy_v1:'+id;
 const active=()=>mounted===host&&id===current();
 let memory={},saved=true;
 try{const parsed=JSON.parse(localStorage.getItem(storageKey));if(parsed?.items&&typeof parsed.items==='object')memory=parsed}catch{saved=false}
 memory.items??={};
 let guides,lesson,index=0,query='',filter='Todas',savedY=0,spot=null,frame;
 const contextual=Number.isInteger(contextStep);
 const tour=tourNavigation(scope||(contextual?'context':''),active);
 const versions=new WeakMap();
 const revision=g=>{
  if(!versions.has(g))versions.set(g,versionOf(g));
  return versions.get(g);
 };
 const state=g=>memory.items[g.id]?.version===revision(g)?memory.items[g.id]:{};
 const done=g=>state(g).done;
 function save(completed=false){
  if(!active()||contextual&&!completed)return;
  memory.items[lesson.id]={version:revision(lesson),index,done:completed||!!done(lesson)};
  if(!lesson.auto)memory.last=completed?'':lesson.id;
  if(completed&&memory.review)delete memory.review[lesson.id];
  persist();
 }
 function persist(){
  if(!active())return;
  try{localStorage.setItem(storageKey,JSON.stringify(memory));saved=true}catch{saved=false}
 }
 function clearSpot(){
  if(!spot)return;
  spot.disconnect?.();spot=null;cancelAnimationFrame(frame);box.classList.remove('spotlight','example');
  tour.restore(active());
 }
 function close(){
  if(mounted!==host)return;
  clearSpot();lifetime.abort();mounted=null;box.close();host.remove();
  if(visible(trigger))trigger.focus({preventScroll:true});
 }
 const ensure=()=>{if(!active()){close();return false}return true};
 on(window,'pagehide',close);
 on(window,'pth:session-changed',close);
 on(window,'storage',e=>{if(!e.key||['pth_session','pth_secure_token'].includes(e.key))close()});
 on(document,'visibilitychange',ensure);
 on(box,'close',close);
 try{
  const [release]=await Promise.all([
   (window.PTHGuide?window.PTHGuide.edition(lifetime.signal):
    fetch('/guias/gestores.json',{cache:'no-cache',signal:lifetime.signal}).then(async r=>{
     if(!r.ok)return null;
     const info=await r.json();
     return /^[a-f0-9]{64}$/.test(info.lessonsSha256)?{version:info.lessonsSha256.slice(0,16),clips:info.clips}:null;
    })).catch(()=>null),ready
  ]);
  const version=release?.version||'20261229-posventa2';
  const clips=release?.clips||{};
  const videoList=g=>videoIds(clips,g.id);
  const recent=g=>{
   const when=Date.parse(release?.changes?.[g.id]?.date);
   return Number.isFinite(when)&&Date.now()-when<30*86400000;
  };
  const aftercareFilm='<button class="video-link" data-action="aftercare-film"><b>▶</b><span>Una venta, mil oportunidades<small>Posventa · Voz y subtítulos · 45 s · 1,5 MB</small></span></button>';
  const videoButton=key=>`<button class="video-link" data-video="${key}"><b>▶</b><span>${clipNames[key]}<small>Vídeo interactivo · ${(clips[key].steps.length*2.4).toFixed(1).replace('.',',')} s · ${Math.ceil(clips[key].bytes/1000)} KB</small></span></button>`;
  if(!ensure())return;
  ({groups,lessons}=await import('./academy-lessons.mjs?v='+version));
  if(!ensure())return;
  box.setAttribute('aria-label','Academia Para Tu Hogar');
  const exit=`<button data-action="exit" class="square" aria-label="Cerrar Academia">${icon('close')}</button>`;
  const back=scope||contextual?`<button class="back" data-action="exit">${icon('back')} Volver</button>`:`<button data-action="home" class="back">${icon('back')} Academia</button>`;
  const status=()=>`<small class="local">${saved?'Progreso guardado en este dispositivo':'El progreso solo se conserva durante esta sesión'}</small>`;
  function screen(html){
   const video=$('video');
   if(video){video.pause();video.removeAttribute('src');video.load()}
   clearSpot();box.innerHTML=html;box.scrollTop=0;
   box.querySelector('h1')?.focus({preventScroll:true});
  }
  let hasPDF=false;
  function download(){
   const slot=$('#download');
   if(!slot||!hasPDF)return;
   const date=release.date.toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
   slot.innerHTML=`<a download="Academia-Para-Tu-Hogar.pdf" href="${esc(release.url)}">${icon('download')} Guardar PDF sin conexión</a>
    <small class="local">${date} · ${Math.ceil(release.bytes/1000)} KB · Todas las guías</small>`;
  }
  const coreGuides=()=>guides.filter(g=>!g.auto);
  const route=()=>pathway(coreGuides()).flatMap(group=>group.items);
  const picks=()=>recommend(coreGuides(),memory,revision);
  const examVersion=()=>versionOf(coreGuides().map(g=>[g.id,revision(g)]));
  const validResult=r=>r?.version===examVersion()&&r.total===coreGuides().length&&
   Number.isInteger(r.hits)&&r.hits>=0&&r.hits<=r.total&&r.score===Math.round(100*r.hits/r.total)&&Number.isFinite(Date.parse(r.date));
  const award=()=>validResult(memory.best)&&memory.best.hits*100>=memory.best.total*passMark?memory.best:null;
  const nameOfAccount=()=>String(window.currentUserData?.nombre||'Gestor').trim().slice(0,90);
  const row=(g,reason)=>`<button class="row" data-guide="${g.id}">${icon(done(g)?'ok':g.icon)}<span>${esc(g.title)}<small>${esc(reason)}</small></span>${icon('next')}</button>`;
  const pathNav=()=>`<div class="learn-nav">
   <button data-action="route">${icon('compass')}Tu primera venta</button>
   <button data-action="picks">${icon('star')}Para ti</button>
   <button data-action="problems">${icon('tools')}Errores frecuentes</button>
   <button data-action="exam">${icon('school')}${award()?'Mi certificado':'Examen final'}</button>
  </div>`;
  let origin='',attempt=null;
  function study(title,kicker,body){
   lesson=null;
   screen(`<header>${back}${exit}</header><article class="study"><small class="eyebrow">${esc(kicker)}</small>
    <h1 tabindex="-1">${esc(title)}</h1>${body}${attempt?'':status()}</article>`);
  }
  function journey(){
   const list=route(),count=list.filter(done).length,next=list.find(g=>!done(g));
   study('Tu primera venta','Ruta para nuevos gestores',`
    <p>Desde tu primer acceso hasta la entrega y el cobro. Al final de cada guía, resuelve la práctica para marcarla como completada.</p>
    <div class="progress"><strong>${count} de ${list.length} guías</strong><progress max="${list.length}" value="${count}"></progress></div>
    ${next?`<button class="primary" data-guide="${next.id}">${count?'Continuar':'Empezar'} · ${esc(next.title)} ${icon('next')}</button>`:
     '<section class="ready"><h2>¡Ruta completada!</h2><p>Ya practicaste el proceso de venta. Para registrar una venta real, sal de la Academia y confirma el pedido con el cliente.</p><button class="primary" data-action="exam">Ir al examen final</button></section>'}
    ${pathway(coreGuides()).map(({title,description,items},i)=>`<section class="stage">
      <h2><b>${i+1}</b>${esc(title)}</h2><p>${esc(description)}</p>
      ${items.map(g=>row(g,done(g)?'Completada':state(g).version?'En curso · Paso '+(state(g).index+1):'Pendiente')).join('')}
    </section>`).join('')}
    <p class="hint">Puedes practicar en cualquier orden. Aquí no se envían pedidos.</p>`);
  }
  function suggestions(){
   const list=picks();
   study('Recomendaciones para ti','Tu plan de práctica',`<p>${list.length?'Según tu avance, los temas actualizados y los errores del último examen.':'Ya completaste todas las guías disponibles y no tienes repasos pendientes.'}</p>
    ${list.map(({guide,reason})=>row(guide,reason)).join('')}
    <div class="controls"><button class="soft" data-action="route">Ver ruta</button><button class="primary" data-action="exam">${award()?'Ver certificado':'Examen final'}</button></div>`);
  }
  function help(){
   const entries=solutions(coreGuides());
   study('Errores frecuentes','Soluciones paso a paso',`
    <label class="search">${icon('search')}<input type="search" maxlength="90" aria-label="Buscar un problema" placeholder="Busca por problema o palabra"></label>
    <p class="hint" role="status"></p><div class="issues"></div>
    <button class="soft" data-action="ask">${icon('help')} Preguntar a la Academia</button>`);
   const filterIssues=()=>{
    const terms=plain($('.search input').value).split(/\s+/).filter(Boolean);
    const matches=entries.filter(([id,,q,a])=>terms.every(word=>plain(id+' '+q+' '+a).includes(word)));
    $('.study [role=status]').textContent=matches.length===1?'1 solución disponible':matches.length?matches.length+' soluciones disponibles':'Sin coincidencias. Prueba otra palabra o consulta al asistente.';
    $('.issues').innerHTML=matches.map(([id,i,q,a])=>`<details ${matches.length===1?'open':''}><summary>${esc(q)}</summary><p>${esc(a)}</p>
      <button class="soft" data-guide="${id}" data-jump="${i}">${icon('target')} Mostrar el paso</button></details>`).join('');
   };
   $('.search input').oninput=filterIssues;filterIssues();
  }
  function exam(){
   const n=coreGuides().length,best=award(),last=validResult(memory.exam)?memory.exam:null;
   const errors=coreGuides().filter(g=>memory.review?.[g.id]===revision(g));
   study('Examen final','Academia Para Tu Hogar',`
    ${last?`<section class="ready"><small>Último intento</small><h2>${last.score} % · ${last.hits*100>=passMark*n?'Aprobado':'Sigue practicando'}</h2><p>${last.hits} aciertos de ${n} preguntas.</p></section>`:''}
    ${best?`<button class="award" data-action="certificate">${icon('school')}<span>Ver mi certificado<small>Mejor resultado · ${best.score} %</small></span>${icon('next')}</button>`:''}
    <p>Una pregunta por cada guía de tu cuenta. Necesitas ${Math.ceil(n*passMark/100)} aciertos de ${n} para aprobar (${passMark} %). Puedes repetir el examen y conservarás tu mejor nota.</p>
    <button class="primary" data-action="start-exam">${last?'Repetir examen':'Comenzar examen'} ${icon('next')}</button>
    <p class="hint">Completa el intento sin cerrar la Academia. Solo guardamos el resultado y los temas para repasar en este dispositivo.</p>
    ${errors.length?`<section class="stage"><h2>Temas para repasar</h2>${errors.map(g=>row(g,g.quiz[3])).join('')}</section>`:''}`);
  }
  function question(){
   const {questions,answers}=attempt;
   const i=answers.length,{guide,options}=questions[i],n=questions.length;
   study(guide.quiz[0],'Examen final · Pregunta '+(i+1)+' de '+n,`
    <progress aria-label="Preguntas respondidas" max="${n}" value="${i}"></progress>
    <p>Selecciona una respuesta.</p>
    ${options.map((s,j)=>`<button class="answer" aria-pressed="false" data-choice="${j}"><b>${j?'B':'A'}</b>${esc(s)}</button>`).join('')}
    <div class="controls"><button class="soft" data-action="quit-exam">Salir del examen</button>
    <button class="primary" disabled data-action="confirm-choice">${i+1===n?'Ver resultado':'Siguiente'} ${icon('next')}</button></div>`);
  }
  function submitAttempt(){
   const {questions,answers}=attempt;
   const {hits,total,score,passed,missed}=grade(questions,answers);
   const result={hits,total,score,date:new Date().toISOString(),version:examVersion()};
   memory.exam=result;
   if(passed&&(!award()||memory.best.hits<hits))memory.best=result;
   memory.review=Object.fromEntries(questions.filter(q=>missed.includes(q.guide.id)).map(({guide})=>[guide.id,revision(guide)]));
   attempt=null;persist();exam();
  }
  async function showCertificate(){
   const best=award();
   if(!best)return exam();
   const name=nameOfAccount();
   study('Certificado de formación','Examen aprobado',`<p>${esc(name)} · ${best.score} % · ${best.hits} aciertos de ${best.total}</p>
    <div class="diploma"></div><p class="hint">Certificado interno generado en tu dispositivo. Guarda una copia para conservarla cuando cambie el temario.</p>
    <button class="primary" data-action="save-certificate" disabled>${icon('download')} Descargar PDF</button>
    <p role="status"></p><button class="soft" data-action="exam">Volver al examen</button>`);
   const holder=$('.diploma'),note=$('.study [role=status]'),button=$('[data-action=save-certificate]');
   try{
    const {certificate,certificatePDF}=await import('./academy-certificate.mjs?v=20261222-d1');
    if(!active()||!holder.isConnected)return;
    const sheet=certificate(name,best);
    sheet.setAttribute('aria-label','Certificado de '+name+', '+best.score+' por ciento');
    holder.append(sheet);
    const file=await certificatePDF(sheet);
    if(!active()||!holder.isConnected)return;
    button.disabled=false;
    button.onclick=()=>{if(ensure()&&award())downloadFile(file,'Certificado-Para-Tu-Hogar.pdf')};
   }catch{note.textContent='No se pudo generar el certificado. Vuelve al examen y abre tu certificado de nuevo.'}
  }
  const learningPages={route:journey,picks:suggestions,problems:help,exam};
  function learningPage(action){
   if(!origin)savedY=box.scrollTop;
   origin=action;
   learningPages[action]();
  }
  function downloadFile(file,filename){
   const a=document.createElement('a');a.download=filename;a.href=URL.createObjectURL(file);
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function home(){
   origin='';attempt=null;
   guides=scope?lessons.filter(g=>g.id===scope):availableGuides();lesson=null;
   const core=guides.filter(g=>!g.auto),n=core.filter(done).length;
   const pick=picks()[0],next=pick?.guide||core[0];
   const resume=!done(next)&&memory.last===next.id&&Number.isInteger(state(next).index);
   screen(`<header><h1 tabindex="-1">${icon('school')} Academia <span>Para Tu Hogar</span></h1>${exit}</header>
    <div class="content">
     <label class="search">${icon('search')}<input type="search" maxlength="90" placeholder="Busca una tarea o una herramienta" aria-label="Buscar en la Academia" value="${esc(query)}"></label>
     <div class="actions"><button data-action="ask">${icon('help')} Preguntar</button><button data-action="progress">${icon('ok')} Mi progreso</button></div>
     <section class="hero" ${query?'hidden':''}>
      <div class="hero-copy"><small>${esc(pick?.reason||'Recorrido completo')}</small>
       <h2>${pick?esc(next.title):award()?'Tu certificado de formación':'Examen final'}</h2>
       <button class="primary" ${pick?`data-guide="${next.id}"`:`data-action="${award()?'certificate':'exam'}"`}>${!pick&&award()?'Ver certificado':done(next)&&pick?'Repasar':resume?'Continuar':'Empezar'} ${icon('next')}</button>
      </div>
      <div class="art" aria-hidden="true"><div class="phone"><div>${icon('shop')} Mi tienda</div><i></i><b></b><b></b></div><div class="stamp">${icon('ok')}</div></div>
     </section>
     <div class="progress"><strong>${n} de ${core.length} guías</strong><progress max="${core.length}" value="${n}"></progress><b>${Math.round(100*n/core.length)} %</b></div>
     ${pathNav()}
     <nav aria-label="Temas">${['Todas','Novedades','Vídeos',...groups,...(guides.some(g=>g.auto)?['Accesos']:[]),'Completadas'].map(k=>`<button data-filter="${k}" aria-pressed="${k===filter}">${k}</button>`).join('')}</nav>
     <div id="results" role="status"></div><div id="guides"></div>
     <footer><span id="download"></span>${status()}</footer>
    </div>`);
   renderList();download();
   $('input').oninput=e=>{query=e.target.value;renderList()};
   box.scrollTop=savedY;
  }
  function renderList(){
   const words=plain(query).split(/\s+/).filter(Boolean);
   const items=guides.filter(g=>{
    if(filter==='Vídeos'&&!videoList(g).length)return false;
    if(filter==='Novedades'&&!recent(g))return false;
    if(!['Todas','Vídeos','Novedades'].includes(filter)&&(filter==='Completadas'?(g.auto||!done(g)):filter!==g.group))return false;
    const body=plain([g.title,g.keywords,g.group,...videoList(g).map(k=>clipNames[k]),...g.steps.flatMap(s=>[s[0],label(s),s[1]])].join(' '));
    return words.every(w=>body.includes(w));
   });
   $('.hero').hidden=!!words.length||filter!=='Todas';
   $('.learn-nav').hidden=!!words.length;
   $('#results').textContent=items.length?(items.length===1?'1 resultado':items.length+' resultados'):'';
   const showFilm=!scope&&guides.some(g=>g.id==='seguimiento')&&
    words.every(w=>plain('una venta mil oportunidades posventa whatsapp testimonio qr recomendaciones').includes(w));
   if(filter==='Vídeos'&&(items.length||showFilm)){
    const ids=items.flatMap(videoList);
    $('#results').textContent=(ids.length+Number(showFilm))+' vídeos · Solo se descargan al abrirlos';
    $('#guides').innerHTML=(showFilm?aftercareFilm:'')+ids.map(videoButton).join('');return;
   }
   if(filter==='Novedades'){
    items.sort((a,b)=>Date.parse(release.changes[b.id].date)-Date.parse(release.changes[a.id].date));
    $('#results').textContent='Vídeo destacado y guías de los últimos 30 días';
   }
   const featured=showFilm&&(filter==='Novedades'||filter==='Todas'&&words.length);
   if(featured&&filter==='Todas')$('#results').textContent=items.length+1+' resultados';
   $('#guides').innerHTML=(featured?aftercareFilm:'')+items.map(g=>{
    const info=g.auto?'Acceso rápido':done(g)?'Completada':memory.items[g.id]&&!state(g).version?'Actualizada':state(g).version?'En curso':g.steps.length+' pasos';
    return `<button class="row" data-guide="${g.id}" data-color="${groups.indexOf(g.group)}">
     <i>${icon(g.icon)}</i><span>${esc(g.title)}<small>${esc(g.group)} · ${info}${videoList(g).length?' · ▶ Vídeo':''}${filter==='Novedades'?' · '+new Date(release.changes[g.id].date).toLocaleDateString('es',{timeZone:'UTC'}):''}</small></span>${icon(done(g)?'ok':'next')}</button>`;
   }).join('')||`<section class="empty"><h2>${filter==='Completadas'?'Aún no hay guías completadas':'Sin coincidencias'}</h2>
     <p>Prueba con «pedido», «cobro» o «enlace».</p><button class="soft" data-action="reset">Ver todos los temas</button></section>`;
  }
  function lessonBack(){
   const place={route:'Tu primera venta',problems:'Errores frecuentes',exam:'Examen final',picks:'Para ti'}[origin];
   return place?`<button class="back" data-action="${origin}">${icon('back')} ${place}</button>`:back;
  }
  function showStep(){
   const steps=lesson.steps,s=steps[index],last=index===steps.length-1;
   const canSee=tour.nodeFor(lesson,index);
   screen(`<header>${lessonBack()}${exit}</header><article>
    <small class="eyebrow">${esc(lesson.group)} · Paso ${index+1} de ${steps.length}</small><h1 tabindex="-1">${esc(lesson.title)}</h1>
    <div class="steps">${steps.map((t,i)=>`<button aria-label="Paso ${i+1}. ${esc(label(t))}" aria-current="${i===index?'step':'false'}" data-step="${i}">${i+1}</button>`).join('')}</div>
    <section class="exercise"><i>${icon(lesson.icon)}</i><h2>${esc(label(s))}</h2><p>${esc(s[1])}</p>
    <button class="soft" data-action="show">${icon('target')} ${canSee?'Ver en mi pantalla':'Ver paso a paso'}</button></section>
    <div class="controls"><button data-action="prev" class="soft" ${index===0?'disabled':''}>Anterior</button>
    <button class="primary" data-action="next">${last?(lesson.auto?'Terminar':'Practicar'):'Siguiente'} ${icon('next')}</button></div>
    ${lesson.id==='seguimiento'?aftercareFilm:''}
    ${videoList(lesson).map(videoButton).join('')}
    <p class="hint">Práctica sin envíos. Tu carrito y tus pedidos se mantienen intactos.</p>
    <details><summary>Ver todos los pasos</summary><ol>${steps.map((t,i)=>`<li><button data-step="${i}">${esc(label(t))}</button>${esc(t[1])}</li>`).join('')}</ol></details>
    ${status()}</article>`);
   save();
  }
  async function spotlight(){
   cancelAnimationFrame(frame);
   spot?.disconnect?.();
   const marker=spot={};
   const alive=()=>spot===marker&&active();
   const step=lesson.steps[index];
   box.classList.add('spotlight');
   box.innerHTML=`<div class="preparing" role="status">Buscando el control… ${exit}</div>`;
   const controls=`<div class="controls"><button class="soft" data-action="return">Guía</button>
    ${index?'<button class="soft" data-action="prev">Anterior</button>':''}
    <button class="primary" data-action="next">${index===lesson.steps.length-1?(lesson.auto?'Terminar':'Practicar'):'Siguiente'} ${icon('next')}</button></div>`;
   const labelStep=`<small>Paso ${index+1} de ${lesson.steps.length}</small>`;
   function example(){
    if(!alive())return;
    const {place,rows}=preview(lesson,index);
    marker.disconnect?.();marker.reposition=null;
    box.classList.add('example');
    box.innerHTML=`<section class="tip"><div>${labelStep}${exit}</div>
     <h1 tabindex="-1">${esc(step[0])}</h1>
     <div class="demo"><small>Demostración · ${esc(place)}</small>
      ${rows.map((r,i)=>i===1?`<button class="target" data-action="next">${icon('target')}${esc(r)}</button>`:`<span>${esc(r)}</span>`).join('')}
     </div><p>${esc(step[1])}</p><small>Practica tocando la zona amarilla. Los datos son de ejemplo.</small>
     ${lesson.id==='seguimiento'?aftercareFilm:''}
     ${videoList(lesson).map(videoButton).join('')}${controls}</section>`;
    box.scrollTop=0;$('h1').focus({preventScroll:true});
   }
   let node;
   try{node=await tour.locate(lesson,index,alive)}catch{node=null}
   if(!alive())return;
   box.classList.remove('example');
   if(!node)return example();
   const area=node.id==='commission-overview';
   box.innerHTML=`<button type="button" class="ring" data-action="next" aria-label="Continuar la práctica en ${esc(step[0])}">${icon('target')}</button>
    <section class="tip"><div>${labelStep}${exit}</div>
    <h1 tabindex="-1">${esc(label(step))}</h1><p>${esc(step[1])}</p>
    <small>${node.disabled?'Ahora está desactivado. Puedes seguir practicando.':'Toca el área marcada para avanzar sin realizar la acción.'}</small>${controls}</section>`;
   const tip=$('.tip'),ring=$('.ring');
   $('h1').focus({preventScroll:true});
   node.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   let last='';
   function position(){
    if(!alive()||!ring.isConnected)return;
    if(!node.isConnected||!node.getClientRects().length)return example();
    const r=node.getBoundingClientRect(),w=box.clientWidth,h=box.clientHeight;
    const x=Math.max(4,r.left-4),y=Math.max(4,r.top-4),right=Math.min(w-4,r.right+4),bottom=Math.min(h-4,r.bottom+4);
    const sig=[x,y,right,bottom,w,h,tip.offsetHeight].join();
    if(sig!==last){
     if(right<=x||bottom<=y)return example();
     last=sig;
     Object.assign(ring.style,{left:x+'px',top:y+'px',width:(right-x)+'px',height:(bottom-y)+'px'});
     const above=y-20,below=h-bottom-20,left=x-20,rightRoom=w-right-20;
     const side=Math.max(above,below)<240&&Math.max(left,rightRoom)>390;
     tip.classList.toggle('compact',!side&&Math.max(above,below)<310);
     tip.style.maxHeight=(side?h-20:Math.max(above,below,104))+'px';
     tip.style.left=(side?(left>rightRoom?x-tip.offsetWidth-10:right+10):Math.max(9,Math.min(w-tip.offsetWidth-9,(x+right-tip.offsetWidth)/2)))+'px';
     tip.style.top=(side?Math.max(10,(h-tip.offsetHeight)/2):below>=above?bottom+10:Math.max(8,y-tip.offsetHeight-10))+'px';
     if(!side&&Math.max(above,below)<108)return example();
     if(area)ring.setAttribute('aria-label','Disponible, Liquidado y Potencial. Continuar la práctica');
    }
   }
   marker.reposition=position;
   const observer=new ResizeObserver(position);
   observer.observe(node);
   marker.disconnect=()=>observer.disconnect();
   position();frame=requestAnimationFrame(position);
  }
  on(window,'resize',()=>spot?.reposition?.());
  on(window,'scroll',()=>spot?.reposition?.());
  on(window,'keydown',e=>{
   if(!spot||e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();$(e.key==='ArrowRight'?'.tip [data-action=next]':'[data-action=prev]')?.click();
   }
  });
  // This simulation has no checkout, customer, messaging or cart dependencies.
  let units=1;
  function orderPractice(review=false){
   const total=units*55;
   screen(`<header>${lessonBack()}${exit}</header><article>
    <small class="eyebrow">Simulación · Precios de ejemplo</small>
    <h1 tabindex="-1">${review?'Revisa el total':'Prepara dos ventiladores'}</h1>
    <p>${review?'La entrega cuesta 8 USD. Elige el importe que le confirmarías al cliente.':'Un cliente quiere dos unidades del mismo modelo. Ajusta la cantidad y abre el pedido.'}</p>
    <section class="sample">
     <img src="/img_productos/optimized/252f738fdaf6e5ef-360.webp" alt="" width="83" height="88">
     <div><strong>Ventilador</strong><small>55 USD por unidad</small>
      ${review?`<b>${units} unidades · ${total} USD</b>`:`<div class="quantity">
       <button aria-label="Quitar una unidad" data-action="minus" class="square" ${units===1?'disabled':''}>−</button>
       <output>${units}</output>
       <button aria-label="Añadir una unidad" data-action="plus" class="square" ${units===4?'disabled':''}>+</button></div>`}
     </div>
    </section>
    ${review?`<button class="answer" data-action="subtotal"><b>A</b>${total} USD</button>
      <button class="answer" data-action="check"><b>B</b>${total+8} USD</button>`:
     `<div class="controls"><strong>${total} USD</strong><button class="primary" data-action="review">Ver pedido ${icon('next')}</button></div>`}
    <p role="status"></p>
    <button class="soft" data-action="${review?'edit':'return'}">${review?'Cambiar cantidad':'Repasar los pasos'}</button>
    <p class="hint">Solo es una práctica. No se enviará ningún pedido.</p></article>`);
  }
  function quiz(){
   const [question,yes,no]=lesson.quiz;
   const answers=[yes,no];if(lesson.id.length%2)answers.reverse();
   screen(`<header>${lessonBack()}${exit}</header><article>
    <small class="eyebrow">Practica · ${esc(lesson.title)}</small><h1 tabindex="-1">${esc(question)}</h1>
    <p>Elige una respuesta para terminar la guía.</p>
    ${answers.map((answer,i)=>`<button class="answer" data-answer="${answer===yes?'yes':'no'}"><b>${i?'B':'A'}</b>${esc(answer)}</button>`).join('')}
    <p role="status"></p><button class="soft" data-action="return">Repasar el paso anterior</button></article>`);
  }
  function complete(){
   save(true);
   const path=origin==='route',next=contextual?null:path?route().find(g=>!done(g)):picks().find(item=>item.guide!==lesson)?.guide;
   screen(`<header>${lessonBack()}${exit}</header><article>
    <div class="success">${icon('ok')}</div><h1 tabindex="-1">Guía completada</h1>
    <p>${esc(lesson.quiz[3])}</p>
    ${path&&!next?'<button class="primary" data-action="route">Terminar mi ruta</button>':''}
    ${next?`<button class="answer" data-guide="${next.id}">${icon(next.icon)}<span><small>Siguiente guía</small>${esc(next.title)}</span>${icon('next')}</button>`:''}
    <div class="controls"><button class="soft" data-action="repeat">Repetir</button><button class="primary" data-action="home">${scope||contextual?'Volver':'Ver mi progreso'}</button></div>${status()}</article>`);
  }
  function ask(){
   screen(`<header>${back}${exit}</header><article>
    <small class="eyebrow">Asistente de la Academia</small><h1 tabindex="-1">¿Qué necesitas hacer?</h1>
    <p>Te ayudo a encontrar el paso en las guías de tu cuenta. Tu pregunta se queda en este dispositivo.</p>
    <form class="question"><input aria-label="Pregunta" required maxlength="160" autocomplete="off" placeholder="¿Cómo cobro mi comisión?"><button class="primary">Buscar</button></form>
    <div class="suggest">${['¿Cómo comparto mi tienda?','¿Cómo evito duplicar un pedido?','¿Cómo cobro mis comisiones?'].map(t=>`<button class="soft" data-suggest>${t}</button>`).join('')}</div>
    <div id="response" role="status"></div></article>`);
   const form=$('form');
   form.onsubmit=e=>{
    e.preventDefault();if(!ensure())return;
    const match=answer(form.querySelector('input').value,guides);
    if(!match){$('#response').textContent='No encontré una respuesta entre tus guías. Prueba con «pedido», «tienda» o «precio».';return}
    const {guide:g,index:i}=match,s=g.steps[i];
    $('#response').innerHTML=`<section class="exercise"><small>${esc(g.title)} · Paso ${i+1}</small><h2>${esc(label(s))}</h2><p>${esc(s[1])}</p><button class="soft" data-guide="${g.id}" data-jump="${i}">${icon('target')} Ver este paso</button></section>`;
   };
  }
  function progress(){
   const standard=guides.filter(g=>!g.auto),n=standard.filter(done).length;
   const name=window.currentUserData?.nombre||'Gestor';
   screen(`<header>${back}${exit}</header><article>
    <small class="eyebrow">Mi progreso</small><h1 tabindex="-1">${n} de ${standard.length} guías completadas</h1>
    ${status()}${pathNav()}<p>Si quieres compartir tu avance con Administración, descarga el informe y entrégalo por el canal que prefieras.</p>
    <details open><summary>Qué contiene el informe</summary><p>Tu nombre (${esc(name)}), la fecha y las guías completadas y pendientes. No se envía automáticamente.</p></details>
    <button class="primary" data-action="export">${icon('download')} Descargar informe</button>
    <section>${standard.map(g=>`<button class="row" data-guide="${g.id}">${icon(done(g)?'ok':g.icon)}<span>${esc(g.title)}<small>${done(g)?'Completada':'Pendiente'}</small></span></button>`).join('')}</section></article>`);
  }
  on(box,'click',e=>{
   if(!ensure())return;
   const b=e.target.closest('button');
   if(!b)return;
   const {filter:topic,guide,step,answer,action}=b.dataset;
   if(Object.hasOwn(learningPages,action))return learningPage(action);
   if(action==='start-exam'){
    origin='exam';attempt={questions:examQuestions(coreGuides()),answers:[]};return question();
   }
   if(action==='quit-exam'){attempt=null;return exam()}
   if(b.dataset.choice!==undefined&&attempt){
    for(const opt of root.querySelectorAll('[data-choice]'))opt.setAttribute('aria-pressed',String(opt===b));
    $('[data-action=confirm-choice]').disabled=false;return;
   }
   if(action==='confirm-choice'&&attempt){
    const picked=$('[data-choice][aria-pressed=true]');
    if(!picked)return;
    attempt.answers.push(Number(picked.dataset.choice));
    return attempt.answers.length===attempt.questions.length?submitAttempt():question();
   }
   if(action==='certificate'){origin='exam';return showCertificate()}
   if(action==='aftercare-film'){
    import('./aftercare-intro.mjs').then(({watch})=>{
     if(ensure()&&b.isConnected)watch(lifetime.signal);
    }).catch(()=>{if(b.isConnected)b.textContent='Reintentar vídeo de Posventa'});
    return;
   }
   if(action==='ask')return ask();
   if(action==='progress')return progress();
   if(action==='export'){
    const file=reportFile(guides.filter(g=>!g.auto),done,window.currentUserData?.nombre);
    return downloadFile(file,'Mi-progreso-Academia.json');
   }
   if(b.hasAttribute('data-suggest')){
    $('form input').value=b.textContent;$('form').requestSubmit();return;
   }
   if(b.dataset.video){
    const key=b.dataset.video;
    const g=guides.find(g=>videoList(g).includes(key));
    if(!g)return;
    if(lesson!==g){savedY=box.scrollTop;lesson=g;index=0}
    showVideo({box,screen,exit,clip:clips[key],key});return;
   }
   if(topic){
    filter=topic;
    for(const btn of root.querySelectorAll('[data-filter]'))btn.setAttribute('aria-pressed',String(btn===b));
    renderList();return;
   }
   if(guide){
    if(!lesson&&!origin)savedY=box.scrollTop;
    if(b.closest('.hero')&&route().some(g=>g.id===guide)&&!memory.review?.[guide])origin='route';
    lesson=guides.find(g=>g.id===guide);if(!lesson)return;
    const cached=state(lesson);
    index=!cached.done&&Number.isInteger(cached.index)&&lesson.steps[cached.index]?cached.index:0;
    if(b.dataset.jump!==undefined){index=Number(b.dataset.jump);save();return spotlight()}
    return showStep();
   }
   if(step!==undefined){index=Number(step);return showStep()}
   if(answer==='yes')return complete();
   if(answer==='no'){
    b.setAttribute('aria-invalid','true');$('article [role=status]').textContent=lesson.quiz[3]+' Inténtalo otra vez.';return;
   }
   if(action==='minus'||action==='plus'){
    units+=action==='plus'?1:-1;orderPractice();
    const focus=$(b.disabled?'[data-action=review]':'[data-action='+action+']');
    (focus.disabled?$('[data-action=review]'):focus).focus({preventScroll:true});return;
   }
   if(action==='review'){
    if(units===2)return orderPractice(true);
    $('article [role=status]').textContent='El cliente pidió dos unidades. Ajusta la cantidad con + o −.';return;
   }
   if(action==='edit')return orderPractice();
   if(action==='subtotal'){
    $('article [role=status]').textContent='Falta la entrega. Suma los 8 USD al importe de los dos ventiladores.';return;
   }
   if(action==='check')return quiz();
   if(action==='exit')return close();
   if(action==='reset'){filter='Todas';query='';savedY=0;return home()}
   if(action==='home')return scope||contextual?close():home();
   if(action==='show')return spotlight();
   if(action==='return')return showStep();
   if(action==='repeat'){index=0;return showStep()}
   if(action==='prev'&&index>0){index--;if(spot){save();return spotlight()}return showStep()}
   if(action==='next'){
    if(spot&&!$('.tip'))return;
    const touring=!!spot;
    if(index===lesson.steps.length-1){
     if(lesson.id==='pedido'){units=1;return orderPractice()}
     if(lesson.auto){save(true);return home()}
     return quiz();
    }
    index++;
    if(touring){save();return spotlight()}
    return showStep();
   }
  });
  on(box,'cancel',e=>{e.preventDefault();if(spot)showStep();else close()});
  home();
  if(focus==='route'&&!scope)learningPage('route');
  else if(focus){
   lesson=guides.find(g=>g.id===focus);
   if(lesson){index=contextual&&lesson.steps[contextStep]?contextStep:0;showStep()}
   else if(contextual)return close();
  }
  box.showModal();$('h1').focus({preventScroll:true});
  window.PTHGuide?.available(release,lifetime.signal).then(ok=>{
   if(ok&&active()){hasPDF=true;download()}
  }).catch(()=>{});
 }catch(error){close();throw error}
}
