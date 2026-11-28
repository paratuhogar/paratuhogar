const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const at=html.indexOf('// Presentation hint only.');
const source=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at));
function fixture(values={},blocked=false){
 const attributes=new Set(),message={textContent:''},retry={hidden:true};let timeout,cleared=false;
 const context={window:{},document:{documentElement:{setAttribute:k=>attributes.add(k),hasAttribute:k=>attributes.has(k),removeAttribute:k=>attributes.delete(k)},getElementById:id=>id==='pth-startup-message'?message:id==='pth-startup-retry'?retry:null},
  localStorage:{getItem(key){if(blocked)throw Error('Blocked storage');return values[key]??null;},setItem(){assert.fail('A layout hint must never write account storage');}},
  setTimeout(callback){timeout=callback;return 1;},clearTimeout(){cleared=true;}};
 vm.runInNewContext(source,context);
 return{pending:()=>attributes.has('data-pth-work-loading'),context,message,retry,timeout:()=>timeout?.(),cleared:()=>cleared};
}
test('a remembered account uses presentation only, never adopts identity or permissions',()=>{
 const f=fixture({pth_session:JSON.stringify({data:{id:'synthetic',rol:'superadmin'}})});
 assert.equal(f.pending(),true);assert.equal(f.context.window.currentUserData,undefined);assert.equal(f.context.window.isAdmin,undefined);
 f.context.window.PTHStartupView.finish();assert.equal(f.pending(),false);assert.equal(f.cleared(),true);
});
test('an optional corrupt offline hint cannot cancel a valid remembered-account loading view',()=>{
 const f=fixture({pth_session:JSON.stringify({data:{id:'synthetic'}}),pth_offline_context_v1:'{broken'});
 assert.equal(f.pending(),true);
});
test('an offline account hint can prepare the frame without creating a live session',()=>{
 const f=fixture({pth_offline_context_v1:JSON.stringify({profile:{id:'synthetic'}})});
 assert.equal(f.pending(),true);assert.equal(f.context.window.currentUserData,undefined);
});
test('a public visitor, corrupt JSON and unavailable storage never hide the public store',()=>{
 for(const f of [fixture(),fixture({pth_session:'{broken'}),fixture({},true)])assert.equal(f.pending(),false);
});
test('a slow or failed startup offers a visible retry instead of an indefinite empty frame',()=>{
 const f=fixture({pth_session:JSON.stringify({data:{id:'synthetic'}})});
 f.timeout();assert.equal(f.pending(),true);assert.equal(f.retry.hidden,false);assert.match(f.message.textContent,/reintentar/i);
 f.context.window.PTHStartupView.finish();assert.equal(f.pending(),false);
 f.message.textContent='settled';f.context.window.PTHStartupView.fail();assert.equal(f.message.textContent,'settled');
});
