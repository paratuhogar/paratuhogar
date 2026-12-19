import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../js/storefront.js', import.meta.url), 'utf8');
const start = source.indexOf('window.saveMyPrice = async function(');
const handler = source.slice(start, source.indexOf('// Función para actualizar la etiqueta', start));
test('expired local display does not query protected price configuration',async()=>{
  const container={textContent:''};
  const context={document:{getElementById:()=>container},PTHSecureData:{token:()=>null},resolveSalesHierarchy(){assert.fail('No price lookup without session');},supabaseClient:{from(){assert.fail('No protected query without session');}}};context.window=context;
  const begin=source.indexOf('async function renderGestorPricing()');vm.runInNewContext(source.slice(begin,start),context);
  await context.renderGestorPricing();assert.match(container.textContent,/entrar/);
});

function fixture({existing=false,expired=false,child=false,fail,price=110}={}){
 const calls=[],alerts=[],button={disabled:false},row={id:'existing',nuevo_precio:104,comision_subgestor:2,visible_subgestor:true};
 const controls={'input-price-p':{value:String(price)},'input-sub-com-p':{value:'4'},'input-visible-p':{checked:true},'price-status-p':{},'save-price-p':button};
 let token=expired?null:'session', release;
 const wait=new Promise(resolve=>{release=resolve});
 const ctx={currentUserData:{id:'seller',parent_id:child?'parent':null},gestorName:'Test',alert:m=>alerts.push(m),
   document:{getElementById:k=>controls[k]},navigator:{onLine:true},openLoginModal:m=>alerts.push(m),
   PTHSecureData:{token:()=>token,restore:async()=>wait,saveSellerPrice:async b=>{
    calls.push(b);return fail?{error:fail}:{data:{...row,nuevo_precio:b.price,comision_subgestor:b.share,visible_subgestor:b.visible}};
   }},productosRaw:[],sessionStorage:new Map(),applySort(){},resolveSalesHierarchy:async()=>({isSubgestor:child})};
 ctx.window=ctx;
 vm.runInNewContext(source.slice(source.indexOf('async function renderGestorPricing()'),source.indexOf('// Función para actualizar la etiqueta',start)),ctx);
 const expected=existing?[row]:[];
 if(ctx.bindPriceEditor)ctx.bindPriceEditor({id:'p',precio:100,comision:10,precio_flexible:'SI'},expected);
 return {calls,alerts,controls,button,run:async(type='click',switchOwner=false)=>{
  const event={type,currentTarget:type==='click'?button:controls['input-visible-p']};
  const pending=ctx.saveMyPrice('p',100,10,event);
  event.currentTarget=null;if(switchOwner)token='another';release();await pending;
 }};
}
for(const existing of [true,false])for(const type of ['click','change'])test('single verified write after '+type+', existing='+existing,async()=>{
 const f=fixture({existing});await f.run(type);
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].expected.length,existing?1:0);
 assert.equal(f.calls[0].price,110);assert.equal(f.calls[0].share,4);assert.equal(f.calls[0].visible,true);
 assert.match(f.controls['price-status-p'].textContent,/Guardado/);assert.equal(f.button.disabled,false);
});
for(const opt of [{price:99},{price:'invalid'},{expired:true},{child:true},{change:true}])test('invalid or changed account/price blocks write '+JSON.stringify(opt),async()=>{
 const f=fixture(opt);await f.run('click',opt.change);assert.equal(f.calls.length,0);assert.equal(f.button.disabled,false);
 if(opt.expired)assert.ok(f.alerts.length);
});
for(const fail of [{code:'NETWORK_ERROR'},{status:503},{status:401},{code:'PRICE_CONFLICT'}])test('failed edit remains recoverable '+JSON.stringify(fail),async()=>{
 const f=fixture({fail});await f.run();assert.equal(f.button.disabled,false);assert.equal(f.controls['input-price-p'].value,'110');
 assert.doesNotMatch(f.controls['price-status-p'].textContent||'',/Guardado/);
 if(fail.status===401)assert.ok(f.alerts.length);
});
