// The head and resting body are registered to the same drawing on every tap.
(() => {
  'use strict';
  const {pets} = Choreography;
  const strips=pets.map(({id})=>'tap_'+id);
  const left=[1,2,3,2,1],right=[1,2,2,2,1];
  const contact=.10;
  function sheet(id) {
    return strips[id];
  }
  function frame(t,strokes) {
    let l=0,r=0;
    for(const stroke of strokes) {
      const index=Math.floor((t-stroke.time)*50+1e-7);
      if(index<0 || index>=left.length) continue;
      if(stroke.right) r=Math.max(r,right[index]);
      else l=Math.max(l,left[index]);
    }
    return r*4+l;
  }
  function apply(p,t,strokes) {
    p.tap=frame(t,strokes);
  }
  globalThis.Paws={sheet,apply,frame,contact};
})();
