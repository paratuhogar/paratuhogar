import {api} from './sales-api.mjs';

const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export async function attachTracking(section,proof,id){
 if(!section?.isConnected||section.querySelector('[data-track]'))return;
 const row=document.createElement('div');row.dataset.track='';
 section.insertBefore(row,section.querySelector('.pth-receipt-close'));
 const button=(label,on)=>{const b=document.createElement('button');b.type='button';b.className='pth-connectivity-action';b.textContent=label;b.onclick=on;return b};
 async function load(){
  row.textContent='Preparando tu enlace privado…';
  try{
   const ticket=await api('ticket',{proof,...(uuid.test(id)?{id}:{})});
   if(!uuid.test(ticket?.id))throw Error();
   if(!row.isConnected)return;
   const a=document.createElement('a');
   a.className='pth-connectivity-action';a.textContent='Seguir pedido';
   a.href='/seguimiento.html#'+ticket.id;a.target='_blank';a.rel='noopener noreferrer';
   const copy=button('Copiar enlace privado',async()=>{
    try{await navigator.clipboard.writeText(a.href);copy.textContent='Enlace copiado'}catch{prompt('Copia el enlace privado',a.href)}
   });
   const info=document.createElement('small');
   info.textContent='Quien tenga el enlace podrá ver el estado del pedido durante 60 días.';
   row.replaceChildren(a,copy,info);
  }catch{row.replaceChildren(button('Reintentar enlace de seguimiento',load))}
 }
 await load();
}

export async function statusPage(){
 const id=location.hash.slice(1),result=document.getElementById('result'),update=document.getElementById('update');
 async function refresh(){
  update.disabled=true;result.textContent='Consultando el estado…';
  try{
   const data=uuid.test(id)?await api('status',{id}):null;
   if(!data?.states?.length){result.textContent='Este enlace ha vencido o está incompleto. Pide ayuda a tu comercial.';return}
   result.replaceChildren(...data.states.map((state,i)=>{
    const item=document.createElement('p');
    item.textContent=(data.states.length>1?'Entrega '+(i+1)+' · ':'')+state;return item
   }));
   document.getElementById('checked').textContent='Consultado a las '+new Date().toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
  }catch{result.textContent='No se pudo consultar tu pedido. Comprueba tu conexión y vuelve a intentarlo.'}
  finally{update.disabled=false}
 }
 update.onclick=refresh;
 await refresh();
}
