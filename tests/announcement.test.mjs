import test from 'node:test';
import assert from 'node:assert/strict';
import {announcement} from '../supabase/functions/secure-data/announcement.mjs';
import {createHandler,hash} from '../supabase/functions/secure-data/handler.mjs';
function mock(initial=[],notices=null){
 const rows=structuredClone(initial);let failure=false;
 return {rows,fail(value=true){failure=value;},from(){let filters=[],payload,fields;const q={
 select(columns){fields=columns;return q;},eq(k,v){filters.push(r=>r[k]===v);return q;},gt(k,v){filters.push(r=>r[k]>v);return q;},maybeSingle(){return q;},insert(value){payload=value;return q;},
 then(resolve,reject){return Promise.resolve().then(()=>{
 if(failure)return {error:{code:'offline'}};
 if(payload){if(rows.some(r=>r.gestor_id===payload.gestor_id))return {error:{code:'23505'}};rows.push({...payload});return {error:null};}
 const match=rows.find(r=>filters.every(f=>f(r)))||null;
 if(fields?.startsWith('feedback:')){
  assert.equal(fields,'feedback:pth_feedback_announcement_ack(gestor_id),academy:pth_academy_announcement_ack(gestor_id)');
  return {data:match&&Object.fromEntries(Object.entries(notices).map(([k,v])=>[k,v.rows.find(row=>row.gestor_id===match.id)||null])),error:null};
 }
 return {data:match,error:null};
 }).then(resolve,reject);}
 };return q;}};
}
function accounts(profiles){
 const feedback=mock(),academy=mock(),people=mock(profiles,{feedback,academy});
 const tables={gestores:people,pth_feedback_announcement_ack:feedback,pth_academy_announcement_ack:academy};
 return {people,feedback,academy,tables,from:table=>tables[table].from(),fail(value=true){for(const t of Object.values(tables))t.fail(value);}};
}
test('acknowledgement isolates individual accounts, including parent and child',async()=>{
 const parent={id:'parent'},child={id:'child',parent_id:'parent'},db=accounts([parent,child]);
 assert.equal((await announcement(db,{operation:'status'},child)).data.acknowledged,false);
 await Promise.all([announcement(db,{operation:'acknowledge'},child),announcement(db,{operation:'acknowledge'},child)]);
 assert.equal(db.feedback.rows.length,1);assert.equal((await announcement(db,{operation:'status'},child)).data.acknowledged,true);
 assert.equal((await announcement(db,{operation:'status'},parent)).data.acknowledged,false);
});
test('no anonymous, messenger, impersonation, arbitrary campaigns or reset operation',async()=>{
 const db=mock();
 for(const actor of [null,{id:'m',rol:'mensajero'}])await assert.rejects(announcement(db,{operation:'status'},actor));
 for(const extra of [{gestor_id:'victim'},{campaign:'arbitrary'},{acknowledged_at:'2000'},{operation:'reset'}])await assert.rejects(announcement(db,{operation:'acknowledge',...extra},{id:'actor'}));
 assert.equal(db.rows.length,0);
});
test('failed reads/writes do not report acknowledgement and retry is idempotent',async()=>{
 const actor={id:'actor'},db=accounts([actor]);db.fail();
 for(const operation of ['status','acknowledge','claim_academy'])await assert.rejects(announcement(db,{operation},actor),e=>e.status===503);
 assert.equal(db.feedback.rows.length,0);db.fail(false);await announcement(db,{operation:'acknowledge'},actor);await announcement(db,{operation:'acknowledge'},actor);assert.equal(db.feedback.rows.length,1);
});
test('gateway resolves active identity and parent before acknowledgement',async()=>{
 const profiles=[{id:'parent',password:'test',estado:'activo'},{id:'child',parent_id:'parent',password:'test',estado:'activo'},{id:'other',password:'test',estado:'activo'}];
 const db=accounts(profiles),{people,feedback:acks}=db,tokens=['a','b','c'].map(c=>c.repeat(64));
 const sessions=mock(await Promise.all(profiles.map(async(p,i)=>({token_hash:await hash(tokens[i]),gestor_id:p.id,credential_hash:await hash('test'),expires_at:'2099-01-01'}))));
 db.tables.pth_secure_sessions=sessions;
 const handler=createHandler({db});
 const request=async(i,operation,extra={})=>handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer '+tokens[i],Origin:'https://paratuhogar.org'},body:JSON.stringify({action:'announcement',operation,...extra})}));
 assert.equal((await request(1,'acknowledge')).status,200);assert.deepEqual(acks.rows,[{gestor_id:'child'}]);
 assert.equal((await (await request(0,'status')).json()).data.acknowledged,false);
 assert.equal((await (await request(2,'status')).json()).data.acknowledged,false);
 assert.equal((await request(0,'acknowledge',{gestor_id:'other'})).status,400);
 assert.equal((await request(1,'claim_academy',{gestor_id:'other'})).status,400);
 const claims=await Promise.all([request(1,'claim_academy'),request(1,'claim_academy')]);
 assert.deepEqual((await Promise.all(claims.map(async r=>(await r.json()).data.claimed))).sort(),[false,true]);
 assert.deepEqual(db.academy.rows,[{gestor_id:'child'}]);
 assert.deepEqual((await (await request(1,'status')).json()).data,{acknowledged:true,academyPending:false});
 assert.deepEqual((await (await request(0,'status')).json()).data,{acknowledged:false,academyPending:true});
 assert.equal((await (await request(0,'claim_academy')).json()).data.claimed,true);
 assert.deepEqual((await (await request(0,'status')).json()).data,{acknowledged:false,academyPending:false});
 people.rows[0].estado='inactivo';assert.equal((await request(1,'status')).status,401);
});
