/* Keep the critical icon font small; unknown future names use the full local font. */
(function(root){
 'use strict';
 const doc=root.document;
 const known=new Set([...(root.PTHIconNames?.names||[]),...(root.PTHIconNames?.characters||[])]);
 function update(element){
  if(!element?.matches?.('.material-symbols-outlined'))return;
  const name=(element.textContent||'').trim(),full=!!name&&!known.has(name);
  if(full!==element.classList.contains('pth-icon-full'))element.classList.toggle('pth-icon-full',full);
 }
 function scan(node){
  const element=node.nodeType===3?node.parentElement:node;
  if(!element)return;
  update(element);
  update(element.closest?.('.material-symbols-outlined'));
  element.querySelectorAll?.('.material-symbols-outlined').forEach(update);
 }
 function start(){
  scan(doc.body);
  new MutationObserver(records=>{
   for(const record of records){
    if(record.type==='childList'){update(record.target.closest?.('.material-symbols-outlined'));record.addedNodes.forEach(scan);}
    else scan(record.target);
   }
  }).observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window);
