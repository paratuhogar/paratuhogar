/* Display small images in the store. Zoom and downloads keep the original URL. */
(function(root){
 'use strict';
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function key(url){try{return decodeURIComponent(String(url).split('/').pop().split('?')[0]).replace(/[\s'"]/g,'');}catch(_){return '';}}
 const safePath=path=>/^\/img_productos\/optimized\/[a-f0-9]{16}-(360|720)\.(avif|webp)$/.test(path||'');
 function candidates(row,type){
  const seen=new Set();return [360,720].flatMap(size=>{
   const width=row['width'+size],url=row[type+size];
   if(!Number.isInteger(width)||width<1||seen.has(width)||!safePath(url))return [];
   seen.add(width);return [`${url} ${width}w`];
  }).join(', ');
 }
 function thumbnail(original,classes,alt=''){
  return `<img loading="lazy" decoding="async" class="${escape(classes)}" alt="${escape(alt)}" data-mini-url="${escape(original)}">`;
 }
 async function detail(img,original){
  const ticket=String(Number(img.dataset.photoTicket||0)+1);
  img.dataset.photoTicket=ticket;
  const current=()=>img.isConnected&&img.dataset.photoTicket===ticket;
  const saving=root.PTHDataSaving?.enabled();
  const variant=()=>root.PTH_IMAGE_VARIANTS?.[key(original)]?.[saving?'webp360':'webp720'];
  img.removeAttribute('src');
  const small=async()=>{
   const preview=await root.PTHMiniPhotos?.preview(img,original);
   if(current()&&!img.hasAttribute('src'))img.src=preview||'/icons/product-placeholder.svg';
  };
  img.onerror=()=>{
   img.onerror=null;
   if(current()){img.removeAttribute('src');void small();}
  };
  if(safePath(variant())){img.src=variant();return;}
  void small();
  if(!saving&&!root.PTHPhotoMapSettled)await root.PTHLoadPhotoMap?.();
  if(current()&&safePath(variant()))img.src=variant();
 }
 function render(original,alt,classes,mode='grid',requested=false){
  if(!requested&&root.PTHDataSaving?.enabled())return `<button type="button" class="pth-photo-button" data-photo-url="${escape(original)}" data-photo-alt="${escape(alt)}" data-photo-classes="${escape(classes)}" data-photo-mode="${escape(mode)}" onclick="event.preventDefault();event.stopPropagation();PTHProductImages.load(this)">Ver foto · ahorrar datos</button>`;
  if(!requested && !root.PTHPhotoMapSettled && !root.PTH_IMAGE_VARIANTS && root.PTHLoadPhotoMap) {
   return '<span data-pth-pending-photo data-photo-url="'+escape(original)+'" data-photo-alt="'+escape(alt)+'" data-photo-classes="'+escape(classes)+'" data-photo-mode="'+escape(mode)+'"></span>';
  }
  const row=root.PTH_IMAGE_VARIANTS?.[key(original)];
  const base=`loading="lazy" decoding="async" alt="${escape(alt)}" class="${escape(classes)}" data-original="${escape(original)}" onerror="PTHProductImages.fallback(this)"`;
  if((!row||!safePath(row.webp360)||!candidates(row,'webp'))&&root.PTHMiniPhotos&&!requested)
   return thumbnail(original,classes,alt);
  if(!row||!safePath(row.webp360)||!candidates(row,'webp'))return `<img src="${escape(original)}" data-original-attempt="1" ${base}>`;
  const sizes=mode==='compact'?'96px':mode==='list'?'(min-width: 768px) 150px, calc(100vw - 64px)':'(min-width: 1024px) 260px, (min-width: 768px) 30vw, calc(50vw - 48px)';
  const pictureClass=mode==='compact'?'block shrink-0':'block h-full w-full';
  return `<picture class="${pictureClass}"><source type="image/avif" srcset="${candidates(row,'avif')}" sizes="${sizes}"><source type="image/webp" srcset="${candidates(row,'webp')}" sizes="${sizes}"><img src="${row.webp360}" srcset="${candidates(row,'webp')}" sizes="${sizes}" width="${row.width720}" height="${row.height720}" ${base}></picture>`;
 }
 function fallback(img){
  img.closest('picture')?.querySelectorAll('source').forEach(source=>source.remove());
  img.removeAttribute('srcset');img.removeAttribute('sizes');
  if(img.dataset.originalAttempt){img.removeAttribute('onerror');img.src='/icons/product-placeholder.svg';return;}
  if(root.PTHMiniPhotos){
   img.removeAttribute('onerror');
   root.PTHMiniPhotos.preview(img,img.dataset.original).then(src=>{if(img.isConnected)img.src=src||'/icons/product-placeholder.svg';});
   return;
  }
  img.dataset.originalAttempt='1';img.src=img.dataset.original;
 }
 function replacePhoto(node){
  if(!node.isConnected)return;
  const {photoUrl,photoAlt,photoClasses,photoMode}=node.dataset;
  if(node.hasAttribute('data-pth-pending-photo')&&root.PTHMiniPhotos&&!root.PTH_IMAGE_VARIANTS?.[key(photoUrl)]){
   const image=new Image();
   image.dataset.miniUrl=photoUrl;
   image.className=photoClasses;
   image.alt=photoAlt;
   node.replaceWith(image);
   root.PTHMiniPhotos.watch(image.parentElement);
   return;
  }
  node.outerHTML=render(photoUrl,photoAlt,photoClasses,photoMode,true);
 }
 async function load(button){
  if(button.disabled)return;
  button.disabled=true;
  if(root.PTHLoadPhotoMap)await root.PTHLoadPhotoMap();
  replacePhoto(button);
 }
 root.PTHProductImages={thumbnail,detail,render,fallback,load,replacePhoto};
})(window);
