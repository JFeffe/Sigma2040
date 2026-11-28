import {DISPLAY_ROSTER,STAT_NAMES,TALENTS,ACTIONS,regionalAgentProfile} from './data.js?v=249';
import {esc,icon,nationalityFlags,talentBadge,talentDescription,talentIcon,portrait,sortedTalents,regionalBonusLabels} from './ui.js?v=249';
import {fullBody} from './visuals.js?v=249';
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
export function statHelp(index){return `${STAT_NAMES[index]} :\n${statActions(index).map(n=>'• '+n).join('\n')}`;}
export function recruitPortrait(a){return fullBody(a);}
export function recruitProfile(a,activeCountries){return `<div class="recruit-body">${recruitPortrait(a)}</div><div class="recruit-info"><div class="recruit-name"><h3>${esc(a.name)}</h3><div class="recruit-role"><span>${esc(a.role)}</span>${nationalityFlags(a)}</div>${regionalBonusLabels(a,activeCountries)}</div><div class="recruit-stat-tiles">${a.stats.map((n,i)=>`<span class="recruit-stat stat-${i}" data-rich-tooltip><span class="recruit-stat-label">${icon(['scan','target','shield'][i])}<span>${STAT_NAMES[i]}</span></span><strong>${n}</strong><template><strong>${STAT_NAMES[i]}</strong><ul>${statActions(i).map(name=>`<li>${esc(name)}</li>`).join('')}</ul>${i===2?'<p>Départage les arrestations simultanées à chances égales sur une même cible.</p>':''}</template></span>`).join('')}</div><div class="recruit-talent-grid">${sortedTalents(a).map(talentBadge).join('')}</div></div>`;}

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
 return `<div class="selected-recruits" aria-label="Votre unité, premier emplacement réservé au chef">${recruitSlots(ids,mode).map((id,i)=>{const a=DISPLAY_ROSTER.find(a=>a.id===id);return `<div class="selected-recruit-slot ${a?'occupied':''}" aria-label="${a?esc(a.name):'Emplacement libre'}${i===0?' · Chef':''}">${a?portrait(a)+`<button class="recruit-remove" data-cmd="${mode==='multi'?'mp-select':'select-recruit'}" data-id="${a.id}" aria-label="Retirer ${esc(a.name)} de l’unité" title="Retirer ${esc(a.name)}">${icon('close')}</button>`:''}${i===0?`<span class="recruit-chief" title="Chef · Coordination : +5 aux coéquipiers dans le même pays" aria-label="Chef · Coordination : +5 aux coéquipiers dans le même pays">${icon('crown')}</span>`:''}</div>`;}).join('')}</div>`;
}
export function recruitCard(a,ids,mode='solo',options={}){
 a=regionalAgentProfile(a,options.regionRules);
 const selected=ids.includes(a.id),cmd=options.cmd||(mode==='multi'?'mp-select':'select-recruit');
 const label=options.preview?'Prévisualiser':selected?'Désélectionner':'Sélectionner';
 return `<article class="recruit-card ${selected?'selected':''}" data-recruit-id="${a.id}" data-recruit-mode="${mode}"><div class="recruit-front">
  <button type="button" class="recruit-select" ${options.disabled?'disabled':''} data-cmd="${cmd}" data-id="${a.id}" aria-label="${label} ${esc(a.name)}" aria-pressed="${selected}">${recruitProfile(a,options.operationCountries||undefined)}</button>
  <button type="button" class="recruit-details" data-cmd="recruit-details" data-id="${a.id}" aria-label="Dossier de ${esc(a.name)}">${icon('help')}</button>
 </div></article>`;
}

export function recruitDetails(id,regionRules){const original=DISPLAY_ROSTER.find(a=>a.id===id);if(!original)return '';const a=regionalAgentProfile(original,regionRules);return `<article class="recruit-dossier"><div class="recruit-dossier-art">${recruitPortrait(a)}</div><div class="recruit-dossier-info"><header><h2>${esc(a.name)}</h2><p>${esc(a.role)} ${nationalityFlags(a)}</p>${regionalBonusLabels(a)}</header><div class="recruit-dossier-stats">${a.stats.map((n,i)=>`<div>${icon(['scan','target','shield'][i])}<span>${STAT_NAMES[i]}</span><strong>${n}</strong></div>`).join('')}</div><section><h3>Talents</h3>${sortedTalents(a).map(t=>`<div class="recruit-dossier-talent">${talentIcon(t)}<div><strong>${esc(TALENTS[t][0])}</strong>${talentDescription(t)}</div></div>`).join('')}</section><section class="recruit-dossier-lore"><h3>Parcours</h3><p>${esc(a.bio)}</p></section></div></article>`;}
