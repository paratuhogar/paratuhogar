// Bundled into both early catalogues and the full storefront. No network lookup.
(function(root){
 'use strict';
 const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
 function match(query){
  const q=normalize(query);
  if(!q)return ()=>true;
  const terms=q.replace(/\baires? acondicionados?\b/g,'split')
   .replace(/\bneverras?\b/g,'nevera').replace(/\bfreezers?\b/g,'congelador').split(' ');
  return p=>{
   const name=normalize(p.nombre+' '+(p.categoria||''));
   if(name.includes(q))return true;
   const text=name.replace(/\baires? acondicionados?\b/g,'split');
   return terms.every(t=>/^[a-z]$/.test(t)?text.split(/[^a-z0-9]+/).includes(t):text.includes(t));
  };
 }
 root.PTHCatalogSearch={normalize,match};
})(window);
