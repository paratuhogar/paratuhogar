import {$,esc,money,copy,whatsapp,panel,css} from './sales-api.mjs'
import {makeQR,drawPoster,downloadPNG} from './sala-poster.mjs'

const insights='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/studio-insights'
const size=p=>PTHSala.size(p)
const label=p=>(size(p)===70?'LG':'Selectron')+' '+size(p)+'″'
const help=`<details class="tv-help"><summary>Cómo vender con realidad aumentada</summary>
<ol><li>Pregunta por el ancho de la pared, el mueble y la distancia al sofá. Explica que la vista es orientativa. Confirma las medidas con una cinta, incluido el marco.</li>
<li>Pulsa «Ver televisor en 3D» y compara tamaños. Toca «Usar este modelo» para preparar tu enlace. Comprueba tu firma, el precio y el QR antes de difundirlo. Usa el enlace en un chat y el QR en un cartel.</li>
<li>Pide al cliente que abra el enlace en Chrome, pulse «Ver en mi sala con la cámara» y mueva el móvil despacio hasta que pueda colocar el equipo. Si la cámara no es compatible, puede comparar en la sala 3D.</li>
<li>Pregunta qué tamaño prefiere y confirma disponibilidad, garantía y entrega. Si quiere pensarlo, acuerda cuándo retomar la conversación. Nunca publiques fotos de su casa sin permiso.</li></ol>
<details><summary>Práctica · ¿Sirve el QR de un compañero?</summary><p>Usa el que generaste con tu cuenta. El QR identifica a quien preparó el enlace. Abre la vista de cliente y comprueba tu contacto sin hacer un pedido.</p></details></details>`

// The preview only exchanges an allowed screen size. No link, cart or visit is created.
export function preview(products,preferred,active,use){
 const list=PTHSala.models(products)
 const chosen=list.find(p=>p.id===preferred)||list.find(p=>size(p)===43)||list[0]
 if(!active()||!chosen||document.getElementById('tv-preview'))return
 css('sala-preview')
 const box=document.createElement('dialog'),frame=document.createElement('iframe'),close=document.createElement('button')
 box.id='tv-preview';box.setAttribute('aria-label','Vista previa del televisor en 3D')
 close.type='button';close.textContent='Cerrar ×';close.onclick=()=>box.close()
 frame.title='Televisor en 3D · Demostración';frame.allow='xr-spatial-tracking; camera'
 const data=list.map(p=>[size(p),money(p.precio)])
 frame.src='/sala/index.html?vista=gestor&tv='+size(chosen)+'#'+encodeURIComponent(JSON.stringify(data))
 const check=()=>{if(!active())box.close()}
 const receive=e=>{
  if(e.origin!==location.origin||e.source!==frame.contentWindow||!box.open)return
  if(!active()||e.data?.action==='close'){box.close();return}
  if(e.data?.action!=='use')return
  const product=list.find(p=>size(p)===e.data.size)
  if(product){box.close();use(product)}
 }
 const focus=document.activeElement
 window.addEventListener('message',receive)
 window.addEventListener('pth:session-changed',check)
 window.addEventListener('storage',check)
 box.onclose=()=>{
  window.removeEventListener('message',receive)
  window.removeEventListener('pth:session-changed',check)
  window.removeEventListener('storage',check)
  box.remove()
  if(focus?.isConnected&&active())focus.focus({preventScroll:true})
 }
 box.append(close,frame);document.body.append(box);box.showModal()
}

export function openStudio(studio){
 const account=studio.profile,token=studio.token
 if(studio.expired||!account||!token||token!==PTHSecureData.token()||PTHSecureData.accountId()!==account.id)return
 const box=panel('Magic Studio · Vende en 3D')
 box.innerHTML='<header><h2>Magic Studio</h2><button aria-label="Cerrar">✕</button></header><main></main>'
 $('button',box).onclick=()=>box.close()
 const active=()=>box.open&&!studio.expired&&token===PTHSecureData.token()&&account.id===PTHSecureData.accountId()
 const check=()=>{if(!active())box.close()}
 window.addEventListener('pth:session-changed',check)
 window.addEventListener('storage',check)
 box.onclose=()=>{window.removeEventListener('pth:session-changed',check);window.removeEventListener('storage',check)}
 mount($('main',box),{account,client:studio.client,products:studio.products,active,preferred:[...studio.selected][0]})
}

// One short URL per prepared model. All formats and messages reuse its publication ID.
async function register(client,account,p,active){
 const chars='abcdefghjkmnpqrstuvwxyz23456789'
 const dest=new URL(PTHAffiliate.link('https://paratuhogar.org/',account))
 dest.searchParams.set('search',p.nombre)
 dest.searchParams.set('sala',size(p))
 for(let i=0;i<3&&active();i++){
  const slug=Array.from(crypto.getRandomValues(new Uint32Array(7)),n=>chars[n%chars.length]).join('')
  dest.searchParams.set('ms',slug)
  const {error}=await client.from('short_links').insert([{slug,original_url:dest.href,gestor:account.nombre}]).abortSignal(AbortSignal.timeout(10000))
  if(!error)return 'https://paratuhogar.org/?s='+slug
  if(error.code!=='23505')break
 }
 throw Error('No se pudo guardar el enlace. Comprueba la conexión e inténtalo otra vez.')
}

export function mount(body,{account,client,products,active,preferred}){
 css('sala-sales')
 const models=PTHSala.models(products)
 const get=q=>$(q,body)
 body.innerHTML=`<div class="tv-sell">
 <h3>Vende en 3D</h3><p>Invita al cliente a probar el televisor en su propia sala.</p>
 <section class="tv-prepare">
 <label>Televisor<select data-model>${models.map(p=>'<option value="'+esc(p.id)+'">'+esc(label(p)+' · '+money(p.precio))+'</option>').join('')}</select></label>
 <div class="tools"><button data-tv-preview type="button" aria-haspopup="dialog">Ver televisor en 3D</button></div>
 <small data-seller></small><div class="tools"><button class="primary" data-create>Preparar enlace y QR</button></div>
 <p role="status" data-status></p>
 <div data-ready hidden><div class="tv-link"><div data-qr></div><div><b>Enlace de tu tienda</b><input readonly aria-label="Enlace 3D"><div class="tools"><button data-copy>Copiar enlace</button><button data-code>Descargar QR</button></div></div></div>
 <label>Mensaje de WhatsApp<select data-tone><option>Primer contacto</option><option>Estado</option><option>Seguimiento</option></select></label>
 <textarea rows="5" aria-label="Mensaje editable"></textarea><div class="tools"><button data-chat class="primary">Abrir WhatsApp</button><button data-text>Copiar mensaje</button></div>
 <h3>Magic Studio · Anuncio 3D</h3>
 <div class="tv-creative"><canvas data-poster aria-label="Anuncio con nombre, precio, contacto y QR"></canvas><div>
 <label>Formato<select data-format><option value="1920">Historia o estado · 9∶16</option><option value="1350">Publicación · 4∶5</option><option value="1080">Cuadrado · 1∶1</option></select></label>
 <div class="tools"><button data-png class="primary">Descargar anuncio</button><button data-share>Compartir imagen</button></div>
 <small>Revisa el contacto y el precio antes de compartir. En el mismo móvil conviene enviar también el enlace.</small>
 </div></div></div></section>
 <details data-results><summary>Mis resultados · 30 días</summary><div data-metrics aria-live="polite"></div><button data-refresh>Actualizar resultados</button></details>
 ${help}</div>`
 const model=get('[data-model]'),ready=get('[data-ready]'),create=get('[data-create]'),status=get('[data-status]'),poster=get('[data-poster]')
 const signature=PTHAffiliate.publicName(account),phone=String(account.telefono||'').replace(/\D/g,'')
 const contact=phone.length===8?'53'+phone:phone
 const sign=[signature,contact?'+'+contact:''].filter(Boolean).join(' · ')
 const notices=text=>status.textContent=text
 if(models.length){
  model.value=(models.find(p=>p.id===preferred)||models.find(p=>size(p)===43)||models[0]).id
  get('[data-seller]').textContent='Firma pública · '+sign
 }else{
  get('.tv-prepare').innerHTML='<p>Ahora no hay televisores compatibles disponibles para tu cuenta. Puedes consultar tus resultados anteriores.</p>'
 }
 let campaign
 if(models.length){
  const items=new Map()
  const text=get('textarea'),tone=get('[data-tone]'),format=get('[data-format]')
  const valid=()=>active()&&campaign&&campaign.p.id===model.value&&campaign.expires>Date.now()
  function guard(fn){return async()=>{
   if(!valid()){if(active()){ready.hidden=true;notices('Vuelve a preparar el enlace para comprobar el precio.')}return}
   try{await fn()}catch(e){if(active()&&e.name!=='AbortError')notices('No se pudo completar. Descarga el anuncio y copia el enlace.')}
  }}
  function message(){
   const {p}=campaign
   const name=label(p)+' · '+money(p.precio)
   const widths=Math.round(size(p)*2.54*16/Math.sqrt(337))
   text.value=[
    '¿Cómo quedaría este '+name+' en tu pared? Abre el enlace y compáralo en 3D. Si tu móvil es compatible, prueba la cámara. Dime tu zona y te confirmo la entrega.',
    '📺 '+name+'\nPruébalo en tu sala antes de comprar. La pantalla mide unos '+widths+' cm de ancho, sin marco. Escríbeme para confirmar disponibilidad.',
    '¿Pudiste probar el '+name+'? ¿Te gustó ese tamaño o prefieres comparar otro? Si quieres, te confirmo el total con la entrega.'
   ][tone.selectedIndex]+'\n'+campaign.link+'\n'+sign
  }
  function paint(){drawPoster(poster,Number(format.value),campaign,sign)}
  function show(item){
   campaign=item
   const {qr,link}=item
   get('[data-qr]').replaceChildren(qr);get('input[readonly]').value=link
   message();paint();ready.hidden=false;create.textContent='Comprobar precio'
   notices('Tu enlace está listo. El modelo y el contacto aparecen en el anuncio.')
  }
  model.onchange=()=>{
   const cached=items.get(model.value)
   if(cached&&cached.expires>Date.now()){show(cached);return}
   campaign=null;ready.hidden=true;create.textContent='Preparar enlace y QR';notices('')
  }
  get('[data-tv-preview]').onclick=()=>preview(models,model.value,active,p=>{
   if(p.id!==model.value){model.value=p.id;model.onchange()}
   create.focus({preventScroll:true})
  })
  create.onclick=async()=>{
   if(!active()||create.disabled)return
   ready.hidden=true;get('[data-tv-preview]').disabled=model.disabled=create.disabled=true;notices('Comprobando precio y disponibilidad…')
   try{
    await Promise.all([window.qrcode||PTHAssets.load('offerQR'),window.PTHStudioJobs||PTHAssets.load('sellerComparison')])
    if(!active())return
    const fresh=await PTHStudioJobs.catalogue(client,AbortSignal.timeout(15000),{ids:[model.value]})
    if(!active())return
    const p=PTHSala.models(fresh.products).find(row=>row.id===model.value)
    if(fresh.profile.id!==account.id||PTHAffiliate.publicName(fresh.profile)!==signature||String(fresh.profile.telefono||'').replace(/\D/g,'')!==phone)throw Error('Cambió tu perfil. Abre de nuevo la herramienta.')
    if(!p)throw Error('Este modelo ya no está disponible para tu cuenta. Elige otro.')
    model.selectedOptions[0].textContent=label(p)+' · '+money(p.precio)
    const old=items.get(p.id)
    const link=old?.p.nombre===p.nombre?old.link:await register(client,account,p,active)
    if(!active())return
    const item={p,link,qr:makeQR(link),label:label(p),expires:Date.now()+300000}
    items.set(p.id,item);show(item)
   }catch(e){items.delete(model.value);campaign=null;create.textContent='Preparar enlace y QR';if(active())notices(e.message||'No se pudo comprobar el catálogo.')}
   finally{get('[data-tv-preview]').disabled=model.disabled=create.disabled=false}
  }
  tone.onchange=guard(message);format.onchange=guard(paint)
  get('[data-copy]').onclick=guard(async()=>{await copy(campaign.link);notices('Enlace preparado.')})
  get('[data-code]').onclick=guard(()=>downloadPNG(campaign.qr,'QR-'+size(campaign.p)))
  get('[data-png]').onclick=guard(()=>downloadPNG(poster,'ParaTuHogar-'+size(campaign.p)+'-'+poster.height))
  function prepared(){return (text.value.includes(campaign.link)?text.value:text.value.trim()+'\n'+campaign.link)}
  get('[data-chat]').onclick=guard(()=>whatsapp(prepared()))
  get('[data-text]').onclick=guard(async()=>{await copy(prepared());notices('Mensaje preparado.')})
  get('[data-share]').hidden=!navigator.canShare
  get('[data-share]').onclick=guard(async()=>{
   const blob=await new Promise(resolve=>poster.toBlob(resolve,'image/png'))
   if(!valid()||!blob)return
   const files=[new File([blob],'ParaTuHogar.png',{type:'image/png'})]
   if(!navigator.canShare({files}))throw Error()
   await navigator.share({files,text:prepared()})
  })
 }
 const refresh=get('[data-refresh]'),metrics=get('[data-metrics]')
 get('[data-results]').ontoggle=e=>{if(e.target.open&&!metrics.textContent)refresh.click()}
 refresh.onclick=async()=>{
  if(!active()||refresh.disabled)return
  refresh.disabled=true;metrics.textContent='Consultando tus publicaciones…'
  try{
   const response=await fetch(insights,{method:'POST',headers:{authorization:'Bearer '+PTHSecureData.token(),'Content-Type':'application/json'},body:JSON.stringify({action:'sala-stats'}),cache:'no-store',signal:AbortSignal.timeout(10000)})
   if(!response.ok)throw Error()
   const {rows}=await response.json()
   if(!active())return
   const counts=[['visits','Visitas'],['opens','Visor'],['camera','Cámara'],['compare','Comparación'],['photo','Foto'],['ask','Consultas'],['cart','Carrito'],['orders','Pedidos'],['delivered','Entregados']]
   metrics.innerHTML=(rows.length?rows.map(row=>'<h3>'+esc(row.product)+'</h3><dl>'+counts.map(([key,title])=>'<div><dt>'+title+'</dt><dd>'+esc(row[key])+'</dd></div>').join('')+'</dl>').join(''):'<p>Aún no hay visitas registradas para tus enlaces 3D.</p>')+
    '<small>Por modelo del enlace, con permiso del visitante. Cada acción cuenta una vez por visita. Consultas indica aperturas del formulario. Los pedidos requieren un recibo verificado para el televisor anunciado. Solo los entregados acreditan la entrega.</small>'
  }catch{if(active())metrics.textContent='No se pudieron cargar tus resultados. Puedes seguir preparando anuncios.'}
  finally{refresh.disabled=false}
 }
}
