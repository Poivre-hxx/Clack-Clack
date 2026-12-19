'use strict';
const fs=require('node:fs');
const path=require('node:path');
const readline=require('node:readline');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {recording,chapters,fps}=require('./timeline.cjs');

process.chdir(path.join(__dirname,'../..'));
const dir='.work/tour';
const exe='dist/Di-Di.exe';
const digest=data=>createHash('sha256').update(data).digest('hex');
async function withDesktop(run){
  const proc=spawn(path.resolve(exe),['--capture-demo'],{windowsHide:true,stdio:['pipe','pipe','inherit']});
  const done=once(proc,'exit');
  const input=readline.createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  let deadline;
  const read=async cmd=>{
    if (cmd) proc.stdin.write(cmd+'\n');
    deadline=setTimeout(()=>proc.kill(),30000);
    const value=(await input.next()).value;
    clearTimeout(deadline);
    assert.ok(value,'No response for '+cmd);
    return value.split(' ');
  };
  try{
    assert.equal((await read())[0],'ready');
    await run(read,done);
  } finally {
    clearTimeout(deadline);
    if(proc.exitCode===null) proc.kill();
  }
}
async function capture(read,done){
  fs.mkdirSync(dir,{recursive:true});
  const files=new Map();
  function save(png) {
    const key=digest(png);
    if(!files.has(key)) {
      const file='shot-'+files.size+'.png';
      fs.writeFileSync(path.join(dir,file),Buffer.from(png,'base64'));
      files.set(key,file);
    }
    return files.get(key);
  }
  let page,width=496,lastMenu='';
  const frames=[],cast=new Set();
  let overlays=[];
  for (const [i,f] of recording.entries()) {
    const current=chapters.find(ch=>ch.frame===i);
    if(current) console.log((i/fps).toFixed(2)+' s',current.title);
    if(f.icon||f.end){frames.push(f);continue;}
    if(f.input) {
      const [ack,size]=await read(f.input);
      if (f.input==='click -1 6') {
        assert.equal(ack,'exit');
        assert.equal((await done)[0],0);
        frames.push({...f,end:true});
        continue;
      }
      assert.equal(ack,'ok');
      if (size) width=Number(size);
    }
    const menu=JSON.stringify(f.menu);
    if (menu!==lastMenu) {
      overlays=[];
      lastMenu=menu;
      if (f.menu) {
        const {top,child,x,y}=f.menu;
        const [tag,rows,png]=await read('menu -1 '+top);
        assert.equal(tag,'menu');
        overlays.push({x,y,file:save(png)});
        if(child>=0) {
          const [kind,,sub]=await read('menu '+top+' '+child);
          assert.equal(kind,'menu');
          overlays.push({x:x+278,y:y+2*Number(rows.split(',')[top])-25,file:save(sub)});
        }
      }
    }
    const [type,id,png]=await read('frame');
    assert.equal(type,'frame');
    if(png!=='-') page=save(png);
    assert.ok(page);
    cast.add(id);
    frames.push({...f,overlays,page,width,id:Number(id)});
  }
  assert.equal(cast.size,4);
  const report={fps,exe:digest(fs.readFileSync(exe)),chapters,frames};
  fs.writeFileSync(dir+'/capture.json',JSON.stringify(report));
  console.log('Captured',frames.length,'frames,',files.size,'distinct PNGs,',frames.length/fps,'s');
}
if(require.main===module) withDesktop(capture).catch(err=>{console.error(err);process.exitCode=1;});
module.exports={withDesktop};
