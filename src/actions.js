(() => {
  'use strict';
  const {clamp,ease,RABBIT,POMERANIAN,sit,pose,CENTER} = Choreography;

  function blink(t) {
    // A fast close, a brief hold and a softer return. Occasional double blink.
    const clock = ((t%8.8)+8.8)%8.8;
    for (const cue of [1.83,5.62,5.96]) {
      const u = clock - cue;
      if(u>=0 && u<.21) return Math.min(ease(u/.055),ease((.21-u)/.075));
    }
    return 0;
  }
  function idle(id,t) {
    if(id===POMERANIAN){
      const actor=sit(id);
      // Blinking, breathing and ear flicks are part of the recorded take.
      actor.frame=Math.floor(t*PetAtlas[actor.sheet].length/4.4)%PetAtlas[actor.sheet].length;
      return {actors:[actor]};
    }
    const pause = id===RABBIT && (t%8.8)>3.78 && (t%8.8)<4.65;
    const actor = sit(id,CENTER,pause);
    const breath=1-Math.cos(t*3/8.8*2*Math.PI);
    return {actors:[{...actor,blink:!pause && blink(t),breath}]};
  }
  function typing(id,t,strokes) {
    const scene=idle(id,t);
    const last=strokes.at(-1);
    if(!last || t-last.time>=.6) return scene;
    const actor=scene.actors[0];
    Paws.apply(actor,t,strokes);
    const contact=Paws.contact;
    // A new wrist may already be lifting when the previous one lands.
    const down=strokes.findLast(s=>s.code && t-s.time>=contact-1e-7 && t-s.time<contact+.11);
    if(down) scene.key=down.code;
    scene.caps=strokes.filter(s=>s.code && t-s.time<.53)
      .map(s=>({age:t-s.time-contact+.08,code:s.code,right:s.right}));
    return scene;
  }
  function pointer(dx,dy,down) {
    return {x:136+clamp((dx+1)/2)*78,y:327+clamp((dy+1)/2)*52,down};
  }
  function mouse(id,t,{dx=0,dy=0,down=false}) {
    // The body and the autonomous idle motion never inherit pointer movement.
    const sheet='hover_'+Choreography.pets[id].id,frames=PetAtlas[sheet];
    const phase=(t/2.6)%1;
    // The Westie take draws a second outline past the high point. Ease the
    // paw back with six clean exposures from the beginning of that arc.
    const retrace=sheet==='hover_westie'?6:0;
    // Play the shorter wrist circles twice per breath.
    const wrist=id===RABBIT || id===POMERANIAN ? (phase*2)%1 : phase;
    const step=Math.floor(wrist*(frames.length+retrace));
    const frame=step<frames.length?step:frames.length+retrace-step;
    const pet=Choreography.pets[id],pivot=[.54,.5,.50,.58,.5][id];
    const actor=pose(id,sheet,frame,CENTER,pivot,pet.height/frames[frame][3]);
    actor.orbit=phase*2*Math.PI;
    actor.breath=.5-.5*Math.cos(actor.orbit-.4);
    actor.blink=blink(t);
    return {actors:[actor],mouse:pointer(dx,dy,down)};
  }

  // Canned gestures for the gallery and GIFs. Interactive state uses the same
  // pose functions, with live input replacing these demonstration events.
  const letters=['KeyD','KeyI','Space','KeyD','KeyI','Enter','KeyD','KeyI','Space','KeyD','KeyI','Enter'];
  const times=[.54,.76,1.01,1.23,1.5,1.98,2.49,2.72,2.94,3.19,3.42,3.84];
  function demo(id,mode,t) {
    if (mode==='walk') {
      const {walk,pets,WIDTH}=Choreography;
      const pet=pets[id],[,,w,h]=PetAtlas['walk_'+pet.id][0];
      const span=pet.walk*w/h;
      // Start and end completely outside the frame, including the long ears.
      const actor=walk(id,-span*(1-pet.pivot)-4,WIDTH+span*pet.pivot+4,t,5.2);
      return {actors:[actor]};
    }
    if (mode==='typing') {
      const u=t%5.2;
      const strokes=times.map((time,i)=>({time,right:i%2===1,code:letters[i]}))
        .filter(s=>s.time<=u && u-s.time<.7);
      return typing(id,u,strokes);
    }
    if (mode==='mouse') {
      const u=t%5.2, a=u/5.2*Math.PI*2;
      const dx=.78*Math.cos(a)+.18*Math.cos(3*a);
      const dy=.75*Math.sin(2*a+.35);
      return mouse(id,u,{dx,dy,down:(u>1.65 && u<1.83)||(u>3.92 && u<4.1)});
    }
    return idle(id,t);
  }
  globalThis.Actions={idle,typing,mouse,pointer,demo};
})();
