const {test}=require('node:test'),assert=require('node:assert/strict');
const {startPointsPostgres}=require('./helpers/points-postgres.cjs');
const fs=require('node:fs');
test('equipo · escala y concurrencia en PostgreSQL desechable',async t=>{
 const db=await startPointsPostgres();t.after(()=>db.stop());
 await db.query(`alter table gestores add column telefono text,add column password text, add column created_at timestamptz default now();
 grant select,update on pedidos,gestores to service_role;
 insert into gestores(id,nombre) values(md5('root')::uuid,'Root');
 alter table pedidos disable trigger user;`);
 await db.query(fs.readFileSync('supabase/migrations/20261226143000_team.sql','utf8'));
 const run=async(op,b={})=>(await db.service("select pth_team(md5('root')::uuid,$1,$2) as r",[op,b])).rows[0].r;
 for(const [members,orders] of [[5,100],[25,1000],[100,10000],[500,50000],[1000,100000]]){
  await db.query(`truncate pedidos;delete from gestores where parent_id is not null;
  insert into gestores(id,nombre,parent_id) select md5('seller'||i)::uuid,'seller'||i,md5('root')::uuid from generate_series(1,${members}) i;
  insert into pedidos(id,gestor,subgestor_nombre,comision_subgestor,comision_total,total,estado,pago_subgestor,producto,fecha)
  select md5(i::text)::uuid,'Root','seller'||(1+i%${members}),3,6,100,'Entregado','Pendiente','Demo',now()-make_interval(days=>i%180) from generate_series(1,${orders}) i;
  analyze pedidos;analyze gestores;`);
  const metrics={orders};
  for(const op of ['summary','payroll','report']){
   const start=performance.now(),r=await run(op,{days:30});metrics[op]=[Math.round(performance.now()-start),JSON.stringify(r).length];
   if(op==='summary'){assert.equal(r.due,orders*3);assert.equal(r.totals.length,members);}
   if(op==='payroll'){assert.equal(r.length,15);assert.equal(r[0].matches,orders);}
   if(op==='report')assert.ok(r.rows.length);
  }
  console.log(JSON.stringify(metrics));
 }
 const member=(await db.query("select md5('seller1')::uuid id")).rows[0].id;
 const ids=(await run('due',{member})).map(r=>r.id);
 assert.equal(ids.length,100);
 const results=await Promise.allSettled([1,2].map(()=>run('pay',{member,ids,amount:300})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await run('receipts')).length,1);
 assert.equal((await run('summary')).due,299700);
});
