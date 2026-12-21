'use strict';
// A self-contained view of the runtime. No capture hooks or input
// listeners from the desktop host are included in this presentation.
const fs=require('node:fs');
const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
require('../src/atlas.js');
const assets=Object.fromEntries(Object.keys(PetAtlas).map(name=>
  [name,'data:image/png;base64,'+fs.readFileSync('assets/frames/'+name+'.png').toString('base64')]));
const code=['atlas','choreography','paws','gait','actions','desk','hover','scene']
  .map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n');

function tilePosition(id){
  return [(id%3+(id>=3 ? .5 : 0))*524,Math.floor(id/3)*420];
}
async function exhibit(){
  const get=id=>document.getElementById(id);
  const {pets,pose,exchange,CENTER,LENGTH}=Choreography;
  const c=get('cast').getContext('2d');
  const create=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
  const images=await Promise.all(Object.entries(plates).map(async([key,src])=>{
    const image=new Image();image.src=src;await image.decode();return [key,image];
  }));
  const bank=PetScene.prepare(images,create);
  const members=pets.map(p=>p.name);
  // Each actor hands over to each other actor exactly once, returning to
  // the starting pose before the sequence repeats.
  const route=[4,3,0,4,0,1,4,1,2,4,2,3,1,0,2,1,3,2,0,3,4];
  const beat=LENGTH+.56;
  let mode='typing',time=0,paused=false,prev=performance.now(),lastPair=-1;
  const buttons=Array.from(get('modes').children);
  for(const button of buttons)button.onclick=()=>{
    mode=button.value;time=0;prev=performance.now();paused=false;
    for(const item of buttons)item.setAttribute('aria-pressed',String(item===button));
    get('pause').textContent='暂停';
    get('pairs').hidden=mode!=='pair';
    render();
  };
  get('pause').onclick=()=>{
    paused=!paused;
    get('pause').textContent=paused?'继续':'暂停';
    prev=performance.now();
  };
  for(let i=0;i<route.length-1;i++)
    get('pair').add(new Option(members[route[i]]+' → '+members[route[i+1]],i));
  get('pair').onchange=()=>{
    time=Number(get('pair').value)*beat;prev=performance.now();
    paused=false;get('pause').textContent='暂停';render();
  };
  function tile(id){
    const [x,y]=tilePosition(id);
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,520,416);c.clip();
    c.fillStyle=PetScene.PAPER;c.fillRect(0,0,520,416);
    c.imageSmoothingQuality='medium';
    if(mode==='walk'){
      const pet=pets[id],sheet='walk_'+pet.id,cells=PetAtlas[sheet];
      const index=Math.floor(time*25)%cells.length;
      const p=id===Choreography.POMERANIAN
        ? Choreography.walk(id,CENTER-380,CENTER+380,(time+2)%4,4)
        : pose(id,sheet,index,CENTER,pet.pivot,pet.walk/cells[index][3]);
      c.save();c.translate(260-CENTER,23);PetScene.shadow(c,p);PetScene.cel(c,bank,p);c.restore();
    } else {
      const t=mode==='idle'?time:time+id*.30;
      c.save();c.translate(-100,-8);PetScene.draw(c,bank,Actions.demo(id,mode,t));c.restore();
    }
    c.fillStyle='#59564f';c.font='500 23px "Microsoft YaHei",sans-serif';
    c.fillText(members[id],22,39);c.restore();
  }
  function render(){
    c.setTransform(1.5,0,0,1.5,0,0);
    c.clearRect(0,0,1568,836);
    if(mode!=='pair'){for(const id of pets.keys())tile(id);return;}
    const i=Math.floor(time/beat)%(route.length-1),t=time%beat;
    if(i!==lastPair){get('pair').value=i;lastPair=i;}
    c.fillStyle=PetScene.PAPER;c.fillRect(0,0,1568,836);
    c.translate(262,0);
    c.save();c.translate(0,100);c.scale(1044/768,1044/768);
    PetScene.draw(c,bank,{actors:exchange(route[i],route[i+1],t)});c.restore();
    c.fillStyle='#66554a';c.font='500 27px "Microsoft YaHei",sans-serif';
    c.textAlign='center';c.fillText(members[route[i]]+'   →   '+members[route[i+1]],522,735);
    c.textAlign='left';c.fillStyle='#c9ccc2';c.fillRect(342,764,360,5);
    c.fillStyle='#93513e';c.fillRect(342,764,360*Math.min(1,t/LENGTH),5);
  }
  function tick(now){
    if(!paused && now-prev>=16){
      time+=Math.min(.12,(now-prev)/1000);prev=now;
      render();
    }
    requestAnimationFrame(tick);
  }
  render();get('poster').remove();requestAnimationFrame(tick);
}
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'+
  '<link rel="icon" type="image/png" href="data:image/png;base64,'+fs.readFileSync('assets/icon.png').toString('base64')+'">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Di~~ · 动作预览</title>'+
  '<style>body{margin:0;color:var(--foreground,CanvasText);font-family:var(--font-sans,system-ui)}'+
  'main{max-width:820px;margin:0 auto}#cast{width:100%;height:auto;border-radius:var(--radius,14px);display:block}'+
  'nav,#modes{display:flex;align-items:center;gap:5px}nav{margin:0 0 10px}'+
  'button,select{cursor:pointer;white-space:nowrap;background:var(--secondary,#eee);border:1px solid var(--border,#ddd);color:var(--secondary-foreground,#463a32);border-radius:var(--radius,8px);font-size:14px;font-weight:500;line-height:1.2;font-family:inherit;padding:8px 12px}'+
  'button[aria-pressed=true]{background:var(--primary,#633a2d);color:var(--primary-foreground,white);border-color:transparent}'+
  'button:focus-visible,select:focus-visible{outline:2px solid var(--ring,#A86A53)}button:hover{filter:brightness(.94)}#pause{margin-left:auto}'+
  'section{position:relative}#poster{position:absolute;left:0;top:0;width:100%;border-radius:var(--radius,14px)}#pairs{position:absolute;top:4%;text-align:center;left:0;right:0}'+
  '@media(max-width:480px){button,select{font-size:12px;padding:7px 6px}nav,#modes{gap:3px}}'+
  '</style></head><body><main><nav aria-label="播放控制"><div id="modes">'+
  [['typing','敲键'],['mouse','控鼠'],['walk','移动'],['idle','待机'],['pair','换班']].map(([key,text],i)=>
    '<button value="'+key+'" aria-pressed="'+(i===0)+'">'+text+'</button>').join('')+
  '</div><button id="pause">暂停</button></nav>'+
  '<section><canvas id="cast" width="2352" height="1254" aria-label="边牧、德牧、西高地、兔子和博美"></canvas>'+
  '<img id="poster" alt="" src="INITIAL_ART"><div id="pairs" hidden><select id="pair" aria-label="换班顺序"></select></div></section></main>'+
  '<script>const plates='+JSON.stringify(assets)+';\n'+code+'\n'+tilePosition.toString()+'\n('+exhibit.toString()+')();</script></body></html>';
fs.mkdirSync('dist',{recursive:true});
async function build(){
  const {createCanvas}=require('@napi-rs/canvas');
  const bank=await require('./render.cjs').loadBank();
  const [x,y,w,h]=PetAtlas.rabbit[1];
  const rabbit=createCanvas(w,h);
  rabbit.getContext('2d').drawImage(bank.rabbit,x,y,w,h,0,0,w,h);
  fs.mkdirSync('dist/art',{recursive:true});
  fs.writeFileSync('dist/art/rabbit.png',rabbit.toBuffer('image/png'));
  const page=createCanvas(1568,836),c=page.getContext('2d');
  for(const [id,pet] of Choreography.pets.entries()){
    c.save();c.translate(...tilePosition(id));
    c.beginPath();c.rect(0,0,520,416);c.clip();c.save();c.translate(-100,-8);
    PetScene.draw(c,bank,{bg:PetScene.PAPER,...Actions.demo(id,'typing',id*.3)});
    c.restore();c.fillStyle='#59564f';c.font='500 23px "Microsoft YaHei",sans-serif';
    c.fillText(pet.name,22,39);c.restore();
  }
  const result=html.replace('INITIAL_ART',page.toDataURL('image/png'));
  fs.writeFileSync('dist/Di~~-Motion.html',result);
  console.log('dist/Di~~-Motion.html',Buffer.byteLength(result),'bytes');
}
build().catch(e=>{console.error(e);process.exitCode=1;});
