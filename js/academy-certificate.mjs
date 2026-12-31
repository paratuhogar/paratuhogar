// Draw locally so names, accents and signatures never go to a conversion service.
export function certificate(name,result){
 const sheet=document.createElement('canvas');
 sheet.width=1684;sheet.height=1190;
 const c=sheet.getContext('2d');
 const navy='#102d54',blue='#1556b1',jade='#087960',gold='#bf8930';
 const text=(s,y,size,color=navy,weight=600)=>{
  c.textAlign='center';c.fillStyle=color;
  c.font=weight+' '+size+'px Manrope, system-ui, sans-serif';
  c.fillText(s,842,y,1430);
 };
 c.fillStyle='#f6faff';c.fillRect(0,0,1684,1190);
 c.fillStyle='#fff';c.fillRect(59,59,1566,1072);
 c.strokeStyle=navy;c.lineWidth=5;c.strokeRect(38,38,1608,1114);
 c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(55,55,1574,1080);
 c.fillStyle=navy;c.fillRect(650,55,384,87);
 text('PARA TU HOGAR',112,32,'white',800);
 text('A C A D E M I A',232,32,blue,800);
 text('Certificado de formación',360,88,navy,800);
 text('Se otorga a',454,34);
 text(name,572,80,blue,800);
 c.fillStyle='#cad9eb';c.fillRect(268,615,1148,3);
 text('por aprobar el examen de ventas y atención al cliente',700,39);
 text(result.score+' %   ·   '+result.hits+' de '+result.total+' respuestas correctas',785,43,jade,800);
 text(new Date(result.date).toLocaleDateString('es',{dateStyle:'long'}),875,34);
 c.strokeStyle=gold;c.lineWidth=5;c.beginPath();c.arc(842,971,50,0,Math.PI*2);c.stroke();
 c.strokeStyle=jade;c.lineWidth=10;c.beginPath();c.moveTo(817,969);c.lineTo(835,986);c.lineTo(868,951);c.stroke();
 text('Formación interna de Para Tu Hogar · Emitido en el dispositivo del comercial',1090,25,'#4d647f');
 return sheet;
}
// A single A4 landscape page. All user-provided text is already rendered into the JPEG.
export async function certificatePDF(sheet){
 const jpeg=await new Promise(resolve=>sheet.toBlob(resolve,'image/jpeg',.94));
 if(!jpeg)throw Error('No se pudo generar la imagen');
 const chunks=[],offsets=[];
 let length=0;
 const put=data=>{
  const part=typeof data==='string'?new TextEncoder().encode(data):data;
  chunks.push(part);length+=part.size??part.byteLength;
 };
 const object=(id,body)=>{offsets.push(length);put(id+' 0 obj\n'+body+'\nendobj\n')};
 put('%PDF-1.4\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /PageImage 5 0 R >> >> /Contents 4 0 R >>');
 const commands='q 842 0 0 595 0 0 cm /PageImage Do Q\n';
 object(4,'<< /Length '+commands.length+' >>\nstream\n'+commands+'endstream');
 offsets.push(length);
 put('5 0 obj\n<< /Type /XObject /Subtype /Image /Width '+sheet.width+' /Height '+sheet.height+
  ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.size+' >>\nstream\n');
 put(jpeg);put('\nendstream\nendobj\n');
 const start=length;
 put('xref\n0 6\n0000000000 65535 f \n');
 for(const offset of offsets)put(String(offset).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
