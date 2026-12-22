const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
for(const kind of ['Venta','B2B'])for(const shortenerFailure of kind==='Venta'?[false,true]:[false])test('coupon gross, discount and net are drawn consistently in '+kind+' invoice'+(shortenerFailure?' when the optional short link fails':''),async()=>{
 const name='generarComprobante'+kind,src=fs.readFileSync(new URL('../js/'+(kind==='Venta'?'storefront.js':'storefront-extras.js'),`file://${__filename}`),'utf8');
 const start=src.indexOf('async function '+name+'('),end=src.indexOf(kind==='Venta'?'\n// Función para verificar si un teléfono':'\n// --- FILTRAR VISIBILIDAD',start),drawing=[];
 const doc=new Proxy({lastAutoTable:{finalY:130},internal:{pageSize:{getWidth:()=>210,getHeight:()=>297}},text:x=>drawing.push(x),autoTable:x=>drawing.push(x.body),getTextWidth:()=>40,splitTextToSize:t=>[t],output:()=>({})},{get:(o,k)=>k in o?o[k]:()=>{}});
 const context={window:{jspdf:{jsPDF:function(){return doc;}},location:{origin:'https://example.test',pathname:'/'},PTHAffiliate:{current:()=>null,publicName:()=> 'Seller'}},localStorage:{getItem:key=>shortenerFailure&&key==='pth_session'?JSON.stringify({name:'Seller',data:{telefono:'50000000'}}):null},getAgentPhone:()=> '50000000',getOrGenerateShortLink:async()=>{if(shortenerFailure)throw Error('offline');return '';},navigator:{},console};
 vm.createContext(context);vm.runInContext(src.slice(start,end),context);
 const order={cliente:'Synthetic',direccion:'Synthetic street',ci:'00123456789',telefono:'50000000',totalUSD:48.33,mensajeria:3,items:[{nombre:'Fixture',qty:1,price:50}],descuento:4.67,cupon:'VERANO',referencias:['AA-1']};
 if(kind==='B2B')await context[name](order,'descargar');
 else {
  Object.assign(context,{setTimeout,clearTimeout});
  const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
  let attempts=0;
  context.window.PTHAffiliate.uuid=v=>v===id;
  context.window.PTHAffiliate.link=()=> 'https://paratuhogar.org/?ref='+id;
  context.window.PTHShortLinks={shorten:async()=>{attempts++;if(shortenerFailure)throw Error('offline');return 'https://paratuhogar.org/?s=abc1234'}};
  vm.runInContext(fs.readFileSync(require.resolve('../js/order-prefactura.js'),'utf8'),context);
  const api=context.window.PTHOrderDocument;
  const seller=await api.contact({sellerKey:id,seller:{id,nombre:'Seller',telefono:'50000000'}});
  assert.equal(attempts,1);assert.equal(Boolean(seller.url),!shortenerFailure);
  api.draw(doc,api.prepare(order),seller);
 }
 const output=JSON.stringify(drawing);assert.match(output,/DESCUENTO \(VERANO\)/);assert.match(output,/-\$4.67/);assert.match(output,/48.33/);assert.doesNotMatch(output,/48.33.00/);if(shortenerFailure)assert.match(output,/FACTURA/);
});
