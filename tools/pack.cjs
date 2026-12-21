'use strict';

// Build the runtime atlases from the approved animation drawings.
// Keep just the exterior connected to the paper, never key out white fur.
const {createCanvas, loadImage} = require('@napi-rs/canvas');
const sharp = require('sharp');
const {bindCoat,sample} = require('./coat.cjs');
const {ink} = require('./ink.cjs');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const sheets = [
  ['rabbit', 2, 1, 'art/rabbit-eyes.png'],
  ['stroll', 4, 2],
  ['manners', 4, 2],
  ['work', 4, 2],
  ['turn', 4, 2],
];

function split(pixels, width, height, paper) {
  const count = width * height;
  const labels = new Int32Array(count);
  const queue = new Int32Array(count);
  let head, tail;
  const isPaper = i => pixels[i*4] > 215 && pixels[i*4+1] > 204 && pixels[i*4+2] > 181;
  function flood(start, label, background) {
    function push(i) {
      if (labels[i] || (background && !isPaper(i))) return;
      labels[i] = label;
      queue[tail++] = i;
    }
    head = tail = 0;
    push(start);
    let left = width, right = 0, top = height, bottom = 0;
    while (head < tail) {
      const i = queue[head++], x = i % width, y = (i / width) | 0;
      left = Math.min(left,x);
      right = Math.max(right,x);
      top = Math.min(top,y);
      bottom = Math.max(bottom,y);
      if (x) push(i - 1);
      if (x < width-1) push(i + 1);
      if (y) push(i - width);
      if (y < height-1) push(i + width);
    }
    return {label, left, top, w: right - left + 1, h: bottom - top + 1, area: tail};
  }
  if (paper) {
    flood(0, -1, true);
  } else {
    for (let i=0; i<count; i++) if (pixels[4*i+3] < 64) labels[i] = -1;
  }
  const groups = [];
  for (let i=0, label=0; i<count; i++) {
    if (labels[i]) continue;
    const box = flood(i, ++label, false);
    if (box.area > 3400) groups.push(box);
  }
  return {groups, labels};
}

async function pack(patch, name, cols, rows, file, keep = cols * rows) {
  const img = await loadImage(file || 'assets/sheets/' + name + '.png');
  const {width, height} = img;
  const ctx = createCanvas(width,height).getContext('2d');
  ctx.drawImage(img,0,0);
  const pixels = ctx.getImageData(0,0,width,height).data;
  const {groups, labels} = split(pixels,width,height,!!file);
  groups.sort((a,b) => (a.top+a.h/2) - (b.top+b.h/2));
  if (groups.length !== cols*rows) throw Error(name+': check cel boundaries, found '+JSON.stringify(groups));
  const ordered = [];
  for (let i=0; i<rows; i++) ordered.push(...groups.slice(i*cols,(i+1)*cols).sort((a,b)=>a.left-b.left));
  ordered.length = keep;
  if (name === 'turn') {
    // Both rising and settling use this cel. Fit the new drawing to the
    // original head width, preserving aspect ratio and the feet baseline.
    const drawing = await sharp('assets/sheets/rise.png')
      .extract({left:143, top:30, width:787, height:1224})
      .resize({width:ordered[1].w}).ensureAlpha().raw()
      .toBuffer({resolveWithObject:true});
    ordered[1] = {w:drawing.info.width,h:drawing.info.height,art:drawing.data};
  }
  const cellW = Math.max(...ordered.map(b=>b.w))+6;
  const cellH = Math.max(...ordered.map(b=>b.h))+6;
  const atlas = createCanvas(cellW*Math.min(cols,keep),cellH*rows);
  const dest = atlas.getContext('2d');
  const meta = [];
  for (const [i,{label,w,h,left,top,art}] of ordered.entries()) {
    const ox = (i % cols) * cellW+3, oy = Math.floor(i/cols)*cellH+3;
    const cel = dest.createImageData(w,h);
    const source = art || pixels;
    for (let y=0; y<h; y++) {
      for (let x=0; x<w; x++) {
        const src = art ? y*w+x : (y+top)*width+left+x;
        if (art ? source[src*4+3]<64 : labels[src] !== label) continue;
        const at = 4*(y*w+x);
        const k = src*4;
        cel.data[at] = source[k];
        cel.data[at+1] = source[k+1];
        cel.data[at+2] = source[k+2];
        cel.data[at+3] = source[k+3] > 232 ? 255 : source[k+3];
      }
    }
    bindCoat(cel,name,i,patch);
    ink(cel,name,i);
    dest.putImageData(cel,ox,oy);
    meta.push([ox,oy,w,h]);
    if (process.argv.includes('--inspect')) console.log(name,i,art?'rise.png':left+' '+top,w,h);
  }
  // A small palette preserves the ink and transparency while removing colour
  // noise from large flat regions. Source drawings remain untouched.
  const raw = {width:atlas.width,height:atlas.height,channels:4};
  await sharp(dest.getImageData(0,0,atlas.width,atlas.height).data,{raw})
    .png({palette:true,colours:192,effort:7,dither:0,compressionLevel:9})
    .toFile('assets/frames/'+name+'.png');
  return [name,meta];
}

(async function build() {
  fs.mkdirSync('assets/frames',{recursive:true});
  const {dogDrawings,register}=require('./take-cels.cjs');
  const entries = await dogDrawings();
  const model=await loadImage('assets/sheets/mark.png');
  const ref=createCanvas(model.width,model.height).getContext('2d');
  ref.drawImage(model,0,0);
  const patch=sample(ref,455,580);
  for (const spec of sheets) entries.push(await pack(patch,...spec));
  entries.push(...await register());
  entries.push(...await require('./pomeranian.cjs').register());
  await require('./tap-atlas.cjs').writeAtlas(entries);
  console.log(entries.reduce((n,[,v])=>n+v.length,0)+' cels packed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
