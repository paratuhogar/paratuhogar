(async()=>{
 const owner=PTHGestorInvitation.current();
 if(!owner)return;
 const select=q=>document.querySelector(q);
 select('#principal-estimate').style.display='none';select('#principal-estimate').hidden=true;
 select('#principal-examples .section-head').textContent='Consulta las comisiones de estos productos con tu gestor.';
 for(const line of document.querySelectorAll('#principal-examples a.card p')){
  // Keep the two data fields read by sales-trial before DOMContentLoaded.
  const split=line.querySelector('br');
  if(split){split.nextSibling.textContent='';split.nextElementSibling.hidden=true;split.remove();}
 }
 select('.hero h1').textContent='Vende con tu equipo desde el móvil';
 select('.hero-copy').textContent='Solicita acceso gratis. Tu gestor revisa tus pedidos y te paga la comisión acordada por cada venta entregada.';
 select('#principal-estimate').insertAdjacentHTML('afterend',`<div class="card">
 <h3>Calcula tu comisión</h3><p>Pregunta al gestor cuánto te corresponde por unidad. Este ejemplo no garantiza ingresos.</p>
 <label>Comisión acordada en USD<input id="unit" type="number" min="0" max="100000" step="0.01" inputmode="decimal"></label>
 <label>Unidades entregadas<input id="units" type="number" min="1" max="99" value="1"></label>
 <strong id="estimate" aria-live="polite"></strong></div>`);
 select('#unit').oninput=select('#units').oninput=()=>{
  const unit=select('#unit'),qty=select('#units');
  select('#estimate').textContent=unit.value&&qty.value&&unit.validity.valid&&qty.validity.valid?(unit.valueAsNumber*qty.valueAsNumber).toFixed(2)+' USD':'Comprueba los importes.';
 };
 const answers=document.querySelectorAll('.faq-a');
 answers[1].textContent='Pide a tu gestor la comisión asignada a cada producto antes de ofrecerlo.';
 answers[4].textContent='Acuerda con tu gestor el pago de las ventas entregadas. Conserva el recibo.';
 answers[6].textContent='Tu gestor revisará la solicitud. Una vez aprobada, entra con tu teléfono y tu contraseña personal.';
 const src=new URLSearchParams(location.search).get('canal')||'pagina';
 const channel=/^[a-z0-9-]{1,24}$/.test(src)?src:'pagina';
 try{sessionStorage.setItem('pth-channel:'+owner,channel);}catch{}
 try{
  const script=document.createElement('script');script.src='js/secure-data.js?v=20261226-team';
  await new Promise((ok,fail)=>{script.onload=ok;script.onerror=fail;document.head.append(script);});
  const client=PTHSecureData.publicInvitationClient;
  const g=await PTHGestorInvitation.verify(client);
  select('.hero h1').textContent=(g.nombre_publico||g.nombre)+' te invita a su equipo';
  const tel=String(g.telefono||'').replace(/\D/g,'');
  if(tel){
   const a=document.createElement('a');a.className='btn btn-light';a.textContent='Hablar por WhatsApp';
   a.href='https://wa.me/'+(tel.length===8?'53':'')+tel+'?text='+encodeURIComponent('Me interesa tu equipo de Para Tu Hogar. ¿Cómo se pagan las comisiones?');
   select('.hero-actions').append(a);
  }
  const key='pth-visit:'+owner+':'+channel;
  if(sessionStorage.getItem(key))return;
  const result=await PTHSecureData.team({operation:'visit',owner,channel});
  if(!result.error)sessionStorage.setItem(key,'1');
 }catch{/* El registro vuelve a validar al gestor antes de enviar. */}
})();
