'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {key}=require('../tools/studio.cjs');
const {sample,runs}=require('../tools/seedance.cjs');

test('rabbit keyer removes green, retaining the ink, both fur colours and jacket',()=>{
  const w=64,h=16,frame=Buffer.alloc(w*h*4);
  const screen=[9,213,85,255];
  for(let i=0;i<w*h;i++) frame.set(screen,i*4);
  const coat=[[67,16,12,255],[254,190,175,255],[252,226,211,255],[202,28,51,255]];
  for(let i=0;i<coat.length;i++) frame.set(coat[i],4*(4*w+28+i));
  const edge=4*(4*w+27);
  frame.set([38,115,49,255],edge);
  const coverage=key(frame,w,h);
  assert.ok(coverage*w*h>4.4 && coverage*w*h<4.6);
  assert.equal(frame[3],0);
  assert.deepEqual(Array.from(frame.subarray(edge,edge+3)),coat[0].slice(0,3));
  assert.ok(Math.abs(frame[edge+3]-128)<7);
  for(let i=0;i<coat.length;i++) {
    const k=4*(4*w+28+i);
    assert.deepEqual(Array.from(frame.subarray(k,k+4)),coat[i]);
  }
});

test('do not turn an unkeyable source into a blank clip',()=>{
  assert.throws(()=>key(Buffer.alloc(64*16*4,255),64,16),/green screen/);
});

test('brown zipper antialiasing surrounded by the coat remains opaque',()=>{
  const frame=Buffer.alloc(64*16*4);
  for(let y=0;y<16;y++) for(let x=0;x<64;x++)
    frame.set(x>=20 && x<44?[202,28,51,255]:[9,213,85,255],(y*64+x)*4);
  const offset=4*(8*64+32);
  const seam=[113,88,68,255];
  frame.set(seam,offset);
  key(frame,64,16);
  assert.deepEqual(Array.from(frame.subarray(offset,offset+4)),seam);
});

test('studio contact lands on D I D I after a low lift on that side',()=>{
  const track=Array.from({length:96},(_,n)=>sample(n));
  const hits=track.flatMap((e,i)=>e.age===0?[i]:[]);
  assert.deepEqual(hits.map(i=>track[i].code),['KeyD','KeyI','KeyD','KeyI']);
  for(const n of hits) {
    const allowed=track[n].right ? [55,56] : [41,69,81];
    const lift=track.slice(n-6,n).map(e=>e.pose).filter(x=>x!=='idle');
    assert.deepEqual([...new Set(lift)],allowed);
    assert.equal(lift.at(-1),allowed[0]);
    assert.equal(track[n].pose,'idle');
    assert.equal(track[n+1].pose,'idle');
  }
});

test('studio holds and blink loop in exactly four seconds in WebP and GIF',()=>{
  const {frames,delay,gifDelay}=runs();
  assert.equal(frames[0].pose,'idle');
  assert.equal(frames.at(-1).pose,'idle');
  assert.deepEqual(frames.filter(f=>['half','blink'].includes(f.pose)).map(f=>f.pose),
    ['half','blink','half']);
  for(const durations of [delay,gifDelay]) {
    assert.equal(durations.length,frames.length);
    assert.equal(durations.reduce((a,b)=>a+b),4000);
    assert.ok(durations.every(ms=>ms>=40));
  }
  assert.ok(gifDelay.every(ms=>ms%10===0));
});
