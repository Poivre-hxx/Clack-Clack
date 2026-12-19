'use strict';

// One crop per original. The lineup, the 3:4 studio plate and the app all
// share this framing, so lifting a paw never changes the pet's scale.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const dogs = [
  {id:'collie', height:273, crop:[71,67,830,1483], center:528},
  {id:'shepherd', height:285, crop:[193,91,843,1136], center:621},
  {id:'westie', height:228, crop:[37,99,906,1322], center:506}
];
const root=path.join(__dirname,'..','art','dogs');
const refs=path.join(__dirname,'..','.work','dog-final','refs');
const image=dog=> {
  const [left,top,width,height]=dog.crop;
  return sharp(path.join(root,dog.id+'.png')).extract({left,top,width,height});
};
function registration(dog) {
  const [, ,w,h]=dog.crop;
  const scale=Math.min(752/w,990/h);
  const width=Math.round(w*scale),height=Math.round(h*scale);
  return {width,height,left:Math.round((864-width)/2),top:1064-height};
}
async function exportArt(){
  fs.mkdirSync(refs,{recursive:true});
  const layers=[],meta={};
  const floor=1264, step=868;
  for(const [i,dog] of dogs.entries()) {
    const {width,height,left,top}=registration(dog);
    meta[dog.id]={width,height,left,top};
    const input=await image(dog).resize(width,height).png().toBuffer();
    await sharp({create:{width:864,height:1152,channels:3,background:'#09d555'}})
      .composite([{input,left,top}]).removeAlpha().png().toFile(path.join(refs,'Di-Di-'+dog.id+'.png'));
    const {data,info}=await image(dog).resize({height:dog.height*4}).png().toBuffer({resolveWithObject:true});
    layers.push({input:data,top:floor-info.height,left:Math.round(step*(i+.5)-info.width/2)});
  }
  const create={width:step*dogs.length,height:floor+124,channels:3,background:'#e6e8df'};
  await sharp({create}).composite(layers).removeAlpha().png({compressionLevel:9}).toFile(path.join(root,'lineup.png'));
  fs.writeFileSync(path.join(refs,'registration.json'),JSON.stringify(meta,null,2)+'\n');
}
if (require.main===module) exportArt().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={dogs,image,registration};
