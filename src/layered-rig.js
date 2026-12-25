(() => {
  'use strict';

  // Unified 3/4 Seedance 2.5 Desk Pet Renderer for BOTH:
  //   1. 好运兔 (Rabbit): Seated at curved desk behind matte-silver +30deg bitten-carrot laptop,
  //      on-keyboard typing (48f), trackpad gliding (40f), per-frame same-direction gaze tracking,
  //      hand-drawn Seedream 5.5 browless cute smirk, 12x flustered @ @ spirals, and laptop shake.
  //   2. 奶团博美 (Pomeranian): Perched directly ON TOP OF the exact same workstation laptop (工位 A)!
  //      - Idle: Breathing, blinking, and same-direction eye + white-highlight dot gaze tracking.
  //      - Typing: Flagship Seedance 2.5 rolling-on-keyboard loop (48f) + laptop micro-vibration.
  //      - Mouse: Real-time Magnetic Trackpad Drift (entire snowball glides across the 3/4 laptop deck
  //        with spring inertia tilt + Q-bounce click squash + true 3D front-lid occlusion!).
  //      - Flustered (12x): Seedream 5.5 dizzy blush + wobbly tongue + dizzy cloud hairclip + live
  //        spinning @ @ spiral eyes + 3 orbiting golden stars + sweat drop + whole-body dizzy wobble!

  const INK = '#440604';
  const EYE_INK = '#3c0806';
  const SKIN_PEACH = '#fdc1b5';
  const PATCH_CREAM = '#f9e4d7';

  let scratchCanvas = null;
  let scratchCtx = null;

  function resetScratch() {
    scratchCanvas = null;
    scratchCtx = null;
  }

  function ensureScratch(c, size) {
    if (!scratchCanvas || scratchCanvas.width !== size || scratchCanvas.height !== size) {
      if (typeof document !== 'undefined' && document.createElement) {
        scratchCanvas = document.createElement('canvas');
        scratchCanvas.width = size;
        scratchCanvas.height = size;
      } else if (c.canvas && c.canvas.constructor) {
        scratchCanvas = new c.canvas.constructor(size, size);
      } else {
        return null;
      }
      scratchCtx = scratchCanvas.getContext('2d');
    }
    return scratchCtx;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function drawSpiralEye(c, rx, ry, time, dir, lineWidth = 2.6) {
    c.save();
    c.rotate(time * 9.5 * dir);
    c.strokeStyle = INK;
    c.lineWidth = lineWidth;
    c.lineCap = 'round';
    c.beginPath();
    const turns = 2.1;
    const steps = 32;
    const maxR = Math.max(rx, ry) * 1.18;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = f * turns * Math.PI * 2;
      const r = 1.2 + f * maxR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 1.06;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.restore();
  }

  function drawSweatDrop(c, x, y, scale, alpha, time) {
    if (alpha <= 0.05) return;
    const bob = Math.sin(time * 12) * 2.4;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.translate(x, y + bob);
    c.scale(scale, scale);
    c.beginPath();
    c.moveTo(0, -14);
    c.bezierCurveTo(8.5, -2.5, 11, 5, 7.5, 11);
    c.arc(0, 9.2, 8, 0.22, Math.PI - 0.22);
    c.bezierCurveTo(-11, 5, -8.5, -2.5, 0, -14);
    c.closePath();
    c.fillStyle = '#9ee2ff';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.6;
    c.lineJoin = 'round';
    c.stroke();
    c.beginPath();
    c.ellipse(-2.6, 5.8, 1.9, 3.6, -0.25, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.restore();
  }

  function drawOrbitStars(c, cx, cy, rx, ry, alpha, time) {
    if (alpha <= 0.05) return;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    for (let k = 0; k < 3; k++) {
      const a = time * 4.4 + (k * Math.PI * 2) / 3;
      const sx = cx + Math.cos(a) * rx;
      const sy = cy + Math.sin(a) * ry;
      const depthScale = 0.78 + 0.30 * (Math.sin(a) * 0.5 + 0.5);
      const rOuter = 7.2 * depthScale;
      const rInner = 3.1 * depthScale;
      c.save();
      c.translate(sx, sy);
      c.rotate(time * 3.0 + k);
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? rOuter : rInner;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = k === 1 ? '#fff4b8' : '#ffd85a';
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.8;
      c.lineJoin = 'round';
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  function drawClipFrame(c, img, meta, frameIdx, dx, dy, size) {
    const f = ((Math.floor(frameIdx) % meta.frames) + meta.frames) % meta.frames;
    const sx = (f % meta.cols) * meta.frameW;
    const sy = Math.floor(f / meta.cols) * meta.frameH;
    c.drawImage(img, sx, sy, meta.frameW, meta.frameH, dx, dy, size, size);
  }

  function drawLaptopShakenFrame(c, bank, lidImg, behindImg, drawBaseFn, size, dx, dy, shakeX, shakeY, shakeRot) {
    const sc = ensureScratch(c, size);
    if (!sc) {
      drawBaseFn(c, dx, dy, size);
      return;
    }
    sc.clearRect(0, 0, size, size);
    sc.globalCompositeOperation = 'source-over';
    drawBaseFn(sc, 0, 0, size);

    sc.globalCompositeOperation = 'destination-out';
    sc.drawImage(lidImg, 0, 0, size, size);

    if (behindImg) {
      sc.globalCompositeOperation = 'destination-over';
      sc.drawImage(behindImg, 0, 0, size, size);
    }

    sc.globalCompositeOperation = 'source-over';
    const hx = size * 0.43;
    const hy = size * 0.84;
    sc.save();
    sc.translate(hx + shakeX, hy + shakeY);
    sc.rotate(shakeRot);
    sc.translate(-hx, -hy);
    sc.drawImage(lidImg, 0, 0, size, size);
    sc.restore();

    c.drawImage(scratchCanvas, dx, dy, size, size);
  }

  // ==================== RABBIT (好运兔) ====================

  function getFrameEyeTrack(manifest, lowerMode, pose) {
    const tracks = manifest.deskEyeTracks;
    if (!tracks) return null;
    if (lowerMode === 'typing' || lowerMode === 'flustered') {
      const list = tracks.typing;
      if (list && list.length) {
        const idx = ((Math.floor(pose.typingFrame || 0) % list.length) + list.length) % list.length;
        return list[idx];
      }
    } else if (lowerMode === 'mouse') {
      const list = tracks.trackpad;
      if (list && list.length) {
        const idx = ((Math.floor(pose.trackpadFrame || 0) % list.length) + list.length) % list.length;
        return list[idx];
      }
    }
    return tracks.idle?.[0] || null;
  }

  function drawRabbitExpressions(c, bank, manifest, pose, dx, dy, size) {
    const lowerMode = pose.lowerMode || 'idle';
    const track = getFrameEyeTrack(manifest, lowerMode, pose);
    const lm = manifest.deskLandmarks;
    if (!track || !lm) return;
    if (track.blink) return;

    const blink = pose.blink || 0;
    const smug = (pose.smug || 0) > 0.38;
    const fluster = Math.max(0, Math.min(1, pose.fluster || 0));
    const time = pose.time || 0;

    const rawGx = clamp(pose.gazeX || 0, -1, 1);
    const rawGy = clamp(pose.gazeY || 0, -1, 1);
    const gazeDx = rawGx * 3.1;
    const gazeDy = rawGy * 2.9;

    const idleTrack = manifest.deskEyeTracks?.idle?.[0];
    let headShiftX = 0, headShiftY = 0;
    if (idleTrack && idleTrack.L && idleTrack.R && track.L && track.R && !track.L.blink && !track.R.blink) {
      headShiftX = (((track.L.x - idleTrack.L.x) + (track.R.x - idleTrack.R.x)) * 0.5) * size;
      headShiftY = (((track.L.y - idleTrack.L.y) + (track.R.y - idleTrack.R.y)) * 0.5) * size;
    }

    const eyes = [
      { key: 'L', dir: 1,  e: track.L, fill: PATCH_CREAM },
      { key: 'R', dir: -1, e: track.R, fill: SKIN_PEACH }
    ];

    if (fluster > 0.35) {
      for (const item of eyes) {
        if (!item.e || item.e.blink) continue;
        const ex = dx + item.e.x * size;
        const ey = dy + item.e.y * size;
        const rx = item.e.rx * size;
        const ry = item.e.ry * size;
        c.save();
        c.translate(ex, ey);
        c.fillStyle = item.fill;
        c.beginPath();
        c.ellipse(0, 0, rx * 1.28, ry * 1.22, 0, 0, Math.PI * 2);
        c.fill();
        drawSpiralEye(c, rx, ry, time, item.dir);
        c.restore();
      }
      if (lm.sweat) {
        drawSweatDrop(c, dx + lm.sweat.x * size + headShiftX, dy + lm.sweat.y * size + headShiftY, 1.0, fluster, time);
      }
      return;
    }

    if (lowerMode === 'idle' && blink > 0.58) {
      for (const item of eyes) {
        if (!item.e || item.e.blink) continue;
        const ex = dx + item.e.x * size;
        const ey = dy + item.e.y * size;
        const rx = item.e.rx * size;
        const ry = item.e.ry * size;
        c.save();
        c.translate(ex, ey);
        c.fillStyle = item.fill;
        c.beginPath();
        c.ellipse(0, 0, rx * 1.28, ry * 1.22, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2.8;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-rx * 1.12, ry * 0.08);
        c.quadraticCurveTo(0, ry * 0.42, rx * 1.12, ry * 0.08);
        c.stroke();
        c.restore();
      }
      return;
    }

    if (smug && bank.desk_smug_face) {
      c.drawImage(bank.desk_smug_face, dx + headShiftX, dy + headShiftY, size, size);
      return;
    }

    if (Math.abs(gazeDx) <= 0.12 && Math.abs(gazeDy) <= 0.12) return;

    for (const item of eyes) {
      if (!item.e || item.e.blink) continue;
      const ex = dx + item.e.x * size;
      const ey = dy + item.e.y * size;
      const rx = item.e.rx * size;
      const ry = item.e.ry * size;
      c.save();
      c.translate(ex, ey);
      c.fillStyle = item.fill;
      c.beginPath();
      c.ellipse(0, 0, rx * 1.24 + 1.2, ry * 1.18 + 1.2, 0, 0, Math.PI * 2);
      c.fill();
      const maxX = item.key === 'L' ? 2.7 : 3.2;
      const ox = clamp(gazeDx, -maxX, maxX);
      const oy = clamp(gazeDy, -2.8, 2.8);
      c.fillStyle = EYE_INK;
      c.beginPath();
      c.ellipse(ox, oy, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  function drawRabbitDesk(c, bank, manifest, pose) {
    const clips = manifest.deskClips;
    if (!clips || !bank.desk_idle || !bank.desk_typing || !bank.desk_trackpad) return;

    const lowerMode = pose.lowerMode || 'idle';
    const breath = pose.breath || 0;
    const fluster = Math.max(0, Math.min(1, pose.fluster || 0));
    const time = pose.time || 0;

    const shakeX = pose.laptopShakeX || 0;
    const shakeY = pose.laptopShakeY || 0;
    const shakeRot = pose.laptopShakeRot || 0;
    const hasLaptopFeedback = !!(
      bank.desk_laptop && bank.desk_behind_laptop &&
      (Math.abs(shakeX) > 0.04 || Math.abs(shakeY) > 0.04 || Math.abs(shakeRot) > 0.0004)
    );

    const size = 416;
    const cx = pose.x ?? 384;
    const dx = Math.round(cx - size * 0.5);
    const dy = Math.round(424 - size);

    Desk.ellipse(c, cx - 8, dy + size * 0.944, size * 0.36, 9.5, 'rgba(48, 34, 28, 0.13)');

    c.save();
    const flusterShakeX = fluster > 0.05 ? Math.sin(time * 34) * 2.4 * fluster : 0;
    const pivotX = cx;
    const pivotY = dy + size * 0.90;
    c.translate(pivotX + flusterShakeX, pivotY);
    if (lowerMode === 'idle') {
      c.scale(1 - breath * 0.0025, 1 + breath * 0.0055);
    }
    c.translate(-pivotX, -pivotY);

    const drawBase = (ctx, bx, by, s) => {
      if (lowerMode === 'typing' || lowerMode === 'flustered') {
        drawClipFrame(ctx, bank.desk_typing, clips.desk_typing, pose.typingFrame || 0, bx, by, s);
      } else if (lowerMode === 'mouse') {
        drawClipFrame(ctx, bank.desk_trackpad, clips.desk_trackpad, pose.trackpadFrame || 0, bx, by, s);
      } else {
        ctx.drawImage(bank.desk_idle, bx, by, s, s);
      }
    };

    if (hasLaptopFeedback) {
      drawLaptopShakenFrame(c, bank, bank.desk_laptop, bank.desk_behind_laptop, drawBase, size, dx, dy, shakeX, shakeY, shakeRot);
    } else {
      drawBase(c, dx, dy, size);
    }

    drawRabbitExpressions(c, bank, manifest, pose, dx, dy, size);
    c.restore();
  }

  // ==================== POMERANIAN (奶团博美) ====================

  function drawPomeranianEyes(c, bank, manifest, pose, bx, by, bs) {
    const be = manifest.bodyEyes;
    if (!be) return;
    const blink = pose.blink || 0;
    const lowerMode = pose.lowerMode || 'idle';
    // Tight, natural, subtle head-turn & 豆豆眼 range (±1.8px X, ±1.4px Y — super cute, never wanders!)
    const rawGx = clamp(pose.gazeX || 0, -1, 1);
    const rawGy = clamp(pose.gazeY || 0, -1, 1);
    const gazeDx = rawGx * 1.8;
    const gazeDy = rawGy * 1.4;
    const noseDx = gazeDx * 0.72;
    const noseDy = gazeDy * 0.65;

    const eyes = [be.eyeL, be.eyeR];

    // Shift nose + pink tongue slightly alongside 豆豆眼 on pure #ffffff fur so the whole head turns naturally!
    if (bank.pom_body && (Math.abs(noseDx) > 0.08 || Math.abs(noseDy) > 0.08)) {
      const bw = bank.pom_body.width, bh = bank.pom_body.height;
      const sx = Math.round(bw * 0.442), sy = Math.round(bh * 0.408);
      const sw = Math.round(bw * 0.136), sh = Math.round(bh * 0.088);
      c.save();
      c.fillStyle = '#ffffff';
      c.fillRect(bx + 0.440 * bs, by + 0.406 * bs, 0.140 * bs, 0.092 * bs);
      c.drawImage(
        bank.pom_body,
        sx, sy, sw, sh,
        bx + 0.442 * bs + noseDx, by + 0.408 * bs + noseDy, 0.136 * bs, 0.088 * bs
      );
      c.restore();
    }

    // Natural blink in idle / mouse
    if ((lowerMode === 'idle' || lowerMode === 'mouse') && blink > 0.58) {
      for (const e of eyes) {
        const ex = bx + e.x * bs;
        const ey = by + e.y * bs;
        const rx = e.rx * bs;
        const ry = e.ry * bs;
        c.save();
        c.translate(ex, ey);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.ellipse(0, 0, rx * 1.38 + 1.6, ry * 1.32 + 1.6, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2.4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(gazeDx - rx * 0.85, gazeDy + ry * 0.05);
        c.quadraticCurveTo(gazeDx, gazeDy - ry * 0.45, gazeDx + rx * 0.85, gazeDy + ry * 0.05);
        c.stroke();
        c.restore();
      }
      return;
    }

    // ALWAYS draw cute pure solid dark-brown "豆豆眼" (compact round beady dots, NO white highlight dot!)
    for (const e of eyes) {
      const ex = bx + e.x * bs;
      const ey = by + e.y * bs;
      const rx = e.rx * bs;
      const ry = e.ry * bs;
      const dotR = Math.max(3.5, (rx + ry) * 0.34);
      c.save();
      c.translate(ex, ey);
      // Erase static baked-in white-dot eyes cleanly with pure white fur (#ffffff)
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(0, 0, rx * 1.38 + 1.6, ry * 1.32 + 1.6, 0, 0, Math.PI * 2);
      c.fill();

      // Pure cute solid dark-brown 豆豆眼 smoothly turning with head!
      c.fillStyle = EYE_INK;
      c.beginPath();
      c.arc(gazeDx, gazeDy, dotR, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  function drawPomeranianDesk(c, bank, manifest, pose) {
    const clips = manifest.deskClips;
    if (!clips || !bank.pom_empty_desk || !bank.pom_body || !bank.pom_typing || !bank.pom_lid_front) return;

    const lowerMode = pose.lowerMode || 'idle';
    const breath = pose.breath || 0;
    const fluster = Math.max(0, Math.min(1, pose.fluster || 0));
    const time = pose.time || 0;
    const onLaptop = clamp(pose.onLaptop || 0, 0, 1);
    const hopArc = pose.hopArc || 0;

    const shakeX = pose.laptopShakeX || 0;
    const shakeY = pose.laptopShakeY || 0;
    const shakeRot = pose.laptopShakeRot || 0;
    const hasLaptopFeedback = Math.abs(shakeX) > 0.04 || Math.abs(shakeY) > 0.04 || Math.abs(shakeRot) > 0.0004;

    const size = 416;
    const cx = pose.x ?? 384;
    const dx = Math.round(cx - size * 0.5);
    const dy = Math.round(424 - size);

    // 1. Grounded shadow beneath curved desk (100% aligned with Rabbit's workstation!)
    Desk.ellipse(c, cx - 8, dy + size * 0.944, size * 0.36, 9.5, 'rgba(48, 34, 28, 0.13)');

    // 2. Typing mode ONCE LANDED ON LAPTOP (onLaptop >= 0.94):
    //    Draws native +30% Seedance 2.5 rolling-on-keyboard clip DIRECTLY at 1.0x!
    //    (ZERO artificial upscaling, ZERO behind-lid fill, ZERO vertical lines, ZERO sawtooth!)
    if (lowerMode === 'typing' && onLaptop >= 0.94) {
      const drawRolling = (ctx, bx, by, s) => {
        drawClipFrame(ctx, bank.pom_typing, clips.pom_typing, pose.typingFrame || 0, bx, by, s);
      };
      if (hasLaptopFeedback) {
        drawLaptopShakenFrame(c, bank, bank.pom_lid_front, bank.pom_behind_laptop, drawRolling, size, dx, dy, shakeX, shakeY, shakeRot);
      } else {
        drawRolling(c, dx, dy, size);
      }
      return;
    }

    // 3. Idle & Mouse (planted firmly on warm-beige desk beside laptop — ZERO lower-body motion!),
    //    Hop-in / Hop-out onto keyboard, and 12x Dizzy:
    c.save();
    const drawEmptyDesk = (ctx, bx, by, s) => ctx.drawImage(bank.pom_empty_desk, bx, by, s, s);
    if (hasLaptopFeedback) {
      drawLaptopShakenFrame(c, bank, bank.pom_lid_front, bank.pom_behind_laptop, drawEmptyDesk, size, dx, dy, shakeX, shakeY, shakeRot);
    } else {
      drawEmptyDesk(c, dx, dy, size);
    }

    // Native +30% lockedBody (588/1024) matches pom_typing.png pixel-for-pixel at 1.0x!
    const lb = manifest.lockedBody || { x: 236 / 1024, y: 321 / 1024, size: 588 / 1024 };
    const bs = lb.size * size;
    const pawBaseX = dx + (lb.x + lb.size * 0.50) * size;
    const pawBaseY = dy + (lb.y + lb.size * 0.855) * size;

    const smoothOn = onLaptop * onLaptop * (3 - 2 * onLaptop);
    const deskOffX = (1 - smoothOn) * 86;
    const deskOffY = (1 - smoothOn) * 18;
    const hopLiftY = -hopArc * 28;

    const driftSquash = pose.driftSquash || 0;
    const dizzyWobbleX = fluster > 0.05 ? Math.sin(time * 16) * 5.0 * fluster : 0;
    const dizzyWobbleRot = fluster > 0.05 ? Math.sin(time * 11) * 0.12 * fluster : 0;

    const groundPawX = pawBaseX + deskOffX + dizzyWobbleX;
    const groundPawY = pawBaseY + deskOffY;
    const bx = groundPawX - bs * 0.50;
    const by = groundPawY - bs * 0.855 + hopLiftY;

    // Grounded contact shadow right under its paws
    const shadowScale = Math.max(0.55, 1 - hopArc * 0.35);
    Desk.ellipse(c, groundPawX - bs * 0.01, groundPawY - 1, bs * 0.25 * shadowScale, 6.2 * shadowScale, 'rgba(55, 42, 36, 0.15)');

    const anchorX = bx + bs * 0.50;
    const anchorY = by + bs * 0.855;
    c.save();
    c.translate(anchorX, anchorY);
    if (dizzyWobbleRot) c.rotate(dizzyWobbleRot);
    // Keep lower body & paws 100% steady during mouse movement (subtle breathing in Idle only!)
    const breathSy = (lowerMode === 'idle' && onLaptop === 0) ? (1 + breath * 0.008) : 1;
    const breathSx = (lowerMode === 'idle' && onLaptop === 0) ? (1 - breath * 0.004) : 1;
    const hopStretchY = 1 + hopArc * 0.08;
    const hopStretchX = 1 - hopArc * 0.06;
    const sx = breathSx * hopStretchX * (1 + driftSquash * 0.08);
    const sy = breathSy * hopStretchY * (1 - driftSquash * 0.09);
    c.scale(sx, sy);
    c.translate(-anchorX, -anchorY);

    c.drawImage(bank.pom_body, bx, by, bs, bs);

    if (fluster > 0.35 && bank.pom_dizzy_face) {
      c.drawImage(bank.pom_dizzy_face, bx, by, bs, bs);
      const be = manifest.bodyEyes;
      if (be) {
        for (const [e, dir] of [[be.eyeL, 1], [be.eyeR, -1]]) {
          const ex = bx + e.x * bs;
          const ey = by + e.y * bs;
          const rx = e.rx * bs;
          const ry = e.ry * bs;
          c.save();
          c.translate(ex, ey);
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.ellipse(0, 0, rx * 1.45, ry * 1.45, 0, 0, Math.PI * 2);
          c.fill();
          drawSpiralEye(c, rx * 0.92, ry * 0.92, time, dir, 2.4);
          c.restore();
        }
      }
      drawSweatDrop(c, bx + bs * 0.80, by + bs * 0.24, 0.92, fluster, time);
    } else {
      drawPomeranianEyes(c, bank, manifest, pose, bx, by, bs);
    }
    c.restore();

    if (fluster > 0.35) {
      drawOrbitStars(c, bx + bs * 0.50, by + bs * 0.04, bs * 0.27, 9.5, fluster, time);
    }

    // Plane C: Smooth anti-aliased matte-silver laptop lid IN FRONT for true 3D occlusion!
    if (hasLaptopFeedback) {
      const hx = dx + size * 0.43;
      const hy = dy + size * 0.84;
      c.save();
      c.translate(hx + shakeX, hy + shakeY);
      c.rotate(shakeRot);
      c.translate(-hx, -hy);
      c.drawImage(bank.pom_lid_front, dx, dy, size, size);
      c.restore();
    } else {
      c.drawImage(bank.pom_lid_front, dx, dy, size, size);
    }

    c.restore();
  }

  // ==================== SHEPHERD (德牧 · 毛绒树枝抱枕触摸屏办公) ====================

  function drawShepherdEyesOverlay(c, manifest, pose, bx, by, bs, fluster) {
    const he = manifest.headEyes;
    if (!he) return;
    const blink = pose.blink || 0;
    const lowerMode = pose.lowerMode || 'idle';
    const time = pose.time || 0;

    if (fluster > 0.35) {
      // Live spinning @ @ spirals directly over the dizzy face's swirl eyes + blue sweat drop!
      for (const [e, dir] of [[he.eyeL, 1], [he.eyeR, -1]]) {
        if (!e) continue;
        const ex = bx + e.x * bs;
        const ey = by + e.y * bs;
        const rx = e.rx * bs;
        const ry = e.ry * bs;
        c.save();
        c.translate(ex, ey);
        c.fillStyle = '#eab679';
        c.beginPath();
        c.ellipse(0, 0, rx * 1.15, ry * 1.12, 0, 0, Math.PI * 2);
        c.fill();
        drawSpiralEye(c, rx * 0.85, ry * 0.85, time, dir, 2.2);
        c.restore();
      }
      drawSweatDrop(c, bx + bs * 0.68, by + bs * 0.25, 0.90, fluster, time);
      return;
    }

    // Natural blink during idle / mouse
    if ((lowerMode === 'idle' || lowerMode === 'mouse') && blink > 0.58) {
      for (const e of [he.eyeL, he.eyeR]) {
        if (!e) continue;
        const ex = bx + e.x * bs;
        const ey = by + e.y * bs;
        const rx = e.rx * bs;
        const ry = e.ry * bs;
        c.save();
        c.translate(ex, ey);
        c.fillStyle = '#eab679';
        c.beginPath();
        c.ellipse(0, 0, rx * 1.42 + 1.2, ry * 1.38 + 1.2, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-rx * 1.05, ry * 0.08);
        c.quadraticCurveTo(0, ry * 0.44, rx * 1.05, ry * 0.08);
        c.stroke();
        c.restore();
      }
      return;
    }

    // Crisp big glossy dark-cocoa pupil + warm golden-amber crescent tracking STRICTLY INSIDE
    // the crisp dark-brown eye rings (matches Seedream 5.5 v2 eyes 100% seamlessly!)
    const rawGx = clamp(pose.gazeX || 0, -1, 1);
    const rawGy = clamp(pose.gazeY || 0, -1, 1);
    if (Math.abs(rawGx) <= 0.03 && Math.abs(rawGy) <= 0.03) return;

    for (const [e, isRight] of [[he.eyeL, false], [he.eyeR, true]]) {
      if (!e) continue;
      const ex = bx + e.x * bs;
      const ey = by + e.y * bs;
      const irx = e.rx * bs;
      const iry = e.ry * bs;
      const tilt = isRight ? 0.08 : 0.14;
      const ox = rawGx * irx * 0.28;
      const oy = rawGy * iry * 0.24;

      c.save();
      c.translate(ex, ey);
      c.rotate(tilt);
      // Clip strictly inside the inner eye ellipse so the original crisp dark-brown eye outline is 100% preserved!
      c.beginPath();
      c.ellipse(0, 0, irx, iry, 0, 0, Math.PI * 2);
      c.clip();

      // Rich glossy dark-cocoa puppy iris base
      c.fillStyle = '#381810';
      c.fillRect(-irx - 2, -iry - 2, irx * 2 + 4, iry * 2 + 4);

      // Luminous warm golden-amber crescent hugging the lower rim (shifts subtly with gaze!)
      c.fillStyle = '#f2be3c';
      c.beginPath();
      c.ellipse(ox * 0.45, iry * 0.72 + oy * 0.35, irx * 0.96, iry * 0.50, 0, 0, Math.PI * 2);
      c.fill();

      // Deep glossy dark-cocoa pupil center so the amber forms a bright curved crescent
      c.fillStyle = '#381810';
      c.beginPath();
      c.ellipse(ox, -iry * 0.10 + oy, irx * 0.76, iry * 0.74, 0, 0, Math.PI * 2);
      c.fill();

      // Twin crisp white puppy-eye sparkles (big upper-left + tiny lower-right)
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(ox - irx * 0.30, oy - iry * 0.34, Math.max(1.6, irx * 0.30), Math.max(1.4, iry * 0.25), -0.3, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(ox + irx * 0.32, oy + iry * 0.32, Math.max(1.0, irx * 0.13), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  function drawShepherdDesk(c, bank, manifest, pose) {
    const clips = manifest.deskClips;
    if (!clips || !bank.shepherd_empty_desk || !bank.shepherd_body || !bank.shepherd_head || !bank.shepherd_lid_front) return;

    const lowerMode = pose.lowerMode || 'idle';
    const breath = pose.breath || 0;
    const fluster = Math.max(0, Math.min(1, pose.fluster || 0));
    const time = pose.time || 0;

    const shakeX = pose.laptopShakeX || 0;
    const shakeY = pose.laptopShakeY || 0;
    const shakeRot = pose.laptopShakeRot || 0;
    const hasLaptopFeedback = Math.abs(shakeX) > 0.04 || Math.abs(shakeY) > 0.04 || Math.abs(shakeRot) > 0.0004;

    const size = 416;
    const cx = pose.x ?? 384;
    const dx = Math.round(cx - size * 0.5);
    const dy = Math.round(424 - size);

    // Grounded desk shadow (aligned with Rabbit & Pomeranian!)
    Desk.ellipse(c, cx - 8, dy + size * 0.944, size * 0.36, 9.5, 'rgba(48, 34, 28, 0.13)');

    // Typing mode: flagship Seedance 2.5 plush-pillow-bonking-keyboard loop at 1.0x!
    if (lowerMode === 'typing' && bank.shepherd_typing && clips.shepherd_typing) {
      const drawTyping = (ctx, bx, by, s) => {
        drawClipFrame(ctx, bank.shepherd_typing, clips.shepherd_typing, pose.typingFrame || 0, bx, by, s);
      };
      if (hasLaptopFeedback) {
        drawLaptopShakenFrame(c, bank, bank.shepherd_lid_front, bank.shepherd_behind_laptop, drawTyping, size, dx, dy, shakeX, shakeY, shakeRot);
      } else {
        drawTyping(c, dx, dy, size);
      }
      return;
    }

    // Idle (+ Rare Head Tilt), Mouse (Whole Head + Plush Pillow Touchscreen Tracking), & 12x Airplane-Ears Dizzy:
    const lb = manifest.lockedBody || { x: 165 / 1024, y: 152 / 1024, size: 815 / 1024, neckPivotX: 488 / 1024, neckPivotY: 576 / 1024 };
    const bx = dx + lb.x * size;
    const by = dy + lb.y * size;
    const bs = lb.size * size;

    c.save();

    // Plane 0: Seated upper body & tail BEHIND the curved desk (clipped cleanly above desk bottom edge!)
    c.save();
    c.beginPath();
    c.rect(dx, dy, size, size * 0.86);
    c.clip();
    const bodyPivotX = bx + bs * 0.50;
    const bodyPivotY = dy + size * 0.84;
    const breathSy = lowerMode === 'idle' ? (1 + breath * 0.0055) : 1;
    const breathSx = lowerMode === 'idle' ? (1 - breath * 0.0025) : 1;
    c.translate(bodyPivotX, bodyPivotY);
    c.scale(breathSx, breathSy);
    c.translate(-bodyPivotX, -bodyPivotY);
    c.drawImage(bank.shepherd_body, bx, by, bs, bs);
    c.restore();

    // Plane 1: Curved warm-beige desk + open laptop base (clips lower body at desk back rim!)
    const drawEmptyDesk = (ctx, ex, ey, s) => ctx.drawImage(bank.shepherd_empty_desk, ex, ey, s, s);
    if (hasLaptopFeedback) {
      drawLaptopShakenFrame(c, bank, bank.shepherd_lid_front, bank.shepherd_behind_laptop, drawEmptyDesk, size, dx, dy, shakeX, shakeY, shakeRot);
    } else {
      drawEmptyDesk(c, dx, dy, size);
    }

    // Plane 2: Independent rotating Head + Big Radar Ears + Plush Bolster Twig Pillow around neck pivot!
    const px = bx + (lb.neckPivotX || 0.4766) * bs;
    const py = by + (lb.neckPivotY || 0.5625) * bs;
    const poke = pose.screenPoke || 0;
    const shiftX = (pose.headShiftX || 0) - poke * 6.5;
    const shiftY = (pose.headShiftY || 0) + poke * 3.0 + (lowerMode === 'idle' ? -breath * 0.7 : 0);
    const flusterShakeX = fluster > 0.05 ? Math.sin(time * 32) * 2.2 * fluster : 0;
    const rot = pose.headRot || 0;

    c.save();
    c.translate(px + shiftX + flusterShakeX, py + shiftY);
    c.rotate(rot);
    c.translate(-px, -py);
    const useDizzy = fluster > 0.35 && bank.shepherd_dizzy_head;
    c.drawImage(useDizzy ? bank.shepherd_dizzy_head : bank.shepherd_head, bx, by, bs, bs);
    drawShepherdEyesOverlay(c, manifest, pose, bx, by, bs, fluster);
    c.restore();

    // Plane 3: Smooth anti-aliased matte-silver laptop lid IN FRONT for true 3D touchscreen occlusion!
    if (hasLaptopFeedback) {
      const hx = dx + size * 0.43;
      const hy = dy + size * 0.84;
      c.save();
      c.translate(hx + shakeX, hy + shakeY);
      c.rotate(shakeRot);
      c.translate(-hx, -hy);
      c.drawImage(bank.shepherd_lid_front, dx, dy, size, size);
      c.restore();
    } else {
      c.drawImage(bank.shepherd_lid_front, dx, dy, size, size);
    }

    c.restore();
  }

  function drawRabbit(c, bank, manifest, pose) {
    if (manifest && manifest.pet === 'pomeranian') {
      drawPomeranianDesk(c, bank, manifest, pose);
    } else if (manifest && manifest.pet === 'shepherd') {
      drawShepherdDesk(c, bank, manifest, pose);
    } else {
      drawRabbitDesk(c, bank, manifest, pose);
    }
  }

  globalThis.LayeredRig = { drawRabbit, drawPomeranian: drawPomeranianDesk, drawShepherd: drawShepherdDesk, resetScratch };
})();
