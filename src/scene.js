(() => {
  'use strict';
  const {WIDTH,HEIGHT,RABBIT,POMERANIAN,FLOOR,LINE} = Choreography;
  const PAPER = '#e6e8df';
  // Keep the face and the ears registered during a blink. These eye mattes
  // live in the unscaled source cel's coordinates, not screen coordinates.
  const lids = [
    [[117,201,27,31,0,'#353942'],[220,201,27,31,0,'#353942']],
    [[177,253,22,25,-.32,'#f6c582'],[262,224,21,25,-.32,'#f6c582']],
    [[103,174,15,15,0,'#ffffff'],[211,174,15,15,0,'#ffffff']],
    [[276,461,33,45,0,'#fce2d3'],[441,461,33,45,0,'#febeae']]
  ];
  // Both lids converge on one arc. Preserve the coloured irises inside the
  // opening, and redraw the two solid-eyed pets as a single shrinking shape.
  const eyeInk=['#211c21','#3c2115','#3c1c10','#43100c'];
  function blink(c,p,eyes=lids[p.id]) {
    const q=p.blink,pen=LINE*PetAtlas[p.sheet][p.frame][3]/p.h;
    const solid=p.id===RABBIT || p.id===2;
    for(const [x,y,rx,ry,angle,color] of eyes) {
      c.save();c.translate(x,y);c.rotate(angle);
      const w=rx*((solid ? .84 : 1)*(1-q)+.86*q);
      const h=ry*(solid ? .9 : 1)*(1-q);
      function opening() {
        c.moveTo(w,ry*q*.13);
        for(let i=1;i<48;i++) {
          const a=i*Math.PI/24,s=Math.sin(a);
          c.lineTo(w*Math.cos(a),h*s+ry*q*(.13-.335*s*s));
        }
        c.closePath();
      }
      c.beginPath();c.ellipse(0,0,rx+1,ry+1,0,0,Math.PI*2);
      if(!solid) opening();
      c.fillStyle=color;c.fill('evenodd');
      c.beginPath();opening();
      c.lineJoin='round';c.lineWidth=pen*q;
      c.fillStyle=c.strokeStyle=eyeInk[p.id];
      if(solid)c.fill();
      c.stroke();c.restore();
    }
  }
  function cel(c,bank,p) {
    const [sx,sy,w,h] = PetAtlas[p.sheet][p.frame];
    c.save();
    c.translate(p.x,p.y);
    c.save();
    if (p.flip) c.scale(-1,1);
    c.translate(-p.pivot*p.w,-p.h);c.scale(p.w/w,p.h/h);
    if (p.sheet==='hover_pomeranian') c.drawImage(bank.hover(p.sheet,p.frame),0,0);
    else if (p.gait) Gait.rabbit(c,bank[p.sheet],p,[sx,sy,w,h]);
    else if (p.nod) Gait.nod(c,bank[p.sheet],p,[sx,sy,w,h],blink);
    else if (p.orbit!==undefined) Hover.draw(c,bank.hover(p.sheet,p.frame),p,blink);
    else {
      if (p.breath!==undefined || p.tap!==undefined || p.sheet==='idle_pomeranian') {
        // A seated breath settles into the collar. Tail and paws stay planted.
        const strip=bank.strip(Paws.sheet(p.id),p.tap||0);
        // The Pomeranian has baked-in breathing and needs no overlap.
        const split=h-strip.height+(p.id===POMERANIAN ? 0 : 1);
        c.drawImage(strip,0,h-strip.height);
        c.translate(0,(p.breath||0)*h/p.h);
        c.drawImage(bank[p.sheet],sx,sy,w,split,0,0,w,split);
      } else c.drawImage(bank[p.sheet],sx,sy,w,h,0,0,w,h);
      if (p.blink) blink(c,p);
    }
    c.restore();
    c.restore();
  }
  function shadow(c,p) {
    const rx=p.sheet==='walk_rabbit'||p.gait?.back||(p.sheet==='manners'&&p.frame!==7) ? 58 : p.w*.4;
    const x=p.x;
    Desk.ellipse(c,x,FLOOR-3,rx,6,'rgba(59,48,40,.10)');
    Desk.ellipse(c,x,FLOOR-3,rx*.79,3.6,'rgba(59,48,40,.08)');
  }
  function draw(c,bank,state) {
    c.save();
    c.imageSmoothingEnabled = true;
    // Mipmapped filtering keeps the ink on tiny whiskers smooth on desktop.
    c.imageSmoothingQuality = 'medium';
    if (state.bg) {c.fillStyle=state.bg;c.fillRect(0,0,WIDTH,HEIGHT);}
    const actors = state.actors || [Choreography.sit(state.pet ?? POMERANIAN)];
    for (const p of actors) shadow(c,p);
    const mouse=state.mouse || {};
    // The top of the keyboard is five pixels behind the seated toes.
    // A return to the idle drawing makes contact without extending an arm.
    c.save();c.translate(0,-5);
    if (bank.keyboard) c.drawImage(bank.keyboard,240,330,336,80);
    else Desk.keyboard(c);
    const key=Desk.keys[state.key];
    if (key) Desk.key(c,key,true);
    c.restore();
    Desk.mouse(c,mouse.x,mouse.y,mouse.down);
    for (const p of actors) cel(c,bank,p);
    for(const cap of state.caps || []) Desk.floatKey(c,cap);
    c.restore();
  }
  function cacheKeyboard(createCanvas) {
    const canvas = createCanvas(336*3,80*3);
    const c = canvas.getContext('2d');
    c.scale(3,3); c.translate(-240,-330);
    Desk.keyboard(c);
    return canvas;
  }
  function prepare(images,createCanvas) {
    const bank=Object.fromEntries(images),cache=new Map();
    bank.keyboard=cacheKeyboard(createCanvas);
    // Give each pose the same texture origin before downsampling. Sampling
    // directly from unrelated atlas offsets made the resting side shimmer.
    bank.strip=(sheet,index)=>{
      const rect=PetAtlas[sheet][index];
      if(!cache.has(rect)) {
        const [x,y,w,h]=rect,strip=createCanvas(w,h);
        strip.getContext('2d').drawImage(bank[sheet],x,y,w,h,0,0,w,h);
        cache.set(rect,strip);
      }
      return cache.get(rect);
    };
    // The moving sleeve can be on any row of a large atlas. Register it
    // on a reusable surface to avoid subpixel shifts from mipmap sampling.
    let current,hover;
    bank.hover=(sheet,index)=>{
      const rect=PetAtlas[sheet][index];
      if (current!==rect) {
        const [x,y,w,h]=rect;
        if(!hover || hover.width!==w || hover.height!==h) hover=createCanvas(w,h);
        const g=hover.getContext('2d');
        g.clearRect(0,0,w,h); g.drawImage(bank[sheet],x,y,w,h,0,0,w,h);
        current=rect;
      }
      return hover;
    };
    return bank;
  }
  globalThis.PetScene = {PAPER,cel,shadow,draw,prepare};
})();
