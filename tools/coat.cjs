'use strict';

// A single fur marking attached to the character's anatomical right eye.
// [right eye x,y; radius x,y; left eye x,y]. No flipped rabbit cels.
// The near eye changes on the turn, so "the larger eye" isn't a safe anchor.
const landmarks = {
  stroll:[[134,172,28,29,201,169],[134,172,28,29,201,169],
    [134,172,28,29,201,169],[135,172,28,29,202,169],
    [134,173,28,29,201,170],[134,174,28,29,201,171],
    [135,174,28,29,202,171],[136,173,28,29,203,170]],
  manners:[[134,172,28,29,202,169],[133,177,28,29,203,172],
    [133,169,28,29,202,159],[132,170,28,29,202,160],
    [133,174,28,29,201,164],[115,190,28,29,188,194],
    [128,169,28,29,198,156],[118,193,28,29,202,191]],
  turn:[[114,196,27,29,195,195],[114,196,27,29,194,195],
    [106,167,26,28,182,168],[106,167,26,28,183,168],
    [89,207,20,26,161,201],[75,151,18,26,148,158],
    [129,163,27,29,197,154],[193,158,18,25]],
  work:[[122,194,29,32,198,195],[122,194,29,32,198,195],
    [122,194,29,32,198,195],[122,194,29,32,198,195],
    [108,220,26,31,177,206],[110,224,26,31,176,210],
    [112,226,25,30,187,208],[116,194,28,30,203,194]],
  rabbit:[[264,456,64,70,454,455],[262,460,65,70,440,461]]
};
const clamp = x => Math.max(0,Math.min(1,x));
function sample(c,x,y) {
  const pixels=c.getImageData(x-3,y-3,7,7).data;
  return [0,1,2].map(channel=> {
    let sum=0;
    for(let i=channel;i<pixels.length;i+=4) sum+=pixels[i];
    return Math.round(sum/49);
  });
}
function bindCoat(cel,sheet,frame,patch) {
  if (!landmarks[sheet]) return;
  const [x,y,rx,ry,u,v]=landmarks[sheet][frame];
  const {width,height,data}=cel;
  // Separate the original ink from the two fur materials. Match the local
  // peach to the forehead, with the ivory sampled from the corrected model.
  const tones=[[],[],[]];
  const forehead=u===undefined ? x-2*rx : x;
  for(let i=Math.max(0,y-ry-15);i<y-ry-5;i++) {
    for(let j=forehead;j<Math.min(forehead+rx,width);j++) {
      const p=4*(i*width+j);
      if(data[p+3]<240 || data[p]<241 || data[p+1]>202 || data[p+1]<151) continue;
      tones.forEach((a,k)=>a.push(data[p+k]));
    }
  }
  const peach=tones.map((a,k)=>a.sort((a,b)=>a-b)[a.length>>1] ?? [254,183,172][k]);
  function eye(cx,cy,marked) {
    const radiusX=marked ? rx : Math.max(rx,ry*.92);
    const outer=sheet==='rabbit'?1.32:1.43;
    for(let i=Math.max(0,Math.floor(cy-ry*outer));i<Math.min(height,cy+ry*outer);i++) {
      for(let j=Math.max(0,Math.floor(cx-radiusX*outer));j<Math.min(width,cx+radiusX*outer);j++) {
        const d=Math.hypot((j-cx)/radiusX,(i-cy)/ry);
        if(d>=outer) continue;
        const p=4*(i*width+j);
        if (data[p+3]<200 || data[p+1]<data[p]*.56) continue;
        const material=clamp((outer-d)*6)*clamp((data[p+1]-96)/59);
        const ivory=marked ? clamp((1-d)*Math.min(rx,ry)+.5) : 0;
        for(let k=0;k<3;k++) {
          const pigment=peach[k]+ivory*(patch[k]-peach[k]);
          data[p+k]+=material*(pigment-data[p+k]);
        }
      }
    }
  }
  eye(x,y,true);
  if(u!==undefined) eye(u,v,false);
}
module.exports={landmarks,bindCoat,sample};
