const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const people=['Ana Pérez','Diana León','Administración'].map((nombre,i)=>({id:randomUUID(),rol:i===2?'admin':'gestor',nombre}));
const products=[
 ['pA','Lavadora LG 9 kg',320,25,'LAVADORAS','Lavadoraautomatica9KgLG.jpg'],
 ['pB','Nevera Royal 10 pies',380,20,'MUNDO FRIO','Nevera10piesRoyal.jpg'],
 ['pC','Freidora Sankey 4,2 L',73,6,'COCINA','Freidoradeaire4.2LSankey.jpg'],
 ['pD','Refrigerador Royal 5,5 pies',280,15,'MUNDO FRIO','Refrigerador5.5piesRoyal.jpg'],
 ['pE','Olla reina EKO 6 L',58,5,'COCINA','Ollareina6LEKO.jpg'],
 ['pF','Dispensador Royal',85,5,'HOGAR','DispensadordeaguaRoyal.jpg'],
 ['pG','Hidrolavadora Royal',110,8,'HOGAR','HidrolavadoraRoyal.jpg']
].map(([id,nombre,precio,comision,categoria,photo],i)=>({id,nombre,precio,comision,categoria,thumbnail:'/img_productos/'+photo,proveedor:'Almacén',disponible:i===6?'NO':'SI',garantia:'1 mes',tamaño_envio:i>1&&i!==3?'Pequeño':'Grande',precio_flexible:'NO',created_at:new Date(Date.now()-i*86400000).toISOString(),descripcion:nombre+' · Equipo de demostración'}));
const orders=[0,1,2,1,0].map((idx,i)=>({id:'orden-'+i,cliente:['Laura','Carlos','Rosa','Dalia','Raúl'][i]+' Demo',telefono:'535000000'+i,estado:i===3?'Cancelado':'Entregado',gestor:people[i===4?1:0].nombre,producto:'1x '+products[idx].nombre+' [USD]',fecha:new Date(Date.now()-(i+1)*86400000).toISOString(),total:products[idx].precio,comision_total:products[idx].comision,orden_dia:'D00'+i,origen:i===1?'Manual (Panel)':'Enlace Compartido'}));
async function shopDb(){
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table public.gestores(id uuid primary key,nombre text,rol text,parent_id uuid,estado text default 'activo',activo boolean default true);
 create table public.productos(id text primary key,nombre text,disponible text);
 create table public.pedidos(id text primary key,estado text,fecha timestamptz,gestor text,subgestor_nombre text,origen text,producto text);`);
 await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261220121623_commercial_store.sql'),'utf8'));
 await db.exec("create table public.tarifas_mensajeria(municipio text,localidad text); insert into public.tarifas_mensajeria values ('Centro Habana','Centro')");
 await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261226154502_quote_zone.sql'),'utf8'));
 for(const p of people)await db.query('insert into gestores(id,nombre,rol) values ($1,$2,$3)',[p.id,p.nombre,p.rol]);
 for(const p of products)await db.query('insert into productos values ($1,$2,$3)',[p.id,p.nombre,p.disponible]);
 for(const o of orders)await db.query('insert into pedidos values ($1,$2,$3,$4,null,$5,$6)',[o.id,o.estado,o.fecha,o.gestor,o.origen,o.producto]);
 await db.exec(`alter table public.pedidos add column submission_token text;
 create table public.inventario_eventos(producto_id text,tipo text,valor_anterior text,valor_nuevo text,confiable boolean,ocurrido_en timestamptz);`);
 const more=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261220134000_shopping_assistant.sql'),'utf8');
 await db.exec(more.slice(0,more.indexOf('select cron.schedule')).replace('where id=any(ids)','where id=any(ids::text[])')+'commit;');
 await db.exec(`create table public.short_links(slug text primary key,gestor text,original_url text);
 create table public.precios_personalizados(gestor text,producto_id text,visible_subgestor boolean);
 alter table public.pedidos add column comision_total numeric,add column comision_subgestor numeric;
 create schema pth_points;
 create table pth_points.captures(id uuid,order_id text,beneficiary_id uuid,submission_key text,original_at timestamptz,original_source text,request_snapshot jsonb,order_reference text);
 create table pth_points.lines(capture_id uuid,product_name text);`);
 for(const file of ['20261219105555_studio_insights.sql','20270101120000_sales_campaigns.sql'])
  await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations',file),'utf8'));
 await db.exec(fs.readFileSync(path.join(__dirname,'desk-dependencies.sql'),'utf8'));
 await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20270101133000_sales_desk.sql'),'utf8'));
 await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20270101175249_sales_client_search.sql'),'utf8'));
 for(const o of orders)await db.query("update pedidos set cliente=$2,telefono=$3,orden_dia=$4,total=$5,comision_total=$6,direccion='N.º 12, Calle Sol (Centro)',municipio='Centro Habana',garantia_venta='1 mes',costo_mensajeria=0 where id=$1",[o.id,o.cliente,o.telefono,o.orden_dia,o.total,o.comision_total]);
 const call=async(actor,args)=>(await db.query('select public.'+((args.op.startsWith('desk-')||args.op==='reason')?'pth_sales_desk':args.op.startsWith('campaign-')?'pth_campaign':['ticket','status','daily','goals','follow'].includes(args.op)?'pth_shop_plus':'pth_shop_action')+'($1,$2) result',[actor,JSON.stringify(args)])).rows[0].result;
 return {db,call,close:()=>db.close()};
}
module.exports={shopDb,people,products,orders};
