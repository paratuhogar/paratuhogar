import {$,esc,money,api,photo} from './sales-api.mjs';
const list=[...document.querySelectorAll('#productos .product-showcase a.card')].slice(0,3).map(a=>{
 const [price,commission]=[...a.querySelectorAll('strong')].map(b=>parseFloat(b.textContent));
 return {name:$('h3',a).textContent,price,commission};
}).filter(p=>Number.isFinite(p.commission));
const selector=$('#trial-item');
for(const [i,p] of list.entries())selector.add(new Option(p.name,i));
function draw(){
 const name=$('#trial-name').value.trim(),style=$('#trial-style').selectedIndex;
 $('#trial-person').textContent=(name?name+' · ':'')+'Tu comercial';
 $('.sample').dataset.design=style;
 const p=list[selector.value],q=$('#trial-qty').valueAsNumber;
 $('#trial-total').textContent=p&&Number.isInteger(q)&&q>0&&q<=99?q+' × '+money(p.commission)+' = '+money(p.commission*q):'Elige entre 1 y 99 entregas.';
}
$('.trial-items').innerHTML=list.slice(0,2).map((p,i)=>'<div><img loading="lazy" src="img_productos/Arrocera'+(i?'1.8':'1')+'LconVaporeraDecakila.jpg" alt=""><small>'+esc(p.name)+'</small><b>'+money(p.price)+'</b></div>').join('');
$('#prueba').oninput=draw;draw();
const observer=new IntersectionObserver(async rows=>{
 if(!rows.some(r=>r.isIntersecting))return;observer.disconnect();
 try{
  const {reviews}=await api('stories');
  for(const r of reviews){
   const a=document.createElement('article');a.className='card';
   a.innerHTML='<h3>'+esc(r.alias)+'</h3><p>'+esc(r.quote)+'</p>';
   $('#seller-stories .product-showcase').append(a);$('#seller-stories').hidden=false;
   if(r.photo){const el=document.createElement('div');a.prepend(el);api('image',{id:r.id}).then(url=>photo(el,url)).catch(()=>{})}
  }
 }catch{}
});
observer.observe($('#prueba'));
