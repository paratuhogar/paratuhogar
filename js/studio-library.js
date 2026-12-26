/* Account library for studio.html only. Cached drafts never block catalogue loading. */
(function(root){
 'use strict';
 const endpoint='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/studio-library';
 const clone=v=>JSON.parse(JSON.stringify(v));
 const changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
 const uid=()=>crypto.randomUUID();
 const ordered=(a,b)=>b.at-a.at;
 function pack(data){
  const items={};
  for(const [format,preset] of Object.entries(data.presets||{}))items['preset:'+format]=preset;
  if(data.favorite)items.favorite={key:data.favorite,brand:data.brand,style:data.savedStyle};
  for(const [key,style] of Object.entries(data.classics||{}))items['base:'+key]=style;
  for(const [key,style] of Object.entries(data.variants))items['v:'+key]=style;
  data.templates.forEach((t,i)=>{
   t.id ||= uid(); t.at ||= Date.now()-i;
   items['t:'+t.id]={key:t.key,name:t.name,style:t.style,at:t.at};
  });
  for(const h of data.history)if(/^[a-z0-9]{7}$/.test(h.id))items['h:'+h.id]={name:h.name.slice(0,512),at:h.at};
  for(const [id,url] of Object.entries(data.photos))if(/^[a-zA-Z0-9_-]{1,128}$/.test(id)&&typeof url==='string'&&url.length<=2048)items['p:'+id]=url;
  return clone(items);
 }
 function unpack(items){
  const data={presets:{},brand:items.favorite?.brand||{},favorite:items.favorite?.key,savedStyle:items.favorite?.style,templates:[],history:[],variants:{},photos:{}};
  for(const [k,v] of Object.entries(items)){
   const id=k.slice(2);
   if(k.startsWith('preset:'))data.presets[k.slice(7)]=v;
   if(k.startsWith('base:'))(data.classics??={})[k.slice(5)]=v;
   if(k.startsWith('v:'))data.variants[id]=v;
   if(k.startsWith('t:'))data.templates.push({...v,id});
   if(k.startsWith('h:'))data.history.push({...v,id,link:'https://paratuhogar.org/?s='+id});
   if(k.startsWith('p:')&&id!=='__proto__')data.photos[id]=v;
  }
  data.templates.sort(ordered);data.history.sort(ordered);data.history=data.history.slice(0,2000);
  return data;
 }
 class Library{
  constructor(editor){
   this.editor=editor;this.account=editor.app.profile.id;this.storage=editor.storage;
   this.token=editor.app.token;this.revision=editor.data.sync?.revision??null;
   this.last=pack(editor.data);
   this.pending=new Set(editor.data.sync?.pending||Object.keys(this.last));
   this.templateVersions=editor.data.sync?.templateVersions||{};
   this.badge=editor.ms('cloud');this.badge.onclick=()=>this.run(true);
   this.reconnect=()=>this.run(true);
   this.resume=()=>{if(!document.hidden&&Date.now()-(this.checked||0)>10000)this.run(true)};
   root.addEventListener('online',this.reconnect);
   document.addEventListener('visibilitychange',this.resume);
   this.cache();this.initialSync=this.run(true);
  }
  valid(){
   const app=this.editor.app;
   return !this.closed&&!app.expired&&this.token===root.PTHStudioJobs.scope()&&this.storage===this.editor.storage&&this.account===app.profile?.id;
  }
  close(){
   this.closed=true;clearTimeout(this.timer);this.abort?.abort();
   root.removeEventListener('online',this.reconnect);document.removeEventListener('visibilitychange',this.resume);
  }
  status(text,state='pending'){
   this.badge.textContent=text;this.badge.dataset.state=state;
  }
  cache(){
   this.editor.data.sync={revision:this.revision,pending:[...this.pending],templateVersions:this.templateVersions};
   try{localStorage.setItem(this.storage,JSON.stringify(this.editor.data));this.local=true}
   catch{this.local=false}
   return this.local;
  }
  save(){
   if(!this.valid())return false;
   this.touched=true;
   const next=pack(this.editor.data);
   for(const key of new Set([...Object.keys(this.last),...Object.keys(next)])){
    if(!changed(this.last[key],next[key]))continue;
    if(key.startsWith('t:')&&!this.pending.has(key))this.templateVersions[key]=this.last[key]?.at??null;
    this.pending.add(key);
   }
   this.last=next;
   const result=this.cache();
   this.editor.workspace?.history();
   if(this.pending.size){
    this.status(result?'Guardado aquí · pendiente de sincronizar':'Sin espacio local · guardando en cuenta…');
    this.defer(550);
   }
   return result;
  }
  defer(ms){clearTimeout(this.timer);this.timer=setTimeout(()=>this.run(),ms)}
  async request(action,items){
   const response=await fetch(endpoint,{method:'POST',cache:'no-store',redirect:'error',
    signal:AbortSignal.any?.([this.abort.signal,AbortSignal.timeout(15000)])||AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json'},
    body:JSON.stringify({action,account:this.account,revision:this.revision,items})});
   if(!response.ok&&response.status!==409)throw Object.assign(Error(),{status:response.status});
   const result=await response.json();
   if(!Number.isSafeInteger(result?.revision)||(!result.saved&&!result.items))throw Error();
   return result;
  }
  merge(result){
   const editor=this.editor,remote=result.items,initial=this.revision===null;
   if('preferences' in result)editor.preferences=result.preferences;
   const selected=editor.data.templates[editor.ms('templates').value]?.id;
   const active=editor.key(),oldStyle=editor.style,oldPhotos=editor.data.photos;
   for(const k of this.pending){
    const local=this.last[k];
    // On first use keep prior browser-only designs without replacing a newer account default.
    if(initial&&remote[k]&&changed(remote[k],local)&&!this.touched){
     if(k.startsWith('v:')&&local){
      const id='t:'+uid();
      remote[id]={key:k.slice(2),name:'Importado de este dispositivo',style:local,at:Date.now()};
      this.pending.add(id);this.last[id]=remote[id];
     }
     this.pending.delete(k);continue;
    }
    // Two devices may have changed the same named template. Preserve both versions.
    if(k.startsWith('t:')&&remote[k]&&remote[k].at!==this.templateVersions[k]&&remote[k].at!==local?.at){
     if(local){
      const conflict='t:'+uid();
      this.last[conflict]={...local,name:('Copia · '+local.name).slice(0,40)};
      this.pending.add(conflict);
     }
     delete this.templateVersions[k];this.pending.delete(k);continue;
    }
    if(local===undefined)delete remote[k];else remote[k]=local;
   }
   this.revision=result.revision;
   const useFavorite=!this.loaded&&!this.touched&&!editor.app.preparing&&!editor.app.batch.ready;
   this.loaded=true;
   editor.data=unpack(remote);this.last=pack(editor.data);this.cache();
   if(useFavorite&&editor.data.favorite){
    [editor.theme.value,editor.format.value]=editor.data.favorite.split('.');
   }
   editor.style=editor.get();editor.sync();
   const index=editor.data.templates.findIndex(t=>t.id===selected);
   if(index>=0)editor.ms('templates').value=index;
   editor.workspace?.history();editor.workspace?.refresh();
   if(active!==editor.key()||changed(oldStyle,editor.style)||changed(oldPhotos,editor.data.photos)){
    editor.previous=null;editor.original=false;editor.app.changed();editor.app.preview();
   }
  }
  async run(refresh=false){
   if(!this.valid()||this.running)return;
   this.running=true;this.abort=new AbortController();clearTimeout(this.timer);
   this.status(this.pending.size?'Sincronizando cambios…':'Consultando tu cuenta…');
   try{
    if(refresh||this.revision===null){
     const result=await this.request('read');
     if(!this.valid())return;
     this.editor.preferences=result.preferences||null;
     if(result.revision!==this.revision)this.merge(result);
     this.loaded=true;
    }
    for(let tries=0;this.pending.size&&tries<4;tries++){
     const sent=this.last;
     const result=await this.request('write',sent);
     if(!this.valid())return;
     if(!result.saved){this.merge(result);continue}
     this.revision=result.revision;
     for(const key of this.pending)if(!changed(sent[key],this.last[key])){
      this.pending.delete(key);delete this.templateVersions[key];
     }else if(key.startsWith('t:'))this.templateVersions[key]=sent[key]?.at??null;
     this.cache();
    }
    if(this.pending.size)throw Error();
    this.checked=Date.now();this.delay=0;
    this.status(this.local?'Sincronizado con tu cuenta':'En tu cuenta · sin espacio local','ok');
   }catch(error){
    if(!this.valid())return;
    const prefix=this.local?'Copia local':'Sin guardar';
    if([401,403].includes(error.status))this.status(prefix+' · revisa tu sesión','error');
    else if([413,422].includes(error.status))this.status(prefix+' · revisa el tamaño o los datos del diseño','error');
    else{
     this.status(prefix+' · toca para reintentar','error');
     this.delay=Math.min((this.delay||2500)*2,60000);this.defer(this.delay);
    }
   }finally{this.running=false}
  }
 }
 root.PTHStudioLibrary=Library;
})(window);
