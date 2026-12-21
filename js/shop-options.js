// Optional zone picker and comparison. Use the same available products and rates as checkout.
window.PTHShopOptions = function({mode,p,related,icon,text,photo,rate,costLabel,money,field,value,ask,setZone}) {
  if(isGestorCatalogMode()||document.getElementById('sf-options-dialog'))return;
  const dlg=document.createElement('dialog');
  dlg.id='sf-options-dialog';
  dlg.setAttribute('aria-labelledby','sf-options-title');
  const $=s=>dlg.querySelector(s);
  document.body.append(dlg);
  let other;
  const close=()=>dlg.close();
  window.addEventListener('pth:session-changed',close);
  dlg.onclose=()=>{window.removeEventListener('pth:session-changed',close);dlg.remove()};
  function paint(title,body){
    dlg.innerHTML=`<div class="sf-row sf-opts-heading"><h2 id="sf-options-title">${title}</h2>
      <button type="button" aria-label="Cerrar">${icon('close')}</button></div>${body}`;
    $('.sf-opts-heading button').onclick=close;
    if(!dlg.open)dlg.showModal();
    dlg.scrollTop=0;
  }
  const usd=n=>money(n)+' USD';
  function zone(){
    const areas=Object.keys(tarifasMensajeria).sort((a,b)=>a.localeCompare(b,'es'));
    if(!areas.length){
      paint('Zona de entrega','<p>Aún no se han cargado las tarifas. Puedes volver a intentarlo o consultar a tu comercial.</p><button class="sf-primary" id="sf-reload">Cargar tarifas</button><button class="sf-green" id="sf-help">Consultar mensajería</button>');
      $('#sf-reload').onclick=async e=>{
        e.currentTarget.disabled=true;
        try{await loadTarifasMensajeria()}finally{if(dlg.open)zone()}
      };
      $('#sf-help').onclick=()=>{close();ask(p)};
      return;
    }
    paint('Costo de mensajería',`<p>Elige dónde recibirías el pedido. Usaremos esta zona para la mensajería ordinaria. Podrás cambiarla en Entrega.</p>
      <label>Municipio<select id="sf-area"><option value="">Seleccionar municipio</option></select></label>
      <label>Localidad o reparto<select id="sf-place"></select></label>
      <div id="sf-quote" class="sf-pricebox" aria-live="polite"></div>
      <button type="button" class="sf-primary" id="sf-accept">Usar esta zona</button>
      <button type="button" class="sf-green" id="sf-help">${icon('wa')} Consultar a mi comercial</button>`);
    const area=$('#sf-area'),loc=$('#sf-place'),accept=$('#sf-accept'),box=$('#sf-quote');
    areas.forEach(v=>area.add(new Option(v,v)));
    area.value=value('municipio');
    function quote(){
      accept.disabled=!area.value||!loc.value||!!window.PTHPendingCheckoutUI?.cartLocked();
      if(accept.disabled){
        box.textContent=window.PTHPendingCheckoutUI?.cartLocked()?'El pedido está pendiente de confirmación.':'Elige municipio y reparto para ver los costos.';
        return;
      }
      const lines=p?[{...p,qty:1}]:cart;
      if(!lines.length){
        const tariff=tarifasMensajeria[area.value]?.[loc.value];
        box.innerHTML='<b>Mensajería ordinaria</b>'+[['Pequeño','pq'],['Mediano','md'],['Grande','gr']].map(([title,k])=>{
          const raw=tariff?.[k],n=Number(raw);
          return `<div class="sf-row">${title}<b>${costLabel(String(raw??'').trim()&&Number.isFinite(n)&&n>=0?n:null)}</b></div>`
        }).join('')+'<small>Tarifas base. El importe del pedido depende de los equipos y las cantidades.</small>';
        return;
      }
      const {shipping,total,equipment}=window.PTHCheckoutForm.estimate({lines,municipio:area.value,localidad:loc.value,tariffs:tarifasMensajeria});
      box.innerHTML=`<div class="sf-row"><span>${p?text(p.nombre)+' · 1 unidad':'Equipos en el pedido'}</span><b>${usd(equipment)}</b></div>
       <div class="sf-row"><span>Mensajería ordinaria</span><b>${costLabel(shipping)}</b></div>
       ${total===null?'<small>No hay tarifa para esta combinación. Consulta a tu comercial antes de hacer el pedido.</small>':`<div class="sf-row sf-sum">Total estimado<b>${usd(total)}</b></div>`}`;
    }
    function places(){
      loc.replaceChildren(new Option('Seleccionar reparto',''));
      Object.keys(tarifasMensajeria[area.value]||{}).sort((a,b)=>a.localeCompare(b,'es')).forEach(v=>loc.add(new Option(v,v)));
      loc.disabled=!area.value;quote();
    }
    area.onchange=places;loc.onchange=quote;places();loc.value=value('localidad');quote();
    accept.onclick=()=>{
      if(accept.disabled||!tarifasMensajeria[area.value]?.[loc.value]||isGestorCatalogMode())return;
      setZone(area.value,loc.value);
      if(mode==='compare')compare();else close();
    };
    $('#sf-help').onclick=()=>{close();ask(p,undefined,[loc.value,area.value].filter(Boolean).join(', '))};
  }
  function compare(){
    const available=related(p);
    if(!available.length||isGestorCatalogMode()){close();return}
    if(!available.includes(other))other=available.reduce((closest,v)=>Math.abs(v.precio-p.precio)<Math.abs(closest.precio-p.precio)?v:closest);
    const products=[p,other],costs=products.map(rate),totals=products.map((v,i)=>costs[i]===null?null:Number(v.precio)+costs[i]);
    const row=(name,vals)=>`<div class="sf-compare-row"><small>${name}</small><div class="sf-duo">${vals.map(v=>`<b>${text(v)}</b>`).join('')}</div></div>`;
    const capacity=products.map(v=>v.nombre.match(/\d+(?:[.,]\d+)?\s*(?:pies|kg|litros|toneladas|pulgadas|btu|kwh|kw|w|l)\b/i)?.[0]);
    const whole=window.PTHCheckoutForm.isWholesale(p),diff=totals.includes(null)?null:Math.abs(totals[0]-totals[1]);
    paint('Compara los equipos',`<div class="sf-row"><button id="sf-pick" ${whole?'hidden':''}>${icon('pin')} ${text(value('localidad')||'Elegir zona')} ${icon('down')}</button><small>1 unidad por opción</small></div>
      <label>Comparar con<select id="sf-alternative"></select></label><div class="sf-duo">
      ${products.map(v=>`<div><div class="sf-pair-photo">${photo(v)}</div><b>${text(v.nombre)}</b></div>`).join('')}</div>
      <div class="sf-duo sf-compare-totals">${products.map((v,i)=>`<div><small>${window.PTHCheckoutForm.requiresPickup(v)?'Total al recoger':'Total con entrega'}</small>${totals[i]===null?'<span>Por confirmar</span>':`<strong>${usd(totals[i])}</strong>`}</div>`).join('')}</div>
      ${capacity.every(Boolean)?row('Capacidad',capacity):''}
      ${row('Garantía',products.map(v=>window.PTHCheckoutForm.warrantyLabel(v.garantia)))}
      ${row('Precio del equipo',products.map(v=>usd(v.precio)))}
      ${row('Entrega',products.map((v,i)=>window.PTHCheckoutForm.requiresPickup(v)?'Solo recogida en almacén':'Ordinaria · '+costLabel(costs[i])))}
      <div class="sf-duo">${products.map((v,i)=>`<button type="button" class="sf-primary" data-index="${i}" aria-label="Añadir ${text(v.nombre)}">${icon('plus')} Añadir</button>`).join('')}</div>
      ${diff?`<p class="sf-save">Ahorras ${usd(diff)} con ${text(products[totals[0]<totals[1]?0:1].nombre)}.</p>`:''}
      <button class="sf-green" id="sf-help">${icon('wa')} Preguntar a mi comercial</button>`);
    window.PTHMiniPhotos?.watch(dlg);
    const select=$('#sf-alternative');
    available.forEach((v,i)=>select.add(new Option(v.nombre,String(i),false,v===other)));
    select.onchange=()=>{other=available[Number(select.value)];compare()};
    $('#sf-pick').onclick=zone;
    $('#sf-help').onclick=()=>{close();ask(p,other)};
    for(const b of dlg.querySelectorAll('[data-index]'))b.onclick=()=>{
      const chosen=products[Number(b.dataset.index)];
      if(isGestorCatalogMode()||!productosRaw.includes(chosen)||!isProductCurrentlyAvailable(chosen)){
        close();return alert('Comprueba la disponibilidad del equipo en el catálogo actualizado.');
      }
      close();
      const original=selectedProduct;
      selectedProduct=chosen;
      addItemToCart();
      if(!document.getElementById('detail-modal').classList.contains('hidden'))selectedProduct=original;
    };
  }
  if(mode==='compare')compare();else zone();
};
