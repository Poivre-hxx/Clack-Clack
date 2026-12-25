(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { WIDTH, HEIGHT } = Desk;
  const mac = window.webkit?.messageHandlers?.diDi;
  const native = document.documentElement.classList.contains('desktop') ? (mac || window.chrome.webview) : null;
  const canvas = $('stage');
  let c = canvas.getContext('2d');
  const PET_NAMES = { rabbit: '好运兔', pomeranian: '奶团博美', shepherd: '德牧' };
  const MODE_NAMES = {
    rabbit: { typing: '拍键盘打字', mouse: '划触控板', live: '跟随键鼠' },
    pomeranian: { typing: '键盘打滚', mouse: '原地歪头看', live: '跟随键鼠' },
    shepherd: { typing: '抱枕拍键盘', mouse: '抱枕戳触屏', live: '跟随键鼠' }
  };

  const rigs = {};
  let engine, bank, currentPet = 'rabbit', petSwitchSeq = 0;
  let previous = performance.now();
  let lastPaint = 0;
  let lastDemo = 'typing';
  let lastStatus = '';
  let forceNextPaint = true;
  let contextLost = false, drawErrors = 0;

  async function selectPet(petId) {
    if (petId !== 'rabbit' && petId !== 'pomeranian' && petId !== 'shepherd') return;
    const seq = ++petSwitchSeq;
    if (petId === currentPet) return;
    let rig;
    try {
      rigs[petId] ??= loadOneRig(petId);
      rig = await rigs[petId];
    } catch (err) {
      delete rigs[petId];
      if (seq === petSwitchSeq) {
        console.error(err);
        native?.postMessage('petError');
      }
      return;
    }
    if (seq !== petSwitchSeq) return;
    currentPet = petId;
    bank = rig.images;
    engine.setManifest(rig.manifest);
    if (!native) refreshWebUI();
    forceNextPaint = true;
  }

  function paint() {
    if (contextLost || !engine || !bank) return;
    if (!c) c = canvas.getContext('2d');
    c.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    c.clearRect(0, 0, WIDTH, HEIGHT);
    engine.draw(c, bank, native ? null : '#e6e8df');
    if (!native) updateStatus();
    forceNextPaint = false;
  }

  function updateStatus() {
    const live = engine.mode === 'live';
    const state = engine.paused ? '暂停' : (live ? (
      engine.lowerMode === 'flustered' ? (currentPet === 'pomeranian' ? '转晕啦' : (currentPet === 'shepherd' ? '飞机耳过载' : '宕机手忙脚乱')) :
      engine.lowerMode === 'mouse' ? MODE_NAMES[currentPet].mouse :
      engine.lowerMode === 'typing' ? MODE_NAMES[currentPet].typing : '呆萌待机'
    ) : MODE_NAMES[currentPet][engine.mode]);
    const label = PET_NAMES[currentPet] + ' · ' + state;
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
    const petsEl = $('pets');
    if (petsEl) {
      for (const button of petsEl.children) {
        button.setAttribute('aria-pressed', button.dataset.pet === currentPet);
      }
    }
    for (const button of $('actions').children) {
      button.setAttribute('aria-pressed', button.dataset.mode === engine.mode);
      if (button.dataset.mode === 'typing') button.textContent = MODE_NAMES[currentPet].typing;
      if (button.dataset.mode === 'mouse') button.textContent = MODE_NAMES[currentPet].mouse;
    }
    $('speed').textContent = engine.speed + '×';
    const letterBtn = $('toggle-letters');
    letterBtn.setAttribute('aria-pressed', engine.showFloatingLetters);
  }

  function animate(now) {
    const dt = (now - previous) / 1000;
    previous = now;
    try {
      if (contextLost || (engine.paused && !forceNextPaint)) return;
      if (!engine.paused) engine.advance(Math.min(0.12, Math.max(0, dt)));
      const minInterval = native && !engine.isActive() ? 32 : 14;
      if (!forceNextPaint && now - lastPaint < minInterval) return;
      lastPaint = now;
      paint();
      drawErrors = 0;
    } catch (err) {
      if (++drawErrors === 5) {
        console.error(err);
        native?.postMessage('renderError');
      }
    } finally {
      requestAnimationFrame(animate);
    }
  }

  canvas.addEventListener('contextlost', () => { contextLost = true; });
  canvas.addEventListener('contextrestored', () => {
    contextLost = false;
    c = canvas.getContext('2d');
    LayeredRig.resetScratch && LayeredRig.resetScratch();
    forceNextPaint = true;
  });

  function bindWeb() {
    $('play').addEventListener('click', () => {
      engine.paused = !engine.paused;
      forceNextPaint = true;
    });
    $('replay').addEventListener('click', () => {
      const m = engine.mode;
      engine.reset();
      engine.setMode(m);
      forceNextPaint = true;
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
    const petsEl = $('pets');
    if (petsEl) {
      petsEl.addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (!btn || !btn.dataset.pet) return;
        selectPet(btn.dataset.pet);
      });
    }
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
      const width = Math.max(WIDTH, Math.ceil(innerWidth * devicePixelRatio / 16) * 16);
      const height = width / 16 * 9;
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      forceNextPaint = true;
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
      } else if (m.op === 'forget') {
        engine.forgetInput();
      } else if (m.op === 'hideLetters') {
        engine.setShowFloatingLetters(false);
      } else if (m.op === 'showLetters') {
        engine.setShowFloatingLetters(true);
      } else if (m.op === 'pet') {
        selectPet(m.id);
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

        const pixels = c.getImageData(0, 0, canvas.width, canvas.height).data;
        let opaque = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] === 255) opaque++;
        const ok =
          opaque > 20000 &&
          sType.activeKeys.has('KeyD') &&
          sType.lowerMode === 'typing' &&
          sType.pet.elbowAngle < -0.15 &&
          sType.caps.length === 1 && sType.caps[0].code === 'KeyD' &&
          sType.rings.length >= 1 && sType.sparkles.length >= 1 &&
          sMouse.lowerMode === 'mouse' && sMouse.mouseReach > 0.75 && sMouse.pet.gazeX > 0.35 &&
          sMouse.pet.earLeftRot >= 0 &&
          sGaze.pet.gazeX < -0.35 &&
          sReturn.lowerMode === 'idle' && sReturn.mouseReach < 0.08;
        native.postMessage(ok ? 'tested' : 'error');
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

  async function loadOneRig(petId) {
    const embedded = globalThis.EmbeddedRigs?.[petId] ?? (petId === 'rabbit' ? globalThis.EmbeddedRig : null);
    const manifest = embedded?.manifest ?? await fetch('assets/rig/' + petId + '/rig.json').then(r => r.json());
    const images = {};
    await Promise.all(Object.entries(manifest.deskClips).map(async ([name, info]) => {
      const img = new Image();
      img.src = embedded?.images?.[name] ?? ('assets/rig/' + petId + '/' + info.file);
      await img.decode();
      images[name] = img;
    }));
    return { manifest, images };
  }

  async function init() {
    rigs.rabbit = loadOneRig('rabbit');
    const rabbit = await rigs.rabbit;
    bank = rabbit.images;
    engine = new RabbitEngine(rabbit.manifest, { live: !!native, petFacing: true });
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
