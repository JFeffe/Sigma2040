import assert from 'node:assert/strict';
import test from 'node:test';
import {createFrameClock} from '../dist/client/frame-clock.js';
import {renderRatio,setOutputResolution,terrainLimit} from '../dist/client/graphics.js';

test('changing the Windows resolution resizes game buffers independently of terrain quality',()=>{
 const terrain=terrainLimit();
 try{
  setOutputResolution('1280x720');
  assert.equal(renderRatio(1920,1080,1),2/3);
  setOutputResolution('2560x1440');
  assert.equal(renderRatio(1920,1080,1),4/3);
  assert.equal(terrainLimit(),terrain);
  assert.equal(renderRatio(2560,1080,1),1);
 }finally{setOutputResolution('auto');}
 assert.equal(renderRatio(1920,1080,1),1);
});

test('one frame budget caps all render callbacks without accumulating drift on a 144 Hz display',()=>{
 let nextFrame;
 const clock=createFrameClock(callback=>{nextFrame=callback;return 1;},()=>{nextFrame=null;});
 const drawTimes=[];
 const draw=now=>{drawTimes.push(now);clock.request(draw);};
 clock.setLimit(60);clock.request(draw);
 for(let refresh=0;refresh<144;refresh++)nextFrame(refresh*1000/144);
 assert.equal(drawTimes.length,60);
 clock.setLimit(30);
 for(let refresh=144;refresh<288;refresh++)nextFrame(refresh*1000/144);
 assert.equal(drawTimes.length,90);
 clock.setLimit(0);
 for(let refresh=288;refresh<432;refresh++)nextFrame(refresh*1000/144);
 assert.equal(drawTimes.length,234);
});

test('callbacks cancelled by another draw do not run and queued draws stay in order',()=>{
 let nextFrame,nextId=0;
 const clock=createFrameClock(callback=>{nextFrame=callback;return ++nextId;},()=>{nextFrame=null;});
 const events=[];
 let skip;
 clock.request(()=>{
  events.push('first');
  clock.cancel(skip);
  clock.request(()=>events.push('next frame'));
 });
 skip=clock.request(()=>events.push('cancelled'));
 clock.request(()=>events.push('second'));
 nextFrame(100);assert.deepEqual(events,['first','second']);
 nextFrame(116.66);assert.deepEqual(events,['first','second','next frame']);
});
