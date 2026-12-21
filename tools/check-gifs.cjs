'use strict';
const {strict:assert}=require('node:assert');
const sharp=require('sharp');
const {spawnSync}=require('node:child_process');
const {loadBank,layerFrame}=require('./render.cjs');
const {createCanvas}=require('@napi-rs/canvas');

async function verify(file,w,h,frames,delay) {
  const info=await sharp(file,{animated:true,limitInputPixels:false}).metadata();
  assert.equal(info.format,'gif',file);
  assert.equal(info.width,w,file);
  assert.equal(info.pageHeight,h,file);
  assert.equal(info.loop,0,file);
  assert.equal(info.pages,frames,file);
  assert.equal(info.delay.length,frames,file);
  assert.ok(info.delay.every(ms=>ms===delay),file);
  const result=spawnSync('ffmpeg',['-v','error','-xerror','-i',file,'-f','null','-'],
    {encoding:'utf8',windowsHide:true});
  assert.equal(result.status,0,file+'\n'+(result.error || result.stderr));
}
async function checkTransparency(file,id,bank,mode,frames,fps) {
  const w=384,h=352;
  const data=await sharp(file,{animated:true}).ensureAlpha().raw().toBuffer();
  const c=createCanvas(w,h).getContext('2d');
  c.imageSmoothingQuality='medium';
  c.translate(-192,0);
  for (let frame=0;frame<frames;frame++) {
    c.clearRect(192,0,w,h);
    PetScene.cel(c,bank,layerFrame(id,mode,frame/fps));
    const pixels=c.getImageData(0,0,w,h).data;
    let mismatch=0;
    for(let k=3;k<pixels.length;k+=4) {
      const alpha=data[frame*w*h*4+k];
      if((pixels[k]>=128)!==(alpha===255)) mismatch++;
    }
    assert.ok(mismatch<=10,file+' frame '+frame+' left '+mismatch+' alpha artefacts');
  }
}
(async()=>{
  const bank=await loadBank();
  for(const [id,{id:name}] of Choreography.pets.entries()) {
    const path='dist/gifs/'+name+'/';
    for(const [mode,frames] of Object.entries({idle:220,typing:260,mouse:130,enter:210,leave:210})) {
      const wide=mode==='enter'||mode==='leave';
      await verify(path+mode+'.gif',wide?768:520,wide?432:416,frames,mode==='typing'?20:40);
    }
    const layers={idle:220,typing:260,mouse:130,walk:PetAtlas['walk_'+name].length};
    if(id===Choreography.POMERANIAN)Object.assign(layers,{greet:48,exit:44});
    for(const [mode,frames] of Object.entries(layers)) {
      const file='dist/layers/'+name+'/'+mode+'.gif';
      const fps=mode==='typing'?50:mode==='greet'||mode==='exit'?12.5:25;
      await verify(file,384,352,frames,1000/fps);
      await checkTransparency(file,id,bank,mode,frames,fps);
    }
    await verify('dist/hover/'+name+'-hover.gif',384,352,130,40);
    for(const [other,p] of Choreography.pets.entries()) if(id!==other)
      await verify('dist/exchanges/'+name+'-to-'+p.id+'.gif',768,432,210,40);
    console.log(name+': 5 scenes, '+Object.keys(layers).length+' transparent layers, 1 hover alias and 4 directed handovers');
  }
  await verify('typing.gif',520,416,260,20);
  await verify('mouse.gif',520,416,130,40);
  await verify('handover.gif',768,432,420,40);
  await verify('art/crew.gif',1208,644,312,50);
  await verify('art/rabbit-rise.gif',320,432,100,40);
  console.log(Choreography.pets.length*(9+Choreography.pets.length)+7+' GIF files decoded; dimensions, durations, loops and alpha verified.');
})().catch(error=>{console.error(error);process.exitCode=1;});
