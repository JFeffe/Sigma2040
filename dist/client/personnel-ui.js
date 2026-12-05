import {isCooperative,visibleTeam} from './cooperative.js?v=251';
import * as E from './engine.js?v=251';
import {ACTIONS,COUNTRY,ROSTER,STAT_NAMES} from './data.js?v=251';
import {agentLocation} from './agent-location.js?v=251';
import {agentReadings} from './agent-readings.js?v=251';
import {fullBody} from './visuals.js?v=251';
import {availability} from './presentation.js?v=251';
import {statActions} from './recruit-selection.js?v=251';
import {proofTitle} from './intelligence.js?v=251';
import {campaignHeading,esc,icon,button,portrait,nationalityFlags,talentBadge,sortedTalents,weaponStatus,regionalBonusLabels} from './ui.js?v=251';

const statIcons=['scan','target','shield'];

export function agentCapabilities(a,className='floating-agent-stats'){
 return `<span class="${className}" role="group" aria-label="Capacités de ${esc(a.name)}">
  ${a.stats.map((value,index)=>`<span class="personnel-stat stat-${index}" data-rich-tooltip aria-label="${STAT_NAMES[index]} : ${value} sur 10">
   ${icon(statIcons[index])}<strong>${value}</strong>
   <template><strong>${STAT_NAMES[index]}</strong><ul>${statActions(index).map(name=>`<li>${esc(name)}</li>`).join('')}</ul></template>
  </span>`).join('')}
 </span>`;
}

export function agentProfileCard(s,a,{showCity=false,orderSheet=false}={}){
 const status=availability(a),allied=a.faction!==s.player;
 const talents=sortedTalents(a).map(talentBadge).join('');
 const traits=`${agentCapabilities(a)}
   <div class="floating-agent-gear">${weaponStatus(a.weapon,{focusable:true})}${regionalBonusLabels(a,s.operationCountries)}</div>
   <div class="talents" role="group" aria-label="Talents">${talents}</div>`;
 return `<div class="agent-profile-card">
  <figure class="personnel-portrait-stage"><div class="agent-profile-portrait">${fullBody(a,{profile:true})}</div></figure>
  <div class="floating-agent-facts agent-profile-facts">
   <header class="agent-profile-heading">
    <h2>${esc(a.name)} <span class="agent-nationality">${nationalityFlags(a)}</span></h2>
    <p>${esc(a.role)}</p>
   </header>
   ${agentLocation(a,{compact:true,pin:true,showCity})}
   <div class="floating-agent-status">
    <span class="availability ${status.kind}">${esc(status.label)}</span>
    ${allied?'<span class="floating-agent-partner" title="Partenaire : consultation uniquement"><span aria-hidden="true">Partenaire</span><span class="sr-only">Partenaire : consultation uniquement</span></span>':''}
   </div>
   ${agentReadings(a)}
   ${orderSheet?`<div class="order-profile-traits">${traits}</div>`:traits}
  </div>
 </div>`;
}

function rosterMember(s,a,selected){
 const allied=a.faction!==s.player,status=availability(a),task=a.task;
 const destination=task&&['travel','sneak'].includes(task.type)?COUNTRY[task.target]?.city:null;
 const position=COUNTRY[a.country].city+(destination?' → '+destination:'');
 const assignment=task?`${ACTIONS[task.type].name} · ${task.remaining} tour(s) restant(s)`:status.label;
 return `<button class="personnel-member ${allied?'coop-ally':''} ${selected?'selected':''}" data-cmd="select-agent" data-id="${esc(a.id)}" aria-pressed="${selected}">
  ${portrait(a)}
  <span class="personnel-member-copy">
   <strong>${esc(a.name)} ${nationalityFlags(a)}${a.chief?`<span class="personnel-chief" title="Chef" aria-label="Chef">${icon('crown')}</span>`:''}</strong>
   <span class="personnel-member-role">${esc(a.role)}${allied?' · '+esc(COUNTRY[a.faction].name):''}</span>
   <span class="personnel-member-state ${status.kind}" title="${esc(position+' · '+assignment)}">${icon(status.icon)}${esc(status.label)}${task?` · ${task.remaining} t`:''}</span>
  </span>
  ${agentCapabilities(a,'personnel-member-stats')}
 </button>`;
}

function fact(symbol,label,value,title='',className=''){
 return `<div class="${className}"${title?` title="${esc(title)}"`:''}><dt>${icon(symbol)}${label}</dt><dd>${esc(value)}</dd></div>`;
}

function missionMarkup(s,a){
 const {task}=a,allied=a.faction!==s.player,detained=a.status==='captured';
 const proof=s.proofs.find(p=>p.id===task?.target);
 const target=COUNTRY[task?.target]?.name||s.suspects.find(t=>t.id===task?.target)?.name
  ||s.agents.find(b=>b.id===task?.target)?.name||(proof?proofTitle(proof):COUNTRY[a.country].name);
 return `<section class="personnel-mission ${task?'engaged':''}">
  <div class="personnel-mission-heading">
   <span>${detained?'AGENT CAPTURÉ':task?task.queued?'ORDRE PLANIFIÉ':'MISSION EN COURS':'PROCHAINE AFFECTATION'}</span>
   ${task?`<strong>Fin T${s.turn+task.remaining-1}</strong>`:''}
  </div>
  <h3>${detained?'Extraction nécessaire':task?esc(ACTIONS[task.type].name):'Prêt à intervenir'}</h3>
  ${detained?`<p>Détenu en ${esc(COUNTRY[a.country].name)}.</p>`:task?`<p>${esc(target)} · ${task.remaining} tour(s) restant(s)</p>`:''}
  ${task?`<progress max="${task.total}" value="${task.total-task.remaining}" aria-label="Progression de la mission"></progress>`:''}
  <div class="personnel-mission-actions">
   ${button(icon('world')+' Ouvrir le pays','workspace-country','small',`data-id="${a.country}"`)}
   ${task?button(icon('close')+' Annuler','cancel','small',`data-id="${esc(a.id)}" ${allied||E.travelInProgress(a)||s.ended?'disabled title="Déplacement commencé ou campagne terminée"':''}`):''}
  </div>
 </section>`;
}

export function personnelPanel(s,selectedId){
 const cooperative=isCooperative(s),agents=visibleTeam(s),pending=s.recruitments.filter(r=>r.faction===s.player);
 const a=agents.find(agent=>agent.id===selectedId)||agents[0];
 const free=agents.filter(agent=>!agent.task&&agent.status!=='captured').length,missions=agents.filter(agent=>agent.task).length;
 const counts=`<div class="campaign-status-group">
  <span class="campaign-status">${icon('check')} <strong>${free}</strong> <small>${free===1?'Disponible':'Disponibles'}</small></span>
  <span class="campaign-status">${icon('clock')} <strong>${missions}</strong> <small>En mission</small></span>
 </div>`;
 const header=campaignHeading('personnelTitle','people',cooperative?'Unités alliées':'Votre unité',counts);
 const roster=`<nav class="personnel-roster" aria-label="Choisir un agent">
  <div class="personnel-roster-heading">
   <span>${cooperative?'UNITÉS ALLIÉES · contour violet : partenaire':'Effectif'}</span>
   <strong>${agents.length}<small> / ${cooperative?8:4}</small></strong>
  </div>
  <div class="personnel-members">${agents.map(agent=>rosterMember(s,agent,agent.id===a?.id)).join('')}</div>
  ${pending.map(r=>`<div class="personnel-pending">${icon('clock')}<strong>${esc(ROSTER.find(agent=>agent.id===(r.templateId||r.id))?.name||r.id)}</strong><small>Arrivée dans ${r.remaining} tour(s)</small></div>`).join('')}
  ${E.team(s).length+pending.length<4?button(icon('plus')+' Recruter','recruit','wide personnel-recruit'):''}
 </nav>`;
 if(!a)return `<section class="campaign-panel personnel-command" aria-labelledby="personnelTitle">${header}<div class="campaign-card personnel-empty"><p>Aucun agent actif.</p>${roster}</div></section>`;

 const detained=a.status==='captured',injured=a.status==='injured';
 const refuge=a.country===a.faction?'Au QG':E.hasSafehouse(s,a.faction,a.country)?'Planque disponible':'Sans planque';
 const health=detained?'En détention':injured?'Blessé · −10 pts':'Opérationnel';
 return `<section class="campaign-panel personnel-command" aria-labelledby="personnelTitle">
  ${header}
  <div class="personnel-workspace">
   ${roster}
   <section class="campaign-card personnel-dossier" aria-label="Dossier de ${esc(a.name)}">
    ${agentProfileCard(s,a)}
    <dl class="personnel-facts" aria-label="Situation opérationnelle">
     ${fact('pin','Position',COUNTRY[a.country].city,COUNTRY[a.country].name)}
     ${fact('shield','Refuge',refuge)}
     ${fact(detained?'lock':'plus','État',health,injured?'Blessure : −10 points de réussite sur les actions avec jet.':'',injured||detained?'condition-warning':'')}
    </dl>
    ${missionMarkup(s,a)}
    <footer class="personnel-footer">
     ${a.faction===s.player||s.ended?button(icon('clock')+' Journal','agent-journal','small',`data-id="${esc(a.id)}"`):''}
     ${button(icon('world')+' Voir le pays','map-country','small',`data-id="${a.country}"`)}
    </footer>
   </section>
  </div>
 </section>`;
}
