'use strict';
const {loadBank}=require('./render.cjs');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs');

// Keep the cheek swatch from the original collar study across revisions.
// The bounds exclude the face and zipper. Preserve the ink on the toes.
async function collarStudy() {
  const sheet=await loadImage('assets/sheets/collar.png');
  const canvas=createCanvas(sheet.width,sheet.height);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(sheet,0,0);
  const pixels=ctx.getImageData(0,0,sheet.width,sheet.height);
  const {data}=pixels;
  const peach=[252,177,168];
  const paws=[
    [370,523,437,588], [172,691,327,771], [415,686,547,764],
    [984,517,1049,578], [787,691,949,772], [1038,687,1169,764],
    [1609,455,1673,515], [1502,672,1682,769]
  ];
  for (const [left,top,right,bottom] of paws) {
    for (let y=top;y<bottom;y++) for (let x=left;x<right;x++) {
      const k=4*(y*sheet.width+x);
      if (data[k+3]<220 || data[k+1]-data[k+2]>30) continue;
      const coverage=Math.min(1,(data[k+1]-85)/60,(data[k+2]-80)/55);
      if (coverage<=0) continue;
      for (let i=0;i<3;i++) data[k+i]+=coverage*(peach[i]-data[k+i]);
    }
  }
  ctx.putImageData(pixels,0,0);
  fs.writeFileSync('art/rabbit-collar.png',canvas.toBuffer('image/png'));
}

(async function proof() {
  await collarStudy();
  const bank=await loadBank();
  const width=284,height=144;
  const page=createCanvas(width*4,height*8);
  const c=page.getContext('2d');
  c.fillStyle=PetScene.PAPER; c.fillRect(0,0,page.width,page.height);
  for (const [row,sheet] of ['stroll','manners','turn','work'].entries()) {
    for (const [i,[sx,sy,w,h]] of PetAtlas[sheet].entries()) {
      const offset=(row===3?(i>=4 && i<7 ? .52 : .48):row===2 && i<2 ? .49:.42)*h;
      const x=(i%4)*width,y=(2*row+Math.floor(i/4))*height;
      c.save();c.beginPath();c.rect(x,y,width,height);c.clip();
      c.drawImage(bank[sheet],sx,sy+Math.round(offset)-62,w,height,Math.round(x+(width-w)/2),y,w,height);
      c.fillStyle='#57483d';c.font='12px Arial, sans-serif';c.fillText(sheet+i,x+4,y+14);
      c.restore();
    }
  }
  fs.writeFileSync('art/rabbit-check.png',page.toBuffer('image/png'));
})().catch(err=>{console.error(err);process.exitCode=1;});
