/* Keep the critical icon font small; unknown future names use the full local font. */
(function(root){
 'use strict';
 const doc=root.document;
 const known=new Set([...(root.PTHIconNames?.names||[]),...(root.PTHIconNames?.characters||[])]);
 const initial = new Set('add add_shopping_cart arrow_back arrow_forward arrow_forward_ios arrow_outward assignment auto_awesome bolt build calendar_month call campaign category chat check check_circle chevron_left chevron_right close content_copy dashboard delete description download edit expand_more favorite filter_list grid_view groups handshake help history home home_iot_device image info inventory_2 keyboard_arrow_down language link list local_shipping location_on lock lock_reset login logout mail manage_accounts menu monitoring notifications notification_important open_in_new payments pending_actions person photo_camera picture_as_pdf rate_review receipt_long remove search send share shield_person shopping_bag shopping_cart star store storefront support_agent task_alt tune trending_up verified verified_user visibility vital_signs warning'.split(' '));
 function update(element){
  if(!element?.matches?.('.material-symbols-outlined'))return;
  const name=(element.textContent||'').trim(),full=!!name&&!initial.has(name)&&!known.has(name);
  const more=!!name&&!full&&!initial.has(name);
  if(more!==element.classList.contains('pth-icon-more'))element.classList.toggle('pth-icon-more',more);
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
