/* A deliberately saved, account-only device copy. Never credentials or shared cache. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.PTHOfflineCheckoutCopy=api;})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const AGE=7*86400000,DB='pth_offline_checkout_copy_v1',DESCRIPTION_LIMIT=8000;
  const fail=code=>{throw Object.assign(Error(code),{code});};
  function amount(raw){
    if(typeof raw!=='number'&&(typeof raw!=='string'||!raw.trim()))fail('INVALID');
    const result=Number(raw);
    if(!Number.isFinite(result)||result<0)fail('INVALID');
    return result;
  }
  const rate=raw=>raw==null||typeof raw==='string'&&!raw.trim()?null:amount(raw);
  const text=(value,limit=200)=>{const result=String(value??'');if(result.length>limit)fail('INVALID');return result;};
  function publicReference(value){const ref=text(value,2000).trim();if(!ref||/[<>\"']/.test(ref)||ref.startsWith('//'))return '';if(/^[a-z][a-z0-9+.-]*:/i.test(ref)){try{const url=new URL(ref);if(url.protocol!=='https:'||url.username||url.password||/\/storage\/v1\/object\/sign\//.test(url.pathname)||[...url.searchParams.keys()].some(key=>/^(token|access_token|apikey|api_key|signature|x-amz-signature)$/i.test(key)))return '';return ref;}catch(_){return '';}}return /(?:^|\/)\.\.(?:\/|$)/.test(ref)?'':ref;}
  function clean(input){
    if(!input||!Array.isArray(input.products)||!input.products.length||input.products.length>5000||!Array.isArray(input.clients)||input.clients.length>300||!Array.isArray(input.tariffs)||!input.tariffs.length||input.tariffs.length>5000)fail('INVALID');
    const ids=new Set(),products=input.products.map(row=>{const id=text(row.id,100),nombre=text(row.nombre,500),precio=amount(row.precio);if(!id||!nombre||ids.has(id))fail('INVALID');ids.add(id);const product={id,nombre,precio,slug:text(row.slug),disponible:text(row.disponible),categoria:text(row.categoria),proveedor:text(row.proveedor),tamaño_envio:text(row.tamaño_envio),garantia:text(row.garantia,2000),mensajeria:text(row.mensajeria),created_at:text(row.created_at),updated_at:text(row.updated_at)};if(Object.prototype.hasOwnProperty.call(row,'descripcion'))product.descripcion=text(row.descripcion,DESCRIPTION_LIMIT);if(typeof row.precio_flexible==='string'||typeof row.precio_flexible==='boolean'||typeof row.precio_flexible==='number'&&Number.isFinite(row.precio_flexible))product.precio_flexible=typeof row.precio_flexible==='string'?text(row.precio_flexible):row.precio_flexible;for(const field of ['thumbnail','image1','image2','image3'])product[field]=publicReference(row[field]);return product;});
    const seen=new Set(),clients=[];for(const row of input.clients){const phone=text(row.telefono);if(!phone||seen.has(phone))continue;seen.add(phone);clients.push({cliente:text(row.cliente),ci:text(row.ci),telefono:phone,direccion:text(row.direccion,4000)});}
    const tariffs=input.tariffs.map(row=>{
      const municipio=text(row.municipio),localidad=text(row.localidad);
      if(!municipio||!localidad)fail('INVALID');
      const md=rate(row.precio_mediano);
      return {municipio,localidad,precio_pequeno:rate(row.precio_pequeno),precio_grande:rate(row.precio_grande),
        ...(md===null?{}:{precio_mediano:md})};
    });
    const result={products,clients,tariffs};if(input.omittedDescriptions!==undefined){if(!Number.isInteger(input.omittedDescriptions)||input.omittedDescriptions<0||input.omittedDescriptions>products.length)fail('INVALID');if(input.omittedDescriptions)result.omittedDescriptions=input.omittedDescriptions;}if(JSON.stringify(result).length>4000000)fail('INVALID');return result;
  }
  function indexedStore(idb){
    let opening;
    const open=()=>opening||(opening=new Promise((resolve,reject)=>{
      if(!idb){reject(Object.assign(Error('STORAGE'),{code:'STORAGE'}));return;}
      const request=idb.open(DB,1);
      request.onupgradeneeded=()=>request.result.createObjectStore('copies',{keyPath:'owner'});
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
      request.onerror=request.onblocked=()=>{opening=null;reject(Object.assign(Error('STORAGE'),{code:'STORAGE'}));};
    }));
    async function transaction(owner,mode,mutate){
      const db=await open();
      return new Promise((resolve,reject)=>{
        let result,error;
        const tx=db.transaction('copies',mode),store=tx.objectStore('copies'),request=store.get(owner);
        request.onsuccess=()=>{
          try{
            const row=request.result??null;
            result=mutate(row);
            if(mode==='readwrite'&&result!==row){
              if(result===null)store.delete(owner);
              else store.put(result);
            }
          }catch(problem){error=problem;tx.abort();}
        };
        tx.oncomplete=()=>resolve(result);
        tx.onerror=tx.onabort=()=>reject(error||Object.assign(Error('STORAGE'),{code:'STORAGE'}));
      });
    }
    return {read:owner=>transaction(owner,'readonly',row=>row),update:(owner,fn)=>transaction(owner,'readwrite',fn)};
  }
  const deviceStorage=()=>{try{return globalThis.localStorage;}catch(_){return null;}};
  const scope=profile=>[text(profile?.id,100),text(profile?.nombre),text(profile?.rol),text(profile?.parent_id,100)];
  function create(idb,{now=Date.now,store=indexedStore(idb)}={}){
    const ownerKey=owner=>{if(typeof owner!=='string'||!owner||owner.length>100)fail('ACCOUNT');return owner;};
    async function save(owner,input,{consent=false,sessionUntil=null,localUntil=null,profile=null,storage=deviceStorage(),guard=()=>true}={}){
      ownerKey(owner);
      if(profile?.id!==owner)fail('ACCOUNT');
      if(consent!==true)fail('CONSENT');
      const data=clean(input),savedAt=now(),until=sessionUntil===null?NaN:Number(sessionUntil);
      if(!Number.isFinite(until)||until<=savedAt)fail('SESSION_EXPIRED');
      const expiresAt=Math.min(Number.isFinite(localUntil)&&localUntil>savedAt?localUntil:until,savedAt+AGE);
      return store.update(owner,()=>{
        if(!guard()||storage&&JSON.stringify(scope(localProfile(storage)))!==JSON.stringify(scope(profile)))fail('ACCOUNT');
        return {version:1,checkedAmounts:true,owner,scope:scope(profile),savedAt,expiresAt,...data};
      });
    }
    async function read(owner,{profile=null}={}){
      ownerKey(owner);
      const validate=row=>{
        if(!row||profile?.id!==owner||JSON.stringify(row.scope)!==JSON.stringify(scope(profile)))return null;
        if(row.version!==1||row.owner!==owner||!Number.isFinite(row.savedAt)||!Number.isFinite(row.expiresAt)||
          now()<row.savedAt||now()>=row.expiresAt||row.expiresAt>row.savedAt+AGE)return null;
        try{
          const data=clean(row);
          // Older writers could coerce an absent rate to zero. Only a fresh
          // capture can distinguish those values from a deliberate zero.
          if(row.checkedAmounts!==true){
            for(const zone of data.tariffs)for(const key of ['precio_pequeno','precio_grande']){
              if(zone[key]===0)zone[key]=null;
            }
          }
          return {...row,...data};
        }catch(_){return null;}
      };
      if(!store.read)return store.update(owner,validate);
      const row=await store.read(owner);
      const valid=validate(row);
      if(!row||valid)return valid;
      // A concurrent tab may have saved a new copy since the read. Recheck
      // under the write lock and never delete a replacement.
      await store.update(owner,current=>current?.savedAt===row.savedAt&&
        JSON.stringify(current.scope)===JSON.stringify(row.scope)&&!validate(current)?null:current);
      return null;
    }
    return {save,read,async clear(owner){ownerKey(owner);return store.update(owner,()=>null);}};
  }
  function localProfile(storage){try{return storage.getItem('pth_secure_token')?JSON.parse(storage.getItem('pth_session')||'null')?.data||null:null;}catch(_){return null;}}
  async function capture({client,profile,products,tariffs,storage,token,sessionUntil,secureData=globalThis.PTHSecureData}){
    if(secureData?.refresh){const verified=await secureData.refresh();if(JSON.stringify([verified?.id,verified?.nombre,verified?.rol,verified?.parent_id])!==JSON.stringify([profile?.id,profile?.nombre,profile?.rol,profile?.parent_id]))fail('ACCOUNT');profile=verified;sessionUntil=secureData.expiresAt?.();}
    const identity=value=>JSON.stringify([value?.id,value?.nombre,value?.rol,value?.parent_id]);
    const stable=()=>identity(localProfile(storage))===identity(profile)&&storage.getItem('pth_secure_token')===token;
    if(!token||!profile?.id||!profile?.nombre||!stable())fail('ACCOUNT');
    if(!Number.isFinite(sessionUntil)||sessionUntil<=Date.now())fail('SESSION_EXPIRED');
    // Orders currently identify the salesperson by name. Fail closed for a
    // privileged account when that name cannot identify one existing account.
    if(!profile.parent_id&&['admin','administrador','superadmin','logistica'].includes(String(profile.rol).toLowerCase())){
      let names=client.from('gestores').select('id, nombre').eq('nombre',profile.nombre).limit(2);if(names.forSession)names=names.forSession(token);const result=await names;if(!stable())fail('ACCOUNT');if(result.error)fail(result.error.code||'NETWORK_ERROR');if(!Array.isArray(result.data)||result.data.length!==1||result.data[0].id!==profile.id)fail('CLIENT_SCOPE_AMBIGUOUS');
    }
    // Even an administrator's device copy includes only their own sales.
    let query=client.from('pedidos').select('cliente, ci, telefono, direccion').eq(profile.parent_id?'subgestor_nombre':'gestor',profile.nombre).order('fecha',{ascending:false}).limit(300);
    if(query.forSession)query=query.forSession(token);
    const result=await query;if(!stable())fail('ACCOUNT');if(result.error)fail(result.error.code||'NETWORK_ERROR');
    if(!Array.isArray(products))fail('INVALID');
    // Optional rich descriptions can exceed the compact device-copy bound.
    // Keep every product and its commercial fields; never truncate HTML or
    // modify the source. An empty local description also avoids lazy fetches.
    let omittedDescriptions=0;
    const compactProducts=products.map(row=>{if(row&&Object.prototype.hasOwnProperty.call(row,'descripcion')&&String(row.descripcion??'').length>DESCRIPTION_LIMIT){omittedDescriptions++;return {...row,descripcion:''};}return row;});
    return clean({products:compactProducts,tariffs,clients:result.data||[],omittedDescriptions});
  }
  function bindLifecycle(root,storage,copies){let previous=localProfile(storage)?.id||null,previousToken=storage?.getItem('pth_secure_token');const check=event=>{if(event?.reason==='expired'&&root.PTHSecureData?.hasOfflineContext?.(previous))return;const current=localProfile(storage)?.id||null,currentToken=storage?.getItem('pth_secure_token');if(previous&&!current&&!currentToken&&root.PTHSecureData?.hasOfflineContext?.(previous))return;if(previous&&(current!==previous||currentToken!==previousToken||event?.type==='pth:session-changed'||['logout','expired'].includes(event?.reason)))void copies.clear(previous).catch(()=>{});previous=current;previousToken=currentToken;};root.addEventListener('storage',check);root.addEventListener('pth:session-changed',check);return check;}
  return {AGE,DB,clean,indexedStore,create,capture,localProfile,bindLifecycle};
});
