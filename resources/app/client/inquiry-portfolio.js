import * as E from './engine.js?v=248';
import {ACTIONS,COUNTRY,STAT_NAMES,TALENTS} from './data.js?v=248';
import {formatText} from './localization.js?v=248';
import {button,esc,flag,icon,portrait,talentIcon,talentTooltip} from './ui.js?v=248';
import {suspectPortrait} from './fracture-profiles.js?v=248';
import {cellInfoBadge} from './cell-info.js?v=248';
import {stepForAction} from './investigation-steps.js?v=248';
import {proofTitle} from './intelligence.js?v=248';
import {actionResourceBadges} from './presentation.js?v=248';
import {MISSION_IMAGES} from './mission-reveal.js?v=248';
import {operationReadingsMarkup,operationSuccessMarkup,operationIncidentMarkup} from './operations-ui.js?v=248';
import {isTutorial,tutorialHint} from './tutorial-rules.js?v=248';

const turns=n=>n+' '+(n===1?'tour':'tours');
const stageName=step=>step.id==='access'?'Accès local':step.id==='validation'?'Vérification':step.short;
const orderStatus=task=>task.queued?'Ordre planifié':'En mission';
const actionLink=(label,type)=>button(esc(label),'inquiry-action','portfolio-link',`data-id="${esc(type)}"`);

export function portfolioOrders(s,t,orderStages){
 return E.team(s).flatMap(a=>{
  const task=a.task;
  if(!task)return [];
  const {type,target}=task;
  const matches=type==='analyze'?s.proofs.some(p=>p.id===target&&p.suspect===t.id)
   :['contacts','influence','authorize','drone'].includes(type)?a.country===t.country
   :['collect','hack','surveil','intimidate','prepare','arrest'].includes(type)&&target===t.id;
  return matches?[{a,task,step:stepForAction(type,orderStages.get(task))}]:[];
 });
}

function stageRail(progress,selected,orders){
 return `<nav class="inquiry-step-rail portfolio-steps" aria-label="Étapes de l’enquête">
  <h3>Enquête</h3><ol>${progress.steps.map((step,index)=>{
   const status=step.partial?'partial':step.done?'complete':step.available?'available':'pending';
   const plans=orders.filter(o=>o.step===step.id).map(({a,task})=>`<span class="portfolio-stage-order">
    <b>${esc(a.name)} <span>·</span> ${orderStatus(task)}</b>
    <small>${esc(ACTIONS[task.type].name)} <span class="portfolio-turn-count">· ${turns(task.remaining)}</span></small>
   </span>`).join('');
   const mark=step.done?icon('check'):!step.available?icon('lock'):index+1;
   return `<li>${button(`<span class="portfolio-step-mark" aria-hidden="true">${mark}</span>
    <span class="portfolio-step-copy"><strong>${esc(stageName(step))}</strong><small>${esc(step.detail)}</small>${plans}</span>`,
    'inquiry-step',status,`data-id="${step.id}" aria-pressed="${selected===step.id}"${index===progress.next?' aria-current="step"':''}`)}</li>`;
  }).join('')}</ol>
 </nav>`;
}

function actionChoices(choices,type){
 return `<div class="portfolio-section-heading"><h4>Actions de mission</h4><small>Meilleure chance</small></div>
  <div class="portfolio-actions" role="group" aria-label="Actions de mission">${choices.map(({id,done,best,planned,suggested,hint})=>{
   const label=done?'Terminé':planned?'Planifié':'Indisponible';
   const estimate=best?`<strong>${best.normal.chance} %</strong><small>${turns(best.normal.duration)}</small>`:`<small>${label}</small>`;
   return button(`${icon(done?'check':ACTIONS[id].icon)}<span class="portfolio-action-copy">
     <span><strong>${esc(ACTIONS[id].name)}</strong>${suggested?'<small class="portfolio-suggestion">Suggérée</small>':''}</span>
     ${hint?`<small>${esc(hint)}</small>`:''}
    </span><span class="portfolio-action-estimate">${estimate}</span>`,
    'inquiry-action',`portfolio-action${done?' is-complete':best?'':' is-blocked'}`,`data-id="${id}" aria-pressed="${id===type}"`);
  }).join('')}</div>`;
}

function agentChoices(s,m,orders){
 const {rows,selected,type,t}=m,d=ACTIONS[type],hq=type==='analyze',country=hq?s.player:t.country;
 return `<section class="portfolio-agents" aria-label="Agents sur le lieu de la mission">
  <div class="portfolio-section-heading"><h4>${flag(country)} ${hq?'Agents au QG':'Agents sur place'} <span>· ${esc(COUNTRY[country].name)}</span></h4><small>Chance de réussite</small></div>
  <div class="inquiry-agents">${rows.length?rows.map(r=>{
   const activeOrder=orders.find(x=>x.a.id===r.a.id&&x.task.type===type);
   const status=activeOrder?orderStatus(activeOrder.task):r.reason||(r.a.status==='injured'?'Blessé':'');
   const stats=`<span class="portfolio-agent-stat stat-${d.stat}">${icon(['scan','target','shield'][d.stat])} ${esc(STAT_NAMES[d.stat])} ${r.a.stats[d.stat]}</span>`;
   const talents=r.normal.talents.map(id=>`<span class="portfolio-talent" data-rich-tooltip>
    ${talentIcon(id)} <span>${esc(TALENTS[id][0])}</span> <b>${esc(formatText('+{0} %',id==='langues'?5:10))}</b>${talentTooltip(id)}
   </span>`).join('');
   const chance=activeOrder?.task.chance??(!r.reason?r.o.chance:null);
   const odds=chance===null?'':`<span class="portfolio-agent-odds"><b>${chance} %</b></span>`;
   return `<div class="portfolio-agent-row${selected?.a.id===r.a.id?' is-selected':''}${r.reason&&!activeOrder?' is-blocked':''}">
    ${button(portrait(r.a),'inquiry-open-agent','portfolio-agent-portrait',`data-id="${esc(r.a.id)}" aria-label="Consulter la fiche de ${esc(r.a.name)}"`)}
    ${button(`<span class="portfolio-agent-identity"><strong>${esc(r.a.name)}</strong>${stats}
     ${status?`<small>${esc(status)}</small>`:''}</span>${odds}`,
     'inquiry-agent','portfolio-agent-choice',`id="inquiry-agent-${esc(r.a.id)}" data-id="${esc(r.a.id)}" aria-pressed="${selected?.a.id===r.a.id}" ${r.reason&&!activeOrder?'disabled':''}`)}
    ${talents?`<div class="portfolio-agent-talents">${talents}</div>`:''}
   </div>`;
  }).join(''):`<p class="inquiry-empty">${hq?'Aucun agent de votre équipe au QG.':'Aucun agent de votre équipe présent dans ce pays.'}</p>`}</div>
 </section>`;
}

function orderControls(m,selection,locked,boostReason,planned){
 const {selected,type}=m;
 const blocked=locked||selected?.reason||(!selected?'Aucun agent disponible pour cette action.':'');
 if(planned){
  const {a,task}=planned;
  return `<footer class="inquiry-footer portfolio-order-controls">
   ${selection.message?`<p class="inquiry-feedback" role="status">${esc(selection.message)}</p>`:''}
   <p class="portfolio-order-status">${icon('clock')} ${esc(a.name)} · ${orderStatus(task)}</p>
   ${task.bonusCredits?`<p>${icon('boost')} ${esc(formatText('+{0} %',E.ECONOMY.boostPoints))} · ${task.bonusCredits} crédits</p>`:''}
   ${button('Annuler l’opération','cancel','portfolio-cancel',`data-id="${esc(a.id)}" ${locked?'disabled':''}`)}
  </footer>`;
 }
 const base=selected?.normal.chance,reinforced=selected?.reinforced.chance;
 const boostLabel=`<span>${icon(selection.boost?'check':'boost')} <b>Renfort</b> <strong>${esc(formatText('+{0} %',E.ECONOMY.boostPoints))}</strong></span> <small>${E.ECONOMY.boostCost} crédits</small>`;
 const assigns=selected?formatText('Affecter {0}',selected.a.name):'Affecter';
 const footerMessage=selection.message||blocked;
 return `<footer class="inquiry-footer portfolio-order-controls">
  <p class="inquiry-feedback" role="status">${esc(footerMessage)}</p>
  ${button(`<span>${esc(assigns)}</span><span class="portfolio-assign-arrow">${icon('arrow')}</span>`,'inquiry-confirm','portfolio-assign',`id="inquiryAssign" ${blocked?'disabled':''}`)}
  ${ACTIONS[type].safe?'':button(boostLabel,'inquiry-boost','portfolio-boost',`id="inquiryBoost" aria-pressed="${selection.boost}" ${boostReason?'disabled':''}`)}
  ${ACTIONS[type].safe?'':`<div class="portfolio-boost-details">
    ${selected&&!boostReason&&reinforced>base?`<span>Avec renfort</span> <b>${base} % → ${reinforced} %</b>`:''}
    ${selected&&!boostReason&&reinforced===90&&selected.normal.boostGain<E.ECONOMY.boostPoints?'<small>Plafond de 90 %</small>':''}
    ${selected&&boostReason&&boostReason!==blocked?`<small>${esc(boostReason)}</small>`:''}
   </div>`}
 </footer>`;
}

function orderSheet(s,m,selection,locked,boostReason,planned){
 const {type,selected,t}=m;
 const candidate=planned?{...selected,o:{...selected.o,duration:planned.task.remaining,fatigue:planned.task.fatigue??selected.o.fatigue,chance:planned.task.chance}}:selected;
 const forecast=selected&&(!selected.reason||planned)?E.operationForecast(s,selected.a.id,type,planned?.task.target??selected.target):null;
 const end=candidate&&forecast?s.turn+candidate.o.duration-1:null;
 const expiry=forecast?.locationUntil==null?null:end+forecast.locationUntil-forecast.end;
 const resources=actionResourceBadges(type,selected?.a);
 const briefingId='inquiry-briefing-'+esc(t.id);
 return `<aside class="portfolio-order" aria-label="Aperçu de l’ordre">
  <div class="portfolio-order-art"><img src="${MISSION_IMAGES[type]}" alt=""><strong>${planned?orderStatus(planned.task):'Aperçu de l’ordre'}</strong></div>
  <div class="portfolio-order-body">
   ${operationSuccessMarkup(type,'inquiryMechanics')}${resources?`<div class="operation-resources">${resources}</div>`:''}
   ${expiry==null?'':`<div class="portfolio-expiry">${icon('clock')} <span><small>Localisation en cas de réussite</small>
    <strong>${esc(formatText('Valable jusqu’à la fin de T{0}',expiry))}</strong></span></div>`}
   ${operationReadingsMarkup(s,type,candidate,{end})}
   ${orderControls(m,selection,locked,boostReason,planned)}
   <div class="case-details">
    ${button(`${icon('chevron')} Détails du dossier`,'inquiry-effects','portfolio-details',`id="inquiryEffects" aria-expanded="${!!selection.effectsOpen}" aria-controls="${briefingId}"`)}
    <div id="${briefingId}" class="mission-briefing-content" ${selection.effectsOpen?'':'hidden'}>
     <p>${icon('file')} ${E.evidenceFor(s,s.player,t.id).length}/2 preuves</p>
     <p>${icon('seal')} ${s.factions[s.player].authorized[t.country]?'Mandat obtenu':'Sans mandat'}</p>
     ${operationIncidentMarkup(s,type,candidate)}
    </div>
   </div>
  </div>
 </aside>`;
}

export function casePortfolioMarkup(s,m,selection,{progress,stage,orders,choices,parallel,locked,boostReason}){
 const {t,type,selected,proofs,requirements}=m;
 const current=progress.steps[progress.next],next=E.nextOperation(s,t);
 const planned=orders.find(x=>x.a.id===selected?.a.id&&x.task.type===type);
 const missing=requirements.filter(r=>!r.done);
 const budget=s.factions[s.player].budget;
 const location=t.arrested?'En détention':t.locationUntil>=s.turn?formatText('Localisé jusqu’à la fin du tour {0}',t.locationUntil):'Position à confirmer';
 const subject=stage.id===current?.id?next.text:stage.label;
 return `<section class="country-inquiry case-inquiry case-portfolio">
  <header class="portfolio-cover">
   ${suspectPortrait(t)} <div><span class="portfolio-kicker">Dossier</span> ${cellInfoBadge(s,t.cell)} <small class="portfolio-role">${esc(t.role)}</small>
    <h2>${esc(t.name)}</h2><div class="portfolio-location">${flag(t.country)} <strong>${esc(COUNTRY[t.country].name)}</strong> <small>${esc(location)}</small></div>
   </div>
   <div class="portfolio-turn"><b>${esc(formatText('Tour {0}',s.turn))}</b>
    <span class="portfolio-balance${budget<E.ECONOMY.boostCost?' is-insufficient':''}" aria-label="Solde">${budget} crédits</span>
   </div>
  </header>
  <div class="inquiry-body portfolio-body">
   ${stageRail(progress,stage.id,orders)}
   <div class="portfolio-page">
    ${isTutorial(s)?`<details class="tutorial-inquiry-note"><summary>Filigrane · Instructions de formation</summary><p translate="no">${esc(tutorialHint(s))}</p></details>`:''}
    <header class="portfolio-intro"><span class="portfolio-kicker">${stage.id===current?.id?'Prochaine étape':'Enquête'} · ${esc(stageName(stage))}</span>
     <h3 class="inquiry-single-action" id="inquiryActionTitle" data-action="${type}" tabindex="-1">${esc(subject)}</h3>
     ${parallel?`<div class="portfolio-parallel">${icon('clock')} <span>En parallèle</span>${actionLink(parallel.label,parallel.type)}</div>`:''}
    </header>
    <div class="portfolio-columns">
     <section class="portfolio-selection">
      ${actionChoices(choices,type)}
      ${missing.length?`<div class="inquiry-requirements portfolio-requirements"><strong>Prérequis manquants</strong>
       ${missing.map(r=>button(`${icon('lock')} ${esc(r.label)}`,'inquiry-action','is-missing portfolio-link',`data-id="${r.action}"`)).join('')}
      </div>`:''}
      ${type==='arrest'&&!s.factions[s.player].authorized[t.country]&&!t.arrested?'<p class="portfolio-caution">Sans mandat : arrestation clandestine, risque accru et coopération −1 niveau après la tentative.</p>':''}
      ${type==='analyze'?`<label class="inquiry-proof portfolio-proof">Pièce de ce dossier<select id="inquiryProof" ${!proofs.length?'disabled':''}>
       ${proofs.length?proofs.map(p=>`<option value="${esc(p.id)}" ${p.id===selection.proof?'selected':''}>${esc(proofTitle(s.proofs.find(x=>x.id===p.id)))}</option>`).join(''):'<option>Aucune pièce disponible</option>'}
      </select></label>`:''}
      ${agentChoices(s,m,orders)}
     </section>
     ${orderSheet(s,m,selection,locked,boostReason,planned)}
    </div>
   </div>
  </div>
 </section>`;
}
