// Secondary catalogue enhancements. No supplier calls, prices or checkout writes.
import {$,esc,api,css,valid} from './sales-api.mjs';
let proposal,accepted;
let owner,settings,visit,request,version=0,detailId,only=false,items,reviewList=[];
const grid=$('#productos-container'),params=new URLSearchParams(location.search);
const uuid=id=>PTHAffiliate.uuid(id)?id:null;
const customer=()=>document.body.classList.contains('sf-customer')&&!isGestorCatalogMode();
const current=()=>customerStoreId();
function track(event,p){
 if(!owner||!customer()||params.get('vista')==='cliente'||owner!==current())return;
 api('event',{owner,event,...(event==='visit'&&PTHAffiliate.aftercare?.()&&PTHAffiliate.checkoutReference()===owner?{campaign:'posventa'}:{}),product:p?String(p.id):undefined}).catch(()=>{});
}
export function reset(){
 proposal=accepted=null;
 version++;detailId=owner=settings=request=items=null;only=false;reviewList=[];
 visit?.abort();visit=null;
 const recommended=$('#store-recommended');
 if(recommended){if(recommended.selected)recommended.parentNode.value='nuevo';recommended.remove()}
 for(const id of ['store-welcome','store-voices','store-detail','store-dialog'])document.getElementById(id)?.remove();
 delete document.body.dataset.shopTheme;document.body.style.removeProperty('--store-color');
}
export function inSelection(){return only&&!!items&&owner===current()}
export function orderSelection(){
 if(!owner||owner!==current())return null;
 if(!proposal)return inSelection()?uuid(params.get('seleccion')):null;
 return cart.some(row=>accepted?.has(row))?proposal.id:null;
}
export function arrange(list,filtered,sort){
 const el=$('#store-welcome');if(!el||owner!==current())return list;
 el.hidden=!el.childElementCount||(filtered&&!items);
 const title=$('#store-set-title',el);
 if(title)title.hidden=!only;
 const option=$('#store-recommended');
 if(option&&items)option.textContent=only?'En esta selección':'Recomendados';
 const action=$('#store-set',el);if(action)action.textContent=only?'Ver catálogo completo':'Ver selección';
 if(only&&items)list=list.filter(p=>items.has(String(p.id)));
 if(filtered||sort!=='recomendados'||!settings&&!only)return list;
 const picks=only?[...items.keys()]:(settings.picks||[]),cats=settings?.categories||[];
 const rank=p=>{
  const a=picks.indexOf(String(p.id)),c=cats.indexOf(p.categoria);
  if(a>=0)return a-30;
  if(c>=0)return c-6;
  return settings?.theme==='ofertas'&&p.precio<100?-1:0;
 };
 return list.slice().sort((a,b)=>Number(PTHCheckoutForm.isWholesale(a))-Number(PTHCheckoutForm.isWholesale(b))||rank(a)-rank(b));
}
function controls(area,rows,expanded=false){
 rows=rows.filter(r=>!/gestor/i.test(r.quote+' '+r.alias));
 area.innerHTML=rows.length?'<h3>Lo que cuentan los clientes</h3><div class="sv-opinions">'+rows.slice(0,expanded?rows.length:3).map(r=>{
  const p=productosRaw.find(x=>String(x.id)===r.product);
  return '<figure><figcaption>'+esc(r.alias)+' <span>✓ Compra verificada</span></figcaption><blockquote>“'+esc(r.quote)+'”</blockquote>'+
   (r.photo?'<button data-proof="'+esc(r.id)+'">Ver foto o captura</button>':'')+
   (p?'<button data-model="'+esc(r.product)+'">Ver '+esc(p.nombre)+' →</button>':'')+'</figure>'
 }).join('')+'</div>':'';
 if(rows.length>3){
  const button=document.createElement('button');
  button.textContent=expanded?'Mostrar menos opiniones':'Ver más opiniones ('+(rows.length-3)+')';
  button.setAttribute('aria-expanded',String(expanded));
  button.onclick=()=>{controls(area,rows,!expanded);if(expanded)area.scrollIntoView({block:'center'})};
  area.append(button);
 }
}
export async function actions(event){
 const btn=event.target.closest('button');if(!customer()||!btn)return;
 const p=productosRaw.find(x=>String(x.id)===btn.dataset.model);
 if(p){openDetail(p.nombre,false,false,p.id);return}
 if(btn.id==='store-set'){only=!only;showAllAvailableCatalogProducts();return}
 if(btn.dataset.proof||btn.dataset.intent){
  const v=version;
  try{
   const m=await import('./shop-actions.mjs');
   if(v===version&&customer()&&btn.isConnected)await m.action(btn,{owner,items,proposal,accept:rows=>{accepted=new Set(rows)},track,active:()=>v===version&&customer()&&owner===current()&&btn.isConnected});
  }catch{alert('No pudimos abrir esta opción. Comprueba la conexión.')}
 }
}
function monitor(e){
 const btn=e.target.closest('button,a'),type=btn?.dataset.shop;
 if(!btn||!customer())return;
 const model=btn.closest('.sf-card')?.dataset.name,p=productosRaw.find(q=>q.nombre===model);
 if(type==='add')track('cart',p);
 if(btn.matches('#sf-dialog [value=open]'))track('ask');
}
export async function start(){
 if(!customer())return;
 const id=current(),set=uuid(params.get('seleccion'));
 if(visit&&id===owner)return request;
 reset();owner=id;const v=version;visit=new AbortController();
 css('shop-community');
 const area=document.createElement('section');
 area.id='store-voices';area.className='sv';
 area.innerHTML='<div class="sv-feed"></div><div class="sv-actions"><button data-intent="interest">¿No encuentras lo que buscas?</button><button data-intent="recommend">Compartir tienda</button></div>';
 grid.after(area);
 const bar=document.createElement('section');bar.id='store-welcome';bar.className='sv';bar.hidden=true;
 grid.before(bar);
 const draft=!cart.length&&!PTHSecureData.accountId()&&lowConnectivity.readDraft(null);
 if(draft?.lines?.length&&!set){
  const reminder=document.createElement('section');reminder.className='sv';reminder.id='store-draft';
  reminder.innerHTML='<strong>Dejaste equipos en el carrito</strong><button>Revisar mi selección</button><button>Ahora no</button>';
  reminder.onclick=e=>{if(e.target.tagName!=='BUTTON')return;if(e.target===reminder.querySelector('button')&&!PTHSecureData.accountId()&&!cart.length)recoverNewCartDraft();reminder.remove()};
  bar.before(reminder);
  const obs=new MutationObserver(()=>{if(cart.length)reminder.remove()});
  obs.observe($('#cart-count'),{childList:true,subtree:true});
  visit.signal.addEventListener('abort',()=>{obs.disconnect();reminder.remove()});
 }
 document.addEventListener('click',monitor,{signal:visit.signal});
 for(const host of [area,bar])host.onclick=actions;
 if(!$('#detail-modal').classList.contains('hidden')&&selectedProduct)detail(selectedProduct);
 if(set) {bar.hidden=false;bar.textContent='Consultando tu selección…'}
 request=api('shop',{owner,id:set}).then(data=>{
  if(v!==version||!customer())return;
  if(current()!==owner)return start();
  settings=data.settings;reviewList=data.reviews;
  const {theme,color,intro,group,channel}=settings||{};
  if(theme)document.body.dataset.shopTheme=theme;
  document.body.style.setProperty('--store-color',({verde:'#096b56',violeta:'#6142a1',vino:'#983154',grafito:'#324256'})[color]||'#164883');
  if(data.portrait)api('image',{id:data.portrait,owner}).then(url=>{
   if(v!==version){URL.revokeObjectURL(url);return}
   const original=new Map();
   for(const node of document.querySelectorAll('#sf-person .sf-person>b,#sf-contact .sf-person>b,#pth-inquiry-person .sf-person>b')){
    const photo=Object.assign(new Image(),{src:url,alt:''});
    original.set(photo,node.textContent);node.replaceChildren(photo);
   }
   visit.signal.addEventListener('abort',()=>{
    for(const [photo,name] of original)if(photo.isConnected)photo.replaceWith(name);
    URL.revokeObjectURL(url);
   },{once:true});
  }).catch(()=>{});
  controls($('.sv-feed',area),reviewList);
  const s=data.set;
  if(s?.kind==='quote')proposal={...s,id:set};
  if(s){items=new Map(s.items.map(t=>[t.id,t.qty]));only=true}
  bar.innerHTML=(intro&&!/gestor/i.test(intro)?'<strong>'+esc(intro)+'</strong>':'')+
   (group?'<a target="_blank" rel="noopener noreferrer" href="'+esc(group)+'">Grupo de clientes ↗</a>':'')+
   (channel?'<a target="_blank" rel="noopener noreferrer" href="'+esc(channel)+'">Canal de WhatsApp ↗</a>':'')+
   (s?'<h3 id="store-set-title">'+esc(s.title)+'</h3><button id="store-set">Ver catálogo completo</button>'+
   (s.kind==='quote'?'<button data-intent="quote">Revisar cotización →</button>':''):set?'<p>Esta selección ya no está disponible. Consulta a tu comercial.</p>':'')+
   (reviewList.length?'<button data-intent="reviews">Opiniones verificadas ↓</button>':'');
  if(s||settings?.picks?.length||settings?.categories?.length||theme==='ofertas'){
   const selector=$('#sort-selector-public');
   const option=new Option(s?'En esta selección':'Recomendados','recomendados');
   option.id='store-recommended';selector.prepend(option);
   if(!selector.dataset.userOrder&&!$('#sf-search')?.value)selector.value=option.value;
   applySort();
  }
  bar.hidden=!bar.childElementCount||(!s&&($('#sf-search')?.value||activeCategory!=='TODOS'));
  track('visit');
 }).catch(()=>{if(v===version&&set){bar.textContent='No pudimos cargar la selección. Puedes consultar el catálogo.'}});
 return request;
}
export function detail(p){
 if(!customer()||!visit||!p||detailId===p.id)return;
 detailId=p.id;
 $('#store-detail')?.remove();
 const el=document.createElement('section');el.id='store-detail';el.className='sv';el.onclick=actions;
 el.innerHTML='<div class="sv-trust">Pago al recibir · Revisa la garantía y el envío antes de confirmar.</div>'+
 '<button type="button" data-intent="share-product" data-product="'+esc(p.id)+'">Compartir producto ↗</button>'+
 (!valid(p)?'<button data-intent="interest" data-wait="yes">Avísame cuando vuelva</button>':'')+'<div class="sv-feed"></div>';
 $('#sf-detail-cost').after(el);
 track('view',p);
 api('shop',{owner,product:String(p.id)}).then(data=>{if(el.isConnected)controls($('.sv-feed',el),data.reviews)}).catch(()=>{});
}
