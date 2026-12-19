(() => {
  'use strict';
  // Sampled on the rabbit's unmarked cheek in the seated front cel.
  const capColor = '#fffdf6', ink = '#39363b', peach = '#febeaf', pressedPeach = '#ef9083';
  const letters = s => [...s].map(k=>['Key'+k,k]);
  // Physical key identifiers have a finite set of legends. No user strings.
  const rows = [
    [['Escape','Esc',1.25], ...Array.from({length:12},(_,i)=>['F'+(i+1),'F'+(i+1)]),['Delete','Del',1.25]],
    [['Backquote','~'], ...[...'1234567890'].map(k=>['Digit'+k,k]),['Minus','-'],['Equal','='],['Backspace','←',1.9]],
    [['Tab','Tab',1.45],...letters('QWERTYUIOP'),['BracketLeft','['],['BracketRight',']'],['Backslash','\\',1.5]],
    [['CapsLock','Caps',1.75],...letters('ASDFGHJKL'),['Semicolon',';'],['Quote',"'"],['Enter','Enter',2.2]],
    [['ShiftLeft','Shift',2.2],...letters('ZXCVBNM'),['Comma',','],['Period','.'],['Slash','/'],['ShiftRight','Shift',1.75],['ArrowUp','↑']],
    [['ControlLeft','Ctrl',1.3],['MetaLeft','◆'],['AltLeft','Alt'],['Space','',6.1],['AltRight','Alt'],['ControlRight','Ctrl',1.3],['ArrowLeft','←'],['ArrowDown','↓'],['ArrowRight','→']]
  ];
  const keys = Object.create(null);
  rows.forEach((row,j) => {
    const width = 282+5.2*j, unit=width/row.reduce((a,k)=>a+(k[2]||1),0);
    let x = 407-width/2;
    for (const [code,label,units=1] of row) {
      const w = unit*units;
      keys[code] = {x:x+w/2, y:343.5+8.72*j, label, w:w-1.9,
        color:['Escape','Enter','ArrowUp'].includes(code) ? peach : capColor};
      x+=w;
    }
  });
  function rect(c,x,y,w,h,r,color) {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=color; c.fill();
  }
  function ellipse(c,x,y,w,h,color) {
    c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fillStyle=color;c.fill();
  }
  function polygon(c,points,color) {
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function label(c,str,x,y,size) {
    c.fillStyle=ink; c.font='bold '+size+'px Arial, sans-serif';
    c.textAlign='center'; c.textBaseline='middle'; c.fillText(str,x,y);
  }
  function key(c,k,pressed) {
    const {x,y,w,label:text,color} = k;
    if (!pressed) rect(c,x-w/2-.3,y-2.6,w+.6,7.6,1.45,'#b8afa2');
    rect(c,x-w/2,y-3.4+(pressed?1:0),w,6.9,1.4,pressed?pressedPeach:color);
    label(c,text,x,y+(pressed?1.45:.45),text.length>2 ? 4.8:5.6);
  }
  function keyboard(c) {
    c.save();
    rect(c,244,387,326,16,3,'#2c292b');
    polygon(c,[[244,390],[260,336],[554,336],[570,390]],'#363236');
    polygon(c,[[249,390],[263,339],[551,339],[565,390]],'#958b80');
    rect(c,246,393,322,2,1,'#534c4e');
    for(const k of Object.values(keys)) key(c,k,false);
    c.restore();
  }
  function mouse(c,x=200,y=361,down=false) {
    c.save(); c.translate(x,y); c.transform(1,0,-.26,1,0,0);
    rect(c,-23,-22,46,49,19,'#5c554f');
    rect(c,-22,-21,44,46,18,'#b4aca0');
    rect(c,-23,-24,46,47,19,'#7c736c');
    rect(c,-22,-23,44,45,18,down?peach:capColor);
    c.beginPath();c.moveTo(-22,3);c.quadraticCurveTo(0,-3,22,3);c.moveTo(0,0);c.lineTo(0,22);
    c.lineWidth=1;c.strokeStyle='#aca397';c.stroke();
    rect(c,-3.4,-3,6.8,12,3,'#62564d'); rect(c,-2.3,-2,4.6,9,2,down?pressedPeach:peach);
    c.restore();
  }
  function floatKey(c,{code,age,right,progress=(age-.08)/.45,opacity=1}) {
    const key=keys[code];
    if(!key || !(progress>=0 && progress<1)) return;
    const u=progress,side=right ? 1 : -1;
    // Rise outside the wrist. The label never crosses the face.
    const x=384+side*(58+32*(1-(1-u)**2)),y=318-65*u;
    const text=key.label || 'Space',w=Math.max(31,text.length*8.5+14);
    c.save();c.translate(x,y);
    c.globalAlpha=opacity*Math.min(1,(1-u)*3.7,u*8);
    rect(c,-w/2,-13,w,32,7,'#73695f');
    rect(c,-w/2,-15,w,31,7,'#bfb6ab');
    rect(c,1.4-w/2,-14,w-2.8,26,6,capColor);
    label(c,text,0,.3,17);
    c.restore();
  }
  globalThis.Desk = {keys,keyboard,mouse,key,floatKey,rect,ellipse,polygon};
})();
