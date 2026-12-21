'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {buildIcns}=require('../../tools/icon.cjs');
const {html}=require('../../tools/portable.cjs');
const {version}=require('../../package.json');
const root=path.resolve(__dirname,'../..');
const run=(cmd,args,options)=>execFileSync(cmd,args,{stdio:'inherit',windowsHide:true,...options});

async function build(){
  const work=path.join(root,'.work');
  fs.mkdirSync(work,{recursive:true});
  fs.mkdirSync(path.join(root,'dist'),{recursive:true});
  const stage=fs.mkdtempSync(path.join(work,'mac-build-'));
  const app=path.join(stage,'Di~~.app'),contents=path.join(app,'Contents');
  const resources=path.join(contents,'Resources'),exe=path.join(contents,'MacOS','DiDi');
  const archive=path.join(stage,'Di~~-macOS-universal.zip');
  try{
    fs.mkdirSync(resources,{recursive:true});
    fs.mkdirSync(path.dirname(exe));
    const plist=fs.readFileSync(path.join(__dirname,'Info.plist'),'utf8');
    fs.writeFileSync(path.join(contents,'Info.plist'),plist.replaceAll('@VERSION@',version));
    fs.writeFileSync(path.join(resources,'Di~~.html'),html);
    fs.writeFileSync(path.join(resources,'DiDi.icns'),await buildIcns());
    if(process.platform==='darwin'){
      run('xcrun',['clang','-arch','arm64','-arch','x86_64','-mmacosx-version-min=13.0',
        '-fobjc-arc','-O2','-Wall','-framework','AppKit','-framework','Foundation',
        '-framework','WebKit','-framework','CoreGraphics','-framework','ServiceManagement',
        path.join(__dirname,'DiDi.m'),'-o',exe]);
      run('xcrun',['lipo',exe,'-verify_arch','arm64','x86_64']);
      run('codesign',['--force','--sign','-',app]);
      run('codesign',['--verify','--strict',app]);
      run(exe,['--smoke-test'],{timeout:35000});
      run('ditto',['-c','-k','--keepParent',app,archive]);
    } else {
      const python=process.env.MAC_PYTHON || (process.platform==='win32'?'python':'python3');
      run(python,[path.join(__dirname,'cross.py'),app,archive]);
    }
    const output=path.join(root,'dist',path.basename(archive));
    fs.copyFileSync(archive,output);
    console.log(output);
  } finally {
    if(path.dirname(fs.realpathSync(stage))===fs.realpathSync(work))
      fs.rmSync(stage,{recursive:true,force:true});
  }
}
build().catch(error=>{console.error(error);process.exitCode=1;});
