import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
test('local diagnostics measure layout sessions and slow interactions without retaining targets or identifiers',()=>{
 const observers=new Map();
 const context={innerWidth:390,innerHeight:844,devicePixelRatio:2,performance:{getEntriesByType:()=>[],getEntriesByName:()=>[]},
  PerformanceObserver:class{constructor(callback){this.callback=callback;}observe(options){observers.set(options.type,this);}disconnect(){this.stopped=true;}}};
 vm.runInNewContext(fs.readFileSync(new URL('../js/performance-diagnostics.mjs',import.meta.url),'utf8').replace(/export /g,''),context);
 const emit=(type,entries)=>{assert.ok(observers.has(type),'observer installed for '+type);observers.get(type).callback({getEntries:()=>entries});};
 emit('layout-shift',[{startTime:100,value:0.02,hadRecentInput:false},{startTime:500,value:0.03,hadRecentInput:false},{startTime:600,value:0.9,hadRecentInput:true},{startTime:2000,value:0.04,hadRecentInput:false}]);
 emit('event',[{interactionId:1,duration:128,target:{textContent:'PRIVATE_CUSTOMER'}},{interactionId:2,duration:240,target:{textContent:'PRIVATE_PHONE'}}]);
 emit('longtask',[{duration:75},{duration:60}]);
 const result=context.snapshot();
 assert.equal(result.experience.clsMaxSession,0.05);
 assert.equal(result.experience.worstObservedInteractionMs,240);
 assert.equal(result.experience.longTasks,2);
 assert.equal(result.experience.longestTaskMs,75);
 assert.doesNotMatch(JSON.stringify(result),/PRIVATE_|interactionId|target/);
 context.stop();assert.ok([...observers.values()].every(observer=>observer.stopped));
});
test('unsupported experience metrics remain unavailable instead of falsely reporting a perfect visit',()=>{
 const context={innerWidth:390,innerHeight:844,devicePixelRatio:2,performance:{getEntriesByType:()=>[],getEntriesByName:()=>[]},PerformanceObserver:class{observe(){throw Error('unsupported');}disconnect(){}}};
 vm.runInNewContext(fs.readFileSync(new URL('../js/performance-diagnostics.mjs',import.meta.url),'utf8').replace(/export /g,''),context);
 const result=context.snapshot();
 assert.equal(result.experience.clsMaxSession,null);
 assert.equal(result.experience.longTasks,null);
 assert.equal(result.experience.longestTaskMs,null);
});
test('a browser that silently ignores unsupported observation types also reports unavailable metrics',()=>{
 const context={innerWidth:390,innerHeight:844,devicePixelRatio:2,performance:{getEntriesByType:()=>[],getEntriesByName:()=>[]},PerformanceObserver:class{static supportedEntryTypes=[];observe(){}disconnect(){}}};
 vm.runInNewContext(fs.readFileSync(new URL('../js/performance-diagnostics.mjs',import.meta.url),'utf8').replace(/export /g,''),context);
 assert.equal(context.snapshot().experience.clsMaxSession,null);
 assert.equal(context.snapshot().experience.longTasks,null);
});
