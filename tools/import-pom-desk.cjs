'use strict';
// Extracts all transparent assets for the 3/4 Desk Pomeranian (奶团博美 · 站电脑打滚 + 触控板磁力漂移):
//   - pom_empty_desk.png      (480x480 — exact 工位 A empty curved desk + full open laptop keyboard & trackpad)
//   - pom_lid_front.png       (480x480 — matte-silver +30deg bitten-carrot lid ONLY for 3D occlusion & laptop shake)
//   - pom_behind_laptop.png   (480x480 — curved beige desk strip behind lid for zero-ghost laptop shake)
//   - pom_body.png            (320x320 — crisp official fluffy white Pomeranian snowball for Idle & real-time drift)
//   - pom_dizzy_face.png      (320x320 — Seedream 5.5 dizzy blush + wobbly tongue + dizzy pink cloud hairclip patch)
//   - pom_typing.png          (48 frames @ 360x360, 8x6 — Seedance 2.5 rolling-on-keyboard typing loop)
// Writes assets/rig/pomeranian/rig.json + .work/pom_desk_verify.png (white + dark BG check).

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const sharp = require('sharp');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const ROOT = path.join(__dirname, '..');
const WORK = path.join(ROOT, '.work');
const RIG_DIR = path.join(ROOT, 'assets', 'rig', 'pomeranian');

const EMPTY_DESK_SRC = path.join(WORK, 'pom-empty-desk.png');
const LID_FRONT_SRC = path.join(WORK, 'pom_lid_front_1024.png');
const POM_SOLO_SRC = path.join(WORK, 'pom_solo_clean.png');
const DIZZY_PLATE_SRC = path.join(WORK, 'pom-dizzy-plate.png');
const TYPING_MP4 = path.join(WORK, 'seedance-sources', 'studio', 'pom-desk-typing-big-s25.mp4');

const DESK_SIZE = 480;
const BODY_SIZE = 320;
const CELL = 360;

// Exact native +30% composite layout used in pom-desk-plate-big.png (1024x1024)
const LOCKED_POM = { x: 236 / 1024, y: 321 / 1024, size: 588 / 1024 };
// Original 1.0x layout where pom-dizzy-plate.png was generated (for exact dizzy face crop!)
const DIZZY_SRC_POM = { x: 292 / 1024, y: 434 / 1024, size: 452 / 1024 };

function chromaKeyRGBA(data, w, h) {
  const n = w * h;
  const bg = new Uint8Array(n);
  const queue = new Int32Array(n);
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
      if (!bg[idx] && isGreenBg(idx)) { bg[idx] = 1; queue[qt++] = idx; }
    }
  }
  for (let y = 1; y < h - 1; y++) {
    for (const x of [0, w - 1]) {
      const idx = y * w + x;
      if (!bg[idx] && isGreenBg(idx)) { bg[idx] = 1; queue[qt++] = idx; }
    }
  }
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

  while (qh < qt) {
    const idx = queue[qh++];
    const x = idx % w, y = (idx - x) / w;
    if (x > 0 && !bg[idx - 1] && isGreenBg(idx - 1)) { bg[idx - 1] = 1; queue[qt++] = idx - 1; }
    if (x + 1 < w && !bg[idx + 1] && isGreenBg(idx + 1)) { bg[idx + 1] = 1; queue[qt++] = idx + 1; }
    if (y > 0 && !bg[idx - w] && isGreenBg(idx - w)) { bg[idx - w] = 1; queue[qt++] = idx - w; }
    if (y + 1 < h && !bg[idx + w] && isGreenBg(idx + w)) { bg[idx + w] = 1; queue[qt++] = idx + w; }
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

async function chromaKeyAndResize(pngPath, targetSize, postProcess) {
  const { data, info } = await sharp(pngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  chromaKeyRGBA(data, info.width, info.height);
  if (postProcess) postProcess(data, info.width, info.height);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .resize(targetSize, targetSize, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// Removes ONLY the large pale-pink tummy oval (and its thin dusty-rose ring) from rolling
// Pomeranian frames, turning it into seamless pure white fur while preserving 100% of the
// dark-brown outlined white stubby tail, pink paw beans, pink tongue, ears, hairclip, and desk.
function removePomBellyPinkRGBA(data, w, h) {
  const n = w * h;
  const seed = new Uint8Array(n);
  const xMin = Math.round(w * 0.30), xMax = Math.round(w * 0.85);
  const yMin = Math.round(h * 0.48), yMax = Math.round(h * 0.80);

  // 1. Candidate pale-pink belly interior pixels (bright blush pink, never beige desk where g-b > 20)
  for (let y = yMin; y < yMax; y++) {
    for (let x = xMin; x < xMax; x++) {
      const i = y * w + x, p = i * 4;
      if (data[p + 3] < 200) continue;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      if (r >= 220 && g >= 195 && b >= 190 && (r - g) >= 8 && (r - b) >= 10 && (g - b) <= 18 && (b - g) <= 14) {
        seed[i] = 1;
      }
    }
  }

  // 2. Keep ONLY lower-body belly components (area >= 180 and centroid y >= 0.58 * h)
  //    Never touches the top pink cloud hairclip (centroid y <= 0.555 * h) or tiny paw beans.
  const vis = new Uint8Array(n);
  const belly = new Uint8Array(n);
  const q = new Int32Array(n);
  const expandQ = new Int32Array(n);
  const expandDist = new Uint8Array(n);
  expandDist.fill(255);
  let eqh = 0, eqt = 0;

  for (let y = yMin; y < yMax; y++) {
    for (let x = xMin; x < xMax; x++) {
      const start = y * w + x;
      if (!seed[start] || vis[start]) continue;
      let qh = 0, qt = 0, sy = 0;
      q[qt++] = start; vis[start] = 1;
      while (qh < qt) {
        const c = q[qh++];
        const cx = c % w, cy = (c - cx) / w;
        sy += cy;
        if (cx > xMin && seed[c - 1] && !vis[c - 1]) { vis[c - 1] = 1; q[qt++] = c - 1; }
        if (cx + 1 < xMax && seed[c + 1] && !vis[c + 1]) { vis[c + 1] = 1; q[qt++] = c + 1; }
        if (cy > yMin && seed[c - w] && !vis[c - w]) { vis[c - w] = 1; q[qt++] = c - w; }
        if (cy + 1 < yMax && seed[c + w] && !vis[c + w]) { vis[c + w] = 1; q[qt++] = c + w; }
      }
      const cyMean = sy / qt;
      if (qt >= 180 && cyMean >= h * 0.58) {
        for (let k = 0; k < qt; k++) {
          const idx = q[k];
          belly[idx] = 1;
          expandDist[idx] = 0;
          expandQ[eqt++] = idx;
        }
      }
    }
  }

  if (eqt === 0) return;

  // 3. BFS-expand up to 14px outward from the belly interior ONLY through the thin dusty-rose
  //    belly border ring & soft pink anti-alias fringe — stopping immediately at dark-brown
  //    tail/body outlines (r < 170 or g < 125 or lum < 145), pure white fur, gray laptop, or beige desk.
  const isBellyRing = (idx) => {
    const p = idx * 4;
    if (data[p + 3] < 200) return false;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    if (lum < 145 || r < 170 || g < 125 || b < 122) return false;
    // Must have rosy/pinkish tint (r > g, r > b) and NOT warm yellow-tan desk (g - b > 20)
    return (r - g) >= 4 && (r - b) >= 5 && (g - b) <= 20 && (b - g) <= 18;
  };

  while (eqh < eqt) {
    const c = expandQ[eqh++];
    const d = expandDist[c];
    if (d >= 14) continue;
    const cx = c % w, cy = (c - cx) / w;
    const tryN = (ni) => {
      if (expandDist[ni] !== 255) return;
      if (isBellyRing(ni)) {
        expandDist[ni] = d + 1;
        belly[ni] = 1;
        expandQ[eqt++] = ni;
      }
    };
    if (cx > xMin) tryN(c - 1);
    if (cx + 1 < xMax) tryN(c + 1);
    if (cy > yMin) tryN(c - w);
    if (cy + 1 < yMax) tryN(c + w);
  }

  // 4. Clean 1px residual warm-pink halo directly touching the erased belly mask (only very bright pixels)
  const halo = new Uint8Array(n);
  for (let y = yMin + 1; y < yMax - 1; y++) {
    for (let x = xMin + 1; x < xMax - 1; x++) {
      const i = y * w + x;
      if (belly[i]) continue;
      if (!(belly[i - 1] || belly[i + 1] || belly[i - w] || belly[i + w])) continue;
      const p = i * 4;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      if (data[p + 3] >= 200 && lum >= 195 && (r - g) >= 2 && (g - b) <= 18) {
        halo[i] = 1;
      }
    }
  }

  // 5. Paint erased belly + dusty-rose ring to pure seamless Pomeranian fur white (#FFFFFF)
  for (let i = 0; i < n; i++) {
    if (!belly[i] && !halo[i]) continue;
    const p = i * 4;
    data[p] = 255;
    data[p + 1] = 255;
    data[p + 2] = 255;
  }
}

function keepLargestComponent(mask, W, H) {
  const N = W * H;
  const vis = new Uint8Array(N);
  let best = null;
  const q = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    if (!mask[i] || vis[i]) continue;
    let qh = 0, qt = 0;
    q[qt++] = i; vis[i] = 1;
    while (qh < qt) {
      const cur = q[qh++];
      const x = cur % W, y = (cur - x) / W;
      if (x > 0 && mask[cur - 1] && !vis[cur - 1]) { vis[cur - 1] = 1; q[qt++] = cur - 1; }
      if (x + 1 < W && mask[cur + 1] && !vis[cur + 1]) { vis[cur + 1] = 1; q[qt++] = cur + 1; }
      if (y > 0 && mask[cur - W] && !vis[cur - W]) { vis[cur - W] = 1; q[qt++] = cur - W; }
      if (y + 1 < H && mask[cur + W] && !vis[cur + W]) { vis[cur + W] = 1; q[qt++] = cur + W; }
    }
    if (!best || qt > best.length) best = q.slice(0, qt);
  }
  const out = new Uint8Array(N);
  if (best) for (let k = 0; k < best.length; k++) out[best[k]] = 1;
  return out;
}

async function buildDeskAndLidLayers() {
  // 1. Clean 480x480 transparent empty desk + full open laptop
  const deskBuf = await chromaKeyAndResize(EMPTY_DESK_SRC, DESK_SIZE);
  const deskOut = path.join(RIG_DIR, 'pom_empty_desk.png');
  await sharp(deskBuf).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile(deskOut);

  // 2. Smooth anti-aliased 480x480 matte-silver laptop lid from pom_lid_front_1024.png (ZERO sawtooth!)
  const lidOut = path.join(RIG_DIR, 'pom_lid_front.png');
  await sharp(LID_FRONT_SRC)
    .resize(DESK_SIZE, DESK_SIZE, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(lidOut);

  // 3. Clean curved beige desk strip behind the laptop lid for zero-ghost laptop vibration
  const { data, info } = await sharp(deskBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const lidRaw = await sharp(lidOut).ensureAlpha().raw().toBuffer();
  const W = info.width, H = info.height, N = W * H;
  const behindRGBA = Buffer.alloc(N * 4);
  const sampleIdx = (Math.round(H * 0.89) * W + Math.round(W * 0.35)) * 4;
  const deskFill = [data[sampleIdx], data[sampleIdx + 1], data[sampleIdx + 2]];
  const deskBorder = [68, 6, 4];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (lidRaw[i * 4 + 3] < 40) continue;
      const nx = x / W;
      const topArchY = H * (0.768 + 0.14 * (nx - 0.32) * (nx - 0.32));
      const p = i * 4;
      if (y >= topArchY + 2) {
        behindRGBA[p] = deskFill[0]; behindRGBA[p + 1] = deskFill[1]; behindRGBA[p + 2] = deskFill[2]; behindRGBA[p + 3] = 255;
      } else if (y >= topArchY - 2) {
        behindRGBA[p] = deskBorder[0]; behindRGBA[p + 1] = deskBorder[1]; behindRGBA[p + 2] = deskBorder[2]; behindRGBA[p + 3] = 255;
      }
    }
  }

  const behindOut = path.join(RIG_DIR, 'pom_behind_laptop.png');
  await sharp(behindRGBA, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile(behindOut);

  console.log('pom_empty_desk.png:', Math.round(fs.statSync(deskOut).size / 1024), 'KB');
  console.log('pom_lid_front.png:', Math.round(fs.statSync(lidOut).size / 1024), 'KB');
  console.log('pom_behind_laptop.png:', Math.round(fs.statSync(behindOut).size / 1024), 'KB');
}

async function buildBodyAndDizzyFace() {
  // 1. Standalone 320x320 fluffy Pomeranian body with shorter, stubby straight-walled U-shaped paws
  //    (same clean uniform-thickness U-paw as v1, shortened from yTop=780 to yTop=804!)
  const soloImg = await loadImage(POM_SOLO_SRC);
  const SW = soloImg.width, SH = soloImg.height; // 960x960
  const bodyCv = createCanvas(SW, SH);
  const bc = bodyCv.getContext('2d');
  bc.drawImage(soloImg, 0, 0);

  // Erase old inward-curling ( ) paws while preserving the outer fur tufts and center belly line:
  bc.fillStyle = '#ffffff';
  bc.fillRect(372, 762, 216, 53); // wipe old tall upper arcs above outer fur tufts (y = 762..815)
  bc.fillRect(384, 814, 192, 20); // wipe lower interior strictly between outer paw walls (x = 384..576)
  bc.clearRect(384, 831, 68, 32);
  bc.clearRect(508, 831, 68, 32);

  // Clean dark horizontal belly line between the two paws (x = 450..510)
  bc.strokeStyle = '#402015';
  bc.lineWidth = 10.5;
  bc.lineCap = 'round';
  bc.beginPath();
  bc.moveTo(450, 835.5);
  bc.lineTo(510, 835.5);
  bc.stroke();

  // Draw two shorter, stubby straight-walled U-shaped paws (open top, zero inward curve, rounded bottom)
  const drawUPaw = (cx) => {
    const hw = 34;     // 68px wide total (left paw 384..452, right paw 508..576)
    const yTop = 804;  // shortened ~35% vs 780 — cute stubby vertical walls opening into chest fur
    const yArc = 824;  // start of smooth rounded U bottom
    const yBot = 850;  // bottom of rounded U paw

    bc.fillStyle = '#ffffff';
    bc.beginPath();
    bc.moveTo(cx - hw, yTop);
    bc.lineTo(cx - hw, yArc);
    bc.bezierCurveTo(cx - hw, yBot + 1, cx + hw, yBot + 1, cx + hw, yArc);
    bc.lineTo(cx + hw, yTop);
    bc.closePath();
    bc.fill();

    bc.strokeStyle = '#402015';
    bc.lineWidth = 10.5;
    bc.lineCap = 'round';
    bc.lineJoin = 'round';
    bc.beginPath();
    bc.moveTo(cx - hw, yTop);
    bc.lineTo(cx - hw, yArc);
    bc.bezierCurveTo(cx - hw, yBot + 1, cx + hw, yBot + 1, cx + hw, yArc);
    bc.lineTo(cx + hw, yTop);
    bc.stroke();
  };
  drawUPaw(418);
  drawUPaw(542);

  const bodyOut = path.join(RIG_DIR, 'pom_body.png');
  await sharp(bodyCv.toBuffer('image/png'))
    .resize(BODY_SIZE, BODY_SIZE, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(bodyOut);

  // Measure exact dark eye centers + sizes + white highlight dot offset on pom_body.png (320x320)
  const { data, info } = await sharp(bodyOut).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const findEye = (x0, x1, y0, y1) => {
    let sx = 0, sy = 0, cnt = 0, minX = 999, maxX = 0, minY = 999, maxY = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = (y * W + x) * 4;
        if (data[i + 3] > 200 && data[i] < 100 && data[i + 1] < 70 && data[i + 2] < 60) {
          sx += x; sy += y; cnt++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    return {
      x: +((sx / cnt) / W).toFixed(4),
      y: +((sy / cnt) / H).toFixed(4),
      rx: +(((maxX - minX + 1) * 0.5) / W).toFixed(4),
      ry: +(((maxY - minY + 1) * 0.5) / H).toFixed(4)
    };
  };
  const eyeL = findEye(115, 148, 108, 148);
  const eyeR = findEye(172, 205, 108, 148);
  console.log('Measured pom_body eyes:', { eyeL, eyeR });

  // 2. Crop & extract the dizzy inner face + dizzy cloud hairclip patch from pom-dizzy-plate.png aligned to pom_body.png!
  const cropX = Math.round(DIZZY_SRC_POM.x * 1024);
  const cropY = Math.round(DIZZY_SRC_POM.y * 1024);
  const cropSize = Math.round(DIZZY_SRC_POM.size * 1024);
  const dizzyCrop = await sharp(DIZZY_PLATE_SRC)
    .extract({ left: cropX, top: cropY, width: cropSize, height: cropSize })
    .resize(BODY_SIZE, BODY_SIZE, { kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const dd = dizzyCrop.data;
  // Soft mask covering ONLY the dizzy face (blush + swirl eyes + wobbly tongue: cx=0.50, cy=0.43, rx=0.25, ry=0.14)
  // PLUS the dizzy pink cloud hairclip on the right ear (cx=0.64, cy=0.27, rx=0.125, ry=0.095)!
  // Note: stays completely inside the white fur (never touches outer fur outline or green bg!)
  for (let y = 0; y < BODY_SIZE; y++) {
    for (let x = 0; x < BODY_SIZE; x++) {
      const nx = x / BODY_SIZE, ny = y / BODY_SIZE;
      const dFace = Math.hypot((nx - 0.50) / 0.255, (ny - 0.435) / 0.145);
      const dClip = Math.hypot((nx - 0.645) / 0.115, (ny - 0.268) / 0.088);
      const d = Math.min(dFace, dClip);
      let a = 0;
      if (d <= 0.78) a = 1;
      else if (d < 1.0) {
        const t = (1 - d) / 0.22;
        a = t * t * (3 - 2 * t);
      }
      const i = (y * BODY_SIZE + x) * 4;
      // Never copy green screen pixels
      if (dd[i + 1] > 120 && dd[i + 1] - Math.max(dd[i], dd[i + 2]) > 30) a = 0;
      dd[i + 3] = Math.round(dd[i + 3] * a);
    }
  }
  const dizzyOut = path.join(RIG_DIR, 'pom_dizzy_face.png');
  await sharp(dd, { raw: { width: BODY_SIZE, height: BODY_SIZE, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(dizzyOut);

  console.log('pom_body.png:', Math.round(fs.statSync(bodyOut).size / 1024), 'KB');
  console.log('pom_dizzy_face.png:', Math.round(fs.statSync(dizzyOut).size / 1024), 'KB');
  return { eyeL, eyeR };
}

async function buildTypingSheet() {
  const tmpDir = path.join(WORK, 'tmp_pom_typing');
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
  console.log(`Building pom_typing.png: ${count} frames (${cols}x${rows} @ ${CELL}px)`);

  const composites = [];
  for (let i = 0; i < count; i++) {
    const buf = await chromaKeyAndResize(path.join(tmpDir, files[i]), CELL, removePomBellyPinkRGBA);
    composites.push({ input: buf, left: (i % cols) * CELL, top: Math.floor(i / cols) * CELL });
  }

  const outPath = path.join(RIG_DIR, 'pom_typing.png');
  await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(composites)
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 })
    .toFile(outPath);

  console.log(`  -> pom_typing.png: ${sheetW}x${sheetH}, ${count} frames, ${Math.round(fs.statSync(outPath).size / 1024)} KB`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  return { file: 'pom_typing.png', frameW: CELL, frameH: CELL, cols, rows, frames: count, fps };
}

async function main() {
  fs.mkdirSync(RIG_DIR, { recursive: true });
  await buildDeskAndLidLayers();
  const bodyEyes = await buildBodyAndDizzyFace();
  const typingMeta = await buildTypingSheet();

  const rig = {
    pet: 'pomeranian',
    lockedBody: LOCKED_POM,
    bodyEyes,
    deskClips: {
      pom_empty_desk: { file: 'pom_empty_desk.png', frameW: DESK_SIZE, frameH: DESK_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
      pom_lid_front: { file: 'pom_lid_front.png', frameW: DESK_SIZE, frameH: DESK_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
      pom_behind_laptop: { file: 'pom_behind_laptop.png', frameW: DESK_SIZE, frameH: DESK_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
      pom_body: { file: 'pom_body.png', frameW: BODY_SIZE, frameH: BODY_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
      pom_dizzy_face: { file: 'pom_dizzy_face.png', frameW: BODY_SIZE, frameH: BODY_SIZE, cols: 1, rows: 1, frames: 1, fps: 1 },
      pom_typing: typingMeta
    },
    deskLandmarks: {
      letterOrigin: { x: 0.495, y: 0.755 }
    }
  };
  fs.writeFileSync(path.join(RIG_DIR, 'rig.json'), JSON.stringify(rig, null, 2) + '\n', 'utf8');
  console.log('Saved assets/rig/pomeranian/rig.json!');

  // Visual verification contact sheet (White + Dark BG)
  const emptyDesk = await loadImage(path.join(RIG_DIR, 'pom_empty_desk.png'));
  const lidFront = await loadImage(path.join(RIG_DIR, 'pom_lid_front.png'));
  const bodyImg = await loadImage(path.join(RIG_DIR, 'pom_body.png'));
  const dizzyImg = await loadImage(path.join(RIG_DIR, 'pom_dizzy_face.png'));
  const typeImg = await loadImage(path.join(RIG_DIR, 'pom_typing.png'));

  const W = 1440, H = 760;
  const cv = createCanvas(W, H);
  const c = cv.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H / 2);
  c.fillStyle = '#1e222b'; c.fillRect(0, H / 2, W, H / 2);

  const drawFrame = (f, x, y, s) => {
    const sx = (f % typingMeta.cols) * CELL, sy = Math.floor(f / typingMeta.cols) * CELL;
    c.drawImage(typeImg, sx, sy, CELL, CELL, x, y, s, s);
  };
  const drawComposite = (x, y, s, driftX, driftY, dizzy) => {
    c.drawImage(emptyDesk, x, y, s, s);
    const bx = x + LOCKED_POM.x * s + driftX;
    const by = y + LOCKED_POM.y * s + driftY;
    const bs = LOCKED_POM.size * s;
    c.drawImage(bodyImg, bx, by, bs, bs);
    if (dizzy) c.drawImage(dizzyImg, bx, by, bs, bs);
    c.drawImage(lidFront, x, y, s, s);
  };

  const panels = [
    { label: '1. Idle (Layered)', fn: (x, y, s) => drawComposite(x, y, s, 0, 0, false) },
    { label: '2. Magnetic Drift (Right)', fn: (x, y, s) => drawComposite(x, y, s, 26, 6, false) },
    { label: '3. Rolling On Keys (f12)', fn: (x, y, s) => drawFrame(12, x, y, s) },
    { label: '4. Dizzy 12x (Face+Clip)', fn: (x, y, s) => drawComposite(x, y, s, 0, 0, true) }
  ];
  c.font = '600 17px sans-serif';
  panels.forEach((p, i) => {
    const x = 15 + i * 355;
    p.fn(x, 22, 340);
    c.fillStyle = '#222'; c.fillText(p.label, x + 12, 24);
    p.fn(x, H / 2 + 22, 340);
    c.fillStyle = '#e5e9f0'; c.fillText(p.label + ' (Dark)', x + 12, H / 2 + 24);
  });
  fs.writeFileSync(path.join(WORK, 'pom_desk_verify.png'), cv.toBuffer('image/png'));
  console.log('Wrote .work/pom_desk_verify.png');
}

main().catch(err => { console.error(err); process.exit(1); });
