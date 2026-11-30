// Native disposable PostgreSQL only. No production requests, credentials or rows.
const {before, after, test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {startCustomerBindingsPostgres} = require('./helpers/customer-bindings-postgres.cjs');
const migration = path.resolve(__dirname, '../supabase/migrations/20261129235820_checkout_verified_seller_identity.sql');
let db;
const a = randomUUID(), b = randomUUID(), unique = randomUUID(), child = randomUUID(), product = randomUUID();
before(async () => {
  db = await startCustomerBindingsPostgres();
  await db.query(fs.readFileSync(migration, 'utf8'));
  await db.query("insert into gestores(id,nombre,parent_id) values($1,'Same seller',null),($2,'Same seller',null),($3,'Unique seller',null),($4,'Child',$1)", [a,b,unique,child]);
  await db.query('insert into productos(id,nombre,"tamaño_envio") values($1,$2,$3)', [product,'Synthetic mattress','Grande']);
});
after(async () => { await db?.stop(); });
function row(phone, {seller = 'Same seller', hint = a, id = randomUUID()} = {}) {
  return {id, submission_token: 'pthn2.1795348800000.p.1.' + randomUUID() + '.actor.payload.providers.signature',
    proveedor: 'TEST', cliente: 'Synthetic', telefono: phone, producto: 'Synthetic mattress',
    total: 166, costo_mensajeria: 6, comision_total: 8, estado: 'Pendiente', gestor: seller,
    origen: 'Manual (Panel)', ...(hint === undefined || hint === null ? {} : {_binding_seller_id: hint})};
}
const insert = (rows, table = 'pedidos') => db.service('select public.pth_insert_checkout($1,$2) as receipt', [table, JSON.stringify(rows)]);
const count = async id => (await db.query('select count(*) as n from pedidos where id=$1', [id])).rows[0].n;

test('same-name principals save their own immutable ID proof without changing money or merging profiles', async () => {
  for (const [phone,id] of [['58129101',a],['58129102',b]]) {
    const order = row(phone, {hint:id});
    const receipt = await insert([order]);
    assert.equal(receipt.rows[0].receipt.length, 1);
    const proof = (await db.service('select seller_id from pth_customers.confirmed_orders where order_id=$1', [order.id])).rows[0];
    assert.equal(proof.seller_id, id);
    const saved = (await db.query('select total,costo_mensajeria,comision_total,gestor from pedidos where id=$1', [order.id])).rows[0];
    assert.deepEqual(saved, {total:'166',costo_mensajeria:'6',comision_total:'8',gestor:'Same seller'});
  }
  assert.equal((await db.query("select count(*) as n from gestores where nombre='Same seller'")).rows[0].n, '2');
});

test('legacy ambiguous names fail explicitly and roll the whole insert back', async () => {
  const order = row('58129103', {hint:null});
  await assert.rejects(insert([order]), error => error.code === 'PVS01');
  assert.equal(await count(order.id), '0');
});

test('a wrong, malformed or inactive seller hint never falls back to a same-name account', async () => {
  for (const hint of [unique, child, randomUUID(), 'bad-id', '']) {
    const order = row('58129104', {hint});
    await assert.rejects(insert([order]), error => error.code === 'PVS02');
    assert.equal(await count(order.id), '0');
  }
  await db.query("update gestores set estado='bloqueado' where id=$1", [b]);
  try {
    const order = row('58129104', {hint:b});
    await assert.rejects(insert([order]), error => error.code === 'PVS02');
    assert.equal(await count(order.id), '0');
  } finally { await db.query("update gestores set estado='activo' where id=$1", [b]); }
});

test('unique legacy names still work and an identity hint cannot leak into a following RPC', async () => {
  await insert([row('58129105', {seller:'Unique seller',hint:null})]);
  const connection = await db.connect();
  try {
    await connection.query('begin'); await connection.query('set local role service_role');
    const first = row('58129106');
    await connection.query('select public.pth_insert_checkout($1,$2)', ['pedidos',JSON.stringify([first])]);
    await connection.query('savepoint before_legacy');
    const second = row('58129107', {hint:null});
    await assert.rejects(connection.query('select public.pth_insert_checkout($1,$2)', ['pedidos',JSON.stringify([second])]), e => e.code === 'PVS01');
    await connection.query('rollback to savepoint before_legacy');
    await connection.query('commit');
    assert.equal(await count(first.id), '1'); assert.equal(await count(second.id), '0');
  } finally { await connection.query('rollback'); connection.release(); }
});

test('parallel retries preserve one order, one number and one binding event', async () => {
  const order = row('58129108');
  const receipts = await Promise.all([insert([order]),insert([order])]);
  assert.deepEqual(receipts[0].rows, receipts[1].rows);
  assert.equal(await count(order.id), '1');
  assert.equal((await db.query('select count(*) as n from customer_binding_events where order_id=$1', [order.id])).rows[0].n, '1');
});

test('the unchanged points wrapper accepts the seller hint and captures only the named beneficiary', async () => {
  await db.query("update pth_points.config set enabled=true,started_at=clock_timestamp()-interval '1 day'");
  const order = row('58129109', {hint:b});
  const capture = {pedido_id:order.id,beneficiary_id:b,sales_channel:'referral_link',lines:[{producto_id:product,cantidad:1}]};
  await db.service('select public.pth_insert_checkout_points($1,$2,$3)', ['pedidos',JSON.stringify([order]),JSON.stringify([capture])]);
  assert.equal((await db.service('select seller_id from pth_customers.confirmed_orders where order_id=$1',[order.id])).rows[0].seller_id,b);
  assert.equal((await db.service('select beneficiary_id from pth_points.captures where order_id=$1',[order.id])).rows[0].beneficiary_id,b);
});

test('browser roles cannot set a hint and call the private insertion path', async () => {
  for (const role of ['anon','authenticated']) {
    const connection = await db.connect();
    try {
      await connection.query('set role ' + role);
      await assert.rejects(connection.query('select public.pth_insert_checkout($1,$2)', ['pedidos',JSON.stringify([row('58129110')])]), e => e.code === '42501');
    } finally { await connection.query('reset role'); connection.release(); }
  }
});

test('the actual authenticated gateway carries its verified actor through the real SQL trigger', async () => {
  const {fixture} = await import('./fixtures/new-checkout.mjs');
  const f = await fixture();
  f.rows.gestores[0].id=a; f.rows.gestores[1].id=b;
  for(const actor of f.rows.gestores)actor.nombre='Same seller';
  f.rows.pth_secure_sessions[0].gestor_id=a;
  for(const input of f.body.inputs){input.gestor='Same seller';input.telefono='58129111';input._binding_seller_id=b;}
  const rpc=f.db.rpc;
  f.db.rpc=async(name,args)=>{
    if(name!=='pth_insert_checkout')return rpc(name,args);
    try{
      const result=await db.service('select public.pth_insert_checkout($1,$2) receipt',[args.p_table,JSON.stringify(args.p_rows)]);
      for(const receipt of result.rows[0].receipt){
        const input=args.p_rows.find(r=>r.id===receipt.id);
        if(!f.rows.pedidos.some(r=>r.id===receipt.id))f.rows.pedidos.push({...input,...receipt,fecha:new Date().toISOString()});
      }
      return {data:result.rows[0].receipt,error:null};
    }catch(error){return {data:null,error:{code:error.code,message:error.message}};}
  };
  const quote=await f.quote();assert.equal(quote.error,null);
  const saved=await f.submit(quote);assert.equal(saved.error,null);assert.equal(saved.data.complete,true);
  const proofs=await db.service("select c.seller_id,p.total,p.comision_total from pth_customers.confirmed_orders c join pedidos p on p.id=c.order_id where p.telefono='58129111' order by p.proveedor");
  assert.deepEqual(proofs.rows,[{seller_id:a,total:'106',comision_total:'10'},{seller_id:a,total:'200',comision_total:'20'}]);
  assert.equal((await f.submit(quote)).data.complete,true);
  assert.equal((await db.query("select count(*) n from pedidos where telefono='58129111'")).rows[0].n,'2','one row per provider, not one batch per click');
});
