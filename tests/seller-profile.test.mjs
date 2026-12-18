import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionFixture} from './fixtures/session-infrastructure.mjs';
import {projectRow} from '../supabase/functions/secure-data/policy.mjs';
import {sellerProfile} from '../supabase/functions/secure-data/seller-profile.mjs';
import {hash} from '../supabase/functions/secure-data/handler.mjs';

const save = {action:'seller_profile',operation:'save',nombre_publico:'Luz',greeting:'Hola',hours:'9 a 12',away:true,photo:null};
const change = {action:'seller_profile',operation:'password',current:'fixture-only',next:'synthetic-password'};

test('only an active seller can edit their profile and only their own fields',async()=>{
    const f = await sessionFixture({child:true});
    const courier = await sessionFixture({courier:true});
    for (const body of [save,change,{action:'seller_profile',operation:'read'}]) {
        assert.equal((await f.request(body,null)).status,403);
        assert.equal((await courier.request(body)).status,403);
        assert.equal((await f.request({...body,id:'parent'})).status,403);
        assert.equal((await f.request({...body,rol:'admin'})).status,403);
        assert.equal((await f.request(body)).status,200);
    }
    for (const values of [{nombre_publico:'a'.repeat(41)},{greeting:'<script>'},{hours:'\u202e'},{away:1},{photo:'/9j/AAAA/9k='},{photo:'https://example.test/photo.jpg'}]) {
        assert.equal((await f.request({...save,...values})).status,400);
    }
    for (const next of ['abcd',change.current,'12345678 ','é'.repeat(37)]) {
        assert.equal((await f.request({...change,next})).status,400);
    }
    f.rows.gestores[1].activo=false;
    assert.equal((await f.request(save)).status,401);
});
test('public profile excludes credentials, legal identity and inactive hierarchies',async()=>{
    const f=await sessionFixture({child:true});
    const id='11111111-1111-4111-8111-111111111111';
    Object.assign(f.rows.gestores[0],{id,nombre:'Luz Romero',telefono:'5351111111',email:'private@example.test'});
    f.rows.pth_seller_profiles=[{gestor_id:id,hours:'9 a 5',greeting:'Hola',away:true,photo:null}];
    const read=()=>f.request({action:'seller_profile',operation:'public',id},null);
    assert.deepEqual((await read()).data,{name:'Luz',telefono:'5351111111',hours:'9 a 5',greeting:'Hola',photo:null,away:true});
    f.rows.gestores[1].activo=false;
    assert.equal((await read()).data,null);
    f.rows.gestores[1].activo=true;
    f.rows.gestores[0].activo=false;
    assert.equal((await read()).data,null);
});
test('password change binds the session and actor, applies a rate limit and never returns the verifier',async()=>{
    const actor={id:'owner',rol:'gestor'},calls=[];
    const db={rpc:async(name,args)=>{calls.push([name,args]);return {data:true,error:null};}};
    const session=await hash('synthetic');
    assert.deepEqual((await sellerProfile(db,change,actor,session,hash)).data,{changed:true});
    assert.equal(calls[0][0],'pth_check_login_rate');
    assert.equal(calls[1][0],'pth_change_seller_password');
    assert.equal(calls[1][1].p_session_hash,session);
    assert.equal(calls[1][1].p_id,actor.id);
    const denied={rpc:async name=>({data:name!=='pth_check_login_rate'})};
    await assert.rejects(sellerProfile(denied,change,actor,session,hash),{status:429});
    const wrong={rpc:async name=>({data:name==='pth_check_login_rate'})};
    await assert.rejects(sellerProfile(wrong,change,actor,session,hash),{status:403});
    for(const viewer of [null,actor,{id:'staff',rol:'admin'},{rol:'mensajero'}]) {
        assert.equal(projectRow('gestores',{id:'child',parent_id:'owner',password:'pth:bcrypt:test'},viewer).password,undefined);
    }
});
