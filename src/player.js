(() => {
  'use strict';
  const {RABBIT,POMERANIAN,LENGTH,pets,exchange,clamp} = Choreography;
  // Slow pointer movement and repositioning can leave long gaps between
  // samples. Only the mouse pose gets this grace period. A tap takes over now.
  const mouseIdleDelay=2, letterLife=.24, releaseFade=.12;
  const isLetter=code=>typeof code==='string' && /^Key[A-Z]$/.test(code);
  const durations={enter:LENGTH,leave:LENGTH,idle:8.8,typing:5.2,mouse:5.2,walk:5.2,live:0};
  const validId = id => Number.isInteger(id) && id>=0 && id<pets.length;

  // No wall clock, DOM, or keyboard text in the player. A scrub and a replay
  // of the same time always return the same pose.
  class Player {
    constructor(pet=POMERANIAN,live=false) {
      this.pet=validId(pet)?pet:POMERANIAN;
      this.partner=this.pet===0?RABBIT:0;
      this.mode=live?'live':'idle';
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
      this.letters=[];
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
      this.letters=[];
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
      if (this.pointer && this.t+1e-7>=this.pointer.until) this.pointer=null;
      // A tap ends at contact even if a platform misses its key-up. Letter
      // feedback has its own lifetime and cannot keep the paw raised.
      while(this.strokes.length && this.t-this.strokes[0].time>=Paws.contact-1e-7) this.strokes.shift();
      if(this.letters.length) this.letters=this.letters.filter(s=>
        this.t-s.time<letterLife-1e-7 && (s.released===undefined || this.t-s.released<releaseFade-1e-7));
    }
    tap(code,hand) {
      if (this.mode!=='live' || this.swap || this.paused) return;
      const right=isLetter(code) ? !'QWERTASDFGZXCVB'.includes(code[3])
        : typeof hand==='boolean' ? hand : this.nextRight;
      const stroke={time:this.t,right};
      this.nextRight=!right;
      this.letters=this.letters.filter(s=>s.right!==right);
      this.strokes.push(stroke);
      this.pointer=null;
      if(isLetter(code)) this.showLetter(code);
    }
    showLetter(code) {
      const last=this.strokes.at(-1);
      if(!last || this.paused || !isLetter(code) || last.code) return;
      last.code=code;
      this.letters.push({...last});
    }
    release(code) {
      // The desktop sends an anonymous release. In the browser a different
      // key may still be down, so release only the matching paw.
      if(this.mode!=='live' || this.swap || this.paused) return;
      const matches=s=>code===undefined || s.code===(isLetter(code)?code:undefined);
      this.strokes=this.strokes.filter(s=>!matches(s));
      for(const label of this.letters)
        if(matches(label) && label.released===undefined) label.released=this.t;
    }
    move(dx=0,dy=0,down=false) {
      if (this.mode!=='live' || this.swap || this.paused) return;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      this.pointer={dx,dy,until:this.t+mouseIdleDelay,clicked:down ? this.t : this.pointer?.clicked};
      this.lastMouse=Actions.pointer(dx,dy,false);
      this.strokes=[];
      this.letters=[];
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
          down:p.clicked!=null && this.t-p.clicked<.05});
        const scene=Actions.idle(this.pet,this.t);
        if(this.strokes.length) Paws.apply(scene.actors[0],this.t,this.strokes);
        const hit=this.strokes.at(-1);
        if(hit?.code) scene.key=hit.code;
        scene.caps=this.letters.map(s=>{
          const elapsed=(s.released??this.t)-s.time;
          const opacity=s.released===undefined?1:clamp(1-(this.t-s.released)/releaseFade);
          return {code:s.code,right:s.right,progress:.125+.875*elapsed/letterLife,opacity};
        });
        return {...scene,mouse:this.lastMouse};
      }
      return Actions.demo(this.pet,this.mode,this.t);
    }
  }
  globalThis.PetPlayer=Player;
})();
