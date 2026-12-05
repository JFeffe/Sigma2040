import {DISPLAY_ROSTER,STAT_NAMES,TALENTS,ACTIONS,regionalAgentProfile} from './data.js?v=251';
import {esc,icon,nationalityFlags,talentBadge,talentDescription,talentIcon,portrait,sortedTalents,regionalBonusLabels} from './ui.js?v=251';
import {fullBody} from './visuals.js?v=251';
const maxTalents=3;
const talentOptions=Object.keys(TALENTS).filter(id=>id!=='chef');
const defaultFilters=()=>({sort:'default',talents:new Set(),availableOnly:false});
const slots={solo:[null,null,null,null],multi:[null,null,null,null]};
const filters={solo:defaultFilters(),multi:defaultFilters()};
export function resetRecruitFilters(mode='solo'){filters[mode]=defaultFilters();slots[mode]=[null,null,null,null];}
export function setRecruitFilter(mode,key,value){
 const filter=filters[mode];
 if(!filter)return;
 if(key==='availableOnly')filter.availableOnly=value===true;
 if(key==='sort'&&['default','0','1','2'].includes(value))filter.sort=value;
 if(key!=='talent')return;
 if(value===''){filter.talents.clear();return;}
 if(!talentOptions.includes(value))return;
 if(filter.talents.has(value))filter.talents.delete(value);
 else if(filter.talents.size<maxTalents)filter.talents.add(value);
}
export function visibleRecruits(mode='solo',unavailable=null){
 const {sort,talents,availableOnly}=filters[mode];
 const required=[...talents];
 const list=DISPLAY_ROSTER.filter(a=>required.every(t=>a.talents.includes(t))&&(!availableOnly||!unavailable?.has(a.id)));
 return sort==='default'?list:list.sort((a,b)=>b.stats[Number(sort)]-a.stats[Number(sort)]);
}
export function recruitControls(mode='solo',{draft=false}={}){
 const {sort,talents,availableOnly}=filters[mode];
 const talentButton=`data-cmd="recruit-talent" data-recruit-mode="${mode}"`;
 return `<section class="recruit-controls" aria-label="Tri et filtres des agents">
  <div class="recruit-filter-toolbar">
   <label class="recruit-sort-control"><span>Classer par</span><select id="recruit-sort" class="menu-select" data-recruit-filter="sort" data-recruit-mode="${mode}">${[['default','Défaut'],['0','Analyse'],['1','Habileté'],['2','Sang-froid']].map(([value,label])=>`<option value="${value}" ${sort===value?'selected':''}>${label}</option>`).join('')}</select></label>
   ${draft?`<label class="draft-available-filter"><input type="checkbox" id="recruit-available" data-recruit-filter="availableOnly" data-recruit-mode="${mode}" ${availableOnly?'checked':''}> Agents disponibles uniquement</label>`:''}
  </div>
  <div class="recruit-talent-filter" role="group" aria-label="Talents" aria-describedby="recruit-talent-hint">
   <div class="recruit-filter-heading">
    <strong>Talents</strong><span class="recruit-filter-count" role="status">${talents.size} / ${maxTalents}</span>
    <button type="button" class="recruit-filter-clear" ${talentButton} data-id="" aria-label="Effacer les talents sélectionnés"><span aria-hidden="true">−</span> <span>Effacer</span></button>
   </div>
   <p id="recruit-talent-hint">Tous les talents sélectionnés sont requis.</p>
   <div class="recruit-talent-options">
    ${sortedTalents({talents:talentOptions}).map(id=>`<button type="button" class="btn small" ${talentButton} data-id="${id}" aria-pressed="${talents.has(id)}" ${talents.size===maxTalents&&!talents.has(id)?'disabled':''}>${talentIcon(id)}<span>${esc(TALENTS[id][0])}</span></button>`).join('')}
   </div>
  </div>
 </section>`;
}
export function recruitGrid(cards){
 return `<div class="recruit-grid">${cards.join('')||'<p class="notice recruit-empty" role="status">Aucun agent ne correspond aux filtres.</p>'}</div>`;
}
export function statActions(index){return Object.values(ACTIONS).filter(a=>!a.disabled&&!a.safe&&a.stat===index).map(a=>a.name);}
const statIcons=['scan','target','shield'];
function statTooltip(index){
 const actions=statActions(index).map(name=>`<li>${esc(name)}</li>`).join('');
 return `<template><strong class="stat-tooltip-title">${icon(statIcons[index])} <span>${STAT_NAMES[index]}</span></strong><ul class="stat-tooltip-actions">${actions}</ul>${index===2?'<p>Départage les arrestations simultanées à chances égales sur une même cible.</p>':''}</template>`;
}
export function recruitStats(a,{showScale=false}={}){
 return `<div class="recruit-stat-tiles">${a.stats.map((value,index)=>`<span class="recruit-stat stat-${index}" data-rich-tooltip><span class="recruit-stat-label">${icon(statIcons[index])}<span>${STAT_NAMES[index]}</span></span><strong>${value}${showScale?'<small>/10</small>':''}</strong>${statTooltip(index)}</span>`).join('')}</div>`;
}
export function recruitPortrait(a){return fullBody(a);}
export function recruitProfile(a,activeCountries){return `<div class="recruit-body">${recruitPortrait(a)}</div><div class="recruit-info"><div class="recruit-name"><h3>${esc(a.name)}</h3><div class="recruit-role"><span>${esc(a.role)}</span>${nationalityFlags(a)}</div>${regionalBonusLabels(a,activeCountries)}</div>${recruitStats(a)}<div class="recruit-talent-grid">${sortedTalents(a).map(talentBadge).join('')}</div></div>`;}

export function recruitSlots(ids,mode='solo'){
 const next=slots[mode].map(id=>ids.includes(id)?id:null);
 for(const id of ids)if(!next.includes(id)){const i=next.indexOf(null);if(i>=0)next[i]=id;}
 slots[mode]=next;return [...next];
}
export function toggleRecruitSelection(ids,id,mode='solo'){
 const next=recruitSlots(ids,mode);
 if(next.includes(id))next[next.indexOf(id)]=null;
 else if(next.includes(null))next[next.indexOf(null)]=id;
 slots[mode]=next;return next.filter(Boolean);
}
export function selectedRecruitSlots(ids,mode='solo'){
 const command=mode==='multi'?'mp-select':'select-recruit';
 const slots=recruitSlots(ids,mode).map((id,i)=>{
  const agent=DISPLAY_ROSTER.find(a=>a.id===id);
  const leader=i===0?`<span class="recruit-chief" title="Chef · Coordination : +5 aux coéquipiers dans le même pays">${icon('crown')} <span>Chef</span></span>`:'';
  if(!agent)return `<li class="selected-recruit-slot empty"><span class="selected-recruit-placeholder">${icon('plus')}</span><div><small>À choisir</small>${leader}</div></li>`;
  return `<li class="selected-recruit-slot occupied">${portrait(agent)}<div class="selected-recruit-name"><strong>${esc(agent.name)}</strong>${leader}</div><button type="button" class="recruit-remove" data-cmd="${command}" data-id="${agent.id}" aria-label="Retirer ${esc(agent.name)} de l’unité" title="Retirer ${esc(agent.name)}">${icon('close')}</button></li>`;
 });
 return `<ul class="selected-recruits" aria-label="Votre unité, premier emplacement réservé au chef">${slots.join('')}</ul>`;
}
export function recruitCard(a,ids,mode='solo',options={}){
 a=regionalAgentProfile(a,options.regionRules);
 const selected=ids.includes(a.id),cmd=options.cmd||(mode==='multi'?'mp-select':'select-recruit');
 const label=options.preview?'Prévisualiser':selected?'Désélectionner':'Sélectionner';
 return `<article class="recruit-card ${selected?'selected':''}" data-recruit-id="${a.id}" data-recruit-mode="${mode}"><div class="recruit-front">
  <button type="button" class="recruit-select" ${options.disabled?'disabled':''} data-cmd="${cmd}" data-id="${a.id}" aria-label="${label} ${esc(a.name)}" aria-pressed="${selected}"></button>
  <div class="recruit-profile">${recruitProfile(a,options.operationCountries||undefined)}</div>
  <button type="button" class="recruit-details" data-cmd="recruit-details" data-id="${a.id}" aria-label="Dossier de ${esc(a.name)}">${icon('help')}</button>
 </div></article>`;
}

export function recruitDetails(id,regionRules){const original=DISPLAY_ROSTER.find(a=>a.id===id);if(!original)return '';const a=regionalAgentProfile(original,regionRules);return `<article class="recruit-dossier"><div class="recruit-dossier-art">${recruitPortrait(a)}</div><div class="recruit-dossier-info"><header><h2>${esc(a.name)}</h2><p>${esc(a.role)} ${nationalityFlags(a)}</p>${regionalBonusLabels(a)}</header>${recruitStats(a)}<section><h3>Talents</h3>${sortedTalents(a).map(t=>`<div class="recruit-dossier-talent">${talentIcon(t)}<div><strong>${esc(TALENTS[t][0])}</strong>${talentDescription(t)}</div></div>`).join('')}</section><section class="recruit-dossier-lore"><h3>Parcours</h3><p>${esc(a.bio)}</p></section></div></article>`;}
