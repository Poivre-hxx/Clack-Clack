'use strict';
// Work in stage pixels, before the different source plates are downsampled.
// Keep the original silhouette, registration and transparent edges.
require('../src/choreography.js');
require('../src/actions.js');
const {pets,LINE,RABBIT}=Choreography;
const pen=[67,16,12];

// The high-res mouse plate also has finer seams than the seated drawing.
// Equalize the two flat fills (coat and fur) before measuring ink coverage,
// so a seam can grow into either fill without spreading any red into the fur.
function matchSeams(cel,scale) {
  const {width:w,height:h,data}=cel;
  const mask=new Float32Array(w*h);
  for(let i=0,k=0;i<mask.length;i++,k+=4) {
    const fill=(data[k]-pen[0])-.32*(data[k+1]-pen[1]);
    if(data[k+3]) mask[i]=Math.max(0,Math.min(1,1-fill/112));
  }
  spread(cel,mask,pen,.34/scale);
}

// The Westie's white-on-white paw contours have the same heavy weight as
// its original exterior. Bring the fur up to them without touching the face.
function whitePaws(cel,scale,strip) {
  const {width:w,height:h,data}=cel;
  const white=new Float32Array(w*h);
  const first=strip?0:Math.floor(h*.55)*w;
  for(let i=first;i<white.length;i++) {
    if(data[i*4+3]>240)white[i]=Math.max(0,(data[i*4]-60)/195);
  }
  spread(cel,white,[255,255,255],.42/scale,first);
}

// Fractional circular expansion of a single flat colour. Sampling the
// coverage rather than RGB keeps diagonals smooth and the palette clean.
function spread({width:w,height:h,data},mask,paint,radius,first=0) {
  const taps=Array.from({length:12},(_,j)=>{
    const a=j*Math.PI/6,dx=radius*Math.cos(a),dy=radius*Math.sin(a);
    const x=Math.floor(dx),y=Math.floor(dy);
    return [y*w+x,dx-x,dy-y];
  });
  const pad=Math.ceil(radius)+1;
  for(let y=pad;y<h-pad;y++)for(let x=pad,i=y*w+x;x<w-pad;x++,i++) {
    const k=4*i;
    if(i<first || !data[k+3] || mask[i]===1) continue;
    let peak=mask[i];
    for(const [offset,u,v] of taps) {
      const j=i+offset;
      peak=Math.max(peak,(mask[j]*(1-u)+mask[j+1]*u)*(1-v)+
        (mask[j+w]*(1-u)+mask[j+w+1]*u)*v);
    }
    if(peak===mask[i]) continue;
    const amount=(peak-mask[i])/(1-mask[i]);
    for(let q=0;q<3;q++) data[k+q]=Math.round(paint[q]*amount+data[k+q]*(1-amount));
  }
}

function ink(cel,sheet,frame) {
  const h=cel.height;
  let scale=pets[RABBIT].scale;
  if(sheet==='rabbit'||sheet==='hover_rabbit'||(sheet==='manners' && frame===7)) scale=pets[RABBIT].height/h;
  if(sheet==='work') scale=.67;
  if(sheet==='turn') scale=[278,287,302,302,294,302,302,302][frame]/h;
  if(sheet==='hover_rabbit') matchSeams(cel,scale);
  const old={stroll:3.25,rabbit:2.57,hover_rabbit:1.25}[sheet]??3.6;
  outline(cel,scale,pen,old);
}

// The source weight determines how far inside the old edge to sample.
// LINE alone determines the weight of the finished contour.
function outline({width:w,height:h,data},scale,pen,old,openTop=false) {
  const width=LINE/scale;
  const radius=Math.ceil(width+4/scale)+1;
  const distance=new Float32Array(w*h).fill(radius*radius);
  // Subpixel alpha crossings between pairs of adjacent samples. Only the
  // narrow band inside the outline needs a distance field.
  function edge(u,v) {
    const startX=Math.max(0,Math.ceil(u-radius)),endX=Math.min(w-1,Math.floor(u+radius));
    const startY=Math.max(0,Math.ceil(v-radius)),endY=Math.min(h-1,Math.floor(v+radius));
    for(let y=startY;y<=endY;y++) {
      const yy=(y-v)**2;
      for(let x=startX,j=y*w+x;x<=endX;x++,j++) {
        const d=(x-u)**2+yy;
        if(d<distance[j]) distance[j]=d;
      }
    }
  }
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) {
    const a=data[4*i+3];
    if (a<128) continue;
    const left=x?data[4*i-1]:0,right=x+1<w?data[4*i+7]:0;
    const top=y?data[4*(i-w)+3]:(openTop?255:0),bottom=y+1<h?data[4*(i+w)+3]:0;
    if (left<128) edge(x-(a-127.5)/(a-left),y);
    if (right<128) edge(x+(a-127.5)/(a-right),y);
    if (top<128) edge(x,y-(a-127.5)/(a-top));
    if (bottom<128) edge(x,y+(a-127.5)/(a-bottom));
  }

  const depth=(x,y)=>x<0||y<0||x>=w||y>=h ? 0 : Math.sqrt(distance[y*w+x]);
  const inset=Math.max(0,(old-LINE+.52)/scale);
  // Buffer.slice shares memory. Sampling must read the same original pixels
  // regardless of which way around the contour we are drawing.
  const original=inset?Uint8Array.from(data):null;
  const end=width+inset+Math.max(1.5,1.25/scale);
  function color(u,v,q) {
    const x=Math.floor(u),y=Math.floor(v);
    const i=4*(y*w+x)+q;
    const s=u-x,t=v-y;
    return (original[i]*(1-s)+original[i+4]*s)*(1-t)+
      (original[i+4*w]*(1-s)+original[i+4*w+4]*s)*t;
  }
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) {
    const k=i*4;
    if(!data[k+3] || distance[i]>=end*end) continue;
    const d=Math.sqrt(distance[i]);
    const amount=Math.min(1,Math.max(0,width+.5-d));
    if(amount===1 || inset===0) {
      for(let q=0;q<3;q++) data[k+q]=Math.round(pen[q]*amount+data[k+q]*(1-amount));
      continue;
    }
    // Sample the original inner edge continuously. This keeps lines that
    // meet the contour, particularly the whiskers and the ends of the toes.
    const dx=depth(x+1,y)-depth(x-1,y),dy=depth(x,y+1)-depth(x,y-1);
    const n=Math.hypot(dx,dy);
    const step=Math.min(1,(end-d)/(end-width))*inset/Math.max(n,1.9);
    const u=x+step*dx,v=y+step*dy;
    if(u<0||u>=w-1||v<0||v>=h-1||depth(Math.round(u),Math.round(v))<d-.25) continue;
    for(let q=0;q<3;q++) data[k+q]=pen[q]*amount+color(u,v,q)*(1-amount);
  }
}
module.exports={ink,outline,whitePaws};
