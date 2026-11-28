import test from 'node:test';import assert from 'node:assert/strict';
import * as E from '../dist/client/engine.js';import {navigationAvailability} from '../dist/client/shell.js';import {createInquiryTracker} from '../dist/client/inquiry-notifications.js';import {syncCameraTurn,createCamera,renderMap} from '../dist/client/globe.js';import {ROSTER} from '../dist/client/data.js';
const fresh=()=>E.createGame('FR',['p0','p12','p13','p21'],42);
test('Every alert clears on reading and can return next turn without modifying game state',()=>{const s=fresh(),tracker=createInquiryTracker(),before=JSON.stringify(s);for(const tab of ['inquiry','operations','government','threats','diplomacy'])tracker.read(s,'room',tab);const a=navigationAvailability(s,tracker.count(s,'room'),tracker.dismissed(s,'room'));assert.ok(Object.entries(a).every(([id,x])=>!x||id==='threats'&&x.quiet));assert.equal(JSON.stringify(s),before);s.turn++;assert.ok(navigationAvailability(s,0,tracker.dismissed(s,'room')).operations);});
test('The foreign agents view opens for counterintelligence sightings, preserves a same-turn choice and closes on expiry',()=>{
 const s=fresh(),camera=createCamera(),own=E.team(s)[0],foreign=s.agents.find(a=>a.faction==='US');
 s.humanFactions=Object.keys(s.factions);
 syncCameraTurn(camera,s);
 assert.equal(camera.foreignAvailable,false);
 assert.equal(camera.foreign,false);

 foreign.exposure=40;
 E.assign(s,own.id,'counter');
 own.task.chance=100;
 E.advance(s);
 syncCameraTurn(camera,s);
 assert.equal(camera.foreignAvailable,true);
 assert.equal(camera.foreign,true);
 camera.foreign=false;
 syncCameraTurn(camera,s);
 assert.equal(camera.foreignAvailable,true);
 assert.equal(camera.foreign,false);
 syncCameraTurn(camera,s,'another-room');
 assert.equal(camera.foreign,true);

 E.advance(s);
 syncCameraTurn(camera,s,'another-room');
 assert.equal(camera.foreignAvailable,false);
 assert.equal(camera.foreign,false);
 const html=renderMap(s,'FR',[],camera);
 assert.match(html,/class="cartography foreign-hidden/);
 assert.doesNotMatch(html,/globe-toolbar|map-regions|id="mapZoom"|data-map="(?:in|out|reset|focus|foreign)"/);
});
test('Adler keeps German and gains American nationality in roster and saved human/NPC agents',()=>{assert.deepEqual(ROSTER.find(a=>a.id==='p21').nationalities,['DE','US']);const s=fresh(),a=s.agents.find(a=>a.id==='p21');a.nationalities=['DE','FR'];const npc=s.agents.find(a=>a.faction==='US');npc.templateId='p21';npc.nationalities=['DE'];const loaded=E.validateSave(s);for(const id of [a.id,npc.id]){const agent=loaded.agents.find(a=>a.id===id);assert.ok(agent.nationalities.includes('DE'));assert.ok(agent.nationalities.includes('US'));}assert.equal(ROSTER.find(a=>a.id==='p22').nationalities.includes('US'),false);});
