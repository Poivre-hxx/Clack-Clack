(() => {
  'use strict';

  // 3/4 Seedance 2.5 Desk Rabbit Engine (好运兔 · 磨砂缺口胡萝卜笔记本 + 弧形小桌).
  //   - Idle: Calmly seated at her curved desk behind the matte-silver bitten-carrot laptop,
  //     with gentle breathing, natural blinking, and periodic mischievous "蔫儿坏" smug expression.
  //   - Typing: Plays the flagship Seedance 2.5 high-lift alternating paw typing animation driven
  //     responsively by real typing cadence (coasts smoothly back to frame 0 when you pause!),
  //     plus optional popping A-Z keycaps & cel sparkles (controlled by tray "开启字符弹射" toggle).
  //   - Mouse: Plays the flagship Seedance 2.5 trackpad gliding & clicking animation ONLY while
  //     moving/clicking the mouse, stopping promptly ~0.42s after cursor stops.
  //   - Anti-twitch + Easter egg: Debounces ultra-fast chatter and triggers cute "宕机手忙脚乱"
  //     (@ @ spinning spiral eyes + blue anime sweat drop + frantic typing) after 12 rapid switches!

  const { WIDTH, HEIGHT, MOUSE_PAD } = Desk;

  const RABBIT_X = 384;
  const RABBIT_Y = 390;
  const RABBIT_SCALE = 0.345;
  const MOUSE_IDLE_RETURN = 0.42;
  const TYPING_HOLD = 0.48;
  const BUBBLE_DEBOUNCE = 0.035;
  const BUBBLE_LIFE = 0.68;
  const MAX_BUBBLES = 6;

  // Rapid typing <-> mouse switch detector -> cute "宕机手忙脚乱" flustered easter egg!
  const FLUSTER_SWITCHES = 12;
  const FLUSTER_WINDOW = 14.0;
  const FLUSTER_DURATION = 2.1;
  const FLUSTER_COOLDOWN = 22.0;

  const SPARKLE_COLORS = ['#ffd85a', '#fff6d6', '#ff9eb2', '#ffbe98'];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(cur, target, rate, dt) { return cur + (target - cur) * (1 - Math.exp(-rate * dt)); }

  function stepSpring1D(obj, k, vk, target, stiffness, damping, dt) {
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = Math.min(dt / steps, 1 / 120);
    for (let i = 0; i < steps; i++) {
      obj[vk] += ((target - obj[k]) * stiffness - obj[vk] * damping) * h;
      obj[k] += obj[vk] * h;
    }
  }

  function isLetterCode(code) {
    return typeof code === 'string' && /^Key[A-Z]$/.test(code);
  }

  class RabbitEngine {
    constructor(manifest, opts = {}) {
      this.manifest = manifest;
      this.pet = manifest?.pet || 'rabbit';
      this.mode = opts.live ? 'live' : 'typing'; // 'live' | 'typing' | 'mouse'
      this.petFacing = opts.petFacing !== false;
      this.showDesk = !!opts.showDesk;
      this.showLabels = opts.showLabels !== false;
      this.showFloatingLetters = opts.showFloatingLetters !== false;
      this.paused = false;
      this.speed = 1;
      this.reset();
    }

    setManifest(manifest) {
      if (!manifest) return;
      this.manifest = manifest;
      this.pet = manifest.pet || 'rabbit';
      const keepMode = this.mode;
      const keepLetters = this.showFloatingLetters;
      const keepPaused = this.paused;
      const keepSpeed = this.speed;
      this.reset();
      this.mode = keepMode;
      this.showFloatingLetters = keepLetters;
      this.paused = keepPaused;
      this.speed = keepSpeed;
    }

    reset() {
      this.t = 0;
      this.demoClock = 0;
      this.demoTapCursor = 0;
      this.rngSeed = 1337;

      this.posture = {
        gazeX: 0,
        gazeY: 0,
        earLeftRot: 0,
        earRightRot: 0,
        typingFrame: 0,
        trackpadFrame: 0,
        typingBoost: 0,
        trackpadSpeed: 1,
        laptopShakeX: 0, vLaptopShakeX: 0,
        laptopShakeY: 0, vLaptopShakeY: 0,
        laptopShakeRot: 0, vLaptopShakeRot: 0,
        laptopPulse: 0,
        // Pomeranian desk-to-laptop hop (0 = resting on beige desk outside laptop, 1 = on laptop!)
        onLaptop: 0,
        hopArc: 0,
        driftX: 0, vDriftX: 0,
        driftY: 0, vDriftY: 0,
        driftTilt: 0,
        driftSquash: 0, vDriftSquash: 0,
        // Shepherd whole-head + plush-twig-pillow touchscreen tracking & rare Idle Head Tilt ("歪头杀")
        headRot: 0, vHeadRot: 0,
        headShiftX: 0,
        headShiftY: 0,
        screenPoke: 0, vScreenPoke: 0
      };
      this.beatToggle = 0;

      this.breathPhase = 0;
      this.blink = 0;
      this.nextBlink = 2.2;
      this.blinkIdx = 0;

      // Mischievous "蔫儿坏" half-lidded smug expression timer (Rabbit only)
      this.smug = 0;
      this.smugUntil = -1;
      this.nextSmug = 9.5;
      this.smugIdx = 0;

      // Rare Idle Head Tilt ("经典歪头杀") timer (Shepherd only — upright by default!)
      this.headTiltUntil = -1;
      this.nextHeadTilt = 11.5;
      this.headTiltDir = 1;
      this.headTiltIdx = 0;

      // Rapid switching hysteresis & adorable "宕机手忙脚乱" flustered easter egg
      this.lowerMode = 'idle';
      this.lastWorkMode = null; // 'typing' | 'mouse'
      this.lastSwitchTime = -10;
      this.switchTimes = [];
      this.fluster = 0;
      this.flusterUntil = -1;
      this.flusterCooldownUntil = -1;

      this.mouseReach = 0;
      this.lastKeyTime = -10;
      this.lastKeyX = RABBIT_X;

      this.mouse = {
        x: MOUSE_PAD.homeX,
        y: MOUSE_PAD.homeY,
        tx: MOUSE_PAD.homeX,
        ty: MOUSE_PAD.homeY,
        vx: 0,
        vy: 0,
        leftDown: false,
        rightDown: false,
        leftFlashUntil: -1,
        rightFlashUntil: -1,
        wheelFlashUntil: -1,
        lastActive: -10,
        hasSample: false,
        cursorNormX: 0,
        cursorNormY: 0
      };

      this.heldKeys = new Set();
      this.keyFlashes = new Map();
      this.bubbles = [];
      this.rings = [];
      this.sparkles = [];
      this.lastBubbleTime = -10;
      this.bubbleFanIdx = 0;
    }

    rand() {
      this.rngSeed = (this.rngSeed * 1664525 + 1013904223) >>> 0;
      return this.rngSeed / 4294967296;
    }

    setMode(mode) {
      if (mode !== 'live' && mode !== 'typing' && mode !== 'mouse') return;
      if (this.mode === mode) return;
      this.mode = mode;
      this.forgetInput();
      this.demoClock = 0;
      this.demoTapCursor = 0;
    }

    setPetFacing(flag) { this.petFacing = !!flag; }

    setShowFloatingLetters(flag) {
      this.showFloatingLetters = !!flag;
      if (!this.showFloatingLetters) this.bubbles = [];
    }

    clearLetters() { this.bubbles = []; }

    triggerSmug(duration = 3.8) {
      this.smugUntil = Math.max(this.smugUntil, this.t + duration);
    }

    triggerHeadTilt(duration = 2.8, dir = 1) {
      this.headTiltDir = dir < 0 ? -1 : 1;
      this.headTiltUntil = Math.max(this.headTiltUntil, this.t + duration);
    }

    triggerFluster(duration = FLUSTER_DURATION) {
      this.flusterUntil = Math.max(this.flusterUntil, this.t + duration);
      this.flusterCooldownUntil = this.t + duration + FLUSTER_COOLDOWN;
      this.switchTimes = [];
      this.heldKeys.clear();
      this.lastKeyTime = -10;
      this.mouse.lastActive = -10;
    }

    registerWorkSwitch(nextWork) {
      if (this.t < this.flusterUntil) return false;
      if (this.lastWorkMode && this.lastWorkMode !== nextWork) {
        this.switchTimes = this.switchTimes.filter(ts => (this.t - ts) <= FLUSTER_WINDOW);
        const dtSwitch = this.t - this.lastSwitchTime;
        if (this.switchTimes.length >= 2 && dtSwitch < 0.20) {
          return false;
        }
        this.lastSwitchTime = this.t;
        this.switchTimes.push(this.t);
        this.lastWorkMode = nextWork;

        if (this.switchTimes.length >= FLUSTER_SWITCHES && this.t >= this.flusterCooldownUntil) {
          this.triggerFluster(FLUSTER_DURATION);
          return false;
        }
      } else if (!this.lastWorkMode) {
        this.lastWorkMode = nextWork;
      }
      return true;
    }

    forgetInput() {
      this.heldKeys.clear();
      this.keyFlashes.clear();
      this.bubbles = [];
      this.rings = [];
      this.sparkles = [];
      this.lastKeyTime = -10;
      this.mouse.leftDown = false;
      this.mouse.rightDown = false;
      this.mouse.lastActive = -10;
    }

    spawnTypingVfx(code, allowBubble) {
      // Spawn ripples, sparkles, and popping keycaps right around her typing paws on the keyboard!
      const size = 416;
      const dx = RABBIT_X - size * 0.5;
      const dy = 424 - size;
      const lm = this.manifest.deskLandmarks?.letterOrigin || { x: 0.492, y: 0.752 };
      // Alternate subtly between far paw (left) and near paw (right) right over the keyboard deck
      const pawSide = this.beatToggle ? 10 : -14;
      const cx = dx + lm.x * size + pawSide + (this.rand() - 0.5) * 14;
      const cy = dy + lm.y * size + (this.rand() - 0.5) * 8;

      this.rings.push({
        x: cx,
        y: cy + 2,
        born: this.t,
        life: 0.24,
        color: this.rand() > 0.5 ? '#f7c552' : '#ffab9b'
      });
      if (this.rings.length > 5) this.rings.shift();

      for (let i = 0; i < 2; i++) {
        const a = -Math.PI * 0.88 + this.rand() * Math.PI * 0.56;
        const spd = 34 + this.rand() * 34;
        this.sparkles.push({
          x: cx + (this.rand() - 0.5) * 12,
          y: cy - 3,
          vx: Math.cos(a) * spd - 14,
          vy: Math.sin(a) * spd - 22,
          g: 75,
          size: 3.8 + this.rand() * 2.8,
          star: i === 0,
          color: SPARKLE_COLORS[Math.floor(this.rand() * SPARKLE_COLORS.length)],
          rot: this.rand() * Math.PI,
          spin: (this.rand() - 0.5) * 5.0,
          born: this.t,
          life: 0.30 + this.rand() * 0.14
        });
      }
      while (this.sparkles.length > 20) this.sparkles.shift();

      // Popping letter keycap launches directly from her typing paws, arcing gracefully up-left clear of her face!
      if (allowBubble && this.showFloatingLetters && isLetterCode(code)) {
        if (this.t - this.lastBubbleTime >= BUBBLE_DEBOUNCE) {
          this.lastBubbleTime = this.t;
          const fan = [-88, -64, -44, -76][this.bubbleFanIdx++ % 4];
          const vx = fan + (this.rand() - 0.5) * 16;
          const vy = -(118 + this.rand() * 22);
          const tilt = clamp(vx * 0.0024, -0.18, 0.18);
          this.bubbles.push({
            code,
            label: code.slice(3),
            x: cx - 4,
            y: cy - 8,
            vx,
            vy,
            g: 98,
            tilt,
            born: this.t
          });
          while (this.bubbles.length > MAX_BUBBLES) this.bubbles.shift();
        }
      }
    }

    spawnTrackpadClickVfx(isRightClick) {
      const cx = 368 + (this.rand() - 0.5) * 14;
      const cy = 326;
      this.rings.push({
        x: cx,
        y: cy,
        born: this.t,
        life: 0.22,
        color: isRightClick ? '#ffab9b' : '#f7c552'
      });
      if (this.rings.length > 5) this.rings.shift();
    }

    keyDown(code, allowBubble = true) {
      if (this.paused) return;
      const keyInfo = code ? Desk.getKey(code, this.petFacing) : null;
      if (keyInfo) {
        this.heldKeys.add(code);
        this.keyFlashes.set(code, this.t + 0.15);
        this.lastKeyX = keyInfo.cx;
      }

      if (!this.registerWorkSwitch('typing')) {
        if (this.t >= this.flusterUntil) return;
      }

      const wasTyping = this.lowerMode === 'typing';
      this.mouse.lastActive = -10;
      this.lastKeyTime = this.t;

      // Kick immediately into a lively high-lift paw frame on first keystroke so response feels 0ms!
      if (!wasTyping && this.posture.typingFrame < 2) {
        this.posture.typingFrame = 2.0;
      }
      // Snappy cadence boost & tactile laptop micro-vibration + screen pulse feedback on every key!
      this.beatToggle ^= 1;
      this.posture.typingBoost = Math.min(1.0, this.posture.typingBoost + 0.45);
      this.posture.vLaptopShakeY += 62;
      this.posture.vLaptopShakeX += (this.beatToggle ? 1 : -1) * 32;
      this.posture.vLaptopShakeRot += (this.beatToggle ? -1 : 1) * 0.38;
      this.posture.laptopPulse = 1.0;

      if (this.pet === 'rabbit' && this.t > this.smugUntil + 6.0 && this.t >= this.flusterUntil && this.rand() < 0.05) {
        this.smugUntil = this.t + 2.8 + this.rand() * 1.4;
      }

      this.spawnTypingVfx(keyInfo ? code : null, allowBubble);
    }

    keyUp(code) {
      if (code) this.heldKeys.delete(code);
      else this.heldKeys.clear();
    }

    pointerMove(nx, ny, buttons = null) {
      if (this.paused) return;
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      const cx = clamp(nx, -1, 1);
      const cy = clamp(ny, -1, 1);

      const u = this.petFacing ? (1 - (cx + 1) * 0.5) : ((cx + 1) * 0.5);
      const v = (cy + 1) * 0.5;
      const newTx = lerp(MOUSE_PAD.minX, MOUSE_PAD.maxX, u);
      const newTy = lerp(MOUSE_PAD.minY, MOUSE_PAD.maxY, v);

      const dist = this.mouse.hasSample ? Math.hypot(cx - this.mouse.cursorNormX, cy - this.mouse.cursorNormY) : 0;
      const moved = this.mouse.hasSample && dist > 0.0025;
      this.mouse.hasSample = true;
      this.mouse.cursorNormX = cx;
      this.mouse.cursorNormY = cy;
      this.mouse.tx = newTx;
      this.mouse.ty = newTy;

      if (moved) {
        if (this.registerWorkSwitch('mouse')) {
          this.mouse.lastActive = this.t;
          this.lastKeyTime = -10;
          this.heldKeys.clear();
          this.posture.trackpadSpeed = clamp(0.95 + dist * 6.5, 0.95, 1.85);
        }
      }
      if (buttons) this.pointerButtons(!!buttons.left, !!buttons.right, !!buttons.wheel);
    }

    pointerButtons(leftDown, rightDown, wheel = false) {
      if (this.paused) return;
      const leftPressed = leftDown && !this.mouse.leftDown;
      const rightPressed = rightDown && !this.mouse.rightDown;
      this.mouse.leftDown = leftDown;
      this.mouse.rightDown = rightDown;

      if (leftPressed || rightPressed || wheel) {
        if (this.registerWorkSwitch('mouse')) {
          this.mouse.lastActive = this.t;
          this.lastKeyTime = -10;
        }
        if (leftPressed) this.mouse.leftFlashUntil = this.t + 0.14;
        if (rightPressed) this.mouse.rightFlashUntil = this.t + 0.14;
        if (wheel) this.mouse.wheelFlashUntil = this.t + 0.16;

        this.posture.trackpadSpeed = 1.45;
        if (leftPressed || rightPressed) {
          if (this.pet === 'rabbit') {
            this.posture.vLaptopShakeY += 26;
            this.posture.laptopPulse = Math.max(this.posture.laptopPulse, 0.45);
            this.spawnTrackpadClickVfx(rightPressed);
          } else if (this.pet === 'shepherd') {
            // Soft plush-pillow touchscreen "boop" + subtle laptop vibration (no trackpad ring)
            this.posture.vScreenPoke += 14.0;
            this.posture.vLaptopShakeY += 18;
            this.posture.laptopPulse = Math.max(this.posture.laptopPulse, 0.35);
          }
        }
      }
    }

    stepDemo(dt) {
      const prev = this.demoClock;
      if (this.mode === 'typing') {
        const loop = 4.6;
        this.demoClock = (this.demoClock + dt) % loop;
        if (this.demoClock < prev) this.demoTapCursor = 0;
        const script = [
          [0.18, 'KeyQ'], [0.36, 'KeyP'], [0.54, 'KeyW'], [0.72, 'KeyO'], [0.90, 'KeyE'],
          [1.20, 'KeyD'], [1.36, 'KeyI'], [1.52, 'KeyD'], [1.68, 'KeyI'],
          [2.02, 'KeyA'], [2.18, 'KeyS'], [2.34, 'KeyL'], [2.50, 'KeyK'], [2.66, 'KeyG'], [2.82, 'KeyH'],
          [3.18, 'KeyZ'], [3.34, 'KeyM'], [3.50, 'Space']
        ];
        while (this.demoTapCursor < script.length && script[this.demoTapCursor][0] <= this.demoClock) {
          this.keyDown(script[this.demoTapCursor][1], true);
          this.demoTapCursor++;
        }
        for (const k of [...this.heldKeys]) {
          if ((this.keyFlashes.get(k) || 0) <= this.t) this.heldKeys.delete(k);
        }
      } else if (this.mode === 'mouse') {
        const loop = 5.2;
        this.demoClock = (this.demoClock + dt) % loop;
        const a = (this.demoClock / loop) * Math.PI * 2;
        const nx = 0.85 * Math.cos(a) + 0.15 * Math.sin(3 * a);
        const ny = 0.72 * Math.sin(2 * a + 0.3);
        const clickL = (this.demoClock > 1.3 && this.demoClock < 1.48);
        const clickR = (this.demoClock > 3.5 && this.demoClock < 3.68);
        this.pointerMove(nx, ny, { left: clickL, right: clickR, wheel: false });
      }
    }

    advance(rawDt) {
      if (this.paused || !Number.isFinite(rawDt) || rawDt <= 0) return;
      const dt = Math.min(rawDt, 0.12) * (this.mode === 'live' ? 1 : this.speed);
      this.t += dt;

      if (this.mode !== 'live') this.stepDemo(dt);

      const m = this.mouse;
      const p = this.posture;

      // 1. Mouse smoothing
      const prevMx = m.x, prevMy = m.y;
      m.x = smooth(m.x, m.tx, 18, dt);
      m.y = smooth(m.y, m.ty, 18, dt);
      m.vx = smooth(m.vx, (m.x - prevMx) / Math.max(1e-4, dt), 14, dt);
      m.vy = smooth(m.vy, (m.y - prevMy) / Math.max(1e-4, dt), 14, dt);

      const flusterActive = this.t < this.flusterUntil;
      const typingActive = !flusterActive && ((this.t - this.lastKeyTime < TYPING_HOLD) || this.heldKeys.size > 0);
      const mouseActive = !flusterActive && !typingActive && (
        (this.mode === 'mouse') || m.leftDown || m.rightDown ||
        (this.t < m.leftFlashUntil) || (this.t < m.rightFlashUntil) ||
        (this.t < m.wheelFlashUntil) || (this.t - m.lastActive < MOUSE_IDLE_RETURN)
      );

      this.lowerMode = flusterActive ? 'flustered' : (typingActive ? 'typing' : (mouseActive ? 'mouse' : 'idle'));
      this.mouseReach = smooth(this.mouseReach, mouseActive ? 1 : 0, mouseActive ? 16 : 12, dt);
      this.fluster = smooth(this.fluster, flusterActive ? 1 : 0, flusterActive ? 16 : 10, dt);

      // 2. Drive Seedance 2.5 Sprite Sheet Playback (Rabbit, Pomeranian rolling, or Shepherd pillow-typing!)
      const clips = this.manifest.deskClips || {};
      const typeMeta = clips.desk_typing || clips.pom_typing || clips.shepherd_typing || { frames: 48, fps: 12 };
      const padMeta = clips.desk_trackpad || { frames: 40, fps: 10 };

      p.typingBoost = smooth(p.typingBoost, 0, 5.5, dt);
      p.trackpadSpeed = smooth(p.trackpadSpeed, 1.0, 4.5, dt);

      if (flusterActive) {
        p.typingFrame = (p.typingFrame + dt * typeMeta.fps * 1.85) % typeMeta.frames;
      } else if (typingActive) {
        const rate = typeMeta.fps * (1.0 + p.typingBoost * 0.55);
        p.typingFrame = (p.typingFrame + dt * rate) % typeMeta.frames;
      } else {
        p.typingFrame = 0;
      }

      if (mouseActive) {
        p.trackpadFrame = (p.trackpadFrame + dt * padMeta.fps * p.trackpadSpeed) % padMeta.frames;
      } else {
        p.trackpadFrame = 0;
      }

      // 2a. Pomeranian hop-on/off laptop ONLY for Typing (0 = standing on beige desk outside laptop, 1 = on keyboard!)
      //     During Idle & Mouse: stays planted cleanly on the curved desk outside the laptop,
      //     turning its cute puppy head + 豆豆眼 smoothly toward your mouse (ZERO body sliding!).
      if (this.pet === 'pomeranian') {
        const wantOnLaptop = typingActive ? 1 : 0;
        const prevOn = p.onLaptop;
        const hopRate = wantOnLaptop ? 7.0 : 5.8; // ~0.14s snappy cute hop onto keyboard, ~0.17s hop back to desk
        if (wantOnLaptop) p.onLaptop = Math.min(1, p.onLaptop + dt * hopRate);
        else p.onLaptop = Math.max(0, p.onLaptop - dt * hopRate);

        p.hopArc = Math.sin(p.onLaptop * Math.PI);
        if ((prevOn < 1 && p.onLaptop === 1) || (prevOn > 0 && p.onLaptop === 0)) {
          p.vDriftSquash += 10.5;
        }

        // Lower body & paws stay 100% rock-solid planted on the desk during mouse movement (ZERO body rocking!)
        p.driftX = 0; p.vDriftX = 0;
        p.driftY = 0; p.vDriftY = 0;
        p.driftTilt = 0;
        stepSpring1D(p, 'driftSquash', 'vDriftSquash', 0, 380, 22, dt);
        p.driftSquash = clamp(p.driftSquash, -0.20, 0.65);
      } else {
        p.onLaptop = 0; p.hopArc = 0;
        p.driftX = 0; p.driftY = 0; p.driftTilt = 0; p.driftSquash = 0;
      }

      // 2b. Crisp damped spring micro-vibration & screen glow feedback on the laptop!
      stepSpring1D(p, 'laptopShakeX', 'vLaptopShakeX', 0, 720, 32, dt);
      stepSpring1D(p, 'laptopShakeY', 'vLaptopShakeY', 0, 680, 30, dt);
      stepSpring1D(p, 'laptopShakeRot', 'vLaptopShakeRot', 0, 640, 28, dt);
      p.laptopShakeX = clamp(p.laptopShakeX, -2.6, 2.6);
      p.laptopShakeY = clamp(p.laptopShakeY, -2.0, 3.2);
      p.laptopShakeRot = clamp(p.laptopShakeRot, -0.022, 0.022);
      p.laptopPulse = smooth(p.laptopPulse, 0, 14, dt);
      if (p.laptopPulse < 0.01) p.laptopPulse = 0;

      // 3. Smooth gaze tracking telemetry (mapped onto rabbit's 3D laptop screen in LayeredRig!)
      const wantGazeX = m.hasSample ? clamp(m.cursorNormX * 0.95, -1.0, 1.0) : 0;
      const wantGazeY = m.hasSample ? clamp(m.cursorNormY * 0.90, -1.0, 1.0) : 0;
      p.gazeX = smooth(p.gazeX, wantGazeX, 14.5, dt);
      p.gazeY = smooth(p.gazeY, wantGazeY, 14.5, dt);
      p.earLeftRot = 0;
      p.earRightRot = 0;

      // 4. Gentle idle breathing & irregular natural blinking
      this.breathPhase += dt * 1.75;

      const blinkAge = this.t - this.nextBlink;
      let targetBlink = 0;
      if (blinkAge >= 0 && blinkAge < 0.20) {
        targetBlink = Math.sin((blinkAge / 0.20) * Math.PI);
      } else if (blinkAge >= 0.20) {
        const intervals = [3.6, 5.1, 0.36, 4.2, 2.9];
        this.nextBlink = this.t + intervals[this.blinkIdx++ % intervals.length];
      }
      this.blink = smooth(this.blink, targetBlink, 32, dt);

      // 2c. Shepherd whole-head + plush-twig-pillow touchscreen tracking & rare Idle Head Tilt ("经典歪头杀")!
      if (this.pet === 'shepherd') {
        if (this.lowerMode !== 'idle') {
          // Cancel rare idle head tilt immediately when user starts interacting
          this.headTiltUntil = -1;
        } else if (this.t >= this.nextHeadTilt) {
          const durations = [2.6, 3.1, 2.4, 2.9];
          const gaps = [13.0, 17.5, 14.5, 19.0];
          const dur = durations[this.headTiltIdx % durations.length];
          const gap = gaps[this.headTiltIdx % gaps.length];
          this.headTiltDir = (this.headTiltIdx % 2 === 0) ? 1 : -1;
          this.headTiltIdx++;
          this.headTiltUntil = this.t + dur;
          this.nextHeadTilt = this.t + dur + gap;
        }

        let targetRot = 0, targetSX = 0, targetSY = 0;
        if (flusterActive) {
          targetRot = Math.sin(this.t * 18) * 0.10;
          targetSY = 2.0;
        } else if (this.mouseReach > 0.02 && m.hasSample) {
          // Subtle, gentle head follow (±4.5 deg tilt, ±3.5px shift) while pupils inside the
          // golden-amber irises do the main smooth cursor tracking!
          const nx = clamp(m.cursorNormX, -1, 1);
          const ny = clamp(m.cursorNormY, -1, 1);
          const w = this.mouseReach;
          targetRot = clamp(-ny * 0.075 - nx * 0.02, -0.09, 0.08) * w;
          targetSX = (-2.0 + nx * 3.5) * w;
          targetSY = (0.5 + ny * 3.0) * w;
        } else if (this.lowerMode === 'idle' && this.t < this.headTiltUntil) {
          // Rare adorable upright -> tilted "歪头杀" (~14deg)
          targetRot = this.headTiltDir * 0.245;
          targetSX = this.headTiltDir * 2.5;
        }

        stepSpring1D(p, 'headRot', 'vHeadRot', targetRot, 240, 22, dt);
        p.headRot = clamp(p.headRot, -0.34, 0.34);
        p.headShiftX = smooth(p.headShiftX, targetSX, 14, dt);
        p.headShiftY = smooth(p.headShiftY, targetSY, 14, dt);
        stepSpring1D(p, 'screenPoke', 'vScreenPoke', 0, 420, 24, dt);
        p.screenPoke = clamp(p.screenPoke, -0.25, 0.9);
      } else {
        p.headRot = 0; p.vHeadRot = 0;
        p.headShiftX = 0; p.headShiftY = 0;
        p.screenPoke = 0; p.vScreenPoke = 0;
      }

      // 5. Periodic mischievous "蔫儿坏" half-lidded smug expression (Rabbit ONLY)
      if (this.pet === 'rabbit') {
        if (this.t >= this.nextSmug) {
          const durations = [3.6, 4.4, 3.2, 4.6];
          const gaps = [13.5, 18.0, 11.5, 16.0];
          const dur = durations[this.smugIdx % durations.length];
          const gap = gaps[this.smugIdx % gaps.length];
          this.smugIdx++;
          if (this.t > this.smugUntil && !flusterActive) this.smugUntil = this.t + dur;
          this.nextSmug = this.t + dur + gap;
        }
        const wantSmug = (!flusterActive && this.t < this.smugUntil) ? 1 : 0;
        this.smug = smooth(this.smug, wantSmug, wantSmug ? 12 : 14, dt);
      } else {
        this.smug = 0;
      }

      // 6. Expire flashes, bubbles, rings, and sparkles
      for (const [code, until] of this.keyFlashes) {
        if (this.t >= until) this.keyFlashes.delete(code);
      }
      if (this.bubbles.length) this.bubbles = this.bubbles.filter(b => (this.t - b.born) < BUBBLE_LIFE);
      if (this.rings.length) this.rings = this.rings.filter(r => (this.t - r.born) < r.life);
      if (this.sparkles.length) this.sparkles = this.sparkles.filter(s => (this.t - s.born) < s.life);
    }

    isActive() {
      const p = this.posture;
      return this.lowerMode !== 'idle' ||
        this.fluster > 0.01 ||
        Math.abs(p.laptopShakeX) > 0.04 || Math.abs(p.laptopShakeY) > 0.04 || p.laptopPulse > 0.02 ||
        p.onLaptop > 0.01 || Math.abs(p.driftX) > 0.08 || Math.abs(p.driftY) > 0.08 || Math.abs(p.driftSquash) > 0.01 ||
        Math.abs(p.headRot) > 0.005 || Math.abs(p.headShiftX) > 0.1 || Math.abs(p.headShiftY) > 0.1 || Math.abs(p.screenPoke) > 0.02 ||
        this.heldKeys.size > 0 || this.keyFlashes.size > 0 ||
        this.bubbles.length > 0 || this.rings.length > 0 || this.sparkles.length > 0 ||
        (this.smug > 0.01 && this.smug < 0.99) ||
        this.blink > 0.02;
    }

    snapshot() {
      const m = this.mouse;
      const p = this.posture;
      const activeKeys = new Set(this.heldKeys);
      for (const code of this.keyFlashes.keys()) activeKeys.add(code);

      const petPose = {
        x: RABBIT_X,
        y: RABBIT_Y,
        scale: RABBIT_SCALE,
        lowerMode: this.lowerMode,
        breath: Math.sin(this.breathPhase),
        gazeX: p.gazeX,
        gazeY: p.gazeY,
        blink: this.blink,
        smug: this.smug,
        fluster: this.fluster,
        earLeftRot: p.earLeftRot,
        earRightRot: p.earRightRot,
        typingFrame: p.typingFrame,
        trackpadFrame: p.trackpadFrame,
        laptopShakeX: p.laptopShakeX,
        laptopShakeY: p.laptopShakeY,
        laptopShakeRot: p.laptopShakeRot,
        laptopPulse: p.laptopPulse,
        onLaptop: p.onLaptop,
        hopArc: p.hopArc,
        driftX: p.driftX,
        driftY: p.driftY,
        driftTilt: p.driftTilt,
        driftSquash: p.driftSquash,
        headRot: p.headRot,
        headShiftX: p.headShiftX,
        headShiftY: p.headShiftY,
        screenPoke: p.screenPoke,
        petFacing: this.petFacing,
        elbowAngle: this.lowerMode === 'typing' ? -0.8 : 0, // Kept for desktop smoke-test compatibility
        time: this.t
      };

      const caps = this.bubbles.map(item => ({
        code: item.code,
        label: item.label,
        x: item.x,
        y: item.y,
        vx: item.vx,
        vy: item.vy,
        g: item.g,
        tilt: item.tilt,
        progress: (this.t - item.born) / BUBBLE_LIFE,
        opacity: 1
      }));

      const rings = this.rings.map(r => ({
        x: r.x,
        y: r.y,
        color: r.color,
        progress: (this.t - r.born) / r.life
      }));

      const sparkles = this.sparkles.map(sp => ({
        ...sp,
        progress: (this.t - sp.born) / sp.life
      }));

      return {
        petFacing: this.petFacing,
        showLabels: this.showLabels,
        activeKeys,
        mouse: {
          x: m.x,
          y: m.y,
          leftDown: m.leftDown || this.t < m.leftFlashUntil,
          rightDown: m.rightDown || this.t < m.rightFlashUntil,
          wheelFlash: this.t < m.wheelFlashUntil,
          petFacing: this.petFacing
        },
        pet: petPose,
        caps,
        rings,
        sparkles,
        lowerMode: this.lowerMode,
        mouseReach: this.mouseReach
      };
    }

    draw(c, bank, bg = null) {
      const state = this.snapshot();
      c.save();
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      if (bg) {
        c.fillStyle = bg;
        c.fillRect(0, 0, WIDTH, HEIGHT);
      }
      LayeredRig.drawRabbit(c, bank, this.manifest, state.pet);
      for (const ring of state.rings) Desk.drawMagicRing(c, ring);
      for (const sp of state.sparkles) Desk.drawMagicSparkle(c, sp);
      for (const cap of state.caps) Desk.floatKey(c, cap);
      c.restore();
      return state;
    }
  }

  globalThis.RabbitEngine = RabbitEngine;
  globalThis.RabbitEngine.CONST = {
    RABBIT_X,
    RABBIT_Y,
    RABBIT_SCALE,
    MOUSE_IDLE_RETURN,
    TYPING_HOLD,
    FLUSTER_SWITCHES,
    BUBBLE_DEBOUNCE,
    MAX_BUBBLES
  };
})();
