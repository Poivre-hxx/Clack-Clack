'use strict';
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs');
const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
require('../src/atlas.js');

(async()=>{
  const img=await loadImage('assets/frames/rabbit.png');
  const [x,y,w,h]=PetAtlas.rabbit[0];
  const sizes=[16,24,32,48,64,128,256];
  const header=Buffer.alloc(6+16*sizes.length);
  header.writeUInt16LE(1,2);
  header.writeUInt16LE(sizes.length,4);
  const chunks=[header];
  let offset=header.length;
  for (const [i,size] of sizes.entries()) {
    const canvas=createCanvas(size,size);
    const c=canvas.getContext('2d');
    c.imageSmoothingQuality='medium';
    c.scale(size/256,size/256);
    c.beginPath();c.arc(128,128,127,0,Math.PI*2);
    c.fillStyle='#fff6e8';c.fill();c.clip();
    c.drawImage(img,x,y,w,h,128-361*.43,135-429*.43,w*.43,h*.43);
    const bytes=canvas.toBuffer('image/png');
    const at=6+i*16;
    header[at]=header[at+1]=size%256;
    header.writeUInt16LE(1,at+4);
    header.writeUInt16LE(32,at+6);
    header.writeUInt32LE(bytes.length,at+8);
    header.writeUInt32LE(offset,at+12);
    chunks.push(bytes);offset+=bytes.length;
  }
  fs.writeFileSync('dist/Di-Di.ico',Buffer.concat(chunks));
})().catch(err=>{console.error(err);process.exitCode=1;});
