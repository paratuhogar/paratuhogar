import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../supabase/functions/secure-data/handler.mjs';
const oldToken='00000000-0000-4000-8000-000000000001';
const questionnaire={source:'facebook',referrer:'',referrerGestor:'no_se',experience:'no',platforms:[],clients:'0',loyalty:'',channels:'no',storesCount:0};
function world(){
  const rows=[{id:'existing',telefono:'+53 5 2345678',telefono_canonico:'52345678',application_token:oldToken}];let inserts=0;
  const db={from(){
    const filters=[];
    return {
      select(){return this;},eq(k,v){filters.push(r=>r[k]===v);return this;},limit(){return this;},
      maybeSingle(){this.single=true;return this;},
      insert(value){inserts++;rows.push(...(Array.isArray(value)?value:[value]));return this;},
      then(ok,no){const found=rows.filter(r=>filters.every(f=>f(r)));return Promise.resolve({data:this.single?found[0]||null:found,error:null}).then(ok,no);}
    };
  }};
  const handler=createHandler({db});
  const request=async(phone,applicationToken=oldToken)=>{
    const response=await handler(new Request('https://fixture.test',{method:'POST',body:JSON.stringify({action:'query',table:'gestores',op:'insert',values:{nombre:'Applicant',telefono:phone,password:'fixture-only',questionnaire,application_token:applicationToken}})}));
    return response.json();
  };
  return {request,inserts:()=>inserts};
}
test('a formatted phone cannot bypass the registration precheck and create a second application',async()=>{
  const f=world(),result=await f.request('0053 52345678','00000000-0000-4000-8000-000000000002');
  assert.equal(result.error?.code,'COMMERCIAL_PHONE_EXISTS');assert.equal(f.inserts(),0);
});
test('a lost-response retry with the same application token remains idempotent after a phone format change',async()=>{
  const f=world(),result=await f.request('52345678');
  assert.equal(result.error,null);assert.equal(f.inserts(),0);
});
