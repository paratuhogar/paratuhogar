// Only these public fields may enter the message. Never interpolate the order.
export const internal = value => /gestor|comisi[oó]n|datos internos|margen de ganancia/i.test(String(value).normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,''));
export const phone = value => {
 const digits=String(value||'').replace(/[ +().-]/g,'');
 return /^\d{8}$/.test(digits)?'53'+digits:/^\d{10,15}$/.test(digits)?digits:'';
};
export const pickup = o => /^almac[eé]n$/i.test(o.municipio?.trim()) || /^recogida (?:presencial )?(?:en )?almac[eé]n/i.test(o.direccion);
export const productName = o => String(o.producto||'').split(' + ')[0].replace(/^\s*\d+\s*[xX×]\s*/,'').replace(/\s*\[(USD|CUP)\]\s*$/i,'').trim();
export function draft(order,type,url=''){
 const first=String(order.cliente||'').trim().split(/\s/)[0];
 const who=/^[\p{L}'-]{1,28}$/u.test(first)&&!internal(first)?', '+first:'';
 const name=productName(order);
 const item=name && !internal(name) && !order.producto.includes(' + ') && !/[\n\r@]|https?:|\d{8}/i.test(name)?'tu equipo ('+name.slice(0,75)+')':'tu pedido';
 const start='¡Hola'+who+'! 😊 Me confirmaron que ya '+(pickup(order)?'recogiste ':'recibiste ')+item+'.';
 const end='¡Gracias por confiar en Para Tu Hogar! ❤️';
 if(type==='review')return start+'\n\n¿Cómo te fue con la compra? Si te animas, puedes enviarme una opinión o una foto. ¿Me autorizas a mostrarla en mi tienda sin datos personales? Es totalmente opcional.\n\n'+end;
 if(type==='service')return start+'\n\n¿Todo en orden? Si algo no salió como esperabas, cuéntame por aquí para ayudarte.\n\n'+end;
 return start+'\n\n¿Cómo te fue con la compra? Si necesitas algo, aquí estoy para ayudarte.\n\nSi quedaste a gusto y conoces a alguien que esté buscando equipos para su casa, ¿le compartirías mi tienda? 🙏\n'+url+'\n\n'+end;
}

export async function createCard(profile,url){
 if(!window.PTHPersonalQR?.canvas)await window.PTHAssets?.load('privateWidgets');
 const logo=new Image();
 logo.src='/log.jpeg';
 const [qr]=await Promise.all([window.PTHPersonalQR.canvas(url),logo.decode()]);
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1350;
 const ctx=canvas.getContext('2d');
 const ink='#123667',green='#006649';
 const fill=(color,x,y,w,h,r=0)=>{
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
 };
 const line=(text,y,size,color=ink)=>{
  ctx.fillStyle=color;ctx.font='800 '+size+'px Manrope, sans-serif';ctx.textAlign='center';ctx.fillText(text,540,y,930);
 };
 fill(ink,0,0,1080,1350);
 fill('#fff',46,52,988,1246,52);
 ctx.drawImage(logo,462,94,156,156);
 line('Para Tu Hogar',333,78);
 line('Escanea para ver los equipos',416,46,green);
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(qr,242,449,596,596);
 fill('#e3f8ee',90,1050,900,190,35);
 const name=PTHAffiliate.publicName(profile);
 line(internal(name)?'Para Tu Hogar':name,1125,52);
 const tel=phone(profile.telefono);
 line(tel?'WhatsApp  +'+tel:'paratuhogar.org',1190,43,green);
 line('paratuhogar.org',1271,26);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('No se pudo generar la tarjeta.');
 return new File([blob],'Para-Tu-Hogar.png',{type:'image/png'});
}
