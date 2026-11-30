const {before, after, test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {startCustomerBindingsPostgres} = require('./helpers/customer-bindings-postgres.cjs');
let db;
const oldA=randomUUID(),oldB=randomUUID();
before(async()=>{
  db=await startCustomerBindingsPostgres();
  await db.query('alter table gestores add column telefono text; alter table gestores alter column id set default gen_random_uuid()');
  await db.query("insert into gestores(id,nombre,telefono) values($1,'Legacy A','52345678'),($2,'Legacy B','+53 5 2345678')",[oldA,oldB]);
  await db.query(fs.readFileSync(path.resolve(__dirname,'../supabase/migrations/20261127101214_prevent_customer_commercial_registration.sql'),'utf8'));
  await db.query(fs.readFileSync(path.resolve(__dirname,'../supabase/migrations/20261129235822_unique_commercial_phone_guard.sql'),'utf8'));
});
after(async()=>{await db?.stop();});
const duplicate=e=>e.code==='PVP01'||e.code==='23505';
const add=(phone,parent=null)=>db.service("insert into gestores(nombre,telefono,parent_id) values('New applicant',$1,$2) returning id",[phone,parent]);

test('new principal and child applications cannot reuse any spelling of a legacy phone',async()=>{
  for(const phone of ['52345678','5352345678','+53 5 234-5678','052345678','05352345678','005352345678']){
    await assert.rejects(add(phone),duplicate);
    await assert.rejects(add(phone,oldA),duplicate);
  }
  assert.equal((await db.query("select count(*) n from gestores where nombre in ('Legacy A','Legacy B')")).rows[0].n,'2','legacy accounts are not merged or deleted');
});

test('a new phone is unique regardless of role and a differently named person cannot reuse it',async()=>{
  await add('53456789');
  await assert.rejects(add('+53 53456789'),duplicate);
  await assert.rejects(db.service("insert into gestores(nombre,telefono,rol) values('Other name','005353456789','admin')"),duplicate);
  await add('+1 212 555 1234');
  await assert.rejects(add('0012125551234'),duplicate);
});

test('legacy profile updates and same-ID upserts work, but changing to an occupied phone does not',async()=>{
  await db.service("update gestores set estado='bloqueado' where id=$1",[oldB]);
  await db.service("update gestores set telefono='0053 52345678' where id=$1",[oldB]);
  await db.service("insert into gestores(id,nombre,telefono) values($1,'Legacy B','5352345678') on conflict(id) do update set telefono=excluded.telefono",[oldB]);
  await assert.rejects(db.service("update gestores set telefono='5353456789' where id=$1",[oldB]),duplicate);
  assert.equal((await db.query('select telefono from gestores where id=$1',[oldA])).rows[0].telefono,'52345678');
});

test('two concurrent registrations of one new phone create exactly one account',async()=>{
  const results=await Promise.allSettled([add('54567890'),add('+53 54567890')]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.filter(r=>r.status==='rejected'&&duplicate(r.reason)).length,1);
});

test('new commercial accounts require a usable phone without editing legacy blank phones',async()=>{
  for(const phone of [null,'','sin teléfono','123'])await assert.rejects(add(phone),e=>e.code==='PVP02');
});

test('an explicit false marker cannot opt a new account out or demote an existing protected phone',async()=>{
  const created=await db.service("insert into gestores(nombre,telefono,telefono_verificado_unico) values('Marker opt-out','56789012',false) returning id,telefono_verificado_unico");
  assert.equal(created.rows[0].telefono_verificado_unico,true);
  const id=created.rows[0].id;
  await db.service('update gestores set telefono_verificado_unico=false where id=$1',[id]);
  assert.equal((await db.query('select telefono_verificado_unico from gestores where id=$1',[id])).rows[0].telefono_verificado_unico,true);
  await assert.rejects(db.service("insert into gestores(nombre,telefono,telefono_verificado_unico) values('Duplicate opt-out','5356789012',false)"),duplicate);
});

test('partial unique index fences repeatable-read snapshots too',async()=>{
  const first=await db.connect(),second=await db.connect();
  try{
    await first.query('begin isolation level repeatable read');await first.query('set local role service_role');
    await second.query('begin isolation level repeatable read');await second.query('set local role service_role');
    await second.query('select count(*) from gestores');
    await first.query("insert into gestores(nombre,telefono) values('Concurrent A','55678901')");
    const pending=second.query("insert into gestores(nombre,telefono) values('Concurrent B','5355678901')");
    const rejection=assert.rejects(pending,e=>duplicate(e)||e.code==='40001');
    await first.query('commit');await rejection;
    await second.query('rollback');
    assert.equal((await db.query("select count(*) n from gestores where pth_customers.registration_phone(telefono)='55678901'")).rows[0].n,'1');
  }finally{await first.query('rollback');await second.query('rollback');first.release();second.release();}
});
