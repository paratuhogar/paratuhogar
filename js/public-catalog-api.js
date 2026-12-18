/* The same existing public projection, always anonymous; no session restoration. */
(function(root){
  'use strict';
  let pending=null;
  async function download(lookup, firstOnly=false){
    const rows=[];
    for(let from=0;from<5000;from+=1000){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
      let result;
      try{
        const response=await root.fetch('https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/secure-data',{
          method:'POST',credentials:'omit',cache:'no-store',priority:'high',signal:controller.signal,
          headers:{apikey:'sb_publishable_DAuFcu0JjUo15yLDAev3MQ_9x5GIVXt','Content-Type':'application/json'},
          body:JSON.stringify({action:'query',table:'productos',op:'select',columns:'id,nombre,precio,categoria,disponible,thumbnail,garantia,mensajeria,proveedor,precio_flexible,created_at,updated_at',orders:[{column:'nombre',ascending:true}],...lookup,range:firstOnly?[0,15]:[from,from+999]})
        });
        result=await response.json();
        if(!response.ok||result.error||!Array.isArray(result.data))throw Error('No se pudo actualizar la copia pública. Inténtalo de nuevo.');
      }finally{clearTimeout(timer);}
      rows.push(...result.data);
      if(firstOnly||result.data.length<1000)return rows;
    }
    throw Error('El catálogo supera el límite de esta copia. Consulta la tienda con conexión.');
  }
  root.PTHPublicCatalog={
    available:(firstOnly=false)=>download({
      orders:[{column:'created_at',ascending:false},{column:'nombre',ascending:true},{column:'id',ascending:true}],
      columns:'id,nombre,precio,categoria,disponible,thumbnail,precio_flexible,created_at,garantia,mensajeria',
      filters:[{method:'eq',column:'disponible',value:'SI'}]
    },firstOnly),
    lookup(table,columns,column,value){
      if(!['gestores','precios_personalizados'].includes(table)||!value)throw Error('Unsupported public lookup');
      return download({table,columns,orders:[],filters:[{method:'eq',column,value}]});
    },
    fetch:()=>{if(!pending)pending=download().finally(()=>{pending=null;});return pending;}};
})(typeof window==='undefined'?globalThis:window);
