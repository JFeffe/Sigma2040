
import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILD_VERSION} from '../dist/client/build-version.js';
const {DISPLAY_ROSTER,TALENTS}=await import('../dist/client/data.js?v='+BUILD_VERSION);
const {setRecruitFilter,resetRecruitFilters,visibleRecruits,recruitSlots,recruitControls}=await import('../dist/client/recruit-selection.js?v='+BUILD_VERSION);
const {setupScreen}=await import('../dist/client/screens.js?v='+BUILD_VERSION);
const {draftScreen,operationMapMarkup}=await import('../dist/client/draft-ui.js?v='+BUILD_VERSION);
const {createDraft}=await import('../dist/client/game-setup.js?v='+BUILD_VERSION);
const [first,second,third]=DISPLAY_ROSTER[0].talents;
const fourth=Object.keys(TALENTS).find(id=>id!=='chef'&&![first,second,third].includes(id));
const cardIds=html=>[...html.matchAll(/data-recruit-id="([^"]+)"/g)].map(m=>m[1]);
const expected=(...talents)=>DISPLAY_ROSTER.filter(a=>talents.every(t=>a.talents.includes(t)));

test('Talent filters require every chosen talent, cap at three, toggle off and clear independently',()=>{
 for(const mode of ['solo','multi']){
  const other=mode==='solo'?'multi':'solo';
  resetRecruitFilters(mode);
  const selected=['p0','p12','p13','p14'];
  recruitSlots(selected,mode);
  setRecruitFilter(mode,'talent',first);
  setRecruitFilter(mode,'talent',second);
  assert.deepEqual(visibleRecruits(mode),expected(first,second));
  assert.deepEqual(visibleRecruits(other),DISPLAY_ROSTER);
  setRecruitFilter(mode,'talent',third);
  setRecruitFilter(mode,'talent',fourth);
  assert.deepEqual(visibleRecruits(mode),expected(first,second,third));
  const markup=recruitControls(mode,{draft:true});
  assert.equal([...markup.matchAll(/aria-pressed="true"/g)].length,3);
  assert.match(markup,new RegExp('data-id="'+fourth+'" aria-pressed="false" disabled'));
  setRecruitFilter(mode,'talent',second);
  assert.deepEqual(visibleRecruits(mode),expected(first,third));
  setRecruitFilter(mode,'availableOnly',true);
  assert.deepEqual(visibleRecruits(mode,new Set(expected(first,third).map(a=>a.id))),[]);
  setRecruitFilter(mode,'talent','');
  assert.deepEqual(visibleRecruits(mode),DISPLAY_ROSTER);
  assert.deepEqual(recruitSlots(selected,mode),selected);
  resetRecruitFilters(mode);
 }
});

test('Solo and multiplayer setup share talent filters and keep draft availability beside the sort',()=>{
 for(const multi of [false,true]){
  const mode=multi?'multi':'solo';
  resetRecruitFilters(mode);
  setRecruitFilter(mode,'talent',first);
  setRecruitFilter(mode,'talent',second);
  const wanted=expected(first,second).map(a=>a.id);
  const normal=setupScreen('FR',['p0','p12','p13','p14'],false,multi?{}:null);
  assert.deepEqual(cardIds(normal),wanted);
  assert.match(normal,/4 \/ 4 agents sélectionnés/);
  assert.doesNotMatch(normal,/recruit-type|recruit-available/);
  for(const gameMode of ['advanced','cooperative']){
   const draft=createDraft(['FR'],226,gameMode),before=JSON.stringify(draft);
   const html=draftScreen(draft,'FR',{multi});
   assert.deepEqual(cardIds(html),wanted);
   assert.match(html,/recruit-filter-toolbar[\s\S]*recruit-sort[\s\S]*recruit-available[\s\S]*recruit-talent-filter/);
   assert.doesNotMatch(html,/recruit-type/);
   assert.equal(JSON.stringify(draft),before);
  }
  resetRecruitFilters(mode);
 }
});

test('Operation countries start with one-turn routes from the chosen HQ',()=>{
 const countries=['JP','PT','AU','DE','BR','TR'];
 for(const [hq,near] of [['FR',['Portugal','Allemagne','Turquie']],['IN',['Japon','Australie']]]){
  const html=operationMapMarkup(countries,hq);
  const rows=[...html.matchAll(/<\/span> ([^<]+) · ([12]) tours?<\/li>/g)];
  assert.equal(rows.length,countries.length);
  assert.deepEqual(rows.filter(row=>row[2]==='1').map(row=>row[1]),near);
  assert.deepEqual(rows.map(row=>Number(row[2])),[...near.map(()=>1),...countries.slice(near.length).map(()=>2)]);
 }
 assert.doesNotMatch(setupScreen('FR',[],false,null,'bb1','regular',false),/pour découvrir les six pays/);
});
