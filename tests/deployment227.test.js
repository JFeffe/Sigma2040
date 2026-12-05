import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as E from '../dist/client/engine.js';
import {DEFAULT_TEAM_IDS,COUNTRY} from '../dist/client/data.js';
import {agentTravelDestinations,agentTravelPickerMarkup,deploymentPickerMarkup,assignDeployment,movementSelection,updateMovement} from '../dist/client/deployment.js';
const fresh=()=>E.createConfiguredGame('FR',DEFAULT_TEAM_IDS,227);
test('Group forecasts use the selected agents, mode and destination, including the protection deadline',()=>{
 const s=fresh(),[a,b]=E.team(s);b.country='TR';b.talents=['infiltration'];a.talents=[];
 const move=movementSelection(s,'JP');move.ids=[a.id,b.id];
 const change=(key,value)=>updateMovement(s,move,{dataset:{moveField:key},value,closest:()=>({querySelectorAll:()=>move.ids.map(value=>({value}))})});
 change('type','sneak');
 const plot={turn:s.turn},html=deploymentPickerMarkup(s,move.type,move.target,move.ids,{...move,scope:'threat-test',plot});
 const arrival=s.turn+Math.min(...move.ids.map(id=>E.options(s,id,'sneak','JP').duration))-1;
 assert.ok(html.includes('Arrivée au plus tôt fin T'+arrival));
 assert.ok(html.includes('Trop tard pour cette attaque.'));
 assert.match(html,/class="order-readings"[^]*Par agent/);
 assert.doesNotMatch(html,/data-move-field="target"/);
 const travel=movementSelection(s,'FR',a.id);
 assert.deepEqual(travel.ids,[a.id]);assert.equal(travel.canChooseDestination,true);
 b.country='JP';
 travel.ids.push(b.id);
 updateMovement(s,travel,{dataset:{moveField:'target'},value:'JP',closest:()=>({querySelectorAll:()=>travel.ids.map(value=>({value}))})});
 assert.deepEqual(travel.ids,[a.id]);
});
test('Country deployment keeps the destination fixed and recalculates eligible agents for each travel mode',()=>{
 const s=fresh(),[a,b]=E.team(s);b.status='captured';const before=JSON.stringify(s);
 for(const type of ['travel','sneak']){
  const html=deploymentPickerMarkup(s,type,'JP',[a.id,b.id]);const plan=E.options(s,a.id,type,'JP');
  assert.match(html,/deployment-destination-value[\s\S]*<strong>Japon<\/strong>/);
  assert.doesNotMatch(html,/id="deploymentDestination"|data-deployment-editable/);
  assert.match(html,new RegExp(`<option value="${type}"[^>]* selected`));
  const values=html.match(new RegExp(`id="deploy-${a.id}">([\\s\\S]*?)</label>`))[1];
  assert.ok(values.includes(`>Durée</small>${plan.duration} ${plan.duration===1?'tour':'tours'}`));
  assert.ok(values.includes(`>Réussite</small>${plan.chance} %`));
  assert.ok(html.includes(`<b class="reading-red">−${plan.fatigue*plan.duration}</b>`));
  const inputs=[...html.matchAll(/<input[^>]+>/g)].map(m=>m[0]);assert.match(inputs.find(i=>i.includes(`value="${a.id}"`)),/checked/);assert.doesNotMatch(inputs.find(i=>i.includes(`value="${b.id}"`)),/checked/);
  assert.match(html,/<option value="sneak"[^>]*>Passage clandestin<\/option>/);
  assert.match(html,/1 agent sélectionné/);assert.match(html,/Déployer 1 agent/);assert.equal(JSON.stringify(s),before);
 }
});
test('New Delhi travel compares each agent against the same route while preserving different exposure costs',()=>{
 const s=E.createConfiguredGame('IN',['p15','p0','p27','p20'],12345,'bb2',{
  participants:['IN','US','FR','CN'],gameMode:'regular',regionRules:2,mapSeed:6722
 });
 const render=()=>deploymentPickerMarkup(s,'travel','AR',['p20','p27'],{canChooseDestination:true,scope:'travel'});
 const html=render();
 assert.match(html,/<details class="deployment-route"><summary>[^]*?Argentine[^]*?Buenos Aires<\/span><\/summary>/);
 assert.match(html,/deployment-origin[^]*?New Delhi/);
 assert.match(html,/id="travel-deploy-p20">[^]*?Exposition<\/small>[^]*?>\+10<\/b>/);
 assert.match(html,/id="travel-deploy-p27">[^]*?Exposition<\/small>[^]*?>\+8<\/b>/);
 assert.match(html,/<footer[^]*?Par agent/);
 E.team(s)[0].country='TR';
 const mixed=render();
 assert.doesNotMatch(mixed,/class="deployment-origin"/);
 assert.match(mixed,/<strong>APÉRO<\/strong><small id="travel-deploy-p15-origin">Ankara<\/small>/);
});
test('Changing the dropdown rerenders the same destination with the selected agents',()=>{
 const source=readFileSync(new URL('../dist/client/app.js',import.meta.url),'utf8');const handler=source.slice(source.indexOf(" if(event.target.id==='deploymentMode'||"),source.indexOf(" if(event.target.name==='deployAgent')"));
 const s=fresh(),ids=E.team(s).slice(0,2).map(a=>a.id);let html='',focused=false;
 const picker={dataset:{deploymentTarget:'JP'},querySelectorAll:()=>ids.map(value=>({value}))};
 runInNewContext('(function(){'+handler+'})()', {state:s,event:{target:{id:'deploymentMode',value:'sneak',closest:()=>picker}},deploymentPickerMarkup,showModal:v=>html=v,modal:{querySelector:()=>({focus(){focused=true;}})}});
 assert.match(html,/data-deployment-type="sneak"/);assert.match(html,/2 agents sélectionnés/);assert.ok(focused);assert.ok(E.team(s).every(a=>!a.task));
 assert.match(html,/data-deployment-target="JP"/);assert.doesNotMatch(html,/id="deploymentDestination"/);
});
test('Both modes reach actual solo and multiplayer confirmation unchanged',async()=>{
 const source=readFileSync(new URL('../dist/client/app.js',import.meta.url),'utf8');const fn=source.slice(source.indexOf('async function confirmDeployment('),source.indexOf('let lastAgentClick='));
 for(const type of ['travel','sneak'])for(const multi of [false,true]){
  const s=fresh(),ids=E.team(s).slice(0,2).map(a=>a.id),commands=[];
  const picker={dataset:{deploymentType:type,deploymentTarget:'JP'},querySelector:()=>({disabled:false}),querySelectorAll:()=>ids.map(value=>({value}))};
  await runInNewContext(fn+'\nconfirmDeployment()', {state:s,COUNTRY,assignDeployment,multiplayer:{active:multi,observer:false,async command(kind,payload){commands.push({kind,payload});}},modal:{querySelector:()=>picker,close(){}},stageSignal(){},persist(){},render(){},toast(){}});
  if(multi){assert.equal(commands[0].payload.type,type);assert.equal(commands[0].payload.target,'JP');}
  else for(const id of ids)assert.equal(s.agents.find(a=>a.id===id).task.type,type);
 }
});

test('Agent travel opens the common deployment picker with the agent already checked',()=>{
 const s=fresh(),[a,b]=E.team(s);a.country='JP';
 const destinations=agentTravelDestinations(s,a.id);
 assert.ok(destinations.some(x=>x.country.id==='FR'));
 assert.ok(destinations.every(x=>x.country.id!=='JP'&&(!x.country.power||x.country.id==='FR')));
 const choice=destinations.find(row=>!row.travel.error||!row.sneak.error);
 const html=agentTravelPickerMarkup(s,a.id);
 assert.equal(html,deploymentPickerMarkup(s,choice.travel.error?'sneak':'travel',choice.country.id,[a.id],{canChooseDestination:true}));
 assert.match(html,/Choisir un agent.*id="deploymentDestination".*Avec passeport.*Passage clandestin/s);
 const fromCountry=deploymentPickerMarkup(s,choice.travel.error?'sneak':'travel',choice.country.id);
 assert.match(html,/data-deployment-editable/);
 assert.doesNotMatch(fromCountry,/id="deploymentDestination"|data-deployment-editable/);
 assert.match(html,new RegExp(`name="deployAgent" value="${a.id}" [^>]*checked`));
 assert.match(html,new RegExp(`name="deployAgent" value="${b.id}"`));
 E.assign(s,a.id,'hide');
 assert.match(agentTravelPickerMarkup(s,a.id),/data-cmd="confirm-deployment" disabled/);
});

test('Changing the destination from agent travel keeps eligible agents selected',()=>{
 const source=readFileSync(new URL('../dist/client/app.js',import.meta.url),'utf8');
 const handler=source.slice(source.indexOf(" if(event.target.id==='deploymentMode'||"),source.indexOf(" if(event.target.name==='deployAgent')"));
 const s=fresh(),[a,b]=E.team(s);b.country='JP';
 const picker={dataset:{deploymentType:'sneak',deploymentTarget:'DE'},querySelectorAll:()=>[a,b].map(({id})=>({value:id}))};
 let html='';
 const context={state:s,event:{target:{id:'deploymentDestination',value:'JP',closest:()=>picker}},deploymentPickerMarkup,showModal:v=>html=v,modal:{querySelector:()=>null}};
 runInNewContext('(function(){'+handler+'})()',context);
 assert.equal(html,'','A country deployment cannot change its destination');
 picker.dataset.deploymentEditable='';
 runInNewContext('(function(){'+handler+'})()',context);
 assert.match(html,/data-deployment-type="sneak" data-deployment-target="JP"/);
 assert.match(html,/data-deployment-editable/);
 assert.match(html,/value="JP" selected/);
 assert.match(html,new RegExp(`name="deployAgent" value="${a.id}" [^>]*checked`));
 assert.match(html,new RegExp(`name="deployAgent" value="${b.id}" disabled[^>]*(?<!checked)>`));
 assert.match(html,/1 agent sélectionné/);
 assert.ok(E.team(s).every(agent=>!agent.task));
});
