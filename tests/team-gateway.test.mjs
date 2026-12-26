import {test} from 'node:test';
import assert from 'node:assert/strict';
import {team} from '../supabase/functions/secure-data/team.mjs';
import {projectRow,scopeFor} from '../supabase/functions/secure-data/policy.mjs';
const id='12345678-1234-4111-8111-123456789abc';
const owner={id,estado:'activo',rol:'gestor'};
const member='12345678-1234-4111-8111-123456789abd';
test('panel privado · nunca acepta el propietario desde el formulario',async()=>{
 let request;
 const db={rpc:async(name,b)=>{request=b;return {data:[]};}};
 for(const actor of [null,{...owner,parent_id:member},{...owner,estado:'bloqueado'},{...owner,rol:'mensajero'}])
  await assert.rejects(team(db,{operation:'summary'},actor));
 assert.equal(request,undefined);
 await team(db,{operation:'report',days:30,owner:member},owner);
 assert.deepEqual(request,{p_owner:id,op:'report',b:{days:30,offset:0}});
 await assert.rejects(team(db,{operation:'pay',ids:[id,id],member,amount:2,method:'Efectivo',date:'2025-12-12'},owner));
 await assert.rejects(team(db,{operation:'history',member:'otro'},owner));
 assert.equal(request.op,'report');
});
test('el principal no lee ni cambia contraseñas de miembros en consultas genéricas',()=>{
 assert.equal(projectRow('gestores',{id:member,parent_id:id,password:'synthetic'},owner).password,undefined);
 assert.throws(()=>scopeFor('gestores',owner,'update',{password:'synthetic'}));
});
