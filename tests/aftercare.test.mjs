import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {draft,internal,phone,pickup} from '../js/aftercare-messages.mjs';
import {normalize} from '../supabase/functions/sales-hub/handler.mjs';
import vm from 'node:vm';

test('public messages use only the first name, product, handoff and personal link',()=>{
 const o={cliente:'Lía Rodríguez',producto:'1x Split LG [USD]',telefono:'51234567',comision_total:952,ci:'12345678910',gestor:'Privado',direccion:'Privado'};
 assert.equal(phone(o.telefono),'5351234567');
 assert.equal(phone('123'),'');
 for(const type of ['recommend','review','service']){
  const text=draft(o,type,'https://paratuhogar.org/?s=abcd');
  assert.match(text,/Lía.*recibiste.*Split LG/);
  assert.doesNotMatch(text,/Rodríguez|952|Privado|51234567|12345678910|USD|gestor|comisi/i);
  assert.equal(text.includes('?s=abcd'),type==='recommend');
  assert.equal(internal(draft({...o,cliente:'Gestora',producto:'Subgestor'},type)),false);
 }
 assert.ok(internal('SubGESTOR'));assert.ok(internal('ge\u200bstor'));assert.ok(internal('comisión'));
 o.municipio='Almacén';
 assert.ok(pickup(o));assert.match(draft(o,'service'),/recogiste/);
 assert.match(draft({...o,producto:'1x LG + 1x TV'},'review'),/tu pedido/);
});
test('recommendations require an explicit entry and visit, not referral memory',()=>{
 const owner=randomUUID();
 for(const [search,expected] of [['?ref='+owner+'&utm_source=posventa',true],['?ref='+owner,false],['?ref='+owner+'&utm_source=posventa&_pth_ref=memory',false]]){
  const window={location:{search}};
  vm.runInNewContext(readFileSync('js/affiliate-links.js','utf8'),{window,URL,URLSearchParams});
  assert.equal(window.PTHAffiliate.aftercare(),expected);
  assert.doesNotMatch(window.PTHAffiliate.publicName({nombre_publico:'Subgestor XX'}),/gestor/i);
 }
 const event={op:'event',owner,event:'visit',campaign:'posventa'};
 assert.equal(normalize(event).campaign,'posventa');
 assert.equal(normalize({...event,event:'view'}).campaign,undefined);
 assert.throws(()=>normalize({op:'review',kind:'product',order:'o',product:'p',permission:true,alias:'Ana',quote:'Mi subgestora llegó'}));
});

test('verified seller, team notice, single claim, revisions, opt out, reversal and campaign attribution',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const [a,b,other,one,two,three]=Array.from({length:6},()=>randomUUID());
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create schema private;create schema pth_points;create schema pth_customers;
 create table gestores(id uuid primary key,nombre text,parent_id uuid,rol text,estado text default 'activo',activo boolean default true,password text default 'demo');
 create table pedidos(id uuid primary key,gestor text,subgestor_nombre text,telefono text,estado text,comision_total numeric,comision_subgestor numeric);
 create table pth_customers.confirmed_orders(order_id uuid primary key,seller_id uuid,parent_id uuid,seller_name text,parent_name text);
 create table pth_points.captures(order_id uuid primary key,beneficiary_id uuid,original_at timestamptz default now(),request_snapshot jsonb);
 create table pth_secure_sessions(gestor_id uuid,expires_at timestamptz,token_hash text,credential_hash text);
 create table pth_op_cards(id uuid,owner_id uuid,payload jsonb,rev bigint default 1);
 create function pth_op_phone(t text) returns text language sql immutable as $$select case when length(t)=8 then '53'||t else t end$$;
 create table private.shop_metrics(owner uuid,day date,event text,product text,n int default 1,primary key(owner,day,event,product));
 create table private.shop_reviews(owner uuid,order_key text,kind text,status text,permission_at timestamptz);
 create function public.pth_shop_action(p_actor uuid,args jsonb) returns jsonb language sql as $$ select '{}'::jsonb $$;
 insert into gestores(id,nombre,parent_id,rol) values('${a}','A',null,'gestor'),('${b}','B','${a}','subgestor'),('${other}','C',null,'gestor');
 insert into pth_secure_sessions select id,now()+interval '1 day',encode(sha256(convert_to(id::text,'UTF8')),'hex'),encode(sha256(convert_to(password,'UTF8')),'hex') from gestores;
 insert into pedidos values ('${one}','A','B','51234567','Pendiente',8,3),('${two}','A',null,'52345678','Entregado',0,null),('${three}','A','B','5351234567','Pendiente',10,2);
 insert into pth_customers.confirmed_orders values ('${one}','${b}','${a}','B','A'),('${two}','${a}',null,'A',null),('${three}','${b}','${a}','B','A');`);
 await db.exec(readFileSync('supabase/migrations/20261229135031_aftercare.sql','utf8'));
 const request=async(owner,action='inbox',ids=[],rev=null,token=owner)=>(await db.query('select pth_aftercare($1,$2,$3,$4,$5) as value',[owner,token,action,ids,rev])).rows[0].value;
 await assert.rejects(request(a,'list',[],null,b),/session/);
 assert.deepEqual((await request(a)).cards,[]);
 await db.exec("update pedidos set estado='Entregado' where id='"+one+"'");
 assert.deepEqual((await request(other)).cards,[]);
 assert.ok((await request(a)).cards[0].team);
 assert.equal((await request(b)).cards[0].team,undefined);
 assert.deepEqual((await request(b,'seen',[one])).ids,[one]);
 assert.deepEqual((await request(b,'seen',[one])).ids,[]);
 await assert.rejects(request(a,'happy',[one],0),/refresh/);
 await db.exec("update pedidos set comision_subgestor=5 where id='"+one+"'");
 assert.equal((await request(b)).cards[0].fresh,undefined);
 assert.ok((await request(b,'later',[one],0)).due);
 await assert.rejects(request(b,'happy',[one],0),/refresh/);
 await request(b,'issue',[one],1);
 await assert.rejects(request(b,'happy',[one],2),/refresh/);
 await request(b,'resolved',[one],2);
 await request(b,'exclude',[one],3);
 await db.exec("update pedidos set estado='Entregado' where id='"+three+"'");
 assert.ok((await request(b)).cards[0].blocked);
 await db.exec("update pedidos set comision_total=10 where id='"+two+"'");
 assert.ok((await request(a)).cards.find(c=>c.id===two).fresh);
 await db.exec(`select pth_aftercare_visit(null,'{"owner":"${a}","op":"event","event":"visit"}');
 insert into pth_points.captures(order_id,beneficiary_id,request_snapshot) values('${two}','${a}','{"campaign":"posventa","sales_channel":"referral_link"}'),('${one}','${a}','{"sales_channel":"referral_link"}');`);
 assert.deepEqual((await request(a,'list')).stats,{happy:0,orders:1,visits:1,delivered:1,reviews:0});
 await db.exec("update pedidos set estado='Cancelado' where id='"+two+"'");
 assert.equal((await request(a,'list')).stats.delivered,0);
 assert.ok(!(await request(a)).cards.some(c=>c.id===two));
 await db.exec("update gestores set activo=false where id='"+a+"'");
 await assert.rejects(request(b),/session/);
 await db.exec('set role anon');
 await assert.rejects(db.exec('select * from private.aftercare'),/permission/);
});
