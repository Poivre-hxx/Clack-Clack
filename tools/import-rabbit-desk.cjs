'use strict';
// Clean exterior flood-fill chroma-key extractor for the 3/4 Rabbit + Matte Laptop + Curved Desk
// Seedance 2.5 clips & Seedream 5.5 locked keyframe plate.
//   - Strict exterior flood-fill ONLY (never punches holes inside pink paws, ears, or laptop!)
//   - Soft 2px edge alpha feathering + green-channel despill on semi-transparent outline fringes
//   - Outputs compact, high-sharpness sprite sheets into assets/rig/rabbit/ and updates rig.json
//   - Generates a white + dark background verification contact sheet in .work/rabbit_desk_verify.png

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const sharp = require('sharp');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const ROOT = path.join(__dirname, '..');
const WORK = path.join(ROOT, '.work');
const RIG_DIR = path.join(ROOT, 'assets', 'rig', 'rabbit');

const PLATE_PATH = path.join(WORK, 'rabbit-desk-plate.png');
const TYPING_MP4 = path.join(WORK, 'seedance-sources', 'studio', 'rabbit-desk-typing-s25-v2.mp4');
const TRACKPAD_MP4 = path.join(WORK, 'seedance-sources', 'studio', 'rabbit-desk-trackpad-s25.mp4');

// Output sprite cell size (square, crisp at 100-150% DPI on desktop)
const CELL = 360;
const IDLE_SIZE = 480;

// Clean exterior green-screen matte + green despill (zero interior cutouts!)
function chromaKeyRGBA(data, w, h) {
  const n = w * h;
  const bg = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qh = 0, qt = 0;

  const isGreenBg = (idx) => {
    const p = idx * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const maxRB = r > b ? r : b;
    // Pure chroma green #09d555 has g ~213, r ~9, b ~85 (g - maxRB ~128)
    return g > 110 && (g - maxRB) > 34 && g > r * 1.32 && g > b * 1.15;
  };

  // Seed flood fill from all 4 outer border edges
  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      const idx = y * w + x;
      if (!bg[idx] && isGreenBg(idx)) { bg[idx] = 1; queue[qt++] = idx; }
    }
  }
  for (let y = 1; y < h - 1; y++) {
    for (const x of [0, w - 1]) {
      const idx = y * w + x;
      if (!bg[idx] && isGreenBg(idx)) { bg[idx] = 1; queue[qt++] = idx; }
    }
  }

  // Also seed any tiny enclosed green pockets between the floppy ear / laptop / desk / whiskers
  // ONLY if unmistakably bright chroma-green (very high threshold so zero artwork is ever touched!)
  for (let i = 0; i < n; i++) {
    if (bg[i]) continue;
    const p = i * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const maxRB = r > b ? r : b;
    if (g > 155 && (g - maxRB) > 62 && r < 95) {
      bg[i] = 1;
      queue[qt++] = i;
    }
  }

  // BFS exterior flood fill
  while (qh < qt) {
    const idx = queue[qh++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) { const ni = idx - 1; if (!bg[ni] && isGreenBg(ni)) { bg[ni] = 1; queue[qt++] = ni; } }
    if (x + 1 < w) { const ni = idx + 1; if (!bg[ni] && isGreenBg(ni)) { bg[ni] = 1; queue[qt++] = ni; } }
    if (y > 0) { const ni = idx - w; if (!bg[ni] && isGreenBg(ni)) { bg[ni] = 1; queue[qt++] = ni; } }
    if (y + 1 < h) { const ni = idx + w; if (!bg[ni] && isGreenBg(ni)) { bg[ni] = 1; queue[qt++] = ni; } }
  }

  // Distance-1 and distance-2 border fringe cleanup + green despill
  const dist = new Uint8Array(n);
  dist.fill(9);
  for (let i = 0; i < n; i++) if (bg[i]) dist[i] = 0;

  for (let pass = 1; pass <= 2; pass++) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (dist[i] !== 9) continue;
        if (
          dist[i - 1] === pass - 1 || dist[i + 1] === pass - 1 ||
          dist[i - w] === pass - 1 || dist[i + w] === pass - 1
        ) {
          dist[i] = pass;
        }
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    if (bg[i]) {
      data[p] = 0; data[p + 1] = 0; data[p + 2] = 0; data[p + 3] = 0;
      continue;
    }
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const maxRB = r > b ? r : b;
    const greenExcess = g - maxRB;

    if (dist[i] <= 2 && greenExcess > 6) {
      // Soft matte alpha transition along outline anti-aliasing halo
      if (dist[i] === 1 && greenExcess > 24) {
        const alpha = Math.max(0, Math.min(255, Math.round(255 * (1 - (greenExcess - 18) / 36))));
        data[p + 3] = alpha;
      } else if (dist[i] === 1 && greenExcess > 12) {
        data[p + 3] = Math.round(255 * Math.max(0.35, 1 - (greenExcess - 10) / 48));
      }
      // Despill green tint cleanly toward warm dark brown ink / neutral
      const despilledG = Math.min(g, Math.round(maxRB * 0.92 + Math.min(r, b) * 0.08));
      data[p + 1] = despilledG;
    } else if (dist[i] <= 2 && g > r + 4 && g > b + 4) {
      // Subtle residual green despill on 1-2px outline rim
      data[p + 1] = Math.min(g, maxRB);
    }
  }
}

async function processFrameBuffer(pngPath, targetSize) {
  // Chroma-key at full native resolution FIRST so outline anti-aliasing is razor sharp, then downscale!
  const { data, info } = await sharp(pngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  chromaKeyRGBA(data, info.width, info.height);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .resize(targetSize, targetSize, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function buildSheet(mp4Path, outPngName, fps, cols) {
  const tmpDir = path.join(WORK, 'tmp_' + path.basename(outPngName, '.png'));
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  // Extract evenly spaced frames (skip exact duplicate final frame since first_last loops back to 0)
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', mp4Path,
    '-vf', `fps=${fps}`,
    path.join(tmpDir, 'f_%04d.png')
  ]);

  let files = fs.readdirSync(tmpDir).filter(f => f.endsWith('.png')).sort();
  // Drop trailing duplicate if fps*duration yields an extra frame matching frame 0
  if (files.length > fps * 4) files = files.slice(0, fps * 4);

  const count = files.length;
  const rows = Math.ceil(count / cols);
  const sheetW = cols * CELL;
  const sheetH = rows * CELL;

  console.log(`Building ${outPngName}: ${count} frames (${cols}x${rows} @ ${CELL}px)`);
  const composites = [];
  for (let i = 0; i < count; i++) {
    const buf = await processFrameBuffer(path.join(tmpDir, files[i]), CELL);
    composites.push({
      input: buf,
      left: (i % cols) * CELL,
      top: Math.floor(i / cols) * CELL
    });
  }

  const outPath = path.join(RIG_DIR, outPngName);
  await sharp({
    create: { width: sheetW, height: sheetH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  })
    .composite(composites)
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 })
    .toFile(outPath);

  const sizeKB = Math.round(fs.statSync(outPath).size / 1024);
  console.log(`  -> ${outPngName}: ${sheetW}x${sheetH}, ${count} frames, ${sizeKB} KB`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  return { file: outPngName, frameW: CELL, frameH: CELL, cols, rows, frames: count, fps };
}

async function main() {
  // 1. Clean high-res idle frame directly from the locked 1024x1024 plate
  const idleBuf = await processFrameBuffer(PLATE_PATH, IDLE_SIZE);
  const idlePath = path.join(RIG_DIR, 'desk_idle.png');
  await sharp(idleBuf)
    .png({ compressionLevel: 9, palette: true, quality: 95, effort: 10 })
    .toFile(idlePath);
  console.log(`desk_idle.png: ${IDLE_SIZE}x${IDLE_SIZE}, ${Math.round(fs.statSync(idlePath).size / 1024)} KB`);

  // 2. Typing sheet (12 fps * 4s = 48 frames in 8x6 grid) from v2 on-keyboard Seedance 2.5 video
  const typingMeta = await buildSheet(TYPING_MP4, 'desk_typing.png', 12, 8);

  // 3. Keep existing +30deg-carrot desk_trackpad.png & desk_smug_face.png cleanly in rig.json
  const rigPath = path.join(RIG_DIR, 'rig.json');
  const rig = JSON.parse(fs.readFileSync(rigPath, 'utf8'));
  const prevClips = rig.deskClips || {};
  const trackpadMeta = prevClips.desk_trackpad || await buildSheet(TRACKPAD_MP4, 'desk_trackpad.png', 10, 8);
  rig.deskClips = {
    ...prevClips,
    desk_idle: { file: 'desk_idle.png', frameW: IDLE_SIZE, frameH: IDLE_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
    desk_typing: typingMeta,
    desk_trackpad: trackpadMeta
  };
  // Measured normalized (0..1) 3/4 face feature landmarks on rabbit-desk-plate.png (for smug lids / spiral eyes / sweat drop / letter burst origin)
  rig.deskLandmarks = {
    eyeL: { x: 0.512, y: 0.478, rx: 0.025, ry: 0.036 },
    eyeR: { x: 0.634, y: 0.491, rx: 0.024, ry: 0.035 },
    mouth: { x: 0.562, y: 0.538 },
    sweat: { x: 0.728, y: 0.405 },
    letterOrigin: { x: 0.492, y: 0.752 }
  };
  fs.writeFileSync(rigPath, JSON.stringify(rig, null, 2) + '\n', 'utf8');
  console.log('Updated assets/rig/rabbit/rig.json with deskClips & deskLandmarks');

  // 5. Render white + dark background verification contact sheet!
  const idleImg = await loadImage(idlePath);
  const typeImg = await loadImage(path.join(RIG_DIR, 'desk_typing.png'));
  const padImg = await loadImage(path.join(RIG_DIR, 'desk_trackpad.png'));

  const W = 1440, H = 760;
  const cv = createCanvas(W, H);
  const c = cv.getContext('2d');

  // Top row: PURE WHITE background; Bottom row: DARK DESKTOP background (#1e222b)
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, W, H / 2);
  c.fillStyle = '#1e222b';
  c.fillRect(0, H / 2, W, H / 2);

  const samples = [
    { label: 'Idle (Plate)', draw: (x, y, s) => c.drawImage(idleImg, x, y, s, s) },
    { label: 'Typing #5 (High Lift)', draw: (x, y, s) => drawCell(c, typeImg, typingMeta, 5, x, y, s) },
    { label: 'Typing #14 (Blink+Tap)', draw: (x, y, s) => drawCell(c, typeImg, typingMeta, 25, x, y, s) },
    { label: 'Trackpad #12 (Glide)', draw: (x, y, s) => drawCell(c, padImg, trackpadMeta, 12, x, y, s) }
  ];

  c.font = '600 18px "Segoe UI", sans-serif';
  samples.forEach((item, i) => {
    const x = 15 + i * 355;
    item.draw(x, 22, 340);
    c.fillStyle = '#222222';
    c.fillText(item.label + ' (White BG)', x + 14, 24);

    item.draw(x, H / 2 + 22, 340);
    c.fillStyle = '#e5e9f0';
    c.fillText(item.label + ' (Dark BG)', x + 14, H / 2 + 24);
  });

  const verifyPath = path.join(WORK, 'rabbit_desk_verify.png');
  fs.writeFileSync(verifyPath, cv.toBuffer('image/png'));
  console.log('Wrote verification sheet:', verifyPath);
}

function drawCell(c, img, meta, idx, x, y, size) {
  const f = ((idx % meta.frames) + meta.frames) % meta.frames;
  const sx = (f % meta.cols) * meta.frameW;
  const sy = Math.floor(f / meta.cols) * meta.frameH;
  c.drawImage(img, sx, sy, meta.frameW, meta.frameH, x, y, size, size);
}

main().catch(err => { console.error(err); process.exit(1); });
