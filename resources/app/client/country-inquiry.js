import {localizeContent} from './localization.js?v=252';
import {cellInfoBadge,captiveMarkup} from './cell-info.js?v=252';
import {isTutorial,tutorialHint} from './tutorial-rules.js?v=252';
import {INVESTIGATION_STEPS,INVESTIGATION_SUBSTEPS,investigationSteps,stepForAction} from './investigation-steps.js?v=252';
import {casePortfolioMarkup,portfolioOrders} from './inquiry-portfolio.js?v=252';
import {threatCoverage,threatProtectionText,coveringFactions} from './threat-status.js?v=252';
import {ACTIONS,COUNTRY,cellName,STAT_NAMES,TALENTS} from './data.js?v=252';
import * as E from './engine.js?v=252';
import {ACTION_GROUPS,actionResourceBadges} from './presentation.js?v=252';
import {esc,icon,button,flag,portrait,talentTooltip} from './ui.js?v=252';
import {suspectPortrait} from './fracture-profiles.js?v=252';
import {operationSuccessMarkup,operationIncidentMarkup,missionBoostLabel} from './operations-ui.js?v=252';
import {orderPanel,orderReadings,orderModifiers,orderAgentComparison} from './order-panel.js?v=252';
import {deploymentOptions,deploymentPickerMarkup} from './deployment.js?v=252';

const relevant=new Set(['contacts','collect','analyze','surveil','authorize','prepare','arrest','influence','intimidate','hack','drone']);
// The dropdown owns the ordering. Never maintain a second ordered action list.
export const INQUIRY_ACTIONS=ACTION_GROUPS.flatMap(([,ids])=>ids).filter(id=>relevant.has(id)&&!ACTIONS[id].disabled);
export function countryTargetButtons(s,country,{empty='<p class="muted">Aucune cible connue dans ce pays.</p>',emptyLast=false,agentId=null}={}){
 const targets=E.knownTargets(s).filter(t=>t.country===country&&!t.arrested);
 const actor=agentId?` data-agent="${esc(agentId)}"`:'';
 const dossiers=targets.map(t=>button(`${suspectPortrait(t)}<span><strong>${esc(t.name)}</strong><small>${t.locationUntil>=s.turn?'Localisé · fin T'+t.locationUntil:'Position à confirmer'}</small></span>`,'country-inquiry','country-case-button',`data-id="${t.id}"${actor}`)).join('');
 const captives=E.team(s).filter(a=>a.status==='captured'&&a.country===country).map(a=>button(`${portrait(a)}<span><strong>${esc(a.name)}</strong><small>Extraire un agent</small></span>`,'rescue-captive','country-case-button',`data-id="${esc(a.id)}"`)).join('');
 const local=countryThreatButtons(s,country,agentId)+captives+captiveMarkup(s,country);
 const content=emptyLast?dossiers+local+(dossiers?'':empty):(dossiers||empty)+local;
 return content?`<div class="country-case-buttons" aria-label="Dossiers, menaces et actions locales">${content}</div>`:'';
}
export function countryThreatButtons(s,country,agentId=null){return E.visiblePlots(s).filter(p=>p.country===country).sort((a,b)=>a.turn-b.turn).map(p=>{
 const own=threatCoverage(s,p).covered,other=s.gameMode==='cooperative'&&coveringFactions(s,p).some(f=>f.id!==s.player),covered=own||other;
 return button(`${icon('shield')}<span><strong>Menace · ${esc(cellName(p.cell))}</strong><small>${esc(p.kind)} · fin du tour ${p.turn}</small>${covered?`<small class="${!own&&other?'other-coverage':''}">${own?'Protégée par votre pays':'Couverte par une autre équipe'}</small>`:''}</span>`,'country-threat',`country-case-button country-threat-button ${covered?'threat-covered':''}`,`data-id="${p.id}"${agentId?` data-agent="${esc(agentId)}"`:''} ${covered?'disabled':''}`);
 }).join('');}
export function localInquiryAgents(s,country){return E.team(s).filter(a=>a.country===country&&!E.travelInProgress(a));}
export function threatInquiryModel(s,id,agentId=null,useCredits=false){
 const plot=E.visiblePlots(s).find(p=>p.id===id);if(!plot)return null;
 const t={id:plot.id,country:plot.country,cell:plot.cell,name:cellName(plot.cell),threat:true};
 const rows=localInquiryAgents(s,t.country).map(a=>inquiryCandidate(s,t,'protect',a,null,useCredits)).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||b.o.chance-a.o.chance);
 return {t,plot,type:'protect',rows,selected:rows.find(r=>r.a.id===agentId)||rows.find(r=>!r.reason)||null,proofs:[],requirements:[]};
}
export function inquiryProofs(s,id){return E.evidenceQueue(s,s.player).filter(e=>s.proofs.find(p=>p.id===e.id)?.suspect===id&&!E.analysisAgent(s,s.player,e.id));}
export function inquiryTarget(s,t,type,proof){return type==='analyze'?(inquiryProofs(s,t.id).find(e=>e.id===proof)?.id||inquiryProofs(s,t.id)[0]?.id||null):['contacts','authorize','influence','protect'].includes(type)?t.country:t.id;}
export function inquiryCompleted(s,t,type){const f=s.factions[s.player];return t.arrested?'Cible déjà arrêtée':type==='contacts'&&f.access[t.country]?'Accès ouvert':type==='authorize'&&f.authorized[t.country]?'Mandat obtenu':type==='prepare'&&t.prepared?'Arrestation préparée':type==='intimidate'&&t.intimidated?'Intimidation effectuée':'';}
export function inquiryRequirements(s,t,type){
 const evidence=E.evidenceFor(s,s.player,t.id),f=s.factions[s.player],r=[];
 if(['collect','hack'].includes(type))r.push({done:!!f.access[t.country],label:'Accès aux preuves',action:'contacts'});
 if(['prepare','arrest'].includes(type))r.push({done:evidence.length>=2,label:'Deux preuves recevables',action:'collect'},{done:evidence.some(e=>e.verified),label:'Au moins une preuve vérifiée',action:'analyze'});
 if(type==='arrest')r.push({done:!!t.prepared,label:'Arrestation préparée',action:'prepare'},{done:t.locationUntil>=s.turn,label:'Localisation valide',action:'surveil'});
 return r;
}
export function inquiryCandidate(s,t,type,a,proof=null,useCredits=false){
 const target=inquiryTarget(s,t,type,proof),normal=E.options(s,a.id,type,target),reinforced=E.options(s,a.id,type,target,true),o=useCredits?reinforced:normal;
 let reason=inquiryCompleted(s,t,type);
 if(!reason&&s.ended)reason='Campagne terminée';
 if(!reason&&a.faction!==s.player)reason='Agent d’une autre équipe';
 if(!reason&&['captured','dead','retired'].includes(a.status))reason=a.status==='captured'?'Agent capturé':'Agent indisponible';
 if(!reason&&a.task)reason=`${a.task.queued?'Ordre planifié':'En mission'} · ${a.task.remaining} tour(s)`;
 const country=type==='analyze'?s.player:t.country;
 if(!reason&&a.country!==country)reason=`Déplacement nécessaire · ${COUNTRY[country].name}${type==='analyze'?' (QG)':''}`;
 // Never let a missing proof fall through to the engine's automatic, all-dossier choice.
 if(!reason&&type==='analyze'&&!target)reason='Aucune pièce de ce dossier disponible à vérifier';
 if(!reason)reason=o.error||'';
 return {a,target,normal,reinforced,o,reason};
}
export function inquiryModel(s,id,type,agentId=null,proof=null,useCredits=false){
 const t=E.knownTargets(s).find(t=>t.id===id);if(!t)return null;
 if(!INQUIRY_ACTIONS.includes(type))type=INQUIRY_ACTIONS[0];
 const rows=localInquiryAgents(s,type==='analyze'?s.player:t.country).map(a=>inquiryCandidate(s,t,type,a,proof)).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||b.o.chance-a.o.chance);
 let selected=rows.find(r=>r.a.id===agentId)||rows.find(r=>!r.reason)||null;
 if(selected&&useCredits){
  const index=rows.indexOf(selected);
  selected=inquiryCandidate(s,t,type,selected.a,proof,true);
  rows[index]=selected;
 }
 return {t,type,rows,selected,proofs:inquiryProofs(s,t.id),requirements:inquiryRequirements(s,t,type)};
}

const actionHints={
 contacts:'Ouvre l’accès aux preuves',influence:'Accès local et coopération',drone:'Accès local et localisation',
 authorize:'Facultatif · permet une arrestation légale',collect:'Collecte sur le terrain',hack:'Hack du pays et Recherche +1',
 intimidate:'Preuve et localisation',analyze:'Vérification au QG',surveil:'À prévoir près de l’arrestation',
 prepare:'Deux preuves, dont une vérifiée',arrest:'Préparation et position valide requises',
};

function bestCandidate(s,t,type,proof){
 return localInquiryAgents(s,type==='analyze'?s.player:t.country)
  .map(a=>inquiryCandidate(s,t,type,a,proof))
  .filter(r=>!r.reason)
  .sort((a,b)=>b.normal.chance-a.normal.chance)[0];
}

function portfolioContext(s,m,selection,orders,locked,boostReason){
 const {t}=m,progress=investigationSteps(s,t),next=E.nextOperation(s,t);
 const stage=progress.steps.find(step=>step.id===selection.step)||progress.steps[0];
 const choices=stage.actions.filter(id=>INQUIRY_ACTIONS.includes(id)).map(id=>{
  const done=!!inquiryCompleted(s,t,id),best=done?null:bestCandidate(s,t,id,selection.proof);
  const planned=orders.some(order=>order.task.type===id);
  return {id,done,best,planned,suggested:next.type===id&&!!best&&!planned,hint:actionHints[id]};
 });
 let parallel=null;
 if(stage.id==='proofs'&&bestCandidate(s,t,'analyze',selection.proof)){
  parallel={label:'Vérifier une preuve au QG',type:'analyze'};
 }else if(stage.id==='validation'&&progress.proofs<2&&bestCandidate(s,t,'collect')){
  parallel={label:'Recueillir une preuve sur le terrain',type:'collect'};
 }
 return {progress,stage,orders,choices,parallel,locked,boostReason};
}

export function inquiryActionInputs(type,candidate){
 const d=ACTIONS[type],a=candidate?.a,o=candidate?.normal;
 const stat=`<span title="Stat utilisée">${icon(['scan','case','shield'][d.stat])} ${esc(STAT_NAMES[d.stat])}${a?' '+a.stats[d.stat]:''}</span>`;
 const talents=d.talents.map(id=>{
  const applied=o?.talents.includes(id),language=id==='langues',bonus=language?5:10;
  const status=!a?'':applied?` +${bonus}`:a.talents.includes(id)?' · à l’étranger seulement':' · absent';
  return `<span class="${a&&!applied?'is-inactive':''}" data-rich-tooltip>${esc(TALENTS[id][0])}${status}${talentTooltip(id)}</span>`;
 }).join('');
 const effects=type==='hack'?[{icon:'terminal',text:'Hack +1 tour'}]:[];
 return `<div class="inquiry-action-inputs" aria-label="Stat, talent et effets associés">${stat}${talents}${actionResourceBadges(type,a)}${effects.map(x=>`<span${x.title?` title="${x.title}"`:''}>${icon(x.icon)} ${esc(x.text)}</span>`).join('')}</div>`;
}
export function createCountryInquiryController(callbacks){
let api=callbacks,selection=null,pending=false;
const orderStages=new WeakMap();
function initCountryInquiry(callbacks){api=callbacks;}
function openCountryInquiry(id,threat=false,agent=null){
 if(threat){if(!threatInquiryModel(api.state(),id))return;selection={id,threat:true,type:'protect',agent,proof:null,boost:false,message:''};paint(true);return;}
 const s=api.state(),t=E.knownTargets(s).find(t=>t.id===id);if(!t)return;
 const next=E.nextOperation(s,t);selection={id,type:INQUIRY_ACTIONS.includes(next.type)?next.type:'contacts',agent,proof:null,boost:false,message:''};
 selection.step=stepForAction(selection.type);paint(true);
}
function refreshCountryInquiry(){if(api?.modal.open&&api.modal.classList.contains('country-inquiry-modal'))paint();}
function selectionModel(s,current){
 return current.threat?threatInquiryModel(s,current.id,current.agent,current.boost):inquiryModel(s,current.id,current.type,current.agent,current.proof,current.boost);
}
function readOnly(){return pending?'Confirmation en cours…':api.readOnlyReason()||'';}
function boostUnavailable(candidate,locked){return locked||candidate?.reason||candidate?.normal.error||(!candidate?'Choisissez un agent disponible.':'')||(candidate.normal.chance===100?'Formation : réussite garantie, sans boost.':candidate.normal.boostGain===0?'Chances déjà au plafond de 90 %.':'')||candidate.reinforced.error||'';}
function paint(open=false,focusAction=false){
 if(!selection)return;
 const s=api.state();if(!s)return;
 let m=selectionModel(s,selection);if(!m){if(!open)api.modal.close();return;}
 if(selection.boost&&(s.factions[s.player].budget<E.ECONOMY.boostCost||m.selected?.normal.boostGain===0)){selection.boost=false;m=selectionModel(s,selection);}
 const {t,type,selected,proofs}=m;selection.agent=selected?.a.id||null;selection.proof=type==='analyze'&&selected?.target?selected.target:proofs[0]?.id||null;
 const locked=readOnly(),boostReason=boostUnavailable(selected,locked);
 const html=m.plot?threatMarkup(s,m,locked,boostReason):casePortfolioMarkup(s,m,selection,
  portfolioContext(s,m,selection,portfolioOrders(s,t,orderStages),locked,boostReason));
 const modal=api.modal,scroll=modal.querySelector('.inquiry-body')?.scrollTop||0,focus=modal.contains?.(document.activeElement)?document.activeElement.id:null;
 if(api.setContent)api.setContent(html);
 else if(open)api.showModal(html,'country-inquiry-modal');
 else {modal.querySelector('.country-inquiry')?.remove();modal.insertAdjacentHTML('beforeend',html);localizeContent(modal.querySelector('.country-inquiry'));}
 modal.querySelector('.inquiry-body').scrollTop=focusAction?0:scroll;
 if(focusAction)modal.querySelector('#inquiryActionTitle')?.focus({preventScroll:true});
 else if(focus?.startsWith('inquiry'))modal.querySelector('#'+CSS.escape(focus))?.focus({preventScroll:true});
}

function threatMarkup(s,{t,type,rows,selected,plot},locked,boostReason){
 const f=s.factions[s.player];
 const running=E.team(s).filter(a=>a.task&&(a.task.target===t.id||a.task.type==='analyze'&&s.proofs.find(p=>p.id===a.task.target)?.suspect===t.id||a.country===t.country&&['contacts','influence','authorize','drone','protect'].includes(a.task.type)));
 const missions=running.length?`<section class="inquiry-running"><h3>Missions affectées · ${running.length}</h3>${running.map(a=>`<div>${button(portrait(a),'inquiry-open-agent','inquiry-agent-portrait',`data-id="${a.id}" aria-label="Consulter la fiche de ${esc(a.name)}"`)}<span><strong>${esc(a.name)}</strong><small>${esc(ACTIONS[a.task.type].name)} · ${a.task.remaining} tour(s)${a.task.queued?' · planifiée':''}</small></span></div>`).join('')}</section>`:'';

 const protection=threatProtectionText(s,plot);
 const coverage=threatCoverage(s,plot),otherCoverage=coveringFactions(s,plot).filter(f=>f.id!==s.player);

 const blocked=locked||selected?.reason||(!selected?'Aucun agent disponible pour cette action.':'');
 const briefingId='inquiry-briefing-threat-'+esc(t.id);
 const boost=!ACTIONS[type].safe?`<div class="mission-boost-control">
  ${button(icon('boost')+missionBoostLabel(selected?.normal,selected?.reinforced,f.budget),'inquiry-boost','mission-boost-toggle',`id="inquiryBoost" aria-pressed="${selection.boost}" ${locked||f.budget<E.ECONOMY.boostCost||!selection.boost&&boostReason?'disabled':''}`)}
  ${selected&&boostReason&&boostReason!==blocked?`<small class="mission-boost-reason">${esc(boostReason)}</small>`:''}
 </div>`:'';
 const heading=`<header class="inquiry-heading threat-briefing-heading">
  <div class="inquiry-identity"><span class="inquiry-threat-icon">${icon('shield')}</span>
   <div><h2>${esc(plot.kind)}</h2><div class="case-identity-meta">${cellInfoBadge(s,t.cell)}</div></div>
  </div>
  <div class="inquiry-case-country">
   <div class="inquiry-case-place">${flag(t.country)} <strong>${esc(COUNTRY[t.country].name)}</strong></div>
   <div class="inquiry-case-facts"><span>${icon('clock')} Attaque · fin du tour ${plot.turn}</span></div>
  </div>
 </header>`;
 const resources=actionResourceBadges(type,selected?.a);
 const details=`<div class="case-details">
  ${button(`${icon('chevron')} Détails`,'inquiry-effects','inquiry-effects',`id="inquiryEffects" aria-expanded="${!!selection.effectsOpen}" aria-controls="${briefingId}"`)}
  <div id="${briefingId}" class="mission-briefing-content" ${selection.effectsOpen?'':'hidden'}>
   ${protection.planned?`<p>${esc(protection.planned)}</p>`:''}
   <p>${esc(ACTIONS[type].desc)}</p>${orderModifiers(selected)}
   ${operationIncidentMarkup(s,type,selected)}
  </div>
 </div>`;
 const feedback=selection.message||locked||(rows.length?blocked:'');
 const footer=`<footer class="inquiry-footer">${orderReadings(s,type,[selected])}<p class="inquiry-feedback" role="status">${esc(feedback)}</p>${boost}
  <div class="mission-confirm-control">${button(`${icon('check')} ${selected?'Confirmer avec '+esc(selected.a.name):'Confirmer'}`,'inquiry-confirm','primary wide',blocked?'disabled':'')}</div>
 </footer>`;
 const move=api.movement?.(),canDeploy=['travel','sneak'].some(mode=>deploymentOptions(s,mode,t.country).some(o=>!o.error));
 const rail=button(icon('shield')+esc(ACTIONS.protect.name),'workspace-protect','small',`aria-pressed="${!move}"`)
  +button(icon('plane')+'Déployer un agent','workspace-deploy','small',`data-id="${t.country}" aria-pressed="${!!move}" ${locked||!canDeploy?'disabled':''}`);
 const summary=`<p class="inquiry-description">+${E.attackDamage(s,plot)} crise si non protégée · ${coverage.covered?'Protection de votre pays jusqu’à fin T'+coverage.until+'.':otherCoverage.length?'Couverte par une autre équipe':protection.planned?protection.attack:'Menace non couverte'}</p>`;
 const detail=move?deploymentPickerMarkup(s,move.type,move.target,move.ids,{...move,scope:'threat-'+t.id,plot,locked,message:api.movementMessage?.()}):`<section class="inquiry-operation operation-card">
 <h3 class="inquiry-single-action" id="inquiryActionTitle" data-action="${type}" tabindex="-1">${esc(ACTIONS[type].name)}</h3>
 ${operationSuccessMarkup(type,'inquiryMechanics')}
 ${selected?`<p class="inquiry-warning"><span>Fin de préparation : T${s.turn+selected.o.duration-1}</span>${s.turn+selected.o.duration-1>plot.turn?' · Trop tard pour cette attaque.':plot.turn>s.turn+selected.o.duration+2?' · Protection expirée avant cette attaque si lancée maintenant.':' · Protection à temps en cas de réussite.'}</p>`:''}
 ${rows.length>1?'<div class="mission-compare-heading"><strong>Comparer les agents</strong></div>':''}
 ${rows.length?orderAgentComparison(s,type,rows,{label:'Agents disponibles sur place',prefix:'inquiry-threat-agent-'+t.id,selected:selected?.a.id??null,locked,selectCommand:'inquiry-agent',profileCommand:'inquiry-open-agent'}):'<p class="inquiry-empty">Aucun agent de votre équipe présent dans ce pays.</p>'}
 ${resources?`<p class="operation-resources">${resources}</p>`:''}
 ${details}${missions}${footer}</section>`;
 return `<section class="country-inquiry threat-inquiry order-workspace">${heading}
 <div class="inquiry-body">${isTutorial(s)?`<details class="tutorial-inquiry-note"><summary>Filigrane · Instructions de formation</summary><p translate="no">${esc(tutorialHint(s))}</p></details>`:''}
 ${summary}${orderPanel(rail,detail)}</div></section>`;
}
async function handleInquiryCommand(cmd,id){
 if(cmd==='country-inquiry'||cmd==='country-threat'){openCountryInquiry(id,cmd==='country-threat');return;}
 if(!selection||!api.modal.open||!api.modal.classList.contains('country-inquiry-modal'))return;
 if(pending)return;
 if(cmd==='inquiry-open-agent'){if(!E.team(api.state()).some(a=>a.id===id))return;api.openAgent(id);return;}
 if(cmd==='inquiry-step'&&!selection.threat){
  const step=INVESTIGATION_STEPS.find(x=>x.id===id),s=api.state();
  const t=E.knownTargets(s).find(x=>x.id===selection.id);if(!step||!t)return;
  const planned=portfolioOrders(s,t,orderStages).find(order=>order.step===id);
  const next=E.nextOperation(s,t).type;
  selection.step=id;
  selection.type=planned?.task.type||(step.actions.includes(next)?next:step.actions.find(type=>bestCandidate(s,t,type))||step.actions[0]);
  selection.agent=planned?.a.id||null;selection.boost=false;selection.message='';paint(false,true);
 }
 if(cmd==='inquiry-substep'&&!selection.threat){
  const choices=INVESTIGATION_SUBSTEPS[selection.step]?.[id];if(!choices)return;
  selection.type=choices[0];selection.agent=null;selection.boost=false;selection.message='';paint(false,true);
 }
 if(cmd==='inquiry-action'&&!selection.threat&&INQUIRY_ACTIONS.includes(id)){
  const s=api.state(),t=E.knownTargets(s).find(x=>x.id===selection.id);if(!t)return;
  selection.type=id;selection.step=stepForAction(id,selection.step);
  selection.agent=portfolioOrders(s,t,orderStages).find(order=>order.task.type===id)?.a.id||null;
  selection.boost=false;selection.message='';paint(false,true);
 }
 if(cmd==='inquiry-agent'){if(!selection.threat&&selection.agent!==id)selection.boost=false;selection.agent=id;selection.message='';paint();}
 if(cmd==='inquiry-effects'){selection.effectsOpen=!selection.effectsOpen;paint();}
 if(cmd==='inquiry-boost'){
  if(readOnly())return;
  const s=api.state();if(s.factions[s.player].budget<E.ECONOMY.boostCost){selection.boost=false;api.notify('Budget insuffisant pour le boost.');paint();return;}
  if(!selection.boost){const reason=boostUnavailable(selectionModel(api.state(),selection)?.selected,'');if(reason){api.notify(reason);paint();return;}}
  selection.boost=!selection.boost;selection.message='';paint();
 }
 if(cmd==='inquiry-confirm'){
  const current=selection,s=api.state(),m=selectionModel(s,current),r=m?.selected;
  const reason=readOnly()||r?.reason||(!r?'Choisissez un agent disponible.':'');if(reason){api.notify(reason);paint();return;}
  const turn=s.turn;pending=true;paint();
  try{
   await api.assign({id:r.a.id,type:m.type,target:r.target,useCredits:current.boost});
   const updated=api.state();
   if(selection===current&&api.modal.open&&api.modal.classList.contains('country-inquiry-modal')&&updated?.turn===turn){
    const task=updated.agents.find(a=>a.id===r.a.id)?.task;
    if(!current.threat&&task?.type===m.type&&task.target===r.target)orderStages.set(task,current.step);
    current.message=`${r.a.name} · ${ACTIONS[m.type].name} : ordre confirmé.`;
    current.agent=current.threat?null:r.a.id;current.boost=false;
   }
  }
  catch(e){api.notify(e.message);if(selection===current)current.message=e.message;}
  finally{pending=false;refreshCountryInquiry();}
 }
}
function handleInquiryChange(el){if(!selection||pending||!api.modal.open||!api.modal.classList.contains('country-inquiry-modal'))return;if(el.id==='inquiryBoost'){selection.boost=el.checked;selection.message='';paint();}if(el.id==='inquiryProof'){selection.proof=el.value;selection.agent=null;selection.boost=false;selection.message='';paint();}}

 return {initCountryInquiry,openCountryInquiry,refreshCountryInquiry,handleInquiryCommand,handleInquiryChange};
}
const defaultInquiry=createCountryInquiryController();
export const initCountryInquiry=(...args)=>defaultInquiry.initCountryInquiry(...args);
export const openCountryInquiry=(...args)=>defaultInquiry.openCountryInquiry(...args);
export const refreshCountryInquiry=(...args)=>defaultInquiry.refreshCountryInquiry(...args);
export const handleInquiryCommand=(...args)=>defaultInquiry.handleInquiryCommand(...args);
export const handleInquiryChange=(...args)=>defaultInquiry.handleInquiryChange(...args);
