// Shared by the light catalogue and the full shop. No prices or user data.
(function (root) {
  'use strict';
  if (root.PTHMiniPhotos) return;
  const pages = new Map();
  const wholesale = p => /MAYORISTA|B2B|MIPYME/i.test(p.categoria || '');
  function order(a,b) {
    return wholesale(a)-wholesale(b) || Date.parse(b.created_at)-Date.parse(a.created_at);
  }
  function key(value) {
    try {
      return decodeURIComponent(String(value || '').split('?')[0].split('/').pop())
        .replace(/[\s'"\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g,'');
    } catch (_) { return ''; }
  }
  function read(id) {
    if (!pages.has(id)) {
      const response = id === 0 && root.PTHMiniCover || fetch('/img_productos/optimized/mini/'+id+'.json',{credentials:'omit'});
      pages.set(id,response.then(r => r?.ok ? r.json() : null).catch(() => null));
    }
    return pages.get(id);
  }
  async function display(slot) {
    const name = key(slot.dataset.photoUrl);
    if (!name) return;
    const first = await read(0);
    if (!slot.isConnected || !first) return;
    const page = first.index?.[name];
    const group = Number.isInteger(page) && page>0 && page<1000 ? await read(page) : first;
    const bytes = group?.photos?.[name];
    if (!slot.isConnected || typeof bytes !== 'string' || bytes.length>3000 || !/^UklGR[A-Za-z0-9+/]+=*$/.test(bytes)) return;
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.style.cssText = 'width:100%;height:100%;object-fit:contain';
    img.src = 'data:image/webp;base64,'+bytes;
    try { await img.decode(); } catch (_) { return; }
    if (!slot.isConnected) return;
    if (slot.tagName === 'BUTTON') {
      slot.setAttribute('aria-label','Cargar foto en alta calidad de '+slot.dataset.photoAlt);
      slot.title = 'Cargar foto en alta calidad';
      slot.style.cssText = 'border:none;padding:0;background:white;overflow:hidden';
    }
    slot.replaceChildren(img);
    return true;
  }
  const observers = new WeakMap();
  function watch(container) {
    observers.get(container)?.disconnect();
    if (!root.IntersectionObserver || root.navigator.onLine === false) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target);
        const slot = entry.target;
        display(slot).then(ok => {
          if (!ok && slot.isConnected && slot.classList.contains('qphoto')) {
            slot.textContent = 'Sin miniatura';
          }
        });
      }
    },{rootMargin:'60px 0px'});
    observers.set(container,observer);
    container.querySelectorAll('[data-photo-url]').forEach(node => observer.observe(node));
  }
  root.PTHMiniPhotos = {watch, key, order, stop:container => observers.get(container)?.disconnect()};
})(globalThis);
