// Opt-in local diagnostics. No fetch, telemetry, identifiers, URLs or persistence.
const observed={lcpCandidateMs:null,clsMaxSession:null,worstObservedInteractionMs:null,longTasks:null,longestTaskMs:null};
const observers=[];
function observe(type,consume,options={}){
 if(typeof PerformanceObserver!=='function'||Array.isArray(PerformanceObserver.supportedEntryTypes)&&!PerformanceObserver.supportedEntryTypes.includes(type))return false;
 try{const observer=new PerformanceObserver(list=>consume(list.getEntries()));observer.observe({type,buffered:true,...options});observers.push(observer);return true;}catch(_){return false;/* Unsupported metrics never interrupt the store. */}
}
observe('largest-contentful-paint',entries=>{for(const entry of entries)observed.lcpCandidateMs=Math.round(entry.startTime);});
let sessionStart=null,previousShift=0,sessionScore=0;
if(observe('layout-shift',entries=>{
 for(const entry of entries){
  if(entry.hadRecentInput)continue;
  if(sessionStart===null||entry.startTime-previousShift>=1000||entry.startTime-sessionStart>=5000){sessionStart=entry.startTime;sessionScore=0;}
  previousShift=entry.startTime;sessionScore+=entry.value;
  observed.clsMaxSession=Math.max(observed.clsMaxSession,sessionScore);
 }
}))observed.clsMaxSession=0;
// This is a worst-observed duration, not an official percentile-adjusted INP.
// Keep only a number: no DOM targets, event names, interaction IDs or user data.
observe('event',entries=>{for(const entry of entries)if(entry.interactionId)observed.worstObservedInteractionMs=Math.max(observed.worstObservedInteractionMs||0,entry.duration);},{durationThreshold:40});
if(observe('longtask',entries=>{for(const entry of entries){observed.longTasks++;observed.longestTaskMs=Math.max(observed.longestTaskMs,entry.duration);}})){observed.longTasks=0;observed.longestTaskMs=0;}
const ms=value=>Number.isFinite(value)?Math.round(value):null;
export function snapshot(){
 const navigation=performance.getEntriesByType('navigation')[0];
 const resources=performance.getEntriesByType('resource');
 const groups={};
 for(const entry of resources){
  const group=['img','image'].includes(entry.initiatorType)?'images':['script','css','link'].includes(entry.initiatorType)?'scriptsAndStyles':'other';
  const item=groups[group]||(groups[group]={requests:0,reportedTransferBytes:0,unknownOrCachedRequests:0});
  item.requests++;item.reportedTransferBytes+=entry.transferSize||0;if(!entry.transferSize)item.unknownOrCachedRequests++;
 }
 return {schema:2,localOnly:true,navigationType:navigation?.type||'unknown',viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
  timingMs:{responseStart:ms(navigation?.responseStart),domContentLoaded:ms(navigation?.domContentLoadedEventEnd),loadEvent:ms(navigation?.loadEventEnd),firstContentfulPaint:ms(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),lcpCandidate:observed.lcpCandidateMs},
  experience:{clsMaxSession:observed.clsMaxSession,worstObservedInteractionMs:ms(observed.worstObservedInteractionMs),longTasks:observed.longTasks,longestTaskMs:ms(observed.longestTaskMs)},
  navigationReportedTransferBytes:navigation?.transferSize||0,resources:groups,
  caveat:'Local lab snapshot, not field Core Web Vitals or official INP. Unsupported observations may be absent. Zero transferSize may mean cache or unavailable cross-origin timing. LCP may still change. No URLs, account data or reports included.'};
}
export function stop(){for(const observer of observers)observer.disconnect();}
