(() => {
  'use strict';
  const {RABBIT,LENGTH,pets,exchange,clamp} = Choreography;
  const mouseIdleDelay=.6;
  const durations={enter:LENGTH,leave:LENGTH,idle:8.8,typing:5.2,mouse:5.2,walk:5.2,live:0};
  const validId = id => Number.isInteger(id) && id>=0 && id<pets.length;

  // No wall clock, DOM, or keyboard text in the player. A scrub and a replay
  // of the same time always return the same pose.
  class Player {
    constructor(pet=RABBIT,live=false) {
      this.pet=validId(pet)?pet:RABBIT;
      this.partner=this.pet===0?RABBIT:0;
      this.mode=live?'live':'enter';
      this.speed=1;
      this.reset();
    }
    get duration() {return durations[this.mode];}
    get swapping() {return this.mode==='enter' || this.mode==='leave';}
    get finished() {return this.swapping && this.t>=this.duration;}
    get current() {
      if (this.swap) return this.swap.t<2.8 ? this.swap.from : this.swap.to;
      if (!this.swapping) return this.pet;
      return (this.mode==='enter')===(this.t>=2.8) ? this.pet : this.partner;
    }
    reset() {
      this.swap=null;
      this.pending=null;
      this.paused=false;
      this.t=0;
      this.forgetInput();
    }
    forgetInput() {
      this.strokes=[];
      this.nextRight=true;
      this.pointer=null;
      this.lastMouse=null;
    }
    play(mode) {
      if (!Object.hasOwn(durations,mode)) return;
      this.mode=mode;
      this.reset();
    }
    choose(id) {
      if (!validId(id)) return;
      if (this.mode==='live') {
        if (this.swap) {
          this.pending=id===this.swap.to ? null : id;
          return;
        }
        if (id!==this.pet) {
          this.swap={from:this.pet,to:id,t:0};
          this.partner=this.pet;
          this.pet=id;
          this.forgetInput();
        }
        return;
      }
      if (id===this.partner) this.partner=this.pet;
      this.pet=id;
      this.reset();
    }
    pair(id) {
      if (!validId(id) || id===this.pet || !this.swapping) return;
      this.partner=id;
      this.reset();
    }
    toggle() {
      if (this.finished) this.reset();
      else this.paused=!this.paused;
      if(this.paused) this.clearLetters();
    }
    clearLetters() {
      for(const stroke of this.strokes) delete stroke.code;
    }
    seek(fraction) {
      if (!this.duration || !Number.isFinite(fraction)) return;
      this.t=clamp(fraction)*this.duration;
      if (this.finished) this.paused=true;
    }
    advance(dt) {
      if (this.paused || !Number.isFinite(dt) || dt<0) return;
      const d=dt*(this.mode==='live'?1:this.speed);
      this.t+=d;
      if (this.swap) {
        this.swap.t+=d;
        if (this.swap.t>=LENGTH) {
          const next=this.pending;
          this.reset();
          if (next!=null) this.choose(next);
        }
      } else if (this.finished) {
        this.t=this.duration;
        this.paused=true;
      } else if (!this.swapping && this.duration) {
        this.t%=this.duration;
      }
      // Expire only the gesture. The desk mouse stays at its last position.
      if (this.pointer && this.t>=this.pointer.until) this.pointer=null;
      while(this.strokes.length && this.t-this.strokes[0].time>=.6) this.strokes.shift();
      for (const stroke of this.strokes) if(this.t-stroke.time>=.53) delete stroke.code;
    }
    tap(code) {
      if (this.mode!=='live' || this.swap || this.paused) return;
      const last=this.strokes.at(-1);
      if (last && this.t-last.time<.055) return;
      const letter=typeof code==='string' && /^Key[A-Z]$/.test(code);
      const right=letter ? !'QWERTASDFGZXCVB'.includes(code[3]) : this.nextRight;
      const stroke={time:this.t,right};
      this.nextRight=!right;
      for(const s of this.strokes) if(s.right===stroke.right) delete s.code;
      if (letter) {
        // A keycap only exists until that wrist is needed again.
        stroke.code=code;
      }
      this.strokes.push(stroke);
      this.pointer=null;
    }
    move(dx=0,dy=0,down=false) {
      if (this.mode!=='live' || this.swap || this.paused) return;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      this.pointer={dx,dy,until:this.t+mouseIdleDelay,clicked:down ? this.t : this.pointer?.clicked};
      this.lastMouse=Actions.pointer(dx,dy,false);
      this.strokes=[];
    }
    scene() {
      if (this.swap) return {actors:exchange(this.swap.from,this.swap.to,this.swap.t)};
      if (this.swapping) {
        const [a,b]=this.mode==='enter' ? [this.partner,this.pet] : [this.pet,this.partner];
        return {actors:exchange(a,b,this.t)};
      }
      if (this.mode==='live') {
        const p=this.pointer;
        if (p) return Actions.mouse(this.pet,this.t,{dx:p.dx,dy:p.dy,
          down:p.clicked!=null && this.t-p.clicked<.18});
        const scene=Actions.typing(this.pet,this.t,this.strokes);
        return {...scene,mouse:this.lastMouse};
      }
      return Actions.demo(this.pet,this.mode,this.t);
    }
  }
  globalThis.PetPlayer=Player;
})();
