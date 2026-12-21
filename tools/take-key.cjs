'use strict';
// Key the 24 fps green-screen sources at their native resolution.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const sharp=require('sharp');
const {ffmpeg}=require('./studio.cjs');
const {dogs}=require('./dog-art.cjs');
const original=[...dogs.map(d=>d.id),'rabbit'];
const names=[...original,'pomeranian'];
const keys=[...dogs.map(d=>d.id),...original.map(n=>n+'-walk'),...names.map(n=>n+'-mouse'),
  'pomeranian','pomeranian-idle','pomeranian-slide','pomeranian-greet','pomeranian-exit'];
const dir=key=>path.join('.work','takes',key);
const frameFile=(key,i)=>path.join(dir(key),i+'.png');
const meta=key=>JSON.parse(fs.readFileSync(path.join(dir(key),'bounds.json'),'utf8'));
const ink={collie:[33,28,33],shepherd:[60,33,21],westie:[60,28,16],rabbit:[67,16,12],pomeranian:[57,28,18]};
const luma=(r,g,b)=>r*.299+g*.587+b*.114;
function keyFrame(data,w,h,id){
  const pen=ink[id], low=luma(...pen);
  let n=0,light=0;
  for(let y=4;y<h;y+=8) for(const x of [6,w-7]){
    const k=4*(y*w+x),r=data[k],g=data[k+1],b=data[k+2];
    if(g-r>110&&g-b>70){light+=luma(r,g,b);n++;}
  }
  if(n<h/8)throw Error('Expected uniform green margins');
  light/=n;
  const mask=new Uint8Array(w*h);
  // The iris and the leaf are green too. In the actual plates their red
  // channel is much higher and their green-minus-red gap is much smaller.
  for(let i=0,k=0;i<mask.length;i++,k+=4) {
    const g=data[k+1];
    mask[i]=g-data[k]>106&&g-data[k+2]>60&&data[k]<99?1:0;
  }
  function near(i) {
    for(const offset of [-2*w,-w,0,w,2*w]) {
      const j=i+offset;
      if(mask[j-2]||mask[j-1]||mask[j]||mask[j+1]||mask[j+2])return true;
    }
    return false;
  }
  let x0=w,y0=h,x1=-1,y1=-1,area=0;
  const rows=new Uint16Array(h),cols=new Uint16Array(w);
  for(let i=0,k=0;i<mask.length;i++,k+=4) {
    const r=data[k],g=data[k+1],b=data[k+2];
    // The border collie's green iris can touch the antialiased edge of
    // a profile. Protect its palette even when a nearby pixel is a screen.
    const iris=id==='collie' && r>=92 && g>=163 && g-r<99 && b>=58 && b<108;
    if(mask[i]||(!iris&&r<108&&g>r+5&&g>b-9&&near(i))){
      const a=((light-luma(r,g,b))/(light-low)-.065)/.905;
      if(a<=.015){data.fill(0,k,k+4);continue;}
      data[k]=pen[0];data[k+1]=pen[1];data[k+2]=pen[2];
      data[k+3]=Math.min(255,Math.round(255*a));
    }
    if(data[k+3]>=128){cols[i%w]++;rows[(i/w)|0]++;area++;}
  }
  for(let i=0;i<w;i++)if(cols[i]>3){x0=Math.min(x0,i);x1=i;}
  for(let i=0;i<h;i++)if(rows[i]>3){y0=Math.min(y0,i);y1=i;}
  if(area<w*h*.055||area>w*h*.82)throw Error('Unexpected matte area '+area);
  return [x0,y0,x1+1,y1+1,area];
}
async function extract(key){
  if(!keys.includes(key))throw Error('Unknown take: '+key);
  const input='dist/studio/'+key+'-Seedance-720p.mov';
  const {width,height,r_frame_rate}=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
    '-show_entries','stream=width,height,r_frame_rate','-of','json',input],{encoding:'utf8',windowsHide:true})).streams[0];
  const valid=key.startsWith('pomeranian')
    ? (/-slide$|-exit$/.test(key)?width===1280&&height===720:width===960&&height===960)
    : width*height===834*1112;
  if(r_frame_rate!=='24/1'||!valid)throw Error('Unexpected format '+key);
  fs.mkdirSync(dir(key),{recursive:true});
  const proc=ffmpeg(['-i',input,'-an','-frames:v','97','-pix_fmt','rgba','-f','rawvideo','pipe:1'],'pipe');
  proc.stdin.end();
  const bounds=[],raw={width,height,channels:4};
  const bytes=width*height*4;
  let pos=0,frame=Buffer.allocUnsafe(bytes);
  try{
    for await(const block of proc.stdout)for(let j=0;j<block.length;){
      const size=Math.min(block.length-j,bytes-pos);
      block.copy(frame,pos,j,j+size);j+=size;pos+=size;
      if(pos!==bytes)continue;
      const i=bounds.length;
      bounds.push(keyFrame(frame,width,height,key.split('-')[0]));
      await sharp(frame,{raw}).png({compressionLevel:1}).toFile(frameFile(key,i));
      frame=Buffer.allocUnsafe(bytes);pos=0;
    }
    await proc.done;
  } finally { if(proc.exitCode===null) {proc.kill();await proc.done.catch(()=>{});} }
  if(pos||bounds.length!==97)throw Error('Incomplete take '+key);
  fs.writeFileSync(path.join(dir(key),'bounds.json'),JSON.stringify({width,height,bounds}));
  console.log(key,bounds[0],bounds.reduce((n,b)=>n+(b[0]<3||b[1]<3||b[2]>width-3||b[3]>height-3),0)+' clipped frames');
}
async function main(keys) {
  const queue=[...keys];
  async function worker() {while(queue.length)await extract(queue.shift());}
  await Promise.all([worker(),worker(),worker()]);
}
if(require.main===module)main(process.argv.length>2?process.argv.slice(2):keys).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={keyFrame,keys,names,meta,frameFile};
