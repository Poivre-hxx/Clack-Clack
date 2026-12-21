/* Handover audio cues synchronized with Choreography.exchange timelines. */
(() => {
  'use strict';
  const {RABBIT,POMERANIAN,pets} = Choreography;
  const RABBIT_GAIN = 0.8;
  // One soft reply to the rabbit. Trim the two double barks before the
  // second attack and compensate for the quieter Westie recording.
  const DOG_REPLY = {
    collie:     {gain: 0.18, maxDur: 0.34},
    shepherd:   {gain: 0.14, maxDur: 0.50},
    westie:     {gain: 0.50, maxDur: 0.34},
    pomeranian: {gain: 0.14}
  };
  const CLIPS = [
    'bark_collie',
    'bark_shepherd',
    'bark_westie',
    'bark_pomeranian',
    'slide_pomeranian',
    'rabbit_walk',
    'rabbit_walk_alt',
    'rabbit_collar',
    'rabbit_yawn_in',
    'rabbit_yawn_out'
  ];

  function rabbitCue(at, clip, gain) {
    return {at, clip, gain: gain * RABBIT_GAIN};
  }

  // The two slipper recordings have about 60 ms of scuff before contact.
  // Place each foot separately so shorter strides and a full stop stay in sync.
  function footsteps(list, contacts) {
    contacts.forEach(([time, gain], i) => {
      list.push(rabbitCue(time - 0.06, i % 2 ? 'rabbit_walk_alt' : 'rabbit_walk', gain));
    });
  }

  // Return sorted handover cues {at, clip, gain, maxDur?} for exchange(from, to).
  // Dogs trade barks with each other. With the rabbit, the dog answers
  // the rustle of the collar as it nods or waves.
  function cues(from, to) {
    if (from === to || !pets[from] || !pets[to]) return [];
    const list = [];
    const rabbitInvolved = from === RABBIT || to === RABBIT;

    if (rabbitInvolved) {
      const dog = pets[to === RABBIT ? from : to].id;
      list.push({at: to === RABBIT ? 4.54 : 3.96, clip: 'bark_' + dog, ...DOG_REPLY[dog]});
      if (to === RABBIT) {
        footsteps(list, [[0.71, 0.36], [1.05, 0.50], [1.37, 0.58],
                         [1.71, 0.64], [2.03, 0.68], [2.38, 0.62]]);
        // The yawn peaks 0.18 s into the clip, as the rabbit comes halfway into view.
        list.push(rabbitCue(0.90, 'rabbit_yawn_in', 0.25));
        list.push(rabbitCue(3.77, 'rabbit_collar', 0.43));
        footsteps(list, [[6.00, 0.62], [6.28, 0.67], [6.55, 0.54]]);
        list.push(rabbitCue(6.92, 'rabbit_collar', 0.75));
        if (from === POMERANIAN) {
          list.push({at: 0.95, clip: 'slide_pomeranian', gain: 0.42, maxDur: 0.85});
          list.push({at: 5.32, clip: 'slide_pomeranian', gain: 0.44, maxDur: 0.85});
        }
      } else {
        // The longer yawn fills the pause as the rabbit looks back.
        footsteps(list, [[1.69, 0.58], [1.95, 0.64], [2.22, 0.49]]);
        list.push(rabbitCue(3.32, 'rabbit_collar', 0.62));
        footsteps(list, [[4.52, 0.60], [4.83, 0.53]]);
        list.push(rabbitCue(5.02, 'rabbit_yawn_out', 0.235));
        footsteps(list, [[6.42, 0.57], [6.66, 0.53], [6.90, 0.43],
                         [7.14, 0.32], [7.38, 0.19]]);
        if (to === POMERANIAN) {
          list.push({at: 0.55, clip: 'slide_pomeranian', gain: 0.42, maxDur: 0.85});
          list.push({at: 6.02, clip: 'slide_pomeranian', gain: 0.44, maxDur: 0.85});
        }
      }
      return list.sort((a, b) => a.at - b.at);
    }

    // Dog-to-dog handover: greeting bark, reply bark, and Pomeranian slide cues.
    if (to === POMERANIAN) {
      list.push({at: 0.55, clip: 'slide_pomeranian', gain: 0.64, maxDur: 0.88});
      list.push({at: 3.22, clip: 'bark_pomeranian', gain: 0.80});
      list.push({at: 6.02, clip: 'slide_pomeranian', gain: 0.72, maxDur: 0.88});
    } else {
      list.push({at: 3.12, clip: 'bark_' + pets[to].id, gain: 0.82});
    }

    if (from === POMERANIAN) {
      list.push({at: 0.95, clip: 'slide_pomeranian', gain: 0.56, maxDur: 0.85});
      list.push({at: 3.92, clip: 'bark_pomeranian', gain: 0.76});
      list.push({at: 4.72, clip: 'slide_pomeranian', gain: 0.68, maxDur: 0.88});
    } else {
      list.push({at: 3.92, clip: 'bark_' + pets[from].id, gain: 0.78});
    }

    return list.sort((a, b) => a.at - b.at);
  }

  function decodeBase64(dataUri) {
    const raw = atob(dataUri.split(',')[1] || '');
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes.buffer;
  }

  class SoundEngine {
    constructor(options = {}) {
      this.muted = !!options.muted;
      this.disabled = !!options.disabled;
      this.volume = options.volume ?? 0.75;
      this.ctx = null;
      this.buffers = new Map();
      this.loading = new Map();
      this.active = new Set();
      this.fallback = new Set();
    }

    src(name) {
      return globalThis.EmbeddedAudio?.[name] ?? ('assets/sfx/' + name + '.mp3');
    }

    ensureContext() {
      if (this.disabled) return null;
      if (!this.ctx) {
        const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (AudioCtx) {
          try { this.ctx = new AudioCtx(); } catch { this.ctx = null; }
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this.ensureContext();
    }

    canFetch(url) {
      return url.startsWith('data:') || globalThis.location?.protocol !== 'file:';
    }

    preload() {
      if (this.disabled) return;
      for (const name of CLIPS) {
        if (this.canFetch(this.src(name))) this.load(name);
      }
    }

    async load(name) {
      if (this.buffers.has(name)) return this.buffers.get(name);
      if (this.loading.has(name)) return this.loading.get(name);
      const url = this.src(name);
      if (!this.canFetch(url)) return null;
      const ctx = this.ensureContext();
      if (!ctx) return null;
      const job = (async () => {
        try {
          const data = url.startsWith('data:')
            ? decodeBase64(url)
            : await (await fetch(url)).arrayBuffer();
          const buf = await ctx.decodeAudioData(data.slice(0));
          this.buffers.set(name, buf);
          return buf;
        } catch {
          return null;
        } finally {
          this.loading.delete(name);
        }
      })();
      this.loading.set(name, job);
      return job;
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.muted) this.stop();
    }

    stop() {
      for (const node of this.active) {
        try { node.stop(); } catch {}
      }
      this.active.clear();
      for (const el of this.fallback) {
        try { el.pause(); el.currentTime = 0; } catch {}
      }
      this.fallback.clear();
    }

    playClip(name, gain = 1, maxDur = null) {
      if (this.disabled || this.muted) return;
      const level = Math.max(0, Math.min(1, gain * this.volume));
      const ctx = this.ensureContext();
      const cached = this.buffers.get(name);
      if (ctx && cached) {
        this.startBuffer(ctx, cached, level, maxDur);
        return;
      }
      if (ctx) {
        this.load(name).then(buf => {
          if (buf && !this.muted && !this.disabled) {
            this.startBuffer(ctx, buf, level, maxDur);
          } else if (!buf && !this.muted && !this.disabled) {
            this.playFallback(name, level, maxDur);
          }
        });
        return;
      }
      this.playFallback(name, level, maxDur);
    }

    startBuffer(ctx, buffer, level, maxDur) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const source = ctx.createBufferSource();
      const gainNode = ctx.createGain();
      const now = ctx.currentTime;
      const playDur = maxDur ? Math.min(buffer.duration, maxDur) : buffer.duration;
      source.buffer = buffer;
      gainNode.gain.setValueAtTime(level, now);
      if (maxDur && buffer.duration > maxDur) {
        const fadeStart = Math.max(now, now + playDur - 0.14);
        gainNode.gain.setValueAtTime(level, fadeStart);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + playDur);
      }
      source.connect(gainNode);
      gainNode.connect(ctx.destination);
      this.active.add(source);
      source.onended = () => this.active.delete(source);
      try {
        source.start(now, 0, playDur);
      } catch {
        this.active.delete(source);
      }
    }

    playFallback(name, level, maxDur) {
      if (typeof Audio === 'undefined') return;
      const el = new Audio(this.src(name));
      el.volume = level;
      this.fallback.add(el);
      const clean = () => this.fallback.delete(el);
      el.addEventListener('ended', clean, {once: true});
      el.addEventListener('error', clean, {once: true});
      el.play().catch(clean);
      if (maxDur) {
        setTimeout(() => {
          if (!this.fallback.has(el)) return;
          try { el.pause(); } catch {}
          clean();
        }, Math.round(maxDur * 1000));
      }
    }

    step(from, to, prevT, nextT) {
      if (this.disabled || this.muted || nextT <= prevT) return;
      for (const cue of cues(from, to)) {
        if (cue.at > prevT && cue.at <= nextT) {
          this.playClip(cue.clip, cue.gain, cue.maxDur ?? null);
        }
      }
    }
  }

  globalThis.PetSound = {CLIPS, cues, SoundEngine};
})();
