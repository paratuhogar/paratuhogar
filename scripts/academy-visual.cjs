// Compare fresh browser captures with small colour grids decoded from the published MP4s.
// References stay in the repository. Browser clients never fetch them.
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {deflateSync,inflateSync}=require('node:zlib');
const assert=require('node:assert/strict');
const file='docs/guia-gestores/visual-academia.json';
const width=390,height=734;
function sample(data,channels,[x,y,w,h],cols,rows){
 const grid=Buffer.alloc(cols*rows*3);
 let ix=0;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const left=x+Math.floor(i*w/cols),right=x+Math.floor((i+1)*w/cols);
  const top=y+Math.floor(j*h/rows),bottom=y+Math.floor((j+1)*h/rows);
  const sum=[0,0,0];
  for(let a=top;a<bottom;a++)for(let b=left;b<right;b++){
   const n=(a*width+b)*channels;
   for(let c=0;c<3;c++)sum[c]+=data[n+c];
  }
  for(const value of sum)grid[ix++]=Math.round(value/((bottom-top)*(right-left)));
 }
 return grid;
}
function signature(data,channels,rect){
 const [x,y,w,h]=rect;
 return Buffer.concat([
  sample(data,channels,[0,0,width,height],26,49),
  sample(data,channels,[x+2,y+2,w-4,h-4],12,5)
 ]);
}
const scene=26*49*3;
function compare(expected,actual,a,b){
 assert.equal(a.length,b.length);
 const move=Math.max(...expected.map((v,i)=>Math.abs(v-actual[i])));
 function metric(start,end){
  let sum=0,changed=0;
  for(let i=start;i<end;i+=3){
   const delta=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
   sum+=delta;
   if(delta>25)changed++;
  }
  return {mean:+(3*sum/(end-start)).toFixed(2),changed:+(3*changed/(end-start)).toFixed(3)};
 }
 const frame=metric(0,scene),target=metric(scene,a.length);
 const stale=move>10||frame.mean>8||frame.changed>.09||target.mean>13||target.changed>.22;
 return {move,frame,target,stale};
}
function buildReferences(clips){
 const before=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
 const result={};
 for(const [id,{hash,steps}] of Object.entries(clips)){
  const video='assets/academia/'+id+'.mp4';
  assert.equal(createHash('sha256').update(fs.readFileSync(video)).digest('hex').slice(0,16),hash);
  const layout=JSON.stringify(steps.map(s=>s.rect));
  if(before[id]?.hash===hash&&before[id].layout===layout){result[id]=before[id];continue}
  const bytes=width*height*3;
  const frames=execFileSync('ffmpeg',['-v','error','-i',video,'-vf','select=not(mod(n\\,12))','-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{maxBuffer:bytes*6});
  assert.equal(frames.length,steps.length*bytes,id);
  const grids=steps.map(({rect},i)=>deflateSync(signature(frames.subarray(i*bytes,(i+1)*bytes),3,rect)).toString('base64'));
  result[id]={hash,layout,grids};
 }
 fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n');
}
function checker(clips,tasks){
 const {PNG}=require('pngjs');
 const refs=JSON.parse(fs.readFileSync(file));
 assert.deepEqual(Object.keys(tasks).sort(),Object.keys(clips).sort(),'Faltan grabaciones o recorridos');
 assert.deepEqual(Object.keys(refs).sort(),Object.keys(clips).sort(),'Revisa las referencias visuales');
 return (id,i,step,png)=>{
  const clip=clips[id],ref=refs[id];
  assert.equal(ref.hash,clip.hash,id+' · referencia desactualizada');
  assert.equal(ref.layout,JSON.stringify(clip.steps.map(s=>s.rect)),id+' · cambiaron los objetivos');
  assert.equal(clip.steps.length,tasks[id].length,id+' · cambió la cantidad de pasos');
  assert.equal(clip.steps[i].caption,step.caption,id+' · cambió la instrucción');
  const shot=PNG.sync.read(png);
  assert.ok(shot.width===width&&shot.height===height);
  const delta=compare(clip.steps[i].rect,step.rect,inflateSync(Buffer.from(ref.grids[i],'base64')),signature(shot.data,4,step.rect));
  if(process.env.PTH_VISUAL_DEBUG)console.log('VISUAL',id,i+1,JSON.stringify(delta));
  if(delta.stale)throw Error('Revisar vídeo '+id+', paso '+(i+1)+' · '+step.caption+' · '+JSON.stringify(delta));
 };
}
module.exports={buildReferences,checker,compare,signature};
