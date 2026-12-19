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

test('the slate contains three new taps, four walks and four mouse takes',()=>{
  assert.deepEqual(names,pets.map(p=>p.id));
  assert.equal(new Set(keys).size,11);
  for(const [i,{id}] of pets.entries()){
    assert.equal(keys.includes(id),i!==Choreography.RABBIT);
    for(const action of ['walk','mouse']) assert.ok(keys.includes(id+'-'+action));
    assert.equal(PetAtlas['tap_'+id].length,12);
    assert.ok(PetAtlas['walk_'+id].length>=16);
    assert.ok(PetAtlas['hover_'+id].length>=14);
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
