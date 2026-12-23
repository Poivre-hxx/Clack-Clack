(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { WIDTH, HEIGHT } = Desk;
  const mac = window.webkit?.messageHandlers?.diDi;
  const native = document.documentElement.classList.contains('desktop') ? (mac || window.chrome.webview) : null;
  const canvas = $('stage');
  let c = canvas.getContext('2d');
  const names = { typing: '高抬拍键盘', mouse: '划触控板', live: '跟随键鼠' };

  let engine, bank;
  let previous = performance.now();
  let lastPaint = 0;
  let lastDemo = 'typing';
  let lastStatus = '';
  let forceNextPaint = true;

  function paint() {
    if (!engine || !bank) return;
    if (!c) c = canvas.getContext('2d');
    if (!c) return;
    c.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    c.clearRect(0, 0, WIDTH, HEIGHT);
    engine.draw(c, bank, native ? null : '#e6e8df');
    if (!native) updateStatus();
  }

  function updateStatus() {
    const live = engine.mode === 'live';
    const state = engine.paused ? '暂停' : (live ? (engine.lowerMode === 'flustered' ? '宕机手忙脚乱' : engine.lowerMode === 'mouse' ? '划触控板' : engine.lowerMode === 'typing' ? '拍键盘打字' : '呆萌待机') : names[engine.mode]);
    const label = '好运兔 · ' + state;
    if (lastStatus !== label) {
      $('caption').textContent = label;
      lastStatus = label;
      document.body.classList.toggle('paused', engine.paused);
      $('play').title = engine.paused ? '播放' : '暂停';
      $('play').setAttribute('aria-label', $('play').title);
    }
  }

  function refreshWebUI() {
    const live = engine.mode === 'live';
    document.body.classList.toggle('live-mode', live);
    $('live').setAttribute('aria-checked', live);
    $('hint').hidden = !live;
    for (const button of $('actions').children) {
      button.setAttribute('aria-pressed', button.dataset.mode === engine.mode);
    }
    $('speed').textContent = engine.speed + '×';
    const letterBtn = $('toggle-letters');
    letterBtn.setAttribute('aria-pressed', engine.showFloatingLetters);
  }

  function animate(now) {
    const dt = (now - previous) / 1000;
    previous = now;
    if (engine && !engine.paused) {
      engine.advance(Math.min(0.12, Math.max(0, dt)));
    }
    const minInterval = (native && engine && !engine.isActive()) ? 32 : 14;
    if (forceNextPaint || (now - lastPaint >= minInterval)) {
      forceNextPaint = false;
      lastPaint = now;
      paint();
    }
    requestAnimationFrame(animate);
  }

  canvas.addEventListener('contextlost', e => e.preventDefault());
  canvas.addEventListener('contextrestored', () => {
    c = canvas.getContext('2d');
    forceNextPaint = true;
    paint();
  });

  function bindWeb() {
    $('play').addEventListener('click', () => {
      engine.paused = !engine.paused;
      forceNextPaint = true;
      paint();
    });
    $('replay').addEventListener('click', () => {
      const m = engine.mode;
      engine.reset();
      engine.setMode(m);
      forceNextPaint = true;
      paint();
    });
    $('speed').addEventListener('click', () => {
      const list = [1, 0.5, 0.25, 1.5];
      engine.speed = list[(list.indexOf(engine.speed) + 1) % list.length];
      refreshWebUI();
    });
    $('live').addEventListener('click', () => {
      if (engine.mode === 'live') {
        engine.setMode(lastDemo);
      } else {
        lastDemo = engine.mode;
        engine.setMode('live');
        canvas.focus();
      }
      refreshWebUI();
      forceNextPaint = true;
    });
    $('actions').addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      lastDemo = btn.dataset.mode;
      engine.setMode(lastDemo);
      engine.paused = false;
      refreshWebUI();
      forceNextPaint = true;
    });
    $('toggle-letters').addEventListener('click', () => {
      engine.setShowFloatingLetters(!engine.showFloatingLetters);
      refreshWebUI();
      forceNextPaint = true;
    });

    document.addEventListener('keydown', e => {
      if (engine.mode !== 'live' || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('button,select,input')) return;
      if (e.target.closest('input,textarea,[contenteditable=true]')) return;
      engine.keyDown(e.code, true);
      forceNextPaint = true;
    });
    document.addEventListener('keyup', e => {
      if (engine.mode !== 'live') return;
      engine.keyUp(e.code);
      forceNextPaint = true;
    });
    function onPointer(e) {
      if (engine.mode !== 'live' || !e.isPrimary) return;
      const rect = canvas.getBoundingClientRect();
      const nx = 2 * (e.clientX - rect.left) / rect.width - 1;
      const ny = 2 * (e.clientY - rect.top) / rect.height - 1;
      const left = (e.buttons & 1) !== 0 || (e.type === 'pointerdown' && e.button === 0);
      const right = (e.buttons & 2) !== 0 || (e.type === 'pointerdown' && e.button === 2);
      engine.pointerMove(nx, ny, { left, right, wheel: false });
      forceNextPaint = true;
    }
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('wheel', () => {
      if (engine.mode !== 'live') return;
      engine.pointerButtons(engine.mouse.leftDown, engine.mouse.rightDown, true);
      forceNextPaint = true;
    }, { passive: true });
    window.addEventListener('blur', () => {
      if (!engine.paused) engine.forgetInput();
    });
    refreshWebUI();
  }

  function bindDesktop() {
    function resize() {
      canvas.width = Math.max(WIDTH, Math.ceil(innerWidth * devicePixelRatio / 16) * 16);
      canvas.height = canvas.width / 16 * 9;
      forceNextPaint = true;
      paint();
    }
    resize();
    window.addEventListener('resize', resize);

    function receive(m) {
      if (!m || typeof m !== 'object') return;
      if (m.op === 'key') {
        engine.keyDown(m.code || null, m.bubble !== false);
      } else if (m.op === 'release') {
        engine.keyUp(m.code || null);
      } else if (m.op === 'move') {
        engine.pointerMove(m.x, m.y, { left: !!m.left, right: !!m.right, wheel: !!m.wheel });
      } else if (m.op === 'wheel') {
        engine.pointerButtons(engine.mouse.leftDown, engine.mouse.rightDown, true);
      } else if (m.op === 'pause') {
        engine.paused = !!m.value;
        if (engine.paused) engine.forgetInput();
      } else if (m.op === 'hideLetters') {
        engine.setShowFloatingLetters(false);
      } else if (m.op === 'showLetters') {
        engine.setShowFloatingLetters(true);
      } else if (m.op === 'desk') {
        engine.showDesk = !!m.show;
      } else if (m.op === 'view') {
        engine.setPetFacing(m.petFacing !== false);
      } else if (m.op === 'test') {
        // Automated desktop smoke test verifying typing, gaze follow, mouse grip & 2s return, and perspective toggle
        engine.reset();
        engine.setMode('live');
        engine.setPetFacing(true);
        engine.keyDown('KeyD', true);
        for (let i = 0; i < 5; i++) engine.advance(1 / 60);
        const sType = engine.snapshot();
        paint();
        engine.keyUp('KeyD');
        engine.pointerMove(0.75, -0.35, { left: true, right: false, wheel: false });
        for (let i = 0; i < 24; i++) engine.advance(1 / 60);
        const sMouse = engine.snapshot();
        engine.pointerMove(-0.75, 0.35, { left: false, right: false, wheel: false });
        for (let i = 0; i < 16; i++) engine.advance(1 / 60);
        const sGaze = engine.snapshot();
        for (let i = 0; i < 160; i++) engine.advance(1 / 60);
        const sReturn = engine.snapshot();
        engine.setPetFacing(false);
        paint();

        const ok =
          sType.activeKeys.has('KeyD') &&
          sType.lowerMode === 'typing' &&
          sType.pet.elbowAngle < -0.15 &&
          sType.caps.length === 1 && sType.caps[0].code === 'KeyD' &&
          sType.rings.length >= 1 && sType.sparkles.length >= 1 &&
          sMouse.lowerMode === 'mouse' && sMouse.mouseReach > 0.75 && sMouse.pet.gazeX > 0.35 &&
          sMouse.pet.earLeftRot >= 0 &&
          sGaze.pet.gazeX < -0.35 &&
          sReturn.lowerMode === 'idle' && sReturn.mouseReach < 0.08;
        if (ok) native.postMessage('tested');
        return;
      }
      forceNextPaint = true;
    }

    if (mac) {
      window.diDiReceive = receive;
      window.diDiHitTest = (x, y) => c.getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1).data[3] > 10;
    } else {
      canvas.addEventListener('contextmenu', e => { e.preventDefault(); native.postMessage('menu'); });
      canvas.addEventListener('pointerdown', e => { if (e.button === 0) native.postMessage('drag'); });
      native.addEventListener('message', e => receive(e.data));
    }
  }

  async function loadRig() {
    const manifest = globalThis.EmbeddedRig?.manifest ?? await fetch('assets/rig/rabbit/rig.json').then(r => r.json());
    const images = {};
    const entries = [
      ...Object.entries(manifest.layers),
      ...Object.entries(manifest.armSheets || {}),
      ...Object.entries(manifest.lowerSheets || {}),
      ...Object.entries(manifest.deskClips || {})
    ];
    await Promise.all(entries.map(async ([name, info]) => {
      const img = new Image();
      img.src = globalThis.EmbeddedRig?.images?.[name] ?? ('assets/rig/rabbit/' + info.file);
      await img.decode();
      images[name] = img;
    }));
    return { manifest, images };
  }

  async function init() {
    const loaded = await loadRig();
    bank = loaded.images;
    engine = new RabbitEngine(loaded.manifest, { live: !!native, petFacing: true });
    if (native) bindDesktop();
    else bindWeb();
    previous = performance.now();
    paint();
    document.documentElement.dataset.ready = 'true';
    native?.postMessage('ready');
    requestAnimationFrame(animate);
  }

  init().catch(err => {
    $('issue').hidden = false;
    native?.postMessage('error');
    console.error(err);
  });
})();
