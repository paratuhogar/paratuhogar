/* Shared checkout display rules. The server still validates every order. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root){root.PTHCheckoutForm=api;if(root.document){const start=()=>api.bindValidationFeedback(root.document);if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();}}})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const fieldIds={nombre:'check-nombre',ci:'check-ci',tel:'check-tel',municipio:'check-municipio',localidad:'check-localidad',dir:'check-dir',houseNumber:'check-houseNumber',notas:'check-notas',moneda:'check-moneda-pago',vuelto:'check-vuelto'};
  const validationForms=new WeakMap();
  function refreshValidationFeedback(doc){validationForms.get(doc.getElementById('checkout-form'))?.();}
  // Native invalid events precede submit. Explain them without replacing the
  // submit handler, changing constraints or starting any checkout operation.
  function bindValidationFeedback(doc){
    const form=doc.getElementById('checkout-form'),button=doc.getElementById('final-submit-btn');
    if(!form||!button||validationForms.has(form))return;
    validationForms.set(form,null);
    const style=doc.createElement('style');
    style.textContent='#checkout-form [aria-invalid="true"]{outline:2px solid #dc2626;outline-offset:2px}#checkout-validation-summary,.pth-checkout-field-error{color:#991b1b;font-size:14px;line-height:1.5;font-weight:700;background:#fff1f2}#checkout-validation-summary{padding:12px;margin-bottom:12px;border:1px solid #b91c1c;border-radius:12px}.pth-checkout-field-error{margin-top:6px;padding:6px 8px;border-radius:6px}';
    doc.head.append(style);
    const summary=doc.createElement('p');summary.id='checkout-validation-summary';summary.hidden=true;
    summary.setAttribute('role','alert');button.before(summary);
    const labels={'check-nombre':'el nombre del cliente','check-tel':'el teléfono del cliente','check-municipio':'el municipio','check-localidad':'la localidad o reparto','check-houseNumber':'el número de casa o vivienda','check-dir':'la dirección exacta','check-vuelto':'el importe del vuelto'};
    const errors=new Map();let scheduled=false,generation=0;
    function message(field){
      if(field.validity.customError)return field.validationMessage;
      if(field.id==='check-ci')return 'Completa el carnet de identidad con exactamente 11 dígitos.';
      return (field.validity.valueMissing?'Completa ':'Revisa ')+(labels[field.id]||'el campo señalado')+'.';
    }
    function restore(field,state){
      for(const [name,value] of [['aria-invalid',state.invalid],['aria-describedby',state.described]]){
        if(value===null)field.removeAttribute(name);else field.setAttribute(name,value);
      }
      state.node.remove();errors.delete(field);
    }
    function clear(){generation++;scheduled=false;for(const [field,state] of errors)restore(field,state);summary.hidden=true;summary.textContent='';}
    function render(){
      const fields=Array.from(form.elements).filter(field=>field.willValidate&&!field.validity.valid);
      for(const [field,state] of errors)if(!fields.includes(field))restore(field,state);
      for(const field of fields){
        let state=errors.get(field);
        if(!state){
          const node=doc.createElement('p');node.id='pth-checkout-field-error-'+errors.size+'-'+(field.id||'field');node.className='pth-checkout-field-error';
          state={node,invalid:field.getAttribute('aria-invalid'),described:field.getAttribute('aria-describedby')};errors.set(field,state);
          field.after(node);field.setAttribute('aria-describedby',[state.described,node.id].filter(Boolean).join(' '));
        }
        field.setAttribute('aria-invalid','true');state.node.textContent=message(field);
      }
      summary.hidden=!fields.length;summary.textContent=fields.length?message(fields[0])+' Revisa los datos señalados para continuar.':'';
      return fields;
    }
    form.addEventListener('invalid',event=>{
      event.preventDefault();
      if(scheduled)return;
      scheduled=true;const current=generation;
      Promise.resolve().then(()=>{
        if(current!==generation)return;
        scheduled=false;if(!form.isConnected)return;
        const first=render()[0];if(!first)return;
        first.focus({preventScroll:true});first.scrollIntoView({block:'center',behavior:'auto'});
      });
    },true);
    const refresh=()=>{generation++;scheduled=false;if(errors.size)render();};
    validationForms.set(form,refresh);
    form.addEventListener('input',refresh,true);form.addEventListener('change',refresh);
    form.addEventListener('reset',clear);form.addEventListener('submit',clear);
    // Product selection can force pickup outside this form's change events.
    // Reconcile only existing feedback; leave a first invalid-submit microtask intact.
    if(doc.defaultView.MutationObserver)new doc.defaultView.MutationObserver(()=>{if(errors.size)render();}).observe(form,{subtree:true,attributes:true,attributeFilter:['required','pattern','disabled','readonly']});
  }
  const houseNumberPattern=/^(?:[0-9][0-9A-Za-z]*(?:[ /-][0-9A-Za-z]+)*|S\/N)$/i;
  function validateHouseNumber(value,required=true){
    const number=String(value??'').trim();
    if(!number&&!required)return '';
    if(number.length>32||!houseNumberPattern.test(number)){
      const message='Completa el número de casa o vivienda. Si no tiene número, escribe S/N.';
      throw Object.assign(Error(message),{code:'HOUSE_NUMBER_REQUIRED',safeMessage:message});
    }
    return /^s\/n$/i.test(number)?'S/N':number;
  }
  function checkoutAddress({address='',number,pickup=false,required=true}={}){
    if(pickup)return 'Recogida presencial en almacén';
    const valid=validateHouseNumber(number,required);
    return valid?'N.º '+valid+', '+address.trim():address;
  }
  function splitHouseNumber(value){
    const address=String(value??'');
    const match=/^N\.º ([^,\r\n]{1,32}), (.+)$/s.exec(address);
    return match&&houseNumberPattern.test(match[1])?{number:match[1],address:match[2]}:{number:'',address};
  }
  function setHouseNumberRequired(doc,{pickup,required=true}={}){
    const input=doc.getElementById(fieldIds.houseNumber),wrapper=doc.getElementById('check-house-number-field');
    if(input){input.required=!pickup&&required;input.disabled=Boolean(pickup);}
    if(wrapper)wrapper.hidden=Boolean(pickup);
  }
  function validateIdentity(value,required=true){
    const ci=String(value??'').trim();
    if(required&&!/^[0-9]{11}$/.test(ci))throw Object.assign(Error('Completa el carnet de identidad con exactamente 11 dígitos.'),{code:'CI_REQUIRED',safeMessage:'Completa el carnet de identidad con exactamente 11 dígitos.'});
    return ci;
  }
  function setIdentityRequired(doc,required){const input=doc.getElementById('check-ci');if(input){input.required=required;input.pattern=required?'[0-9]{11}':'.*';}}
  function tariffMap(rows){
    const map=Object.create(null);
    for(const row of rows||[]){
      if(!row||typeof row.municipio!=='string'||typeof row.localidad!=='string')continue;
      const pq=Number(row.precio_pequeno??row.pq),gr=Number(row.precio_grande??row.gr);
      if(!Number.isFinite(pq)||pq<0||!Number.isFinite(gr)||gr<0)continue;
      if(!map[row.municipio])map[row.municipio]=Object.create(null);
      const medium=row.precio_mediano??row.md;
      const md=medium==null||String(medium).trim()===''?null:Number(medium);
      map[row.municipio][row.localidad]={pq,gr,md};
    }
    return map;
  }
  function shipping({lines=[],municipio='',localidad='',pickup=false,tariffs=[]}={}){
    if(pickup)return 0;
    if(!municipio||!localidad)return null;
    const map=Array.isArray(tariffs)?tariffMap(tariffs):tariffs;
    const tariff=map?.[municipio]?.[localidad];if(!tariff)return null;
    const large=lines.some(item=>item.tamaño_envio==='Grande');
    const medium=!large&&lines.some(item=>item.tamaño_envio==='Mediano');
    const rate=large?tariff.gr:medium?tariff.md:tariff.pq;
    if(medium&&(rate==null||String(rate).trim()===''))return null;
    let cost=Number(rate);if(!Number.isFinite(cost)||cost<0)return null;
    const providerA=lines.some(item=>{const provider=String(item.proveedor||'').toUpperCase();return provider==='A'||provider.includes('PROVEEDOR A');});
    if(providerA&&!large&&!medium){
      const vacuum=lines.some(item=>String(item.nombre||'').toUpperCase().includes('ASPIRADORA'));
      const far=['Plaza de la Revolución','Playa','Cotorro','Habana del Este'];
      cost=vacuum&&far.includes(municipio)||municipio==='Cotorro'||municipio==='Habana del Este'?10:6;
    }
    if(lines.reduce((sum,item)=>sum+Number(item.qty),0)>3)cost*=1.5;
    return cost;
  }
  const isWholesale=item=>['MAYORISTA','B2B','MIPYME'].some(term=>String(item?.categoria||'').toUpperCase().includes(term));
  function expressOffer(args){
    if(args.pickup||!args.lines?.length||args.lines.some(isWholesale))return null;
    const ordinary=shipping(args);
    if(ordinary===null)return null;
    const tariff=Array.isArray(args.tariffs)?args.tariffs.find(t=>t.municipio===args.municipio&&t.localidad===args.localidad):args.tariffs?.[args.municipio]?.[args.localidad];
    const size=args.lines.some(p=>p.tamaño_envio==='Grande')?'grande':args.lines.some(p=>p.tamaño_envio==='Mediano')?'mediano':'pequeno';
    const base=tariff?.['precio_'+size]??tariff?.[{pequeno:'pq',mediano:'md',grande:'gr'}[size]];
    const price=Number(tariff?.['precio_expres_'+size]),minutes=Number(tariff?.['minutos_expres_'+size]);
    const cents=Math.round(price*100);
    if(base==null||String(base).trim()===''||!Number.isFinite(Number(base))||Number(base)<0||!Number.isSafeInteger(cents)||cents<=Math.round(ordinary*100)||cents<=Math.round(Number(base)*100)||!Number.isInteger(minutes)||minutes<1||minutes>2147483647)return null;
    return {price:cents/100,minutes};
  }
  function expressTariffFields(read,ordinary){
    const fields={};
    for(const size of ['pequeno','mediano','grande']){
      const priceKey='precio_expres_'+size,minutesKey='minutos_expres_'+size;
      const price=String(read(priceKey)??'').trim(),minutes=String(read(minutesKey)??'').trim();
      if(!price&&!minutes){fields[priceKey]=null;fields[minutesKey]=null;continue;}
      const base=ordinary['precio_'+size];
      if(!/^\d+(?:\.\d{1,2})?$/.test(price)||Number(price)>=1e10||base==null||!Number.isFinite(base)||Math.round(Number(price)*100)<=Math.round(base*100)||!/^\d+$/.test(minutes)||Number(minutes)<1||Number(minutes)>2147483647)
        throw Error('Exprés ('+size+'): indica un precio superior al ordinario y un plazo entero positivo.');
      fields[priceKey]=Number(price);fields[minutesKey]=Number(minutes);
    }
    return fields;
  }
  function estimate(input={}){
    const equipment=(input.lines||[]).reduce((sum,item)=>sum+Number(item.precio_venta??item.price??item.precio)*Number(item.qty),0);
    const delivery=shipping(input);
    return {equipment:Number.isFinite(equipment)?equipment:null,shipping:delivery,total:Number.isFinite(equipment)&&delivery!==null?equipment+delivery:null};
  }
  function readForm(doc){const result={};for(const [field,id]of Object.entries(fieldIds))result[field]=doc.getElementById(id)?.value||'';result.pickup=doc.getElementById('check-recogida')?.checked===true;result.assisted=doc.getElementById('assisted-sale-checkbox')?.checked===true;return result;}
  function clientForm(client){
    const {number,address}=splitHouseNumber(client.direccion);
    return {nombre:String(client.cliente||''),ci:String(client.ci||''),tel:String(client.telefono||''),dir:address,houseNumber:number};
  }
  function fillClient(doc,client){if(!client)return;for(const [field,value]of Object.entries(clientForm(client)))if(doc.getElementById(fieldIds[field]))doc.getElementById(fieldIds[field]).value=value;refreshValidationFeedback(doc);}
  function option(doc,value,label){const node=doc.createElement('option');node.value=value;node.textContent=label;return node;}
  // Names are search terms, never identities. Only a current explicit choice can fill a form.
  function bindClients(doc,{clients=[],onChange=()=>{},confirmReplace=message=>doc.defaultView.confirm(message)}={}){
    const search=doc.getElementById('crm-search'),datalist=doc.getElementById('crm-datalist');
    if(!search||!datalist)return {update(){},select(){},destroy(){}};
    const choices=doc.createElement('div');choices.id='pth-crm-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label','Clientes encontrados');
    choices.style.cssText='display:grid;gap:8px;margin-top:8px;max-height:240px;overflow:auto';
    const help=doc.createElement('p');help.id='pth-crm-help';help.setAttribute('aria-live','polite');help.style.cssText='font-size:12px;margin-top:8px';
    datalist.after(help,choices);search.setAttribute('aria-describedby',help.id);search.setAttribute('autocomplete','off');
    let rows=[],generation=0,destroyed=false,lastFill=null,handledInput=search.value;
    const fields=['nombre','ci','tel','dir','houseNumber'];
    const values=clientForm;
    const label=client=>String(client.cliente||'')+' | '+String(client.telefono||'');
    const key=client=>JSON.stringify(values(client));
    const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
    function choose(client,version){
      if(destroyed||version!==generation||!rows.some(row=>key(row)===key(client)))return false;
      const incoming=values(client),editable=fields.filter(field=>doc.getElementById(fieldIds[field])&&!doc.getElementById(fieldIds[field]).disabled);
      const edited=editable.some(field=>{const current=doc.getElementById(fieldIds[field]).value;return current!==incoming[field]&&(lastFill&&Object.hasOwn(lastFill,field)?current!==lastFill[field]:Boolean(current));});
      if(edited&&!confirmReplace('Ya hay datos editados en el formulario. ¿Sustituirlos por los de la clienta seleccionada?')){help.textContent='Se conservaron los datos editados. Puedes continuar manualmente o seleccionar de nuevo.';return false;}
      generation++;
      lastFill={};
      for(const field of editable){const input=doc.getElementById(fieldIds[field]);input.value=incoming[field];lastFill[field]=incoming[field];input.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));}
      search.value=label(client);choices.replaceChildren();help.textContent='Clienta seleccionada. Revisa sus datos antes de continuar.';onChange();return true;
    }
    function render(){
      generation++;
      choices.replaceChildren();const text=normalize(search.value);
      if(!text){help.textContent='Escribe el nombre y elige una coincidencia con su teléfono. También puedes completar el formulario manualmente.';return;}
      const matches=rows.filter(client=>normalize(label(client)).includes(text));
      help.textContent=matches.length?'Elige la clienta por su teléfono y dirección; escribir un nombre no completa sus datos.':'No hay coincidencias en los clientes cargados. Puedes completar el formulario manualmente.';
      const version=generation;
      for(const client of matches.slice(0,10)){const button=doc.createElement('button');button.type='button';button.textContent=label(client)+(client.direccion?' — '+client.direccion:'');button.style.cssText='text-align:left;white-space:normal;overflow-wrap:anywhere;padding:10px;border:1px solid #818cf8;border-radius:8px;background:#fff;color:#312e81;min-height:44px';button.addEventListener('click',()=>choose(client,version));choices.append(button);}
      if(matches.length>10)help.textContent='Hay más de 10 coincidencias. Escribe más del nombre o teléfono para reducir la lista.';
    }
    function select(value){const matches=rows.filter(client=>label(client)===value);if(matches.length===1)return choose(matches[0],generation);render();return false;}
    const input=()=>{handledInput=search.value;if(!select(search.value))render();};
    const change=()=>{if(search.value===handledInput)return;handledInput=search.value;if(rows.filter(client=>label(client)===search.value).length===1)select(search.value);};
    search.addEventListener('input',input);search.addEventListener('change',change);
    function update(next){generation++;rows=[];const seen=new Set();for(const client of next||[]){if(!client||!client.telefono)continue;const id=key(client);if(seen.has(id))continue;seen.add(id);rows.push({...client});}datalist.replaceChildren();for(const client of rows){if(rows.filter(row=>label(row)===label(client)).length===1)datalist.append(option(doc,label(client),String(client.direccion||'')));}render();}
    update(clients);
    return {update,select,destroy(){destroyed=true;generation++;rows=[];lastFill=null;search.removeEventListener('input',input);search.removeEventListener('change',change);datalist.replaceChildren();choices.remove();help.remove();search.removeAttribute('aria-describedby');}};
  }
  function bind(doc,{tariffs=[],clients=[],onChange=()=>{}}={}){
    const map=tariffMap(tariffs),municipality=doc.getElementById('check-municipio'),locality=doc.getElementById('check-localidad'),pickup=doc.getElementById('check-recogida'),direction=doc.getElementById('check-dir');
    municipality.replaceChildren(option(doc,'','Seleccionar Municipio...'));for(const value of Object.keys(map))municipality.append(option(doc,value,value));
    const populateLocalities=()=>{const values=Object.keys(map[municipality.value]||{});locality.replaceChildren(option(doc,'',values.length?'Seleccionar Reparto...':'Elige municipio primero'));for(const value of values)locality.append(option(doc,value,value));locality.disabled=!values.length||pickup.checked;};
    const togglePickup=()=>{municipality.disabled=pickup.checked;municipality.required=!pickup.checked;locality.required=!pickup.checked;direction.disabled=pickup.checked;direction.required=!pickup.checked;setHouseNumberRequired(doc,{pickup:pickup.checked});if(pickup.checked){municipality.value='';locality.replaceChildren(option(doc,'','No aplica'));locality.disabled=true;direction.value='Recogida en Almacén';}else{if(direction.value==='Recogida en Almacén')direction.value='';populateLocalities();}onChange();};
    municipality.onchange=()=>{populateLocalities();onChange();};locality.onchange=onChange;pickup.onchange=togglePickup;
    const clientChoices=bindClients(doc,{clients,onChange});
    togglePickup();return {populateLocalities,togglePickup,read:()=>readForm(doc),map,clients:clientChoices,destroy(){clientChoices.destroy();municipality.onchange=null;locality.onchange=null;pickup.onchange=null;}};
  }
  // Same plain-text extraction as the existing manual paste tool.
  function parseClipboard(value){
    let raw=String(value||'').slice(0,12000).replace(/(Nombre|Nom|Cliente|Dirección|Dir|Direccion|Teléfono|Telefono|Telf|Cel|Móvil|WhatsApp|CI|Carnet|Id):?/gi,' ').replace(/\t/g,' ').trim();
    const ci=raw.match(/\b\d{11}\b/)?.[0]||'';if(ci)raw=raw.replace(ci,' ');
    const match=raw.match(/(?:\+?53)?\s*[.\-]?\s*(5[\d\s\-.]{7,15})/);let tel='';if(match){let digits=match[0].replace(/\D/g,'');if(digits.length===10&&digits.startsWith('53'))digits=digits.substring(2);if(digits.length===8&&digits.startsWith('5')){tel=digits;raw=raw.replace(match[0],' ');}}
    const cleaned=raw.replace(/\r\n|\n|\r/g,' , ').replace(/\s+/g,' ').trim(),lower=cleaned.toLowerCase();
    let split=-1;for(const word of ['calle','ave','avenida','av.','entre','esq','esquina','pto','reparto','rpto','edif','edificio','apto','apartamento','carretera','finca','zona','municipio','provincia','habana','bajos','altos','km','no.','número','#']){const i=lower.includes(word+' ')?lower.indexOf(word+' '):lower.indexOf(' '+word);if(i>=3){split=i;break;}}
    let nombre='',dir='';if(split>=0){nombre=cleaned.substring(0,split);dir=cleaned.substring(split);}else if(cleaned.includes(',')){const parts=cleaned.split(',').sort((a,b)=>a.length-b.length);nombre=parts[0];dir=parts.slice(1).join(', ');}else nombre=cleaned;
    const trim=part=>part.replace(/^[\s,.-]+|[\s,.-]+$/g,'').trim();return {nombre:trim(nombre).replace(/\w\S*/g,w=>w.charAt(0).toUpperCase()+w.substring(1).toLowerCase()),ci,tel,dir:trim(dir)};
  }
  return {fieldIds,tariffMap,shipping,expressOffer,expressTariffFields,estimate,isWholesale,readForm,fillClient,bindClients,bind,bindValidationFeedback,refreshValidationFeedback,parseClipboard,validateIdentity,setIdentityRequired,validateHouseNumber,checkoutAddress,splitHouseNumber,setHouseNumberRequired};
});
