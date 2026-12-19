'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {spawn}=require('node:child_process');
const {once}=require('node:events');

process.chdir(path.join(__dirname,'../..'));
const dir='.work/tour',output='dist/Di-Di-Walkthrough.mp4';
const {frames,fps,chapters,exe}=JSON.parse(fs.readFileSync(dir+'/capture.json','utf8'));
if (exe!==createHash('sha256').update(fs.readFileSync('dist/Di-Di.exe')).digest('hex'))
  throw Error('Re-record with the current Windows executable before encoding.');
const width=1920,height=1080;
const canvas=createCanvas(width,height),c=canvas.getContext('2d');
const accent='#b1473f',dark='#392d28';
const cache=new Map();
async function asset(name){
  if(cache.has(name)) return cache.get(name);
  const img=await loadImage(dir+'/'+name);
  if(cache.size>=12) cache.delete(cache.keys().next().value);
  cache.set(name,img);
  return img;
}
async function icon(){
  const data=fs.readFileSync('dist/Di-Di.ico');
  const entry=6+16*(data.readUInt16LE(4)-1);
  const offset=data.readUInt32LE(entry+12);
  return loadImage(data.subarray(offset,offset+data.readUInt32LE(entry+8)));
}
function text(value,x,y,font,color=dark,align='left') {
  c.font=font;c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=color;c.fillText(value,x,y);
}
function key(x,y,angle,fill){
  c.save();c.translate(x,y);c.rotate(angle);
  c.lineWidth=3.2;c.strokeStyle=dark;
  for(const dy of [4,0]) {
    c.beginPath();c.roundRect(-15,dy-14,30,28,7);
    c.fillStyle=dy?dark:fill;c.fill();c.stroke();
  }
  c.restore();
}
function labels(f,i) {
  key(80,64,-.21,'#febeaf');key(99,77,.17,'#fff');
  text('Di Di',132,74,'bold 49px "Trebuchet MS"');
  c.fillStyle='#bebbb0';c.fillRect(273,52,2,40);
  text('键盘同步桌宠',299,73,'29px "Microsoft YaHei"','#665d55');
  if(!f.end) {
    const n=chapters.findLastIndex(ch=>ch.frame<=i)+1;
    text(f.title,1850,72,'bold 35px "Microsoft YaHei"',dark,'right');
    const start=1850-c.measureText(f.title).width;
    text(String(n).padStart(2,'0')+' / '+chapters.length,start-25,73,'bold 25px "Segoe UI"',accent,'right');
  }
  if(f.caption) text(f.caption,960,1019,'36px "Microsoft YaHei"',dark,'center');
  c.fillStyle='#dadbd2';c.fillRect(0,height-6,width,6);
  c.fillStyle=accent;c.fillRect(0,height-6,Math.round((i+1)/frames.length*width),6);
}
function cursor(f,i){
  if(!f.visible) return;
  const tick=frames.slice(Math.max(0,i-8),i+1).reverse().findIndex(k=>k.click);
  c.save();
  c.translate(f.px,f.py);
  if(tick>=0) {
    c.strokeStyle='rgba(186,58,47,'+(.8-tick*.095)+')';
    c.lineWidth=3;c.beginPath();c.arc(0,0,10+tick*3,0,Math.PI*2);c.stroke();
    if(tick<3)c.scale(.87,.87);
  }
  c.shadowOffsetY=2;c.shadowBlur=4;c.shadowColor='#0004';
  c.beginPath();c.moveTo(0,0);c.lineTo(1,37);c.lineTo(11,28);
  c.lineTo(19,44);c.lineTo(26,40);c.lineTo(18,25);c.lineTo(31,24);c.closePath();
  c.lineJoin='round';c.lineWidth=2.4;c.strokeStyle='#231e1a';c.fillStyle='white';
  c.fill();c.stroke();c.restore();
}
async function paint(i,appIcon) {
  const f=frames[i];
  c.fillStyle='#e8ebe3';c.fillRect(0,0,width,height);
  c.imageSmoothingQuality='high';
  if(f.icon||f.end) {
    if(f.end)c.globalAlpha=Math.min(1,(i-frames.length+29)/10);
    c.drawImage(appIcon,857,370,206,206);
    text(f.end?'Di Di 已退出':'Di-Di.exe',960,630,'bold 44px "Segoe UI","Microsoft YaHei"','#3a2b25','center');
    c.globalAlpha=1;
  } else {
    // Leave the ears clear of the chapter heading even at maximum size.
    const w=f.width*2.2,h=w*9/16;
    const top=Math.max(40,Math.min(f.y,1020)-h);
    c.drawImage(await asset(f.page),f.x-w/2,top,w,h);
    for (const m of f.overlays) {
      const picture=await asset(m.file);
      c.save();
      c.shadowColor='#30292540';c.shadowBlur=14;c.shadowOffsetY=5;
      c.drawImage(picture,m.x,m.y,picture.width*2,picture.height*2);
      c.restore();
    }
  }
  labels(f,i);
  cursor(f,i);
}
function metadata(){
  const ffmeta=[';FFMETADATA1','title=Di Di · 键盘同步桌宠','comment=桌宠程序画面与原生菜单，使用预设输入演示，未录制桌面或系统音频。'];
  for(const [i,item] of chapters.entries()) {
    ffmeta.push('[CHAPTER]','TIMEBASE=1/'+fps,'START='+item.frame,
      'END='+(chapters[i+1]?.frame??frames.length),'title='+item.title);
  }
  fs.writeFileSync(dir+'/chapters.txt',ffmeta.join('\n')+'\n');
}
async function proof(appIcon){
  const samples=Array.from({length:24},(_,i)=>Math.floor((i+.5)*frames.length/24));
  const page=createCanvas(4*480,6*270);
  const context=page.getContext('2d');
  context.imageSmoothingQuality='high';
  for(const [j,frame] of samples.entries()){
    await paint(frame,appIcon);
    context.drawImage(canvas,(j%4)*480,Math.floor(j/4)*270,480,270);
  }
  fs.writeFileSync(dir+'/proof.png',page.toBuffer('image/png'));
}
async function movie(){
  const appIcon=await icon();
  if(process.argv[2]==='proof') return proof(appIcon);
  metadata();
  const enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y',
    '-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-framerate',String(fps),'-i','pipe:0',
    '-f','ffmetadata','-i',dir+'/chapters.txt','-map','0:v','-map_metadata','1','-map_chapters','1',
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
    '-c:v','libx264','-crf','16','-preset','fast','-g',String(fps*2),
    '-force_key_frames',chapters.map(ch=>ch.frame/fps).join(','),
    '-movflags','+faststart',output],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const done=once(enc,'close');
  try {
    for(let i=0;i<frames.length;i++){
      await paint(i,appIcon);
      const rgba=c.getImageData(0,0,width,height).data;
      if(!enc.stdin.write(rgba)) await once(enc.stdin,'drain');
      if(i%500===0)console.log(i+'/'+frames.length);
    }
  } finally { enc.stdin.end(); }
  if((await done)[0])throw Error('Encoding failed');
  console.log(output,fs.statSync(output).size+' bytes');
}
movie().catch(err=>{console.error(err);process.exitCode=1;});
