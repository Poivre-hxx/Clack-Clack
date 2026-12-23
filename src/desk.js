(() => {
  'use strict';

  const WIDTH = 768, HEIGHT = 432;

  // Shared 3D desk perspective projection.
  // Desk coordinates: x in [0, 768] (left->right), y in [0, 120] (back->front), z >= 0 (height up).
  const CAM_Y = 326;
  const CAM_Z = 560;
  const DEPTH_SCALE = 0.72;
  const CENTER_X = 384;
  const BOARD = { x: 268, y: 14, w: 298, h: 82, caseH: 9, capH: 13.5 };

  function project(x, y, z = 0) {
    const depth = CAM_Z + (BOARD.y + BOARD.h) - y;
    const s = CAM_Z / depth;
    return {
      x: CENTER_X + (x - CENTER_X) * s,
      y: CAM_Y + (y - BOARD.y) * DEPTH_SCALE * s - z * s,
      s
    };
  }

  function quad(x, y, w, h, z = 0) {
    return [
      project(x, y, z),
      project(x + w, y, z),
      project(x + w, y + h, z),
      project(x, y + h, z)
    ];
  }

  function roundedPolyPath(pts, r) {
    const p = new Path2D();
    const n = pts.length;
    const mid = (a, b) => ({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 });
    const start = mid(pts[n - 1], pts[0]);
    p.moveTo(start.x, start.y);
    for (let i = 0; i < n; i++) {
      const curr = pts[i];
      const next = mid(curr, pts[(i + 1) % n]);
      p.arcTo(curr.x, curr.y, next.x, next.y, r);
      p.lineTo(next.x, next.y);
    }
    p.closePath();
    return p;
  }

  function roundedRect(c, x, y, w, h, r, fill, stroke, lineWidth) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else {
      const rr = Math.min(r, w / 2, h / 2);
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineWidth || 1; c.stroke(); }
  }

  function ellipse(c, x, y, rx, ry, color) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }

  const letters = s => [...s].map(ch => ['Key' + ch, ch, 1]);
  const ROWS = [
    [['Escape', 'Esc', 1.25], ...Array.from({ length: 12 }, (_, i) => ['F' + (i + 1), 'F' + (i + 1), 1]), ['Delete', 'Del', 1.25]],
    [['Backquote', '~', 1], ...[...'1234567890'].map(d => ['Digit' + d, d, 1]), ['Minus', '-', 1], ['Equal', '=', 1], ['Backspace', '⌫', 2.0]],
    [['Tab', 'Tab', 1.5], ...letters('QWERTYUIOP'), ['BracketLeft', '[', 1], ['BracketRight', ']', 1], ['Backslash', '\\', 1.5]],
    [['CapsLock', 'Caps', 1.8], ...letters('ASDFGHJKL'), ['Semicolon', ';', 1], ['Quote', "'", 1], ['Enter', '↵', 2.2]],
    [['ShiftLeft', 'Shift', 2.25], ...letters('ZXCVBNM'), ['Comma', ',', 1], ['Period', '.', 1], ['Slash', '/', 1], ['ShiftRight', 'Shift', 1.75], ['ArrowUp', '↑', 1]],
    [['ControlLeft', 'Ctrl', 1.3], ['MetaLeft', '◆', 1.1], ['AltLeft', 'Alt', 1.1], ['Space', '', 6.0], ['AltRight', 'Alt', 1.1], ['ControlRight', 'Ctrl', 1.3], ['ArrowLeft', '←', 1], ['ArrowDown', '↓', 1], ['ArrowRight', '→', 1]]
  ];

  const ACCENT_KEYS = new Set(['Escape', 'Enter', 'ArrowUp']);

  // Palette matching the warm cream-and-peach Pomeranian aesthetic.
  const PALETTE = {
    caseEdge: '#2b2527',
    caseTop: '#423a3d',
    plate: '#b8aea3',
    capTop: '#fffdf6',
    capSkirt: '#dfd7ca',
    capFront: '#c2b9ab',
    accentTop: '#ffccb9',
    accentSkirt: '#e8aa96',
    accentFront: '#cf8e7a',
    pressTop: '#ff9b8b',
    pressSkirt: '#e47a6b',
    pressFront: '#c95f52',
    ink: '#4a3d38'
  };

  function buildKeyGeometry(k, pressed, petFacing) {
    const zTop = BOARD.capH - (pressed ? 2.4 : 0);
    const zBase = BOARD.caseH;
    const insetX = 1.25, insetY = 1.05;
    const base = quad(k.x, k.y, k.w, k.h, zBase);
    const top = quad(k.x + insetX, k.y + insetY, k.w - insetX * 2, k.h - insetY * 2, zTop);
    const cx = k.x + k.w * 0.5;
    const cy = k.y + k.h * 0.5;
    const center = project(cx, cy, zTop);
    const dx = project(cx + 1, cy, zTop);
    const dy = project(cx, cy + 1, zTop);
    const sign = petFacing ? -1 : 1;
    return {
      skirt: roundedPolyPath([top[0], top[1], base[1], base[2], base[3], base[0]], 1.0),
      front: roundedPolyPath([top[3], top[2], base[2], base[3]], 0.7),
      top: roundedPolyPath(top, 1.15),
      center,
      // Affine basis aligned with the key face; rotated 180° when petFacing is true.
      xx: (dx.x - center.x) * sign,
      xy: (dx.y - center.y) * sign,
      yx: (dy.x - center.x) * sign,
      yy: (dy.y - center.y) * sign
    };
  }

  const layoutCache = new Map();

  function buildLayout(petFacing) {
    const padX = 7, padY = 6;
    const innerW = BOARD.w - padX * 2;
    const innerH = BOARD.h - padY * 2;
    const rowGap = 1.8;
    const rowH = (innerH - rowGap * (ROWS.length - 1)) / ROWS.length;
    const list = [];
    const byCode = Object.create(null);

    ROWS.forEach((row, rIdx) => {
      const totalUnits = row.reduce((acc, item) => acc + (item[2] || 1), 0);
      const unitW = innerW / totalUnits;
      // petFacing=true rotates the board 180°: row 0 (Esc/F-row) at the front/bottom,
      // and keys laid out right-to-left so the keyboard faces the Pomeranian.
      const visualRow = petFacing ? (ROWS.length - 1 - rIdx) : rIdx;
      const y = BOARD.y + padY + visualRow * (rowH + rowGap);
      let cursor = 0;
      for (const [code, label, units = 1] of row) {
        const w = units * unitW - 1.8;
        const x = petFacing
          ? (BOARD.x + BOARD.w - padX - (cursor + units) * unitW + 0.9)
          : (BOARD.x + padX + cursor * unitW + 0.9);
        const centerPt = project(x + w * 0.5, y + rowH * 0.5, BOARD.capH);
        const keyInfo = {
          code,
          label,
          x,
          y,
          w,
          h: rowH,
          cx: centerPt.x,
          cy: centerPt.y,
          accent: ACCENT_KEYS.has(code),
          // Screen-space side relative to board center (used to pick closer paw).
          right: centerPt.x >= project(BOARD.x + BOARD.w * 0.5, y + rowH * 0.5, BOARD.capH).x
        };
        const entry = {
          key: keyInfo,
          up: buildKeyGeometry(keyInfo, false, petFacing),
          down: buildKeyGeometry(keyInfo, true, petFacing)
        };
        list.push(entry);
        byCode[code] = keyInfo;
        cursor += units;
      }
    });

    // Paint back-to-front so nearer keycaps naturally overlap farther ones.
    list.sort((a, b) => a.key.y - b.key.y);

    const caseTopPts = quad(BOARD.x, BOARD.y, BOARD.w, BOARD.h, BOARD.caseH);
    const caseBotPts = quad(BOARD.x, BOARD.y, BOARD.w, BOARD.h, 0);
    const platePts = quad(BOARD.x + 5, BOARD.y + 4.5, BOARD.w - 10, BOARD.h - 9, BOARD.caseH);

    return {
      petFacing,
      board: {
        edge: roundedPolyPath([caseTopPts[0], caseTopPts[1], caseTopPts[2], caseBotPts[2], caseBotPts[3], caseTopPts[3]], 3.6),
        top: roundedPolyPath(caseTopPts, 3.6),
        plate: roundedPolyPath(platePts, 2.2),
        frontLip: roundedPolyPath([caseTopPts[3], caseTopPts[2], caseBotPts[2], caseBotPts[3]], 2.2)
      },
      caps: list,
      keys: byCode
    };
  }

  function getLayout(petFacing = true) {
    const key = petFacing ? 'pet' : 'viewer';
    let layout = layoutCache.get(key);
    if (!layout) {
      layout = buildLayout(!!petFacing);
      layoutCache.set(key, layout);
    }
    return layout;
  }

  function getKey(code, petFacing = true) {
    if (!code) return null;
    return getLayout(petFacing).keys[code] || null;
  }

  // Drawn directly with cached Path2D vectors every frame — NO offscreen canvas
  // bitmap cache, so GPU context loss / hibernation can never make the keyboard vanish.
  function drawKeyboard(c, opts = {}) {
    const { petFacing = true, activeKeys = null, showLabels = true } = opts;
    const layout = getLayout(petFacing);
    const { board, caps } = layout;

    c.save();
    // Subtle desk contact shadow under keyboard
    const sPts = quad(BOARD.x - 3, BOARD.y + 2, BOARD.w + 6, BOARD.h + 4, 0);
    c.fillStyle = 'rgba(54, 42, 36, 0.12)';
    c.fill(roundedPolyPath(sPts, 6));

    c.fillStyle = PALETTE.caseEdge;
    c.fill(board.edge);
    c.fillStyle = PALETTE.caseTop;
    c.fill(board.top);
    c.fillStyle = PALETTE.plate;
    c.fill(board.plate);

    const hasActive = activeKeys && activeKeys.size > 0;
    for (let i = 0; i < caps.length; i++) {
      const item = caps[i];
      const k = item.key;
      const pressed = !!(hasActive && activeKeys.has(k.code));
      const g = pressed ? item.down : item.up;

      c.fillStyle = pressed ? PALETTE.pressSkirt : (k.accent ? PALETTE.accentSkirt : PALETTE.capSkirt);
      c.fill(g.skirt);
      c.fillStyle = pressed ? PALETTE.pressFront : (k.accent ? PALETTE.accentFront : PALETTE.capFront);
      c.fill(g.front);
      c.fillStyle = pressed ? PALETTE.pressTop : (k.accent ? PALETTE.accentTop : PALETTE.capTop);
      c.fill(g.top);

      if (showLabels && k.label) {
        c.save();
        c.transform(g.xx, g.xy, g.yx, g.yy, g.center.x, g.center.y);
        c.fillStyle = pressed ? '#4a1f1b' : PALETTE.ink;
        const size = k.label.length >= 4 ? 4.3 : k.label.length >= 2 ? 4.9 : 5.8;
        c.font = `700 ${size}px "Segoe UI", Arial, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(k.label, 0, 0.25);
        c.restore();
      }
    }
    c.restore();
  }

  // Compact floating summoned keyboard drawn right in front of the rabbit's red jacket
  // (well below her chin & face!) with soft warm summoned halo & Q-bounce scale!
  function drawFloatingKeyboard(c, opts = {}) {
    const {
      x = 384,
      y = 354,
      scale = 0.72,
      alpha = 1,
      petFacing = true,
      activeKeys = null,
      showLabels = true
    } = opts;
    if (alpha <= 0.01 || scale <= 0.05) return;

    // Native drawKeyboard center in stage coords:
    // BOARD.x = 268, w = 298 -> center X ≈ 417; projected vertical center ≈ 346
    const nativeCX = 417;
    const nativeCY = 344;

    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.translate(x, y);
    c.scale(scale, scale);

    // Subtle warm golden-cream summoned floating halo beneath the keyboard
    const halo = c.createRadialGradient(0, 6, 18, 0, 6, 178);
    halo.addColorStop(0, 'rgba(255, 226, 152, 0.34)');
    halo.addColorStop(0.65, 'rgba(255, 206, 174, 0.14)');
    halo.addColorStop(1, 'rgba(255, 206, 174, 0)');
    c.fillStyle = halo;
    c.beginPath();
    c.ellipse(0, 6, 178, 56, 0, 0, Math.PI * 2);
    c.fill();

    c.translate(-nativeCX, -nativeCY);
    drawKeyboard(c, { petFacing, activeKeys, showLabels });
    c.restore();
  }

  // Sleek flat-cel Silver "Bitten-Banana" Laptop (银色·缺一口的香蕉笔记本电脑)
  // Screen faces the rabbit; silver aluminum lid back faces the viewer, positioned cleanly
  // in front of her tummy/feet (well below her chin, whiskers, and gold zipper pull!).
  function drawBananaLaptop(c, opts = {}) {
    const {
      x = 488,
      bottomY = 1094,
      appear = 1,
      bounceY = 0,
      tilt = 0,
      activeGlow = 0,
      glowX = 0,       // -1..1 horizontal focus of screen glow / trackpad highlight
      mode = 'typing'  // 'typing' | 'mouse' | 'flustered'
    } = opts;
    if (appear <= 0.01) return;

    const INK = '#440604';
    const topW = 472;
    const botW = 532;
    const h = 232; // Top edge at 1094 - 232 = 862 (clear of gold zipper at y=820 & chin at y=745!)
    const topY = -h;

    c.save();
    c.translate(x, bottomY + bounceY);
    c.rotate(tilt);

    // 1. Soft desk contact shadow beneath laptop base
    c.fillStyle = 'rgba(54, 42, 36, 0.16)';
    c.beginPath();
    c.ellipse(0, 6, botW * 0.52, 18, 0, 0, Math.PI * 2);
    c.fill();

    // 2. Subtle warm upward screen-glow cast from the display facing the rabbit
    if (activeGlow > 0.02) {
      const gx = glowX * 140;
      const glow = c.createRadialGradient(gx, topY - 4, 18, gx, topY - 12, 235);
      const rgb = mode === 'mouse' ? '255, 214, 150' : '255, 224, 162';
      glow.addColorStop(0, `rgba(${rgb}, ${(0.34 * activeGlow).toFixed(3)})`);
      glow.addColorStop(0.55, `rgba(${rgb}, ${(0.12 * activeGlow).toFixed(3)})`);
      glow.addColorStop(1, `rgba(${rgb}, 0)`);
      c.fillStyle = glow;
      c.beginPath();
      c.ellipse(gx, topY - 10, 235, 86, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Helper for sleek chamfered-corner trapezoid path of the silver lid
    function lidPath(inset = 0) {
      const tw = topW - inset * 2;
      const bw = botW - inset * 2;
      const ty = topY + inset;
      const by = -14 - inset * 0.5;
      const r = Math.max(8, 28 - inset * 0.6);
      const p = new Path2D();
      p.moveTo(-tw * 0.5 + r, ty);
      p.lineTo(tw * 0.5 - r, ty);
      p.quadraticCurveTo(tw * 0.5, ty, tw * 0.5 + 3, ty + r);
      p.lineTo(bw * 0.5 - 2, by - r * 0.7);
      p.quadraticCurveTo(bw * 0.5, by, bw * 0.5 - r, by);
      p.lineTo(-bw * 0.5 + r, by);
      p.quadraticCurveTo(-bw * 0.5, by, -bw * 0.5 + 2, by - r * 0.7);
      p.lineTo(-tw * 0.5 - 3, ty + r);
      p.quadraticCurveTo(-tw * 0.5, ty, -tw * 0.5 + r, ty);
      p.closePath();
      return p;
    }

    // 3. Slim lower aluminum deck lip / hinge bar at the bottom
    c.fillStyle = '#aeb6c4';
    c.strokeStyle = INK;
    c.lineWidth = 8.5;
    c.lineJoin = 'round';
    roundedRect(c, -botW * 0.515, -24, botW * 1.03, 28, 12, '#b6becb', INK, 8.5);
    // Tiny dark rubber feet nubs on left/right underside
    roundedRect(c, -botW * 0.42, 0, 42, 8, 4, '#5a3d38');
    roundedRect(c, botW * 0.42 - 42, 0, 42, 8, 4, '#5a3d38');

    // 4. Main matte-silver aluminum lid body (clean cel-shaded vertical gradient)
    const lid = lidPath(0);
    const silverGrad = c.createLinearGradient(0, topY, 0, -14);
    silverGrad.addColorStop(0, '#eef1f6');
    silverGrad.addColorStop(0.45, '#dce1ea');
    silverGrad.addColorStop(1, '#c3cbd8');
    c.fillStyle = silverGrad;
    c.fill(lid);

    // Subtle crisp diagonal metallic sheen band clipped strictly inside the silver lid
    c.save();
    c.clip(lid);
    c.fillStyle = 'rgba(255, 255, 255, 0.36)';
    c.beginPath();
    c.moveTo(-185, topY - 10);
    c.lineTo(-82, topY - 10);
    c.lineTo(-190, 0);
    c.lineTo(-275, 0);
    c.closePath();
    c.fill();

    c.fillStyle = 'rgba(255, 255, 255, 0.22)';
    c.beginPath();
    c.moveTo(-58, topY - 10);
    c.lineTo(-24, topY - 10);
    c.lineTo(-132, 0);
    c.lineTo(-162, 0);
    c.closePath();
    c.fill();

    // Subtle soft bottom bevel shade inside lid
    c.fillStyle = 'rgba(116, 128, 148, 0.22)';
    c.fillRect(-botW * 0.6, -34, botW * 1.2, 24);

    // Subtle top rim highlight line
    c.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-topW * 0.44, topY + 6);
    c.lineTo(topW * 0.44, topY + 6);
    c.stroke();
    c.restore();

    // Bold cocoa cel outer contour matching the rabbit's exact #440604 ink weight!
    c.strokeStyle = INK;
    c.lineWidth = 9.0;
    c.lineJoin = 'round';
    c.stroke(lid);

    // Subtle thin chamfer accent line along the hinge seam
    c.fillStyle = '#8b95a6';
    roundedRect(c, -86, -24, 172, 10, 5, '#8f98a8', INK, 4.5);

    // 5. Iconic Cute "缺一口的香蕉" (Bitten Banana) Logo centered on the silver lid!
    c.save();
    c.translate(0, topY + h * 0.47);
    c.scale(1.16, 1.16);
    c.rotate(-0.14);

    // Classic arched banana crescent with an unmistakable Apple-style circular bite cutout on the right belly!
    const banana = new Path2D();
    // Top stem tip
    banana.moveTo(18, -46);
    banana.quadraticCurveTo(26, -50, 30, -42);       // Cute rounded banana stem top
    banana.quadraticCurveTo(31, -33, 25, -26);       // Stem neck
    // Upper outer curve down to the top rim of the circular bite mark
    banana.bezierCurveTo(36, -17, 40, -5, 37, 2);
    // Crisp, unmistakable Apple-style circular BITE MARK curving deeply inward!
    banana.bezierCurveTo(16, 0, 12, 22, 31, 30);
    // Lower outer curve below the bite sweeping around to the bottom tip
    banana.bezierCurveTo(20, 44, -2, 51, -26, 48);
    banana.bezierCurveTo(-41, 46, -50, 38, -48, 30); // Rounded bottom tip
    banana.bezierCurveTo(-46, 23, -34, 22, -20, 16); // Inner concave crescent curve sweeping up
    banana.bezierCurveTo(2, 7, 11, -10, 9, -31);
    banana.quadraticCurveTo(9, -41, 18, -46);
    banana.closePath();

    // Soft metallic emboss shadow behind the banana logo
    c.save();
    c.translate(2, 4);
    c.fillStyle = 'rgba(92, 102, 120, 0.22)';
    c.fill(banana);
    c.restore();

    // Warm glossy banana yellow fill with subtle top-left sheen
    const banGrad = c.createLinearGradient(-38, -44, 34, 46);
    banGrad.addColorStop(0, '#fff49e');
    banGrad.addColorStop(0.5, '#ffd84d');
    banGrad.addColorStop(1, '#f4b936');
    c.fillStyle = banGrad;
    c.fill(banana);
    c.strokeStyle = INK;
    c.lineWidth = 5.6;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke(banana);

    // Cute tiny dark brown banana stem cap
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(23, -46, 7.2, 3.6, 0.38, 0, Math.PI * 2);
    c.fill();

    // Crisp white specular curve along the upper banana peel
    c.strokeStyle = 'rgba(255, 255, 255, 0.76)';
    c.lineWidth = 4.0;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(18, -22);
    c.quadraticCurveTo(18, -8, 9, 5);
    c.stroke();
    c.restore();

    // 6. Subtle luminous activity indicator strip along top bevel (pulses softly when typing/trackpad active!)
    if (activeGlow > 0.05) {
      const barX = glowX * 130;
      const barW = mode === 'mouse' ? 88 : 66;
      c.save();
      c.globalAlpha = Math.min(0.88, activeGlow * 0.85);
      c.strokeStyle = mode === 'mouse' ? '#ffca7a' : '#ff9b8b';
      c.lineWidth = 4.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(barX - barW * 0.5, topY + 2);
      c.lineTo(barX + barW * 0.5, topY + 2);
      c.stroke();
      c.restore();
    }

    c.restore();
  }

  // Desk-coordinate mouse pad bounds (cozy right next to the left edge of the keyboard, matching original proportions).
  const MOUSE_PAD = {
    minX: 186, maxX: 234,
    minY: 26,  maxY: 82,
    homeX: 212, homeY: 56
  };

  function mouseMountPoint(mx, my) {
    // Top-center grip point on the mouse dome.
    return project(mx, my + 2, 12.5);
  }

  function drawMouse(c, state = {}) {
    const mx = state.x ?? MOUSE_PAD.homeX;
    const my = state.y ?? MOUSE_PAD.homeY;
    const leftDown = !!state.leftDown;
    const rightDown = !!state.rightDown;
    const wheelFlash = !!state.wheelFlash;
    const petFacing = state.petFacing !== false;

    const pt = (dx, dy, z = 0) => project(mx + dx, my + dy, z);
    const bez = (p, a, b, d) => p.bezierCurveTo(a.x, a.y, b.x, b.y, d.x, d.y);

    // Sleek ergonomic perspective mouse nicely scaled next to the keyboard
    const rx = 25, ryBack = -31, ryFront = 33;

    function shellPath(zLift) {
      const p = new Path2D();
      const top = pt(0, ryBack, 11 + zLift);
      const bot = pt(0, ryFront, 4 + zLift);
      p.moveTo(top.x, top.y);
      bez(p, pt(rx * 0.64, ryBack, 12 + zLift), pt(rx, ryBack * 0.45, 11 + zLift), pt(rx, 0, 9 + zLift));
      bez(p, pt(rx, ryFront * 0.45, 7 + zLift), pt(rx * 0.84, ryFront * 0.85, 5 + zLift), pt(rx * 0.52, ryFront * 0.96, 4 + zLift));
      bez(p, pt(rx * 0.25, ryFront, 4 + zLift), pt(-rx * 0.25, ryFront, 4 + zLift), pt(-rx * 0.52, ryFront * 0.96, 4 + zLift));
      bez(p, pt(-rx * 0.84, ryFront * 0.85, 5 + zLift), pt(-rx, ryFront * 0.45, 7 + zLift), pt(-rx, 0, 9 + zLift));
      bez(p, pt(-rx, ryBack * 0.45, 11 + zLift), pt(-rx * 0.64, ryBack, 12 + zLift), top);
      p.closePath();
      return { path: p, top, bot };
    }

    c.save();
    // Soft shadow directly on the desk surface
    const sh = pt(2, 4, 0);
    ellipse(c, sh.x, sh.y, 27 * sh.s, 23 * sh.s, 'rgba(54, 42, 36, 0.13)');

    // Lower skirt thickness
    const skirt = shellPath(-3.2);
    c.fillStyle = '#b9afa2';
    c.fill(skirt.path);
    c.strokeStyle = '#62564e';
    c.lineWidth = 1.3;
    c.stroke(skirt.path);

    // Main creamy shell
    const { path: body, top, bot } = shellPath(0);
    const hl = pt(-8, -10, 14);
    const grad = c.createRadialGradient(hl.x, hl.y, 2, hl.x, hl.y, Math.max(18, bot.y - top.y));
    grad.addColorStop(0, '#fffef9');
    grad.addColorStop(0.6, '#f6f1e8');
    grad.addColorStop(1, '#ded6ca');
    c.fillStyle = grad;
    c.fill(body);

    // Button splits & click highlights (front buttons face the user in petFacing=true, i.e. toward +y, or -y in viewerFacing)
    const btnDir = petFacing ? 1 : -1;
    const mid = pt(0, btnDir * 3, 11);
    const frontTip = btnDir > 0 ? bot : top;
    const pressFill = '#ffab9b';

    c.save();
    c.clip(body);

    // Screen-right button = pet's left button when petFacing=true (matches real user's left click mirrored? No:
    // Left click highlights the button on the pet's left / screen right when petFacing, or screen left when viewerFacing)
    const leftSideSign = petFacing ? 1 : -1;
    const buttons = [
      [leftDown, leftSideSign],
      [rightDown, -leftSideSign]
    ];
    for (const [isDown, side] of buttons) {
      const seam = new Path2D();
      seam.moveTo(mid.x, mid.y);
      bez(seam, pt(side * 9, btnDir * 3, 11), pt(side * 19, btnDir * 7, 9), pt(side * (rx + 4), btnDir * 10, 7));
      const area = new Path2D(seam);
      const corner = pt(side * (rx + 6), btnDir * 40, 2);
      const centerFar = pt(0, btnDir * 40, 2);
      area.lineTo(corner.x, corner.y);
      area.lineTo(centerFar.x, centerFar.y);
      area.lineTo(frontTip.x, frontTip.y);
      area.lineTo(mid.x, mid.y);
      area.closePath();
      c.fillStyle = isDown ? pressFill : 'rgba(255, 253, 248, 0.35)';
      c.fill(area);
      c.strokeStyle = '#cbc2b6';
      c.lineWidth = 1.0;
      c.stroke(seam);
    }

    // Center divider seam
    c.beginPath();
    c.moveTo(mid.x, mid.y);
    c.lineTo(frontTip.x, frontTip.y);
    c.strokeStyle = '#bab0a3';
    c.lineWidth = 1.1;
    c.stroke();

    // Scroll wheel
    const wPos = pt(0, btnDir * 18, 9);
    const wNext = pt(0, btnDir * 22, 8);
    const wScale = wPos.s;
    c.save();
    c.translate(wPos.x, wPos.y);
    c.rotate(Math.atan2(wNext.x - wPos.x, wNext.y - wPos.y));
    roundedRect(c, -4.2 * wScale, -7.2 * wScale, 8.4 * wScale, 14.4 * wScale, 4 * wScale, '#6e635b');
    roundedRect(c, -3.0 * wScale, -5.8 * wScale, 6.0 * wScale, 11.6 * wScale, 3 * wScale, wheelFlash ? '#ff8b78' : '#febeaf');
    c.restore();

    c.restore(); // end clip

    // Crisp outer rim stroke
    c.strokeStyle = '#6c6057';
    c.lineWidth = 1.25;
    c.stroke(body);
    c.restore();

    return mouseMountPoint(mx, my);
  }

  // Subtle warm-gold/peach expanding magic ripple ring at the casting paw tip
  function drawMagicRing(c, ring) {
    const u = ring.progress;
    if (!(u >= 0 && u < 1)) return;
    const easeOut = 1 - Math.pow(1 - u, 2.2);
    const r = 8 + 24 * easeOut;
    const alpha = Math.max(0, (1 - u) * 0.58);
    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    c.arc(ring.x, ring.y, r, 0, Math.PI * 2);
    c.strokeStyle = ring.color || '#f7c552';
    c.lineWidth = Math.max(1.0, 2.6 * (1 - u * 0.65));
    c.stroke();
    c.restore();
  }

  // Flat-cel 4-point cartoon sparkle (✦) or tiny dot bursting out from the casting paw
  function drawMagicSparkle(c, sp) {
    const u = sp.progress;
    if (!(u >= 0 && u < 1)) return;
    const x = sp.x + sp.vx * u;
    const y = sp.y + sp.vy * u + 0.5 * sp.g * u * u;
    const scale = u < 0.18 ? (u / 0.18) * 1.15 : Math.max(0, 1.15 * (1 - (u - 0.18) / 0.82));
    const r = sp.size * scale;
    if (r < 0.6) return;

    c.save();
    c.translate(x, y);
    c.rotate(sp.rot + sp.spin * u);
    c.globalAlpha = Math.max(0, Math.min(1, (1 - u) * 2.2));
    c.fillStyle = sp.color;

    if (sp.star) {
      // Crisp 4-point flat-cel star ✦
      const inner = r * 0.30;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : inner;
        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(68, 6, 4, 0.42)';
      c.lineWidth = 0.9;
      c.stroke();
    } else {
      c.beginPath();
      c.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  // Q-bounce parabolic popping keycap bubble from the magic casting paw!
  function floatKey(c, bubble) {
    const { label, x, y, vx = 0, vy = -115, g = 92, tilt = 0, progress, opacity = 1 } = bubble;
    if (!label || !(progress >= 0 && progress < 1)) return;
    const u = progress;
    const px = x + vx * u;
    const py = y + vy * u + 0.5 * g * u * u;

    // Springy Q-bounce pop-in: 0.45 -> 1.16 -> 1.0
    let popScale = 1;
    if (u < 0.11) {
      popScale = 0.45 + 0.71 * (u / 0.11);
    } else if (u < 0.24) {
      popScale = 1.16 - 0.16 * ((u - 0.11) / 0.13);
    } else if (u > 0.78) {
      popScale = 1 - 0.14 * ((u - 0.78) / 0.22);
    }

    const alpha = opacity * Math.min(1, u * 12, (1 - u) * 3.8);
    const w = Math.max(28, label.length * 8.8 + 13);
    const h = 28;

    c.save();
    c.translate(px, py);
    c.rotate(tilt * (1 - u * 0.4));
    c.scale(popScale, popScale);
    c.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Crisp cel keycap matching rabbit palette (warm cream cap + dark cocoa rim)
    roundedRect(c, -w / 2, -h / 2 + 3, w, h, 8, 'rgba(68, 22, 16, 0.20)');
    roundedRect(c, -w / 2, -h / 2 + 1, w, h, 8, '#d4c8ba');
    roundedRect(c, -w / 2 + 1.5, -h / 2, w - 3, h - 4, 6.5, '#fffdf7', '#5a2a22', 1.5);

    c.fillStyle = '#44120c';
    c.font = '800 14.5px "Segoe UI", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, 0, -1.5);
    c.restore();
  }

  globalThis.Desk = {
    WIDTH,
    HEIGHT,
    BOARD,
    MOUSE_PAD,
    project,
    quad,
    getLayout,
    getKey,
    mouseMountPoint,
    drawKeyboard,
    drawFloatingKeyboard,
    drawBananaLaptop,
    drawMouse,
    drawMagicRing,
    drawMagicSparkle,
    floatKey,
    roundedRect,
    ellipse
  };
})();
