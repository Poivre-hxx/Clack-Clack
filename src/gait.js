// Authored walk cycles handle forward travel. The rabbit's reverse view
// keeps a separate footfall and expression layer so it can stop mid-stride.
(() => {
  'use strict';
  const {ease,FLOOR,LINE}=Choreography;
  function stride(cycle,offset,travel,amount) {
    const u=(cycle+offset+1)%1;
    const swing=Math.max(0,(u-.54)/.46);
    // Smoothstep supplies a zero-velocity handoff at toe-off and contact.
    return {x:(.27-u+ease(swing))*travel*amount,up:Math.sin(swing*Math.PI)**2*amount};
  }
  function nod(c,img,p,[sx,sy,w,h],eyes) {
    const forward=p.sheet==='bridge';
    const split=forward?[301,332,280][p.id]:[300,356,317][p.id];
    const anchor=w*p.pivot;
    c.drawImage(img,sx,sy+split-1,w,h-split+1,0,split-1,w,h-split+1);
    c.save();
    c.translate(anchor,split+12*p.nod);
    c.rotate((forward ? .073 : -.043)*p.nod);
    c.translate(-anchor,-split);
    c.drawImage(img,sx,sy,w,split,0,0,w,split);
    if(p.blink)eyes(c,p);
    c.restore();
  }
  function rabbitFoot(c,far,back,step,ground) {
    const hip=(back?104:116)+(far?42:0);
    const y=back?339:345;
    const x=hip+step.x+(far?3:-7);
    const floor=ground-(far?4:2)-step.up*16;
    const toe=floor-17-step.up*5;
    c.beginPath();c.moveTo(hip-21,y);
    c.bezierCurveTo(hip-22,y+20,x-21,floor-33,x-19,floor-18);
    c.bezierCurveTo(x-16,floor-1,x-9,floor,x+11,floor);
    c.bezierCurveTo(x+29,floor,x+40,toe+11,x+33,toe);
    c.quadraticCurveTo(x+29,toe-8,x+16,toe-7);
    c.quadraticCurveTo(x+15,floor-32,hip+20,y);
    c.fillStyle=far?'#f3aba2':'#ffbcb1';c.fill();c.stroke();
    c.save();c.lineWidth*=.5;c.beginPath();
    c.moveTo(x+23,floor-2);c.quadraticCurveTo(x+24,floor-8,x+20,floor-12);
    c.stroke();c.restore();
  }
  function collar(c,head) {
    c.beginPath();c.moveTo(-20,215);c.lineTo(81,215);
    c.bezierCurveTo(117,209,169,214,181,230);c.lineTo(270,232);
    c.lineTo(270,head?-12:450);c.lineTo(-20,head?-12:450);
    c.closePath();c.clip();
  }
  function expression(c,look,blink) {
    // Hold the ivory fur in place while the pupils lead the turn.
    const fur='#feb7ae',ink='#45110c';
    c.fillStyle=fur;
    c.beginPath();c.ellipse(134,161,35,34,0,0,Math.PI*2);c.fill();
    c.fillRect(176,146,39,28);
    c.beginPath();c.ellipse(177,188,21,15,0,0,Math.PI*2);c.fill();
    c.beginPath();c.ellipse(129,163,27.5,29,0,0,Math.PI*2);
    c.fillStyle='#fce3d4';c.fill();
    for(const [cx,y,r] of [[130,162,17],[197,154,12]]) {
      c.save();c.translate(cx,y);c.rotate(-.10);
      const shift=4-look*8,open=1-blink;
      c.fillStyle=c.strokeStyle=ink;
      if(open>.015) {
        c.beginPath();c.ellipse(shift,0,r,19*open,0,0,Math.PI);c.fill();
      }
      c.lineWidth=3.6;c.beginPath();c.moveTo(-r-6,0);
      c.quadraticCurveTo(-1,blink*8,r+5,0);c.stroke();
      c.restore();
    }
    const nx=183-look*6;
    c.fillStyle='#d84f5c';c.beginPath();c.moveTo(nx-5,178);
    c.quadraticCurveTo(nx,176,nx+6,177);c.lineTo(nx+1,184);c.closePath();c.fill();
    c.strokeStyle=ink;c.lineWidth=2.8;
    c.beginPath();c.moveTo(nx-8-look*7,190);
    c.quadraticCurveTo(nx,194+look*4,nx+9+look*5,190-4*look);
    c.stroke();
  }
  function rabbit(c,img,p,[sx,sy,w,h]) {
    const {cycle,weight,travel,back,look,blink}=p.gait;
    const scale=p.w/w;
    c.lineCap=c.lineJoin='round';c.lineWidth=LINE/scale;c.strokeStyle='#43100c';
    for(const far of [true,false]) {
      const step=stride(cycle,far ? .75 : .25,travel/scale,weight);
      rabbitFoot(c,far,back,step,h+(FLOOR-p.y)/scale);
    }
    const draw=()=>c.drawImage(img,sx,sy,w,h,0,0,w,h);
    if(back) {
      // The feet, clasped paws and tail stay in one continuous back view.
      // Only the head turns above the fixed collar.
      c.save();
      c.translate(133-4*look,235-2*look);
      c.rotate(.096-.127*look+.025*blink);
      c.translate(-133,-230);
      collar(c,true);draw();expression(c,look,blink);
      c.restore();
      collar(c,false);
    }
    c.beginPath();c.moveTo(0,0);c.lineTo(w,0);
    if(back) {
      c.lineTo(w,351);c.lineTo(177,354);c.lineTo(161,360);
      c.lineTo(125,363);c.lineTo(115,374);c.lineTo(104,378);
      c.lineTo(89,378);c.lineTo(76,368);c.lineTo(70,359);c.lineTo(0,350);
    } else {
      c.lineTo(w,354);c.lineTo(196,361);c.lineTo(188,367);
      c.lineTo(161,367);c.lineTo(144,369);c.lineTo(125,373);
      c.lineTo(106,375);c.lineTo(95,371);c.lineTo(87,366);
      c.lineTo(75,368);c.lineTo(66,365);c.lineTo(0,360);
    }
    c.closePath();c.clip();draw();
  }
  globalThis.Gait={rabbit,nod};
})();
