'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('../src/atlas.js');
require('../src/choreography.js');
require('../src/sound.js');

const {pets, RABBIT, POMERANIAN, LENGTH} = Choreography;
const {CLIPS, cues, SoundEngine} = PetSound;

test('all declared handover audio clips exist in assets/sfx', () => {
  for (const name of CLIPS) {
    const file = path.join(__dirname, '..', 'assets', 'sfx', name + '.mp3');
    assert.ok(fs.existsSync(file), 'missing ' + file);
    assert.ok(fs.statSync(file).size > 1000, 'empty ' + file);
  }
});

test('all 20 handovers have valid sorted cues matching dog and rabbit rules', () => {
  const valid = new Set(CLIPS);
  for (let from = 0; from < pets.length; from++) {
    for (let to = 0; to < pets.length; to++) {
      if (from === to) {
        assert.deepEqual(cues(from, to), []);
        continue;
      }
      const list = cues(from, to);
      assert.ok(list.length > 0, `${from}->${to} should have cues`);
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        assert.ok(valid.has(c.clip), 'unknown clip ' + c.clip);
        assert.ok(c.at > 0 && c.at < LENGTH, 'cue out of handover window');
        assert.ok(c.gain > 0 && c.gain <= 1, 'invalid gain');
        if (i > 0) assert.ok(c.at >= list[i - 1].at, 'cues not sorted');
      }
      const clips = list.map(c => c.clip);
      const hasRabbit = from === RABBIT || to === RABBIT;
      const hasPom = from === POMERANIAN || to === POMERANIAN;
      const greetings = [to, from].filter(id => id !== RABBIT).map(id => 'bark_' + pets[id].id);
      assert.deepEqual(clips.filter(c => c.startsWith('bark_')), greetings,
        `${from}->${to} each dog should greet exactly once`);
      if (hasRabbit) {
        assert.ok(clips.includes('rabbit_walk'), `${from}->${to} missing rabbit_walk`);
        assert.ok(clips.includes('rabbit_collar'), `${from}->${to} missing rabbit_collar`);
        const reply = list.find(c => c.clip.startsWith('bark_'));
        const collar = list.find(c => c.clip === 'rabbit_collar');
        assert.ok(reply.at >= collar.at + 0.63, 'let the collar rustle finish first');
        const dog = Choreography.exchange(from, to, reply.at).find(p => p.id !== RABBIT);
        assert.ok(hasPom ? ['exit_pomeranian', 'greet_pomeranian'].includes(dog.sheet) : dog.nod > 0);
        if (['bark_collie', 'bark_westie'].includes(reply.clip)) {
          assert.ok(reply.maxDur > 0.2 && reply.maxDur < 0.44, 'use just the first bark');
        }
      } else {
        assert.equal(clips.some(c => c.startsWith('rabbit_')), false);
      }
      assert.equal(clips.includes('slide_pomeranian'), hasPom, `${from}->${to} pomeranian slide mismatch`);
    }
  }
});

test('the rabbit yawns once on arrival and once on departure with every dog', () => {
  const engine = new SoundEngine();
  const played = [];
  engine.playClip = clip => played.push(clip);
  for (let dog = 0; dog < pets.length; dog++) {
    if (dog === RABBIT) continue;
    for (const [from, to, at, clip] of [
      [dog, RABBIT, 0.90, 'rabbit_yawn_in'],
      [RABBIT, dog, 5.02, 'rabbit_yawn_out']
    ]) {
      played.length = 0;
      engine.step(from, to, 0, at - 0.01);
      assert.ok(!played.some(c => c.startsWith('rabbit_yawn')));
      engine.step(from, to, at - 0.01, at);
      assert.equal(played.at(-1), clip);
      engine.step(from, to, at, LENGTH);
      assert.deepEqual(played.filter(c => c.startsWith('rabbit_yawn')), [clip]);
    }
  }
});

test('the entry yawn peaks as the rabbit crosses the left edge', () => {
  for (let dog = 0; dog < pets.length; dog++) {
    if (dog === RABBIT) continue;
    const {at} = cues(dog, RABBIT).find(c => c.clip === 'rabbit_yawn_in');
    const rabbitAt = t => Choreography.exchange(dog, RABBIT, t).find(p => p.id === RABBIT);
    const start = rabbitAt(at);
    const peak = rabbitAt(at + 0.18);
    assert.equal(start.sheet, 'walk_rabbit');
    assert.ok(start.x < 0 && start.x + (1 - start.pivot) * start.w > 0);
    assert.ok(Math.abs(peak.x) < peak.w * 0.05, 'rabbit should be halfway in view');
  }
});

test('rabbit sounds use 80% of the original mix without lowering the Pomeranian slide', () => {
  for (const [from, to, baseline, slides] of [
    [POMERANIAN, RABBIT, [0.36, 0.25, 0.50, 0.58, 0.64, 0.68, 0.62, 0.43, 0.62, 0.67, 0.54, 0.75], [0.42, 0.44]],
    [RABBIT, POMERANIAN, [0.58, 0.64, 0.49, 0.62, 0.60, 0.53, 0.235, 0.57, 0.53, 0.43, 0.32, 0.19], [0.42, 0.44]]
  ]) {
    const list = cues(from, to);
    const levels = prefix => list.filter(c => c.clip.startsWith(prefix)).map(c => c.gain);
    assert.deepEqual(levels('rabbit_'), baseline.map(g => g * 0.8));
    assert.deepEqual(levels('slide_'), slides);
  }
});

test('slipper contacts follow the rabbit’s feet and stop during the look back', () => {
  for (const [from, to, counts] of [[0, RABBIT, [6, 3]], [RABBIT, 0, [3, 2, 5]]]) {
    const steps = cues(from, to).filter(c => c.clip.startsWith('rabbit_walk'));
    const runs = [];
    let previous = -Infinity;
    for (const {at, clip} of steps) {
      const t = at + 0.06; // The recorded sole lands just after the brush.
      const actor = Choreography.exchange(from, to, t).find(p => p.id === RABBIT);
      if (actor.gait?.back) {
        const phase = actor.gait.cycle % 0.5;
        assert.ok(Math.abs(phase - 0.25) < 0.03, 'rear heel strike at ' + t);
      } else {
        assert.equal(actor.sheet, 'walk_rabbit');
        assert.ok([4, 5, 19, 20].includes(actor.frame), 'side heel strike at ' + t);
      }
      if (at - previous > 0.5) runs.push([]);
      const run = runs.at(-1);
      assert.notEqual(clip, run.at(-1), 'alternate slippers within each walk');
      run.push(clip);
      previous = at;
    }
    assert.deepEqual(runs.map(run => run.length), counts);
    if (from === RABBIT) {
      assert.ok(steps.every(c => c.at < 5.02 || c.at >= 6.20));
    }
  }
});

test('SoundEngine.step fires each cue once when advancing and stays silent when muted', () => {
  const played = [];
  const engine = new SoundEngine();
  engine.playClip = (clip, gain) => played.push({clip, gain});

  for (let i = 0; i < 196; i++) {
    engine.step(1, POMERANIAN, i * 0.04, (i + 1) * 0.04);
  }
  assert.deepEqual(played.map(p => p.clip), cues(1, POMERANIAN).map(c => c.clip));

  // Scrubbing backward or zero-step never replays cues.
  const count = played.length;
  engine.step(1, POMERANIAN, 4.0, 2.0);
  engine.step(1, POMERANIAN, 3.22, 3.22);
  assert.equal(played.length, count);

  // Muted engine emits nothing.
  engine.setMuted(true);
  engine.step(0, RABBIT, 0, LENGTH);
  assert.equal(played.length, count);
});
