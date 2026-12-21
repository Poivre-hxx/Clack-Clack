'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const {loadBank}=require('../tools/render.cjs');
const {landmarks}=require('../tools/coat.cjs');
require('../src/player.js');
const {pets,RABBIT,POMERANIAN,LENGTH,exchange,sit}=Choreography;
let bank;

before(async()=>{bank=await loadBank();});

test('the first visible character is the Pomeranian in the preview and live player',()=>{
  for(const p of [new PetPlayer(),new PetPlayer(undefined,true),new PetPlayer(-1,true)]){
    assert.equal(p.current,POMERANIAN);
    assert.equal(p.scene().actors[0].sheet,'idle_pomeranian');
    const frames=new Set();
    for(let i=0;i<220;i++){
      frames.add(p.scene().actors[0].frame);
      p.advance(.04);
    }
    assert.equal(frames.size,PetAtlas.idle_pomeranian.length);
  }
});

test('the Pomeranian glides, waves once and uses a separate departure with every partner',()=>{
  for(const other of pets.keys()){
    if(other===POMERANIAN)continue;
    for(const [from,to,order] of [
      [other,POMERANIAN,['walk','greet','walk','idle']],
      [POMERANIAN,other,['idle','walk','exit']]
    ]){
      const stages=[];
      let lastX=-Infinity,lastFrame=-1;
      for(let i=0;i<=784;i++){
        const p=exchange(from,to,i/100).find(p=>p.id===POMERANIAN);
        if(!p)continue;
        const kind=p.sheet.split('_')[0];
        if(stages.at(-1)!==kind){stages.push(kind);lastFrame=-1;}
        assert.equal(p.flip,false);
        assert.equal(p.y,Choreography.FLOOR);
        assert.equal(p.h,pets[POMERANIAN].height);
        assert.ok(p.x>=lastX && p.frame>=lastFrame,'a glide or gesture reversed');
        lastX=p.x;lastFrame=p.frame;
      }
      assert.deepEqual(stages,order);
    }
  }
});

test('all packed drawings have valid bounds, including every breed',()=>{
  assert.deepEqual(pets.map(p=>p.name),['边牧','德牧','西高地','兔子','博美']);
  for (const [name,rects] of Object.entries(PetAtlas)) {
    for(const [x,y,w,h] of rects) {
      assert.ok(x>=0 && y>=0 && w>0 && h>0);
      assert.ok(x+w<=bank[name].width && y+h<=bank[name].height,name);
    }
  }
  assert.equal(PetAtlas.sit.length,RABBIT);
  assert.equal(PetAtlas.rabbit.length,2);
});

test('all rabbit expressions retain one patch on the anatomical right, even when blinking',()=>{
  let count=0;
  for (const [group,poses] of Object.entries(landmarks)) {
    for(const [index,[x,y,rx,ry,lx,ly]] of poses.entries()) {
      const [sx,sy,w,h]=PetAtlas[group][index];
      const ctx=createCanvas(w,h).getContext('2d');
      ctx.drawImage(bank[group],sx,sy,w,h,0,0,w,h);
      const pixels=ctx.getImageData(0,0,w,h).data;
      let patch=0,wrong=0;
      for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
        const p=4*(w*j+i);
        if(pixels[p+3]<230 || pixels[p+1]<203) continue;
        const right=((i-x)/rx)**2+((j-y)/ry)**2;
        if(right<1) patch++;
        if(lx!==undefined && right>1.44 && (i-lx)**2+(j-ly)**2<(ry*1.2)**2) wrong++;
      }
      assert.ok(patch>rx*ry,group+' '+index+' missing patch');
      assert.equal(wrong,0,group+' '+index+' second patch');
      count++;
    }
  }
  assert.equal(count,34);
});

test('all 20 handovers start and finish in the registered front poses',()=>{
  for (let i=0;i<pets.length;i++) for (let j=0;j<pets.length;j++) {
    if (i===j) continue;
    assert.deepEqual(exchange(i,j,0),[sit(i)]);
    assert.deepEqual(exchange(i,j,LENGTH),[sit(j)]);
    for(let k=1;k<LENGTH*25;k++) {
      const cast=exchange(i,j,k/25);
      assert.ok(cast.length>0 && cast.length<=2);
      for (const p of cast) {
        assert.ok(PetAtlas[p.sheet][p.frame]);
        assert.ok(p.y-p.h>0 && Number.isFinite(p.x));
        if(p.id===RABBIT) assert.equal(p.flip,false,'never mirror the eye patch');
      }
      if (i!==RABBIT && j!==RABBIT && k===79) {
        const [a,b]=cast;
        assert.ok(a.x+a.w*(1-a.pivot)<b.x-b.w*(1-b.pivot),'noses overlap');
      }
    }
  }
});

test('noses, whiskers and tails clear the other actor throughout all 20 handovers',()=>{
  const w=384,h=172,c=createCanvas(w,h).getContext('2d');
  c.scale(.5,.5);
  const cache=new Map();
  function boundary(p,right) {
    const key=JSON.stringify([p,right]);
    if(cache.has(key)) return cache.get(key);
    c.clearRect(0,0,w*2,h*2);
    PetScene.cel(c,bank,p);
    const pixels=c.getImageData(0,0,w,h).data;
    const edge=new Int16Array(h);
    for(let y=0;y<h;y++) {
      let x=right?w-1:0;
      while(x>=0 && x<w && pixels[4*(y*w+x)+3]<128) x+=right?-1:1;
      edge[y]=x;
    }
    cache.set(key,edge);
    return edge;
  }
  for(const a of pets.keys()) for(const b of pets.keys()) {
    if(a===b) continue;
    for(let k=1;k<LENGTH*25;k++) {
      const [p,q]=exchange(a,b,k/25);
      if(!q || q.x-p.x>360) continue;
      const l=boundary(p,true),r=boundary(q,false);
      for(let y=0;y<h;y++) if(r[y]-l[y]<2) {
        assert.fail('contact: '+pets[a].id+' to '+pets[b].id+' at frame '+k);
      }
    }
  }
});

test('the rabbit lifts a paw before the dog reacts, and looks back at its exit',()=>{
  const [gesture,waiting]=exchange(2,RABBIT,4.4);
  assert.equal(gesture.sheet,'manners');assert.equal(gesture.frame,4);
  assert.equal(waiting.sheet,'sit');
  assert.ok(waiting.nod<.15);
  const response=exchange(2,RABBIT,4.7)[1];
  assert.ok(response.nod>.95 && response.blink>.95);
  const exiting=exchange(RABBIT,2,5.42)[1];
  assert.equal(exiting.sheet,'turn');assert.equal(exiting.frame,6);
  assert.equal(exiting.gait.look,1);
});

test('the departing rabbit keeps a single silhouette and planted feet throughout the glance',()=>{
  const c=createCanvas(768,432).getContext('2d');
  let lastX=0,legPixels,blink=0;
  for(let i=260;i<460;i++) {
    const t=i/60;
    const actor=exchange(RABBIT,2,t)[1];
    assert.equal(actor.gait.back,true);
    assert.ok(actor.x>=lastX && (!lastX || actor.x-lastX<4));
    lastX=actor.x;
    if(t<5.02 || t>6.2) continue;
    assert.equal(actor.x,610);
    c.clearRect(0,0,768,432);
    PetScene.cel(c,bank,actor);
    const feet=Buffer.from(c.getImageData(520,230,180,109).data);
    assert.ok(legPixels ? legPixels.equals(feet) : feet.some(Boolean));
    legPixels=feet;blink=Math.max(blink,actor.gait.blink);
  }
  assert.ok(blink>.98);
});

test('dog handovers have one greeting each and no repeated sit after standing',()=>{
  for(let a=0;a<RABBIT;a++) for(let b=0;b<RABBIT;b++) {
    if(a===b) continue;
    const peaks=[0,0],up=[false,false];
    const poses=[];
    for(let k=0;k<5*60;k++) {
      const cast=exchange(a,b,2.8+k/60);
      for(const [i,actor] of cast.entries()) {
        if(actor.nod>.98 && !up[i]) peaks[i]++;
        up[i]=actor.nod>.98;
      }
      const sheet=cast[0].sheet;
      if(poses.at(-1)!==sheet) poses.push(sheet);
    }
    assert.deepEqual(peaks,[1,1]);
    assert.deepEqual(poses,['bridge','walk_'+pets[b].id,'bridge','sit']);
  }
});

test('a nod leaves the tail and seated paws on the original pixels',()=>{
  for(let id=0;id<RABBIT;id++) for(const p of [sit(id),exchange((id+1)%RABBIT,id,3.5)[0]]) {
    const [sx,sy,w,h]=PetAtlas[p.sheet][p.frame];
    const c=createCanvas(w,h).getContext('2d');
    const tailWidth=Math.round(w*.18),top=Math.round(h*.77);
    const compare=nod=>{
      c.clearRect(0,0,w,h);
      Gait.nod(c,bank[p.sheet],{...p,nod,blink:0},[sx,sy,w,h]);
      return Buffer.concat([Buffer.from(c.getImageData(0,top,tailWidth,h-top).data),
        Buffer.from(c.getImageData(0,h-26,w,26).data)]);
    };
    const rest=compare(0);
    for(const amount of [.15,.4,.7,1]) assert.ok(rest.equals(compare(amount)),pets[id].id);
  }
});

test('rabbit keeps both feet together under the zipper when standing up and sitting down',()=>{
  const {CENTER,FLOOR}=Choreography;
  const c=createCanvas(768,432).getContext('2d');
  c.imageSmoothingQuality='medium';
  for (const [from,to,t,frame] of [
    [RABBIT,2,1.09,1],[RABBIT,2,1.25,2],[RABBIT,2,1.48,3],
    [2,RABBIT,6.76,3],[2,RABBIT,6.91,1]
  ]) {
    const actor=exchange(from,to,t).find(p=>p.id===RABBIT);
    assert.equal(actor.sheet,'turn');
    assert.equal(actor.frame,frame);
    c.clearRect(0,0,768,432);
    PetScene.cel(c,bank,actor);
    // Inspect the toes above the floor, not the shadow or keyboard.
    const row=c.getImageData(CENTER-24,FLOOR-14,48,1).data;
    const seam=[];
    for (let x=0;x<48;x++) {
      assert.ok(row[x*4+3]>230,'gap between feet at '+t);
      if (row[x*4]<140) seam.push(x+.5-24);
    }
    assert.ok(seam.length && Math.abs((seam[0]+seam.at(-1))/2)<1,'off-center feet at '+t);
  }
});

test('hover is autonomous; pointer and button changes cannot move the seated body',()=>{
  for (let id=0;id<pets.length;id++) {
    const a=Actions.mouse(id,1.4,{dx:-1,dy:-1});
    const b=Actions.mouse(id,1.4,{dx:1,dy:1,down:true});
    const c=Actions.mouse(id,2.2,{dx:1,dy:1,down:true});
    assert.deepEqual(a.actors,b.actors);
    assert.ok(a.mouse.x<b.mouse.x && a.mouse.y<b.mouse.y);
    assert.equal(b.mouse.down,true);
    assert.deepEqual(b.mouse,c.mouse);
    assert.notEqual(b.actors[0].orbit,c.actors[0].orbit);
    assert.notEqual(b.actors[0].breath,c.actors[0].breath);
    assert.equal(c.magic,undefined);
  }
});

test('pixel check over an entire hover loop: feet do not slide, the raised paw moves',()=>{
  const c=createCanvas(768,432).getContext('2d');
  c.imageSmoothingQuality='medium';
  for(let id=0;id<pets.length;id++) {
    let base,hand,animated=false;
    for(let k=0;k<130;k++) {
      c.clearRect(0,0,768,432);
      const p=Actions.demo(id,'mouse',k/25).actors[0];
      PetScene.cel(c,bank,p);
      const feet=Buffer.from(c.getImageData(252,311,289,25).data);
      const paw=Buffer.from(c.getImageData(268,234,145,76).data);
      if (!k) {
        base=feet;hand=paw;
        assert.ok(base.some(x=>x),'empty foot sample');
      } else {
        assert.ok(base.equals(feet),pets[id].id+' feet moved in frame '+k);
        if (!paw.equals(hand)) animated=true;
      }
    }
    assert.equal(animated,true,pets[id].id+' paw never moved');
  }
});

test('each live pet rests after two seconds without pointer activity and leaves the mouse in place',()=>{
  for(const [id,pet] of pets.entries()){
    const p=new PetPlayer(id,true);
    p.move(.5,-.5);
    const pos=p.scene().mouse;
    p.advance(1.999);
    assert.equal(p.scene().actors[0].sheet,'hover_'+pet.id);
    p.advance(.001);
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
    assert.deepEqual(p.scene().mouse,pos);
    p.advance(60);
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
    p.move(-.5,.5);
    assert.equal(p.scene().actors[0].sheet,'hover_'+pet.id);
    assert.notDeepEqual(p.scene().mouse,pos);
  }
});

test('movement and clicks restart the rest delay, independently of the click highlight and pause',()=>{
  const p=new PetPlayer(RABBIT,true);
  p.move(-1,1);
  p.advance(1.4);
  p.move(1,-1);
  p.advance(1.4);
  assert.equal(p.scene().actors[0].sheet,'hover_rabbit');
  p.move(1,-1,true);
  assert.ok(p.scene().mouse.down);
  p.advance(.055);
  assert.ok(!p.scene().mouse.down);
  p.toggle(); const paused=p.scene();
  p.advance(3);
  assert.deepEqual(p.scene(),paused);
  p.toggle();
  p.advance(1.935);
  assert.equal(p.scene().actors[0].sheet,'hover_rabbit');
  p.advance(.02);
  assert.deepEqual(p.scene().actors,Actions.idle(RABBIT,p.t).actors);
  p.play('mouse');
  p.advance(3);
  assert.equal(p.scene().actors[0].sheet,'hover_rabbit');
});

test('slow pointer travel stays in one uninterrupted hover until a tap takes over',()=>{
  for(const [id,pet] of pets.entries()){
    const p=new PetPlayer(id,true);
    for(const [i,gap] of [.09,.24,.61,1.4,.4,1.99].entries()){
      p.move(.01*i,.5);
      for(let j=0;j<60;j++){
        p.advance(gap/60);
        assert.equal(p.scene().actors[0].sheet,'hover_'+pet.id);
      }
    }
    p.tap('KeyD');
    assert.ok(p.scene().actors[0].tap);
    p.release('KeyD');
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
    p.advance(.2);
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
  }
});

test('typing interrupts the mouse pose and shows the matching letter by the active paw',()=>{
  for(const id of pets.keys()) for(const [code,right] of [['KeyD',false],['KeyI',true]]){
    const p=new PetPlayer(id,true);
    p.move(.7,-.4);const pos=p.scene().mouse;
    p.advance(.03);p.tap(code);p.advance(.04);
    const scene=p.scene();
    assert.equal(scene.actors[0].sheet,sit(id).sheet);
    assert.deepEqual(scene.mouse,pos);
    assert.equal(scene.key,code);
    assert.equal(scene.caps.length,1);
    assert.equal(scene.caps[0].right,right);
    const c=createCanvas(768,432).getContext('2d');
    Desk.floatKey(c,scene.caps[0]);
    const hasInk=x=>c.getImageData(x,230,150,100).data.some(Boolean);
    assert.equal(hasInk(384),right);
    assert.equal(hasInk(234),!right);
    p.advance(.5);
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
    assert.ok(!p.scene().caps?.length);
  }
});

test('key-up restores each idle pose immediately while the letter fades independently',()=>{
  for(const id of pets.keys()) for(const code of ['KeyD','KeyI']) {
    const p=new PetPlayer(id,true);
    p.tap(code);p.advance(.045);
    assert.ok(p.scene().actors[0].tap);
    assert.equal(p.scene().key,code);
    p.release(code);
    const released=p.scene();
    assert.deepEqual(released.actors,Actions.idle(id,p.t).actors);
    assert.equal(released.key,undefined);
    assert.equal(released.caps[0].code,code);
    p.advance(.06);
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
    assert.equal(p.scene().caps[0].opacity,.5);
    p.advance(.06);
    assert.deepEqual(p.scene().caps,[]);
  }
});

test('rapid typing has no cooldown, and releasing one key leaves the other paw active',()=>{
  const p=new PetPlayer(0,true);
  p.tap('KeyD');p.advance(.02);p.tap('KeyI');
  assert.equal(p.scene().actors[0].tap,6);
  p.release('KeyD');
  assert.equal(p.scene().actors[0].tap,4);
  assert.equal(p.scene().key,'KeyI');
  p.release('KeyI');p.tap('KeyI');p.advance(.02);
  assert.equal(p.scene().actors[0].tap,8);
  assert.equal(p.scene().caps.filter(c=>c.right).length,1);
  p.release('KeyI');
  assert.deepEqual(p.scene().actors,Actions.idle(0,p.t).actors);
});

test('desktop letter permission never replays a tap, and key-up cannot interrupt pointer input',()=>{
  const p=new PetPlayer(RABBIT,true);
  p.tap(undefined,false);p.advance(.045);
  assert.equal(p.scene().actors[0].tap,3);
  assert.deepEqual(p.scene().caps,[]);
  p.showLetter('KeyD');
  assert.equal(p.scene().actors[0].tap,3);
  assert.equal(p.scene().caps[0].code,'KeyD');
  p.release();p.showLetter('KeyD');
  assert.equal(p.strokes.length,0);
  assert.deepEqual(p.scene().actors,Actions.idle(RABBIT,p.t).actors);
  p.tap(undefined,true);p.release();p.showLetter('KeyI');
  assert.ok(!p.scene().caps.some(c=>c.code==='KeyI'));
  p.tap('KeyA');p.move(.5,.5);
  const moving=p.scene();
  p.release();p.showLetter('KeyA');
  assert.deepEqual(p.scene(),moving);
  p.advance(2);
  assert.deepEqual(p.scene().actors,Actions.idle(RABBIT,p.t).actors);
});

test('a missing key-up or a held key cannot leave any pet in the typing pose',()=>{
  for(const id of pets.keys()) for(const code of [undefined,'Space','KeyD']) {
    const p=new PetPlayer(id,true);
    for(let n=0;n<5;n++) {p.tap(code);p.advance(.03);}
    p.advance(.069);
    assert.ok(p.scene().actors[0].tap);
    p.advance(.001);
    assert.equal(p.strokes.length,0);
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
    assert.equal(p.scene().key,undefined);
    p.advance(1);
    p.release();
    assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
    assert.deepEqual(p.scene().caps,[]);
  }
});

test('pointer tracking, pause, keyboard taps and the last pending switch',()=>{
  const p=new PetPlayer(1,true);
  p.move(-1,1);
  const pose=p.scene(); p.advance(4);
  assert.deepEqual(p.scene().mouse,pose.mouse);
  assert.notDeepEqual(p.scene().actors,pose.actors);
  p.toggle();const frozen=p.scene();p.move(1,-1,true);p.tap();p.advance(.8);
  assert.deepEqual(p.scene(),frozen);
  p.toggle();p.tap();p.advance(.045);const right=p.scene();p.advance(.18);p.tap();p.advance(.045);const left=p.scene();
  assert.equal(right.actors[0].tap,8);
  assert.equal(left.actors[0].tap,3);
  assert.equal(right.actors[0].frame,left.actors[0].frame);
  assert.deepEqual(right.mouse,pose.mouse);
  assert.equal(right.key,undefined);
  p.choose(2);p.choose(0);p.choose(RABBIT);p.advance(LENGTH);
  assert.equal(p.swap.from,2);assert.equal(p.swap.to,RABBIT);p.advance(LENGTH);
  assert.equal(p.current,RABBIT);assert.equal(p.pending,null);
});

test('a single tap leaves the original face, outline and free paw untouched in every drawing',()=>{
  const c=createCanvas(768,432).getContext('2d');
  function pixels(actor,x,y,w,h) {
    c.clearRect(0,0,768,432);
    PetScene.cel(c,bank,actor);
    return Buffer.from(c.getImageData(x,y,w,h).data);
  }
  for(const id of pets.keys()) for(const right of [false,true]) {
    const stroke={time:0,right,code:'KeyD'};
    for(const t of [.035,.09,.12,.18,.26,.30,.6]) {
      const idle=Actions.idle(id,t).actors[0],active=Actions.typing(id,t,[stroke]).actors[0];
      assert.equal(active.sheet,idle.sheet);
      assert.equal(active.frame,idle.frame);
      assert.ok(pixels(idle,220,8,345,222).equals(pixels(active,220,8,345,222)),'face changed');
      const free=right?338:390;
      assert.ok(pixels(idle,free,256,40,80).equals(pixels(active,free,256,40,80)),'free paw changed');
      const rest=pixels(idle,310,239,154,110);
      const landed=t>=Paws.contact;
      assert.equal(rest.equals(pixels(active,310,239,154,110)),landed);
    }
  }
});

test('live letter keycaps are short-lived and disappear on pause, pointer, swap or opt-out',()=>{
  const p=new PetPlayer(RABBIT,true);
  for(const code of ['KeyD','KeyI']) {p.tap(code);p.advance(.06);}
  assert.equal(p.scene().key,'KeyI');
  assert.deepEqual(p.scene().caps.map(c=>c.code),['KeyD','KeyI']);
  p.tap('KeyA');p.advance(.1);assert.equal(p.scene().caps.length,2);
  p.clearLetters();assert.equal(p.scene().caps.length,0);
  for(const code of ['Digit3','ControlLeft','KeyXtext','invalid',null]) {
    p.tap(code);p.advance(.1);assert.equal(p.scene().caps.length,0);
  }
  p.tap('KeyD');p.advance(.1);p.toggle();assert.equal(p.scene().caps.length,0);p.toggle();
  p.tap('KeyD');p.advance(.54);assert.equal(p.scene().caps.length,0);p.advance(.08);
  assert.equal(p.strokes.length,0);
  p.tap('KeyD');p.move(.5,.5);assert.equal(p.strokes.length,0);
  p.tap('KeyD');p.choose(0);assert.equal(p.strokes.length,0);
});

test('rapid taps join the moving wrist without a discontinuity or a second lift',()=>{
  for(const interval of [.056,.063,.074,.08,.095,.105,.119,.165]) for(const alternate of [true,false]) {
    const strokes=Array.from({length:14},(_,i)=>({time:i*interval,right:alternate && i%2===0}));
    let last=[0,0];
    for(let i=0;i<=2600;i++) {
      const t=i/1000;
      const pose=Paws.frame(t,strokes);
      const next=[pose%4,Math.floor(pose/4)];
      assert.ok(Number.isInteger(pose)&&pose>=0&&pose<12);
      for(const side of [0,1]) {
        assert.ok(Math.abs(next[side]-last[side])<=1,'jump at '+interval+'s, '+i+'ms');
      }
      last=next;
    }
    assert.deepEqual(last,[0,0]);
  }
  const p=new PetPlayer(RABBIT,true);
  p.tap();p.advance(.045);assert.equal(p.scene().actors[0].tap,8);
  p.advance(3);p.tap();p.advance(.045);assert.equal(p.scene().actors[0].tap,3);
});

test('seedance taps use the five approved low poses and highlight the key immediately',()=>{
  for(const id of pets.keys()) {
    assert.equal(PetAtlas[Paws.sheet(id)].length,12);
    const p=new PetPlayer(id,true);
    for(const [code,sequence] of [['KeyD',[1,2,3,2,1]],['KeyI',[4,8,8,8,4]]]) {
      p.tap(code);
      for(const frame of sequence) {
        const scene=p.scene();
        assert.equal(scene.actors[0].tap,frame);
        assert.equal(scene.key,code);
        p.advance(.02);
      }
      assert.equal(p.scene().key,undefined);
      assert.deepEqual(p.scene().actors,Actions.idle(id,p.t).actors);
      p.advance(.5);
    }
  }
});

test('overlapping strokes keep a separate clock on each side and stop cleanly',()=>{
  const p=new PetPlayer(RABBIT,true);
  p.tap('KeyD');p.advance(.06);p.tap('KeyI');
  assert.equal(p.scene().actors[0].tap,6);
  p.advance(.04);
  assert.equal(p.scene().actors[0].tap,8);
  assert.equal(p.scene().key,'KeyI');
  p.advance(.06);
  assert.deepEqual(p.scene().actors,Actions.idle(RABBIT,p.t).actors);
  assert.equal(p.scene().key,undefined);
  p.advance(1);
  assert.deepEqual(p.scene().actors,Actions.idle(RABBIT,p.t).actors);
});

test('scrubbing and replay are deterministic; each scene renders',()=>{
  const p=new PetPlayer();
  const c=createCanvas(768,432).getContext('2d');
  for (const mode of ['enter','walk','leave','typing','mouse','idle']) {
    p.play(mode); p.seek(.42); const a=p.scene();
    p.seek(.85);p.seek(.42);assert.deepEqual(p.scene(),a);
    PetScene.draw(c,bank,a);
    p.reset();assert.equal(p.t,0);assert.equal(p.paused,false);
  }
  p.play('leave');p.advance(10);assert.equal(p.finished,true);
  p.toggle();assert.equal(p.t,0);assert.equal(p.paused,false);
});

test('mouse-wheel and accent keycaps share the peach swatch',()=>{
  const ctx=createCanvas(80,80).getContext('2d');
  Desk.mouse(ctx,40,40,false);
  const wheel='#'+Buffer.from(ctx.getImageData(39,43,1,1).data).toString('hex').slice(0,6);
  assert.equal(wheel,'#febeaf');
  for(const key of ['Escape','Enter','ArrowUp']) assert.equal(Desk.keys[key].color,wheel);
});
