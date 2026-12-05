import * as E from './engine.js?v=252';
import {COUNTRY,TECH} from './data.js?v=252';
import {icon,button,esc,campaignHeading,flag} from './ui.js?v=252';

const catalogs={satellite:['relay','filature','balayage'],hq:['ai','logistics','medical','liaison']};
const agentMissions={
 drone:{name:'Reconnaissance par drone',icon:'drone',effect:'1 tour',note:'Réserve un satellite sauf avec Drones'},
 protect:{name:'Protection d’infrastructure',icon:'shield',effect:'2 tours de préparation',note:'Réserve un satellite'}
};
const durationLabel={filature:'Jusqu’au départ',medical:'Prochain soin'};
const offerNotes={
 relay:'Positions actuelles et nouvelles. L’annulation retire les prolongations.',
 filature:'Le suspect doit déjà être localisé, avec un départ annoncé.',
 balayage:'Résultat en fin de tour pour le pays choisi.',
 ai:'Gagne 1 point de recherche à la première fin de tour.',
 logistics:'Minimum 1 tour. L’annulation retire les voyages accélérés encore planifiés.',
 medical:'Ce tour, pour le prochain agent qui commence ses soins au QG.',
 liaison:'Un agent peut tenter un mandat ce tour, selon la coopération locale.'
};
const campaignScope=s=>`${s.seed}:${s.player}`;
let selectedSlot=null,scope='';
const targetSelections=new Map();

function selectCampaign(s){
 const key=campaignScope(s);
 if(scope===key)return;
 scope=key;
 selectedSlot=null;
 targetSelections.clear();
}
export function selectSupportSlot(s,slot){selectCampaign(s);selectedSlot=slot;}
export function selectSupportTarget(s,type,target){selectCampaign(s);targetSelections.set(type,target);}

const credits=n=>n===1?'1 crédit':`${n} crédits`;
const turns=n=>n===1?'1 tour':`${n} tours`;
const slotName=slot=>slot==='hq'?'HQ':`Satellite ${slot+1}`;
const slotIcon=area=>area==='hq'?'building':'satellite';

export function supportReleaseMarkup(area){
 const label=area==='hq'?'La réservation du poste HQ sera annulée.':'Le satellite sera libéré immédiatement.';
 return `<p>${icon(slotIcon(area))} ${label}</p>`;
}

function activeModule(s,{a,kind,t}){
 const d=a?agentMissions[kind]:TECH[kind];
 const remaining=a?a.task.remaining:t.until-s.turn+1;
 const target=t?.target&&(kind==='filature'?s.suspects.find(x=>x.id===t.target)?.name:COUNTRY[t.target]?.name);
 const detail=a?a.name:target||d.effect||COUNTRY[t.country]?.name;
 const art=a?kind:d.art;
 return `<article class="module-card support-installed" data-module="${kind}" style="--support-art:url('./assets/missions/${art}.webp')">
  <h4>${icon(d.icon)} <span>${esc(d.name)}</span></h4>
  <p>${esc(detail)}</p>
  <div class="support-installed-meta"><b>${remaining===1?'1 tour restant':remaining+' tours restants'}</b>
   ${a?button('Voir la mission','agent','small',`data-id="${esc(a.id)}"`):`<small>Jusqu’à T${t.until} inclus</small>`}
  </div>
 </article>`;
}
function cancelControl(s,{a,t,kind}){
 const refund=t?E.techRefund(s,t):0;
 const label=`Annuler ${a?agentMissions[kind].name:TECH[kind].name}${refund?' · remboursement de '+credits(refund):''}`;
 return button(icon('close')+(refund?`<span>+${refund}</span>`:''),a?'cancel':'cancel-tech','support-release',`data-id="${esc(a?.id||t.id)}" title="${esc(label)}" aria-label="${esc(label)}" ${s.ended?'disabled':''}`);
}
function supportSlot(s,occupants,slot){
 const area=slot==='hq'?'hq':'satellite',title=slotName(slot),selected=slot===selectedSlot,occupant=occupants[0];
 const slotData=`data-id="${slot}" aria-pressed="${selected}"`;
 const selector=button(`${icon(slotIcon(area))} <span>${title}</span>`,'support-slot','console-slot-select',slotData);
 const empty=button(`${icon(slotIcon(area))}<span>Libre</span>`,'support-slot','support-empty',`${slotData} aria-label="Choisir ${title}"`);
 return `<article class="console-slot ${occupant?'occupied':'free'}${selected?' is-selected':''}${occupants.length>1?' has-legacy-supports':''}" data-tech-slot="${slot}" data-tech-area="${area}"${occupant?'':` data-tech-drop="${slot}"`}>
  <div class="console-slot-heading">${selector}${occupant?cancelControl(s,occupant):''}</div>
  <div class="module-socket">${occupant?occupants.map(item=>activeModule(s,item)).join(''):empty}</div>
  ${occupants.slice(1).map(item=>`<div class="support-legacy-cancel">${cancelControl(s,item)}</div>`).join('')}
 </article>`;
}
function supportTargetPicker(id,type,targets,preferred,disabled){
 if(!targets.length)return '';
 if(type==='country'){
  const selected=targets.find(t=>t.id===preferred)??targets[0];
  return `<fieldset class="support-country-picker"${disabled?' disabled':''}>
   <legend class="sr-only">Pays ciblé</legend>
   ${targets.map(t=>`<label class="support-country-option" title="${esc(t.label)}">
    <input class="sr-only" type="radio" name="support-country-${id}" data-tech-target="${id}" value="${esc(t.id)}" aria-label="${esc(t.label)}"${t===selected?' checked':''}>
    <span aria-hidden="true">${flag(t.id)}</span>
   </label>`).join('')}
  </fieldset>`;
 }
 return `<select class="support-target" data-native-select data-tech-target="${id}" aria-label="Suspect à suivre" ${disabled?'disabled':''}>
  ${targets.map(t=>`<option value="${esc(t.id)}"${t.id===preferred?' selected':''}>${esc(t.label)} · T${t.until}</option>`).join('')}
 </select>`;
}
function offerCard(s,id,area,slot){
 const d=TECH[id],targets=E.techTargets(s,id),faction=s.factions[s.player];
 const duration=durationLabel[id]||turns(d.duration),cost=credits(d.cost);
 const preferred=faction.tech.find(t=>t.type===id&&t.until>=s.turn)?.target??targetSelections.get(id);
 const error=s.ended?'Campagne terminée.':E.techCapacityError(s,id)
  ||(faction.budget<d.cost?'Crédits insuffisants.':'')
  ||(d.target&&!targets.length?(id==='filature'?'Aucun départ annoncé pour un suspect localisé.':'Aucun pays admissible.'):'');
 const picker=supportTargetPicker(id,d.target,targets,preferred,!!error);
 const location=slot===-1?'':` data-slot="${slot}"`;
 const statusId=`module-${id}-status`;
 const title=`${icon(d.icon)} <span>${esc(d.name)}</span>`;
 const heading=error?title:`<button type="button" class="support-activate-title" data-cmd="tech" data-id="${id}"${location} aria-label="${esc(`Activer ${d.name} · ${cost} · ${slotName(slot)}`)}">${title}</button>`;
 const status=error?`<span class="support-unavailable" id="${statusId}" title="${esc(error)}">${esc(error)}</span>`:'';
 return `<article class="module-card support-offer${error?' is-unavailable':''}" data-tech-drag="${id}" data-tech-area="${area}" style="--support-art:url('./assets/missions/${d.art}.webp')">
  <div class="support-offer-copy" data-rich-tooltip>
   <h4>${heading}</h4><p>${esc(d.effect)}</p>
   <template><div class="support-tooltip">
    <h3>${esc(d.name)}</h3>
    <ul><li>${esc(d.effect)}</li><li>${esc(offerNotes[id])}</li></ul>
    <p class="support-tooltip-meta"><span>${duration}</span><strong>${cost}</strong></p>
   </div></template>
  </div>
  ${picker}
  <div class="support-offer-footer"><div><small>${duration}</small><strong>${cost}</strong></div>${status}</div>
 </article>`;
}
function agentCard(id){
 const mission=agentMissions[id];
 return `<article class="module-card support-agent" style="--support-art:url('./assets/missions/${id}.webp')">
  <span class="support-agent-source">${icon('people')} Via la fiche de l’agent</span>
  <h4>${icon(mission.icon)} <span>${mission.name}</span></h4>
  <p>${mission.effect}</p><small>${icon('satellite')} ${mission.note}</small>
 </article>`;
}
function supportRow(s,area,slots,free,selected){
 const hq=area==='hq',title=hq?'Quartier général':'Satellites';
 const capacity=hq?(free?'Poste disponible':'Poste occupé'):`${free} / 2 satellites libres`;
 return `<section class="support-row support-${area}" aria-labelledby="support-${area}-title">
  <div class="support-places">
   <header class="support-row-heading">
    <h2 id="support-${area}-title">${icon(slotIcon(area))} ${title}</h2>
    <p class="support-capacity"><i></i>${capacity}</p>
   </header>
   <div class="console-slots">${slots}</div>
  </div>
  <div class="support-modules">
   <h3>Modules</h3>
  <div class="support-catalog">
    <div class="module-catalog"><div class="support-label">À activer</div>${catalogs[area].map(id=>offerCard(s,id,area,selected)).join('')}</div>
    ${hq?'':`<div class="support-agent-options"><div class="support-label">Missions d’agent</div>${agentCard('drone')}${agentCard('protect')}</div>`}
   </div>
  </div>
 </section>`;
}
export function technologyPanel(s){
 selectCampaign(s);
 const satellites=E.moduleSlots(s),headquarters=E.headquartersOccupants(s);
 const free=satellites.filter(slot=>!slot).length;
 const orbitalSlot=typeof selectedSlot==='number'&&!satellites[selectedSlot]?selectedSlot:satellites.indexOf(null);
 const scan=E.visibleLogs(s).find(l=>l.support==='balayage');
 return `<section class="campaign-panel technology-hub operation-console" aria-labelledby="moduleTitle">
  ${campaignHeading('moduleTitle','module','Modules d’opération')}
  ${scan?`<p class="support-report">${icon('radar')} <b>T${scan.turn}</b> · ${esc(scan.text)}</p>`:''}
  ${supportRow(s,'satellite',satellites.map((occupant,index)=>supportSlot(s,occupant?[occupant]:[],index)).join(''),free,orbitalSlot)}
  ${supportRow(s,'hq',supportSlot(s,headquarters,'hq'),!headquarters.length,'hq')}
 </section>`;
}

export function technologyCancellationMarkup(s,t){
 const affected=E.logisticsCancellationAgents(s,t),sameTurn=(t.activatedTurn??t.until-TECH[t.type].duration+1)===s.turn;
 const effects={
  relay:'Les prolongations de position accordées par ce relais seront retirées. Localiser une cible reste une action de 1 tour.',
  guard:'La protection de cette sentinelle sera retirée. Les autres sources de protection resteront actives.',
  ai:'Le bonus IA sera retiré des vérifications encore en cours, qui continueront sans ce bonus. La recherche non encore résolue est annulée.',
  filature:'Le satellite cessera de suivre ce départ.',
  balayage:'Le rapport de présence prévu en fin de tour sera annulé.',
  medical:'Les soins accélérés déjà planifiés reprendront leur durée de deux tours.',
  liaison:'L’ordre de mandat depuis le QG sera annulé. Un éventuel renfort planifié sera remboursé.'
 };
 const effect=t.type==='logistics'?`${affected.length?`<p>La désactivation annulera le voyage accéléré de ${affected.length} agent(s) :</p><ul class="cancel-travel-list">${affected.map(a=>`<li><strong>${esc(a.name)}</strong> · ${esc(COUNTRY[a.task.origin].name)} → ${esc(COUNTRY[a.task.target].name)}</li>`).join('')}</ul><p>Ces agents resteront dans leur pays de départ et seront disponibles pour un nouvel ordre.</p>`:'<p>Aucun voyage planifié ne dépend de ce module.</p>'}<p>Les nouveaux voyages ne recevront plus le bonus. Un voyage accéléré encore en cours retrouve sa durée normale.</p>`:`<p>${effects[t.type]}</p>`;
 return `<div class="simple-modal"><span class="eyebrow">ANNULER LE MODULE</span><h2>Arrêter ${esc(TECH[t.type].name)} ?</h2>${effect}<p><b>${E.techRefund(s,t)} crédit(s) seront remboursés.</b> ${sameTurn?'Annulation le tour d’activation.':'Le tour d’activation est passé.'}</p>${supportReleaseMarkup(E.isHeadquartersSupport(t.type)?'hq':'satellite')}<div class="suspect-actions">${button('Conserver le module','close')}${button(affected.length?'Confirmer et annuler les voyages':'Arrêter le module','confirm-cancel-tech','primary','data-id="'+esc(t.id)+'"')}</div></div>`;
}
