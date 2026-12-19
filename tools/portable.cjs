'use strict';
// The portable edition runs offline from file://, including in the desktop host.
const path=require('node:path'),fs=require('node:fs');
process.chdir(path.join(__dirname,'..'));
require('../src/atlas.js');
const read=file=>fs.readFileSync(file,'utf8');
const art=Object.fromEntries(Object.keys(PetAtlas).map(name=>
  [name,'data:image/png;base64,'+fs.readFileSync('assets/frames/'+name+'.png').toString('base64')]));
const html=read('index.html')
  .replace(/<link rel="stylesheet" href="(src\/[^"]+)">/,(_,file)=>'<style>'+read(file)+'</style>')
  .replace(/<script src="(src\/[^"]+)"><\/script>/g,(_,file)=>{
    const inline=file==='src/atlas.js' ? 'globalThis.EmbeddedArt='+JSON.stringify(art)+';\n' : '';
    return '<script>\n'+inline+read(file)+'\n</script>';
  });
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/Di-Di.html',html);
console.log('dist/Di-Di.html',Buffer.byteLength(html),'bytes');
