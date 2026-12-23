(() => {
  'use strict';

  // 3/4 Seedance 2.5 Desk Rabbit Renderer (with Matte Silver Bitten-Carrot Laptop + Curved Desk).
  //   - Locked 3/4 Seedance 2.5 transparent sprite sequences:
  //       * desk_idle     (480x480 crisp plate + subtle breathing + natural blink)
  //       * desk_typing   (48 frames @ 360x360 — bouncy high-lift alternating paw typing on laptop)
  //       * desk_trackpad (40 frames @ 360x360 — smooth near-paw gliding & tapping on trackpad)
  //   - Exact per-frame eye & eyebrow tracking (manifest.deskEyeTracks):
  //       * Maps user monitor cursor coordinates directly onto the rabbit's 3D laptop screen!
  //       * Single-brow mischievous "蔫儿坏" half-lidded eyes (covers high innocent brows cleanly,
  //         draws ONE sly lid locked 100% to each moving frame's eyes — ZERO double eyebrow,
  //         ZERO floating/detached line — and keeps tracking your cursor while smug!)
  //       * 12-switch "宕机手忙脚乱" spinning @ @ spiral eyes + bobbing blue anime sweat drop!
  //   - Zero-ghost independent matte-silver laptop micro-vibration + subtle screen backlight pulse
  //     on every keystroke via reusable offscreen canvas!

  const INK = '#440604';
  const EYE_INK = '#3c0806';
  const SKIN_PEACH = '#fdc1b5';
  const PATCH_CREAM = '#f9e4d7';

  let scratchCanvas = null;
  let scratchCtx = null;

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

  function drawSpiralEye(c, rx, ry, time, dir) {
    c.save();
    c.rotate(time * 9.5 * dir);
    c.strokeStyle = INK;
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    c.beginPath();
    const turns = 2.1;
    const steps = 32;
    const maxR = Math.max(rx, ry) * 1.18;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = f * turns * Math.PI * 2;
      const r = 1.4 + f * maxR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 1.08;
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

  function drawClipFrame(c, img, meta, frameIdx, dx, dy, size) {
    const f = ((Math.floor(frameIdx) % meta.frames) + meta.frames) % meta.frames;
    const sx = (f % meta.cols) * meta.frameW;
    const sy = Math.floor(f / meta.cols) * meta.frameH;
    c.drawImage(img, sx, sy, meta.frameW, meta.frameH, dx, dy, size, size);
  }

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

  function drawTrackedEyesAndExpressions(c, bank, manifest, pose, dx, dy, size) {
    const lowerMode = pose.lowerMode || 'idle';
    const track = getFrameEyeTrack(manifest, lowerMode, pose);
    const lm = manifest.deskLandmarks;
    if (!track || !lm) return;

    // Respect organic blinks baked inside the Seedance 2.5 typing/trackpad clips (never overlap!)
    if (track.blink) return;

    const blink = pose.blink || 0;
    const smug = (pose.smug || 0) > 0.38; // Crisp 2D cel snap — ZERO awkward floating bar sliding down forehead!
    const fluster = Math.max(0, Math.min(1, pose.fluster || 0));
    const time = pose.time || 0;

    // Map user's real monitor cursor onto the rabbit's eyes using intuitive same-direction gaze:
    //   - Pointer UP    (gazeY = -1) -> eyes look UP
    //   - Pointer DOWN  (gazeY = +1) -> eyes look DOWN
    //   - Pointer RIGHT (gazeX = +1) -> eyes look RIGHT
    //   - Pointer LEFT  (gazeX = -1) -> eyes look LEFT
    const rawGx = clamp(pose.gazeX || 0, -1, 1);
    const rawGy = clamp(pose.gazeY || 0, -1, 1);
    const gazeDx = rawGx * 3.1;
    const gazeDy = rawGy * 2.9;

    // Exact per-frame head translation relative to idle[0] (locks overlays 100% to bouncing head!)
    const idleTrack = manifest.deskEyeTracks?.idle?.[0];
    let headShiftX = 0, headShiftY = 0;
    if (idleTrack && idleTrack.L && idleTrack.R && track.L && track.R && !track.L.blink && !track.R.blink) {
      headShiftX = (((track.L.x - idleTrack.L.x) + (track.R.x - idleTrack.R.x)) * 0.5) * size;
      headShiftY = (((track.L.y - idleTrack.L.y) + (track.R.y - idleTrack.R.y)) * 0.5) * size;
    }

    const eyes = [
      { key: 'L', dir: 1,  e: track.L, fill: PATCH_CREAM, browFill: SKIN_PEACH, slant: 1 },
      { key: 'R', dir: -1, e: track.R, fill: SKIN_PEACH,  browFill: SKIN_PEACH, slant: -1 }
    ];

    // 1. Flustered ("12x 宕机手忙脚乱"): spinning @ @ spirals locked to exact frame eyes + bobbing sweat drop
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

    // 2. Idle-only natural blink (locked cleanly over exact idle eye coordinates)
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

    // 3. Cute Hand-Drawn Seedream 5.5 Mischievous Smirk ("可爱蔫儿坏坏笑" — sly brows + half-lidded eyes + :3 smirk!)
    //    Locked frame-by-frame to her moving head via (headShiftX, headShiftY) -> ZERO double eyebrow, ZERO drift!
    if (smug && bank.desk_smug_face) {
      c.drawImage(bank.desk_smug_face, dx + headShiftX, dy + headShiftY, size, size);
      return;
    }

    // 4. Normal Intuitive Same-Direction Gaze-Tracking Eyes across Idle / Typing / Trackpad!
    const hasGaze = Math.abs(gazeDx) > 0.12 || Math.abs(gazeDy) > 0.12;
    if (!hasGaze) return;

    for (const item of eyes) {
      if (!item.e || item.e.blink) continue;
      const ex = dx + item.e.x * size;
      const ey = dy + item.e.y * size;
      const rx = item.e.rx * size;
      const ry = item.e.ry * size;

      // Erase static baked-in dark oval eye cleanly using exact surrounding flat color (cream patch / peach skin)
      c.save();
      c.translate(ex, ey);
      c.fillStyle = item.fill;
      c.beginPath();
      c.ellipse(0, 0, rx * 1.24 + 1.2, ry * 1.18 + 1.2, 0, 0, Math.PI * 2);
      c.fill();

      // Clamp eye movement slightly tighter on left eye so it stays gracefully inside the cream eye-patch circle
      const maxX = item.key === 'L' ? 2.7 : 3.2;
      const maxY = 2.8;
      const ox = clamp(gazeDx, -maxX, maxX);
      const oy = clamp(gazeDy, -maxY, maxY);

      c.fillStyle = EYE_INK;
      c.beginPath();
      c.ellipse(ox, oy, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  function drawBaseSprite(c, bank, clips, lowerMode, pose, dx, dy, size) {
    if (lowerMode === 'typing' || lowerMode === 'flustered') {
      drawClipFrame(c, bank.desk_typing, clips.desk_typing, pose.typingFrame || 0, dx, dy, size);
    } else if (lowerMode === 'mouse') {
      drawClipFrame(c, bank.desk_trackpad, clips.desk_trackpad, pose.trackpadFrame || 0, dx, dy, size);
    } else {
      c.drawImage(bank.desk_idle, dx, dy, size, size);
    }
  }

  function drawRabbit(c, bank, manifest, pose) {
    const clips = manifest.deskClips;
    const hasDeskClips = !!(clips && bank.desk_idle && bank.desk_typing && bank.desk_trackpad);
    if (!hasDeskClips) return;

    const lowerMode = pose.lowerMode || 'idle';
    const breath = pose.breath || 0;
    const fluster = Math.max(0, Math.min(1, pose.fluster || 0));
    const time = pose.time || 0;

    const shakeX = pose.laptopShakeX || 0;
    const shakeY = pose.laptopShakeY || 0;
    const shakeRot = pose.laptopShakeRot || 0;
    const laptopPulse = pose.laptopPulse || 0;
    const hasLaptopFeedback = !!(
      bank.desk_laptop && bank.desk_behind_laptop &&
      (Math.abs(shakeX) > 0.04 || Math.abs(shakeY) > 0.04 || Math.abs(shakeRot) > 0.0004 || laptopPulse > 0.04)
    );

    // Fit cleanly inside the 768x432 stage with breathing room around tall ear & curved desk
    const size = 416;
    const cx = pose.x ?? 384;
    const baseBottom = 424;
    const dx = Math.round(cx - size * 0.5);
    const dy = Math.round(baseBottom - size);

    // 1. Soft grounded contact shadow right beneath the curved desk edge
    Desk.ellipse(c, cx - 8, dy + size * 0.944, size * 0.36, 9.5, 'rgba(48, 34, 28, 0.13)');

    // 2. Draw active Seedance 2.5 transparent sprite frame (with zero-ghost independent laptop vibration!)
    c.save();
    const flusterShakeX = fluster > 0.05 ? Math.sin(time * 34) * 2.4 * fluster : 0;
    const pivotX = cx;
    const pivotY = dy + size * 0.90;
    c.translate(pivotX + flusterShakeX, pivotY);

    if (lowerMode === 'idle') {
      const sy = 1 + breath * 0.0055;
      const sx = 1 - breath * 0.0025;
      c.scale(sx, sy);
    }
    c.translate(-pivotX, -pivotY);

    if (hasLaptopFeedback) {
      const sc = ensureScratch(c, size);
      if (sc) {
        sc.clearRect(0, 0, size, size);
        sc.globalCompositeOperation = 'source-over';
        drawBaseSprite(sc, bank, clips, lowerMode, pose, 0, 0, size);

        // Punch out stationary laptop silhouette (excludes paws!)
        sc.globalCompositeOperation = 'destination-out';
        sc.drawImage(bank.desk_laptop, 0, 0, size, size);

        // Restore exact warm-beige curved desk surface behind the punched-out laptop footprint
        sc.globalCompositeOperation = 'destination-over';
        sc.drawImage(bank.desk_behind_laptop, 0, 0, size, size);

        // Draw vibrating matte-silver bitten-carrot laptop on top around its hinge pivot!
        // (Zero hazy alpha cloud, zero pale top-bezel stroke — keeps #440604 outline 100% solid!)
        sc.globalCompositeOperation = 'source-over';
        const hx = size * 0.43;
        const hy = size * 0.84;
        sc.save();
        sc.translate(hx + shakeX, hy + shakeY);
        sc.rotate(shakeRot);
        sc.translate(-hx, -hy);
        sc.drawImage(bank.desk_laptop, 0, 0, size, size);
        sc.restore();

        c.drawImage(scratchCanvas, dx, dy, size, size);
      } else {
        drawBaseSprite(c, bank, clips, lowerMode, pose, dx, dy, size);
      }
    } else {
      drawBaseSprite(c, bank, clips, lowerMode, pose, dx, dy, size);
    }

    // 3. Per-frame locked intuitive gaze-tracking eyes + Seedream 5.5 cute smug smirk + "@ @" flustered spirals!
    drawTrackedEyesAndExpressions(c, bank, manifest, pose, dx, dy, size);

    c.restore();
  }

  globalThis.LayeredRig = { drawRabbit };
})();
