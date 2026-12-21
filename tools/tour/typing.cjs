'use strict';
// Capture only the EXE's transparent canvas. One full breathing cycle
// includes slow taps, a rapid alternating run and the knowing expression.
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {withDesktop}=require('./capture.cjs');
const {ffmpeg,send,raw}=require('../studio.cjs');
const fps=50,width=1280,height=720;
const hits=new Set([20,56,106,139,166,170,174,178,182,186,193,210,215,241,256,
  271,286,314,318,322,326,330,334,339,345,378,398]);

async function record(read,done) {
  // The close-up is specific to the rabbit. Finish the 25 fps handover
  // from the new default before the first recorded frame.
  assert.equal((await read('click 0 3'))[0],'ok');
  for(let i=0;i<196;i++)await read('frame');
  const file='dist/Di~~-Typing-720p';
  const enc=ffmpeg([...raw(width,height,fps),'-filter_complex',
    '[0:v]split[video][g];[g]split[a][b];[a]palettegen=reserve_transparent=1[pal];'+
    '[b][pal]paletteuse=dither=none:diff_mode=rectangle[gif]',
    '-map','[video]','-c:v','libx264','-crf','13','-pix_fmt','yuv420p',
    '-movflags','+faststart',file+'.mp4','-map','[gif]','-loop','0',file+'.gif']);
  const c=createCanvas(width,height).getContext('2d');
  c.imageSmoothingQuality='high';
  let n=0,pixels;
  try {
    for(let i=0;i<440;i++) {
      if(hits.has(i)) assert.equal((await read('key '+(n++%2?'I':'D')))[0],'ok');
      const [type,id,png]=await read('frame 50');
      assert.equal(type,'frame');
      assert.equal(id,'3');
      if(png!=='-') {
        const img=await loadImage(Buffer.from(png,'base64'));
        c.fillStyle=PetScene.PAPER;c.fillRect(0,0,width,height);
        c.drawImage(img,674-384*1.92,573-336*1.92,768*1.92,432*1.92);
        pixels=Buffer.from(c.getImageData(0,0,width,height).data.buffer);
      }
      await send(enc,pixels);
    }
    assert.equal((await read('click -1 6'))[0],'exit');
    assert.equal((await done)[0],0);
  } finally {
    enc.stdin.end();await enc.done;
  }
  console.log('Recorded 440 frames at 50 fps and '+n+' taps from the Windows build.');
}
withDesktop(record).catch(err=>{console.error(err);process.exitCode=1;});
