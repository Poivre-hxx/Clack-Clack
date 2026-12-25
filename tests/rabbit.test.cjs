'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas');

globalThis.Path2D = Path2D;
require(path.join(__dirname, '..', 'src', 'desk.js'));
require(path.join(__dirname, '..', 'src', 'layered-rig.js'));
require(path.join(__dirname, '..', 'src', 'rabbit-engine.js'));

const RIG_DIR = path.join(__dirname, '..', 'assets', 'rig', 'rabbit');
const manifest = JSON.parse(fs.readFileSync(path.join(RIG_DIR, 'rig.json'), 'utf8'));

function step(engine, seconds, fps = 60) {
  const n = Math.max(1, Math.round(seconds * fps));
  for (let i = 0; i < n; i++) engine.advance(seconds / n);
}

test('rabbit rig manifest has eye_patch, typing cuff layers, all head/idle layers, and Seedance hover_arm sheet', () => {
  const required = ['feet', 'torso', 'zipper', 'ear_right', 'ear_left', 'head', 'eye_patch',
    'whiskers_l', 'whiskers_r', 'brow_l', 'brow_r', 'eye_l', 'eye_r', 'mouth',
    'arm_l', 'arm_r', 'arm_l_upper', 'arm_l_cuff', 'arm_r_upper', 'arm_r_cuff'];
  for (const name of required) {
    assert.ok(manifest.layers[name], `missing layer ${name} in rig.json`);
    assert.ok(fs.existsSync(path.join(RIG_DIR, manifest.layers[name].file)), `missing file for ${name}`);
  }
  assert.ok(manifest.pivots?.cuffL && manifest.pivots?.cuffR, 'missing cuffL/cuffR pivots in rig.json');
  assert.ok(manifest.deskClips?.desk_idle && manifest.deskClips?.desk_typing && manifest.deskClips?.desk_trackpad, 'missing Seedance 2.5 deskClips in rig.json');
  for (const [k, info] of Object.entries(manifest.deskClips)) {
    assert.ok(fs.existsSync(path.join(RIG_DIR, info.file)), `missing file for deskClip ${k}`);
  }
});

test('solid-oval eye + cream eye_patch gaze tracks cursor in all 4 directions without drooping right ear', () => {
  const e = new RabbitEngine(manifest, { live: true, petFacing: true });

  // First pointer sample initializes gaze WITHOUT falsely triggering mouse hand animation!
  e.pointerMove(0.8, 0.0);
  step(e, 0.2);
  assert.equal(e.snapshot().lowerMode, 'idle', 'initial cursor sample must not falsely animate mouse hand');
  assert.ok(e.snapshot().pet.gazeX > 0.55);

  e.mouse.cursorNormX = 1; e.mouse.cursorNormY = 0;
  step(e, 0.5);
  assert.ok(e.snapshot().pet.gazeX > 0.75);
  assert.ok(e.snapshot().pet.earLeftRot >= 0, 'floppy right ear must never droop negative');

  e.mouse.cursorNormX = -1; e.mouse.cursorNormY = 0;
  step(e, 0.5);
  assert.ok(e.snapshot().pet.gazeX < -0.75);
  assert.ok(e.snapshot().pet.earLeftRot >= 0, 'floppy right ear must never droop negative');

  e.mouse.cursorNormX = 0; e.mouse.cursorNormY = -1;
  step(e, 0.5);
  assert.ok(e.snapshot().pet.gazeY < -0.65);

  e.mouse.cursorNormX = 0; e.mouse.cursorNormY = 1;
  step(e, 0.5);
  assert.ok(e.snapshot().pet.gazeY > 0.65);
});

test('typing triggers left-hand elbow swing + VFX; mouse triggers right-hand wrist circle, never droops ear, and stops promptly when stationary', () => {
  const e = new RabbitEngine(manifest, { live: true, petFacing: true });
  e.keyDown('KeyM', true);
  step(e, 0.08);
  const s1 = e.snapshot();
  assert.equal(s1.lowerMode, 'typing');
  assert.ok(s1.pet.elbowAngle < -0.20, `expected left-hand elbow swing < -0.20, got ${s1.pet.elbowAngle}`);
  assert.ok(s1.activeKeys.has('KeyM'));
  assert.equal(s1.caps.length, 1);
  assert.equal(s1.caps[0].label, 'M');
  assert.ok(s1.rings.length >= 1, 'magic ripple ring should spawn on key press');
  assert.ok(s1.sparkles.length >= 2, 'magic cel sparkles should spawn on key press');

  // Rapid burst pops multiple fanned letters up to MAX_BUBBLES
  for (const code of ['KeyA', 'KeyG', 'KeyI', 'KeyC', 'KeyD', 'KeyI']) {
    e.keyDown(code, true);
    step(e, 0.05);
  }
  const sBurst = e.snapshot();
  assert.ok(sBurst.caps.length >= 3 && sBurst.caps.length <= RabbitEngine.CONST.MAX_BUBBLES);

  // Privacy mode hides letters but keeps subtle ripple & sparkles
  e.setShowFloatingLetters(false);
  e.keyDown('KeyZ', true);
  step(e, 0.04);
  const sPriv = e.snapshot();
  assert.equal(sPriv.caps.length, 0);
  assert.ok(sPriv.sparkles.length >= 2);

  // Mouse movement & click takes over into right-hand wrist circle; floppy right ear NEVER droops (< 0)
  e.pointerMove(0.1, 0.0);
  e.pointerMove(0.75, -0.25, { left: true, right: false, wheel: false });
  step(e, 0.25);
  const sMouse = e.snapshot();
  assert.equal(sMouse.lowerMode, 'mouse');
  assert.ok(sMouse.mouseReach > 0.8);
  assert.ok(sMouse.pet.gazeX > 0.4);
  assert.ok(sMouse.pet.earLeftRot >= 0, `floppy right ear drooped on mouse click: ${sMouse.pet.earLeftRot}`);

  // Promptly returns to idle ~0.55s after mouse stops moving (while eyes still gaze at cursor!)
  e.pointerButtons(false, false, false);
  step(e, 0.65);
  const sIdle = e.snapshot();
  assert.equal(sIdle.lowerMode, 'idle');
  assert.ok(sIdle.mouseReach < 0.08);
  assert.ok(sIdle.pet.gazeX > 0.4, 'eyes should keep gazing at cursor even when mouse hand rests');

  // Periodic mischievous "蔫儿坏" smug expression triggers smoothly and recovers
  e.triggerSmug(2.0);
  step(e, 0.35);
  assert.ok(e.snapshot().pet.smug > 0.85, 'smug expression should smoothly activate');
  step(e, 2.2);
  assert.ok(e.snapshot().pet.smug < 0.15, 'smug expression should smoothly recover');

  // 12 rapid typing <-> mouse switches trigger adorable "宕机手忙脚乱" flustered easter egg, then recover!
  const ef = new RabbitEngine(manifest, { live: true, petFacing: true });
  ef.pointerMove(0, 0); // init sample
  for (let i = 0; i < 13; i++) {
    if (i % 2 === 0) ef.keyDown('KeyA', true);
    else ef.pointerMove(i % 4 === 1 ? 0.6 : -0.6, 0.1);
    step(ef, 0.24);
  }
  const sFluster = ef.snapshot();
  assert.equal(sFluster.lowerMode, 'flustered', '12 rapid switches should trigger flustered state');
  assert.ok(sFluster.pet.fluster > 0.7, `expected fluster > 0.7, got ${sFluster.pet.fluster}`);
  step(ef, 2.5);
  assert.equal(ef.snapshot().lowerMode, 'idle', 'flustered state should recover cleanly back to work/idle');
});

test('hybrid Live2D-head + Seedance-lower renders non-empty transparent frame in all 3 modes', async () => {
  const bank = {};
  for (const [name, info] of [
    ...Object.entries(manifest.layers),
    ...Object.entries(manifest.armSheets || {}),
    ...Object.entries(manifest.lowerSheets || {}),
    ...Object.entries(manifest.deskClips || {})
  ]) {
    bank[name] = await loadImage(path.join(RIG_DIR, info.file));
  }
  const e = new RabbitEngine(manifest, { live: true, petFacing: true });
  for (const act of [() => {}, () => e.keyDown('KeyQ', true), () => e.pointerMove(-0.5, 0.2)]) {
    act();
    step(e, 0.12);
    const cv = createCanvas(Desk.WIDTH, Desk.HEIGHT);
    const c = cv.getContext('2d');
    e.draw(c, bank, null);
    const data = c.getImageData(0, 0, Desk.WIDTH, Desk.HEIGHT).data;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 20) opaque++;
    assert.ok(opaque > 20000);
  }
});

test('pomeranian rig supports rolling typing, real-time magnetic trackpad drift, same-direction gaze, 12x dizzy, and zero random smug', async () => {
  const POM_DIR = path.join(__dirname, '..', 'assets', 'rig', 'pomeranian');
  const pomManifest = JSON.parse(fs.readFileSync(path.join(POM_DIR, 'rig.json'), 'utf8'));
  const pomBank = {};
  for (const [name, info] of Object.entries(pomManifest.deskClips)) {
    assert.ok(fs.existsSync(path.join(POM_DIR, info.file)), `missing pomeranian file ${info.file}`);
    pomBank[name] = await loadImage(path.join(POM_DIR, info.file));
  }

  const e = new RabbitEngine(pomManifest, { live: true, petFacing: true });
  // Idle starts OUTSIDE the laptop on the beige desk (onLaptop === 0), no random smug even after 25s
  step(e, 25.0);
  assert.equal(e.snapshot().pet.smug, 0, 'pomeranian must not trigger random smug expression');
  assert.equal(e.snapshot().pet.onLaptop, 0, 'pomeranian should rest on beige desk outside laptop when idle');

  // Mouse keeps Pomeranian planted in place on the desk (onLaptop === 0, driftX === 0) while head/eyes turn,
  // with ZERO mouse-click VFX (no ripple ring, no laptop shake, no body squash)!
  e.pointerMove(0, 0);
  e.pointerMove(0.85, 0.25, { left: true, right: false, wheel: false });
  step(e, 0.05);
  const sClick = e.snapshot();
  assert.equal(sClick.rings.length, 0, 'pomeranian must not spawn mouse-click ripple VFX');
  assert.equal(sClick.pet.laptopPulse, 0, 'pomeranian mouse click must not pulse laptop');
  assert.equal(sClick.pet.laptopShakeY, 0, 'pomeranian mouse click must not shake laptop');
  assert.equal(sClick.pet.driftSquash, 0, 'pomeranian mouse click must not squash lower body');
  step(e, 0.19);
  const sMouse = e.snapshot();
  assert.equal(sMouse.lowerMode, 'mouse');
  assert.equal(sMouse.pet.onLaptop, 0, 'pomeranian stays planted on desk outside laptop during mouse');
  assert.equal(sMouse.pet.driftX, 0, 'pomeranian body must not slide horizontally during mouse');
  assert.equal(sMouse.pet.driftTilt, 0, 'pomeranian lower body must not rock during mouse');
  assert.ok(sMouse.pet.gazeX > 0.5);

  // Typing hops right onto the laptop keyboard (onLaptop -> 1) and rolls centered on the keyboard!
  e.keyDown('KeyA', true);
  step(e, 0.20);
  const sType = e.snapshot();
  assert.equal(sType.lowerMode, 'typing');
  assert.ok(sType.pet.onLaptop >= 0.94, `expected hop onto laptop >= 0.94 when typing, got ${sType.pet.onLaptop}`);
  assert.ok(sType.caps.length === 1 && sType.caps[0].label === 'A');

  // Render all 4 Pomeranian states (idle, drift, rolling typing, 12x dizzy) non-empty transparent frames
  const cv = createCanvas(Desk.WIDTH, Desk.HEIGHT);
  const c = cv.getContext('2d');
  for (const act of [
    () => { e.reset(); },
    () => { e.pointerMove(0, 0); e.pointerMove(0.8, -0.3, { left: true }); step(e, 0.18); },
    () => { e.keyDown('KeyD', true); step(e, 0.10); },
    () => { e.triggerFluster(2.0); step(e, 0.20); }
  ]) {
    act();
    c.clearRect(0, 0, Desk.WIDTH, Desk.HEIGHT);
    e.draw(c, pomBank, null);
    const data = c.getImageData(0, 0, Desk.WIDTH, Desk.HEIGHT).data;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 20) opaque++;
    assert.ok(opaque > 20000);
  }
});

test('shepherd rig supports upright idle, rare head tilt, whole-head touchscreen pillow poke, typing, and 12x airplane-ears dizzy', async () => {
  const SHEP_DIR = path.join(__dirname, '..', 'assets', 'rig', 'shepherd');
  const shepManifest = JSON.parse(fs.readFileSync(path.join(SHEP_DIR, 'rig.json'), 'utf8'));
  const shepBank = {};
  for (const [name, info] of Object.entries(shepManifest.deskClips)) {
    assert.ok(fs.existsSync(path.join(SHEP_DIR, info.file)), `missing shepherd file ${info.file}`);
    shepBank[name] = await loadImage(path.join(SHEP_DIR, info.file));
  }

  const e = new RabbitEngine(shepManifest, { live: true, petFacing: true });
  // Upright head by default (NOT permanently tilted!), no random smug
  step(e, 1.0);
  assert.equal(e.snapshot().pet.smug, 0, 'shepherd must not trigger rabbit smug expression');
  assert.ok(Math.abs(e.snapshot().pet.headRot) < 0.02, 'shepherd idle head must start upright');

  // Rare Idle Head Tilt ("经典歪头杀") activates cleanly and returns upright
  e.triggerHeadTilt(2.0, 1);
  step(e, 0.35);
  assert.ok(e.snapshot().pet.headRot > 0.16, `expected head tilt > 0.16 rad, got ${e.snapshot().pet.headRot}`);
  step(e, 2.2);
  assert.ok(Math.abs(e.snapshot().pet.headRot) < 0.04, 'shepherd head tilt should smoothly return upright');

  // Mouse movement tracks pupils inside golden irises + subtle head follow (smaller range than rare head tilt!)
  e.pointerMove(0, 0);
  e.pointerMove(0.85, -0.9, { left: true, right: false, wheel: false });
  step(e, 0.06);
  const sClick = e.snapshot();
  assert.equal(sClick.rings.length, 0, 'shepherd mouse click should poke touchscreen without trackpad ring');
  assert.ok(sClick.pet.screenPoke > 0.1, 'shepherd mouse click should trigger soft pillow poke impulse');
  step(e, 0.24);
  const sTop = e.snapshot();
  assert.equal(sTop.lowerMode, 'mouse');
  assert.ok(sTop.pet.gazeX > 0.5 && sTop.pet.gazeY < -0.5, 'shepherd pupils should track cursor top-right');
  assert.ok(sTop.pet.headRot > 0.02 && sTop.pet.headRot < 0.12, `expected subtle head follow for top of screen, got ${sTop.pet.headRot}`);

  e.pointerMove(-0.85, 0.9, { left: false, right: false, wheel: false });
  step(e, 0.32);
  const sBot = e.snapshot();
  assert.ok(sBot.pet.gazeX < -0.5 && sBot.pet.gazeY > 0.5, 'shepherd pupils should track cursor bottom-left');
  assert.ok(sBot.pet.headRot < -0.02 && sBot.pet.headRot > -0.12, `expected subtle head dip for bottom of screen, got ${sBot.pet.headRot}`);

  // Typing pops letter and triggers typing mode
  e.keyDown('KeyS', true);
  step(e, 0.12);
  const sType = e.snapshot();
  assert.equal(sType.lowerMode, 'typing');
  assert.ok(sType.caps.length === 1 && sType.caps[0].label === 'S');

  // Render all 4 Shepherd states cleanly
  const cv = createCanvas(Desk.WIDTH, Desk.HEIGHT);
  const c = cv.getContext('2d');
  for (const act of [
    () => { e.reset(); },
    () => { e.triggerHeadTilt(2.0, 1); step(e, 0.3); },
    () => { e.pointerMove(0, 0); e.pointerMove(-0.8, 0.8, { left: true }); step(e, 0.25); },
    () => { e.keyDown('KeyD', true); step(e, 0.12); },
    () => { e.triggerFluster(2.0); step(e, 0.25); }
  ]) {
    act();
    c.clearRect(0, 0, Desk.WIDTH, Desk.HEIGHT);
    e.draw(c, shepBank, null);
    const data = c.getImageData(0, 0, Desk.WIDTH, Desk.HEIGHT).data;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 20) opaque++;
    assert.ok(opaque > 20000);
  }
});
