/* A cue list of hand-drawn cels. Times in seconds, registration at ground level. */
(() => {
  'use strict';
  const RABBIT = 3, POMERANIAN = 4, CENTER = 384, FLOOR = 336, WIDTH = 768, HEIGHT = 432, LINE = 2.6;
  const pets = [
    {id:'collie', name:'边牧', height:273, nose:172, stride:150, walk:244, pivot:.55},
    {id:'shepherd', name:'德牧', height:285, nose:214, stride:162, walk:260, pivot:.50},
    {id:'westie', name:'西高地', height:228, nose:162, stride:117, walk:211, pivot:.50},
    {id:'rabbit', name:'兔子', height:278, nose:362, stride:104, walk:302, pivot:.562, scale:.727},
    {id:'pomeranian', name:'博美', height:192, walk:192, pivot:.5}
  ];
  const clamp = t => Math.max(0, Math.min(1,t));
  function ease(t) { t=clamp(t); return t*t*(3-2*t); }
  // Use a short ease at either end, leaving a uniform stride in the middle.
  function pace(t, margin=.1) {
    const u = Math.min(clamp(t),1-clamp(t));
    const d = (u < margin ? u*u/(2*margin) : u-margin/2)/(1-margin);
    return t < .5 ? d : 1-d;
  }

  function pose(id, sheet, frame, x, pivot, scale, flip=false, lift=0) {
    const [, , w, h] = PetAtlas[sheet][frame];
    return {id, sheet, frame, x, y:FLOOR-lift, pivot, w:w*scale, h:h*scale, flip};
  }
  function sit(id, x=CENTER, sly=false) {
    if(id===POMERANIAN) return pom('idle',0,x);
    const sheet = id===RABBIT ? 'rabbit' : 'sit';
    const frame = id===RABBIT ? (sly ? 0 : 1) : id;
    const [, , w,h] = PetAtlas[sheet][frame];
    return pose(id,sheet,frame,x,pets[id].nose/w,pets[id].height/h);
  }
  // These are single takes, with a beginning and end rather than a stride.
  function pom(kind,progress,x) {
    const sheet=kind+'_pomeranian',n=PetAtlas[sheet].length;
    return pose(POMERANIAN,sheet,Math.min(n-1,Math.floor(clamp(progress)*n)),x,.5,.5);
  }
  function courtesy(frame,x) {
    const pivots = [.56,.56,.56,.56,.49,.49,.55,.56];
    const scale = frame===7 ? pets[RABBIT].height / PetAtlas.manners[frame][3] : pets[RABBIT].scale;
    return pose(RABBIT,'manners',frame,x,pivots[frame],scale);
  }
  function bridge(id,standing,x) {
    // The hinge between the grounded forepaws is the same registration
    // point in both intermediate poses. No reflection of asymmetrical fur.
    const pivot=standing ? [.55,.50,.50][id] : [.61,.54,.575][id];
    return pose(id,'bridge',2*id+Number(standing),x,pivot,.5);
  }
  function turn(frame,x) {
    // Register the three front views on the seam between the planted feet.
    const pivots = [.585,151/261,144/247,144/248,.66,.55,.51,.53];
    const size = [278,287,302,302,294,302,302,302];
    return pose(RABBIT,'turn',frame,x,pivots[frame],size[frame]/PetAtlas.turn[frame][3]);
  }
  function walk(id,start,end,t,duration,back=false) {
    const u=clamp(t/duration), distance=(end-start)*pace(u,.12);
    const pet=pets[id], x=start+distance;
    if(id===POMERANIAN) return pom('walk',u,x);
    const cycle=Math.abs(distance)/pet.stride;
    if(back) {
      // This rear view is unique to the rabbit's look back. Keep its hands
      // clasped and its feet planted through the entire change of expression.
      const actor=turn(6,x);
      const weight=ease(Math.min(u,1-u)/.16);
      actor.y-=2.5*weight*Math.sin(2*Math.PI*cycle)**2;
      actor.gait={cycle,weight,travel:pet.stride,back:true,look:0,blink:0};
      return actor;
    }
    const sheet='walk_'+pet.id, cells=PetAtlas[sheet];
    const frame=Math.floor(cycle*cells.length)%cells.length;
    return pose(id,sheet,frame,x,pet.pivot,pet.walk/cells[frame][3]);
  }
  const CENTER_DOG = 520, LEFT = 244, RIGHT = 506, MEET = 2.8, LENGTH = 7.84;
  function enter(id,t) {
    if(id===POMERANIAN) return walk(id,-120,LEFT,t-.29,MEET-.29);
    if(id===RABBIT) return walk(id,-126,LEFT,t-.12,MEET-.12);
    if(t<2.55) return walk(id,-182,LEFT,t-.45,2.10);
    return bridge(id,t<2.68,LEFT);
  }
  function makeRoom(id,t) {
    if(id===POMERANIAN) {
      if(t<.85) return sit(id);
      if(t<2.42) return walk(id,CENTER,CENTER_DOG,t-.85,1.57);
      return pom('exit',0,CENTER_DOG);
    }
    if(id===RABBIT) {
      if (t < 1.03) return sit(id,CENTER,t>.82);
      if (t < 1.17) return turn(1,CENTER);
      if (t < 1.41) return turn(2,CENTER);
      if (t < 1.56) return turn(3,CENTER);
      if (t < 2.27) return walk(id,CENTER,RIGHT,t-1.56,.71);
      if (t < 2.47) return turn(3,RIGHT);
      return turn(5,RIGHT);
    }
    if (t<.90) return sit(id);
    if (t<1.20) return bridge(id,t>=1.05,CENTER);
    if (t<2.05) return walk(id,CENTER,CENTER_DOG,t-1.20,.85);
    if (t<2.35) return bridge(id,t<2.20,CENTER_DOG);
    return sit(id,CENTER_DOG);
  }
  function rabbitArrives(t) {
    if (t < .40) return courtesy(0,LEFT);
    if (t < .65) return courtesy(1,LEFT);
    if (t < .99) return courtesy(2,LEFT);
    if (t < 1.49) return courtesy(3,LEFT);
    if (t < 2.26) return courtesy(4,LEFT);
    if (t < 2.73) return courtesy(5,LEFT);
    if (t < 3.06) return courtesy(0,LEFT);
    if (t < 3.90) return walk(RABBIT,LEFT,CENTER,t-3.06,.84);
    if (t < 4.04) return turn(3,CENTER);
    if (t < 4.19) return turn(1,CENTER);
    if (t < 4.60) return courtesy(7,CENTER);
    return sit(RABBIT,CENTER,t<4.8);
  }
  function rabbitLeaves(t) {
    if (t < .55) return turn(5,RIGHT);
    if (t < 1.05) return turn(4,RIGHT);
    if (t < 1.30) return turn(5,RIGHT);
    if (t < 1.52) return turn(3,RIGHT);
    if (t >= 5) return null;
    // Use the same back view through the stop, glance and next stride.
    const actor=t<3.40 ? walk(RABBIT,RIGHT,610,t-1.52,.70,true)
                       : walk(RABBIT,610,914,t-3.40,1.60,true);
    actor.gait.look=ease((t-2.14)/.40)*(1-ease((t-3.05)/.39));
    actor.gait.blink=Math.sin(Math.PI*clamp((t-3.15)/.27))**2;
    return actor;
  }
  function acknowledge(actor,t) {
    actor.nod=ease(t/.38)*(1-ease((t-.5)/.48));
    if(actor.sheet==='sit') actor.blink=ease((t-.24)/.11)*(1-ease((t-.49)/.14));
    return actor;
  }
  function dogArrives(id,t,rabbit) {
    const start=rabbit?3.08:2.64;
    if(t<start-.16) return acknowledge(bridge(id,false,LEFT),t-(rabbit ? .41 : .26));
    if(t<start) return bridge(id,true,LEFT);
    if(t<start+.94) return walk(id,LEFT,CENTER,t-start,.94);
    if(t<start+1.23) return bridge(id,t<start+1.07,CENTER);
    return sit(id);
  }
  function dogLeaves(id,t,rabbit) {
    const start=rabbit?2.71:1.98;
    if(t<start) return acknowledge(sit(id,CENTER_DOG),t-(rabbit?1.53:.51));
    if(t<start+.30) return bridge(id,t>=start+.15,CENTER_DOG);
    if(t<start+2.30) return walk(id,CENTER_DOG,WIDTH+186,t-start-.30,2);
    return null;
  }
  function pomArrives(t) {
    // The other pet has cleared the desk by the time the paw comes down.
    if(t<3.18) return pom('greet',t/3.18,LEFT);
    if(t<4.72) return walk(POMERANIAN,LEFT,CENTER,t-3.18,1.54);
    return sit(POMERANIAN);
  }
  function pomLeaves(t,rabbit) {
    // Close the eyes in reply, then glide away in the same take. The
    // rabbit extends its invitation a little later than the dogs bow.
    const start=rabbit?1.35:.46;
    const progress=clamp((t-start)/(5-start));
    if(progress===1) return null;
    const x=CENTER_DOG+(WIDTH+120-CENTER_DOG)*pace((progress-.32)/.68,.17);
    return pom('exit',progress,x);
  }
  function exchange(from,to,time) {
    if(time<=0) return [sit(from)];
    if(time>=LENGTH || from===to) return [sit(to)];
    if(time<MEET) return [enter(to,time),makeRoom(from,time)];
    const t=time-MEET;
    const incoming=to===POMERANIAN?pomArrives(t):to===RABBIT?rabbitArrives(t):dogArrives(to,t,from===RABBIT);
    const outgoing=from===POMERANIAN?pomLeaves(t,to===RABBIT):from===RABBIT?rabbitLeaves(t):dogLeaves(from,t,to===RABBIT);
    return outgoing?[incoming,outgoing]:[incoming];
  }

  globalThis.Choreography = {pets, WIDTH,HEIGHT,CENTER,FLOOR,RABBIT,POMERANIAN,LENGTH,LINE,clamp,ease,pose,sit,courtesy,walk,exchange};
})();
