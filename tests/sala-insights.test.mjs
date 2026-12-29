import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createHandler} from '../supabase/functions/studio-insights/handler.mjs'

test('3D actions are limited to registered TV links, reports to the authenticated account',async()=>{
 const actor=randomUUID(),other=randomUUID(),calls=[]
 let url='https://paratuhogar.org/?ref='+actor+'&search=TV&ms=test123&sala=43'
 const db={
  from(){return this},select(){return this},eq(){return this},
  async maybeSingle(){return {data:{original_url:url}}},
  async rpc(name,args){calls.push({name,args});return {data:[]}}
 }
 const handler=createHandler(db,async token=>token==='Bearer synthetic-session'?actor:null)
 const post=(data,authorization='')=>handler(new Request('https://local.test',{method:'POST',headers:{origin:'https://paratuhogar.org',authorization},body:JSON.stringify(data)}))
 const event={action:'event',owner:other,visit:randomUUID(),slug:'test123',steps:['abrir','abrir','camara'],proofs:[]}
 assert.equal((await post(event)).status,202)
 const first=calls.pop()
 assert.equal(first.name,'sala_event_v1')
 assert.equal(first.args.p_owner,actor)
 assert.deepEqual(first.args.p_steps,['abrir','camara'])
 for(const steps of [['entregado'],['pedido'],['telefono'],['foto',{}],Array(7).fill('foto')])assert.equal((await post({...event,steps})).status,400)
 url=url.replace('sala=43','sala=999')
 assert.equal((await post(event)).status,400)
 const query={action:'sala-stats',owner:other}
 assert.equal((await post(query)).status,401)
 assert.equal((await post(query,'Bearer synthetic-session')).status,200)
 assert.deepEqual(calls,[{name:'sala_stats_v1',args:{p_owner:actor}}])
})
