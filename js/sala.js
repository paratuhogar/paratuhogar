window.PTHSala=(()=>{
 const $=id=>document.getElementById(id)
 const sizes=new Map([
 ['792c93c8-e59f-4d2e-a830-4aa9b1cb9ae5',32],
 ['b27478c0-c400-476b-8fec-d0ed273c1dea',43],
 ['11fd6677-0e82-4f19-814c-502d40a26443',70]
 ])
 const track=name=>window.PTHAnalytics?.event('sala_'+name)
 const models=products=>products.filter(p=>sizes.has(p.id)&&String(p.disponible).trim().toUpperCase()==='SI'&&p.precio>0&&p.categoria?.trim().toUpperCase()==='SMART TV').sort((a,b)=>sizes.get(a.id)-sizes.get(b.id))
 const available=()=>navigator.onLine===false?[]:models(productosRaw)
 const source=new URLSearchParams(location.search),requested=source.get('sala')
 let picked,opened=false,active
 function render(){
  const banner=$('sala-banner')
  if(!banner)return
  const rows=available(),internal=isGestorCatalogMode()||localStorage.getItem('pth_session')
  banner.hidden=!!internal||!rows.length||!!catalogLoadError
  if(banner.hidden){active?.close();return}
  const selected=rows.find(p=>p.id===picked)||rows.find(p=>sizes.get(p.id)===43)||rows[0]
  picked=selected.id
  $('sala-sizes').replaceChildren(...rows.map(p=>{
   const b=document.createElement('button')
   b.type='button';b.textContent=sizes.get(p.id)+'″';b.setAttribute('aria-pressed',String(p===selected))
   b.onclick=()=>{picked=p.id;render();$('sala-sizes').querySelector('[aria-pressed=true]').focus({preventScroll:true});track('comparar')}
   return b
  }))
  const n=sizes.get(picked)
  $('sala-panel').style.setProperty('--diagonal',n)
  $('sala-caption').textContent='Ancho aprox. '+Math.round(n*2.54*16/Math.sqrt(337))+' cm'
  $('sala-price').textContent=n+'″ · '+getPublicProductPrice(selected)
  $('sala-try').onclick=()=>open(picked)
 }
 function detail(p,internal){
  $('sala-detail')?.remove()
  if(internal||!available().some(x=>x.id===p.id))return
  const button=document.createElement('button')
  button.id='sala-detail';button.type='button';button.textContent='Ver en mi sala · 3D'
  button.onclick=()=>open(p.id)
  $('detail-primary-actions')?.before(button)
  if(!opened&&requested===String(sizes.get(p.id))){
   opened=true;queueMicrotask(()=>{if(selectedProduct===p)open(p.id)})
  }
 }
 function open(id){
  const rows=available()
  if(active||localStorage.getItem('pth_session')||!rows.some(p=>p.id===id))return
  const d=document.createElement('dialog'),f=document.createElement('iframe'),close=document.createElement('button')
  active=d;d.id='sala-modal';close.type='button';close.textContent='Cerrar ×';close.onclick=()=>d.close()
  f.title='Simulador de televisores';f.allow='xr-spatial-tracking; camera'
  const data=rows.map(p=>[sizes.get(p.id),getPublicProductPrice(p),p.garantia?window.PTHCheckoutForm.warrantyLabel(p.garantia):'',p.mensajeria||'Consultar entrega'])
  f.src='/sala/index.html?tv='+sizes.get(id)+'#'+encodeURIComponent(JSON.stringify(data))
  function receive(e){
   if(e.source!==f.contentWindow||e.origin!==location.origin||!d.open)return
   const {action,size}=e.data||{}
   if(action==='close'){d.close();return}
   const p=available().find(row=>sizes.get(row.id)===size)
   if(!p||localStorage.getItem('pth_session'))return
   if(['camara','comparar','foto','video'].includes(action)){track(action);return}
   if(action==='share'||action==='photoLink'){
    const url=new URL(customerProductPath(p),location.origin)
    url.pathname='/';url.searchParams.set('search',p.nombre);url.searchParams.set('sala',size)
    if(source.get('ref')===url.searchParams.get('ref')&&source.get('search')===p.nombre&&requested===String(size)&&/^[a-z0-9]{7}$/.test(source.get('ms')))url.searchParams.set('ms',source.get('ms'))
    f.contentWindow.postMessage({link:url.href,photoSize:action==='photoLink'?size:null},location.origin)
    if(action==='share')track('enlace')
    return
   }
   if(!['detail','cart','ask'].includes(action))return
   d.close()
   if(selectedProduct!==p||$('detail-modal').classList.contains('hidden'))openDetail(p.nombre,false,false,p.id)
   if(selectedProduct!==p)return
   if(action==='ask'){consultSelectedProduct();track('consulta')}
   if(action==='cart'){
    const qty=()=>cart.filter(item=>item.id===p.id).reduce((total,item)=>total+item.qty,0)
    const before=qty();addItemToCart()
    if(qty()>before)track('carrito')
   }
  }
  const focus=document.activeElement
  window.addEventListener('message',receive)
  d.onclose=()=>{window.removeEventListener('message',receive);d.remove();active=null;if(focus?.isConnected)focus.focus({preventScroll:true})}
  d.append(close,f);document.body.append(d);d.showModal();track('abrir')
 }
 return {render,detail,models,size:p=>sizes.get(p.id)}
})()
