'use strict';
// Normalize only the inside edge of the existing alpha silhouette. Registration,
// whiskers, toes and internal details remain in the original drawing.
require('../src/choreography.js');
require('../src/actions.js');
const {pets,LINE,RABBIT}=Choreography;

function ink(cel,sheet,frame) {
  const {width:w,height:h,data}=cel;
  const pen=[67,16,12];
  let scale=pets[RABBIT].scale;
  if(sheet==='rabbit'||(sheet==='manners' && frame===7)) scale=pets[RABBIT].height/h;
  if(sheet==='work') scale=.67;
  if(sheet==='turn') scale=[278,287,302,302,294,302,302,302][frame]/h;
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
    const top=y?data[4*(i-w)+3]:0,bottom=y+1<h?data[4*(i+w)+3]:0;
    if (left<128) edge(x-(a-127.5)/(a-left),y);
    if (right<128) edge(x+(a-127.5)/(a-right),y);
    if (top<128) edge(x,y-(a-127.5)/(a-top));
    if (bottom<128) edge(x,y+(a-127.5)/(a-bottom));
  }

  // Radius of the painted silhouette in each group, measured in stage units.
  const old=sheet==='stroll'?3.25:sheet==='rabbit'?2.57:3.6;
  const original=data.slice();
  const depth=(x,y)=>x<0||y<0||x>=w||y>=h ? 0 : Math.sqrt(distance[y*w+x]);
  const inset=Math.max(0,(old-LINE+.52)/scale);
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
    if(amount===1) {
      data[k]=pen[0];data[k+1]=pen[1];data[k+2]=pen[2];continue;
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
module.exports={ink};
