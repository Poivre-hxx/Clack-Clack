'use strict';
const path = require('node:path');
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {loadImage,createCanvas} = require('@napi-rs/canvas');
process.chdir(path.join(__dirname,'..'));
require('../src/atlas.js');
require('../src/choreography.js');
require('../src/paws.js');
require('../src/gait.js');
require('../src/actions.js');
require('../src/desk.js');
require('../src/hover.js');
require('../src/scene.js');
const {PAPER,draw} = PetScene;
const {RABBIT,WIDTH,HEIGHT,LENGTH,exchange,pets,sit} = Choreography;

async function loadBank() {
  const images = await Promise.all(Object.keys(PetAtlas).map(async name=>
    [name,await loadImage('assets/frames/'+name+'.png')]));
  return PetScene.prepare(images,createCanvas);
}

// Render with the same timeline as the app. Stream raw pixels, no temp frames.
async function gif(file,w,h,duration,paint,fps=25) {
  const canvas = createCanvas(w,h);
  const c = canvas.getContext('2d');
  const alpha=file.includes('/layers/') || file.endsWith('hover.gif');
  const colors = alpha ? 160 : 256;
  const filter = '[0:v]split[a][b];[a]palettegen=stats_mode=full:max_colors='+colors+
    ':reserve_transparent=1[p];[b][p]paletteuse=dither=none:diff_mode=rectangle:alpha_threshold=128';
  const ffmpeg = spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba',
    '-video_size',w+'x'+h,'-framerate',String(fps),'-i','pipe:0',
    '-filter_complex',filter,...(alpha?['-gifflags','-offsetting-transdiff']:[]),
    '-loop','0',file],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const done = once(ffmpeg,'close');
  for(let i=0;i<Math.round(duration*fps);i++) {
    c.save();
    paint(c,i/fps);
    c.restore();
    const frame = c.getImageData(0,0,w,h).data;
    if (!ffmpeg.stdin.write(frame)) await once(ffmpeg.stdin,'drain');
  }
  ffmpeg.stdin.end();
  const [exit] = await done;
  if (exit) throw Error('Failed to render '+file);
  console.log(file,fs.statSync(file).size+' bytes');
}
const beat = LENGTH+.56;
function story(t,id=0) {
  return {bg:PAPER,actors:t < beat ? exchange(id,RABBIT,t) : exchange(RABBIT,id,t-beat)};
}

// Slow-motion detail from the two actual handovers. Omit the keyboard and
// the other actor so the whole silhouette stays visible down to the toes.
function riseDetail(c,bank,t) {
  const actors = t<1.76 ? exchange(RABBIT,0,.68+t/2) : exchange(0,RABBIT,6.70+(t-1.76)/2);
  const rabbit=actors.find(p=>p.id===RABBIT);
  c.fillStyle=PAPER;
  c.fillRect(0,0,320,432);
  c.imageSmoothingQuality='medium';
  c.translate(160,-10);
  c.scale(1.25,1.25);
  c.translate(-Choreography.CENTER,0);
  PetScene.shadow(c,rabbit);
  PetScene.cel(c,bank,rabbit);
}

function paintWork(c,bank,id,mode,t,x=0,y=0,width=520) {
  c.save();
  c.translate(x,y);
  c.scale(width/520,width/520);
  c.beginPath(); c.rect(0,0,520,416); c.clip();
  c.translate(-100,-8);
  draw(c,bank,{bg:PAPER,...Actions.demo(id,mode,t)});
  c.restore();
}
function workGif(file,bank,id,mode) {
  return gif(file,520,416,mode==='idle'?8.8:5.2,
    (c,t)=>paintWork(c,bank,id,mode,t),mode==='typing'?50:25);
}
// All isolated layers share one transparent stage and the same ground.
function layerFrame(id,mode,t) {
  if(mode==='walk'||mode==='greet'||mode==='exit') {
    const pet=pets[id],sheet=mode+'_'+pet.id;
    const cells=PetAtlas[sheet];
    const fps=mode==='walk'?25:12.5;
    const frame=Math.floor(t*fps+1e-7)%cells.length;
    return Choreography.pose(id,sheet,frame,Choreography.CENTER,pet.pivot,pet.walk/cells[frame][3]);
  }
  return Actions.demo(id,mode,t).actors[0];
}
async function layerGif(bank,id,mode) {
  const name=pets[id].id;
  const dir='dist/layers/'+name;
  fs.mkdirSync(dir,{recursive:true});
  const file=dir+'/'+mode+'.gif';
  const fps=mode==='typing'?50:mode==='greet'||mode==='exit'?12.5:25;
  const duration=mode==='idle'?8.8:mode==='typing'||mode==='mouse'?5.2:PetAtlas[mode+'_'+name].length/fps;
  await gif(file,384,352,duration,(c,t)=>{
    c.clearRect(0,0,384,352);
    c.imageSmoothingQuality='medium';
    c.translate(-192,0);
    PetScene.cel(c,bank,layerFrame(id,mode,t));
  },fps);
  if(mode==='mouse') {
    fs.mkdirSync('dist/hover',{recursive:true});
    fs.copyFileSync(file,'dist/hover/'+name+'-hover.gif');
  }
}
function crew(c,bank,t) {
  c.fillStyle='#faf9f6'; c.fillRect(0,0,1208,644);
  for (let id=0;id<pets.length;id++) {
    const choice = (id+Math.floor(t/5.2))%3;
    const mode = ['typing','mouse','idle'][choice];
    paintWork(c,bank,id,mode,t%5.2,(id%3+(id>=3 ? .5 : 0))*404,Math.floor(id/3)*324,400);
  }
}
function stills(bank) {
  const canvas = createCanvas(1476,474);
  const c=canvas.getContext('2d');
  c.fillStyle='#fcf6e9'; c.fillRect(0,0,canvas.width,canvas.height);
  c.imageSmoothingQuality='medium';
  c.translate(0,8);c.scale(1.228,1.228);
  const centers=[133,377,615,840,1070];
  for(const [id,x] of centers.entries()) {
    const actor=sit(id,x);
    PetScene.shadow(c,actor);
    PetScene.cel(c,bank,actor);
  }
  fs.writeFileSync('art/lineup.png',canvas.toBuffer('image/png'));

  const cover = createCanvas(1280,640);
  const g=cover.getContext('2d');
  g.fillStyle=PAPER;g.fillRect(0,0,1280,640);
  g.save();g.translate(365,40);g.scale(1.3,1.3);
  draw(g,bank,{actors:exchange(0,RABBIT,4.66)});g.restore();
  g.fillStyle='#352821';
  g.font='bold 102px Arial, sans-serif';g.fillText('Di~~',114,311);
  g.font='bold 36px "Microsoft YaHei", sans-serif';g.fillText('键盘同步桌宠',119,383);
  fs.writeFileSync('social-preview.png',cover.toBuffer('image/png'));
}

function contactSheet(bank, states, file, cols=4, width=360) {
  const height = Math.round(width*HEIGHT/WIDTH);
  const page=createCanvas(cols*width,Math.ceil(states.length/cols)*height);
  const c=page.getContext('2d');
  for (const [i,state] of states.entries()) {
    c.save(); c.translate((i%cols)*width,Math.floor(i/cols)*height);
    c.beginPath();c.rect(0,0,width,height);c.clip();
    c.scale(width/WIDTH,height/HEIGHT);
    draw(c,bank,state); c.restore();
  }
  fs.writeFileSync(file,page.toBuffer('image/png'));
}

async function main(target) {
  const bank=await loadBank();
  if (target==='proof') {
    fs.mkdirSync('.work',{recursive:true});
    contactSheet(bank,[0,1.32,1.83,2.44,2.90,3.54,3.95,4.60,5.21,5.58,6.27,6.94,
      10.46,11.7,12.43,13.63,14,14.75,15.6,16.15].map(t=>story(t)),'.work/proof.png');
    return;
  }
  if (!target || target==='handover') {
    await gif('handover.gif',WIDTH,HEIGHT,beat*2,(c,t)=>draw(c,bank,story(t)));
  }
  if (!target || target==='rise') {
    await gif('art/rabbit-rise.gif',320,432,4,(c,t)=>riseDetail(c,bank,t));
  }
  if (!target || target==='stills') stills(bank);
  if (!target || target==='work') {
    await workGif('typing.gif',bank,0,'typing');
    await workGif('mouse.gif',bank,1,'mouse');
    await gif('art/crew.gif',1208,644,15.6,(c,t)=>crew(c,bank,t),20);
  }
  if (target==='pack') {
    for (const [id,pet] of pets.entries()) {
      const dir='dist/gifs/'+pet.id;
      fs.mkdirSync(dir,{recursive:true});
      for (const mode of ['idle','typing','mouse']) await workGif(dir+'/'+mode+'.gif',bank,id,mode);
    }
  }
  if (target==='pack'||target==='exchange') {
    fs.mkdirSync('dist/exchanges',{recursive:true});
    for (const [from,a] of pets.entries()) for (const [to,b] of pets.entries()) {
      if (from===to) continue;
      const file='dist/exchanges/'+a.id+'-to-'+b.id+'.gif';
      await gif(file,WIDTH,HEIGHT,beat,(c,t)=>draw(c,bank,{bg:PAPER,actors:exchange(from,to,t)}));
      for (const [id,mode] of [[from,'leave'],[to,'enter']]) {
        const other=id===from?to:from;
        if (other!==(id+1)%pets.length) continue;
        const dir='dist/gifs/'+pets[id].id;
        fs.mkdirSync(dir,{recursive:true});
        fs.copyFileSync(file,dir+'/'+mode+'.gif');
      }
    }
  }
  if (target==='pack'||target==='layers'||target==='hover') {
    for (const id of pets.keys()) for (const mode of target==='hover'?['mouse']:['idle','typing','mouse','walk'])
      await layerGif(bank,id,mode);
    if(target!=='hover')for(const mode of ['greet','exit'])await layerGif(bank,Choreography.POMERANIAN,mode);
  }
}
if (require.main===module) main(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1;});
module.exports={loadBank,gif,contactSheet,story,layerFrame};
