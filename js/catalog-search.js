// Shared by both early catalogues, the store and the selection editor.
(function(root){
 'use strict';
 const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
 const vocabulary=s=>s.replace(/\baires? acondicionados?\b/g,'split').replace(/\b(?:neverras?|neveras|refrigerador(?:es)?|freezers?|congelador(?:es)?)\b/g,'nevera');
 // Allow one misplaced, inserted or missing letter. Keep sizes and model codes exact.
 function near(a,b){
  if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1||!/^[a-z]+$/.test(a+b))return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||
   a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
  return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
 }
 function match(query){
  const q=normalize(query);
  if(!q)return ()=>true;
  const terms=vocabulary(q).split(' ').map(t=>near(t,'refrigerador')?'nevera':t);
  return p=>{
   const name=normalize(p.nombre+' '+(p.categoria||''));
   if(name.includes(q))return true;
   const text=vocabulary(name);
   let words;
   return terms.every(t=>{
    if(!/^[a-z]$/.test(t)&&text.includes(t))return true;
    words??=text.split(/[^a-z0-9]+/);
    return words.includes(t)||words.some(w=>near(t,w));
   });
  };
 }
 root.PTHCatalogSearch={normalize,match};
})(window);
