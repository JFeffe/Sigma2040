import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../dist/client/engine.js';
import {playerView} from '../dist/client/multiplayer-core.js';
import {gameShell} from '../dist/client/shell.js';
import {makeScreens} from '../dist/client/screens.js';
import {createCamera,countryPin} from '../dist/client/globe.js';
import {COUNTRIES} from '../dist/client/data.js';
const fresh=()=>E.createGame('FR',['p0','p1','p2','p3'],17);
test('Shared defense awards survive log truncation and save reload, without double credit',()=>{
 const s=fresh();s.plots=[{id:'test',country:'DE',turn:1,cell:0,kind:'test',resolved:false}];s.factions.FR.defense.DE=4;s.factions.US.defense.DE=4;E.advance(s);
 const entries=s.prestigeLedger.filter(e=>e.key.startsWith('test:'));assert.equal(entries.length,2);assert.ok(entries.every(e=>e.points===2&&e.turn===1&&e.reason.includes('Allemagne')));
 for(let i=0;i<410;i++)E.log(s,'Archive secondaire');const copy=E.validateSave(structuredClone(s));assert.deepEqual(copy.prestigeLedger,s.prestigeLedger);E.advance(copy);assert.equal(copy.prestigeLedger.filter(e=>e.key.startsWith('test:')).length,2);
 const view=playerView({game:s,offers:[]},'FR');assert.ok(view.prestigeLedger.every(e=>e.faction==='FR'));s.ended='defeat';assert.deepEqual(playerView({game:s,offers:[]},'FR').prestigeLedger,s.prestigeLedger);
});
test('Old saves preserve prestige as an undated balance; invalid history is rejected',()=>{
 const s=fresh();delete s.prestigeLedger;s.factions.FR.score=12;const restored=E.validateSave(s);assert.deepEqual(restored.prestigeLedger.map(e=>[e.faction,e.points,e.turn]),[['FR',12,null]]);restored.prestigeLedger[0].points=-1;assert.throws(()=>E.validateSave(restored));
});

function racePoints(state,country){
 const html=makeScreens(state,state.player,null,[],createCamera()).diplomacy();
 return html.match(new RegExp(`<dl id="diplomacy-points-${country}"[^>]*hidden>[\\s\\S]*?</dl>`))?.[0]||'';
}

test('The race shows real victory points by category without sharing foreign ledger entries',()=>{
 const s=fresh();
 s.factions.FR.score=12;
 s.factions.US.score=4;
 s.prestigeLedger=[
  {key:'proof:p0:FR',faction:'FR',turn:1,points:2,reason:'preuve vérifiée'},
  {key:'loc:s0',faction:'FR',turn:1,points:2,reason:'localisation décisive'},
  {key:'prep:s0',faction:'FR',turn:1,points:2,reason:'préparation de l’arrestation'},
  {key:'arrest:s0',faction:'FR',turn:1,points:2,reason:'interpellation'},
  {key:'attack0:FR',faction:'FR',turn:1,points:2,reason:'attentat déjoué'},
  {key:'rescue:captive-0',faction:'FR',turn:1,points:2,reason:'libération'},
  {key:'attack1:US',faction:'US',turn:1,points:4,reason:'attentat déjoué : cible étrangère privée'},
 ];
 const ownPoints=racePoints(s,'FR');
 assert.match(ownPoints,/<dt>Preuves<\/dt><dd>2 <small>PV/);
 assert.match(ownPoints,/<dt>Arrestations<\/dt><dd>6 <small>PV/);
 assert.match(ownPoints,/<dt>Protection<\/dt><dd>2 <small>PV/);
 assert.match(ownPoints,/<dt>Autres points<\/dt><dd>2 <small>PV/);

 const view=playerView({game:s,offers:[]},'FR');
 assert.deepEqual(view.prestigeBreakdowns.US,{proofs:0,arrests:0,protection:4,other:0});
 assert.ok(view.prestigeLedger.every(entry=>entry.faction==='FR'));
 assert.doesNotMatch(JSON.stringify(view),/cible étrangère privée/);
 assert.match(racePoints(view,'US'),/<dt>Protection<\/dt><dd>4 <small>PV/);
});

test('The race preserves older balances and identifies unavailable foreign categories',()=>{
 const s=fresh();
 delete s.prestigeLedger;
 s.factions.US.score=5;
 const restored=E.validateSave(s);
 assert.match(racePoints(restored,'US'),/<dt>Autres points<\/dt><dd>5 <small>PV/);

 const oldView=playerView({game:restored,offers:[]},'FR');
 delete oldView.prestigeBreakdowns;
 const points=racePoints(oldView,'US');
 assert.equal((points.match(/>—<\/span>/g)||[]).length,3);
 assert.doesNotMatch(points,/Autres points|<dd>0/);
});

test('New shell replaces old panels, preserves news links and requested navigation order',()=>{
 const s=fresh(),world=makeScreens(s,'FR',null,[],createCamera()).world(),html=gameShell(s,'world',world,false);
 assert.ok(html.includes('news-ticker'));assert.ok(!html.includes('intel-rail'));assert.ok(!html.includes('nouveauté'));assert.ok(html.includes('data-id="journal"'));
 const nav=html.match(/<nav[^]*?<\/nav>/)[0];assert.deepEqual([...nav.matchAll(/data-id="([^"]+)"/g)].map(m=>m[1]),['world','inquiry','threats','operations','government','diplomacy','agents','journal']);
 for(const c of COUNTRIES){const pin=countryPin(s,c,[],[]);assert.deepEqual([...pin.matchAll(/class="map-status ([^ ]+)/g)].map(m=>m[1]),c.power?[]:['access','mandate','safehouse','hack','protection']);}
});
