'use strict';
// 1. Tracks exact per-frame eye + eyebrow coordinates & blink states for every frame of
//    desk_idle.png, desk_typing.png (48f), and desk_trackpad.png (40f).
// 2. Extracts single-component pixel-exact desk_laptop.png (matte-silver lid + bitten-carrot logo
//    + wedge chassis, zero stray dots, excluding paws) and desk_behind_laptop.png for
//    zero-ghost independent laptop vibration on every keystroke!

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const ROOT = path.join(__dirname, '..');
const RIG_DIR = path.join(ROOT, 'assets', 'rig', 'rabbit');
const WORK = path.join(ROOT, '.work');

function findDarkComponents(data, W, H, x0, x1, y0, y1) {
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const vis = new Uint8Array(bw * bh);
  const isDark = (x, y) => {
    const i = (y * W + x) * 4;
    return data[i + 3] > 165 && data[i] < 105 && data[i + 1] < 70 && data[i + 2] < 65;
  };
  const comps = [];
  for (let yy = 0; yy < bh; yy++) {
    for (let xx = 0; xx < bw; xx++) {
      const idx = yy * bw + xx;
      if (vis[idx] || !isDark(x0 + xx, y0 + yy)) continue;
      const q = [idx];
      vis[idx] = 1;
      let qh = 0, sx = 0, sy = 0, cnt = 0;
      let minX = 9999, maxX = 0, minY = 9999, maxY = 0;
      while (qh < q.length) {
        const cur = q[qh++];
        const cx = cur % bw, cy = (cur - cx) / bw;
        const gx = x0 + cx, gy = y0 + cy;
        sx += gx; sy += gy; cnt++;
        if (gx < minX) minX = gx; if (gx > maxX) maxX = gx;
        if (gy < minY) minY = gy; if (gy > maxY) maxY = gy;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx >= 0 && nx < bw && ny >= 0 && ny < bh) {
            const ni = ny * bw + nx;
            if (!vis[ni] && isDark(x0 + nx, y0 + ny)) { vis[ni] = 1; q.push(ni); }
          }
        }
      }
      if (cnt >= 8) {
        comps.push({
          cnt, cx: sx / cnt, cy: sy / cnt,
          minX, maxX, minY, maxY,
          w: maxX - minX + 1, h: maxY - minY + 1
        });
      }
    }
  }
  return comps;
}

function trackEyeAndBrow(data, W, H, nx0, nx1, ny0, ny1) {
  const x0 = Math.round(nx0 * W), x1 = Math.round(nx1 * W);
  const y0 = Math.round(ny0 * H), y1 = Math.round(ny1 * H);
  const comps = findDarkComponents(data, W, H, x0, x1, y0, y1);
  if (!comps.length) return { blink: true };

  // Prefer the large dark oval eye in the lower part of the search window
  const sortedByArea = [...comps].sort((a, b) => b.cnt - a.cnt);
  const eye = sortedByArea[0];
  const isBlink = eye.h < H * 0.033 || (eye.h / Math.max(1, eye.w)) < 0.65;

  // Find eyebrow component positioned cleanly ABOVE the eye (thin curved stroke, NOT the floppy ear!)
  const brow = comps.find(c =>
    c !== eye &&
    c.cy < eye.minY + 1 &&
    c.cy >= eye.minY - H * 0.065 &&
    c.h <= H * 0.026 &&
    c.w >= W * 0.022 &&
    c.w <= W * 0.085 &&
    Math.abs(c.cx - eye.cx) <= W * 0.026
  );

  return {
    blink: isBlink,
    x: +(eye.cx / W).toFixed(4),
    y: +(eye.cy / H).toFixed(4),
    rx: +((eye.w * 0.5) / W).toFixed(4),
    ry: +((eye.h * 0.5) / H).toFixed(4),
    brow: brow ? {
      x: +(brow.cx / W).toFixed(4),
      y: +(brow.cy / H).toFixed(4),
      rx: +((brow.w * 0.5) / W).toFixed(4),
      ry: +((brow.h * 0.5) / H).toFixed(4)
    } : null
  };
}

async function analyzeClip(imgPath, meta) {
  const img = await loadImage(imgPath);
  const cv = createCanvas(meta.frameW, meta.frameH);
  const ctx = cv.getContext('2d');
  const frames = [];
  let browFoundL = 0, browFoundR = 0, blinkCount = 0;

  for (let f = 0; f < meta.frames; f++) {
    ctx.clearRect(0, 0, meta.frameW, meta.frameH);
    const sx = (f % meta.cols) * meta.frameW;
    const sy = Math.floor(f / meta.cols) * meta.frameH;
    ctx.drawImage(img, sx, sy, meta.frameW, meta.frameH, 0, 0, meta.frameW, meta.frameH);
    const data = ctx.getImageData(0, 0, meta.frameW, meta.frameH).data;

    const eL = trackEyeAndBrow(data, meta.frameW, meta.frameH, 0.450, 0.565, 0.390, 0.545);
    const eR = trackEyeAndBrow(data, meta.frameW, meta.frameH, 0.585, 0.700, 0.405, 0.565);
    const blink = !!(eL.blink || eR.blink);
    if (blink) blinkCount++;
    if (eL.brow) browFoundL++;
    if (eR.brow) browFoundR++;
    frames.push({ blink, L: eL, R: eR });
  }
  console.log(`${meta.file}: frames=${meta.frames}, blinks=${blinkCount}, browL=${browFoundL}, browR=${browFoundR}`);
  return frames;
}

function keepLargestComponent(mask, W, H) {
  const N = W * H;
  const vis = new Uint8Array(N);
  let bestPixels = null;
  const q = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    if (!mask[i] || vis[i]) continue;
    let qh = 0, qt = 0;
    q[qt++] = i;
    vis[i] = 1;
    while (qh < qt) {
      const cur = q[qh++];
      const x = cur % W, y = (cur - x) / W;
      if (x > 0 && mask[cur - 1] && !vis[cur - 1]) { vis[cur - 1] = 1; q[qt++] = cur - 1; }
      if (x + 1 < W && mask[cur + 1] && !vis[cur + 1]) { vis[cur + 1] = 1; q[qt++] = cur + 1; }
      if (y > 0 && mask[cur - W] && !vis[cur - W]) { vis[cur - W] = 1; q[qt++] = cur - W; }
      if (y + 1 < H && mask[cur + W] && !vis[cur + W]) { vis[cur + W] = 1; q[qt++] = cur + W; }
    }
    if (!bestPixels || qt > bestPixels.length) {
      bestPixels = q.slice(0, qt);
    }
  }
  const out = new Uint8Array(N);
  if (bestPixels) for (let k = 0; k < bestPixels.length; k++) out[bestPixels[k]] = 1;
  return out;
}

async function extractLaptopLayers() {
  const idlePath = path.join(RIG_DIR, 'desk_idle.png');
  const { data, info } = await sharp(idlePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const N = W * H;

  const isSilver = (x, y) => {
    if (x < W * 0.08 || x > W * 0.635 || y < H * 0.565 || y > H * 0.875) return false;
    const p = (y * W + x) * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2], a = data[p + 3];
    if (a < 180) return false;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return (mx - mn) < 26 && mx > 72;
  };

  let mask = new Uint8Array(N);
  for (let y = Math.round(H * 0.58); y < Math.round(H * 0.86); y++) {
    for (let x = Math.round(W * 0.10); x < Math.round(W * 0.625); x++) {
      if (isSilver(x, y)) mask[y * W + x] = 1;
    }
  }
  // Keep ONLY the main silver laptop body BEFORE dilating outline (eliminates 100% of stray highlights!)
  mask = keepLargestComponent(mask, W, H);

  const isDarkOutline = (x, y) => {
    const p = (y * W + x) * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2], a = data[p + 3];
    return a > 40 && r < 110 && g < 70 && b < 68;
  };

  let cur = mask;
  for (let step = 0; step < 5; step++) {
    const next = new Uint8Array(cur);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (cur[i]) continue;
        if (cur[i - 1] || cur[i + 1] || cur[i - W] || cur[i + W]) {
          const p = i * 4;
          const neutral = data[p + 3] > 30 && (Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2])) < 36;
          if (isDarkOutline(x, y) || (step === 0 && neutral)) next[i] = 1;
        }
      }
    }
    cur = next;
  }

  const isNearPawOrSleeve = (x, y) => {
    if (x < W * 0.40 || y < H * 0.64) return false;
    const p = (y * W + x) * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2], a = data[p + 3];
    if (a < 80) return false;
    return (r - b > 38 && r > 150) || (r - g > 65 && r > 130);
  };

  // Pre-compute an expanded 7px paw-exclusion mask so outline dilation NEVER grabs dark-brown paw-toe outlines!
  const nearPawMask = new Uint8Array(N);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (isNearPawOrSleeve(x, y)) nearPawMask[y * W + x] = 1;
    }
  }
  let pawExcl = nearPawMask;
  for (let s = 0; s < 8; s++) {
    const next = new Uint8Array(pawExcl);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (pawExcl[i]) continue;
        if (pawExcl[i - 1] || pawExcl[i + 1] || pawExcl[i - W] || pawExcl[i + W]) next[i] = 1;
      }
    }
    pawExcl = next;
  }

  // Strip any paw/sleeve pixels AND their 8px dark-brown outline halo, then keep single largest laptop component!
  // Also restrict the right-side palm rest (x > 0.455*W) strictly to the clean lower aluminum base strip (y >= 0.802*H)
  // so ZERO dark paw-toe outlines ever appear on top of the trackpad deck when paws lift up!
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!cur[i]) continue;
      if (pawExcl[i] || (x > W * 0.455 && y < H * 0.802)) cur[i] = 0;
    }
  }
  cur = keepLargestComponent(cur, W, H);

  const laptopRGBA = Buffer.alloc(N * 4);
  let minX = W, maxX = 0, minY = H, maxY = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!cur[i]) continue;
      const p = i * 4;
      laptopRGBA[p] = data[p];
      laptopRGBA[p + 1] = data[p + 1];
      laptopRGBA[p + 2] = data[p + 2];
      laptopRGBA[p + 3] = data[p + 3];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }

  // Exact curved desk beige behind the laptop footprint
  const sampleIdx = (Math.round(H * 0.89) * W + Math.round(W * 0.35)) * 4;
  const deskFill = [data[sampleIdx], data[sampleIdx + 1], data[sampleIdx + 2]];
  const deskBorder = [68, 6, 4];
  const behindRGBA = Buffer.alloc(N * 4);

  for (let y = minY; y <= maxY + 4 && y < H; y++) {
    for (let x = minX; x <= maxX && x < W; x++) {
      const i = y * W + x;
      if (!cur[i]) continue;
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

  const laptopOut = path.join(RIG_DIR, 'desk_laptop.png');
  const behindOut = path.join(RIG_DIR, 'desk_behind_laptop.png');
  await sharp(laptopRGBA, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(laptopOut);
  await sharp(behindRGBA, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, quality: 95 })
    .toFile(behindOut);

  console.log('Clean single-component desk_laptop.png:', Math.round(fs.statSync(laptopOut).size / 1024), 'KB');
}

async function main() {
  const rigPath = path.join(RIG_DIR, 'rig.json');
  const rig = JSON.parse(fs.readFileSync(rigPath, 'utf8'));

  const idleTrack = await analyzeClip(path.join(RIG_DIR, rig.deskClips.desk_idle.file), rig.deskClips.desk_idle);
  const typingTrack = await analyzeClip(path.join(RIG_DIR, rig.deskClips.desk_typing.file), rig.deskClips.desk_typing);
  const trackpadTrack = await analyzeClip(path.join(RIG_DIR, rig.deskClips.desk_trackpad.file), rig.deskClips.desk_trackpad);

  await extractLaptopLayers();

  rig.deskClips.desk_laptop = { file: 'desk_laptop.png', frameW: 480, frameH: 480, cols: 1, rows: 1, frames: 1, fps: 1 };
  rig.deskClips.desk_behind_laptop = { file: 'desk_behind_laptop.png', frameW: 480, frameH: 480, cols: 1, rows: 1, frames: 1, fps: 1 };
  rig.deskEyeTracks = {
    idle: idleTrack,
    typing: typingTrack,
    trackpad: trackpadTrack
  };

  fs.writeFileSync(rigPath, JSON.stringify(rig, null, 2) + '\n', 'utf8');
  console.log('Updated rig.json with per-frame brow+eye tracks & clean laptop layers!');
}

main().catch(err => { console.error(err); process.exit(1); });
