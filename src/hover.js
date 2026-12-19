// The orbit is a real motion cycle. Neither pointer coordinates nor button
// presses change the registered paw, hips or feet in the studio plate.
(() => {
  'use strict';
  const eyes=[
    [[97,176,21,24,-.10,'#353942'],[179,168,22,24,-.10,'#353942']],
    [[132,216,17,21,-.32,'#f6c582'],[203,194,18,21,-.32,'#f6c582']],
    [[83,155,12,12,0,'#ffffff'],[172,152,12,12,0,'#ffffff']],
    [[159.5,304.5,19,27.5,-.28,'#fce2d3'],[247,283,19,27.5,-.28,'#febeae']]
  ];
  function draw(c,img,p,blink) {
    const {width:w,height:h}=img;
    const split=[254,268,223,379][p.id];
    c.drawImage(img,0,split-1,w,h-split+1,0,split-1,w,h-split+1);
    c.translate(0,p.breath*1.8*h/p.h);
    c.drawImage(img,0,0,w,split,0,0,w,split);
    if(p.blink) blink(c,p,eyes[p.id],p.id===Choreography.RABBIT ? 1.8 : undefined);
  }
  globalThis.Hover={draw};
})();
