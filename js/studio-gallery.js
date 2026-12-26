(function(root){
'use strict';
const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||''});
function button(label,click){
 const b=el('button',label);b.type='button';b.onclick=click;return b;
}
function mount(editor){
 const {app,$}=editor,D=root.PTHStudioDesigns,J=root.PTHStudioJobs,A=root.PTHStudioArt;
 const busy=()=>app.expired||app.preparing||app.sharing||app.batch.busy;
 function open(){
  if(busy())return;
  const products=app.selectedProducts(),options=app.options();
  try{J.validate(products,options)}catch(error){app.message(error.message,true);return}
  const dialog=el('dialog'),header=el('header'),grid=el('div');
  dialog.className='ms-library-dialog';dialog.setAttribute('aria-label','Plantilla ParaTuHogar');
  grid.className='ms-poster-grid';
  header.append(el('strong','ParaTuHogar'),button('Cerrar',()=>dialog.close()));
  const group=['bundle','compare','multi'].includes(options.mode);
  const p=products.find(v=>J.id(v)===editor.current)||products[0];
  options.publication={index:products.indexOf(p),count:products.length};
  const items=(group?products:[p]).map(J.publicProduct);
  const controls=el('div');controls.className='ms-official-options';
  const personal=Number.isInteger(editor.style.room);
  const identity={store:personal?editor.style.store:editor.style.store||app.profile.nombre_publico||'',
   qr:personal?editor.style.qr:true,affiliate:editor.style.affiliate,showPhone:editor.style.showPhone,fullPhoto:!!editor.style.fullPhoto};
  for(const [key,label] of Object.entries({store:'Nombre público o negocio',qr:'Código QR',affiliate:'Enlace de afiliado',showPhone:'WhatsApp',fullPhoto:'Foto completa'})){
   const field=el('label'),input=el('input');
   if(key==='store'){
    input.maxLength=42;input.value=identity.store;input.placeholder='Firma opcional';field.append(label,input);
    input.oninput=()=>{identity.store=input.value};
   }else{
    input.type='checkbox';input.checked=identity[key];field.append(input,label);
    input.oninput=()=>{identity[key]=input.checked};
   }
   input.dataset.pth=key;
   input.onchange=()=>render();
   controls.append(field);
  }
  dialog.append(header,el('p','Elige un fondo para aplicar la plantilla. Al preparar, el QR y el enlace se generan con tu cuenta. En Serie, Automático elige el fondo de cada producto.'),controls,grid);
  let controller;
  dialog.onclose=()=>{controller?.abort();dialog.remove()};
  function render(){
   controller?.abort();controller=new AbortController();
   const {signal}=controller;
   grid.replaceChildren();
   const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);entry.target.paint()}
   },{root:dialog,rootMargin:'180px'});
   signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
   let queue=Promise.resolve();
   root.PTHOfficial.rooms.forEach((name,room)=>{
    const style={...editor.style,...identity,room,offsets:{},title:66,price:90};
    const b=button('',()=>{
     if(busy())return;
     editor.snapshot();editor.style={...style,...identity};editor.save();dialog.close();
    });
    const thumb=el('canvas'),label=el('strong',name);
    b.disabled=true;b.setAttribute('aria-pressed',String(room===editor.style.room));
    thumb.width=270;thumb.height={story:480,portrait:338,square:270}[options.format];
    b.append(thumb,label);grid.append(b);
    b.paint=()=>{queue=queue.then(async()=>{
     if(signal.aborted)return;
     const c=el('canvas'),o={...options,style,quick:true,showPhone:style.showPhone};
     try{
      if(group)await D.composition(c,items,o,signal);else await D.single(c,items[0],o,signal);
      thumb.getContext('2d').drawImage(c,0,0,thumb.width,thumb.height);b.disabled=false;
     }catch{if(!signal.aborted){label.textContent='Foto no disponible';b.disabled=true}}
     finally{c.width=c.height=1}
    })};
    observer.observe(b);
   });
  }
  app.host.append(dialog);dialog.showModal();render();
 }
 for(const target of [$('[data-theme]').closest('label').parentElement,$('.ms-looks')]){
  const bar=el('div');bar.className='ms-collection-bar';
  const reset=button('Volver al diseño clásico',()=>{
   if(app.expired||app.preparing||app.sharing||app.batch.busy)return;
   editor.snapshot();
   editor.style=structuredClone(editor.data.classics?.[editor.key()]||A.defaults(editor.theme.value,editor.format.value,editor.data.brand));
   editor.save();
  });
  reset.className='ms-classic';reset.hidden=true;bar.append(reset);
  const official=button('ParaTuHogar',open);
  official.className='ms-official-button';
  const label=el('label'),box=el('input');
  label.className='ms-cutout';box.type='checkbox';
  label.title='Para fotos compatibles con encuadre automático';
  box.onchange=()=>{if(busy()){editor.sync();return}editor.snapshot();editor.style.cutout=box.checked;editor.save()};
  label.append(box,'Quitar fondo');
  bar.append(official,label);target.prepend(bar);
 }
}
root.PTHGallery={mount};
})(window);
