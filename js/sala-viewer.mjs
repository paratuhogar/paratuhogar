export function openViewer(id,{available,sizes,source,track}){
  const $=id=>document.getElementById(id)
  const requested=source.get('sala')
  const rows=available()
  if($('sala-modal')||localStorage.getItem('pth_session')||!rows.some(p=>p.id===id))return
  const d=document.createElement('dialog'),f=document.createElement('iframe'),close=document.createElement('button')
  d.id='sala-modal';close.type='button';close.textContent='Cerrar ×';close.onclick=()=>d.close()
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
  d.onclose=()=>{window.removeEventListener('message',receive);d.remove();if(focus?.isConnected)focus.focus({preventScroll:true})}
  d.append(close,f);document.body.append(d);d.showModal();track('abrir')
 }
