'use strict';
// The portable edition runs offline from file://, including in the desktop host.
// Bundles both the 3/4 Rabbit (好运兔) and 3/4 Pomeranian (奶团博美) rigs inline.
const path = require('node:path'), fs = require('node:fs');
process.chdir(path.join(__dirname, '..'));
const read = file => fs.readFileSync(file, 'utf8');

function bundleRig(petId) {
  const rigDir = path.join('assets', 'rig', petId);
  const manifest = JSON.parse(read(path.join(rigDir, 'rig.json')));
  const allParts = [
    ...Object.entries(manifest.layers || {}),
    ...Object.entries(manifest.armSheets || {}),
    ...Object.entries(manifest.lowerSheets || {}),
    ...Object.entries(manifest.deskClips || {})
  ];
  const images = Object.fromEntries(allParts.map(([name, info]) => [
    name,
    'data:image/png;base64,' + fs.readFileSync(path.join(rigDir, info.file)).toString('base64')
  ]));
  return { manifest, images };
}

const embeddedRigs = {
  rabbit: bundleRig('rabbit'),
  pomeranian: bundleRig('pomeranian')
};
const embeddedRigScript =
  'globalThis.EmbeddedRigs=' + JSON.stringify(embeddedRigs) + ';\n' +
  'globalThis.EmbeddedRig=globalThis.EmbeddedRigs.rabbit;\n';

const html = read('index.html')
  .replace('href="assets/icon.png"', 'href="data:image/png;base64,' + fs.readFileSync('assets/icon.png').toString('base64') + '"')
  .replace(/<link rel="stylesheet" href="(src\/[^"]+)">/, (_, file) => '<style>\n' + read(file) + '\n</style>')
  .replace(/<script src="(src\/[^"]+)"><\/script>/g, (_, file) => {
    const prefix = file === 'src/layered-rig.js' ? embeddedRigScript : '';
    return '<script>\n' + prefix + read(file) + '\n</script>';
  });

if (require.main === module) {
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/Di~~.html', html, 'utf8');
  console.log('dist/Di~~.html', Buffer.byteLength(html), 'bytes');
}
module.exports = { html };
