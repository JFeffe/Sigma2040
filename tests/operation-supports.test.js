import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../dist/client/engine.js';
import {countryOperationModel} from '../dist/client/country-operations.js';
import {playerView} from '../dist/client/multiplayer-core.js';
import {operationIds} from '../dist/client/operation-map.js';
import {locationActions} from '../dist/client/presentation.js';
import {selectSupportTarget,technologyPanel} from '../dist/client/technology-ui.js';

function fixture(){
 const s=E.createGame('FR',['p0','p1','p12','p13'],314);
 s.humanFactions=Object.keys(s.factions);
 s.factions.FR.budget=16;
 return s;
}

test('Country modules use individually labeled flags and show the price on their offers',()=>{
 const s=fixture();
 selectSupportTarget(s,'balayage','JP');
 const html=technologyPanel(s);
 assert.match(html,/data-tech-target="balayage" value="JP" aria-label="Japon" checked/);
 assert.match(html,/name="support-country-liaison" data-tech-target="liaison"/);
 assert.match(html,/assets\/flags\/jp\.svg/);
 assert.doesNotMatch(html,/<select[^>]*data-tech-target="(?:balayage|liaison)"/);
 assert.doesNotMatch(html,/data-module-quote|support-wallet/);
 assert.match(html,/<strong>3 crédits<\/strong>/);
 assert.match(html,/support-satellite[\s\S]*Protection d’infrastructure[\s\S]*support-row support-hq/);
});

test('Orbital tracking needs a located fugitive and preserves the new location for two playable turns',()=>{
 let s=fixture();
 const [t]=s.suspects,foreign=Object.keys(s.factions).find(c=>c!=='FR');
 const source=t.country,destination=operationIds(s).find(c=>c!==source);
 const tracking=()=>E.activateTech(s,'filature',s.player,1,t.id);
 const f=s.factions.FR;
 f.known[t.id]={identified:true,country:source,locationUntil:4};
 assert.deepEqual(E.techTargets(s,'filature'),[]);
 assert.throws(tracking,/départ est annoncé/);
 assert.equal(f.budget,16);
 s.fracture.flights=[{id:t.id,to:destination,turn:3}];
 f.known[t.id].flightUntil=3;
 s.factions[foreign].known[t.id]=structuredClone(f.known[t.id]);
 const module=tracking();
 assert.equal(module.until,3);
 assert.equal(E.moduleSlots(s)[1].kind,'filature');
 assert.equal(f.budget,14);
 s=E.validateSave(structuredClone(s));
 E.advance(s);
 assert.equal(E.techRefund(s,s.factions.FR.tech[0]),0);
 E.advance(s);
 E.advance(s);
 assert.deepEqual(E.moduleSlots(s),[null,null]);
 assert.equal(E.dossier(s,'FR',t.id).country,destination);
 assert.equal(E.locationExpiry(s,'FR',t.id),s.turn+1);
 assert.equal(E.locationExpiry(s,foreign,t.id),0);
 assert.equal(playerView({game:s,offers:[]},foreign).logs.some(l=>l.text.startsWith('Filature orbitale')),false);
 E.advance(s);
 assert.equal(E.locationExpiry(s,'FR',t.id),s.turn);
 E.advance(s);
 assert.ok(E.locationExpiry(s,'FR',t.id)<s.turn);
});

test('Orbital sweep publishes only presence or absence to its owner and expires at resolution',()=>{
 for(const present of [true,false]){
  const s=fixture(),f=s.factions.FR;
  const target=s.suspects.find(t=>t.cell!==3).country;
  for(const t of s.suspects.filter(t=>!present&&t.cell!==3&&t.country===target))t.arrested=true;
  const known=structuredClone(f.known),evidence=structuredClone(f.evidence),access=structuredClone(f.access);
  assert.throws(()=>E.activateTech(s,'balayage','FR',0,'FR'),/pays secondaire/);
  const sweep=E.activateTech(s,'balayage','FR',0,target);
  assert.equal(f.budget,13);
  assert.equal(E.visibleLogs(s).some(l=>l.support==='balayage'),false);
  const saved=E.validateSave(structuredClone(s));
  E.advance(saved);
  assert.equal(saved.factions.FR.tech.some(t=>t.id===sweep.id),false);
  const report=E.visibleLogs(saved).find(l=>l.support==='balayage');
  assert.match(report.text,present?/· Présence d’une cellule détectée/:/· Aucune présence de cellule détectée/);
  assert.equal(report.faction,'FR');
  assert.deepEqual(saved.factions.FR.known,known);
  assert.deepEqual(saved.factions.FR.evidence,evidence);
  assert.deepEqual(saved.factions.FR.access,access);
  const foreign=Object.keys(s.factions).find(c=>c!=='FR');
  assert.equal(playerView({game:saved,offers:[]},foreign).logs.some(l=>l.support==='balayage'),false);
 }
});

test('Medical support accelerates one queued order and returns it to normal duration on cancellation',()=>{
 const s=fixture(),[a,b]=E.team(s);
 for(const agent of [a,b])Object.assign(agent,{status:'injured',fatigue:65});
 assert.equal(E.options(s,a.id,'heal').duration,2);
 const medical=E.activateTech(s,'medical');
 assert.equal(E.options(s,a.id,'heal').duration,1);
 assert.equal(E.assign(s,a.id,'heal').hqSupportId,medical.id);
 assert.equal(E.options(s,b.id,'heal').duration,2);
 assert.equal(E.validateSave(structuredClone(s)).agents[0].task.remaining,1);
 assert.equal(a.status,'injured');
 E.cancel(s,a.id);
 assert.equal(E.options(s,b.id,'heal').duration,1);
 E.assign(s,b.id,'heal');
 E.cancelTech(s,medical.id);
 assert.equal(b.task.total,2);
 assert.equal(b.task.remaining,2);
 assert.equal(b.task.hqSupportId,undefined);
 assert.equal(s.factions.FR.budget,16);
 E.activateTech(s,'medical');
 E.assign(s,a.id,'heal');
 E.advance(s);
 assert.equal(a.status,'ready');
 assert.equal(a.fatigue,25);
 assert.equal(b.status,'injured');
 assert.equal(b.task.remaining,1);
 assert.equal(E.headquartersOccupants(s).length,0);
});

test('Diplomatic liaison uses destination cooperation and files one warrant without moving the agent',()=>{
 let s=fixture(),[a,b]=E.team(s);
 const [target,other]=operationIds(s);
 assert.equal(locationActions(a,s).some(([id])=>id==='authorize'),false);
 const f=s.factions.FR,liaison=E.activateTech(s,'liaison',s.player,'hq',target);
 const homeWarrant=f.authorized.FR;
 assert.equal(locationActions(a,s).some(([id])=>id==='authorize'),true);
 assert.equal(countryOperationModel(s,'FR',{type:'authorize',agent:a.id}).target,target);
 assert.match(E.options(s,a.id,'authorize',other).error,/correspondre/);
 f.cooperation[target]=0;
 const hostile=E.options(s,a.id,'authorize',target).rawChance;
 f.cooperation[target]=4;
 assert.equal(E.options(s,a.id,'authorize',target).rawChance-hostile,45);
 E.assign(s,a.id,'authorize',target,true);
 assert.match(E.options(s,b.id,'authorize',target).error,/déjà affectée/);
 E.cancelTech(s,liaison.id);
 assert.equal(a.task,null);
 assert.equal(f.budget,16);
 E.activateTech(s,'liaison',s.player,'hq',target);
 E.assign(s,a.id,'authorize');
 s=E.validateSave(structuredClone(s));
 a=E.team(s)[0];
 a.task.chance=100;
 E.advance(s);
 assert.equal(s.factions.FR.authorized[target],true);
 assert.equal(s.factions.FR.authorized.FR,homeWarrant);
 assert.equal(a.country,'FR');
 const report=s.operationReports.find(r=>r.type==='authorize');
 assert.equal(report.country,target);
 assert.match(report.notes.join(' '),/Mandat obtenu/);
});
