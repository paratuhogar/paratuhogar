import test from 'node:test';
import assert from 'node:assert/strict';
import form from '../js/checkout-form-shared.js';
import copy from '../js/offline-checkout-copy.js';
import low from '../js/low-connectivity.js';
import pending from '../js/pending-checkout.js';
import {fixture} from './fixtures/new-checkout.mjs';

for(const [size,key] of [['Pequeño','precio_pequeno'],['Mediano','precio_mediano'],['Grande','precio_grande']]){
  test('ordinary '+size+' shipping preserves explicit zero and refuses missing amounts across layers',async()=>{
    for(const value of [null,undefined,'  ',0,'8']){
      const f=await fixture(),product=f.rows.productos[1],tariff=f.rows.tarifas_mensajeria[0];
      f.body.inputs=f.body.inputs.slice(1);
      product.tamaño_envio=size;
      tariff[key]=value;
      const expected=value==null||value==='  '?null:Number(value);
      const data=copy.clean({products:[product],clients:[],tariffs:[tariff]});
      for(const tariffs of [[tariff],data.tariffs]){
        const args={...f.body.delivery,lines:[{...product,qty:1}],tariffs};
        assert.equal(form.estimate(args).shipping,expected);
        assert.equal(form.estimate({...args,pickup:true}).shipping,0);
      }
      const quote=await f.quote();
      if(expected===null)assert.equal(quote.error?.code,'DELIVERY_UNAVAILABLE');
      else assert.equal(quote.data.terms[0].costo_mensajeria,expected);
      assert.equal(f.writes,0);
    }
  });
}
test('a missing product price never becomes a free item',async()=>{
  for(const value of [null,undefined,'  ',false]){
    const f=await fixture(),p=f.rows.productos[0];p.precio=value;
    assert.throws(()=>copy.clean({products:[p],tariffs:f.rows.tarifas_mensajeria,clients:[]}),{code:'INVALID'});
    assert.throws(()=>low.publicProducts([p]));
    assert.equal(form.estimate({lines:[{...p,qty:1}],pickup:true}).total,null);
    assert.throws(()=>pending.clean({lines:[{id:p.id,price:value,qty:1}],form:{nombre:'Demo',tel:'123',pickup:true,moneda:'USD (Efectivo)'}}));
    assert.ok((await f.quote()).error);assert.equal(f.writes,0);
  }
});
