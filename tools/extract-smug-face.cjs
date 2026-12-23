'use strict';
// Extracts the clean inner facial expression patch (half-lidded eyes + cute cheeky :3 smirk
// + cream eye-patch on screen-left eye ONLY) from Seedream 5.5's rabbit-desk-smug-plate.png.
//   - Cleanly removes accidental white/cream sclera around the screen-right eye (rabbit's left eye)
//     by re-projecting sclera + anti-aliased edge pixels onto the exact INK <-> PEACH_SKIN ramp!
//   - Keeps full right-eyelid tip safely inside alpha=1.0 core (never clipped!) while staying clear of whiskers.

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const WORK = path.join(ROOT, '.work');
const RIG_DIR = path.join(ROOT, 'assets', 'rig', 'rabbit');
const SMUG_SRC = path.join(WORK, 'rabbit-desk-smug-plate.png');
const OUT_SIZE = 480;

const INK = [60, 8, 6];
const SKIN = [252, 192, 181];
const SCLERA = [248, 234, 225];
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const LUM_INK = lum(...INK);
const LUM_SCLERA = lum(...SCLERA);

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

async function main() {
  const { data, info } = await sharp(SMUG_SRC)
    .resize(OUT_SIZE, OUT_SIZE, { kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const W = info.width, H = info.height;

  // 1. Cleanly re-project ALL pixels in the eyeR box (screen-right eye: x in 0.578..0.725, y in 0.450..0.558)
  //    onto the single continuous INK <-> PEACH_SKIN ramp (ZERO threshold seam, ZERO sclera halo, ZERO specks!).
  const rx0 = Math.round(W * 0.578), rx1 = Math.round(W * 0.725);
  const ry0 = Math.round(H * 0.450), ry1 = Math.round(H * 0.558);
  const LUM_SKIN = lum(...SKIN);
  for (let y = ry0; y <= ry1; y++) {
    for (let x = rx0; x <= rx1; x++) {
      const i = (y * W + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      // Continuous ramp: pure INK -> 0, skin/sclera (>= LUM_SKIN - 8) -> 1.0 (EXACT SKIN!)
      const l = lum(r, g, b);
      const t = clamp((l - LUM_INK) / ((LUM_SKIN - 8) - LUM_INK), 0, 1);
      data[i]     = Math.round(INK[0] + (SKIN[0] - INK[0]) * t);
      data[i + 1] = Math.round(INK[1] + (SKIN[1] - INK[1]) * t);
      data[i + 2] = Math.round(INK[2] + (SKIN[2] - INK[2]) * t);
    }
  }

  // 2. Soft superellipse mask covering full inner face + complete right eyelid tip, clear of whiskers & ear!
  const cx = W * 0.588;
  const cy = H * 0.478;
  const rx = W * 0.132;
  const ry = H * 0.092;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.pow(Math.pow(Math.abs(nx), 3.4) + Math.pow(Math.abs(ny), 3.4), 1 / 3.4);

      let guard = 1.0;
      // Guard left whiskers (x < 0.478, y > 0.505)
      if (x < W * 0.478 && y > H * 0.505) {
        guard = Math.min(guard, Math.max(0, (x - W * 0.462) / (W * 0.016)));
      }
      // Guard right whiskers (only below y > 0.534 so right eyelid at y~0.48 is NEVER clipped!)
      if (x > W * 0.675 && y > H * 0.534) {
        guard = Math.min(guard, Math.max(0, (W * 0.695 - x) / (W * 0.020)));
      }
      // Guard top-left floppy ear outline
      if (x < W * 0.495 && y < H * 0.425) {
        guard = Math.min(guard, Math.max(0, (y - H * 0.408) / (H * 0.017)));
      }

      let alpha = 0;
      if (d <= 0.85) alpha = 1;
      else if (d < 1.0) {
        const t = (1.0 - d) / 0.15;
        alpha = t * t * (3 - 2 * t);
      }
      alpha *= guard;

      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (g > 130 && g - Math.max(r, b) > 35) alpha = 0;

      data[i + 3] = Math.round(data[i + 3] * alpha);
    }
  }

  const outPath = path.join(RIG_DIR, 'desk_smug_face.png');
  await sharp(data, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(outPath);

  const rigPath = path.join(RIG_DIR, 'rig.json');
  const rig = JSON.parse(fs.readFileSync(rigPath, 'utf8'));
  rig.deskClips.desk_smug_face = { file: 'desk_smug_face.png', frameW: OUT_SIZE, frameH: OUT_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 };
  fs.writeFileSync(rigPath, JSON.stringify(rig, null, 2) + '\n', 'utf8');

  console.log('Wrote clean sclera-free desk_smug_face.png:', Math.round(fs.statSync(outPath).size / 1024), 'KB');
}

main().catch(err => { console.error(err); process.exit(1); });
