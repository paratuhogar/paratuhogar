// Test-only lifecycle owner. Import binary helpers, NOT the package entry point:
// its process-wide exit-hook can force-exit node:test after explicit teardown.
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const deadline=20000;
function launch(file,args,env){
 const child=spawn(file,args,{env,stdio:['ignore','pipe','pipe']});
 let output='',spawnError;
 const capture=chunk=>{output=(output+chunk.toString()).slice(-12000);};
 child.stdout.on('data',capture);child.stderr.on('data',capture);
 child.once('error',error=>{spawnError=error;});
 const closed=new Promise(resolve=>child.once('close',(code,signal)=>resolve({code,signal,error:spawnError,output})));
 return {child,closed,output:()=>output};
}
async function finish(process,timeout=deadline){
 let timer;
 try{return await Promise.race([process.closed,new Promise((_,reject)=>{timer=setTimeout(()=>{process.child.kill('SIGKILL');reject(Error('Temporary PostgreSQL timed out: '+process.output()));},timeout);})]);}
 finally{clearTimeout(timer);}
}
function successful(result,label){
 if(result.error||result.code!==0)throw Error(label+': '+(result.error?.message||'code='+result.code+' signal='+result.signal)+'\n'+result.output);
}
exports.createNativeCluster=async function createNativeCluster(options){
 const dist=path.dirname(require.resolve('embedded-postgres'));
 const {default:getBinaries}=await import(pathToFileURL(path.join(dist,'binary.js')).href);
 const {ensureSymlinks}=await import(pathToFileURL(path.join(dist,'symlinks.js')).href);
 const {postgres,initdb}=await getBinaries();
 await ensureSymlinks(postgres,true);
 await Promise.all([fs.chmod(postgres,0o755),fs.chmod(initdb,0o755)]);
 const env={...process.env,LC_MESSAGES:'C'};
 let running=null,closing=null,stopped=false;
 return {
  async initialise(){
   const passwordFile=path.join(path.dirname(options.databaseDir),'fixture-password');
   await fs.writeFile(passwordFile,options.password+'\n',{mode:0o600});
   try{const p=launch(initdb,['--pgdata='+options.databaseDir,'--auth=password','--username='+options.user,'--pwfile='+passwordFile,'--lc-messages=C','--encoding=UTF8'],env);try{successful(await finish(p),'initdb failed');}finally{await p.closed;}}
   finally{await fs.unlink(passwordFile).catch(()=>{});}
  },
  async start(){
   if(running)throw Error('Temporary PostgreSQL already started');
   running=launch(postgres,['-D',options.databaseDir,'-p',String(options.port),...options.postgresFlags],env);
   let timer;
   try{await Promise.race([
    new Promise(resolve=>running.child.stderr.on('data',chunk=>{if(chunk.toString().includes('database system is ready to accept connections'))resolve();})),
    running.closed.then(result=>{throw Error('Temporary PostgreSQL exited during startup: '+JSON.stringify(result));}),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Temporary PostgreSQL startup timed out: '+running.output())),deadline);})
   ]);}finally{clearTimeout(timer);}
  },
  stop(){
   if(closing)return closing;
   closing=(async()=>{
    if(!running||stopped)return;
    const alreadyClosed=running.child.exitCode!==null||running.child.signalCode!==null;
    if(!alreadyClosed)running.child.kill('SIGINT');
    let result;
    try{result=await finish(running);}finally{await running.closed;stopped=true;}
    successful(result,alreadyClosed?'Temporary PostgreSQL exited unexpectedly':'Temporary PostgreSQL shutdown failed');
    if(alreadyClosed)throw Error('Temporary PostgreSQL exited before explicit teardown');
   })();
   return closing;
  }
 };
};
