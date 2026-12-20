// Only service-side clients get this adapter. No signed URLs outlive consent.
export const bucket='pth-commercial-media';
export const maxBytes=400000;
export function privatePhotos(storage){
 const files=storage.from(bucket);
 const path=id=>{
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))throw Error('Invalid media');
  return id+'.jpg';
 };
 return {
  async write(id,bytes){
   if(!bytes.length||bytes.length>maxBytes)throw Error('Invalid size');
   const {error}=await files.upload(path(id),bytes,{contentType:'image/jpeg',upsert:false,cacheControl:'0'});
   if(error)throw error;
  },
  async remove(id){
   const {error}=await files.remove([path(id)]);
   if(error)throw error;
  },
  async read(id){
   const {data,error}=await files.download(path(id));
   if(error||!data||data.size>maxBytes)throw Error('Image unavailable');
   return data;
  }
 };
}
