import test from 'node:test';import assert from 'node:assert/strict';
import {agentReadings} from '../dist/client/agent-readings.js';
import * as E from '../dist/client/engine.js';import {playerView} from '../dist/client/multiplayer-core.js';import {foreignMapMarkers} from '../dist/client/map-markers.js';import {exposureLabel} from '../dist/client/exposure.js';
const fresh=()=>{const s=E.createGame('FR',['p0','p12','p13','p14'],42);s.humanFactions=Object.keys(s.factions);s.fracture.cells.forEach(c=>c.resources=0);s.plots=[];return s;};
test('Exposure help displays only the effects active in the current tier',()=>{
 const detection='Une opération de contre-espionnage réussie par une superpuissance adverse peut révéler la dernière position de l’agent pendant deux tours.';
 for(const [exposure,effects] of [
  [0,['Aucun malus']],
  [19,['Aucun malus']],
  [20,[detection]],
  [39,[detection]],
  [40,[detection,'Actions sensibles : −6 points de réussite.']],
  [59,[detection,'Actions sensibles : −6 points de réussite.']],
  [60,[detection,'Actions sensibles : −9 points de réussite.','Collecte, localisation, préparation et intrusion : −5 points.']],
  [79,[detection,'Actions sensibles : −9 points de réussite.','Collecte, localisation, préparation et intrusion : −5 points.']],
  [80,[detection,'Actions sensibles : −12 points de réussite.','Collecte, localisation, préparation et intrusion : −10 points.']],
  [100,[detection,'Actions sensibles : −12 points de réussite.','Collecte, localisation, préparation et intrusion : −10 points.']],
 ]){
  const html=agentReadings({exposure},{exposureOnly:true});
  assert.deepEqual([...html.matchAll(/<p>(.*?)<\/p>/g)].map(([,text])=>text),effects,`exposure ${exposure}`);
 }
});
test('Energy help lists fatigue tiers and highlights the current tier',()=>{
 const tiers=['51–100 · Aucun malus','26–50 · −10 points','0–25 · −20 points'];
 for(const [energy,tier] of [[100,0],[51,0],[50,1],[26,1],[25,2],[0,2]]){
  const html=agentReadings({exposure:0,fatigue:100-energy});
  const list=html.match(/<ul>(.*?)<\/ul>/)?.[1];
  assert.ok(list);
  const items=[...list.matchAll(/<li(?: aria-current="(true)")?>(?:<strong>)?([^<]+)(?:<\/strong>)?<\/li>/g)];
  assert.deepEqual(items.map(([, ,label])=>label),tiers);
  assert.deepEqual(items.filter(([,current])=>current).map(([, ,label])=>label),[tiers[tier]],`energy ${energy}`);
  assert.match(html,/<p>Les malus de fatigue s’appliquent aux actions avec jet de réussite\.<\/p>/);
 }
});
test('Exposure boundaries cap sensitive penalty at 12 and apply distinct investigation penalties',()=>{for(const [exposure,sensitive,investigation] of [[0,0,0],[19,0,0],[20,0,0],[39,0,0],[40,6,0],[59,6,0],[60,9,5],[79,9,5],[80,12,10],[100,12,10]]){const a={exposure};assert.equal(E.exposurePenalty(a,'arrest'),sensitive);assert.equal(E.exposurePenalty(a,'collect'),investigation);assert.equal(E.exposurePenalty(a,'drone'),0);}assert.equal(exposureLabel({exposure:20}),'Repérable');const s=fresh(),a=E.team(s)[0],t=s.suspects[0];a.country=t.country;s.factions.FR.access[a.country]=true;s.factions.FR.known[t.id]={country:t.country,identified:true,locationUntil:10};a.stats=[5,5,5];a.talents=[];const base=E.options(s,a.id,'collect',t.id).rawChance;a.exposure=80;assert.equal(E.options(s,a.id,'collect',t.id).rawChance,base-10);});
test('World counter detects >=20, never orders, retains dated snapshot, expires, validates and stays private',()=>{let s=fresh();const a=E.team(s)[0],[b,c,d]=s.agents.filter(x=>x.faction==='US');b.country='JP';b.exposure=20;c.country='FR';c.exposure=19;d.country='TR';d.exposure=80;d.task={type:'sneak',remaining:3,total:3,target:'CA',origin:'TR',fatigue:0,chance:100,cost:0};E.assign(s,a.id,'counter');a.task.chance=100;E.advance(s);const snap=s.factions.FR.publicAgents[b.id];assert.equal(snap.country,'JP');assert.equal(snap.turn,1);assert.equal(snap.until,2);assert.equal(s.factions.FR.publicAgents[c.id],undefined);assert.equal(s.factions.FR.publicAgents[d.id],undefined);assert.equal(snap.task,undefined);assert.ok(s.logs.some(l=>l.faction==='US'&&l.text.includes('repéré')));assert.equal(s.factions.FR.defense.FR,undefined);s=E.validateSave(structuredClone(s));const v=playerView({game:s,offers:[]},'FR');assert.equal(v.agents.some(x=>x.faction==='US'),false);assert.equal(v.factions.FR.publicAgents[b.id].country,'JP');assert.equal(playerView({game:s,offers:[]},'CN').factions.FR.publicAgents[b.id],undefined);s.agents.find(x=>x.id===b.id).country='CA';assert.equal(E.activeSightings(s)[0].country,'JP');const html=foreignMapMarkers(v);assert.match(html,/États-Unis/);assert.match(html,/Japon/);assert.match(html,/T1/);assert.doesNotMatch(html,/sneak/);E.advance(s);assert.equal(E.activeSightings(s).length,0);assert.equal(foreignMapMarkers(s),'');});
test('Exposed successful targeted operations add one pressure, failures do not double and thresholds use pre-result exposure',()=>{for(const [exposure,chance,expected] of [[79,100,0],[80,100,1],[100,0,1]]){const s=fresh(),a=E.team(s)[0],t=s.suspects[0];a.country=t.country;a.exposure=exposure;s.factions.FR.known[t.id]={country:t.country,identified:true,locationUntil:10};E.assign(s,a.id,'intimidate',t.id);a.task.chance=chance;E.advance(s);assert.equal(s.fracture.cells[t.cell].pressure,expected);}});
test('Drone without explicit target applies pressure only when it finds a suspect',()=>{const s=fresh(),a=E.team(s)[0],t=s.suspects[0];a.country=t.country;a.exposure=80;E.assign(s,a.id,'drone');a.task.chance=100;a.task.remaining=1;E.advance(s);assert.equal(s.fracture.cells.reduce((n,c)=>n+c.pressure,0),1);});
