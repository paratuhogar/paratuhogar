import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('popularidad pública de 30 días por visitas y unidades entregadas sin datos de pedidos',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const ddl=await readFile(new URL('../supabase/migrations/20261222023900_catalog_popularity.sql',import.meta.url),'utf8');
  await db.exec(`
    create role anon;
    create role authenticated;
    create table productos(id uuid primary key default gen_random_uuid(),nombre text,disponible text);
    create table metricas_vistas(producto_id text,fecha timestamptz);
    create table pedidos(estado text,producto text,fecha_entrega timestamptz);
    insert into productos(nombre,disponible) values ('A + B','SI'),('C','SI'),('D','NO'),('E','SI'),('e','SI'),('F','SI');
    insert into metricas_vistas select id::text,now()-interval '1 day' from productos where nombre in ('C','D','A + B');
    insert into metricas_vistas select id::text,now() from productos where nombre='C';
    insert into metricas_vistas select id::text,now()-interval '31 days' from productos where nombre='F';
    insert into pedidos values
      ('Entregado','2x A + B [USD] + 3x C [CUP]',now()-interval '1 day'),
      ('Entregado','2× a + b [USD]',now()),
      ('Entregado','1x D [CUP] + 3x E [CUP]',now()),
      ('Entregado','100x C [CUP]',now()-interval '31 days'),
      ('Entregado','100x C [CUP]',now()+interval '1 day'),
      ('Pendiente','100x C [USD]',now()),
      ('Cancelado','100x C [USD]',now()),
      ('Entregado','100x C [USD]',null);
  `);
  const rows=(await db.query('select * from productos')).rows;
  const id=name=>rows.find(r=>r.nombre===name).id;
  await db.exec(ddl.split('select cron.schedule(')[0]);
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    await assert.rejects(db.query('select * from pth_catalog.recent_popularity'),/permission denied/);
    assert.deepEqual((await db.query('select * from pth_catalog_popularity() order by ventas')).rows,[
      {id:id('A + B'),vistas:2,ventas:1},{id:id('C'),vistas:1,ventas:2}
    ]);
    await db.exec('reset role');
  }
  await db.exec("update productos set disponible='NO' where nombre='C'");
  assert.equal((await db.query('select * from pth_catalog_popularity()')).rows.length,1);
  await db.exec('refresh materialized view concurrently pth_catalog.recent_popularity');
  assert.deepEqual((await db.query('select * from pth_catalog_popularity()')).rows,[{id:id('A + B'),vistas:1,ventas:1}]);
});
