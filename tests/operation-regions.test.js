import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../dist/client/engine.js';
import {COUNTRIES,COUNTRY,DISPLAY_ROSTER} from '../dist/client/data.js';
import {OPERATION_REGIONS,operationRegion} from '../dist/client/operation-regions.js';
import {activeRegionalCountry,compatibleOperationRegions,selectOperationMap,travelTurns,validOperationMap} from '../dist/client/operation-map.js';
import {advanceNpcDraft,availableDraftAgents,createDraft,draftCountry,pickDraftAgent,publicDraft} from '../dist/client/game-setup.js';
import {countryRegionState,countryView,globeRegionTags,nextCountryView,regionViewButtons} from '../dist/client/globe-regions.js';
import {operationMapMarkup} from '../dist/client/draft-ui.js';
import {recruitCard,recruitDetails} from '../dist/client/recruit-selection.js';
import {originNationalities} from '../dist/client/ui.js';
import {agentProfileCard} from '../dist/client/personnel-ui.js';
import {createCamera,syncCameraTurn} from '../dist/client/globe.js';
import {flightRoute} from '../dist/client/flight-routes.js';
import {runInNewContext} from 'node:vm';
import {PROTOCOL,execute,joinRoom,newRoom,restoreRoom,roomView} from '../dist/client/multiplayer-core.js';

const hqs=COUNTRIES.filter(c=>c.power).map(c=>c.id);
const roster=['p18','p27','p28','p30'];
const participants=['FR','US','IN','RU'];
const regionIds=OPERATION_REGIONS.map(r=>r.id);
const inlineState={operationCountries:regionIds,regionRules:1};
const draw=seed=>selectOperationMap(participants,seed,'regular',1);
const caseSeed=Array.from({length:512},(_,seed)=>seed).find(seed=>{
 const regions=draw(seed).map(id=>operationRegion(id).id);
 return ['DE','PT','AU','SA'].every(id=>regions.includes(id));
});

test('All four-HQ combinations can draw and omit every region while keeping their opening routes',()=>{
 const options=[];
 const seen=new Set();
 for(let i=0;i<hqs.length;i++)for(let j=i+1;j<hqs.length;j++){
  const powers=hqs.filter((_,index)=>index!==i&&index!==j);
  const maps=compatibleOperationRegions(powers);
  options.push(maps.length);
  for(const region of regionIds){
   assert.ok(maps.some(map=>map.includes(region)));
   assert.ok(maps.some(map=>!map.includes(region)));
  }
  for(let seed=0;seed<120;seed++){
   const ids=selectOperationMap(powers,seed,'regular',1);
   assert.deepEqual(ids,selectOperationMap(powers,seed,'advanced',1));
   assert.ok(validOperationMap(powers,ids,'regular',1));
   assert.equal(new Set(ids.map(id=>operationRegion(id).id)).size,6);
   const s={operationCountries:ids,regionRules:1};
   for(const hq of powers){
    const routes=ids.map(id=>travelTurns(hq,id,s));
    assert.ok([2,3].includes(routes.filter(turns=>turns===1).length));
    assert.ok(routes.includes(2));
   }
   assert.ok(ids.filter(id=>powers.some(hq=>travelTurns(hq,id,s)===1)).length>=5);
   assert.ok(ids.every(id=>ids.some(other=>other!==id&&travelTurns(id,other,s)===1)));
   ids.forEach(id=>seen.add(id));
  }
 }
 assert.equal(options.length,15);
 assert.deepEqual([Math.min(...options),Math.max(...options)],[22,48]);
 assert.equal(seen.size,30);
});

test('Country variants share travel and sector rules, while retaining flags and their own geography',()=>{
 const world=JSON.parse(readFileSync(new URL('../dist/client/assets/world.json',import.meta.url)));
 const iso=new Set(world.map(f=>f.id));
 const context={};
 runInNewContext(readFileSync(new URL('../dist/client/d3.min.js',import.meta.url),'utf8'),context);
 const {d3}=context;
 for(const region of OPERATION_REGIONS)for(const id of region.countries){
  assert.ok(iso.has(COUNTRY[id].iso));
  assert.match(readFileSync(new URL(`../dist/client/assets/flags/${id.toLowerCase()}.svg`,import.meta.url),'utf8'),/<svg/);
  assert.equal(COUNTRY[id].sector,COUNTRY[region.id].sector);
  for(const from of [...hqs,...regionIds.filter(key=>key!==region.id)]){
   assert.equal(travelTurns(from,id,inlineState),travelTurns(from,region.id,inlineState));
   assert.equal(travelTurns(id,from,inlineState),travelTurns(from,id,inlineState));
  }
 }
 const route=flightRoute('GB','PA',d3),reverse=flightRoute('PA','GB',d3);
 assert.deepEqual(route.at(0),COUNTRY.GB.pos);
 assert.deepEqual(route.at(1),COUNTRY.PA.pos);
 assert.deepEqual(reverse.coordinates,[...route.coordinates].reverse());
 assert.ok(route.at(.5).every(Number.isFinite));
});

test('Regional campaigns apply the agreed origins and exactly one regional bonus, including on reload',()=>{
 assert.ok(Number.isInteger(caseSeed));
 const s=E.createConfiguredGame('FR',roster,caseSeed,'bb2',{participants,regionRules:1});
 assert.deepEqual(s.operationCountries,draw(caseSeed));
 assert.deepEqual(s.agents.slice(0,4).map(originNationalities),[['DE','PT'],['AU'],['RU','FI'],['IN','EG']]);
 const actual=region=>activeRegionalCountry(s,operationRegion(region));
 for(const [agentId,region] of [['p18','DE'],['p18','PT'],['p27','AU'],['p30','SA']]){
  const a=s.agents.find(a=>a.id===agentId),position=a.country;
  a.country=actual(region);
  assert.deepEqual(E.options(s,a.id,'drone').explanations.filter(label=>label.includes('régional')),['Bonus régional +5']);
  a.country=position;
 }
 assert.match(agentProfileCard(s,s.agents[0]),/class="floating-agent-gear"><span class="weapon-status[^]*?class="agent-regional-bonuses"[^]*?\+5/);
 const a=s.agents.find(a=>a.id==='p30'),position=a.country;
 a.nationalities.push(actual('PT'));
 a.country=actual('PT');
 assert.ok(!E.options(s,a.id,'drone').explanations.includes('Bonus régional +5'));
 a.country=position;
 assert.deepEqual(E.validateSave(structuredClone(s)),s);
 const legacy=E.createConfiguredGame('FR',roster,caseSeed,'bb2',{participants});
 assert.deepEqual(legacy.agents.slice(0,4).map(originNationalities),[['US'],['DE'],['RU'],['IN']]);
 assert.deepEqual(E.validateSave(structuredClone(legacy)),legacy);
 assert.match(recruitDetails('p18',1),/de\.svg.*pt\.svg/s);
 assert.match(recruitDetails('p26',1),/cn\.svg/);
 assert.match(recruitCard(DISPLAY_ROSTER.find(a=>a.id==='p27'),[],'solo',{regionRules:1}),/au\.svg/);
 const invalid=[...s.operationCountries];
 invalid[invalid.findIndex(id=>operationRegion(id).id==='DE')]=operationRegion(actual('PT')).countries.find(id=>id!==actual('PT'));
 assert.equal(validOperationMap(participants,invalid,'regular',1),false);
});

test('The new campaign map is shared from briefings and drafts through room launch and restore',()=>{
 const regular=newRoom('test-room-regional-00001','test-invite-regional-001','test-host-regional-00001','Hôte','FR','regular',1);
 const host=regular.members[0];
 const guest=joinRoom(regular,{invite:regular.invite,token:'test-guest-regional-0001',name:'Invité'});
 const send=(member,kind,payload={})=>execute(regular,member.token,{protocol:PROTOCOL,seq:member.lastSeq+1,kind,payload});
 send(host,'confirm-country');
 send(guest,'confirm-country');
 send(host,'begin-map');
 const preview=roomView(regular,guest.token).operationCountries;
 assert.equal(roomView(regular,guest.token).regionRules,1);
 send(host,'team',{agents:roster});
 send(guest,'team',{agents:['p0','p12','p15','p16']});
 send(host,'start');
 assert.deepEqual(regular.game.operationCountries,preview);
 assert.deepEqual(roomView(regular,guest.token).game.operationCountries,preview);
 assert.equal(roomView(regular,guest.token).game.regionRules,1);
 assert.deepEqual(restoreRoom(structuredClone(regular)).game.operationCountries,preview);

 const draft=advanceNpcDraft(createDraft(['FR'],42,'advanced',1));
 const visible=publicDraft(draft).operationCountries;
 while(draftCountry(draft)){
  pickDraftAgent(draft,'FR',availableDraftAgents(draft)[0].id);
  advanceNpcDraft(draft);
 }
 const advanced=E.createConfiguredGame('FR',draft.teams.FR,42,'bb2',{gameMode:'advanced',participants:draft.countries,teams:draft.teams,regionRules:1});
 assert.deepEqual(advanced.operationCountries,visible);
 assert.match(operationMapMarkup(visible,'FR',1),/Liaison rapide · 1 tour/);
 const active=visible[0],region=operationRegion(active);
 const inactive=OPERATION_REGIONS.find(r=>!visible.some(id=>r.countries.includes(id)));
 assert.equal(countryRegionState(advanced,active).kind,'active');
 assert.equal(countryRegionState(advanced,region.countries.find(id=>id!==active)).kind,'variant');
 assert.equal(countryRegionState(advanced,inactive.id).kind,'inactive');
 const tags=globeRegionTags(advanced);
 assert.match(tags,new RegExp(`data-region-id="${region.id}" data-region-state="active"`));
 assert.match(tags,new RegExp(`data-region-id="${inactive.id}" data-region-state="inactive"[^>]+Hors campagne`));
 const camera=createCamera();
 assert.match(regionViewButtons(camera),/data-map="region-labels"[^>]+aria-pressed="false"/);
 assert.match(regionViewButtons(camera),/data-map="country-view" data-country-view="active"/);
 assert.equal(countryView(camera),'active');
 assert.deepEqual(['all','active','countries'].map(nextCountryView),['active','countries','all']);
 syncCameraTurn(camera,advanced);
 Object.assign(camera,{countryView:'countries',regionLabels:true});
 syncCameraTurn(camera,{...advanced,turn:advanced.turn+1});
 assert.equal(countryView(camera),'countries');
 assert.equal(camera.regionLabels,true);
 syncCameraTurn(camera,{...advanced,seed:advanced.seed+1});
 assert.equal(countryView(camera),'active');
 assert.equal(camera.regionLabels,false);
});
