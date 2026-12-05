import {formatText,translateText} from './localization.js?v=252';
import {selectOperationMap,travelTurns} from './operation-map.js?v=252';
import {hasRegionalRules,operationRegion} from './operation-regions.js?v=252';
import {COUNTRY,DISPLAY_ROSTER,TALENTS,regionalAgentProfile} from './data.js?v=252';
import {draftCountry,draftRoundOrder} from './game-setup.js?v=252';
import {brand,button,flag,esc,icon,nationalityFlags,portrait,regionalBonusLabels,talentIcon,talentTooltip,sortedTalents,talentBadge,territoryBadge} from './ui.js?v=252';
import {recruitCard,recruitControls,recruitGrid,recruitStats,visibleRecruits} from './recruit-selection.js?v=252';
import {teamBalanceMarkup} from './team-balance.js?v=252';

const roster=new Map(DISPLAY_ROSTER.map(agent=>[agent.id,agent]));

export function operationMapMarkup(ids,hq=null,regionRules){
 if(!ids?.length)return '';
 const withEta=!!COUNTRY[hq]?.power;
 const routes=ids.map(id=>({id,turns:withEta?travelTurns(hq,id,{operationCountries:ids}):0}));
 routes.sort((a,b)=>a.turns-b.turns);
 return `<section class="operation-map-brief panel" aria-label="Pays d’opération"><ul>${routes.map(({id,turns})=>{
  const region=hasRegionalRules(regionRules)?operationRegion(id,regionRules):null;
  if(!region)return `<li>${flag(id)} ${esc(COUNTRY[id].name)}${turns?` · ${turns} tour${turns===1?'':'s'}`:''}</li>`;
  return `<li class="operation-region-brief-entry">${flag(id)} <span><strong>${esc(COUNTRY[id].name)}</strong>${territoryBadge(region)}</span>${turns?`<span class="operation-region-eta">${turns===1?'Liaison rapide · 1 tour':'2 tours'}</span>`:''}</li>`;
 }).join('')}</ul></section>`;
}

export function orderedTeamMarkup(ids,{multi=false,editable=true,regionRules,operationCountries}={}){
 const prefix=multi?'mp-draft':'solo-draft';
 const cards=ids.map((id,i)=>{
  const a=regionalAgentProfile(roster.get(id),regionRules),chief=i===0;
  const controls=[
   ['chief',icon('crown'),`Désigner ${a.name} chef`,chief],
   ['before','↑',`Avancer ${a.name}`,chief],
   ['after','↓',`Reculer ${a.name}`,i===ids.length-1],
  ].map(([cmd,glyph,label,atLimit])=>button(glyph,`${prefix}-${cmd}`,'small',`data-id="${id}" aria-label="${esc(label)}" title="${esc(label)}" ${!editable||atLimit?'disabled':''}`));
  return `<article class="draft-team-agent${chief?' is-chief':''}">
   <header class="draft-agent-identity">${portrait(a)}<div>
    <div class="draft-agent-name"><h3>${esc(a.name)}</h3>${chief?`<span class="draft-leader">${icon('crown')} <span>Chef</span></span>`:''}</div>
    <div class="draft-agent-role"><span>${esc(a.role)}</span>${nationalityFlags(a)}</div>
    ${regionalBonusLabels(a,operationCountries)}
   </div></header>
   ${recruitStats(a,{showScale:true})}
   <div class="draft-agent-talents">${sortedTalents(a).map(talentBadge).join('')}</div>
   <div class="draft-order-actions">${controls.join('')}</div>
  </article>`;
 });
 return `<div class="draft-team-order" role="group" aria-label="Ordre de votre équipe">${cards.join('')}</div>`;
}

export function draftCandidate(d,country,id){return d&&country&&draftCountry(d)===country&&!d.picks.some(p=>p.id===id)?roster.get(id)||null:null;}

function draftTeamRoster(picked,country,preview,confirm){
 const slots=Array.from({length:4},(_,i)=>{
  const a=picked[i]||(i===picked.length?preview:null);
  if(!a)return `<li class="draft-summary-agent empty">${icon('plus')} <small>À choisir</small></li>`;
  const pending=a===preview;
  return `<li class="draft-summary-agent${pending?' is-preview':''}">${portrait(a)}<div><strong>${esc(a.name)}</strong><small>${pending?'À confirmer':esc(a.role)}</small></div></li>`;
 });
 return `<section class="draft-summary-roster"><header><h2>Votre équipe · ${esc(COUNTRY[country].name)}</h2><p class="draft-summary-count" role="status">${picked.length} / 4 agents repêchés</p></header><ul class="draft-summary-agents">${slots.join('')}</ul>${confirm}</section>`;
}

export function draftTeamSummary(ids,country,{previewId=null,multi=false,canConfirm=true}={}){
 const counts=new Map();
 const picked=ids.map(id=>roster.get(id)).filter(Boolean);
 const preview=ids.includes(previewId)?null:roster.get(previewId);
 const profiles=preview?[...picked,preview]:picked;
 for(const {talents} of profiles)for(const id of talents)counts.set(id,(counts.get(id)||0)+1);
 const talents=sortedTalents({talents:[...counts.keys()]});
 const talentChips=talents.map(id=>`<span data-rich-tooltip data-talent="${id}">${talentIcon(id)} <span>${esc(TALENTS[id][0])}</span>${counts.get(id)>1?` <b>×${counts.get(id)}</b>`:''}${talentTooltip(id)}</span>`);
 const confirm=preview?`<div class="draft-confirm-candidate">${button(icon('check')+' Confirmer l’agent',multi?'mp-draft-confirm':'solo-draft-confirm','primary wide',`data-id="${preview.id}" ${canConfirm?'':'disabled'}`)}</div>`:'';
 return `<aside class="draft-summary panel" aria-label="Composition et valeurs de votre équipe">${draftTeamRoster(picked,country,preview,confirm)}${teamBalanceMarkup(ids,preview?.id)}<section class="draft-summary-talents"><h3>${preview?'Talents avec cet agent':'Talents repêchés'} · ${counts.size}</h3>${talentChips.length?`<div class="talents">${talentChips.join('')}</div>`:'<p>Aucun talent pour le moment.</p>'}</section></aside>`;
}

function draftCountries(d,country,current,agents,preview,pickIndex){
 const panels=draftRoundOrder(d,pickIndex).map(c=>{
  const own=c===country,picks=own&&!current?agents:d.teams[c];
  const slots=Array.from({length:4},(_,i)=>{
   const a=roster.get(picks[i])||(own&&i===picks.length?preview:null);
   if(!a)return `<li class="draft-country-slot empty">${icon('plus')} <small>À choisir</small></li>`;
   const pending=a===preview;
   return `<li class="draft-country-slot${pending?' draft-country-preview':''}">${portrait(a)}<div><strong>${esc(a.name)}</strong>${pending?'<small>À confirmer</small>':''}</div></li>`;
  });
  return `<article class="panel draft-country${c===current?' current':''}${own?' own':''}"${c===current?' aria-current="true"':''}>
   <header>${flag(c)}<div><strong>${esc(COUNTRY[c].name)}</strong><small>${d.humans.includes(c)?'Joueur':'PNJ'}${own?' · Vous':''}</small></div></header>
   <ul>${slots.join('')}</ul>
  </article>`;
 });
 return `<section class="draft-countries" aria-label="Pays participants">${panels.join('')}</section>`;
}

function draftFinalTeam(d,country,agents,operationCountries,{multi,confirmed,editable}){
 if(!country)return '<p class="notice">Les joueurs choisissent leur chef et confirment leur équipe.</p>';
 return `<div class="draft-final-team"><section class="draft-lineup panel">
  <h2>Confirmer votre équipe</h2>
  <div class="draft-coordination">${icon('crown')}<div><strong>Coordination +5</strong><p>Améliore les chances de réussite des coéquipiers dans le même pays si le chef est vivant, libre et hors transit.</p></div></div>
  ${orderedTeamMarkup(agents,{multi,editable,regionRules:d.regionRules,operationCountries})}
  <div class="draft-lineup-actions">${button(confirmed?'Équipe confirmée ✓':'Confirmer mon équipe',multi?'mp-team':'solo-confirm-team','primary',confirmed||!editable?'disabled':'')}${!multi?button('Lancer l’opération','start','primary',!confirmed?'disabled':''):''}</div>
 </section>${draftTeamSummary(agents,country)}</div>`;
}

function draftPickNotice(pick,number,total){
 const agent=roster.get(pick.id);
 return `<aside class="draft-pick-notice" role="status" aria-atomic="true">
  <div aria-hidden="true">${portrait(agent)}</div>
  <div class="draft-pick-copy"><small>${esc(formatText('Choix {0} sur {1}',number,total))}</small>
   <strong translate="no">${esc(agent.name)}</strong>
   <span><span aria-hidden="true">${flag(pick.country)}</span> ${esc(translateText(COUNTRY[pick.country].name))}</span>
  </div></aside>`;
}

export function draftScreen(d,country,{multi=false,header='',agents=d.teams[country]||[],confirmed=false,editable=true,controls='',candidate=null,announcement=null}={}){
 const mode=multi?'multi':'solo',current=announcement?.country??draftCountry(d),finished=!current,canPick=!announcement&&editable&&current===country,owners=new Map(d.picks.map(p=>[p.id,p.country])),preview=canPick?draftCandidate(d,country,candidate):null;
 const operationMap=d.operationCountries??(d.seed!==undefined?selectOperationMap(d.countries,d.seed,d.mode,d.regionRules):null);
 const status=finished?'Repêchage terminé · choisissez votre chef':formatText(announcement?'Choix confirmé · {0}':'Choix en cours · {0}',translateText(COUNTRY[current].name));
 const countries=draftCountries(d,country,current,agents,preview,announcement?d.picks.length-1:d.picks.length);
 let content;
 if(finished)content=draftFinalTeam(d,country,agents,operationMap,{multi,confirmed,editable});
 else{
  const picks=d.teams[country]||[],selected=preview?[...picks,preview.id]:picks;
  const cards=visibleRecruits(mode,owners).map(a=>{
   const owner=owners.get(a.id);
   const card=recruitCard(a,selected,mode,{cmd:multi?'mp-draft-preview':'solo-draft-preview',preview:true,disabled:!canPick||!!owner,regionRules:d.regionRules,operationCountries:operationMap});
   return `<div class="draft-candidate${owner?' taken':''}">${card}${owner?`<span class="draft-owner">${flag(owner)} ${esc(COUNTRY[owner].name)}</span>`:''}</div>`;
  });
  content=`<div class="draft-selection">${country?draftTeamSummary(picks,country,{previewId:preview?.id,multi,canConfirm:canPick}):''}<div class="draft-catalog">${recruitControls(mode,{draft:true})}${recruitGrid(cards)}</div></div>`;
 }
 return `<div class="setup-shell draft-shell"><header>${brand()}<div class="classified"><span class="classified-access">${d.mode==='cooperative'?'MODE COOPÉRATIF':'MODE AVANCÉ'}</span></div></header><main class="setup-main">${header}<div class="draft-heading"><div><span class="eyebrow">REPÊCHAGE EN SERPENTIN · ${d.picks.length}/${d.countries.length*4} AGENTS</span><h1>${status}</h1></div>${controls}</div>${countries}${operationMapMarkup(operationMap,country,d.regionRules)}${content}</main>${announcement?draftPickNotice(announcement,d.picks.length,d.countries.length*4):''}</div>`;
}
