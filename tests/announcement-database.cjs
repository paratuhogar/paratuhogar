const {PGlite}=require(process.env.PTH_PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 const id='11111111-1111-4111-8111-111111111111';
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 grant usage on schema public to anon,authenticated,service_role;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
 create table public.gestores(id uuid primary key);insert into public.gestores values('${id}');`);
 await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/proposals/feedback-announcement.sql'),'utf8'));
 await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261222173543_academy_announcement.sql'),'utf8'));
 for(const table of ['pth_feedback_announcement_ack','pth_academy_announcement_ack']){
  assert.equal((await db.query(`select relrowsecurity from pg_class where oid='public.${table}'::regclass`)).rows[0].relrowsecurity,true);
  for(const role of ['anon','authenticated','service_role']){
   await db.exec('set role '+role);
   for(const sql of [`update public.${table} set gestor_id=gestor_id`,`delete from public.${table}`,`truncate public.${table}`])
    await assert.rejects(db.exec(sql),e=>e.code==='42501');
   if(role!=='service_role')for(const sql of [`select * from public.${table}`,`insert into public.${table}(gestor_id) values('${id}')`])await assert.rejects(db.exec(sql),e=>e.code==='42501');
   else{
    await db.exec(`insert into public.${table}(gestor_id) values('${id}')`);
    await assert.rejects(db.exec(`insert into public.${table}(gestor_id) values('${id}')`),e=>e.code==='23505');
    assert.equal((await db.query(`select * from public.${table}`)).rows.length,1);
   }
   await db.exec('reset role');
  }
 }
 console.log('PASS exact SQL: RLS, denied anonymous/authenticated reads+writes, service SELECT/INSERT only, unique account for each announcement');
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
