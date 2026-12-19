// Loaded only for a manual paste. No storage, analytics or remote text processing.
(function(root){
'use strict';
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim();
const clean=s=>s.replace(/^[\s,;:•.–—-]+|[\s,;:•.–—-]+$/gu,'').replace(/\s+/g,' ').trim();
const title=s=>s===s.toUpperCase()||s===s.toLowerCase()?s.toLowerCase().replace(/(^|[ \-'])\p{L}/gu,c=>c.toUpperCase()).replace(/ (De|Del|La|Los|Las|Y) /g,c=>c.toLowerCase()):s;
function readMessage(text,areas={}){
 const sets={nombre:[],tel:[],ci:[],dir:[],houseNumber:[],municipio:[],localidad:[]};
 const add=(k,v)=>{if(v&&!sets[k].some(x=>fold(x)===fold(v)))sets[k].push(v)};
 const labels=/(?:^|[\s,;|])(?:mi\s+)?((?:nombre(?: y apellidos?)?|cliente|recibe|a nombre de|me llamo|soy|nom|direcci[oó]n(?: exacta)?|dir|domicilio|vivo en|entregar? en|tel[eé]fonos?|telf?|cel(?:ular)?|m[oó]vil|whats?app|contacto|llamar al|c\.?i\.?|carn[eé]t?(?: de identidad)?|identidad|municipio|reparto|localidad|rpto|n[uú]mero de casa|no\.? de casa|nro de casa|casa no\.?))(?=\s*[:=–—-]|\s+|$)\s*[:=–—-]?\s*/gimu;
 const address=/^(?:calle|av(?:e|enida)?|[1-9]\d?(?:ra|da|ta|ma|na|va)?\s+avenida|entre|esq(?:uina)?|edif(?:icio)?|ap(?:to?|artamento)|carretera|camino|altos|bajos|piso|finca|km|bloque|manzana|pasaje|calzada|bulevar|escalera|casa|pto|apto|e\/|frente a|referencia|interior)(?=[. :\d]|$)|^#/i;
 const housing=/(?:^|[\s,])(?:#|n[.º°]*[oúu]?\.?(?:mero)?(?=\s*\d)|nro\.?|n[úu]m\.?|casa(?:\s*(?:#|no\.?))?)\s*:?\s*(\d+[a-z]?(?:[-/]\w+)?|s\s*\/\s*n)(?![\da-z])/i;
 const areaKeys=Object.keys(areas), localityKeys=[...new Set(Object.values(areas).flat())].sort((a,b)=>b.length-a.length);
 const known=(s,list)=>list.find(x=>fold(x)===fold(s));
 function area(s,k){
   let v=clean(s.replace(/^(?:del? |el |la )(?=vedado|playa|cerro|miramar)/i,''));
   const loc=known(v,localityKeys),mun=known(v,areaKeys);
   if(k==='municipio'&&v){add(k,mun||title(v));return true}
   if(k==='localidad'&&v){add(k,loc||title(v));return true}
   if(mun||loc){add(mun?'municipio':'localidad',mun||loc);return true}
   return false;
 }
 let block='',prev='',addr=[],explicit=[],guessed=[],uncertain=false;
 function storeAddress(){if(addr.length){add('dir',addr.join(', '));addr=[]}}
 const raw=String(text).slice(0,6000).replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,'').replace(/\r\n?/g,'\n')
   .replace(/^\s*\[[^\]\n]{1,48}\]\s*[^:\n]{1,64}:\s*/gm,'')
   .replace(/^[ \t]*\d{1,2}[./-]\d{1,2}[./-]\d{2,4},? +\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?\s*m\.?)?\s*[-–]\s*[^:\n]{1,64}:\s*/gim,'')
   .replace(/[*_~]|[\p{Extended_Pictographic}\ufe0f]/gu,' ').replace(/[ \t\u00a0]+/g,' ')
   .replace(/([a-záéíóú])\s*\/\s*(?=[a-záéíóú]{3,}\s*:)/gi,'$1, ')
   .replace(/\b(?:hola|buenos días|buenas tardes|buenas noches|buenas|estos son mis datos|mis datos|muchas gracias|gracias|por favor|reenviado)\b[ ,:!.]*/gi,' ')
   .replace(labels,(_,name)=>'\n|'+fold(name)+'|');
 for (const piece of raw.split(/\n|;/)){
   let row=clean(piece);
   if(!row)continue;
   const tag=row.match(/^\|([^|]*)\|/);
   const lab=tag?.[1]||'';
   if(tag)row=clean(row.slice(tag[0].length).replace(/^es\s+(?:el\s+)?/i,''));
   let k=lab?(/^(nom|cliente|recibe|a nombre|me llamo|soy)/.test(lab)?'nombre':/^(dir|dom|vivo|entrega)/.test(lab)?'dir':/^(c ?i$|carne|identidad)/.test(lab)?'ci':/^mun/.test(lab)?'municipio':/^(reparto|loc|rpto)/.test(lab)?'localidad':/casa/.test(lab)?'houseNumber':'tel'):block;
   block=row?'':k;
   if(!row)continue;
   if(k==='ci')row=row.replace(/^(?:\d[ .-]*){10}\d(?!\d)/,m=>{add('ci',m.replace(/\D/g,''));return ' '});
   row=row.replace(/(?<![\d+])\b(?:\d{11}|\d{6}[ .-]\d{5}|\d{6}[ .-]\d{3}[ .-]\d{2})\b/g,m=>{add('ci',m.replace(/\D/g,''));return ' '});
   const addPhone=m=>{const digits=m.replace(/\D/g,'');add('tel',digits.length===10&&digits.startsWith('53')?digits.slice(2):digits);return ' '};
   if(k!=='ci'||sets.ci.length)
     row=row.replace(/(?<![\d+])(?:(?:\(\+?53\)|\+?53)[ .-]*)?(?:[2567]\d{7}|[2567]\d{3}[ .-]\d{4}|[2567]\d{3}[ .-]\d{2}[ .-]\d{2}|[2567]\d[ .-]\d{2}[ .-]\d{2}[ .-]\d{2}|[2567][ .-]\d{3}[ .-]\d{2}[ .-]\d{2}|[2567]\d{2}[ .-]\d{2}[ .-]\d{3}|[2567]\d{2}[ .-]\d{3}[ .-]\d{2}|[2567][ .-]\d{3}[ .-]\d{4})(?!\d)/g,addPhone);
   row=clean(row);
   if(!row)continue;
   if(k==='tel'&&/^\d{8}$/.test(row)){addPhone(row);continue}
   if(k==='houseNumber'&&/^(?:\d+\w*(?:[-/]\w+)?|s\/n)$/i.test(row)){add(k,row.toUpperCase());continue}
   if(k==='dir')storeAddress();
   const parts=row.split(/[,|\n]+|\.\s+(?=(?:apto?\.?|apartamento|edificio|piso|altos|bajos)\s)/i);
   for(let i=0;i<parts.length;i++){
     let v=clean(parts[i]);if(!v)continue;
     let type=i===0?k:'';
     if(['municipio','localidad'].includes(type)&&area(v,type))continue;
     if(!type&&area(v))continue;
     if(!type&&/^la habana$/i.test(v))continue;
     const h=v.match(housing)||v.match(/(?:^|\s)(s\/n)\b/i);
     if(h){add('houseNumber',h[1].toUpperCase().replace(/\s/g,''));v=clean(v.replace(h[0],' '))}
     if(!v)continue;
     const cut=v.search(/\s+(?:calle|avenida|ave\.?|av\.?|calzada|carretera|pasaje|edif\.?|edificio)\s+/i);
     if(cut>0&&!address.test(v)&&type!=='dir'){parts.splice(i+1,0,v.slice(cut));v=clean(v.slice(0,cut))}
     if(type==='dir'||address.test(v)||h||(!type&&prev==='dir'&&/^(?:\d+|[a-z]\s+y\s+|esquina|cerca |detr[aá]s |al lado )/i.test(v))){
       if(/^(calle|avenida|calzada|carretera|ave?\.?)(?=\s)/i.test(v)&&addr.length&&prev==='dir'&&!/^entre| e\//i.test(addr.at(-1)))storeAddress();
       addr.push(v);prev='dir';continue
     }
     if(type&&type!=='nombre')continue;
     if(type==='nombre'&&/^de\s/i.test(v)){area(v.replace(/^de\s/i,'').split(/\s+y\s+/i)[0]);continue}
     v=clean(v.split(/\s+(?:y )?(?:me interesa|quisiera|quiero|necesito|vivo en|mi (?:tel|móvil)|mis datos)\b/i)[0]);
     if(/^(?:otro|tambi[eé]n|alternativo|o|y|el m[ií]o|el de |mi |quiero |necesito |llamar|para |es |ok|el pedido|puedes|mandame|me interesa|escribir|entrega|precio)/i.test(v))continue;
     if(/^[\p{L}][\p{L} .'’\-]{1,74}$/u.test(v)&&v.split(/\s+/).length<=7){
       if(type==='nombre')explicit.push(title(v));else if(/\s/.test(v))guessed.push(title(v));
     }
     prev=type;
   }
 }
 storeAddress();
 (explicit.length?explicit:guessed).forEach(n=>add('nombre',n));
 if(sets.localidad.length===1&&!sets.municipio.length){
   const possible=areaKeys.filter(a=>areas[a].includes(sets.localidad[0]));if(possible.length===1)add('municipio',possible[0])
 }
 if(sets.localidad.length===1&&sets.municipio.length===1&&!areas[sets.municipio[0]]?.includes(sets.localidad[0]))uncertain=true;
 const mixed=sets.nombre.length>1||sets.ci.length>1||sets.dir.length>1||sets.houseNumber.length>1||sets.municipio.length>1||sets.localidad.length>1;
 const values=Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,v.length===1?v[0]:'']));
 return {values,phones:sets.tel,uncertain,mixed};
}

if(typeof module==='object' && module.exports){module.exports=readMessage;return;}

const labels={nombre:'Nombre y apellidos',tel:'Teléfono',ci:'Carnet de identidad',dir:'Dirección',houseNumber:'N.º de casa',municipio:'Municipio',localidad:'Reparto'};
const field=k=>document.getElementById('check-'+k);
const form=document.getElementById('checkout-form');
const read=()=>Object.fromEntries(Object.keys(labels).map(k=>[k,field(k).value]));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const option=(v,s)=>`<option value="${esc(v)}" ${v===s?'selected':''}>${esc(v)}</option>`;
const style=document.createElement('style');
style.textContent=`
#pth-paste{margin:auto;width:min(100%,480px);max-width:100%;max-height:93dvh;border:none;border-radius:22px;background:white;color:#122c4d;padding:0;overscroll-behavior:contain;font:600 14px/1.45 Manrope,system-ui,sans-serif}
#pth-paste::backdrop{background:#051e3c9c}
#pth-paste header,#pth-paste footer,#pth-paste .pp-flex,.pp-notice{display:flex;align-items:center;justify-content:space-between;gap:9px}
#pth-paste header,#pth-paste footer{position:sticky;top:0;z-index:1;padding:14px 17px;background:white;border-bottom:1px solid #dde5f1}
#pth-paste footer{top:auto;bottom:0;border:0;border-top:1px solid #dde5f1;padding-bottom:calc(14px + env(safe-area-inset-bottom))}
#pth-paste h2{font-size:19px;font-weight:850;letter-spacing:-.035em}
#pth-paste section{padding:15px 17px}#pth-paste p{margin:0 0 12px;color:#455d77}
#pth-paste button,.pp-notice button{font-weight:800;font-size:14px;color:#144f9f;min-height:40px;cursor:pointer}
#pth-paste .pp-act{background:#144fa8;color:white;padding:10px 14px;border-radius:12px;min-height:46px;flex:1}
#pth-paste .pp-act:disabled{opacity:.55}
#pth-paste .pp-copy{color:#00734e;background:#e4f7ee;width:100%;border-radius:12px;margin-top:10px}
#pth-paste label{display:block;position:relative;font-size:12px;font-weight:750;color:#465e77;min-width:0}
#pth-paste input,#pth-paste textarea,#pth-paste select{display:block;width:100%;font:600 16px/1.42 Manrope,system-ui,sans-serif;color:#132c4e;border:1px solid #cbd9e8;background:white;padding:9px;border-radius:11px;margin-top:5px;min-width:0}
#pth-paste textarea{background:#f1fbf6;min-height:135px;resize:vertical}
#pth-paste select{appearance:auto}
#pth-paste .pp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#pth-paste .pp-full{grid-column:1/-1}
#pth-paste .pp-warn,#pth-paste .pp-empty{background:#fff7e7;color:#80450a;border:1px solid #f0c585;border-radius:12px}
#pth-paste .pp-warn{padding:10px 12px;margin:0 0 12px}
#pth-paste .pp-warn button{padding:7px;border:1px solid #debb83;border-radius:10px;background:white;flex:1;color:#163150;overflow-wrap:anywhere}
#pth-paste button[aria-pressed=true]{background:#103e7d;color:white;border-color:#103e7d}
#pth-paste .pp-options{display:flex;gap:8px;margin-top:9px;flex-wrap:wrap}
#pth-paste .pp-eye{position:absolute;right:9px;bottom:2px;font-size:13px}
#pth-paste em{font-style:normal;color:#b64120}
.pp-notice{padding:10px 12px;border-radius:12px;background:#e5f7ef;color:#056043;font-weight:700;font-size:13px;margin-bottom:12px;flex-wrap:wrap}
#pth-paste [hidden]{display:none!important}
@media(max-width:540px){#pth-paste{margin:auto auto 0;border-radius:21px 21px 0 0}}
`;
document.head.append(style);
let active=null,notice=null;
function clear(){
 active?.close();active?.remove();active=null;
 notice?.remove();notice=null;
}
form.addEventListener('reset',clear);
window.addEventListener('pth:session-changed',clear);
window.addEventListener('pagehide',clear);
window.addEventListener('storage',e=>{if(!e.key||e.key==='pth_secure_token'||e.key==='pth_session')clear()});
function open({message,current,tariffs,changed}){
 if(!current())return;
 active?.close();active?.remove();
 const areas=Object.fromEntries(Object.keys(tariffs).map(m=>[m,Object.keys(tariffs[m])]));
 const places=m=>Object.hasOwn(areas,m)?areas[m]:[];
 const before=read(),pickup=field('recogida').checked;
 const keys=Object.keys(labels).filter(k=>!pickup||['nombre','ci','tel'].includes(k));
 const original=JSON.stringify(before);
 const dialog=document.createElement('dialog');
 active=dialog;dialog.id='pth-paste';dialog.setAttribute('aria-labelledby','pp-title');
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s);
 let choices, draft, unresolved, unknown;
 dialog.onclose=()=>{if(active===dialog)active=null;dialog.replaceChildren();dialog.remove()};
 function view(title,content,footer){
   dialog.innerHTML=`<header><h2 id="pp-title">${title}</h2><button type="button" id="pp-close">Cerrar</button></header>
   <section>${content}<p role="alert" id="pp-error" class="pp-warn" hidden></p></section><footer>${footer}</footer>`;
   $('#pp-close').onclick=()=>dialog.close();
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 function error(s){$('#pp-error').hidden=false;$('#pp-error').textContent=s;$('#pp-error').scrollIntoView({block:'center'})}
 function source(problem){
   view('Pegar desde WhatsApp',`<p>Pega los datos de un solo cliente. El mensaje se analiza en este dispositivo.</p>
     <label>Mensaje del cliente<textarea id="pp-text" rows="7" maxlength="6000" autocomplete="off" spellcheck="false" placeholder="Mantén pulsado aquí y elige Pegar"></textarea></label>`,
     '<button type="button" id="pp-clean">Borrar</button><button type="button" class="pp-act" id="pp-parse">Revisar datos</button>');
   $('#pp-text').value=message;
   $('#pp-parse').onclick=()=>{message=$('#pp-text').value;analyze()};
   $('#pp-clean').onclick=()=>{$('#pp-text').value='';$('#pp-text').focus()};
   if(problem)error(problem);else $('#pp-text').focus();
 }
 function analyze(){
   if(!message.trim())return source();
   if(message.length>6000)return source('Copia solo los datos del cliente. El mensaje supera los 6000 caracteres.');
   const {values,phones,mixed}=readMessage(message,areas);
   if(mixed)return source('Hay datos de varias personas o direcciones. Deja un solo cliente y una entrega.');
   if(['nombre','ci'].some(k=>before[k]&&values[k]&&fold(before[k])!==fold(values[k])))
     return source('El nombre o el carnet difiere del pedido actual. Revisa el mensaje. Para cambiar de cliente, limpia primero sus datos en el pedido.');
   if(!keys.some(k=>values[k])&&!phones.length)return source('No encontramos datos claros. Prueba con el nombre, teléfono y dirección en líneas separadas.');
   draft={...before};choices={};unresolved=new Set();unknown=[];
   for(const k of keys){
     const incoming=k==='tel'?phones:values[k]?[values[k]]:[];
     if(!incoming.length)continue;
     if(k==='municipio'&&!Object.hasOwn(areas,values[k])){unknown.push(values[k]);continue}
     if(k==='localidad'&&!places(values.municipio||before.municipio).includes(values[k])){unknown.push(values[k]);continue}
     const options=[...incoming];
     if(before[k]&&!options.some(v=>fold(v)===fold(before[k])))options.unshift(before[k]);
     if(options.length===1)draft[k]=options[0];
     else{choices[k]=options;unresolved.add(k)}
   }
   if(!pickup&&!places(draft.municipio).includes(draft.localidad))draft.localidad='';
   review();
 }
 function missing(){return keys.filter(k=>!draft[k].trim()&&!unresolved.has(k)&&field(k).required)}
 function update(){
   $('#pp-apply').disabled=!!unresolved.size||!keys.some(k=>draft[k].trim());
   $('#pp-apply').textContent=unresolved.size?'Elige el dato correcto':missing().length?'Usar datos disponibles':'Usar estos datos';
   $('#pp-ask').hidden=!missing().length;
   $('#pp-ask').textContent='Pedir lo que falta ('+missing().length+')';
   $('#pp-request').hidden=true;
   $('#pp-error').hidden=true;
   for(const k of keys)$('#pp-'+k).classList.toggle('pp-empty',missing().includes(k));
 }
 function review(){
   const warnings=Object.entries(choices).map(([k,options])=>`<div class="pp-warn">${k==='tel'?'¿Qué teléfono usamos?':labels[k]+' diferente. Elige una opción.'}
     <div class="pp-options">${options.map((v,i)=>`<button type="button" data-choice="${k}" data-index="${i}" aria-pressed="false">${esc(v)}${before[k]?'<br><small>'+(v===before[k]?'Actual':'Nuevo')+'</small>':''}</button>`).join('')}</div></div>`).join('');
   const edits=['nombre','ci','tel','houseNumber','dir','municipio','localidad'].filter(k=>keys.includes(k)).map(k=>{
     const select=k==='municipio'||k==='localidad';
     const opts=k==='municipio'?Object.keys(areas).sort():places(draft.municipio);
     const control=select?`<select id="pp-${k}"><option value="">Seleccionar</option>${opts.map(v=>option(v,draft[k])).join('')}</select>`:
       `<input id="pp-${k}" type="${k==='ci'?'password':k==='tel'?'tel':'text'}" ${k==='ci'?'inputmode="numeric" maxlength="11"':''} autocomplete="off" value="${esc(draft[k])}" placeholder="Pendiente">`;
     return `<label class="${!pickup&&['tel','houseNumber','municipio','localidad'].includes(k)?'':'pp-full'}">${labels[k]}${field(k).required?' <em>*</em>':''}${control}${k==='ci'?'<button class="pp-eye" type="button">Ver</button>':''}</label>`;
   }).join('');
   view('Revisa los datos',`<p>Comprueba los campos antes de aplicarlos. <b>* Obligatorios</b></p>${warnings}
     ${unknown.length?'<p class="pp-warn">Revisa la zona. No pudimos confirmar '+esc(unknown.join(', '))+'.</p>':''}
     <div class="pp-grid">${edits}</div><button class="pp-copy" type="button" id="pp-ask"></button>
     <div id="pp-request" hidden><textarea id="pp-missing" aria-label="Mensaje al cliente" rows="4"></textarea>
     <button class="pp-copy" type="button" id="pp-copy">Copiar mensaje para WhatsApp</button></div>`,
     '<button type="button" id="pp-original">Ver mensaje</button><button type="button" class="pp-act" id="pp-apply"></button>');
   $('#pp-original').onclick=()=>source();
   $('.pp-eye').onclick=e=>{const el=$('#pp-ci');el.type=el.type==='password'?'text':'password';e.currentTarget.textContent=el.type==='password'?'Ver':'Ocultar'};
   function edit(k,v){
     draft[k]=v;
     if(k==='municipio'){
       const opts=places(v);if(!opts.includes(draft.localidad))draft.localidad='';
       $('#pp-localidad').innerHTML='<option value="">Seleccionar</option>'+opts.map(x=>option(x,draft.localidad)).join('');
     }
     update();
   }
   for(const k of keys){
     const el=$('#pp-'+k);
     el.disabled=unresolved.has(k);
     el.oninput=()=>edit(k,el.value);
   }
   for(const button of dialog.querySelectorAll('[data-choice]'))button.onclick=()=>{
     const k=button.dataset.choice,el=$('#pp-'+k);
     const v=choices[k][Number(button.dataset.index)];
     if(k==='localidad'&&!places(draft.municipio).includes(v))return error('Elige primero el municipio correspondiente al reparto.');
     for(const b of button.parentElement.children)b.setAttribute('aria-pressed',String(b===button));
     unresolved.delete(k);el.disabled=false;el.value=v;edit(k,v);
   };
   $('#pp-ask').onclick=()=>{
     const ask={nombre:'nombre y apellidos',tel:'teléfono de contacto',ci:'carnet de identidad (11 dígitos)',dir:'dirección con entrecalles',houseNumber:'número de casa o S/N',municipio:'municipio',localidad:'reparto'};
     $('#pp-missing').value='¡Hola! Para completar tu pedido de Para Tu Hogar, ¿me confirmas estos datos?\n'+missing().map(k=>'• '+ask[k]).join('\n')+'\n¡Gracias!';
     $('#pp-request').hidden=false;$('#pp-copy').textContent='Copiar mensaje para WhatsApp';$('#pp-copy').scrollIntoView({block:'center'});
   };
   $('#pp-copy').onclick=async()=>{
     const input=$('#pp-missing'),btn=$('#pp-copy');
     try{await navigator.clipboard.writeText(input.value);btn.textContent='Mensaje copiado'}catch{input.select();btn.textContent='Selecciona Copiar en tu dispositivo'}
   };
   $('#pp-apply').onclick=apply;update();
 }
 function write(values){
   for(const k of keys){
     const el=field(k);if(el.value===values[k])continue;
     el.value=values[k];el.dispatchEvent(new Event('input',{bubbles:true}));
     el.dispatchEvent(new Event('change',{bubbles:true}));
   }
   root.PTHCheckoutForm.refreshValidationFeedback(document);changed();
 }
 function apply(){
   if(!current()||field('recogida').checked!==pickup||JSON.stringify(read())!==original){clear();return}
   for(const k of keys)draft[k]=draft[k].trim();
   if(unresolved.size)return;
   if(draft.ci&&!/^\d{11}$/.test(draft.ci))return error('El carnet debe tener 11 dígitos.');
   if(draft.tel&&(!/^\+?[\d ().-]+$/.test(draft.tel)||!/^\d{8,15}$/.test(draft.tel.replace(/\D/g,''))))return error('Revisa el teléfono antes de continuar.');
   if(!pickup&&draft.houseNumber){try{root.PTHCheckoutForm.validateHouseNumber(draft.houseNumber)}catch{return error('Revisa el número de casa. Usa S/N si no tiene número.')}}
   dialog.close();write(draft);
   const after=JSON.stringify(read());
   notice?.remove();const box=notice=document.createElement('div');
   box.className='pp-notice';box.setAttribute('role','status');box.dataset.stage='1';
   box.innerHTML='<span>'+(missing().length?'Datos aplicados. Quedan campos pendientes.':'Datos aplicados. Revisa el pedido.')+'</span><button type="button">Deshacer</button>';
   document.getElementById('gestor-checkout-tools').after(box);
   box.querySelector('button').onclick=()=>{
     if(!current()||pickup!==field('recogida').checked||JSON.stringify(read())!==after){
        box.textContent='Los datos cambiaron. Conservamos tus modificaciones.';return;
     }
     write(before);box.remove();notice=null;
   };
 }
 analyze();
}
root.PTHPaste={open,clear};
})(typeof window==='undefined'?globalThis:window);
