// Admin controls stay outside the script-free, sandboxed statement.
window.PTHInvestmentPanel = function(data,frame,request,refresh,state) {
  'use strict';
  const root=document.getElementById('panel-page'), toggle=document.getElementById('toggle-panel');
  const label=document.getElementById('panel-label');
  const $=id=>root.querySelector('#'+id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dollars=n=>n==null?'':(n/100).toFixed(2);
  const usd=n=>dollars(n).replace('.',',')+' USD';
  const labels=['Aportes','Productos','Venta física','Accesos'];
  let tab=state?.tab??0, li=state?.li??0, ix=state?.ix??0, person=state?.person??0;
  let busy=false, disposed=false, webId=null;
  const opt=(id,s,selected)=>'<option value="'+id+'"'+(selected?' selected':'')+'>'+esc(s)+'</option>';
  const field=(id,text,value='',extra='')=>'<label>'+esc(text)+'<input id="'+id+'" value="'+esc(value)+'" '+extra+'></label>';
  const amount=(id,text,n,optional=false)=>field(id,text,dollars(n),'inputmode="decimal" maxlength="12" placeholder="0,00" '+(optional?'':'required'));
  const units=(n,max=100000)=>field('units','Unidades',n,'type="number" inputmode="numeric" step="1" required min="1" max="'+max+'"');
  const btn=(id,s,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+esc(s)+'</button>';
  const check=(id,text,yes=false)=>'<label><input type="checkbox" id="'+id+'" '+(yes?'checked':'')+'>'+esc(text)+'</label>';
  const save=label=>'<button class="save" type="submit">'+esc(label)+'</button>';
  const grid=(...fields)=>'<div class="grid">'+fields.join('')+'</div>';
  const money=id=>{
    const s=$(id).value.trim().replace(',','.');
    if(!s)return null;
    if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))throw Error('Escribe un importe positivo con un máximo de dos decimales.');
    return Math.round(Number(s)*100);
  };
  const text=id=>$(id).value.trim();
  function message(str,ok=false){
    const el=$('notice');
    if(!el)return;
    el.hidden=false;el.className=ok?'info':'alert';el.textContent=str;
    el.scrollIntoView({block:'nearest'});
  }
  function switchView(open){
    if(busy)return;
    root.hidden=!open;frame.hidden=open;
    label.textContent=open?'Volver al resumen':'Abrir panel de gestión';
    toggle.setAttribute('aria-expanded',String(open));
    if(open)render();
    else {root.replaceChildren();state=null;}
  }
  function contributions(l) {
    return '<h2>Aportes recibidos</h2><p>Introduce el total acumulado de cada persona en este lote, en USD. Guarda solo dinero que ya se haya entregado.</p>'+
      grid(field('title','Nombre del lote',l.title,'required maxlength="85"'),amount('shipping','Transporte total · opcional',l.shipping,true))+
      '<small>El transporte se registra como dato del lote, sin asignar cargos automáticos a los inversores.</small>'+
      grid(...data.people.map((name,i)=>amount('fund'+i,name,l.funds[i])))+
      '<h2>Nuevo participante</h2>'+grid(field('person','Nombre · opcional','','maxlength="64"'),amount('newFund','Aporte recibido',null,true))+
      '<p class="info" id="subtotal"></p>'+save('Guardar aportes');
  }
  function product(p) {
    const add=ix===-1, local=p?.localOnly;
    return '<h2>'+(add?'Añadir producto':'Editar producto')+'</h2>'+
      (li===-1?field('lotTitle','Nombre del nuevo lote','','required maxlength="85"')+'<p>Después de crearlo, registra sus aportes.</p>':'')+
      (add?'<label>Origen de las ventas<select id="source"><option value="store">Solo tienda física</option><option value="web">Catálogo web y tienda física</option></select></label>'+
        '<div id="web" hidden>'+field('query','Buscar por nombre en el catálogo','','maxlength="65"')+btn('search','Buscar')+'<div id="matches"></div></div>'+
        field('start','Incluir ventas desde',data.today,'type="date" required max="'+data.today+'"'):
        '<p class="info">'+esc(local?'Solo tienda física':p.name+' · web y tienda física')+' · Desde '+esc(p.start)+'</p>')+
      field('title','Nombre para el resumen',p?.title,'required maxlength="85"')+
      grid(units(p?.units),amount('cost','Compra por unidad · USD',p?.cost))+
      '<div id="fixedArea" '+(add||local?'hidden':'')+'>'+check('fixed','Fijar precio y comisión para esta proyección',p?.fixedPrice)+
      '<small>Sin marcar se usa el catálogo. Este panel nunca cambia los precios de la tienda web.</small></div>'+
      grid(amount('price','Precio de venta · USD',p?.price),amount('comm','Comisión por unidad · USD',p?.comm??0))+
      grid(amount('bulk','Precio mayorista · opcional',p?.wholesale?.price,true),amount('bulkComm','Comisión mayorista',p?.wholesale?.comm,true))+
      '<p>Los precios de los pedidos y ventas anteriores se conservan. Corregir el costo de compra recalcula el margen de todo el lote.</p>'+
      save(add?'Añadir producto':'Guardar producto');
  }
  function physical(p) {
    const blocked=(!data.fresh&&!p.localOnly)||p.flagged||p.free<1;
    return '<h2>Registrar venta física</h2><p class="info">'+p.sold+' vendidas · '+p.pending+' en curso · '+p.free+' libres</p>'+
      (blocked?'<p class="alert">No hay unidades libres o faltan pedidos por comprobar. Revisa el resumen.</p>':
        grid(units(1,p.free),field('date','Fecha de venta',data.today,'type="date" required min="'+p.start+'" max="'+data.today+'"'))+
        grid(amount('price','Precio por unidad · USD',p.price),amount('comm','Comisión por unidad · USD',0))+
        '<p class="info" id="subtotal"></p>'+check('confirm','Ya se cobró y no está registrada en los pedidos web.')+save('Registrar venta física'))+
      '<h2>Registros de tienda física</h2>'+
      (p.offline.map((sale,i)=>'<div class="record"><b>'+esc(sale.date)+' · '+sale.n+' × '+usd(sale.price)+'</b><small>Comisión por unidad · '+usd(sale.comm)+'</small>'+
        (sale.voided?'<p>Anulada · '+esc(sale.reason)+'</p>':btn('void'+i,'Anular registro','warn'))+'</div>').reverse().join('')||'<p>Sin ventas físicas para este producto.</p>');
  }
  function access(){
    const until=data.invites[person];
    return '<h2>Consulta individual</h2><p>Solo muestra el aporte y la utilidad de esta persona y cómo se venden los productos de sus lotes. No permite editar ni entrar en la Bóveda.</p>'+
      '<label>Inversor<select id="person">'+data.people.map((n,i)=>opt(i,n,person===i)).join('')+'</select></label>'+
      (until==null?'<p>Sin aportes. No se puede emitir un código.</p>':
      '<p>Dirección de consulta</p><p class="info">https://paratuhogar.org/inversiones.html#consulta</p>'+
      (until>Date.now()?'<p>Acceso vigente hasta el '+esc(new Date(until).toLocaleDateString('es-ES'))+'.</p>':'<p>Sin código vigente.</p>')+
      '<p>El código dura 30 días y se muestra una sola vez. Entrégalo en privado. Cualquiera con el código puede consultar estos datos. Un código nuevo invalida el anterior.</p>'+
      btn('issue',until>Date.now()?'Renovar código':'Generar código','save')+' '+(until>Date.now()?btn('revoke','Revocar código','warn'):''));
  }
  function render(){
    if(disposed)return;
    webId=null;
    const l=data.lots[li], p=l?.items[ix];
    const lots='<label>Lote<select id="lot">'+data.lots.map((l,i)=>opt(i,l.title,li===i)).join('')+
      (tab===1?opt(-1,'+ Crear lote',li===-1):'')+'</select></label>';
    const items=l?'<label>Producto<select id="item">'+l.items.map((p,i)=>opt(i,p.title,ix===i)).join('')+
      (tab===1?opt(-1,'+ Añadir producto',ix===-1):'')+'</select></label>':'';
    root.innerHTML='<div><small>PARA TU HOGAR · USO PRIVADO</small><h1>Panel de inversiones</h1>'+
      '<p>Los cambios se reflejan en el resumen. No se generan pedidos, cobros ni transferencias.</p>'+
      '<div class="pillbar">'+labels.map((name,i)=>'<button type="button" aria-pressed="'+(i===tab)+'" id="tab'+i+'">'+name+'</button>').join('')+'</div>'+
      '<div class="box">'+(tab!==3?grid(lots,tab?items:''):'')+
      (tab===1?'<div class="pillbar">'+btn('add','+ Producto')+btn('newLot','+ Lote')+'</div>':'')+
      '<form id="panelForm" autocomplete="off">'+(tab===0?contributions(l):tab===1?product(p):tab===2?physical(p):access())+'</form>'+
      '<p id="notice" role="status" hidden></p><div id="oneTime"></div></div>'+
      '<p>Versión '+data.revision+' · '+btn('reload','Actualizar datos')+'</p></div>';
    root.scrollTop=0;
    const on=(id,ev,cb)=>{const el=$(id);if(el)el.addEventListener(ev,cb);};
    const click=(id,cb)=>on(id,'click',cb);
    labels.forEach((_,i)=>click('tab'+i,()=>{tab=i;if(li<0)li=0;if(ix<0)ix=0;render();}));
    on('lot','change',()=>{li=Number(text('lot'));ix=li<0?-1:0;render();});
    on('item','change',()=>{ix=Number(text('item'));render();});
    on('person','change',()=>{if(tab===3){person=Number(text('person'));render();}});
    click('add',()=>{ix=-1;render();});
    click('newLot',()=>{li=-1;ix=-1;render();});
    click('reload',()=>refresh({tab,li:Math.max(0,li),ix:Math.max(0,ix),person}));
    function catalogMode(){
      const web=$('source')?text('source')==='web':!p?.localOnly;
      $('fixedArea').hidden=!web;
      if($('web'))$('web').hidden=!web;
      for(const k of ['price','comm'])$(k).readOnly=web&&!$('fixed').checked;
    }
    if(tab===1)catalogMode();
    on('source','change',catalogMode);
    on('fixed','change',catalogMode);
    click('search',()=>perform(async()=>{
      const r=await request({op:'search',text:text('query')});
      if(disposed)return;
      webId=null;
      $('matches').innerHTML=r.matches.map((m,i)=>btn('match'+i,m.nombre+' · '+m.precio+' USD')).join(' ')||'<p>Sin resultados.</p>';
      r.matches.forEach((m,i)=>click('match'+i,()=>{
        webId=m.id;
        $('title').value=m.nombre.slice(0,85);
        $('price').value=m.precio;
        $('comm').value=m.comision??0;
        $('matches').textContent='Vinculado a '+m.nombre;
      }));
    }));
    if(tab===2)p.offline.forEach((s,i)=>click('void'+i,()=>{
      const reason=prompt('Motivo de la anulación de '+s.n+' unidades a '+usd(s.price));
      if(reason?.trim())submit({op:'void',sale:i,reason},'Anular la venta y devolver las unidades disponibles');
    }));
    click('issue',()=>submit({op:'issue',person},'Crear un acceso privado para '+data.people[person]+' durante 30 días'));
    click('revoke',()=>submit({op:'revoke',person},'Retirar el acceso de '+data.people[person]));
    function subtotal(){
      if(!$('subtotal'))return;
      try{
        if(tab===0){
          const sum=data.people.reduce((n,_,i)=>n+(money('fund'+i)||0),money('newFund')||0);
          const cost=l.items.reduce((n,x)=>n+x.cost*x.units,0);
          $('subtotal').textContent='Aportado · '+usd(sum)+' / Compra · '+usd(cost)+' / '+(sum<cost?'Faltan ':'Disponible ')+usd(Math.abs(sum-cost));
        }else{
          const n=Number(text('units'));
          $('subtotal').textContent='Venta · '+usd(n*money('price'))+' / Margen antes de otros gastos · '+usd(n*(money('price')-p.cost-money('comm')));
        }
      }catch{$('subtotal').textContent='Revisa los importes.';}
    }
    subtotal();on('panelForm','input',subtotal);
    on('panelForm','submit',e=>{
      e.preventDefault();
      try{
        if(tab===0)return submit({op:'funds',title:text('title'),shipping:money('shipping'),
          funds:data.people.map((_,i)=>money('fund'+i)),newPerson:text('person'),amount:money('newFund')},'Sustituir los aportes de '+l.title+' por los importes que ves en pantalla');
        if(tab===1){
          const linked=$('source')&&text('source')==='web';
          if(linked&&!webId)throw Error('Busca y selecciona un producto del catálogo.');
          if((money('bulk')===null)!==(money('bulkComm')===null))throw Error('Completa precio y comisión mayoristas o deja ambos vacíos.');
          return submit({op:'product',lotTitle:$('lotTitle')?.value,title:text('title'),start:$('start')?.value,units:Number(text('units')),
            cost:money('cost'),price:money('price'),comm:money('comm'),fixedPrice:$('fixed').checked,webId:linked?webId:null,
            wholesale:money('bulk')==null?null:{price:money('bulk'),comm:money('bulkComm')}},'Guardar '+text('units')+' unidades de '+text('title'));
        }
        if(tab===2){
          if(!$('confirm')?.checked)throw Error('Confirma que la venta se cobró y no existe como pedido web.');
          submit({op:'retail',n:Number(text('units')),date:text('date'),price:money('price'),comm:money('comm'),confirmed:true},
            'Registrar '+text('units')+' × '+usd(money('price'))+' de '+p.title+' como venta física cobrada');
        }
      }catch(err){message(err.message);}
    });
    if(state?.message)message(state.message,true);
    if(state?.code){
      $('oneTime').innerHTML=field('issued','Código personal · cópialo ahora',state.code,'readonly');
      $('issued').select();
    }
    state=null;
  }
  async function perform(work){
    if(busy||disposed)return;
    busy=true;
    root.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);
    message('Comprobando datos…',true);
    try{await work();if(!disposed)$('notice').hidden=true;}
    catch(err){if(!disposed)message(err instanceof TypeError||err.name==='TimeoutError'?'No se pudo confirmar. Actualiza antes de repetir.':err.message);}
    finally{busy=false;if(!disposed)root.querySelectorAll('button,input,select').forEach(el=>el.disabled=false);}
  }
  function submit(payload,description){
    if(busy||disposed||!confirm('¿'+description+'?'))return;
    perform(async()=>{
      const r=await request({...payload,lot:li,item:ix,revision:data.revision});
      if(disposed)return;
      const newLi=li<0?data.lots.length:li;
      const newIx=ix<0?(data.lots[newLi]?.items.length||0):ix;
      refresh({tab,li:newLi,ix:newIx,person,code:r.code,message:'Cambios guardados. Versión '+r.revision+'.'});
    });
  }
  toggle.hidden=false;
  toggle.onclick=()=>switchView(root.hidden);
  if(state)switchView(true);
  return ()=>{disposed=true;state=null;root.hidden=true;root.replaceChildren();toggle.hidden=true;toggle.onclick=null;toggle.setAttribute('aria-expanded','false');label.textContent='Abrir panel de gestión';};
};
