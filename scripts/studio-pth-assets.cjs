// Build from the approved backgrounds and the local catalogue segmentation export.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const from=path.resolve(process.argv[2]||'../Magic-Fondos'),out=path.resolve('assets/studio-pth');
async function build(){
 fs.mkdirSync(path.join(out,'masks'),{recursive:true});
 fs.copyFileSync(path.join(from,'marca.jpeg'),path.join(out,'marca.jpeg'));
 for(const file of ['ambientes','ambientes2'])await sharp(path.join(from,file+'.png')).webp({quality:92}).toFile(path.join(out,file+'.webp'));
 const catalog=JSON.parse(fs.readFileSync(path.join(from,'catalog.js'),'utf8').slice(12,-1)),manifest={};
 for(const p of catalog){
  const mask=path.join(from,'masks',p.slug+'.png');
  if(!p.src||!fs.existsSync(mask))continue;
  const file=p.fn.replace(/[\s'"]/g,'').normalize('NFC');
  if(Object.hasOwn(manifest,file))continue;
  const photo=sharp(path.join(from,p.src)),{width,height}=await photo.metadata();
  const meta=await sharp(mask).metadata();
  if(width!==meta.width||height!==meta.height)continue;
  const key=require('node:crypto').createHash('sha256').update(fs.readFileSync(mask)).digest('hex').slice(0,24);
  await sharp(mask).resize({width:1200,height:1200,fit:'inside',withoutEnlargement:true}).webp({quality:92}).toFile(path.join(out,'masks',key+'.webp'));
  const sample=await photo.flatten({background:'white'}).resize(8,8,{fit:'fill'}).greyscale().raw().toBuffer();
  manifest[file]=[width,height,key,sample.toString('base64')];
 }
 fs.writeFileSync(path.join(out,'masks.json'),JSON.stringify(manifest));
 console.log(Object.keys(manifest).length,'photos');
}
build().catch(e=>{console.error(e);process.exitCode=1});
