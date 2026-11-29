const tone=(frequency,at,duration,level=.11,wave='sine',end=frequency,attack=.015)=>
 ({frequency,at,duration,level,wave,end,attack});
const noise=(frequency,at,duration,level,end=frequency,attack=.004)=>
 tone(frequency,at,duration,level,'noise',end,attack);
const signal=frequencies=>frequencies.map((hz,index)=>tone(hz,index*.1,.15));
const logoAsset=new URL('./assets/sfx/ligne-chiffree.mp3',import.meta.url);
const logoLevel=.12; // Keep the opening cue under the music at the default volumes.
const maxLogoDelay=.35;
const campaignSweep={offset:1.4,duration:.5};

const cues={
 transmission:signal([620,790]),
 alert:signal([420,300]),
 discovery:signal([650,880,1050]),
 'module-docked':[noise(1750,0,.045,.14,790),tone(218,.012,.08,.12,'triangle',138,.004)],
 'turn-end':[
  noise(1450,0,.065,.16,650),
  tone(136,.025,.18,.17,'triangle',80,.004),
  tone(254,.06,.12,.08,'sine',200,.004),
 ],
 imminent:[
  tone(156,0,.16,.19,'triangle',116,.01),
  tone(156,.24,.17,.19,'triangle',116,.01),
 ],
 intercepted:[
  noise(800,0,.08,.12,420),
  tone(132,0,.15,.16,'triangle',73,.005),
  tone(740,.09,.23,.15,'sine',740,.018),
 ],
};

let context,noiseBuffer,logoLoad,freeAt=0,lastKind,lastStart=-Infinity;

function soundContext(){
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
 return Audio?(context??=new Audio()):null;
}

function loadLogo(audio){
 return logoLoad??=fetch(logoAsset).then(response=>{
  if(!response.ok)throw new Error('Logo sound unavailable');
  return response.arrayBuffer();
 }).then(bytes=>audio.decodeAudioData(bytes)).catch(()=>{
  logoLoad=null;
  return null;
 });
}

export function preloadLogoSound(){
 try{
  const audio=soundContext();
  if(audio)void loadLogo(audio);
 }catch{}
}

function playLogoSound(audio,volume,clip){
 if(audio.state==='suspended'&&globalThis.navigator?.userActivation?.hasBeenActive===false)return;
 const startedAt=performance.now();
 const ready=audio.state==='running'?null:audio.resume();
 let stopped=false,stopPlayback;
 Promise.all([loadLogo(audio),ready]).then(([buffer])=>{
  if(!buffer||stopped||audio.state!=='running'||globalThis.document?.hidden)return;
  // Keep the relay aligned with the title if decoding or resuming takes a moment.
  const offset=(performance.now()-startedAt)/1000;
  if(offset>maxLogoDelay||clip&&offset>=clip.duration)return;
  const source=audio.createBufferSource();
  const gain=audio.createGain();
  source.buffer=buffer;
  gain.gain.value=volume*logoLevel;
  source.connect(gain);
  gain.connect(audio.destination);
  source.onended=()=>{
   stopPlayback=null;
   source.disconnect();
   gain.disconnect();
  };
  if(clip){
   // Play the sweep from the menu recording with short fades at the cut points.
   const now=audio.currentTime;
   const duration=clip.duration-offset;
   const level=gain.gain.value;
   gain.gain.setValueAtTime(0,now);
   gain.gain.linearRampToValueAtTime(level,now+Math.min(.018,duration/3));
   gain.gain.setValueAtTime(level,now+duration-Math.min(.045,duration/3));
   gain.gain.linearRampToValueAtTime(0,now+duration);
   source.start(now,clip.offset+offset,duration);
  }else source.start(0,offset);
  stopPlayback=()=>{
   if(audio.state!=='running'||globalThis.document?.hidden){source.stop();return;}
   const now=audio.currentTime,end=now+.045;
   gain.gain.setValueAtTime(gain.gain.value,now);
   gain.gain.linearRampToValueAtTime(0,end);
   source.stop(end);
  };
 }).catch(()=>{});
 return ()=>{
  if(stopped)return;
  stopped=true;
  stopPlayback?.();
 };
}

function createNoise(){
 const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.1),context.sampleRate);
 const samples=buffer.getChannelData(0);
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
 return buffer;
}

function playLayer(layer,start,volume){
 const {frequency,duration,level,wave,end,attack}=layer;
 const gain=context.createGain();
 let source,filter;
 if(wave==='noise'){
  noiseBuffer??=createNoise();
  source=context.createBufferSource();source.buffer=noiseBuffer;
  filter=context.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.2;
  filter.frequency.setValueAtTime(frequency,start);
  filter.frequency.exponentialRampToValueAtTime(end,start+duration);
  source.connect(filter);filter.connect(gain);
 }else{
  source=context.createOscillator();source.type=wave;
  source.frequency.setValueAtTime(frequency,start);
  if(end!==frequency)source.frequency.exponentialRampToValueAtTime(end,start+duration);
  source.connect(gain);
 }
 gain.gain.setValueAtTime(0,start);
 gain.gain.linearRampToValueAtTime(Math.max(.0001,volume*level),start+attack);
 gain.gain.exponentialRampToValueAtTime(.0001,start+duration-.02);
 gain.connect(context.destination);
 source.start(start);source.stop(start+duration);
 source.onended=()=>{source.disconnect();filter?.disconnect();gain.disconnect();};
}

export function playSound(kind,volume){
 const layers=cues[kind];
 const recorded=kind==='logo-intro'||kind==='campaign-entry';
 if(!layers&&!recorded)return;
 try{
  if(!soundContext())return;
  if(recorded)return playLogoSound(context,volume,kind==='campaign-entry'?campaignSweep:null);
  if(context.state==='suspended'){
   if(globalThis.navigator?.userActivation?.hasBeenActive===false)return;
   context.resume().catch(()=>{});
  }
  const now=context.currentTime;
  if(kind===lastKind&&['transmission','alert','discovery'].includes(kind)&&now-lastStart<.3)return;
  const start=Math.max(now,freeAt);
  if(start-now>1.15)return;
  for(const layer of layers)playLayer(layer,start+layer.at,volume);
  freeAt=start+Math.max(...layers.map(layer=>layer.at+layer.duration))+.035;
  lastStart=start;lastKind=kind;
 }catch{}
}
