'use strict';
// Extract actual lifts, not the high paw-waving holds. The five keys in each
// source are the three screen-left lifts followed by two screen-right lifts.
// All coordinates on this sheet are in the corresponding seated drawing.
const sharp=require('sharp');
const {dogs}=require('./dog-art.cjs');
const {grade,seatedDrawing,matchOutline}=require('./take-cels.cjs');
const setups = {
  collie:  {mid:172, height:166, radius:86, frames:[8,63,9,39,77]},
  shepherd:{mid:214, height:180, radius:119, frames:[96,26,10,36,37]},
  // The high left lift crosses the usual feather zone. Include the entire
  // outline here so it doesn't fade into the stationary white foot.
  westie:  {mid:162, height:145, radius:88, reach:{6:102}, frames:[4,5,6,27,28]}
};
const sheet=id=>'assets/sheets/tap_'+id+'.png';
async function seat([left,top,width,height]){
  return sharp('assets/frames/sit.png').extract({left,top,width,height}).ensureAlpha().raw().toBuffer();
}
function register(orig,src,w,h,mid,right) {
  // Survey the stationary ankle and both sides of the body, excluding
  // the moving wrist. Correct sub-cell camera drift before taking the half.
  let score=Infinity,best=0;
  for(let dx=-9;dx<=9;dx++){
    let total=0;
    for(let y=h-132;y<h-4;y+=2)for(let x=12;x<w-12;x+=2){
      const side=(x-mid)*(right?1:-1);
      if(side>0&&side<115)continue;
      const k=(y*w+x)*4;
      total+=Math.abs(orig[k+3]-src[k+4*dx+3])+Math.abs(orig[k+1]-src[k+4*dx+1]);
    }
    if(total<score){score=total;best=dx;}
  }
  return best;
}
function extract(id,src,base,w,h,right,frame) {
  const {mid,height,reach,radius:normal}=setups[id],offset=register(base,src,w,h,mid,right);
  const radius=reach?.[frame]??normal;
  const out=Buffer.from(base.subarray((h-height)*w*4));
  for(let y=0;y<height;y++)for(let i=0;i<radius;i++){
    const x=right?mid+i:mid-i-1,dst=(y*w+x)*4;
    const k=((h-height+y)*w+x+offset)*4;
    // Preserve the far hip, the raised pads and the shoulder silhouette.
    const edge=Math.min((y-4)/14,(radius-i)/9);
    if(edge<=0)continue;
    const blend=Math.min(1,edge);
    for(let j=0;j<4;j++)out[dst+j]=Math.round(out[dst+j]*(1-blend)+blend*src[k+j]);
  }
  return out;
}
async function master(){
  const {meta,frameFile}=require('./take-key.cjs');
  for(const dog of dogs){
    const {id}=dog,{frames,height}=setups[id],parts=[];
    const {data:base,info:{width:w,height:h}}=await seatedDrawing(dog);
    const [left,top,x1,y1]=meta(id).bounds[0];
    for(const [index,frame] of frames.entries()){
      const src=await sharp(frameFile(id,frame)).extract({left,top,width:x1-left,height:y1-top})
        .resize(w,h,{fit:'fill'}).ensureAlpha().raw().toBuffer();
      grade(src,id);
      parts.push(extract(id,src,base,w,h,index>=3,frame));
    }
    const raw={width:w,height:height*frames.length,channels:4};
    await sharp(Buffer.concat(parts),{raw}).png({compressionLevel:9}).toFile(sheet(id));
  }
}
async function dogStrips(rects,saveStrips){
  for(const [j,{id}] of dogs.entries()){
    const {mid,height}=setups[id],rect=rects[j],w=rect[2],h=rect[3];
    const size=w*height*4,row=w*4;
    const rest=(await seat(rect)).subarray((h-height)*row);
    const poses=await sharp(sheet(id)).ensureAlpha().raw().toBuffer();
    if(poses.length!==size*5)throw Error('Unexpected source size for '+id);
    // The strip starts inside the chest. Leave its top open and match the
    // original five single lifts once, before pairing the left and right.
    for(let i=0;i<5;i++){
      const data=poses.subarray(i*size,(i+1)*size);
      matchOutline({data,info:{width:w,height}},id,'tap');
    }
    await saveStrips(id,w,height,(l,r)=>{
      const out=Buffer.from(rest);
      for(let y=0;y<height;y++){
        const from=y*row,split=from+4*mid,end=from+row;
        if(l)poses.copy(out,from,(l-1)*size+from,(l-1)*size+split);
        if(r)poses.copy(out,split,(r+2)*size+split,(r+2)*size+end);
      }
      // Solo exposures each include a few pixels of the opposite, planted
      // paw. Only the overlap between two lifts needs the belly behind it.
      if(l && r && id!=='shepherd'){
        const collie=id==='collie',radius=collie?5:4;
        const fur=collie?[53,57,66,255]:[255,255,255,255];
        for(let y=height-(collie?137:67);y<height;y++){
          for(let x=mid-radius;x<mid+radius;x++){
            const k=4*(y*w+x);
            if(y<height-(collie?28:26))out.set(fur,k);
            else if(y>=height-(collie?22:18))out.writeUInt32LE(0,k);
          }
        }
      }
      return out;
    });
  }
}
if(require.main===module)master().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={dogStrips};
