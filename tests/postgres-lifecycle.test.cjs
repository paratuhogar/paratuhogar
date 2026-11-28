// Real disposable PostgreSQL and node:test subprocesses; no external services.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs/promises'),os=require('node:os');
async function child(fail,slowDisconnect=false){
 const source=`const {test}=require('node:test');const assert=require('node:assert/strict');
 const originalExit=process.exit;process.exit=function(code){const stack=new Error().stack;if(/exit-hook/.test(stack))process.stderr.write('DEPENDENCY_FORCED_EXIT\\n');return originalExit.call(this,code);};
 test('actual disposable cluster lifecycle',async()=>{const {startPointsPostgres}=require(${JSON.stringify(path.join(__dirname,'helpers/points-postgres.cjs'))});const db=await startPointsPostgres();try{assert.equal((await db.query('select 37 value')).rows[0].value,37);${slowDisconnect?"const client=await db.connect(),end=client.end;client.end=function(...args){setTimeout(()=>end.apply(this,args),250);};client.release();":""}}finally{await db.stop();await db.stop();} ${fail?"assert.fail('INTENTIONAL_ASSERTION_SENTINEL');":""}});`;
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'pth-lifecycle-test-')),file=path.join(directory,'fixture.cjs');
 await fs.writeFile(file,source);
 try{return await new Promise((resolve,reject)=>{const env={...process.env};delete env.NODE_TEST_CONTEXT;const p=spawn(process.execPath,['--test',file],{env});let output='';p.stdout.on('data',b=>output+=b);p.stderr.on('data',b=>output+=b);p.on('error',reject);p.on('close',(code,signal)=>resolve({code,signal,output}));});}
 finally{await fs.rm(directory,{recursive:true,force:true});}
}
test('native fixture teardown leaves node:test in control of successful process completion',async()=>{
 const result=await child(false);
 assert.doesNotMatch(result.output,/DEPENDENCY_FORCED_EXIT/,'a database dependency must not force-exit the test runner after cleanup');
 assert.equal(result.signal,null);assert.equal(result.code,0,result.output);
});
test('native fixture cleanup does not conceal an actual failed assertion',async()=>{
 const result=await child(true);
 assert.match(result.output,/INTENTIONAL_ASSERTION_SENTINEL/);assert.equal(result.code,1);assert.equal(result.signal,null);
});
test('native shutdown waits for slow real pool connections to disconnect cleanly',async()=>{
 const result=await child(false,true);assert.equal(result.code,0,result.output);assert.equal(result.signal,null);
 assert.doesNotMatch(result.output,/asynchronous activity after|uncaughtException|terminating connection/);
});
