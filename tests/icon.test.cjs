'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {buildIcon,buildIcns}=require('../tools/icon.cjs');

test('Windows has native tray sizes and a matching web icon',async()=>{
  const ico=await buildIcon(),count=ico.readUInt16LE(4);
  assert.equal(ico.readUInt32LE(0),0x10000);
  const sizes=new Set();
  let end=6+16*count;
  for(let i=0;i<count;i++){
    const at=6+16*i,size=ico[at]||256;
    assert.equal(ico[at],ico[at+1]);
    assert.equal(ico.readUInt16LE(at+6),32);
    assert.equal(ico.readUInt32LE(at+12),end);
    const png=ico.subarray(end,end+ico.readUInt32LE(at+8));
    end+=png.length;
    sizes.add(size);
    const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(info.width,size);
    assert.equal(info.height,size);
    // Allow sub-percent filter rounding at the transparent corners.
    assert.ok(data[3]<3,'transparent corner at '+size);
    // The open smile stays filled through the middle, even at tray scale.
    const dark=(x,y)=>data[4*(y*size+x)+3]>128 && data[4*(y*size+x)]<142;
    for(const y of [.61,.65,.68]){
      assert.ok(dark(size/2,Math.floor(size*y)),'hollow smile at '+size);
    }
    if(size===32){
      const favicon=await sharp(path.join(__dirname,'../assets/icon.png')).ensureAlpha().raw().toBuffer();
      assert.ok(favicon.equals(data));
    }
    if(size<=32){
      // White separates the eyelids from one another and from the smile.
      const counts=[0,0,0];
      let lastEye=-1,firstMouth=size;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        if(!dark(x,y))continue;
        if(y>=size*.55){
          firstMouth=Math.min(firstMouth,y);
          counts[2]++;
          continue;
        }
        lastEye=y;
        if(x<size/2-1)counts[0]++;
        else if(x>size/2)counts[1]++;
        else assert.fail('merged eyelids at '+size);
      }
      assert.ok(counts.every(n=>n>=4),'missing eye or mouth at '+size);
      assert.ok(firstMouth-lastEye>=2,'mouth touches eyes at '+size);
    }
  }
  assert.equal(end,ico.length);
  for(const size of [16,20,24,28,32,40,48,64,128,256])assert.ok(sizes.has(size));
});

test('macOS app icon has a complete standard and Retina set',async()=>{
  const icon=await buildIcns();
  assert.equal(icon.toString('ascii',0,4),'icns');
  assert.equal(icon.readUInt32BE(4),icon.length);
  const chunks=new Map();
  for(let at=8;at<icon.length;){
    const type=icon.toString('ascii',at,at+4),length=icon.readUInt32BE(at+4);
    assert.ok(length>8 && at+length<=icon.length,type);
    assert.ok(!chunks.has(type),type);
    chunks.set(type,icon.subarray(at+8,at+length));
    at+=length;
  }
  function checkFace(size,red,alpha){
    assert.ok(alpha(size/2)<16,'clear top margin at '+size);
    const forehead=size*size/4+size/2,smile=Math.floor(size*.625)*size+size/2;
    assert.ok(red(forehead)>230 && alpha(forehead)===255,'white face at '+size);
    assert.ok(red(smile)<142 && alpha(smile)===255,'dark smile at '+size);
  }
  for(const [size,rgb,mask] of [[16,'is32','s8mk'],[32,'il32','l8mk']]){
    const src=chunks.get(rgb),alpha=chunks.get(mask),planes=[];
    assert.equal(alpha.length,size*size);
    for(let i=0;i<src.length;){
      const n=src[i++];
      if(n<128){planes.push(...src.subarray(i,i+n+1));i+=n+1;}
      else planes.push(...Array(n-125).fill(src[i++]));
    }
    assert.equal(planes.length,3*alpha.length);
    checkFace(size,i=>planes[i],i=>alpha[i]);
  }
  const pngs={ic07:128,ic08:256,ic09:512,ic10:1024,ic11:32,ic12:64,ic13:256,ic14:512};
  for(const [type,size] of Object.entries(pngs)){
    const png=chunks.get(type);
    assert.equal(png.readUInt32BE(0),0x89504e47);
    const {data,info}=await sharp(png).raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height,info.channels],[size,size,4]);
    checkFace(size,i=>data[i*4],i=>data[i*4+3]);
  }
});
