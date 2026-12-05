import test from 'node:test';import assert from 'node:assert/strict';
import * as E from '../dist/client/engine.js';
import {COUNTRIES,DEFAULT_TEAM_IDS} from '../dist/client/data.js';
import {countryOperationTypes,countryOperationTargets,countryOperationModel,countryOperationsMarkup,countrySidebarActions,floatingAgentMarkup} from '../dist/client/country-operations.js';
test('Each player can select a secondary hack destination at HQ or open a country hack directly',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218);
 for(const player of COUNTRIES.filter(c=>c.power)){
  s.player=player.id;
  for(const c of COUNTRIES){
   const types=countryOperationTypes(s,c.id),destinations=COUNTRIES.filter(x=>!x.power&&!x.expansion).map(x=>[x.id,x.name]);
   assert.equal(types.includes('analyze'),c.id===player.id);
   assert.equal(types.includes('cyberSupport'),c.id===player.id||!c.power&&!c.expansion);
   assert.deepEqual(countryOperationTargets(s,c.id,'cyberSupport'),c.id===player.id?destinations:destinations.filter(([id])=>id===c.id));
   if(types.includes('cyberSupport')){
    const m=countryOperationModel(s,c.id,{type:'cyberSupport',target:'DE'});
    assert.equal(m.target,c.id===player.id?'DE':c.id);
    assert.ok(m.rows.every(r=>r.a.country===player.id&&r.a.faction===player.id));
   }
  }
 }
});
test('Country popup keeps deployment next to the action tabs and agent flags by the name',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),a=E.team(s)[0];a.country='TR';a.weapon=false;
 const html=countryOperationsMarkup(s,'TR',{type:'equip'});
 assert.doesNotMatch(html,/country-title-signals|country-authorities|country-operations-cases|équipe sur place/);
 assert.match(html,/class="country-operation-types" role="tablist"/);
 assert.match(html,/class="country-deployment"[^>]*>.*data-cmd="workspace-deploy"/);
 assert.match(html,/workspace-confirm/);
 const agent=floatingAgentMarkup(s,a.id);assert.doesNotMatch(agent,/Nat\./);assert.match(agent,/<h2>[^<]+ <span class="agent-nationality">/);assert.match(agent,/Nationalité :/);assert.match(agent,/Pays actuel/);
});

test('HQ orders use the travel comparison and forecast recovery within each agent’s current limits',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),[a,b]=E.team(s);
 a.fatigue=39;a.exposure=7;b.fatigue=0;b.exposure=0;
 for(const type of ['rest','cyberSupport','counter']){
  const html=countryOperationsMarkup(s,'FR',{type,agent:a.id});
  const grid=html.match(/<fieldset class="deployment-comparison[^]*?<\/fieldset>/)?.[0];
  assert.ok(grid);
  assert.ok(grid.includes('>Énergie<')&&grid.includes('>Exposition<'));
  assert.ok(grid.includes(`data-id="${a.id}" aria-pressed="true"`));
  assert.doesNotMatch(grid,/Crédits/);
  if(type==='rest'){
   assert.doesNotMatch(grid,/1 tour|>Durée</);
   const cells=id=>grid.split(`id="country-actions-FR-field-agent-${id}">`)[1].split('</div>')[0];
   assert.match(cells(a.id),/\+39<\/b>[^]*−7<\/b>/);
   assert.doesNotMatch(cells(b.id),/reading-(red|green)/);
  }
 }
});
test('Territory comparison displays each agent’s forecast and leaves confirmation outside the briefing',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),[a,b]=E.team(s);
 for(const agent of [a,b]){agent.country='TR';agent.weapon=false;}
 a.stats[2]=8;b.stats[2]=5;b.talents=['endurance'];
 const html=countryOperationsMarkup(s,'TR',{type:'equip',agent:b.id});
 for(const agent of [a,b]){
  const o=E.options(s,agent.id,'equip'),row=html.split('<div class="deployment-row">').slice(1).find(part=>part.includes(`data-cmd="workspace-agent" data-id="${agent.id}"`))?.split('</fieldset>')[0];
  assert.ok(row);
  assert.ok(row.includes(`${o.chance} %</span>`));
  assert.doesNotMatch(row,/deployment-metric-label">Durée/);
  assert.ok(row.includes(`−${o.fatigue*o.duration}</b>`));
  assert.ok(row.includes(`aria-pressed="${agent===b}"`));
 }
 assert.match(html,/<details class="mission-briefing case-details">\s*<summary>Détails<\/summary>/);
 assert.match(html,/<footer class="country-order-footer">[^]*data-cmd="workspace-confirm"[^]*Confirmer avec/);
 assert.match(html,/operation-success[^]*Arme équipée/);
});

function actions(html,scope){
 const group=html.split(`class="${scope}"`)[1].split('</div>')[0];
 return [...group.matchAll(/<button\b([^>]*)>/g)].map(([,attributes])=>[
  attributes.includes('workspace-deploy')?'deploy':(attributes.match(/data-type="([^"]+)"/)||attributes.match(/data-id="([^"]+)"/))[1],
  !/\bdisabled$/.test(attributes.trim())
 ]);
}
const sidebar=(s,country)=>actions(countrySidebarActions(s,country),'country-sidebar-actions');
function assertPopupTabs(s,country,expected,selection={}){
 const html=countryOperationsMarkup(s,country,selection);
 const group=html.match(/<div class="country-operation-types" role="tablist"[^>]*>(.*?)<\/div>/s)[1];
 const tabs=[...group.matchAll(/<button\b([^>]*)>/g)].map(([,attributes])=>[
  attributes.match(/data-id="([^"]+)"/)[1],
  !attributes.includes('title=')
 ]);
 assert.deepEqual(tabs,expected.filter(([type])=>type!=='deploy'));
 assert.doesNotMatch(group,/\bdisabled\b/);
 const active=group.match(/<button[^>]*aria-selected="true"[^>]*>/g);
 assert.equal(active.length,1);
 assert.ok(active[0].includes(`data-id="${selection.type}"`));
 assert.ok(active[0].includes('tabindex="0"'));
}

test('HQ offers the same actions and explains unavailable actions in selectable tabs',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),[a,b]=E.team(s);
 const expected=[['deploy',false],['rest',true],['cyberSupport',true],['counter',true],['analyze',false],['heal',false]];
 assert.deepEqual(sidebar(s,'FR'),expected);
 assertPopupTabs(s,'FR',expected);
 const suspect=E.knownTargets(s)[0],proof=s.proofs.find(p=>p.suspect===suspect.id);
 s.factions.FR.evidence.push({id:proof.id,verified:false,contested:false});
 a.status='injured';b.country='DE';
 expected[0][1]=expected[4][1]=expected[5][1]=true;
 assert.deepEqual(sidebar(s,'FR'),expected);
 assertPopupTabs(s,'FR',expected);
 const html=countryOperationsMarkup(s,'FR',{type:'analyze'});
 assert.ok(html.includes(`<strong>${suspect.name}</strong><small>`));
 assert.match(html,/data-cmd="workspace-proof"/);
 E.assign(s,a.id,'analyze',proof.id);
 expected[4][1]=expected[5][1]=false;
 assert.deepEqual(sidebar(s,'FR'),expected);
 for(const agent of E.team(s))agent.country='DE';
 assertPopupTabs(s,'FR',[['deploy',true],['rest',false],['cyberSupport',false],['counter',false],['analyze',false],['heal',false]]);
});

test('Field action menus react to HQ availability, arms and a shared team safehouse',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),[a,b]=E.team(s);
 const expected=[['deploy',true],['cyberSupport',true],['equip',false],['findSafehouse',false],['fieldRest',false],['hide',false]];
 assert.deepEqual(sidebar(s,'DE'),expected);
 assertPopupTabs(s,'DE',expected);
 a.country='DE';a.weapon=false;
 expected[2][1]=expected[3][1]=expected[5][1]=true;
 assert.deepEqual(sidebar(s,'DE'),expected);
 a.weapon=true;b.safehouses=['DE'];
 expected[2][1]=expected[3][1]=false;expected[4][1]=true;
 assertPopupTabs(s,'DE',expected);
 for(const agent of E.team(s))agent.country='DE';
 expected[0][1]=expected[1][1]=false;
 assert.deepEqual(sidebar(s,'DE'),expected);
});

test('Access actions replace an empty dossier slot with or without a threat',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),[a]=E.team(s),f=s.factions.FR;
 const [plot]=E.visiblePlots(s),country=plot.country;
 f.known={};
 assert.match(countrySidebarActions(s,country),/data-group="access"/);
 assert.match(countrySidebarActions(s,country),/data-cmd="country-threat"/);
 plot.resolved=true;
 assert.match(countrySidebarActions(s,country),/data-group="access"/);
 const expected=[['contacts',false],['influence',false],['drone',false],['authorize',false]];
 assertPopupTabs(s,country,expected,{group:'access'});
 a.country=country;
 for(const action of expected)action[1]=true;
 assertPopupTabs(s,country,expected,{group:'access'});
 f.access[country]=f.authorized[country]=true;
 E.activateTech(s,'relay');
 E.activateTech(s,'balayage',country);
 expected[0][1]=expected[2][1]=expected[3][1]=false;
 assertPopupTabs(s,country,expected,{group:'access'});
 const targets=s.suspects.slice(0,2);
 for(const t of targets)f.known[t.id]={country,identified:true,locationUntil:0};
 assert.doesNotMatch(countrySidebarActions(s,country),/data-group="access"/);
 const html=floatingAgentMarkup(s,a.id);
 assert.equal((html.match(/data-cmd="country-inquiry"/g)||[]).length,2);
 assert.doesNotMatch(html,/workspace-inquiry/);
 assert.match(html,/class="agent-profile-heading"[^>]*>\s*<h2>/);
});

test('The agent menu opens the same local comparison and preselects the originating agent',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),[a,b]=E.team(s);
 a.country=b.country='DE';a.weapon=true;b.weapon=false;
 let html=floatingAgentMarkup(s,a.id);
 assert.match(html,/data-cmd="workspace-travel"[^>]*>[\s\S]*?Voyager<\/button>/);
 assert.match(html,new RegExp(`data-type="equip" data-agent="${a.id}"`));
 assert.doesNotMatch(html,/data-type="equip"[^>]*disabled>/);
 assert.doesNotMatch(html,/data-type="cyberSupport"[^>]*disabled>/);
 assert.match(html,/data-type="fieldRest"[^>]*disabled>/);
 assert.doesNotMatch(html,/floating-agent-role/);
 assert.equal(new Map(sidebar(s,'DE')).get('equip'),true);
 const country=countryOperationModel(s,'DE',{type:'equip'});
 const viaAgent=countryOperationModel(s,'DE',{type:'equip',agent:a.id});
 assert.deepEqual(viaAgent.rows.map(r=>r.a.id),country.rows.map(r=>r.a.id));
 assert.equal(country.selected.a.id,b.id);
 assert.equal(viaAgent.selected.a.id,a.id);
 assert.ok(viaAgent.selected.reason);
 const agentMenu=countryOperationsMarkup(s,'DE',{type:'equip',agent:a.id});
 assert.match(agentMenu,/data-cmd="workspace-action"/);
 assert.match(agentMenu,/data-cmd="workspace-agent"/);
 assert.match(agentMenu,/data-cmd="workspace-confirm" disabled/);
 a.weapon=false;
 html=floatingAgentMarkup(s,a.id);
 assert.doesNotMatch(html,/data-type="equip"[^>]*disabled>/);
 assert.equal(countryOperationModel(s,'DE',{type:'equip',agent:a.id}).selected.a.id,a.id);
 assert.ok(countryOperationModel(s,'DE',{type:'equip',agent:'invalid'}).selected);
});

test('Order windows keep their origin while switching between movement, field and access actions',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),[actor,hq]=E.team(s);
 actor.country='DE';
 for(const origin of [null,actor.id]){
  const html=countryOperationsMarkup(s,'DE',{origin,type:'cyberSupport',agent:actor.id});
  const nav=html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.equal(nav.match(/data-cmd="([^"]+)"/)[1],origin?'workspace-travel':'workspace-deploy');
  assert.equal(nav.includes('data-id="protect"'),!!origin);
  assert.match(nav,/country-access-orders[\s\S]*data-id="drone"/);
  assert.match(html,new RegExp('data-cmd="workspace-agent"[^>]+data-id="'+hq.id+'"'));
  assert.doesNotMatch(html,new RegExp('data-cmd="workspace-agent"[^>]+data-id="'+actor.id+'"'));
  if(origin)assert.ok(html.includes(actor.name)&&html.includes('Berlin'));
 }
});

test('Country order tabs expose the selected benefit, actual reinforcement gain and paid cost',()=>{
 const s=E.createGame('FR',DEFAULT_TEAM_IDS,218),a=E.team(s)[0],f=s.factions.FR;
 a.country='TR';a.weapon=false;a.stats[2]=5;
 const selection={type:'equip',agent:a.id,boost:true};
 const gain=E.options(s,a.id,'equip').boostGain;
 assert.ok(gain>0);
 let html=countryOperationsMarkup(s,'TR',selection);
 assert.match(html,/data-id="equip"[^>]*role="tab"[^>]*aria-selected="true"/);
 assert.match(html,/role="tabpanel" aria-labelledby="country-actions-TR-field-equip"/);
 assert.ok(html.indexOf('operation-success')<html.indexOf('deployment-comparison'));
 assert.ok(html.includes(`+${gain} points`));
 assert.doesNotMatch(html,/country-credit-cost/);
 assert.ok(html.includes(`class="country-boost-price">${E.ECONOMY.boostCost} crédits`));
 assert.match(html,/data-cmd="workspace-boost"[^>]*aria-pressed="true"/);
 f.budget=2;
 html=countryOperationsMarkup(s,'TR',selection);
 assert.equal(selection.boost,false);
 assert.match(html,/Renfort indisponible[^]*Crédits insuffisants[^]*Solde : 2 crédits/);
 assert.match(html,/data-cmd="workspace-boost"[^>]*disabled[^>]*aria-describedby/);
 assert.doesNotMatch(html,/country-credit-cost/);
 assert.doesNotMatch(html,/data-cmd="workspace-confirm"[^>]*disabled/);
});
