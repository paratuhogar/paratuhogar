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
 let picked,opened=false,loading=false
 function render(){
  const banner=$('sala-banner')
  if(!banner)return
  const rows=available(),internal=isGestorCatalogMode()||localStorage.getItem('pth_session')
  banner.hidden=!!internal||!rows.length||!!catalogLoadError
  if(banner.hidden){$('sala-modal')?.close();return}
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
 async function open(id){
  if(loading)return
  loading=true
  try{
   const {openViewer}=await import('./sala-viewer.mjs')
   openViewer(id,{available,sizes,source,track})
  }catch{alert('No se pudo abrir la sala 3D. Comprueba tu conexión e inténtalo de nuevo.')}
  finally{loading=false}
 }
 return {render,detail,models,size:p=>sizes.get(p.id)}
})()
