(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {WIDTH,HEIGHT,pets,POMERANIAN}=Choreography;
  const mac=window.webkit?.messageHandlers?.diDi;
  const native=document.documentElement.classList.contains('desktop') ? mac || window.chrome.webview : null;
  const capture=native && window.diDiCapture;
  const player=new PetPlayer(POMERANIAN,!!native);
  const sound=new PetSound.SoundEngine({disabled:!!capture});
  const canvas=$('stage'), c=canvas.getContext('2d');
  const names={enter:'入场',leave:'退场',idle:'待机',typing:'敲键盘',mouse:'隔空控鼠',walk:'走路',live:'跟随键鼠'};
  const createCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  let bank,signature,previous=performance.now(),lastDemo='idle',lastStatus='';
  function refresh() {
    const live=player.mode==='live';
    document.body.classList.toggle('live-mode',live);
    $('live').setAttribute('aria-checked',live);
    $('hint').hidden=!live;
    $('pairing').hidden=!player.swapping;
    $('partner').replaceChildren(...pets.map((p,i)=>new Option(p.name,i)).filter(o=>Number(o.value)!==player.pet));
    $('partner').value=player.partner;
    names.walk=player.pet===POMERANIAN?'滑行':'走路';
    $('actions').querySelector('[data-mode="walk"]').textContent=names.walk;
    for (const button of $('members').children) button.setAttribute('aria-pressed',+button.dataset.id===(player.pending??player.pet));
    for (const button of $('actions').children) button.setAttribute('aria-pressed',button.dataset.mode===player.mode);
    $('speed').textContent=player.speed+'×';
    $('mute').setAttribute('aria-pressed',sound.muted);
    $('mute').textContent=sound.muted?'🔇':'🔊';
    $('mute').title=sound.muted?'开启换班音效':'关闭换班音效';
  }
  function status() {
    const live=player.mode==='live';
    const state=player.finished?'已到岗':player.paused?'暂停':player.swap?'换班':names[player.mode];
    const label=pets[player.current].name+' · '+state;
    if (lastStatus!==label) {
      $('caption').textContent=label;
      lastStatus=label;
      document.body.classList.toggle('paused',player.paused);
      $('play').title=player.finished?'重播':player.paused?'播放':'暂停';
      $('play').setAttribute('aria-label',$('play').title);
    }
    if(live) return;
    const fraction=player.t/player.duration;
    $('progress').value=Math.round(fraction*1000);
    $('progress').style.setProperty('--pc',fraction*100+'%');
    const stamp=player.t.toFixed(1)+' / '+player.duration.toFixed(1)+' s';
    if ($('stamp').value!==stamp) $('stamp').value=stamp;
  }
  function paint(force=false) {
    const scene=player.scene();
    const next=JSON.stringify(scene);
    if (force || next!==signature) {
      signature=next;
      c.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
      c.clearRect(0,0,WIDTH,HEIGHT);
      PetScene.draw(c,bank,scene);
    }
    if (!native) status();
  }
  function activeHandover() {
    if (player.swap) return {from:player.swap.from,to:player.swap.to,t:player.swap.t};
    if (player.swapping) {
      const [from,to]=player.mode==='enter'?[player.partner,player.pet]:[player.pet,player.partner];
      return {from,to,t:player.t};
    }
    return null;
  }
  function animate(now) {
    const delta=(now-previous)/1000;
    if (!player.paused && delta>=(native && !player.swap && !player.strokes.length && !player.letters.length && !player.pointer ? .032 : .015)) {
      previous=now;
      const queued=player.pending;
      const before=activeHandover();
      player.advance(Math.min(.12,delta));
      const after=activeHandover();
      if (before) {
        const nextT=after && after.from===before.from && after.to===before.to ? after.t : Choreography.LENGTH;
        sound.step(before.from,before.to,before.t,nextT);
      }
      if (queued!=null && player.pending==null && !native) refresh();
      paint();
    }
    requestAnimationFrame(animate);
  }
  function portraits() {
    const crops=[[160,174,350],[214,190,426],[152,158,374],[362,328,720],[224,160,392]];
    for (const [id,pet] of pets.entries()) {
      const button=document.createElement('button');
      button.dataset.id=id;
      const head=createCanvas(208,184);
      const g=head.getContext('2d');
      const {sheet,frame}=Choreography.sit(id);
      const [sx,sy,w,h]=PetAtlas[sheet][frame];
      const [cx,cy,size]=crops[id], scale=196/size;
      g.imageSmoothingQuality='high';
      g.beginPath();g.ellipse(104,92,103,92,0,0,Math.PI*2);g.clip();
      g.drawImage(bank[sheet],sx,sy,w,h,104-cx*scale,92-cy*scale,w*scale,h*scale);
      head.setAttribute('aria-hidden','true');
      button.append(head,pet.name);
      $('members').appendChild(button);
    }
  }
  function bindWeb() {
    portraits();
    function change(fn) {
      sound.unlock();
      const prevSwap=player.swap;
      fn();
      if (player.paused || (!player.swap && prevSwap) || player.t===0) sound.stop();
      previous=performance.now();
      refresh();
      paint();
    }
    $('members').addEventListener('click',e=>{
      const button=e.target.closest('button');
      if (button) change(()=>player.choose(Number(button.dataset.id)));
    });
    $('actions').addEventListener('click',e=>{
      const button=e.target.closest('button');
      if (button) change(()=>player.play(button.dataset.mode));
    });
    $('partner').onchange=e=>change(()=>player.pair(Number(e.target.value)));
    $('play').onclick=()=>change(()=>player.toggle());
    $('replay').onclick=()=>change(()=>player.reset());
    $('progress').oninput=e=>{sound.stop();player.seek(Number(e.target.value)/1000);paint();};
    $('speed').onclick=()=>change(()=>{
      const speeds=[1,.5,.25,1.5];
      player.speed=speeds[(speeds.indexOf(player.speed)+1)%speeds.length];
    });
    $('mute').onclick=()=>{sound.unlock();sound.setMuted(!sound.muted);refresh();};
    $('live').onclick=()=>change(()=>{
      if(player.mode!=='live') {lastDemo=player.mode;player.play('live');canvas.focus({preventScroll:true});}
      else player.play(lastDemo);
    });
    document.addEventListener('keydown',e=>{
      if (player.mode!=='live' || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.key===' ' || e.key==='Enter') && e.target.closest('button,select,input')) return;
      if (e.target.closest('input,textarea,[contenteditable=true]')) return;
      player.tap(e.code);
      paint();
    });
    document.addEventListener('keyup',e=>{
      if (player.mode!=='live') return;
      player.release(e.code);
      paint();
    });
    function point(e) {
      if (player.mode!=='live' || !e.isPrimary) return;
      const rect=canvas.getBoundingClientRect();
      player.move(2*(e.clientX-rect.left)/rect.width-1,2*(e.clientY-rect.top)/rect.height-1,e.type==='pointerdown');
    }
    canvas.addEventListener('pointermove',point);
    canvas.addEventListener('pointerdown',point);
    window.addEventListener('blur',()=>{if (!player.paused) player.forgetInput();});
    refresh();
  }
  function bindDesktop() {
    let captured;
    function resize() {
      canvas.width=capture ? WIDTH*2 : Math.max(WIDTH,Math.ceil(innerWidth*devicePixelRatio/16)*16);
      canvas.height=canvas.width/16*9;
      paint(true);
    }
    resize();
    window.addEventListener('resize',resize);
    function receive(m) {
      if (capture && m.op==='frame') {
        // The close-up includes the instant a tap begins. The original
        // walkthrough samples the end of its 40 ms simulation step.
        if(m.fps!==50) player.advance(1/25);
        paint();
        // The recorder only gets the app's own transparent drawing surface.
        const png=captured===signature ? '-' : canvas.toDataURL('image/png').split(',')[1];
        captured=signature;
        native.postMessage('frame '+player.current+' '+png);
        if(m.fps===50) player.advance(1/50);
        return;
      }
      if (m.op==='key') player.tap(m.code,m.right);
      else if (m.op==='letter') player.showLetter(m.code);
      else if (m.op==='release') player.release();
      else if (m.op==='move') player.move(m.x,m.y,!!m.down);
      else if (m.op==='choose') {
        sound.unlock();
        if (player.mode!=='live') player.play('live');
        player.choose(m.id);
      }
      else if (m.op==='mute') { sound.setMuted(!!m.value); }
      else if (m.op==='pause') { if (player.paused!==m.value) { player.toggle(); if (player.paused) sound.stop(); } }
      else if (m.op==='hideLetters') player.clearLetters();
      else if (m.op==='test') {
        sound.setMuted(true);
        player.move(-1,-1);
        const a=player.scene();
        player.move(1,1);
        const b=player.scene();
        player.advance(1.99);
        const waiting=player.scene();
        player.advance(.01);
        const rest=player.scene();
        player.move(.7,.3);
        player.tap('KeyD');
        player.advance(.045);
        const raised=player.scene().actors[0].tap;
        paint(true);
        player.release();
        const hit=player.scene();
        player.clearLetters();
        if (a.mouse.x<b.mouse.x && a.mouse.y<b.mouse.y && a.actors[0].x===b.actors[0].x &&
            b.actors[0].orbit!==undefined && waiting.actors[0].orbit!==undefined &&
            rest.actors[0].sheet==='idle_pomeranian' && player.current===POMERANIAN &&
            rest.mouse.x===b.mouse.x && rest.mouse.y===b.mouse.y &&
            raised===3 && hit.caps[0]?.code==='KeyD' && hit.actors[0].tap===undefined &&
            !hit.key && !player.scene().caps.length) {
          paint(true);
          native.postMessage('tested');
        }
        return;
      }
      paint();
    }
    if (mac) {
      // AppKit handles the original mouse-down event, including Control-click.
      window.diDiReceive=receive;
      window.diDiHitTest=(x,y)=>c.getImageData(Math.floor(x*canvas.width),Math.floor(y*canvas.height),1,1).data[3]>10;
    } else {
      canvas.addEventListener('contextmenu',e=>{e.preventDefault();native.postMessage('menu');});
      canvas.addEventListener('pointerdown',e=>{if(e.button===0)native.postMessage('drag');});
      native.addEventListener('message',e=>receive(e.data));
    }
  }
  async function init() {
    const images=await Promise.all(Object.keys(PetAtlas).map(async name=>{
      const img=new Image();
      img.src=globalThis.EmbeddedArt?.[name] ?? 'assets/frames/'+name+'.png';
      await img.decode();
      return [name,img];
    }));
    bank=PetScene.prepare(images,createCanvas);
    sound.preload();
    if (native) bindDesktop(); else bindWeb();
    previous=performance.now();
    paint(true);
    document.documentElement.dataset.ready='true';
    native?.postMessage('ready');
    if (!capture) requestAnimationFrame(animate);
  }
  init().catch(err=>{
    $('issue').hidden=false;
    native?.postMessage('error');
    console.error(err);
  });
})();
