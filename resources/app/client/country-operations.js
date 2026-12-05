import {agentProfileCard} from './personnel-ui.js?v=251';
import * as E from './engine.js?v=251';
import {COUNTRY,ACTIONS} from './data.js?v=251';
import {actionResources} from './presentation.js?v=251';
import {button,esc,icon,countryOption,countrySelect} from './ui.js?v=251';
import {countryTargetButtons,countryThreatButtons} from './country-inquiry.js?v=251';
import {countryOrderPicker,orderPanel,orderReadings,orderModifiers,orderAgentComparison} from './order-panel.js?v=251';
import {operationSuccessMarkup,operationIncidentMarkup} from './operations-ui.js?v=251';
import {countryArtHeader} from './country-signals.js?v=251';
import {proofTitle} from './intelligence.js?v=251';
import {countryOnMap,operationCountries} from './operation-map.js?v=251';
import {agentTravelDestinations,deploymentOptions,deploymentPickerMarkup} from './deployment.js?v=251';

const headquartersActions=['rest','cyberSupport','counter','analyze','heal'];
const fieldActions=['cyberSupport','equip','findSafehouse','fieldRest','hide'];
const accessActions=['contacts','influence','drone','authorize'];

export function countryOperationTypes(s,country,group){
 if(!countryOnMap(s,country))return [];
 if(country===s.player)return group==='access'?[]:E.liaisonCountry(s)?[...headquartersActions,'authorize']:headquartersActions;
 if(COUNTRY[country].power)return [];
 return group==='access'?accessActions:fieldActions;
}

export function countryOperationTargets(s,country,type){
 if(type==='analyze'&&country===s.player){
  return E.evidenceQueue(s,s.player).filter(e=>!E.analysisAgent(s,s.player,e.id)).map(e=>{
   const proof=s.proofs.find(p=>p.id===e.id),suspect=s.suspects.find(t=>t.id===proof?.suspect);
   return [e.id,proof?proofTitle(proof):'Pièce de renseignement',suspect?.name||'Cible inconnue'];
  });
 }
 if(type==='cyberSupport'){
  return operationCountries(s).filter(c=>country===s.player||c.id===country).map(c=>[c.id,c.name]);
 }
 if(type==='authorize'&&country===s.player){
  const destination=E.liaisonCountry(s);
  return destination?[[destination,COUNTRY[destination].name]]:[];
 }
 return [];
}

function operationLocation(s,country,type){
 return type==='cyberSupport'?s.player:country;
}

function availableAgents(agents,country){
 return agents.filter(a=>a.country===country&&!a.task&&a.status!=='captured');
}

function actionAvailability(s,country,types,locked='',agentId=null){
 const team=E.team(s);
 const actor=agentId&&team.find(a=>a.id===agentId);
 if(agentId&&(!actor||actor.task||actor.status==='captured'))locked=locked||'Agent indisponible.';
 return new Map(types.map(type=>{
  if(locked)return [type,locked];
  if(type==='deploy'){
   const available=agentId?agentTravelDestinations(s,agentId).some(row=>!row.travel.error||!row.sneak.error):['travel','sneak'].some(mode=>deploymentOptions(s,mode,country).some(row=>!row.error));
   return [type,available?'':agentId?'Aucun déplacement disponible pour cet agent.':'Aucun agent disponible pour cette destination.'];
  }
  const location=operationLocation(s,country,type);
  const ready=availableAgents(team,location);
  if(!ready.length)return [type,location===s.player?'Aucun agent disponible au QG.':'Aucun agent disponible sur place.'];
  const targets=countryOperationTargets(s,country,type);
  const choices=targets.length?targets.map(([id])=>id):[null];
  const errors=choices.flatMap(target=>ready.map(a=>E.options(s,a.id,type,target).error));
  return [type,errors.every(Boolean)?errors[0]:''];
 }));
}

function actionName(s,country,type,agentId){
 return type==='deploy'?(agentId?'Voyager':'Déployer un agent'):type==='cyberSupport'?(country===s.player?'Hacker un pays':'Hack du pays'):ACTIONS[type].name;
}

function countryActionButtons(s,country,types,availability,agentId=null){
 return types.map(type=>{
  const deploy=type==='deploy',action=ACTIONS[type],reason=availability.get(type);
  const cmd=deploy?(agentId?'workspace-travel':'workspace-deploy'):'workspace-country';
  const actor=agentId?` data-agent="${esc(agentId)}"`:'';
  const attrs=`data-id="${deploy&&agentId?esc(agentId):country}"${deploy?'':` data-type="${type}"${actor}`}`;
  const help=agentId?'Choisir la destination et le mode de déplacement.':'Choisir les agents à déployer.';
  return button(icon(deploy?'plane':action.icon)+esc(actionName(s,country,type,agentId)),cmd,'small country-operation-button',`${attrs} title="${esc(reason||action?.desc||help)}" ${reason?'disabled':''}`);
 }).join('');
}

export function countrySidebarActions(s,country,locked='',agent=null){
 const actions=countryOperationTypes(s,country),agentId=agent?.id;
 const actor=agentId?` data-agent="${esc(agentId)}"`:'';
 const access=actions.length&&country!==s.player?button(icon('file')+' Actions du pays','workspace-country','small country-operation-button',`data-id="${country}" data-group="access"${actor}`):'';
 const context=agent&&E.travelInProgress(agent)?'':countryTargetButtons(s,country,{empty:access,emptyLast:!!agent,agentId:agent?.faction===s.player?agentId:null});
 if(!actions.length)return agent?context:'';
 const types=['deploy',...actions],availability=actionAvailability(s,country,types,locked,agentId);
 return context+`<div class="country-sidebar-actions" aria-label="Actions du pays">${countryActionButtons(s,country,types,availability,agentId)}</div>`;
}

function panelActions(s,country,group,origin){
 const types=countryOperationTypes(s,country,group);
 return origin&&group!=='access'&&types.length&&country!==s.player?['protect',...types]:types;
}

export function countryOperationModel(s,country,{type,agent,target,boost=false,group,origin}={}){
 const types=panelActions(s,country,group,origin);
 if(!types.includes(type)){
  const availability=actionAvailability(s,country,types);
  type=types.find(id=>!availability.get(id))??types[0];
 }
 const targets=countryOperationTargets(s,country,type);
 const location=operationLocation(s,country,type);
 const local=E.team(s).filter(a=>a.country===location&&!E.travelInProgress(a)),ready=availableAgents(local,location);
 if(!targets.some(([id])=>id===target)){
  target=targets.find(([id])=>ready.some(a=>!E.options(s,a.id,type,id).error))?.[0]??targets[0]?.[0]??null;
 }
 const rows=type?ready.map(a=>{const normal=E.options(s,a.id,type,target),reinforced=E.options(s,a.id,type,target,true),o=boost?reinforced:normal;return {a,normal,reinforced,o,target,reason:o.error||''};}).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||b.o.chance-a.o.chance):[];
 return {type,types,targets,target,local,rows,selected:rows.find(r=>r.a.id===agent)||rows.find(r=>!r.reason)||null};
}

function proofChoices(targets,target,locked){
 return `<fieldset class="country-proof-choices"><legend>Pièce à vérifier</legend>${targets.map(([id,name,suspect])=>button(`<strong>${esc(suspect)}</strong><small>${esc(name)}</small>`,'workspace-proof','small country-proof-choice',`data-id="${esc(id)}" aria-pressed="${id===target}" ${locked?'disabled':''}`)).join('')}</fieldset>`;
}

function countryActionTabs(s,country,types,availability,active,panel,group){
 const tablist=types.includes(active);
 const tabs=types.map(type=>{
  const selected=type===active,reason=availability.get(type);
  return button(icon(ACTIONS[type].icon)+esc(actionName(s,country,type)),'workspace-action','country-action-tab',
   `data-id="${type}" data-group="${group}" id="${panel}-${type}" ${tablist?`role="tab" aria-controls="${panel}" aria-selected="${selected}" tabindex="${selected?0:-1}"`:'aria-pressed="false"'}${reason?` title="${esc(reason)}"`:''}`);
 }).join('');
 return `<div class="country-operation-types" role="${tablist?'tablist':'group'}"${tablist?' aria-orientation="vertical"':''} aria-label="Actions du pays">${tabs}</div>`;
}

function countryBoost(s,selected,active,locked,id){
 const cost=E.ECONOMY.boostCost,budget=s.factions[s.player].budget;
 const gain=selected?.normal.boostGain||0;
 const reason=locked||(!selected?'Choisissez un agent disponible.':selected.normal.error||
  (!gain?'Chances déjà au plafond.':budget<cost?'Crédits insuffisants.':selected.reinforced.error));
 const label=`<span class="mission-boost-copy"><strong>${active?'Renfort sélectionné':'Renfort'}</strong>
  ${gain?`<small>${selected.normal.chance} % → ${selected.reinforced.chance} %</small>`:''}</span>
  <span class="country-boost-figures">${gain?`<b>+${gain} points</b>`:''}<b class="country-boost-price">${cost} crédits</b></span>`;
 return `<div class="mission-boost-control country-boost${reason?' is-unavailable':''}">
  ${button(icon('boost')+label,'workspace-boost','mission-boost-toggle',`aria-pressed="${active}" ${reason?`disabled aria-describedby="${id}-boost"`:''}`)}
  ${reason?`<small class="mission-boost-reason" id="${id}-boost"><b>Renfort indisponible</b> · ${esc(reason)}${selected&&budget<cost?` <span>Solde : ${budget} crédits</span>`:''}</small>`:''}
 </div>`;
}

export function countryOperationsMarkup(s,country,selection={},locked=''){
 let m=countryOperationModel(s,country,selection);
 if(selection.boost&&(!m.selected||m.selected.normal.boostGain===0||m.selected.reinforced.error)){selection.boost=false;m=countryOperationModel(s,country,selection);}
 const {type,types,targets,target,local,rows,selected}=m;selection.type=type;selection.agent=selected?.a.id;selection.target=target;
 const actor=selection.origin&&E.team(s).find(a=>a.id===selection.origin);
 const main=panelActions(s,country,null,actor),access=countryOperationTypes(s,country,'access');
 const availability=actionAvailability(s,country,['deploy',...main,...access],locked);
 if(actor)availability.set('deploy',actionAvailability(s,country,['deploy'],locked,actor.id).get('deploy'));
 const d=ACTIONS[type];
 const blocked=locked||selected?.reason||availability.get(type)||(!selected?'Aucun agent disponible pour cette action.':'');
 const scope=`country-actions-${country}${actor?'-'+actor.id:''}`, panel=`${scope}-${selection.group==='access'?'access':'field'}`;
 const boost=d&&!d.safe?countryBoost(s,selected,!!selection.boost,locked,panel):'';
 const movement=selection.movement,active=movement?null:type;
 const moveButton=button(icon('plane')+esc(actor?'Voyager':'Déployer un agent'),actor?'workspace-travel':'workspace-deploy','small country-operation-button',
  `data-id="${esc(actor?.id||country)}" aria-pressed="${!!movement}"${availability.get('deploy')?` disabled title="${esc(availability.get('deploy'))}"`:''}`);
 const rail=`<div class="country-operation-navigation"><div class="country-deployment">${moveButton}</div>
  ${countryActionTabs(s,country,main,availability,active,scope+'-field','field')}
  ${access.length?`<details class="country-access-orders" ${selection.group==='access'&&!movement?'open':''}><summary>Actions du pays</summary>${countryActionTabs(s,country,access,availability,active,scope+'-access','access')}</details>`:''}</div>`;
 const showDestination=['cyberSupport','authorize'].includes(type)&&country===s.player;
 const targetLabel=type==='authorize'?'Pays du mandat':'Pays à hacker';
 const targetPicker=type==='analyze'&&targets.length?proofChoices(targets,target,locked):showDestination?countryOrderPicker(targetLabel,COUNTRY[target],countrySelect(
  targets.map(([id,name])=>countryOption(id,`${name} · ${COUNTRY[id].city}`,{selected:id===target})).join(''),`data-country-target aria-label="${targetLabel}" ${locked?'disabled':''}`
 )):'';
 const agentsLabel=operationLocation(s,country,type)===s.player?'Agents disponibles au QG':'Agents disponibles sur place';
 const details=d?`<p>${esc(d.desc)}</p>${orderModifiers(selected)}${operationIncidentMarkup(s,type,selected)}`:'';
 const header=actor?`<header class="order-agent-heading">${agentProfileCard(s,actor,{showCity:true,orderSheet:true})}</header>`:`<header class="country-operations-heading">${countryArtHeader(s,country,{compact:true})}</header>`;
 const alerts=countryThreatButtons(s,country,actor?.id);
 const detail=movement?deploymentPickerMarkup(s,movement.type,movement.target,movement.ids,{...movement,scope,locked,message:selection.message}):d?`
 <section class="country-operation-detail operation-card" id="${panel}" role="tabpanel" aria-labelledby="${panel}-${type}" tabindex="0">
  <header class="deployment-heading"><h3>${icon(d.icon)} ${esc(actionName(s,country,type))}</h3></header>
  ${targetPicker}${operationSuccessMarkup(type)}
  ${rows.length?`<div class="mission-compare-heading"><strong>${rows.length>1?'Comparer les agents':'Agent'}</strong><small>${agentsLabel}</small></div>`:''}
  ${rows.length?orderAgentComparison(s,type,rows,{label:agentsLabel,prefix:panel+'-agent',selected:selected?.a.id??null,locked,selectCommand:'workspace-agent',profileCommand:'agent'}):`<p class="muted">${operationLocation(s,country,type)===s.player?'Aucun agent disponible au QG.':'Aucun agent disponible sur place.'}</p>`}
  ${actionResources(type,selected?.a)}
  <details class="mission-briefing case-details"><summary>Détails</summary><div class="mission-briefing-content">${details}</div></details>
  <footer class="country-order-footer">${orderReadings(s,type,[selected])}${boost}<p class="workspace-message" id="${panel}-status" role="status">${esc(selection.message||blocked)}</p>
   <div class="mission-confirm-control">${button(icon('check')+' '+(selected?'Confirmer avec '+esc(selected.a.name):'Confirmer'),'workspace-confirm','primary wide',blocked?`disabled aria-describedby="${panel}-status"`:'')}</div>
  </footer>
 </section>
 ${local.some(a=>a.task||a.status==='captured')?`<details class="country-local-missions"><summary>Agents occupés ou capturés</summary>${local.filter(a=>a.task||a.status==='captured').map(a=>button(`${esc(a.name)} · ${esc(a.task?ACTIONS[a.task.type].name:'En détention')}`,'agent','small',`data-id="${a.id}"`)).join('')}</details>`:''}`:'';
 return `<section class="workspace-body country-operations order-workspace">${header}${alerts?`<div class="order-local-threats">${alerts}</div>`:''}${types.length?orderPanel(rail,detail):''}</section>`;
}
export function floatingAgentMarkup(s,id,{locked=''}={}){
 const a=s.agents.find(a=>a.id===id);if(!a)return '<section class="workspace-body">Agent indisponible.</section>';
 const task=a.task,target=COUNTRY[task?.target]?.name||s.suspects.find(t=>t.id===task?.target)?.name||COUNTRY[a.country].name,own=a.faction===s.player;
 const localActions=countrySidebarActions(s,a.country,own?locked:'Partenaire : consultation uniquement.',a);
 const canProtectHere=own&&!COUNTRY[a.country].power;
 const protectionReason=canProtectHere&&(locked||E.options(s,a.id,'protect').error);
 const protection=canProtectHere?button(icon('shield')+' '+ACTIONS.protect.name,'suggest-action','small',`data-id="${esc(id)}" data-type="protect" title="${esc(protectionReason||ACTIONS.protect.desc)}" ${protectionReason?'disabled':''}`):'';
 return `<article class="workspace-body floating-agent ${own?'':'coop-ally'}">
 ${agentProfileCard(s,a)}
 ${task||a.status==='captured'?`<section class="floating-agent-mission"><h3>${task?esc(ACTIONS[task.type].name):'Extraction nécessaire'}</h3>${task?`<p>${esc(target)} · ${task.remaining} tour(s) · ${task.chance} % de réussite</p>${own?button('Annuler la mission','cancel','small',`data-id="${id}" ${E.travelInProgress(a)||s.ended?'disabled':''}`):''}`:''}</section>`:''}
 ${protection}${localActions}</article>`;
}
