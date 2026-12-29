const {test}=require('node:test'),assert=require('node:assert/strict')
const {createHash,randomUUID}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
const {startPointsPostgres}=require('./helpers/points-postgres.cjs')
test('3D funnel, separate owners, verified receipt, delivered or reversed order',async t=>{
 const db=await startPointsPostgres();t.after(()=>db.stop())
 for(const file of ['20261219105555_studio_insights.sql','20261229161334_sala_insights.sql'])
  await db.query(fs.readFileSync(path.join(__dirname,'../supabase/migrations',file),'utf8'))
 for(const role of ['anon','authenticated']){
  const q=await db.query("select has_function_privilege($1,'public.sala_stats_v1(uuid)','execute') r,has_function_privilege($1,'public.sala_event_v1(uuid,text,uuid,text,text[],text[])','execute') w",[role])
  assert.deepEqual(q.rows[0],{r:false,w:false})
 }
 const owner=randomUUID(),other=randomUUID(),visit=randomUUID(),product=randomUUID(),id=randomUUID()
 const event=(steps,proofs=[],actor=owner)=>db.service('select public.sala_event_v1($1,$2,$3,$4,$5,$6)',[actor,'tva1234',visit,'Selectron',proofs,steps])
 const stats=async(actor=owner)=>(await db.service('select * from public.sala_stats_v1($1)',[actor])).rows
 await event(['abrir','camara']);await event(['camara','foto','consulta','carrito']);await event(['abrir']);await event(['comparar'],[],other)
 assert.deepEqual(await stats(other),[])
 assert.deepEqual((await stats())[0],{product:'Selectron',visits:'1',opens:'1',camera:'1',compare:'0',photo:'1',ask:'1',cart:'1',orders:'0',delivered:'0'})
 await db.query('update pth_points.config set enabled=true,started_at=clock_timestamp()')
 await db.query("insert into gestores(id,nombre) values($1,'Prueba')",[owner])
 await db.query("insert into productos(id,nombre,\"tamaño_envio\") values($1,'Selectron','Mediano')",[product])
 const row={id,submission_token:'pthn2.1795348800000.p.1.'+randomUUID()+'.actor.payload.providers.signature',proveedor:'REF',cliente:'Prueba',telefono:'55555555',ci:'11111111111',direccion:'Test',municipio:'Test',producto:'Selectron',total:100,costo_mensajeria:0,comision_total:10,estado:'Pendiente',gestor:'Prueba',origen:'Manual (Panel)'}
 const capture={pedido_id:id,beneficiary_id:owner,sales_channel:'referral_link',lines:[{producto_id:product,cantidad:1}]}
 const receipt=(await db.service("select public.pth_insert_checkout_points('pedidos',$1,$2) value",[JSON.stringify([row]),JSON.stringify([capture])])).rows[0].value[0]
 const proof=createHash('sha256').update(visit+':'+receipt.orden_dia).digest('hex')
 await event([],['a'.repeat(64)]);assert.equal((await stats())[0].orders,'0')
 await event([],[proof]);await event([],[proof]);assert.equal((await stats())[0].orders,'1')
 assert.equal((await stats())[0].delivered,'0')
 await db.query("update pedidos set estado='Entregado' where id=$1",[id])
 assert.equal((await stats())[0].delivered,'1')
 await db.query("update pedidos set estado='Cancelado' where id=$1",[id])
 assert.equal((await stats())[0].delivered,'0')
})
