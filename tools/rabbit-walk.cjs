'use strict';

// Clean-up pass for the 31 walk exposures. Coordinates follow the 834x1112
// studio take (frame 10). The eye, zipper and ear tips provide registration
// for the ink layers. The two feet are taken from each actual exposure.
const {createCanvas}=require('@napi-rs/canvas');
require('../src/choreography.js');
const {LINE,pets,RABBIT}=Choreography;
const brown='#43100c',peach='#febeae',red='#ca1c33',lining='#ffeabd',gold='#ffcb50';

function registration(data,w,bounds) {
  function center(x0,y0,x1,y1,accept) {
    let sx=0,sy=0,n=0;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
      const i=(y*w+x)*4;
      if(data[i+3]<128 || !accept(data[i],data[i+1],data[i+2]))continue;
      sx+=x;sy+=y;n++;
    }
    if(!n)throw Error('Missing rabbit walk landmark');
    return [sx/n,sy/n];
  }
  const [eyeX,eyeY]=center(367,427,496,513,r=>r<127);
  const [zipX,zipY]=center(493,631,570,728,(r,g,b)=>r>175 && g>128 && b<92);
  let tip=600;
  for(let y=50;y<148;y++)for(let x=360;x<tip;x++)if(data[(y*w+x)*4+3]>=128)tip=x;
  if(tip===600)throw Error('Missing upright ear in walk exposure');
  const hx=eyeX-434.1,hy=eyeY-463.3;
  return {hx,hy,bx:zipX-534.4,by:zipY-677.9,
    tilt:tip-420-hx,rise:bounds[1]-67-hy,swing:bounds[0]-126-hx};
}

// Resolve the compressed pink pixels and pale toe flecks onto the same
// two swatches. Preserve fractional ink coverage and the original matte.
function feet(c,data,w,crop,by) {
  const y0=Math.round(872+by);
  const legs=c.createImageData(crop.width,crop.top+crop.height-y0);
  const forward=data[((y0+20)*w+330)*4+3]>127;
  for(let y=y0,k=0;y<crop.top+crop.height;y++)for(let x=crop.left;x<crop.left+crop.width;x++,k+=4) {
    const j=4*(y*w+x);
    if(!data[j+3] || (y<y0+14 && x<(forward?299:338)) || (y<y0+9 && x>548))continue;
    const f=Math.max(0,Math.min(1,(data[j]+data[j+1]-115)/245));
    legs.data[k]=67+187*f;
    legs.data[k+1]=16+174*f;
    legs.data[k+2]=12+162*f;
    legs.data[k+3]=data[j+3];
  }
  c.putImageData(legs,0,y0-crop.top);
}

function walkCel({data,info},crop,bounds) {
  if(info.width!==834 || info.height!==1112 || info.channels!==4)throw Error('Unexpected rabbit walk take');
  const {hx,hy,bx,by,tilt:tx,rise:ty,swing:s}=registration(data,info.width,bounds);
  const canvas=createCanvas(crop.width,crop.height),c=canvas.getContext('2d');
  feet(c,data,info.width,crop,by);
  c.translate(-crop.left,-crop.top);
  const pen=LINE*crop.height/pets[RABBIT].walk;
  c.strokeStyle=brown;c.lineJoin=c.lineCap='round';
  function line(weight,...points) {
    c.beginPath();c.moveTo(...points[0]);
    for(const p of points.slice(1)) {
      if(p.length===2)c.lineTo(...p);
      else if(p.length===4)c.quadraticCurveTo(...p);
      else c.bezierCurveTo(...p);
    }
    c.lineWidth=weight*pen;
  }
  function stroke(...p) {line(...p);c.stroke();}
  function cel(color,weight,...p) {
    line(weight,...p);c.closePath();c.fillStyle=color;c.fill();if(weight)c.stroke();
  }

  // Tail, hem, padded jacket and the sleeve folded behind the back.
  c.save();c.translate(bx,by);
  cel(peach,1,[342,809],[326,792,290,791,282,809],[254,819,256,853,279,861],
    [282,880,313,891,341,868],[363,848,358,826,342,809]);
  cel(red,1,[316,684],[279,715,264,768,303,795],[317,806,324,818,325,828],
    [321,846,328,859,338,865],[347,888,369,893,396,891],
    [445,887,489,883,526,887],[548,888,562,874,567,857],
    [591,839,591,802,578,782],[593,762,582,733,565,713],
    [569,697,565,681,555,670],[497,633,369,641,316,684]);
  stroke(.65,[417,728],[464,701,510,705,543,723]);
  stroke(.65,[458,786],[500,771,544,777,575,785]);
  stroke(.72,[331,843],[366,883,451,840,567,857]);
  cel(red,.74,[429,775],[450,781],[432,837],[409,831]);
  // Back of the hood. The cream edge tucks underneath the chin.
  cel(red,1,[298,618],[273,641,270,679,310,698],[330,707,352,695,371,683],
    [420,648,487,644,525,661],[554,653,560,670,558,682],
    [580,661,570,629,553,609],[461,597,362,583,298,618]);
  cel(lining,.82,[326,583],[302,593,277,624,311,635],
    [349,653,455,598,527,655],[544,637,553,634,565,631],
    [564,598,544,590,522,588]);
  cel(red,.96,[311,791],[282,760,310,705,364,676],
    [386,660,401,653,416,655],[439,660,452,697,427,735],
    [402,774,339,820,311,791]);
  stroke(.58,[329,702],[356,697,391,728,394,773]);
  stroke(.58,[369,674],[394,672,422,694,433,724]);
  cel(lining,.67,[531,695],[547,742,563,800,542,855],[555,856],
    [573,799,562,745,542,694]);
  cel(gold,.68,[519,651],[527,646,535,649,536,664],[523,668]);
  cel(gold,.72,[517,669],[539,664],[552,693],[525,699]);
  c.restore();

  // The cheek, forehead and both ears share one unbroken outer contour.
  c.save();c.translate(hx,hy);
  cel(peach,1,[444,299],[454,298,466,298,476,301],
    [482,240,473+tx*.5,189,439+tx,150+ty],
    [406+tx,111+ty,425+tx,70+ty,469+tx,71+ty],
    [519+tx,71+ty,590+tx*.65,124,602+tx*.52,187],
    [614+tx*.32,240,588,301,548,330],
    [588,357,614,397,623,448],[628,472,637,482,653,482],
    [654,497,642,511,631,515],[642,515,648,518],
    [626,561,583,591,542,604],[531,615,531,634,527,649],
    [497,614,461,598,408,598],[335,594,277,556,260,521],
    [277,517],[263,512,252,501,250,489],[278,484,286,448,295,425],
    [252,480,191+s,522,145+s,484],[108+s,454,146+s,376,221+s*.5,316],
    [283,266,385,234,444,299]);
  stroke(.68,[529,322],[538,325,549,331,557,337]);
  stroke(.78,[449+tx,116+ty],[458+tx,114+ty,466+tx,119+ty]);
  stroke(.78,[455+tx,132+ty],[464+tx,132+ty,471+tx,137+ty]);
  // A single solid red ear lining. Leave a clean pink fold at the root.
  cel(red,0,[144+s,482],[155+s,435,200+s,429,238+s*.5,408],
    [302,376,316,315,384,309],[340,332,341,346,319,374],
    [354,350,367,345],[330,387,306,416,295,429],
    [247,487,185+s,520,144+s,482]);
  stroke(.84,[144+s,483],[154+s,439,197+s,428,238+s*.5,408],
    [307,373,320,307,394,308]);
  stroke(.91,[144+s,483],[184+s,522,254,482,295,427],[333,380,355,354,373,338]);

  // Single right-eye marking, level gaze, restrained mouth and three clean
  // whiskers on each cheek. No video pixels are mixed into these flat fills.
  c.beginPath();c.ellipse(426,454,62,65,0,0,2*Math.PI);c.fillStyle='#fce2d3';c.fill();
  stroke(1,[427,385],[443,384,464,392]);
  stroke(1,[543,391],[557,379,569,386]);
  cel(brown,0,[398,446],[395,511,475,513,473,446]);
  cel(brown,0,[546,442],[546,507,605,507,599,442]);
  stroke(1,[380,446],[480,446]);stroke(1,[540,442],[602,442]);
  cel('#e96475',.42,[518,500],[532,492,547,500],[546,506,533,515],[523,508,518,500]);
  stroke(.68,[511,533],[525,535,533,515],[539,534,551,534]);
  stroke(.55,[405,519],[315,509,242,568]);
  stroke(.55,[405,532],[324,540,274,599]);
  stroke(.55,[409,544],[350,564,310,609]);
  stroke(.55,[619,518],[645,518,668,532]);
  stroke(.55,[617,532],[647,540,662,559]);
  stroke(.55,[611,542],[633,552,644,580]);
  c.restore();
  return Buffer.from(c.getImageData(0,0,crop.width,crop.height).data);
}

module.exports={walkCel};
