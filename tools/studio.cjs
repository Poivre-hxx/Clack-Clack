'use strict';
// With no argument, run the local animation through a green-screen video
// round trip. A supplied input must be a short green-screen shot of this
// rabbit, whose ink is dark brown and whose model contains no green fur.
const fs=require('node:fs');
const path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const {createCanvas}=require('@napi-rs/canvas');
const {loadBank}=require('./render.cjs');
const w=720,h=960,fps=25,frames=4*fps;
const dir='dist/studio';
const clamp=t=>Math.max(0,Math.min(1,t));
const luma=(r,g,b)=>.299*r+.587*g+.114*b;
const ink=[67,16,12],dark=luma(...ink);

// Estimate the screen from the side margins of each frame. Compression
// smears the chroma into fine whiskers, but the luma retains the coverage of
// the dark line. Reconstruct partial pixels using the original pen colour.
function key(data,width,height) {
  let r=0,g=0,b=0,n=0;
  for(let y=0;y<height;y+=4) for(const x of [5,12,width-13,width-6]) {
    const k=(y*width+x)*4;
    if(data[k+1]-Math.max(data[k],data[k+2])<60) continue;
    r+=data[k];g+=data[k+1];b+=data[k+2];n++;
  }
  if(n<height*.5) throw Error('The side margins are not a solid green screen.');
  const background=luma(r/n,g/n,b/n);
  if(background<dark+50) throw Error('Insufficient contrast at the outline.');
  // A brown/cream transition through the zipper or hood can have the
  // same luminance as translucent ink. Only unmix near actual green.
  const screen=new Uint8Array(width*height);
  for(let i=0,k=0;i<screen.length;i++,k+=4)
    screen[i]=data[k+1]-Math.max(data[k],data[k+2])>32;
  function nearScreen(i) {
    const x=i%width,y=Math.floor(i/width);
    for(let row=Math.max(0,y-2);row<=Math.min(y+2,height-1);row++)
      for(let col=Math.max(0,x-2);col<=Math.min(x+2,width-1);col++)
        if(screen[row*width+col]) return true;
    return false;
  }
  let area=0;
  for(let k=0;k<data.length;k+=4) {
    const red=data[k],green=data[k+1],blue=data[k+2];
    if(red-green>=36 || (red>=140 && red>=green) ||
       (!screen[k/4] && !nearScreen(k/4))) {area++;continue;}
    const light=luma(red,green,blue);
    const coverage=clamp(((background-light)/(background-dark)-.052)/.924);
    if(!coverage) {
      data.fill(0,k,k+4);
    } else {
      for(let j=0;j<3;j++) data[k+j]=ink[j];
      data[k+3]=Math.round(coverage*255);
      area+=coverage;
    }
  }
  return area/(width*height);
}
function ffmpeg(args,output='ignore') {
  const child=spawn('ffmpeg',['-v','error','-y',...args],
    {stdio:['pipe',output,'inherit'],windowsHide:true});
  child.done=once(child,'close').then(([code])=>{
    if(code!==0) throw Error('FFmpeg exited with code '+code);
  });
  return child;
}
async function send(process,frame) {
  if(!process.stdin.write(frame)) await once(process.stdin,'drain');
}
function raw(width,height,rate) {
  return ['-f','rawvideo','-pixel_format','rgba','-video_size',width+'x'+height,
    '-framerate',String(rate),'-i','pipe:0'];
}
function frameRate(file) {
  const result=execFileSync('ffprobe',['-v','error','-select_streams','v:0',
    '-show_entries','stream=r_frame_rate','-of','default=nw=1:nk=1',file],
    {encoding:'utf8',windowsHide:true}).trim();
  const [a,b=1]=result.split('/').map(Number);
  if(!(a/b>=1 && a/b<=120)) throw Error('Invalid frame rate '+result);
  return a/b;
}
function demo(bank) {
  const c=createCanvas(w,h).getContext('2d');
  const events=[.53,1.31,2.01,2.68].map((time,i)=>({time,right:i%2===1}));
  return (index,green)=>{
    const t=index/fps;
    const p=Choreography.sit(Choreography.RABBIT);
    // Same registration as the reference plate. Only the striking arm
    // moves here, so an encoder/keyer can be checked against known alpha.
    Paws.apply(p,t,events);
    c.clearRect(0,0,w,h);
    if(green) {c.fillStyle='#09d555';c.fillRect(0,0,w,h);}
    c.save();
    const size=846/p.h;
    c.imageSmoothingQuality='high';
    c.translate((w-p.w*size)/2+p.pivot*p.w*size,904);
    c.scale(size,size);c.translate(-p.x,-p.y);
    PetScene.cel(c,bank,p);
    c.restore();
    return Buffer.from(c.getImageData(0,0,w,h).data.buffer);
  };
}
async function greenVideo(file,source) {
  const enc=ffmpeg([...raw(w,h,fps),'-c:v','libx264','-preset','fast','-crf','12',
    '-pix_fmt','yuv420p','-movflags','+faststart',file]);
  for(let i=0;i<frames;i++) await send(enc,source(i,true));
  enc.stdin.end();
  await enc.done;
}
async function* keyedFrames(file,rate) {
  const decode=ffmpeg(['-i',file,'-t','4','-vf','fps='+rate+',scale=720:960:flags=lanczos',
    '-an','-f','rawvideo','-pix_fmt','rgba','pipe:1'],'pipe');
  decode.stdin.end();
  let buf=Buffer.allocUnsafe(w*h*4),offset=0;
  try {
    for await(const data of decode.stdout) {
      for(let cursor=0;cursor<data.length;) {
        const length=Math.min(buf.length-offset,data.length-cursor);
        data.copy(buf,offset,cursor,cursor+length);cursor+=length;offset+=length;
        if(offset!==buf.length) continue;
        yield {pixels:buf,coverage:key(buf,w,h)};
        buf=Buffer.allocUnsafe(w*h*4);offset=0;
      }
    }
    await decode.done;
    if(offset) throw Error('Incomplete frame');
  } finally {
    if(decode.exitCode===null) {decode.kill();await decode.done.catch(()=>{});}
  }
}
async function cutout(file,out,source) {
  // Preserve the native cadence. The 24 fps studio take includes one
  // extra endpoint frame which would otherwise double the loop boundary.
  const rate=source?fps:frameRate(file);
  const encode=ffmpeg([...raw(w,h,rate),'-filter_complex',
    '[0:v]split=3[master][a][b];'+
    '[a]palettegen=reserve_transparent=1:max_colors=192[pal];'+
    '[b][pal]paletteuse=dither=none:alpha_threshold=128[gif]',
    '-map','[master]','-c:v','libwebp_anim','-lossless','1','-pix_fmt','bgra','-loop','0',out+'.webp',
    '-map','[gif]','-gifflags','-offsetting-transdiff','-loop','0',out+'.gif']);
  let count=0,min=1,max=0,sum=0,common=0,union=0;
  try {
    for await(const {pixels,coverage} of keyedFrames(file,rate)) {
      min=Math.min(min,coverage);max=Math.max(max,coverage);
      if(source) {
        const truth=source(count,false);
        for(let k=3;k<pixels.length;k+=4) {
          const a=truth[k],b=pixels[k];
          common+=Math.min(a,b);union+=Math.max(a,b);
          sum+=Math.abs(a-b);
        }
      }
      await send(encode,pixels);count++;
    }
  } finally {
    encode.stdin.end();await encode.done;
  }
  if(count<rate||min<.03||max>.75) throw Error('Inspect matte and shot duration');
  const stats={frames:count,fps:rate,minCoverage:min,maxCoverage:max};
  if(source) {
    stats.alphaIoU=common/union;stats.meanAlphaError=sum/(w*h*count*255);
    if(stats.alphaIoU<.985) throw Error('Weak green-screen matte '+stats.alphaIoU);
  }
  console.log(out,stats);
}
async function main(input) {
  fs.mkdirSync(dir,{recursive:true});
  const source=input ? null : demo(await loadBank());
  const file=input ? path.resolve(input) : dir+'/Rabbit-local-green.mp4';
  if(source) await greenVideo(file,source);
  await cutout(file,dir+(source?'/Rabbit-local-cutout':'/Rabbit-studio-cutout'),source);
}
if(require.main===module) main(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={key,keyedFrames,frameRate,ffmpeg,send,raw};
