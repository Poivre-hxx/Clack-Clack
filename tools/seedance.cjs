'use strict';
// Offline edit for the one 3:4, 24 fps green-screen take made with the
// open-eyed rabbit. Registration and frame choices belong to this take.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {createCanvas,ImageData}=require('@napi-rs/canvas');
const {loadBank}=require('./render.cjs');
const {frameRate,keyedFrames,ffmpeg,send,raw}=require('./studio.cjs');
const {saveRabbitKeys,writeAtlas}=require('./tap-atlas.cjs');
const out='dist/studio/';
const W=720,H=960,rate=24;
const left=[41,69,81],right=[55,56];
const rect={width:W,height:H,channels:4};

// Grade the two cloth/fur ramps back to the original flat colours. Retain
// subpixel coverage at the pen lines, even in the narrow gaps by the cuff.
function grade(dst,offset,src,k,blackPoint) {
  const r=src[k],g=src[k+1],b=src[k+2];
  const skin=g>38 && g>b-24;
  const channel=skin?1:0;
  const d=W*4,p=k+channel;
  const mean=(src[p-8]+src[p+8]+src[p-d*2]+src[p+d*2])*.25;
  const sharpened=src[p]+.63*(src[p]-mean);
  const t=skin ? (sharpened-49)/107 : (sharpened-blackPoint)/(152-blackPoint);
  const a=Math.max(0,Math.min(1,t));
  if(skin) {
    dst[offset]=Math.round(67+187*a);
    dst[offset+1]=Math.round(16+174*a);
    dst[offset+2]=Math.round(12+163*a);
  } else {
    dst[offset]=Math.round(72+130*a);
    dst[offset+1]=Math.round(6+22*a);
    dst[offset+2]=Math.round(7+44*a);
  }
  dst[offset+3]=src[k+3];
}

// Each moving half replaces the *old* sleeve, including the small newly
// visible space below the wrist. Keep the zipper, ears, eyes and planted
// feet from the registered idle cel. Never mirror the face.
function sleeve(base,src,i) {
  const result=Buffer.from(base);
  const isRight=right.includes(i);
  const edge=isRight?395:394;
  const dir=isRight?1:-1;
  const zipEnd=({41:823,69:810,81:788,55:824,56:831})[i];
  for(let y=640;y<891;y++) {
    const extent=y<730?149:y<799?163:Math.max(99,123-(y-799));
    const inset=y<670?16:y<759?7:y<zipEnd?4:0;
    for(let d=inset;d<extent;d++) {
      const x=edge+dir*d,k=(W*y+x)*4;
      // Restore the contrast of the two quilt seams softened by motion.
      const black=i===69 && y>694 && y<808 ? (y<740?118:103) : 83;
      grade(result,k,src,k+4,black);
    }
    // The raised wrist occludes the bottom of the cream zipper.
    if(y>=zipEnd && y<835) for(let x=391;x<=398;x++) {
      const k=(W*y+x)*4;
      if(i!==81 || x>=395 || result[k+1]<50) result.set([67,16,12,255],k);
    }
  }
  return result;
}

async function poses(file,bank) {
  if(frameRate(file)!==rate) throw Error('This edit expects the original 24 fps take.');
  const wanted=[...left,...right],frames={};
  let index=0;
  for await(const {pixels} of keyedFrames(file,rate)) {
    if(wanted.includes(index)) frames[index]=pixels;
    index++;
  }
  if(index!==4*rate) throw Error('Incomplete green-screen take');
  const p=Choreography.sit(Choreography.RABBIT);
  const base=async blink=>{
    const c=createCanvas(615,977).getContext('2d');
    c.scale(977/p.h,977/p.h);
    c.translate(-p.x+p.pivot*p.w,-p.y+p.h);
    PetScene.cel(c,bank,{...p,blink});
    return sharp(c.canvas.toBuffer('image/png')).resize(524,833,{fit:'fill'})
      .extend({top:55,left:87,right:109,bottom:72,background:'#0000'}).raw().toBuffer();
  };
  const idle=await base(0);
  const pics={idle,half:await base(.43),blink:await base(1)};
  for(const i of wanted) pics[i]=sleeve(idle,frames[i],i);
  return pics;
}

// Time is expressed in frames at 24 fps. Each beat is the contact itself.
const beats=[13,32,55,74];
function sample(n) {
  const i=beats.findIndex(b=>n>=b-6 && n<b+12);
  if(i<0) return {pose:n===44||n===47?'half':n===45||n===46?'blink':'idle'};
  const right=i%2===1;
  const age=n-beats[i];
  // The second pair moves a little faster. The two hands have a different
  // number of clean drawings, but contact is always at the same phase.
  const keys=[
    [41,69,81,81,69,41],
    [0,55,56,56,56,55],
    [0,41,69,81,69,41],
    [0,0,55,56,56,55]
  ];
  return {pose:keys[i][age+6]||'idle',age:age/24,
    code:right?'KeyI':'KeyD',right};
}

function runs() {
  // Collapse identical holds, keeping the original timing to 1 ms.
  const frames=[];
  for(let n=0;n<96;n++) {
    const {pose}=sample(n);
    const last=frames.at(-1);
    if(!last || last.pose!==pose) frames.push({pose,start:n});
  }
  const timescale=units=>frames.map(({start},i)=>
    Math.round((frames[i+1]?.start??96)*units/rate)-Math.round(start*units/rate));
  return {frames,delay:timescale(1000),gifDelay:timescale(100).map(t=>t*10)};
}

async function transparent(pics) {
  const {frames,delay,gifDelay}=runs();
  const input=Buffer.concat(frames.map(f=>pics[f.pose]));
  const seq=sharp(input,{raw:{...rect,height:H*frames.length,pageHeight:H}});
  const file=out+'Rabbit-four-taps';
  await seq.clone().webp({lossless:true,loop:0,delay,effort:4}).toFile(file+'.webp');
  // A shared palette prevents a tint shift in the stationary parts.
  await seq.gif({dither:0,loop:0,delay:gifDelay,effort:6,interPaletteMaxError:256})
    .toFile(file+'.gif');
}

function cel(pixels) {
  const c=createCanvas(W,H).getContext('2d');
  c.putImageData(new ImageData(new Uint8ClampedArray(pixels),W,H),0,0);
  return c.canvas;
}

function drawStage(c,bank,actor,event) {
  const events=Array.isArray(event)?event:[event];
  c.fillStyle=bank.paper;c.fillRect(0,0,1280,720);
  c.save();
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.translate(674,573);c.scale(1.92,1.92);c.translate(-384,-336);
  Desk.ellipse(c,384,333,70,6,'rgba(59,48,40,.10)');
  Desk.ellipse(c,384,333,55,3.6,'rgba(59,48,40,.08)');
  // Align the front paws with the near edge of the function keys. Their
  // contact is the idle drawing, with no extra downward stretch.
  c.save();c.translate(0,-5);
  c.drawImage(bank.keyboard,240,330,336,80);
  for(const e of events) if(e.age>=0 && e.age<.13) Desk.key(c,Desk.keys[e.code],true);
  Desk.mouse(c);
  c.restore();
  c.drawImage(actor,384-395/3,336-888/3,240,320);
  for(const e of events) if(e.code) Desk.floatKey(c,{...e,age:e.age+.08});
  c.restore();
}

async function movie(pics,bank,source) {
  const c=createCanvas(1280,720).getContext('2d');
  const film=out+(source?'Di-Di-Seedance-original-720p':'Di-Di-Seedance-720p')+'.mp4';
  const split=source ? [] : ['-filter_complex',
    '[0:v]split[video][g];[g]fps=24,split[a][b];'+
    '[a]palettegen=reserve_transparent=1[pal];'+
    '[b][pal]paletteuse=dither=none:diff_mode=rectangle[gif]','-map','[video]'];
  const gif=source?[]:['-map','[gif]','-loop','0',out+'Di-Di-Seedance-720p.gif'];
  const enc=ffmpeg([...raw(1280,720,source?rate:48),...split,'-an','-c:v','libx264','-preset','medium',
    '-crf','13','-pix_fmt','yuv420p','-movflags','+faststart',film,...gif]);
  const draw=(sprite,event)=>{
    drawStage(c,bank,sprite,event);
    return send(enc,Buffer.from(c.getImageData(0,0,1280,720).data.buffer));
  };
  try {
    if(source) {
      const frame=createCanvas(W,H).getContext('2d');
      for await(const {pixels} of keyedFrames(source,rate)) {
        frame.putImageData(new ImageData(new Uint8ClampedArray(pixels),W,H),0,0);
        await draw(frame.canvas,{});
      }
    } else {
      const cells=Object.fromEntries(Object.entries(pics).map(([id,d])=>[id,cel(d)]));
      for(let i=0;i<192;i++) {
        const event=sample(Math.floor(i/2));
        if(i%2 && event.code) event.age+=1/48;
        await draw(cells[event.pose],event);
      }
    }
  } finally {enc.stdin.end();await enc.done;}
}

async function player(pics,bank) {
  const uri=(data,mime='image/webp')=>'data:'+mime+';base64,'+data.toString('base64');
  const toWebP=async img=>uri(await img.webp({lossless:true,effort:5}).toBuffer());
  const assets={
    keyboard:await toWebP(sharp(bank.keyboard.toBuffer('image/png'))),
    idle:await toWebP(sharp(pics.idle,{raw:rect})),poses:{}
  };
  for(const [id,pixels] of Object.entries(pics)) {
    if(id==='idle')continue;
    const roi=isNaN(Number(id)) ? {left:270,top:368,width:250,height:160}
      : {left:230,top:640,width:330,height:251};
    assets.poses[id]=await toWebP(sharp(pixels,{raw:rect}).extract(roi));
  }
  const poster=createCanvas(1280,720);
  drawStage(poster.getContext('2d'),bank,cel(pics.idle),{});
  const values={poster:await toWebP(sharp(poster.toBuffer('image/png'))),
    raw:uri(fs.readFileSync(out+'Di-Di-Seedance-original-720p.mp4'),'video/mp4'),
    desk:fs.readFileSync('src/desk.js','utf8'),stage:drawStage.toString(),
    track:JSON.stringify(Array.from({length:96},(_,i)=>sample(i))),
    assets:JSON.stringify(assets)};
  const html=fs.readFileSync(path.join(__dirname,'seedance-player.html'),'utf8')
    .replace(/@@(\w+)@@/g,(_,name)=>values[name]);
  fs.writeFileSync(out+'Di-Di-Seedance-720p.html',html);
}

async function main(input) {
  const file=path.resolve(input||out+'Rabbit-Seedance-720p.mov');
  fs.mkdirSync(out,{recursive:true});
  Desk.keys.MetaLeft.label='Win';
  const bank=await loadBank(),pics=await poses(file,bank);
  bank.paper=PetScene.PAPER;
  await Promise.all([transparent(pics),movie(pics,bank),movie(null,bank,file)]);
  await player(pics,bank);
  await saveRabbitKeys(pics);
  await writeAtlas(Object.entries(PetAtlas));
  console.log('Exported four beats to '+out);
}
if(require.main===module) main(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1;});
module.exports={poses,sample,runs,drawStage};
