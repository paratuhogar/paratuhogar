import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rewards} from '../supabase/functions/secure-data/rewards.mjs';
import {createHandler} from '../supabase/functions/secure-data/handler.mjs';
const actor={id:'private-person',estado:'activo',rol:'gestor'};
const read={op:'read',payload:{screen:'badge'}};
test('reward requests bind the authenticated user and fail closed on admin operations and private fields',async()=>{
 const calls=[],db={rpc:async(fn,args)=>{calls.push({fn,args});return {data:{cfg:{cash:true}}};}};
 for(const query of [{...read,actor:'other'},{op:'read',payload:{screen:'audit'}},{op:'settings',payload:{}},
  {op:'exchange',payload:{state:'delivered'}},{op:'read',payload:{screen:'center',owner:'other'}},
  {op:'submit',payload:{proof:'javascript:alert(1)',medium:'video'}},{op:'submit',payload:{proof:'https://name@fake.invalid/',medium:'historia'}}]){
  await assert.rejects(rewards(db,query,actor,false));
 }
 await assert.rejects(rewards(db,read,null,true));
 await assert.rejects(rewards(db,read,{...actor,activo:false},true));
 assert.equal(calls.length,0);
 assert.equal((await rewards(db,read,actor,false)).data.cfg.cash,false);
 assert.deepEqual(calls,[{fn:'pth_rewards',args:{p_actor:actor.id,p_op:'read',p_body:{screen:'badge'}}}]);
 await assert.rejects(rewards(db,{op:'reserve',payload:{price:2}},actor,false),{status:503});
});
test('visit endpoint does not expose the source, ignores previews, authentication and invented visitor ids',async()=>{
 const calls=[],db={rpc:async(fn,args)=>{calls.push({fn,args});return {data:null};}};
 const handler=createHandler({db,pointsEnabled:true,checkoutSecret:'synthetic-key'});
 const data={action:'reward_visit',ref:'referral'};
 const visit=(extra={},body=data)=>handler(new Request('https://example.invalid',{method:'POST',
  headers:{origin:'https://paratuhogar.org','User-Agent':'Mozilla/5.0','cf-connecting-ip':'192.0.2.17',...extra},body:JSON.stringify(body)}));
 await visit({'User-Agent':'facebookexternalhit'});await visit({Authorization:'Bearer synthetic'});
 await visit({}, {...data,visitor:'fake'});await visit({origin:'https://example.invalid'});
 assert.equal(calls.length,0);
 const result=await visit();await visit();
 assert.deepEqual(await result.json(),{data:null,error:null});
 assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
 assert.equal(calls[0].fn,'pth_reward_visit');
 assert.equal(calls[0].args.p_ref,'referral');
 assert.match(calls[0].args.p_visitor,/^[a-f0-9]{64}$/);
 assert.doesNotMatch(JSON.stringify(calls),/192\.0\.2|synthetic-key/);
});
