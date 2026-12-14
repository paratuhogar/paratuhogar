// Local, disposable data only. Login goes directly to the existing gateway.
// No administrative credentials or bearer tokens are stored by this process.
import {createServer} from 'node:http';
import {createServer as portProbe} from 'node:net';
import {randomBytes} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Pool} from 'pg';
import {createNativeCluster} from '../tests/helpers/native-cluster.cjs';
import {servicePilot} from '../supabase/functions/secure-data/service-pilot.mjs';
import {canTest} from '../supabase/functions/secure-data/service-model.mjs';

const files=['/servicios.html','/js/secure-data.js','/js/service-page.mjs','/js/service-ui.mjs','/js/service-icons.mjs',
  '/css/service-pilot.css','/assets/fonts/Manrope.ttf','/supabase/functions/secure-data/service-model.mjs'];
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',mjs:'text/javascript',ttf:'font/ttf'};
const api='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/secure-data';
async function verifySession(authorization,apikey){
  const result=await fetch(api,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{apikey,authorization,'content-type':'application/json'},body:'{"action":"session"}'});
  if(result.status===401||result.status===403)return null;
  if(!result.ok)throw Error('Servicio de sesión no disponible');
  const {data}=await result.json();
  return data?.profile;
}

export function createPreview(pg,verify=verifySession){
  return createServer(async(req,res)=>{
    const host='127.0.0.1:'+req.socket.localPort;
    const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
    const deny=(status,message)=>reply(status,{data:null,error:{message}});
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://ljqwaovevfatkiigirhf.supabase.co; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    if(req.headers.host!==host)return deny(403,'Origen no permitido.');
    try{
      const path=new URL(req.url,'http://'+host).pathname;
      if(req.method==='GET' && path==='/'){res.writeHead(302,{location:'/servicios.html'});return res.end();}
      const photo=path==='/assets/icon-logo-96.webp'||path==='/assets/services/home.webp'||path==='/assets/services/categories.webp';
      if(req.method==='GET' && (files.includes(path)||photo)){
        const file=await readFile(new URL('..'+path,import.meta.url));
        res.writeHead(200,{'Content-Type':photo?'image/webp':types[path.split('.').pop()]});
        return res.end(file);
      }
      if(req.method!=='POST'||path!=='/api/service-pilot')return deny(404,'Página no disponible.');
      if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return deny(403,'Origen no permitido.');
      const auth=req.headers.authorization;
      if(!/^Bearer [a-f0-9]{64}$/.test(auth||''))return deny(401,'Inicia sesión.');
      let raw='';
      req.setEncoding('utf8');
      for await(const part of req){raw+=part;if(raw.length>12000)return deny(413,'Demasiados datos.');}
      const actor=await verify(auth,req.headers.apikey);
      if(!actor?.id)return deny(401,'Sesión caducada.');
      if(!canTest(actor))return deny(403,'Prueba reservada a administración.');
      const body=JSON.parse(raw);
      if(body?.action!=='service_pilot')return deny(400,'Operación no válida.');
      // Minimal identity mirror in this disposable cluster. No passwords, real
      // orders, commercial records or user-chosen IDs are imported.
      await pg.query(`insert into public.gestores(id,nombre,rol) values($1,$2,$3)
        on conflict(id) do update set rol=excluded.rol,nombre=excluded.nombre`,[actor.id,actor.nombre,actor.rol]);
      const db={async rpc(name,{p_actor_id,p_operation,p_body}){
        if(name!=='pth_service_pilot')throw Error();
        try{
          const result=await pg.service('select public.pth_service_pilot($1,$2,$3) as value',[p_actor_id,p_operation,p_body]);
          return {data:result.rows[0].value};
        }catch(error){return {error};}
      }};
      reply(200,await servicePilot(db,body,actor));
    }catch(error){
      if(error.publicCode)return reply(error.status,{data:null,error:{code:error.publicCode,message:error.message}});
      deny(503,'No se pudo comprobar la sesión o el pedido. Intenta de nuevo.');
    }
  });
}

async function start(){
  const dir=await mkdtemp(join(tmpdir(),'pth-service-pilot-'));
  const probe=portProbe();
  await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));
  const port=probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  const password=randomBytes(32).toString('hex');
  const cluster=await createNativeCluster({databaseDir:join(dir,'pg'),port,user:'postgres',password,
    postgresFlags:['-h','127.0.0.1','-k',dir,'-c','max_connections=12']});
  let pool,server,stopping;
  const stop=()=>stopping??=(async()=>{
    if(server?.listening)await new Promise(resolve=>server.close(resolve));
    await pool?.end();
    await cluster.stop();
    await rm(dir,{recursive:true,force:true});
  })();
  try{
    await cluster.initialise();await cluster.start();
    pool=new Pool({host:'127.0.0.1',port,user:'postgres',database:'postgres',password,max:4});
    await pool.query(`create role service_role nologin bypassrls; create role anon nologin; create role authenticated nologin;
      create table public.gestores(id uuid primary key,nombre text,rol text,parent_id uuid,estado text default 'activo',activo boolean default true);
      grant select on public.gestores to service_role;`);
    await pool.query(await readFile(new URL('../supabase/migrations/20261213212150_service_orders_pilot.sql',import.meta.url),'utf8'));
    server=createPreview({query:(...args)=>pool.query(...args),async service(...args){
      const client=await pool.connect();
      try{await client.query('set role service_role');return await client.query(...args);}
      finally{await client.query('reset role');client.release();}
    }});
    await new Promise((resolve,reject)=>server.once('error',reject).listen(8080,'127.0.0.1',resolve));
    process.once('SIGINT',stop);process.once('SIGTERM',stop);
    console.log('Servicios · http://127.0.0.1:8080/servicios.html · Solo administración. Datos temporales.');
  }catch(error){await stop();throw error;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await start();
