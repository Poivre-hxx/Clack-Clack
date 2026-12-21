'use strict';
// Optional offline mastering from the downloaded takes. The packed clips are
// themselves source assets for "npm run pack": no account or video required.
const sharp = require('sharp');
const {dogs,image} = require('./dog-art.cjs');
const {ink:normalizeInk,outline,whitePaws}=require('./ink.cjs');

// [first frame, exclusive end, unscaled crop left, top, right, ground, output height].
// Pick a single motion cycle, matching the two poses *and* their velocity.
// In particular, omit the extra contour drawn on the Westie's second orbit.
const walks = {
  collie:[31,55,152,40,934,760,384],
  shepherd:[35,58,121,35,962,754,414],
  westie:[20,36,178,32,914,764,336],
  rabbit:[10,41,93,52,698,1000,472]
};
const orbits = {
  collie:[41,66,186,118,686,984,444],
  shepherd:[27,58,136,232,721,988,466],
  westie:[17,31,169,188,709,958,380],
  // Each fourth exposure in this take repeats the previous one.
  rabbit:[67,94,70,128,742,993,556]
};
function exposures(clip) {
  const [start,end]=clip;
  return Array.from({length:end-start},(_,i)=>start+i)
    .filter(i=>clip!==orbits.rabbit || i%4!==2);
}
const palettes={
  collie:['211c21','353942','f4f6f9','f2b8b5','69b84e','b4e88b','ffffff'],
  shepherd:['3c2115','f6c582','89725d','f7b59e','e1ab35','ffe07c','ca9364','b2c650','ffffff'],
  westie:['3c1c10','ffffff','f7c1b2'],
  rabbit:['43100c','febeae','fce2d3','ca1c33','ffeabd','ffcb50','d95565']
};
// Measured before normalization, in stage pixels. Register the exterior at
// the scale used by the player, including the differently sized walk cycles.
function matchOutline({data,info},id,kind) {
  const pet=Choreography.pets.find(p=>p.id===id);
  const scale=kind==='walk'?pet.walk/info.height:kind==='hover'?pet.height/info.height:.5;
  const source={collie:2,shepherd:3,westie:4.1};
  const cel={...info,data};
  if(id==='westie')whitePaws(cel,scale,kind==='tap');
  outline(cel,scale,Buffer.from(palettes[id][0],'hex'),source[id],kind==='tap');
}
// Source ramps are the photographed cel colours in the compressed video.
// Snap interiors to their swatches and retain fractional coverage at the ink.
const targets={
  collie:['221a1e','343a40','eef1f3','eab7ae','73b557','abde8a','ffffff'],
  shepherd:['392314','eabf86','81705f','efb49a','d6a338','f6db79','c28f66','b6c14f','ffffff'],
  westie:['391e14','f7f9f9','f1bdb0'],
  rabbit:['421315','eaadab','f3d7ca','b21a33','f2deab','e8b748','d95565'],
  reference:['4c0804','fdb9aa','fde3d1','ce172d','fde5b6','f3ab00','f76f7b']
};
const tables={};
function grade(data,id,source=id){
  const p=tables[source]??=targets[source].map((s,i)=>[Buffer.from(s,'hex'),Buffer.from(palettes[id][i],'hex')]);
  for(let k=0;k<data.length;k+=4){
    if(data[k+3]<4){data.writeUInt32LE(0,k);continue;}
    const r=data[k],g=data[k+1],b=data[k+2];
    let best=2500,which=-1;
    for(let i=0;i<p.length;i++){
      const rgb=p[i][0],err=(r-rgb[0])**2+(g-rgb[1])**2+(b-rgb[2])**2;
      if(err<best){which=i;best=err;}
    }
    if(which<0)continue;
    const color=p[which][1],a=Math.min(1,(50-Math.sqrt(best))/27);
    for(let j=0;j<3;j++)data[k+j]=Math.round(data[k+j]*(1-a)+color[j]*a);
  }
  return data;
}
const filepath=name=>'assets/frames/'+name+'.png';
function grid(count,cols,w,h) {
  return Array.from({length:count},(_,i)=>[i%cols*(w+6)+3,Math.floor(i/cols)*(h+6)+3,w,h]);
}
async function save(name,cols,frames,quantize=true) {
  const w=Math.max(...frames.map(a=>a.info.width)),h=Math.max(...frames.map(a=>a.info.height));
  const width=cols*(w+6),height=Math.ceil(frames.length/cols)*(h+6);
  const rects=grid(frames.length,cols,w,h);
  const pixels=Buffer.alloc(width*height*4);
  for(const [index,{data,info}] of frames.entries()){
    const [x,y]=rects[index];
    rects[index]=[x,y,info.width,info.height];
    for(let j=0;j<info.height;j++){
      const start=j*info.width*4;
      data.copy(pixels,((y+j)*width+x)*4,start,start+info.width*4);
    }
  }
  await sharp(pixels,{raw:{width,height,channels:4}})
    .png(quantize?{palette:true,colours:160,dither:0,effort:5,compressionLevel:9}:{compressionLevel:9})
    .toFile(filepath(name));
  return [name,rects];
}
function seatedDrawing(dog) {
  return image(dog).resize({height:dog.height*2}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
}
async function dogDrawings(){
  const seats=[],bridge=[];
  for(const [index,dog] of dogs.entries()){
    const seated=await seatedDrawing(dog);
    matchOutline(seated,dog.id,'sit');
    seats.push(seated);
    const src='art/dogs/turn/'+dog.id+'.png';
    const {width,height}=await sharp(src).metadata();
    const split=[795,812,830][index];
    const sizes=[[264,244],[277,256],[221,207]][index];
    for(let side=0;side<2;side++){
      const crop=await sharp(src).extract({left:side?split:0,top:0,width:side?width-split:split,height}).png().toBuffer();
      const cel=await sharp(crop).trim({threshold:30}).resize({height:sizes[side]*2}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
      grade(cel.data,dog.id);
      matchOutline(cel,dog.id,'bridge');
      bridge.push(cel);
    }
  }
  return [await save('sit',3,seats,false),await save('bridge',2,bridge)];
}
const columns=6;
function dims(clip){
  const [,,x,y,r,b,h]=clip;
  return {count:exposures(clip).length,width:Math.round((r-x)*h/(b-y)),height:h};
}
async function register() {
  const entries=[];
  for(const [kind,clips] of Object.entries({walk:walks,hover:orbits})){
    for(const [id,clip] of Object.entries(clips)){
      const name=kind+'_'+id;
      const {width,height,count}=dims(clip);
      const info=await sharp(filepath(name)).metadata();
      if(info.width!==(width+6)*columns||info.height!==(height+6)*Math.ceil(count/columns))
        throw Error('Mismatched studio atlas: '+name);
      entries.push([name,grid(count,columns,width,height)]);
    }
  }
  return entries;
}
// Below the belly there are no green foreground colours. Some video frames
// contain a faint, desaturated trail behind a rapidly moving back leg.
// Isolate it before downsampling, without touching the eyes or the leaf.
function cleanStride(data,width,height,id) {
  const ink=Buffer.from(palettes[id][0],'hex');
  for(let k=4*width*Math.floor(height*.62);k<data.length;k+=4){
    if(!data[k+3]) continue;
    const g=data[k+1],excess=g-Math.max(data[k],data[k+2]);
    if(excess<5)continue;
    if(g>=100 && excess>=8){data.writeUInt32LE(0,k);continue;}
    ink.copy(data,k);
  }
}
async function rabbitWalk(clip) {
  const {walkCel}=require('./rabbit-walk.cjs');
  const {meta,frameFile}=require('./take-key.cjs');
  const {bounds}=meta('rabbit-walk');
  const [,,left,top,right,bottom]=clip,{width,height}=dims(clip);
  const raw={width:right-left,height:bottom-top,channels:4},frames=[];
  for(const i of exposures(clip)) {
    const source=await sharp(frameFile('rabbit-walk',i)).ensureAlpha().raw()
      .toBuffer({resolveWithObject:true});
    const crop={left,top:top+bounds[i][3]-bottom,...raw};
    const pixels=walkCel(source,crop,bounds[i]);
    frames.push(await sharp(pixels,{raw}).resize(width,height,{fit:'fill'})
      .raw().toBuffer({resolveWithObject:true}));
  }
  await save('walk_rabbit',columns,frames);
  console.log('walk_rabbit',frames.length,width,height);
}
async function bake(kind,id,clip) {
  if(clip===walks.rabbit) return rabbitWalk(clip);
  if(clip===orbits.rabbit) return rabbitHover(clip);
  const {meta,frameFile}=require('./take-key.cjs');
  const walking=kind==='walk',key=id+(walking?'-walk':'-mouse'),bounds=meta(key).bounds;
  const [start,end,left,y,x1,bottom]=clip,{width,height}=dims(clip);
  const frames=[];
  for(let i=start;i<end;i++){
    // Pin the supporting toe to the stage but allow the shoulders to bob.
    const floor=walking?bounds[i][3]:bottom;
    const crop={left,top:y+floor-bottom,width:x1-left,height:bottom-y};
    let source=sharp(frameFile(key,i)).extract(crop);
    if(walking) {
      const raw={width:crop.width,height:crop.height,channels:4};
      const pixels=await source.ensureAlpha().raw().toBuffer();
      cleanStride(pixels,raw.width,raw.height,id);
      source=sharp(pixels,{raw});
    }
    const frame=await source.resize(width,height,{fit:'fill'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    grade(frame.data,id);
    if(!walking && frames.length){
      // Only the area swept by the moving foreleg comes from this exposure.
      // The reference plate supplies the face, rump and feet on every frame.
      const still=frames[0].data;
      const [x0,y0,x2,stop]={
        collie:[.25,.60,.78,.895],shepherd:[.28,.60,.765,.91],
        westie:[.21,.60,.756,.885]
      }[id];
      for(let j=0;j<height;j++){
        const row=4*j*width,endRow=row+4*width;
        if(j<height*y0||j>height*stop)still.copy(frame.data,row,row,endRow);
        else {
          const right=row+4*Math.round(width*x2);
          still.copy(frame.data,row,row,row+4*Math.round(width*x0));
          still.copy(frame.data,right,right,endRow);
        }
      }
    }
    frames.push(frame);
  }
  // Finish after registration to avoid using an already inked cel as the
  // source for the stationary part of subsequent frames.
  for(const frame of frames)matchOutline(frame,id,kind);
  const name=kind+'_'+id;
  await save(name,columns,frames);
  console.log(name,frames.length,width,height);
}

// Register the high-resolution drawing to the two shoulder seams and the
// heel in the video. Keep the original ink for everything outside the moving
// sleeve, including the fine whiskers that are lost to video compression.
async function rabbitHover(clip) {
  const {keyFrame,frameFile}=require('./take-key.cjs');
  const plate=await sharp('art/plates/rabbit-mouse.png').resize(826,1090,{fit:'fill'})
    .ensureAlpha().raw().toBuffer();
  keyFrame(plate,826,1090,'rabbit');
  grade(plate,'rabbit','reference');
  const [,,left,top,right,bottom]=clip;
  const raw={width:right-left,height:bottom-top,channels:4};
  const {width,height}=dims(clip);
  const still=await sharp(plate,{raw:{width:826,height:1090,channels:4}})
    .extract({left:left+7,top:top+3,width:raw.width,height:raw.height}).raw().toBuffer();
  const [ink,skin,,coat]=palettes.rabbit.map(s=>Buffer.from(s,'hex'));
  const clamp=t=>Math.max(0,Math.min(1,t));
  const region={left:183,top:729,width:227,height:153};
  const frames=[];
  for(const i of exposures(clip)){
    const patch=await sharp(frameFile('rabbit-mouse',i)).extract(region).ensureAlpha().raw().toBuffer();
    const pixels=Buffer.from(still);
    // Both fills meet a brown outline. Recover coverage from luma, keeping
    // fractional edges while discarding chroma noise inside each flat fill.
    for(let y=0,k=0;y<region.height;y++)for(let x=0;x<region.width;x++,k+=4){
      const j=4*((region.top-top+y)*raw.width+region.left-left+x);
      const r=patch[k],g=patch[k+1],a=patch[k+3];
      const paw=g>43;
      const fill=paw?skin:coat;
      const coverage=a<240 ? 0 : clamp(paw ? (.3*r+.7*g-46)/138 : (r+.65*g-94)/76);
      for(let q=0;q<3;q++) pixels[j+q]=Math.round(ink[q]+(fill[q]-ink[q])*coverage);
      pixels[j+3]=a;
    }
    normalizeInk({...raw,data:pixels},'hover_rabbit',i);
    const frame=await sharp(pixels,{raw}).resize(width,height,{fit:'fill'})
      .raw().toBuffer({resolveWithObject:true});
    // Lanczos can leave a few levels of ringing inside a solid patch.
    // Only snap near-solid pixels. Keep fractional ink and alpha intact.
    const {data}=frame;
    for(let k=0;k<data.length;k+=4){
      if(data[k+3]!==255)continue;
      const fill=data[k+1]>100?skin:coat;
      if(Math.abs(data[k]-fill[0])<=4 && Math.abs(data[k+1]-fill[1])<=4 &&
        Math.abs(data[k+2]-fill[2])<=4)fill.copy(data,k);
    }
    frames.push(frame);
  }
  await save('hover_rabbit',columns,frames);
  console.log('hover_rabbit',frames.length,width,height);
}
async function master(which) {
  for(const [kind,clips] of Object.entries({walk:walks,hover:orbits}))for(const [id,clip] of Object.entries(clips))
    if(!which.length||which.includes(kind+'_'+id))await bake(kind,id,clip);
}
if(require.main===module)master(process.argv.slice(2)).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={grade,cleanStride,register,dogDrawings,seatedDrawing,matchOutline,walks,orbits,grid,save};
