'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const {loadBank,layerFrame}=require('../tools/render.cjs');
const {keyFrame,keys,names}=require('../tools/take-key.cjs');
const {cleanStride}=require('../tools/take-cels.cjs');
const {pets,WIDTH}=Choreography;
let bank;
before(async()=>{bank=await loadBank();});

test('each take has a matching pet and the Pomeranian gets its own six actions',()=>{
  assert.deepEqual(names,pets.map(p=>p.id));
  assert.equal(new Set(keys).size,17);
  for(const [i,{id}] of pets.entries()){
    assert.equal(keys.includes(id),i!==Choreography.RABBIT);
    const moves=i===Choreography.POMERANIAN?['slide','mouse','idle','greet','exit']:['walk','mouse'];
    for(const action of moves) assert.ok(keys.includes(id+'-'+action));
    assert.equal(PetAtlas['tap_'+id].length,12);
    assert.ok(PetAtlas['walk_'+id].length>=16);
    assert.ok(PetAtlas['hover_'+id].length>=14);
  }
});

test('the Pomeranian keeps its right-side clip and covers its feet throughout both glides',()=>{
  for(const kind of ['walk','exit']){
    const key=kind+'_pomeranian';
    const [,,w,h]=PetAtlas[key][0],ctx=createCanvas(w,h).getContext('2d');
    let minHeight=h,maxHeight=0;
    for(const [index,[sx,sy]] of PetAtlas[key].entries()){
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(bank[key],sx,sy,w,h,0,0,w,h);
      const rgba=ctx.getImageData(0,0,w,h).data;
      let toes=0,clip=0,top=h;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const k=4*(y*w+x);
        if(rgba[k+3]<128)continue;
        top=Math.min(top,y);
        if(y>h*.8 && y<h-22 && Math.abs(x-w/2)<55 && rgba[k]<120)toes++;
        if(y<h*.44 && x>w*.55 && rgba[k]>218 && rgba[k+2]-rgba[k+1]>3 && rgba[k]-rgba[k+1]>8)clip++;
      }
      assert.equal(toes,0,key+' exposed a paw at '+index);
      assert.ok(clip>180,key+' lost the pink clip at '+index);
      minHeight=Math.min(minHeight,h-top);maxHeight=Math.max(maxHeight,h-top);
    }
    assert.ok(minHeight>.96*maxHeight,key+' flattened');
  }
});

test('green-screen extraction preserves the green eye, leaf and white coat',()=>{
  const w=80,h=64;
  for(const [name,rgb] of [['collie',[105,184,78]],['shepherd',[178,198,80]],['westie',[255,255,255]]]){
    const data=Buffer.alloc(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const body=x>=20&&x<60&&y>=12&&y<50;
      data.set([...(body?rgb:[9,213,85]),255],4*(y*w+x));
    }
    assert.deepEqual(keyFrame(data,w,h,name),[20,12,60,50,1520]);
    const middle=4*(30*w+40);
    assert.deepEqual([...data.subarray(middle,middle+4)],[...rgb,255]);
    assert.equal(data[3],0);
    assert.throws(()=>keyFrame(Buffer.alloc(data.length,255),w,h,name),/green margins/);
  }
  const trail=Buffer.alloc(12*20*4);
  trail.set([134,171,138,255],0);
  trail.set([134,171,138,255],trail.length-4);
  cleanStride(trail,12,20,'westie');
  assert.equal(trail[3],255);
  assert.equal(trail.at(-1),0);
});

test('walking preview travels one way, cycles the same art as the isolated layers and winds down offstage',()=>{
  for(const [id,pet] of pets.entries()){
    const frames=new Set();
    let previous=-Infinity;
    for(let tick=0;tick<=520;tick++){
      const p=Actions.demo(id,'walk',tick/100).actors[0];
      assert.equal(p.sheet,'walk_'+pet.id);
      assert.equal(p.flip,false);
      assert.ok(p.x>=previous);
      assert.equal(p.y,Choreography.FLOOR);
      if(tick===0) assert.ok(p.x+(1-p.pivot)*p.w<0);
      if(tick===520) assert.ok(p.x-p.pivot*p.w>WIDTH);
      const isolated=layerFrame(id,'walk',p.frame/25);
      assert.equal(isolated.frame,p.frame);
      assert.equal(isolated.h,p.h);
      frames.add(p.frame);
      previous=p.x;
    }
    assert.equal(frames.size,PetAtlas['walk_'+pet.id].length);
  }
});

test('walk and hover cels have clearance for ears, whiskers and tails and a planted toe',()=>{
  for(const {id} of pets) for(const prefix of ['walk_','hover_']) {
    const key=prefix+id;
    const [,,w,h]=PetAtlas[key][0],ctx=createCanvas(w,h).getContext('2d');
    let minArea=w*h,maxArea=0;
    for(const [x,y] of PetAtlas[key]) {
      ctx.clearRect(0,0,w,h);ctx.drawImage(bank[key],x,y,w,h,0,0,w,h);
      const data=ctx.getImageData(0,0,w,h).data;
      let pixels=0,ground=0,clipped=0,spill=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const k=4*(j*w+i);
        if(data[k+3]<128)continue;
        pixels++;
        if(!i||i===w-1||!j)clipped++;
        if(j===h-1)ground++;
        if(j>=.64*h && data[k+1]>Math.max(data[k],data[k+2])+10)spill++;
      }
      assert.equal(clipped,0,key+' clipped');
      assert.ok(ground>=3,key+' floating');
      assert.ok(spill<8,key+' green trail');
      minArea=Math.min(minArea,pixels);maxArea=Math.max(maxArea,pixels);
    }
    assert.ok(minArea>.85*maxArea,key+' inconsistent area');
  }
});

test('mouse motion completes a clean cycle without skipping back to a stray pose',()=>{
  for(const [id,pet] of pets.entries()){
    const sheet='hover_'+pet.id;
    const [,,w,h]=PetAtlas[sheet][0],c=createCanvas(w,h).getContext('2d');
    const indices=[],frames=[];
    for(let i=0;i<260;i++){
      const p=Actions.mouse(id,i/100,{}).actors[0];
      if(p.frame===indices.at(-1))continue;
      const [x,y]=PetAtlas[sheet][p.frame];
      c.clearRect(0,0,w,h);c.drawImage(bank[sheet],x,y,w,h,0,0,w,h);
      indices.push(p.frame);frames.push(c.getImageData(0,0,w,h).data);
    }
    assert.equal(new Set(indices).size,PetAtlas[sheet].length);
    const diffs=frames.map((buf,i)=>{
      const last=frames.at(i-1);let n=0;
      for(let j=0;j<buf.length;j++)n+=Math.abs(last[j]-buf[j]);
      return n;
    });
    assert.ok(diffs[0]<=1.35*Math.max(...diffs.slice(1)),pet.id+' loop seam');
    assert.equal(Actions.mouse(id,2.6,{}).actors[0].frame,0);
  }
});

test('every rabbit step has a single ivory eye marking and clean cheeks and feet',()=>{
  const frames=PetAtlas.walk_rabbit;
  assert.equal(frames.length,31);
  const [,,w,h]=frames[0],ctx=createCanvas(w,h).getContext('2d');
  for(const [frame,[left,top]] of frames.entries()){
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(bank.walk_rabbit,left,top,w,h,0,0,w,h);
    const data=ctx.getImageData(0,0,w,h).data;
    let patch=0,cheeks=0,feet=0;
    for(let y=125;y<h;y++)for(let x=0;x<w;x++){
      const k=(y*w+x)*4;
      if(data[k+3]!==255 || data[k+1]<=206 || data[k+2]<=170)continue;
      if(y>417)feet++;
      if(y<260){
        if(x<124 || x>207)cheeks++;
        else patch++;
      }
    }
    assert.ok(patch>2000 && patch<2300,'shifted marking in frame '+frame);
    assert.ok(cheeks<10,'extra ivory on the cheeks in frame '+frame);
    assert.equal(feet,0,'ivory toe fleck in frame '+frame);
  }
});

test('rabbit hover holds the clean plate outside the sleeve and keeps both fills flat',()=>{
  const frames=PetAtlas.hover_rabbit;
  assert.equal(frames.length,21);
  const [,,w,h]=frames[0],ctx=createCanvas(w,h).getContext('2d');
  let reference;
  for(const [x,y] of frames){
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(bank.hover_rabbit,x,y,w,h,0,0,w,h);
    const data=Buffer.from(ctx.getImageData(0,0,w,h).data);
    let pink=0,red=0;
    for(let j=382;j<489;j++){
      for(let i=69;i<224;i++){
        const rgba=data.readUInt32BE(4*(j*w+i));
        if(rgba===0xfebeaeff) pink++;
        if(rgba===0xca1c33ff) red++;
      }
      data.fill(0,4*(j*w+69),4*(j*w+224));
    }
    assert.ok(pink>1800 && red>3000,'paw or sleeve lost its solid colour');
    if(reference) assert.ok(reference.equals(data),'motion escaped the sleeve');
    reference=data;
  }
});

function earWidth(ctx,p) {
  const [,,w,h]=PetAtlas[p.sheet][p.frame];
  // The right-hand edge of the upright ear is clear of locks and features.
  // Each dark outline meets a different fur colour, so use its midpoint.
  const threshold=[43,98,157,161,156][p.id],widths=[];
  const data=ctx.getImageData(0,0,w,h).data;
  function edge(y) {
    let x=w-1;
    while(x>=0 && data[(y*w+x)*4+3]<128)x--;
    return x;
  }
  for(let y=Math.round(h*.08);y<h*.21;y++) {
    const dx=edge(y+4)-edge(y-4);
    if(Math.abs(dx)>4)continue;
    let x=edge(y);
    if(x<0)continue;
    const start=x;
    while(x>=0&&data[(y*w+x)*4]<threshold&&data[(y*w+x)*4+3]>=128)x--;
    widths.push((start-x)*p.h/h/Math.hypot(1,dx/8));
  }
  return widths.sort((a,b)=>a-b)[widths.length>>1];
}

test('idle, typing and pointer movement share the same stage-space pen across all five pets',()=>{
  for(const id of pets.keys()){
    const idle=Actions.idle(id,0).actors[0],mouse=Actions.mouse(id,0,{}).actors[0];
    const poses=[idle,{...idle,tap:3},mouse];
    for(const p of poses){
      const [,,w,h]=PetAtlas[p.sheet][p.frame],ctx=createCanvas(w,h).getContext('2d');
      PetScene.cel(ctx,bank,{...p,x:w*p.pivot,y:h,w,h,breath:0});
      const width=earWidth(ctx,p);
      assert.ok(Math.abs(width-Choreography.LINE)<.35,p.sheet+' ear width: '+width);
    }
  }
});

test('rabbit hover blinks leave no dark rim and only one pale eye patch',()=>{
  const [,,w,h]=PetAtlas.hover_rabbit[0],ctx=createCanvas(w,h).getContext('2d');
  const actor=Actions.mouse(Choreography.RABBIT,1.91,{}).actors[0];
  PetScene.cel(ctx,bank,{...actor,x:w*actor.pivot,y:h,h,w,breath:0,blink:1});
  for(const [x,y,colour] of [[159,304,[252,226,211]],[247,283,[254,190,174]]]){
    const pixels=ctx.getImageData(x-13,y+9,26,16).data;
    for(let p=0;p<pixels.length;p+=4) assert.ok(pixels[p]>240,'pupil visible below closed lid');
    assert.deepEqual([...ctx.getImageData(x,y+15,1,1).data],[...colour,255]);
  }
});

test('partly and fully closed eyes form one curved line with no bar of pupil underneath',()=>{
  // Nose-side eye of the two examples where a rectangular pupil used to show.
  const id=Choreography.RABBIT;
  for(const [p,x,y] of [[Actions.idle(id,0).actors[0],441,461],
    [Actions.mouse(id,0,{}).actors[0],247,283]]){
    const [,,w,h]=PetAtlas[p.sheet][p.frame];
    const scale=4,ctx=createCanvas(Math.ceil(scale*p.w),Math.ceil(scale*p.h)).getContext('2d');
    ctx.scale(scale,scale);
    for(const blink of [.92,1]){
      ctx.clearRect(0,0,p.w,p.h);
      PetScene.cel(ctx,bank,{...p,x:p.w*p.pivot,y:p.h,breath:0,blink});
      const column=ctx.getImageData(Math.round(x*p.w/w*scale),Math.round(y*p.h/h*scale)-30,1,60).data;
      const dark=[];
      for(let j=0;j<60;j++)if(column[j*4]<150)dark.push(j-30);
      assert.ok(dark.length>0 && dark.at(-1)<2,'dark bar through '+p.sheet+' eyelid');
      assert.equal(dark.length,dark.at(-1)-dark[0]+1,'split eyelid');
      if(blink===1)assert.ok(Math.abs(dark.length/scale-Choreography.LINE)<.4,'eyelid pen changed');
    }
  }
});
