import test from 'node:test';
import assert from 'node:assert/strict';
import {createDraftPlayback} from '../dist/client/draft-playback.js';
import {createDraft,advanceNpcDraft,draftCountry,availableDraftAgents,pickDraftAgent,publicDraft} from '../dist/client/game-setup.js';
import {draftScreen} from '../dist/client/draft-ui.js';
import {COUNTRY,DISPLAY_ROSTER} from '../dist/client/data.js';
import {Multiplayer} from '../dist/client/multiplayer.js';

test('solo draft reveals one committed pick per interval, including the last pick',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const draft=advanceNpcDraft(createDraft(['FR'],42));
 let frame;
 const render=()=>{frame=playback.frame(draft,draft,true);};
 const playback=createDraftPlayback(render);
 const seen=[];
 function readNotice(){
  const pick=draft.picks[seen.length];
  assert.deepEqual(frame.announcement,pick);
  seen.push(pick);
  assert.deepEqual(frame.draft.picks,seen);
  for(const country of draft.countries){
   assert.deepEqual(frame.draft.teams[country],seen.filter(p=>p.country===country).map(p=>p.id));
  }
  const html=draftScreen(frame.draft,'FR',{announcement:pick});
  const notice=html.slice(html.indexOf('<aside class="draft-pick-notice"'));
  assert.ok(notice.includes(COUNTRY[pick.country].name));
  assert.ok(notice.includes(DISPLAY_ROSTER.find(a=>a.id===pick.id).name));
  assert.doesNotMatch(html,/class="recruit-select"\s+data-cmd=|solo-confirm-team/);
  t.mock.timers.tick(1799);
  render();
  assert.deepEqual(frame.announcement,pick);
  t.mock.timers.tick(1);
 }
 render();
 for(let round=0;round<4;round++){
  while(frame.announcement)readNotice();
  assert.equal(draftCountry(frame.draft),'FR');
  pickDraftAgent(draft,'FR',availableDraftAgents(draft)[0].id);
  advanceNpcDraft(draft);
  render();
 }
 while(frame.announcement)readNotice();
 assert.equal(seen.length,16);
 assert.match(draftScreen(frame.draft,'FR'),/solo-confirm-team/);
});

test('a live multiplayer observer sees batched picks in order, a rejoining observer starts at the current board',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const draft=createDraft(['FR'],47,'cooperative');
 const snapshot={id:'room',phase:'lobby',country:'US',gameMode:'cooperative',members:[{country:'US',name:'Observer',observer:true}]};
 let html;
 const playback=createDraftPlayback(()=>mp.panel());
 const mp=new Multiplayer({presentDraft:playback.frame,lobby:value=>{html=value;}});
 t.after(()=>{playback.reset();clearInterval(mp.timer);});
 mp.active=true;mp.details={id:snapshot.id,invite:'example'};mp.snapshot=snapshot;
 mp.panel();
 while(draftCountry(draft)){
  advanceNpcDraft(draft);
  if(draftCountry(draft))pickDraftAgent(draft,'FR',availableDraftAgents(draft)[0].id);
 }
 mp.snapshot={...snapshot,phase:'teams',draft:publicDraft(draft)};
 mp.panel();
 for(const [index,pick] of draft.picks.entries()){
  const notice=html.slice(html.indexOf('<aside class="draft-pick-notice"'));
  assert.ok(notice.includes(`Choix ${index+1} sur 8`));
  assert.ok(notice.includes(COUNTRY[pick.country].name));
  assert.doesNotMatch(html,/Les joueurs choisissent leur chef/);
  mp.panel();
  t.mock.timers.tick(1800);
 }
 assert.match(html,/Les joueurs choisissent leur chef/);
 playback.reset();
 mp.panel();
 assert.doesNotMatch(html,/draft-pick-notice/);
});

test('leaving a draft cancels its pending announcement',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const playback=createDraftPlayback(()=>assert.fail('old draft refreshed'));
 const draft=createDraft(['FR'],9);
 pickDraftAgent(draft,draftCountry(draft),availableDraftAgents(draft)[0].id);
 assert.ok(playback.frame(draft,draft,true).announcement);
 playback.reset();
 t.mock.timers.tick(1800);
 assert.equal(playback.frame(draft,'restored-room',false).announcement,null);
});
