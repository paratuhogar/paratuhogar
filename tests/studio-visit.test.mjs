import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../supabase/functions/studio-insights/handler.mjs';
import {randomUUID} from 'node:crypto';

test('only the secure session can select an account and the registered link determines attribution',async()=>{
 const owner=randomUUID(),stranger=randomUUID(),visit=randomUUID(),calls=[];
 const url='https://paratuhogar.org/?ref='+owner+'&search=TV&ms=a2bc345';
 const db={
  from(table){assert.equal(table,'short_links');return this;},select(){return this;},eq(){return this;},
  async maybeSingle(){return {data:{original_url:url}};},
  async rpc(name,args){calls.push({name,args});return {data:[]};}
 };
 const handler=createHandler(db,async header=>header==='Bearer synthetic-valid-session'?owner:null);
 const post=(d,authorization='',origin='https://paratuhogar.org')=>handler(new Request(origin,{method:'POST',headers:{origin,authorization},body:JSON.stringify(d)}));
 const query={action:'stats',owner:stranger};
 assert.equal((await post(query)).status,401);
 assert.equal((await post(query,'Bearer synthetic-invalid-session')).status,401);
 assert.equal((await post(query,'Bearer synthetic-valid-session','https://other.test')).status,403);
 assert.equal((await post(query,'Bearer synthetic-valid-session')).status,200);
 assert.deepEqual(calls.pop(),{name:'studio_stats_v1',args:{p_owner:owner}});
 const data={action:'event',slug:'a2bc345',owner:stranger,visit,proofs:[]};
 assert.equal((await post({...data,slug:'badcode'})).status,400);
 assert.equal((await post({...data,proofs:['REF-123']})).status,400);
 assert.equal((await post(data)).status,202);
 assert.deepEqual(calls,[{name:'studio_event_v1',args:{p_owner:owner,p_visit:visit,p_product:'TV',p_slug:'a2bc345',p_proofs:[]}}]);
});
