'use strict';
// Offline edit of the six white Pomeranian takes. Pack reads just the
// finished transparent sheets, so it never needs credentials or videos.
const sharp=require('sharp');
const {frameFile,meta}=require('./take-key.cjs');
const {outline}=require('./ink.cjs');
const {grid,save}=require('./take-cels.cjs');
const {saveStrips}=require('./tap-atlas.cjs');

const width=448,height=384,columns=6,top=264;
const info={width,height,channels:4};
const pen=[57,28,18];
const sequence=(start,count,step)=>Array.from({length:count},(_,i)=>start+i*step);
// The beginning of the entrance and the end of the departure are clipped.
// Keep every original drawing in the glide past the ear flick, and expose
// the quieter holds and waves on twos. Never reflect the cloud hair clip.
const cuts={
  idle:sequence(0,48,2),
  walk:sequence(23,48,1),
  greet:sequence(0,48,2),
  exit:sequence(0,44,2),
  hover:[45,46,47,48,50,8,9,10,11,12,13,14,15,62,63,64,65,66,67,68,69,70,71,44]
};
const sheet=kind=>kind+'_pomeranian';
async function register(){
  return Promise.all(Object.entries(cuts).map(async ([kind,indices])=>{
    const name=sheet(kind),dimensions=await sharp('assets/frames/'+name+'.png').metadata();
    if(dimensions.width!==(width+6)*columns || dimensions.height!==(height+6)*Math.ceil(indices.length/columns))
      throw Error('Incorrect Pomeranian atlas size: '+name);
    return [name,grid(indices.length,columns,width,height)];
  }));
}

function finish(data){
  for(let k=0;k<data.length;k+=4){
    const r=data[k],g=data[k+1],b=data[k+2];
    if(data[k+3]<6){data.writeUInt32LE(0,k);continue;}
    if(data[k+3]<240 || g-r>8 && g-b>8 || r<85 && g<54 && b<48)data.set(pen,k);
    else if(r>225 && g>226 && b>225 && Math.max(r,g,b)-Math.min(r,g,b)<16)
      data.writeUInt32LE(0xffffffff,k);
  }
  outline({...info,data},.5,pen,2.45);
  return {info,data};
}

async function square(key,index){
  // Common registration on all four square plates. The chin, ears and
  // breathing motion are free to move without shifting the contact line.
  const bottom=key==='pomeranian'?847:846;
  const pixels=await sharp(frameFile(key,index))
    .extract({left:32,top:bottom-height*2,width:2*width,height:2*height})
    .resize(width,height).ensureAlpha().raw().toBuffer();
  return finish(pixels);
}

async function travel(key,index,source){
  const [x,y,r,b]=source.bounds[index];
  if(x===0 || r===source.width || y===0 || b===source.height)
    throw Error('Clipped glide: '+key+' '+index);
  // One scale per take, never fit an individual silhouette into a box.
  // Recover translation at playback, including the offstage portions.
  const scale=key==='pomeranian-slide' ? .69 : .675;
  const high=Math.round(height/scale);
  const pad=10;
  const pixels=await sharp(frameFile(key,index))
    .extract({left:x-pad,top:b-high,width:r-x+2*pad,height:high})
    .resize(Math.round((r-x+2*pad)*scale),height,{fit:'fill'})
    .ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const data=Buffer.alloc(width*height*4);
  const offset=Math.round((width-pixels.info.width)/2);
  if(offset<0 || y<=b-high)throw Error('Glide would clip at '+index);
  for(let j=0;j<height;j++){
    const a=j*pixels.info.width*4;
    pixels.data.copy(data,(j*width+offset)*4,a,a+pixels.info.width*4);
  }
  return finish(data);
}

// The raw mouse take swaps paws near the end and paints a trail between
// arcs. Splice two clear arcs. Transfer only the moving paw to the mouse
// side of a stationary pose so the barrette and planted paw stay put.
async function mouse(index,plate){
  const image=await sharp(frameFile('pomeranian-mouse',index)).ensureAlpha().raw().toBuffer();
  const hand=Buffer.alloc(960*960);
  let left=960,right=0,low=0,high=960;
  for(let y=505;y<=800;y++)for(let x=483;x<=786;x++){
    const at=y*960+x,green=image[at*4+1];
    const reference=plate.original[at*4+1];
    if(reference<212 || green>224)continue;
    // A short ramp recovers the lightened edge of the fast-moving toes.
    const alpha=Math.min(1,Math.max(0,(reference-green-54)/48));
    hand[at]=Math.round(255*alpha);
    if(alpha>.5){
      left=Math.min(left,x);right=Math.max(right,x);
      high=Math.min(high,y);low=Math.max(low,y);
    }
  }
  if(right-left>200 || low-high>165 || right-left<70)throw Error('Bad paw matte '+index);
  const data=Buffer.from(plate.cel.data);
  // Keep a little clear space below the paw, even at its lowest point.
  const dx=Math.round(((left+right)/2-635)*.32-20);
  const dy=Math.round((668-(low+high)/2)*.4-47);
  for(let y=high-2;y<=low+2;y+=2)for(let x=left-2;x<=right+2;x+=2){
    const k=y*960+x,a=(hand[k]+hand[k+1]+hand[k+960]+hand[k+961])/1020;
    if(!a)continue;
    // Reject single compression flecks detached from the outline.
    if(!hand[k-960]&&!hand[k+1920]&&!hand[k-1]&&!hand[k+2])continue;
    const u=Math.round((927-x+dx)/2),v=Math.round((y-78+dy)/2);
    if(v>=height-52)throw Error('Hover crossed the seated hem at '+index);
    const j=(v*width+u)*4;
    for(let q=0;q<3;q++)data[j+q]=Math.round(data[j+q]*(1-a)+pen[q]*a);
  }
  return {info,data};
}

async function typing(){
  const [still,...lifts]=await Promise.all([0,39,40,52,9,75].map(i=>square('pomeranian',i)));
  const rest=still.data.subarray(top*width*4);
  await saveStrips('pomeranian',width,height-top,(left,right)=>{
    const pixels=Buffer.from(rest);
    for(const [lift,x] of [[left,157],[right&&right+3,width/2]]){
      if(!lift)continue;
      const arm=lifts[lift-1].data;
      for(let y=top;y<height;y++){
        const start=4*(y*width+x);
        arm.copy(pixels,start-4*top*width,start,start+4*67);
      }
    }
    return pixels;
  });
  return still.data;
}

// Register the last part of the breathing outline to the typing plate.
// Both takes meet on an unbroken white patch above the front paws.
function seat(data,still){
  const start=top-40;
  function edge(buf,y,d){
    let x=d>0?0:width-1;
    const alpha=x=>buf[4*(y*width+x)+3];
    while(alpha(x)<128)x+=d;
    return x-d*(alpha(x)-127.5)/(alpha(x)-alpha(x-d));
  }
  for(let y=start;y<top;y++){
    const t=(y-start)/(top-start),weight=t*t*(3-2*t);
    for(const d of [1,-1]){
      const x0=edge(data,y,d);
      const dx=(edge(still,y,d)-x0)*weight;
      const row=data.subarray(y*width*4,(y+1)*width*4);
      const copy=Buffer.from(row);
      for(let x=Math.floor(x0)-12;x<=x0+12;x++){
        const u=x-dx,a=Math.floor(u),f=u-a;
        for(let q=0;q<4;q++)
          row[4*x+q]=Math.round((1-f)*copy[4*a+q]+f*copy[4*(a+1)+q]);
      }
    }
  }
  still.copy(data,4*width*top,4*width*top);
}

async function master(selected){
  const rest=!selected.length||selected.includes('idle')||selected.includes('tap')?await typing():null;
  const plate={cel:await square('pomeranian-mouse',0),
    original:await sharp(frameFile('pomeranian-mouse',0)).ensureAlpha().raw().toBuffer()};
  for(const [kind,indices] of Object.entries(cuts)){
    if(selected.length&&!selected.includes(kind))continue;
    const key='pomeranian-'+(kind==='walk'?'slide':kind);
    const frames=[],source=kind==='walk'||kind==='exit'?meta(key):null;
    for(const index of indices){
      const cel=source?await travel(key,index,source)
        :kind==='hover'?await mouse(index,plate):await square(key,index);
      if(kind==='idle')seat(cel.data,rest);
      frames.push(cel);
    }
    await save(sheet(kind),columns,frames);
    console.log(sheet(kind),frames.length);
  }
}
if(require.main===module)master(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={register};
