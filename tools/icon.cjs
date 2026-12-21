'use strict';
// The face is drawn at each scale, with a little extra ink and
// wider gaps at tray sizes. Coordinates below use a 100-unit tile.
const fs=require('node:fs');
const path=require('node:path');
const {createCanvas}=require('@napi-rs/canvas');
const sharp=require('sharp');
const sizes=[16,20,24,28,32,36,40,48,56,64,72,80,96,128,256];
const ink='#401510';

function tile(c,inset,radius,fill) {
  const lo=inset,hi=100-inset,r=radius,k=r*.34;
  c.beginPath();
  c.moveTo(lo+r,lo);
  c.lineTo(hi-r,lo);
  c.bezierCurveTo(hi-k,lo,hi,lo+k,hi,lo+r);
  c.lineTo(hi,hi-r);
  c.bezierCurveTo(hi,hi-k,hi-k,hi,hi-r,hi);
  c.lineTo(lo+r,hi);
  c.bezierCurveTo(lo+k,hi,lo,hi-k,lo,hi-r);
  c.lineTo(lo,lo+r);
  c.bezierCurveTo(lo,lo+k,lo+k,lo,lo+r,lo);
  c.fillStyle=fill;
  c.fill();
}
function eye(c,x,y,angle,halfWidth,depth,lid) {
  c.save();
  c.translate(x,y);
  c.rotate(angle*Math.PI/180);
  // Both pupils glance slightly to the right, under almost flat lids.
  const dx=1.2;
  c.beginPath();
  c.moveTo(dx-halfWidth,0);
  c.bezierCurveTo(dx-halfWidth,.62*depth,dx-.56*halfWidth,depth,dx,depth);
  c.bezierCurveTo(dx+.56*halfWidth,depth,dx+halfWidth,.62*depth,dx+halfWidth,0);
  c.fill();
  c.beginPath();
  c.moveTo(-lid,0);
  c.quadraticCurveTo(0,.6,lid,-.15);
  c.stroke();
  c.restore();
}

function smile(c,size) {
  c.save();
  // Align the top of the open smile with a pixel row in the tray.
  const top=size<=24?Math.round(size*.59)*100/size:57.5;
  c.translate(50,top);
  // Keep the rounded lower edge visible on a 16 px notification icon.
  if(size===16)c.scale(1.13,1.13);
  c.beginPath();
  c.moveTo(-14,.65);
  c.quadraticCurveTo(0,-.65,14,.65);
  c.quadraticCurveTo(15.2,.75,15,1.95);
  c.bezierCurveTo(14,8.8,8,14.1,0,14.1);
  c.bezierCurveTo(-8,14.1,-14,8.8,-15,1.95);
  c.quadraticCurveTo(-15.2,.75,-14,.65);
  c.closePath();
  c.fillStyle='#512518';
  c.fill();
  c.strokeStyle='#1b0907';
  c.lineWidth=Math.max(.75,36/size);
  c.stroke();
  c.restore();
}

async function draw(size,padding=0){
  const samples=size<=64?12:size<=256?4:2;
  const pixels=size*samples;
  const canvas=createCanvas(pixels,pixels),c=canvas.getContext('2d');
  c.translate(padding*samples,padding*samples);
  const scale=(size-2*padding)*samples/100;
  c.scale(scale,scale);
  const tiny=size<=24;
  const inset=tiny?0:1.25;
  const edge=Math.max(.68,Math.min(2.5,47/size));
  tile(c,inset,27,'#cfc9c8');
  tile(c,inset+edge,27-edge,'#fff');
  c.fillStyle=c.strokeStyle=ink;
  c.lineWidth=Math.max(4.15,111/size);
  c.lineCap=c.lineJoin='round';
  if(tiny){
    // Give the top lid a full pixel row, and leave white between the eyes.
    const y=(Math.floor(size*.35)+.5)*100/size;
    eye(c,28,y+.6,1.5,10.5,15,13.4);
    eye(c,72,y-1,-4,10.5,15,13.4);
  }else{
    eye(c,29,38.2,1.8,10,14,15);
    eye(c,71,35.7,-5,10,14.6,15);
  }
  smile(c,size);
  return sharp(canvas.toBuffer('image/png')).resize(size,size,{kernel:'lanczos3'}).png().toBuffer();
}

async function buildIcon() {
  const header=Buffer.alloc(6+16*sizes.length);
  header.writeUInt16LE(1,2);
  header.writeUInt16LE(sizes.length,4);
  const chunks=[header];
  let offset=header.length;
  for(const [i,size] of sizes.entries()) {
    const bytes=await draw(size);
    const at=6+i*16;
    // A zero width or height denotes 256 in a Windows icon directory.
    header[at]=header[at+1]=size%256;
    header.writeUInt16LE(1,at+4);
    header.writeUInt16LE(32,at+6);
    header.writeUInt32LE(bytes.length,at+8);
    header.writeUInt32LE(offset,at+12);
    chunks.push(bytes);
    offset+=bytes.length;
  }
  return Buffer.concat(chunks);
}

async function buildIcns() {
  const chunks=[Buffer.from('icns\0\0\0\0')];
  function add(type,data){
    const header=Buffer.alloc(8);
    header.write(type);
    header.writeUInt32BE(data.length+8,4);
    chunks.push(header,data);
  }
  // Leave room around the rounded square in the Dock and Finder.
  const face=size=>draw(size,Math.round(size*.0875));
  // Finder can misread PNGs in the two smallest 1x slots in app bundles.
  // Use planar RGB with literal 128-byte runs and a separate alpha mask.
  for(const [size,rgb,mask] of [[16,'is32','s8mk'],[32,'il32','l8mk']]){
    const pixels=await sharp(await face(size)).raw().toBuffer();
    const channels=[];
    for(let i=0;i<4;i++){
      const plane=Buffer.alloc(size*size);
      for(let j=0;j<plane.length;j++)plane[j]=pixels[j*4+i];
      channels.push(plane);
    }
    const runs=[];
    for(const plane of channels.slice(0,3)){
      for(let j=0;j<plane.length;j+=128)runs.push(Buffer.from([127]),plane.subarray(j,j+128));
    }
    add(rgb,Buffer.concat(runs));
    add(mask,channels[3]);
  }
  // PNG chunks for 1x and Retina. A given pixel size can serve both.
  for(const [size,...types] of [[32,'ic11'],[64,'ic12'],[128,'ic07'],
    [256,'ic08','ic13'],[512,'ic09','ic14'],[1024,'ic10']]){
    const png=await face(size);
    for(const type of types)add(type,png);
  }
  const icon=Buffer.concat(chunks);
  icon.writeUInt32BE(icon.length,4);
  return icon;
}

async function main(){
  const root=path.resolve(__dirname,'..');
  const dist=path.join(root,'dist');
  fs.mkdirSync(dist,{recursive:true});
  fs.writeFileSync(path.join(dist,'Di~~.ico'),await buildIcon());
  fs.writeFileSync(path.join(dist,'Di~~-Icon.png'),await draw(1024));
  fs.writeFileSync(path.join(root,'assets','icon.png'),await draw(32));
}

if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={buildIcon,buildIcns,sizes};
