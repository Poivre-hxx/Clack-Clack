'use strict';
// Extracts all transparent assets for the 3/4 Desk German Shepherd (德牧 · 毛绒树枝抱枕触摸屏办公):
//   - shepherd_empty_desk.png     (480x480 — shared 工位 A curved beige desk + matte-silver laptop)
//   - shepherd_lid_front.png      (480x480 — smooth anti-aliased matte-silver lid for 3D touchscreen occlusion & shake)
//   - shepherd_behind_laptop.png  (480x480 — curved beige desk strip behind lid for zero-ghost laptop shake)
//   - shepherd_body.png           (360x360 — seated upper body behind desk with seamless extended neck overlap plug)
//   - shepherd_head.png           (360x360 — upright head + radar ears + slim plush bolster twig pillow w/ heart tag)
//   - shepherd_dizzy_head.png     (360x360 — 12x flustered folded airplane-ears + dizzy blush + plush pillow)
//   - shepherd_typing.png         (48 frames @ 360x360, 8x6 — Seedance 2.5 pillow-bonk-keyboard loop)
// Writes assets/rig/shepherd/rig.json + .work/shepherd_rig_verify.png.

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const sharp = require('sharp');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const ROOT = path.join(__dirname, '..');
const WORK = path.join(ROOT, '.work');
const RIG_DIR = path.join(ROOT, 'assets', 'rig', 'shepherd');
const POM_RIG_DIR = path.join(ROOT, 'assets', 'rig', 'pomeranian');

const SLIM_RAW = path.join(WORK, 'shepherd_v2_raw.png');
const DIZZY_RAW = path.join(WORK, 'shepherd_dizzy_v2_raw.png');
const PLATE_REF = path.join(WORK, 'shepherd_desk_plate_v2_low.png');
const TYPING_MP4 = path.join(WORK, 'seedance-sources', 'studio', 'shepherd-desk-typing-v2-s25.mp4');

const DESK_SIZE = 480;
const PART_SIZE = 360;
const CELL = 360;

// Exact locked placement matching shepherd_desk_plate_v2_low.png (1024x1024):
// Seated lower behind the curved desk (hides front leg-split lines cleanly below desk back rim!).
const LOCKED_SHEPHERD = {
  x: 165 / 1024,
  y: 184 / 1024,
  size: 815 / 1024,
  // Neck rotation pivot inside shepherd_head.png normalized [0..1] coordinates
  neckPivotX: 488 / 1024,
  neckPivotY: 572 / 1024
};

function chromaKeyRGBA(data, w, h) {
  const n = w * h;
  const bg = new Uint8Array(n);
  const q = new Int32Array(n);
  let qh = 0, qt = 0;

  const isGreenBg = (idx) => {
    const p = idx * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const maxRB = r > b ? r : b;
    return g > 110 && (g - maxRB) > 34 && g > r * 1.32 && g > b * 1.15;
  };

  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      const idx = y * w + x;
      if (!bg[idx] && isGreenBg(idx)) { bg[idx] = 1; q[qt++] = idx; }
    }
  }
  for (let y = 1; y < h - 1; y++) {
    for (const x of [0, w - 1]) {
      const idx = y * w + x;
      if (!bg[idx] && isGreenBg(idx)) { bg[idx] = 1; q[qt++] = idx; }
    }
  }
  // Seed enclosed pure green-screen holes (e.g. tiny triangle between laptop lid and pillow):
  // Pure chroma green has r < 95 and g - max(r, b) > 58, completely distinct from the warm yellow-green leaves (r > 130, g - r < 30)!
  for (let i = 0; i < n; i++) {
    if (bg[i]) continue;
    const p = i * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const maxRB = r > b ? r : b;
    if (g > 150 && (g - maxRB) > 58 && r < 95) {
      bg[i] = 1;
      q[qt++] = i;
    }
  }
  while (qh < qt) {
    const idx = q[qh++];
    const x = idx % w, y = (idx - x) / w;
    if (x > 0 && !bg[idx - 1] && isGreenBg(idx - 1)) { bg[idx - 1] = 1; q[qt++] = idx - 1; }
    if (x + 1 < w && !bg[idx + 1] && isGreenBg(idx + 1)) { bg[idx + 1] = 1; q[qt++] = idx + 1; }
    if (y > 0 && !bg[idx - w] && isGreenBg(idx - w)) { bg[idx - w] = 1; q[qt++] = idx - w; }
    if (y + 1 < h && !bg[idx + w] && isGreenBg(idx + w)) { bg[idx + w] = 1; q[qt++] = idx + w; }
  }

  const dist = new Uint8Array(n);
  dist.fill(9);
  for (let i = 0; i < n; i++) if (bg[i]) dist[i] = 0;
  for (let pass = 1; pass <= 2; pass++) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (dist[i] === 9 && (dist[i - 1] === pass - 1 || dist[i + 1] === pass - 1 || dist[i - w] === pass - 1 || dist[i + w] === pass - 1)) {
          dist[i] = pass;
        }
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    if (bg[i]) { data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0; continue; }
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const maxRB = r > b ? r : b;
    const greenExcess = g - maxRB;
    if (dist[i] <= 2 && greenExcess > 6) {
      if (dist[i] === 1 && greenExcess > 24) {
        data[p + 3] = Math.max(0, Math.min(255, Math.round(255 * (1 - (greenExcess - 18) / 36))));
      } else if (dist[i] === 1 && greenExcess > 12) {
        data[p + 3] = Math.round(255 * Math.max(0.35, 1 - (greenExcess - 10) / 48));
      }
      data[p + 1] = Math.min(g, Math.round(maxRB * 0.92 + Math.min(r, b) * 0.08));
    } else if (dist[i] <= 2 && g > r + 4 && g > b + 4) {
      data[p + 1] = Math.min(g, maxRB);
    }
  }
}

async function chromaKeyRawBuffer(pngPath) {
  const { data, info } = await sharp(pngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  chromaKeyRGBA(data, info.width, info.height);
  return { data, width: info.width, height: info.height };
}

// Exact polyline tracing cleanly beneath the plush bolster pillow & heart cloth tag on shepherd_v2_raw.png (no dark chin blob!)
const SPLIT_PTS = [
  [0, 640],
  [336, 616],
  [395, 594],
  [455, 606],
  [512, 622],
  [566, 644],
  [568, 668],
  [630, 686],
  [648, 656],
  [708, 672],
  [1024, 672]
];

function splitYAt(x) {
  for (let i = 0; i < SPLIT_PTS.length - 1; i++) {
    const [x0, y0] = SPLIT_PTS[i];
    const [x1, y1] = SPLIT_PTS[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / Math.max(1e-6, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return 650;
}

function extractHeadRGBA(src, w, h) {
  const out = Buffer.from(src);
  for (let x = 0; x < w; x++) {
    const yCut = splitYAt(x * (1024 / w)) * (h / 1024);
    for (let y = Math.max(0, Math.floor(yCut) - 2); y < h; y++) {
      const p = (y * w + x) * 4;
      if (y > yCut + 1) {
        out[p + 3] = 0;
      } else if (y > yCut - 1) {
        const keep = Math.max(0, Math.min(1, (yCut + 1 - y) / 2));
        out[p + 3] = Math.round(out[p + 3] * keep);
      }
    }
  }
  return out;
}

async function buildHeadAndBodyLayers() {
  const slim = await chromaKeyRawBuffer(SLIM_RAW);
  const W = slim.width, H = slim.height; // 1024x1024

  // 1. Head + Radar Ears + Plush Bolster Pillow (shepherd_head.png)
  const headRGBA = extractHeadRGBA(slim.data, W, H);
  const headOut = path.join(RIG_DIR, 'shepherd_head.png');
  await sharp(headRGBA, { raw: { width: W, height: H, channels: 4 } })
    .resize(PART_SIZE, PART_SIZE, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(headOut);

  // Measure exact eye ellipses on shepherd_v2_raw.png (big glossy dark-cocoa pupils + golden amber lower crescent!)
  const measureEye = (x0, x1, y0, y1) => {
    let minX = W, maxX = 0, minY = H, maxY = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = (y * W + x) * 4;
        const r = slim.data[p], g = slim.data[p + 1], b = slim.data[p + 2], a = slim.data[p + 3];
        const isDarkPupil = a > 200 && r < 95 && g < 65 && b < 55;
        const isAmber = a > 200 && r > 175 && g > 125 && b < 95 && (r - b) > 90;
        if (isDarkPupil || isAmber) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    // Inset slightly so ellipse sits strictly INSIDE the dark-brown outer eye ring
    return {
      x: +(((minX + maxX) * 0.5) / W).toFixed(4),
      y: +(((minY + maxY) * 0.5) / H).toFixed(4),
      rx: +((((maxX - minX + 1) * 0.5) / W) * 0.88).toFixed(4),
      ry: +((((maxY - minY + 1) * 0.5) / H) * 0.88).toFixed(4)
    };
  };
  const eyeL = measureEye(330, 415, 345, 450);
  const eyeR = measureEye(475, 570, 355, 460);
  console.log('Measured shepherd_v2 eye ellipses:', { eyeL, eyeR });

  // 2. Seated Upper Body + Tail with seamless extended neck/shoulder plug behind head & pillow (shepherd_body.png)
  const bodyCv = createCanvas(W, H);
  const bc = bodyCv.getContext('2d');

  // Paint seamless rounded neck/shoulder overlap plug FIRST (sits behind the pillow & chin, so ±18° rotation NEVER shows a gap!)
  bc.save();
  bc.fillStyle = '#736557'; // exact Shepherd charcoal-brown neck/shoulder coat
  bc.strokeStyle = '#402015';
  bc.lineWidth = 11;
  bc.lineJoin = 'round';
  bc.beginPath();
  bc.moveTo(334, 650);
  bc.quadraticCurveTo(336, 515, 492, 508);
  bc.quadraticCurveTo(648, 515, 656, 668);
  bc.lineTo(656, 710);
  bc.lineTo(334, 710);
  bc.closePath();
  bc.fill();
  bc.stroke();

  // Warm tan center chest fluff extending smoothly up into the neck plug
  bc.fillStyle = '#ebb67b';
  bc.beginPath();
  bc.moveTo(368, 670);
  bc.quadraticCurveTo(384, 540, 472, 536);
  bc.quadraticCurveTo(560, 540, 588, 665);
  bc.closePath();
  bc.fill();
  bc.restore();

  // Overlay the exact lower body pixels below the pillow/chin contour!
  const lowerRGBA = Buffer.from(slim.data);
  for (let x = 0; x < W; x++) {
    const yCut = splitYAt(x * (1024 / W)) * (H / 1024) - 2;
    for (let y = 0; y < Math.min(H, Math.ceil(yCut)); y++) {
      lowerRGBA[(y * W + x) * 4 + 3] = 0;
    }
  }
  const lowerPng = await sharp(lowerRGBA, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const lowerImg = await loadImage(lowerPng);
  bc.drawImage(lowerImg, 0, 0);

  const bodyOut = path.join(RIG_DIR, 'shepherd_body.png');
  await sharp(bodyCv.toBuffer('image/png'))
    .resize(PART_SIZE, PART_SIZE, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(bodyOut);

  // 3. Airplane-ears dizzy head + pillow (shepherd_dizzy_head.png)
  const dizzy = await chromaKeyRawBuffer(DIZZY_RAW);
  const dizzyHeadRGBA = extractHeadRGBA(dizzy.data, dizzy.width, dizzy.height);
  const dizzyOut = path.join(RIG_DIR, 'shepherd_dizzy_head.png');
  await sharp(dizzyHeadRGBA, { raw: { width: dizzy.width, height: dizzy.height, channels: 4 } })
    .resize(PART_SIZE, PART_SIZE, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(dizzyOut);

  console.log('shepherd_head.png:', Math.round(fs.statSync(headOut).size / 1024), 'KB');
  console.log('shepherd_body.png:', Math.round(fs.statSync(bodyOut).size / 1024), 'KB');
  console.log('shepherd_dizzy_head.png:', Math.round(fs.statSync(dizzyOut).size / 1024), 'KB');
  return { eyeL, eyeR };
}

async function copySharedDeskLayers() {
  // Reuse the exact pixel-perfect, anti-aliased 工位 A desk & matte-silver bitten-carrot laptop lid!
  for (const [srcName, dstName] of [
    ['pom_empty_desk.png', 'shepherd_empty_desk.png'],
    ['pom_lid_front.png', 'shepherd_lid_front.png'],
    ['pom_behind_laptop.png', 'shepherd_behind_laptop.png']
  ]) {
    fs.copyFileSync(path.join(POM_RIG_DIR, srcName), path.join(RIG_DIR, dstName));
  }
}

async function buildTypingSheet() {
  if (!fs.existsSync(TYPING_MP4)) {
    console.log('Skipping shepherd_typing.png (MP4 not downloaded yet):', TYPING_MP4);
    return null;
  }
  const tmpDir = path.join(WORK, 'tmp_shepherd_typing');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const fps = 12, cols = 8;
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', TYPING_MP4,
    '-vf', `fps=${fps}`,
    path.join(tmpDir, 'f_%04d.png')
  ]);

  let files = fs.readdirSync(tmpDir).filter(f => f.endsWith('.png')).sort();
  if (files.length > fps * 4) files = files.slice(0, fps * 4);

  const count = files.length;
  const rows = Math.ceil(count / cols);
  const sheetW = cols * CELL, sheetH = rows * CELL;
  console.log(`Building shepherd_typing.png: ${count} frames (${cols}x${rows} @ ${CELL}px)`);

  // Compute exact target tan-fur & coat mean RGB from the reference Idle plate (shepherd_desk_plate_v2_low.png)
  // so every typing frame is per-frame color-calibrated to match Idle with ZERO warm/red video-codec shift!
  const measureTanFurMean = (data, w, h) => {
    let sr = 0, sg = 0, sb = 0, cnt = 0;
    const x0 = Math.round(w * 0.34), x1 = Math.round(w * 0.78);
    const y0 = Math.round(h * 0.30), y1 = Math.round(h * 0.78);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * w + x) * 4;
        if (data[p + 3] < 200) continue;
        const r = data[p], g = data[p + 1], b = data[p + 2];
        // Warm tan cheek/chest fur (distinct from beige desk y>0.78, silver laptop r-b<25, green leaves g>r-10)
        if (r >= 200 && g >= 145 && g <= 215 && b >= 95 && b <= 155 && (r - b) >= 75 && (r - g) >= 28) {
          sr += r; sg += g; sb += b; cnt++;
        }
      }
    }
    return cnt > 200 ? [sr / cnt, sg / cnt, sb / cnt] : null;
  };

  let targetTan = null;
  if (fs.existsSync(PLATE_REF)) {
    const ref = await chromaKeyRawBuffer(PLATE_REF);
    targetTan = measureTanFurMean(ref.data, ref.width, ref.height);
    console.log('Reference Idle tan-fur RGB:', targetTan && targetTan.map(v => Math.round(v)));
  }

  const calibrateFrameColor = (data, w, h) => {
    if (!targetTan) return;
    const curTan = measureTanFurMean(data, w, h);
    if (!curTan) return;
    const dr = Math.max(-18, Math.min(18, targetTan[0] - curTan[0]));
    const dg = Math.max(-28, Math.min(28, targetTan[1] - curTan[1]));
    const db = Math.max(-18, Math.min(18, targetTan[2] - curTan[2]));
    if (Math.abs(dr) < 1.5 && Math.abs(dg) < 1.5 && Math.abs(db) < 1.5) return;
    const x0 = Math.round(w * 0.25), x1 = Math.round(w * 0.88);
    const y0 = Math.round(h * 0.16), y1 = Math.round(h * 0.80);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * w + x) * 4;
        if (data[p + 3] < 180) continue;
        const r = data[p], g = data[p + 1], b = data[p + 2];
        // Apply ONLY to Shepherd's warm tan fur & charcoal-brown coat (never neutral silver laptop, dark outline, white tag, or green leaves!)
        const isTanFur = r >= 185 && g >= 130 && g <= 220 && b >= 85 && b <= 165 && (r - b) >= 62 && (r - g) >= 22;
        const isDarkCoat = r >= 90 && r <= 170 && g >= 75 && g <= 145 && b >= 60 && b <= 120 && (r - b) >= 18 && (r - g) >= 8;
        if (isTanFur) {
          data[p] = Math.max(0, Math.min(255, Math.round(r + dr)));
          data[p + 1] = Math.max(0, Math.min(255, Math.round(g + dg)));
          data[p + 2] = Math.max(0, Math.min(255, Math.round(b + db)));
        } else if (isDarkCoat) {
          data[p] = Math.max(0, Math.min(255, Math.round(r + dr * 0.45)));
          data[p + 1] = Math.max(0, Math.min(255, Math.round(g + dg * 0.45)));
          data[p + 2] = Math.max(0, Math.min(255, Math.round(b + db * 0.45)));
        }
      }
    }
  };

  const composites = [];
  for (let i = 0; i < count; i++) {
    const raw = await chromaKeyRawBuffer(path.join(tmpDir, files[i]));
    calibrateFrameColor(raw.data, raw.width, raw.height);
    const buf = await sharp(raw.data, { raw: { width: raw.width, height: raw.height, channels: 4 } })
      .resize(CELL, CELL, { kernel: 'lanczos3' })
      .png({ compressionLevel: 9 })
      .toBuffer();
    composites.push({ input: buf, left: (i % cols) * CELL, top: Math.floor(i / cols) * CELL });
  }

  const outPath = path.join(RIG_DIR, 'shepherd_typing.png');
  await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(composites)
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 })
    .toFile(outPath);

  console.log(`  -> shepherd_typing.png: ${sheetW}x${sheetH}, ${count} frames, ${Math.round(fs.statSync(outPath).size / 1024)} KB`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  return { file: 'shepherd_typing.png', frameW: CELL, frameH: CELL, cols, rows, frames: count, fps };
}

async function main() {
  fs.mkdirSync(RIG_DIR, { recursive: true });
  await copySharedDeskLayers();
  const headEyes = await buildHeadAndBodyLayers();
  const typingMeta = await buildTypingSheet();

  const deskClips = {
    shepherd_empty_desk: { file: 'shepherd_empty_desk.png', frameW: DESK_SIZE, frameH: DESK_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
    shepherd_lid_front: { file: 'shepherd_lid_front.png', frameW: DESK_SIZE, frameH: DESK_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
    shepherd_behind_laptop: { file: 'shepherd_behind_laptop.png', frameW: DESK_SIZE, frameH: DESK_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
    shepherd_body: { file: 'shepherd_body.png', frameW: PART_SIZE, frameH: PART_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
    shepherd_head: { file: 'shepherd_head.png', frameW: PART_SIZE, frameH: PART_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
    shepherd_dizzy_head: { file: 'shepherd_dizzy_head.png', frameW: PART_SIZE, frameH: PART_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 }
  };
  if (typingMeta) deskClips.shepherd_typing = typingMeta;

  const rig = {
    pet: 'shepherd',
    lockedBody: LOCKED_SHEPHERD,
    headEyes,
    deskClips,
    deskLandmarks: {
      letterOrigin: { x: 0.455, y: 0.725 }
    }
  };
  fs.writeFileSync(path.join(RIG_DIR, 'rig.json'), JSON.stringify(rig, null, 2) + '\n', 'utf8');
  console.log('Saved assets/rig/shepherd/rig.json!');

  // Visual verification contact sheet (Idle Upright, Rare Head Tilt +14deg, Mouse Poke Top-Right, Mouse Poke Bottom-Left, Airplane-Ears Dizzy)
  const deskImg = await loadImage(path.join(RIG_DIR, 'shepherd_empty_desk.png'));
  const lidImg = await loadImage(path.join(RIG_DIR, 'shepherd_lid_front.png'));
  const bodyImg = await loadImage(path.join(RIG_DIR, 'shepherd_body.png'));
  const headImg = await loadImage(path.join(RIG_DIR, 'shepherd_head.png'));
  const dizzyImg = await loadImage(path.join(RIG_DIR, 'shepherd_dizzy_head.png'));

  const W = 1750, H = 760;
  const cv = createCanvas(W, H);
  const c = cv.getContext('2d');
  c.fillStyle = '#5362c9'; c.fillRect(0, 0, W, H / 2);
  c.fillStyle = '#f3f4ee'; c.fillRect(0, H / 2, W, H / 2);

  const drawShepPose = (x, y, s, rotDeg, shiftX, shiftY, dizzy) => {
    const bx = x + LOCKED_SHEPHERD.x * s;
    const by = y + LOCKED_SHEPHERD.y * s;
    const bs = LOCKED_SHEPHERD.size * s;
    // Plane 0: upper body behind desk
    c.save();
    c.beginPath(); c.rect(x, y, s, s * 0.86); c.clip();
    c.drawImage(bodyImg, bx, by, bs, bs);
    c.restore();
    // Plane 1: curved desk + keyboard base
    c.drawImage(deskImg, x, y, s, s);
    // Plane 2: independent rotating head + plush bolster pillow around neck pivot!
    const px = bx + LOCKED_SHEPHERD.neckPivotX * bs;
    const py = by + LOCKED_SHEPHERD.neckPivotY * bs;
    c.save();
    c.translate(px + shiftX, py + shiftY);
    c.rotate((rotDeg * Math.PI) / 180);
    c.translate(-px, -py);
    c.drawImage(dizzy ? dizzyImg : headImg, bx, by, bs, bs);
    c.restore();
    // Plane 3: smooth anti-aliased matte-silver laptop lid IN FRONT for true 3D touchscreen occlusion!
    c.drawImage(lidImg, x, y, s, s);
  };

  const panels = [
    { label: '1. Idle Upright',           fn: (x, y, s) => drawShepPose(x, y, s, 0, 0, 0, false) },
    { label: '2. Rare Head Tilt (+14deg)', fn: (x, y, s) => drawShepPose(x, y, s, 14, 0, 0, false) },
    { label: '3. Mouse Poke Top-Right',    fn: (x, y, s) => drawShepPose(x, y, s, 12, -10, -10, false) },
    { label: '4. Mouse Poke Bottom-Left',  fn: (x, y, s) => drawShepPose(x, y, s, -15, -18, 12, false) },
    { label: '5. 12x Airplane-Ears Dizzy', fn: (x, y, s) => drawShepPose(x, y, s, -5, 0, 2, true) }
  ];
  c.font = 'bold 17px sans-serif';
  panels.forEach((p, i) => {
    const x = 10 + i * 346;
    p.fn(x, 26, 336);
    c.fillStyle = '#fff'; c.fillText(p.label, x + 12, 24);
    p.fn(x, H / 2 + 26, 336);
    c.fillStyle = '#222'; c.fillText(p.label + ' (Light)', x + 12, H / 2 + 24);
  });
  fs.writeFileSync(path.join(WORK, 'shepherd_rig_verify.png'), cv.toBuffer('image/png'));
  console.log('Wrote .work/shepherd_rig_verify.png');
}

main().catch(err => { console.error(err); process.exit(1); });
