import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../dist/client/engine.js';
import {COUNTRIES,COUNTRY,DISPLAY_ROSTER,regionalAgentProfile} from '../dist/client/data.js';
import {CURRENT_REGION_RULES,OPERATION_REGIONS,operationRegion,operationRegions} from '../dist/client/operation-regions.js';
import {activeRegionalCountry,compatibleOperationRegions,selectOperationMap,travelTurns,validOperationMap} from '../dist/client/operation-map.js';
import {advanceNpcDraft,availableDraftAgents,createDraft,draftCountry,pickDraftAgent,publicDraft} from '../dist/client/game-setup.js';
import {countryRegionState,countryView,globeRegionTags,nextCountryView,regionViewButtons} from '../dist/client/globe-regions.js';
import {operationMapMarkup} from '../dist/client/draft-ui.js';
import {recruitCard,recruitDetails} from '../dist/client/recruit-selection.js';
import {nationalityFlags,originNationalities} from '../dist/client/ui.js';
import {BUILD_VERSION} from '../dist/client/build-version.js';
const {gameLanguage,setGameLanguage}=await import(`../dist/client/localization.js?v=${BUILD_VERSION}`);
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
   const ids=selectOperationMap(powers,seed,'regular',CURRENT_REGION_RULES);
   assert.deepEqual(ids,selectOperationMap(powers,seed,'advanced',CURRENT_REGION_RULES));
   assert.ok(validOperationMap(powers,ids,'regular',CURRENT_REGION_RULES));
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
 assert.deepEqual(seen,new Set(OPERATION_REGIONS.flatMap(region=>region.countries)));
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

test('The replacement countries appear in new campaigns while saved campaigns preserve their original trios',()=>{
 const participants=['FR','US','GB','RU'],seed=20110;
 const previous=E.createConfiguredGame('FR',roster,seed,'bb2',{participants,regionRules:1});
 const current=E.createConfiguredGame('FR',roster,seed,'bb2',{participants,regionRules:CURRENT_REGION_RULES});
 assert.deepEqual(previous.operationCountries,['PA','CZ','CY','JP','MA','PG']);
 assert.deepEqual(current.operationCountries,['GL','IT','BG','JP','MA','ID']);
 assert.equal(validOperationMap(participants,previous.operationCountries,'regular',CURRENT_REGION_RULES),false);
 assert.deepEqual(E.validateSave(structuredClone(previous)),previous);
 assert.deepEqual(E.validateSave(structuredClone(current)),current);
 assert.match(globeRegionTags(previous),/Amérique du Nord et centrale · Panama/);
 assert.match(globeRegionTags(current),/Amérique du Nord · Groenland/);
 assert.match(globeRegionTags(current),/Atlantique · Maroc/);
 const link=E.team(current).find(agent=>agent.id==='p27');
 link.country='ID';
 assert.ok(E.options(current,link.id,'drone').explanations.includes('Bonus régional +5'));
 assert.match(agentProfileCard(current,link),/--region-color:#82c98a"><b>\+5%<\/b> <span>Indo-Pacifique/);
});

test('Regional campaigns apply the agreed origins and exactly one regional bonus, including on reload',()=>{
 assert.ok(Number.isInteger(caseSeed));
 const s=E.createConfiguredGame('FR',roster,caseSeed,'bb2',{participants,regionRules:1});
 assert.deepEqual(s.operationCountries,draw(caseSeed));
 assert.deepEqual(s.agents.slice(0,4).map(originNationalities),[['DE','PT'],['AU'],['RU','FI'],['IN','EG']]);
 const actual=region=>activeRegionalCountry(s,operationRegion(region,s.regionRules));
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
 invalid[invalid.findIndex(id=>operationRegion(id).id==='DE')]=operationRegion(actual('PT'),s.regionRules).countries.find(id=>id!==actual('PT'));
 assert.equal(validOperationMap(participants,invalid,'regular',1),false);
});

test('Briefings and recruitment badges share the regional names and colors in both languages',()=>{
 const regionRules=CURRENT_REGION_RULES,language=gameLanguage();
 const brief=()=>operationMapMarkup(['GR','FI'],'FR',regionRules);
 const viktor=()=>recruitDetails('p28',regionRules);
 try{
  setGameLanguage('fr');
  assert.match(brief(),/territory-badge" style="--region-color:#b4c37a"><span>Balkans<\/span>/);
  assert.match(brief(),/territory-badge" style="--region-color:#a9d6e2"><span>Europe du Nord<\/span>/);
  assert.match(viktor(),/--region-color:#a9d6e2"><b>\+5%<\/b> <span>Europe du Nord<\/span>/);
  assert.equal(operationRegion('GR',1).name,'Égée et Chypre');
  setGameLanguage('en');
  assert.match(brief(),/<span>Balkans<\/span>/);
  assert.match(brief(),/<span>Northern Europe<\/span>/);
  assert.match(viktor(),/<span>Northern Europe<\/span>/);
 }finally{
  setGameLanguage(language);
 }
});

test('Origin flags explain each country’s actual local or regional bonus on its own line',()=>{
 const language=gameLanguage();
 const rows=(id,rules)=>{
  const agent=regionalAgentProfile(DISPLAY_ROSTER.find(a=>a.id===id),rules);
  return [...nationalityFlags(agent).matchAll(/<div>([^<]+)<\/div>/g)].map(([,row])=>row);
 };
 try{
  setGameLanguage('en');
  assert.deepEqual(rows('p28',CURRENT_REGION_RULES),['Russia : +5% in Russia','Finland : +5% in Northern Europe']);
  assert.deepEqual(rows('p20',CURRENT_REGION_RULES),['Japan : +5% in East Asia']);
  assert.deepEqual(rows('p20'),['Japan : +5% in Japan']);
  setGameLanguage('fr');
  assert.deepEqual(rows('p28',CURRENT_REGION_RULES),['Russie : +5% dans la zone Russie','Finlande : +5% dans la zone Europe du Nord']);
 }finally{
  setGameLanguage(language);
 }
});

test('agent profile badges identify home powers and regions regardless of the hiring faction',()=>{
 const team=['p15','p27','p28','p29'];
 const s=E.createConfiguredGame('IN',team,20110,'bb2',{participants,regionRules:CURRENT_REGION_RULES});
 const badges=id=>agentProfileCard(s,E.team(s).find(a=>a.id===id)).match(/<small class="territory-badge[^>]*><b>\+5%<\/b> <span>[^<]+<\/span><\/small>/g)||[];
 const names=id=>badges(id).map(b=>b.match(/<span>([^<]+)<\/span>/)[1]);
 assert.deepEqual(names('p15'),['France']);
 assert.doesNotMatch(badges('p15')[0],/is-inactive/);
 assert.deepEqual(names('p27'),['Indo-Pacifique']);
 assert.deepEqual(names('p28'),['Russie','Europe du Nord']);
 assert.deepEqual(names('p29'),['Royaume-Uni','France']);
});

test('The new campaign map is shared from briefings and drafts through room launch and restore',()=>{
 const regionRules=CURRENT_REGION_RULES;
 const regular=newRoom('test-room-regional-00001','test-invite-regional-001','test-host-regional-00001','Hôte','FR','regular',regionRules);
 const host=regular.members[0];
 const guest=joinRoom(regular,{invite:regular.invite,token:'test-guest-regional-0001',name:'Invité'});
 const send=(member,kind,payload={})=>execute(regular,member.token,{protocol:PROTOCOL,seq:member.lastSeq+1,kind,payload});
 send(host,'confirm-country');
 send(guest,'confirm-country');
 send(host,'begin-map');
 const preview=roomView(regular,guest.token).operationCountries;
 assert.equal(roomView(regular,guest.token).regionRules,regionRules);
 send(host,'team',{agents:roster});
 send(guest,'team',{agents:['p0','p12','p15','p16']});
 send(host,'start');
 assert.deepEqual(regular.game.operationCountries,preview);
 assert.deepEqual(roomView(regular,guest.token).game.operationCountries,preview);
 assert.equal(roomView(regular,guest.token).game.regionRules,regionRules);
 assert.deepEqual(restoreRoom(structuredClone(regular)).game.operationCountries,preview);

 const draft=advanceNpcDraft(createDraft(['FR'],42,'advanced',regionRules));
 const visible=publicDraft(draft).operationCountries;
 while(draftCountry(draft)){
  pickDraftAgent(draft,'FR',availableDraftAgents(draft)[0].id);
  advanceNpcDraft(draft);
 }
 const advanced=E.createConfiguredGame('FR',draft.teams.FR,42,'bb2',{gameMode:'advanced',participants:draft.countries,teams:draft.teams,regionRules});
 assert.deepEqual(advanced.operationCountries,visible);
 assert.match(operationMapMarkup(visible,'FR',regionRules),/Liaison rapide · 1 tour/);
 const active=visible[0],region=operationRegion(active,regionRules);
 const inactive=operationRegions(regionRules).find(r=>!visible.some(id=>r.countries.includes(id)));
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
