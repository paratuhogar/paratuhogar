import {money} from './sales-api.mjs'

export function makeQR(url){
 const code=window.qrcode(0,'M')
 code.addData(url);code.make()
 const n=code.getModuleCount(),canvas=document.createElement('canvas')
 canvas.width=canvas.height=(n+8)*16
 const g=canvas.getContext('2d')
 g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height)
 g.fillStyle='#071d33'
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(code.isDark(r,c))g.fillRect((c+4)*16,(r+4)*16,16,16)
 return canvas
}
export function downloadPNG(canvas,name){
 const a=document.createElement('a')
 a.href=canvas.toDataURL('image/png');a.download=name+'.png';a.click()
}

// The poster uses the store's illustrated television, never a client's camera.
export function drawPoster(canvas,h,{label,p,link,qr},sign){
 canvas.width=1080;canvas.height=h
 const g=canvas.getContext('2d'),navy='#09223d',mint='#7cf0ce',white='#ffffff',story=h===1920
 function rect(x,y,w,height,ink,r=0){
  g.fillStyle=ink;g.beginPath();g.roundRect(x,y,w,height,r);g.fill()
 }
 function text(value,x,y,font,max,ink=white,bold=700){
  g.fillStyle=ink;g.font=bold+' '+font+'px system-ui,sans-serif';g.fillText(value,x,y,max)
 }
 const top=story?150:0,bottom=story?185:0,foot=h-bottom-300
 rect(0,0,1080,h,navy)
 const wall=g.createLinearGradient(0,0,1080,h)
 wall.addColorStop(0,'#0b2543');wall.addColorStop(.65,'#344966');wall.addColorStop(1,'#bb8c68')
 rect(0,0,1080,foot,wall)
 for(let i=0;i<11;i++)rect(i*15,0,10,foot,'#d7a46f2b')
 text('Para Tu Hogar',60,top+78,40,420)
 text('PRUÉBALO EN 3D',720,top+76,31,302,mint)
 text('¿Qué tele va con tu sala?',60,top+188,83,960)
 const w=Math.min(900,(foot-top-355)*16/9),x=(1080-w)/2,y=top+230,t=w*9/16
 g.save();g.shadowColor='#050c18a0';g.shadowBlur=34;g.shadowOffsetY=20
 rect(x-10,y-10,w+20,t+20,'#07111d',14);g.restore()
 const sky=g.createLinearGradient(0,y,0,y+t)
 sky.addColorStop(0,'#38588b');sky.addColorStop(.6,'#ff9681');sky.addColorStop(1,'#ffda80')
 rect(x,y,w,t,sky)
 g.fillStyle='#ffefb8';g.beginPath();g.arc(x+.7*w,y+.42*t,w*.083,0,Math.PI*2);g.fill()
 function hills(points,color){
  g.fillStyle=color;g.beginPath();g.moveTo(x,y+t)
  for(const [a,b] of points)g.lineTo(x+a*w,y+b*t)
  g.lineTo(x+w,y+t);g.closePath();g.fill()
 }
 hills([[0,.65],[.22,.28],[.49,.76],[.61,.54],[.76,.76],[1,.38]],'#7e6387')
 hills([[0,.84],[.14,.67],[.37,.86],[.58,.67],[.72,.91],[.91,.58],[1,.69]],'#243b60')
 rect(526,y+t+3,28,3,'#eee')
 if(h>1080){
  const shelf=y+t+(story?168:78)
  const wood=g.createLinearGradient(0,shelf,0,shelf+85)
  wood.addColorStop(0,'#d8a16b');wood.addColorStop(1,'#925d3d')
  g.save();g.shadowColor='#06132766';g.shadowBlur=28;g.shadowOffsetY=20
  rect(90,shelf,900,story?108:66,wood,6);g.restore()
  rect(87,shelf-8,906,12,'#efbe87',4)
  for(const dx of [385,690])rect(dx,shelf+5,3,story?100:60,'#613e30')
  for(let i=0;i<3;i++)rect(155+i*5,shelf-26-i*18,138-i*8,17,[mint,navy,'#fff1cd'][i],3)
  if(story){
   for(let i=-3;i<=3;i++){
    g.save();g.translate(892,shelf-78);g.rotate(i*.35)
    g.beginPath();g.ellipse(0,-46,16,60,0,0,Math.PI*2);g.fillStyle=i%2?'#318577':'#68c6a3';g.fill();g.restore()
   }
   rect(842,shelf-85,100,77,'#fbdfba',15)
   text('Ancho de pantalla aprox. '+Math.round(PTHSala.size(p)*2.54*16/Math.sqrt(337))+' cm',60,foot-145,36,900,white,500)
  }
 }
 const baseline=foot-49
 text(label,60,baseline,61,555)
 g.textAlign='right';text(money(p.precio),1020,baseline,58,378,mint);g.textAlign='left'
 rect(0,foot,1080,h-foot,navy)
 text('Escanea y pruébalo en casa',58,foot+77,46,675)
 text(sign,58,foot+140,33,664,white,550)
 text(link.replace('https://',''),58,foot+199,33,664,mint,600)
 text('Simulación orientativa · Confirma precio y entrega',58,foot+253,24,675,'#cad9e9',500)
 g.imageSmoothingEnabled=false;g.drawImage(qr,774,20+foot,260,260)
}
