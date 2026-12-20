import {api} from './sales-api.mjs';

export function openRequest(button,owner){
 const data=JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
 const row=(data['@graph']||[data]).find(n=>n['@type']==='Product');
 if(!row?.sku)throw Error('missing sku');
 const item=document.querySelector('h1').textContent.trim().slice(0,110);
 const form=document.createElement('form');
 form.style.cssText='width:100%;background:var(--soft);color:var(--ink);border-radius:16px;margin:16px 0;padding:18px;display:grid;gap:12px;line-height:1.45';
 form.innerHTML='<strong>Aviso de disponibilidad</strong><label>Tu WhatsApp<input type="tel" autocomplete="tel" required pattern="[+0-9 \\(\\)\\-]{8,22}" maxlength="22" placeholder="+53" style="display:block;width:100%;padding:12px;border-radius:8px;border:1px solid #8194ad;font-size:16px"></label>'+
 '<label><input type="checkbox" required> Autorizo a Para Tu Hogar a contactarme por WhatsApp cuando vuelva este producto. La solicitud se conserva hasta 30 días.</label>'+
 '<small role="status"></small><button class="btn buy" type="submit">Solicitar aviso</button><button class="btn wa" type="button">Cancelar</button>';
 const close=form.querySelector('[type=button]'),submit=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
 close.onclick=()=>{form.remove();button.hidden=false;button.style.display='';button.focus()};
 button.hidden=true;button.style.display='none';
 button.closest('.actions').after(form);
 form.querySelector('input').focus();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  close.disabled=submit.disabled=true;
  try{
   await api('interest',{owner,product:String(row.sku),permission:true,phone:form.querySelector('input').value,request:'Avisar cuando vuelva · '+item.replace(/[<>]/g,'')});
   status.textContent='Solicitud recibida. Si vuelve en los próximos 30 días, el equipo podrá avisarte. No es una reserva.';
   form.replaceChildren(status);form.reset();
  }catch(error){status.textContent=error.message||'Comprueba la conexión y vuelve a intentarlo.'}
  finally{close.disabled=submit.disabled=false}
 };
}
