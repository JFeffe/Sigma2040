import {formatText,gameLanguage,translateText} from './localization.js?v=252';
import {STAT_NAMES,TALENTS,TALENT_ACTIONS,PLAN_B_BONUS,COUNTRY,agentOriginIds,ACTIONS,WEAPON_ACTIONS,WEAPON_BONUS} from './data.js?v=252';
import {hasRegionalRules,operationRegion} from './operation-regions.js?v=252';
import {BUILD_VERSION} from './build-version.js?v=252';
import {compactBrandMarkup} from './menu-title.js?v=252';
import {RESEARCH_ICON_PATH,strokeIcon} from './game-icon.js?v=252';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={rotate:'M20 7a8 8 0 0 0-14-2L3 8M3 3v5h5M4 17a8 8 0 0 0 14 2l3-3M21 21v-5h-5',crown:'M3 6l5 4 4-7 4 7 5-4-2 13H5ZM5 22h14',settings:'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6',bolt:'m13 2-9 12h7l-1 8 10-13h-7l1-7',expand:'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5',world:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-4',file:'M14 2H5v20h14V7ZM14 2v6h5M8 12h8M8 16h6',target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v4M12 18v4M2 12h4M18 12h4',seal:'m12 2 3 3 4 1 1 4 2 3-3 3-1 4-4 1-3-2-4-1-1-4-2-3 3-3 1-4ZM8 12l3 3 5-6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2',arrow:'M5 12h14M13 6l6 6-6 6',plane:'m22 2-7 20-4-9L2 9 22 2ZM11 13 22 2',ghost:'M5 21V9a7 7 0 0 1 14 0v12l-4-3-3 3-3-3-4 3ZM9 9v2M15 9v2',scan:'M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5M6 12h12M12 7v10',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',terminal:'M3 4h18v16H3ZM6 8l4 4-4 4M12 16h5',cuffs:'M10 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM22 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM10 14l4-4',moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',plus:'M12 4v16M4 12h16',shield:'m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6ZM8 12l3 3 5-6',radar:'M21 12a9 9 0 1 1-9-9M12 12 21 3M16 12a4 4 0 1 1-4-4',case:'M3 7h18v14H3ZM8 7V3h8v4M3 12h18M10 12v3h4v-3',lock:'M5 10h14v11H5ZM8 10V6a4 4 0 0 1 8 0v4M12 14v3',unlock:'M5 10h14v11H5ZM8 10V6a4 4 0 0 1 8 0M12 14v3',drone:'M8 8h8v8H8ZM8 8 4 4M16 8l4-4M8 16l-4 4M16 16l4 4M1 4h6M17 4h6M1 20h6M17 20h6',check:'M4 12l5 5L20 6',close:'m6 6 12 12M6 18 18 6',help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4 3l-1 2M12 17v.2',chevron:'m8 4 8 8-8 8',save:'M4 3h14l3 3v15H3V3ZM7 3v6h10V3M7 21v-8h10v8',logout:'M9 3H3v18h6M10 12h12M17 7l5 5-5 5'};
// Shared symbols for the three game concepts, wherever they are displayed.
paths.research=RESEARCH_ICON_PATH;
paths.module='M6 6h12v12H6ZM9 9h6v6H9ZM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4';
paths.satellite='M9 8h6v8H9ZM2 9.5h5v5H2ZM17 9.5h5v5h-5ZM7 12h2m6 0h2';
paths.pin='M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0ZM14 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z';
paths.orbit='M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM5.1 11.3c-2.3 2.1-3.1 3.7-2.5 4.8 1.1 2 6.2 1.2 11.3-1.8s8.6-6.6 7.5-8.6c-.6-1.1-2.4-1.2-5.1-.5';
paths.boost='M7 21V3M3 7l4-4 4 4M17 21V3M13 7l4-4 4 4';
paths.pistol='M3 5.5H21V11H11.5L8 19H3l3-8H3ZM9.8 15H14l2-4M7 5.5V8M17 5.5V8';
paths.building='M4 21h16M6 21V4h12v17M10 21v-4h4v4M9 8h1m4 0h1M9 12h1m4 0h1';
paths.regions='m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15M15 6v15';
paths.layers='m12 2 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5';
export function icon(id){return strokeIcon(paths[id]||paths.target);}
export function foreignAgentsIcon(){
 const people=`<path d="${paths.people}" transform="translate(0 6) scale(.8)"/>`;
 return `<svg class="icon foreign-agent-icon" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <defs><mask id="foreign-agents-globe-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="26" height="26">
   <rect width="26" height="26" fill="white" stroke="none"/>
   <g fill="black" stroke="black" stroke-width="4.5">${people}</g>
  </mask></defs>
  <g mask="url(#foreign-agents-globe-mask)" opacity=".65"><path d="${paths.world}" transform="translate(8 .5) scale(.75)"/></g>
  ${people}
 </svg>`;
}
export function weaponStatus(armed,{focusable=false}={}){
 const label=armed?'Avec arme':'Sans arme';
 const details=armed?`<template><strong class="talent-tooltip-title">${icon('pistol')} <span>${label}</span></strong>
  <p class="talent-help-lead">${formatText('+{0} % de chances de réussite',WEAPON_BONUS)}</p>
  <ul>${WEAPON_ACTIONS.map(id=>`<li>${esc(ACTIONS[id].name)}</li>`).join('')}</ul></template>`:'';
 return `<span class="weapon-status ${armed?'is-armed':'is-unarmed'}" role="img" aria-label="${label}" title="${label}"${armed?' data-rich-tooltip':''}${focusable?' tabindex="0"':''}>${icon('pistol')}${details}</span>`;
}
export function levelBars(level){
 const bars=Array.from({length:5},(_,i)=>`<rect x="${i*4}" y="${10-i*2}" width="2" height="${4+i*2}" rx=".5" opacity="${i<=level?1:.25}"/>`).join('');
 return `<svg class="icon level-bars" viewBox="0 0 18 14" aria-hidden="true">${bars}</svg>`;
}
export function button(text,cmd,cls='',extra=''){return `<button class="btn ${cls}" data-cmd="${cmd}" ${extra}>${text}</button>`;}
export function flag(id){
 const name=esc(COUNTRY[id]?.name??id);
 return `<span class="country-code" data-country-tooltip="${name}"><img src="./assets/flags/${id.toLowerCase()}.svg" alt="${name}" width="39" height="29"></span>`;
}
export function countryOption(id,label,{selected=false,disabled=false,localize=true}={}){
 const parts=label.split(' · ').map(part=>localize?translateText(part):part);
 const [name,...details]=parts,detail=details.join(' · ');
 return `<option value="${esc(id)}" ${selected?'selected':''} ${disabled?'disabled':''} translate="no" data-choice-name="${esc(name)}" data-choice-detail="${esc(detail)}"><span class="country-option-flag" aria-hidden="true">${flag(id)}</span><span class="country-option-name">${esc(name)}</span></option>`;
}
export function countrySelect(options,attributes=''){
 return `<select ${attributes} class="country-select"><button type="button"><selectedcontent></selectedcontent></button>${options}</select>`;
}
export function originNationalities(a){return agentOriginIds(a).filter(id=>COUNTRY[id]);}
function originTerritory(id,rules){
 return (hasRegionalRules(rules)&&operationRegion(id,rules))||COUNTRY[id];
}
export function nationalityFlags(a){
 const origins=originNationalities(a);
 if(!origins.length)return '';
 const flags=[],rows=[],names=[];
 for(const id of origins){
  const name=translateText(COUNTRY[id].name);
  const destination=translateText(originTerritory(id,a.regionRules).name);
  names.push(name);
  flags.push(`<img src="./assets/flags/${id.toLowerCase()}.svg" alt="" width="26" height="19">`);
  rows.push(`<div>${esc(formatText('{0} : +5% dans la zone {1}',name,destination))}</div>`);
 }
 const label=formatText(origins.length===1?'Nationalité : {0}':'Nationalités : {0}',names.join(', '));
 return `<span class="origin-nationalities" role="img" aria-label="${esc(label)}" data-rich-tooltip>${flags.join('')}<template><div class="origin-bonus-tooltip">${rows.join('')}</div></template></span>`;
}
export function nationalities(a){return nationalityFlags(a);}
export function territoryBadge({name,color='#efb4c1'},{bonusTitle='',inactive=false}={}){
 const classes=`territory-badge${inactive?' is-inactive':''}`;
 const title=bonusTitle?` title="${esc(translateText(bonusTitle))}"`:'';
 return `<small class="${classes}"${title} style="--region-color:${color}">${bonusTitle?'<b>+5%</b> ':''}<span>${esc(translateText(name))}</span></small>`;
}
export function regionalBonusLabels(a,activeCountries){
 const territories=new Set(originNationalities(a).map(id=>originTerritory(id,a.regionRules)));
 if(!territories.size)return '';
 const labels=[];
 for(const territory of territories){
  const countries=territory.countries??[territory.id];
  const inactive=!territory.power&&Array.isArray(activeCountries)&&!countries.some(id=>activeCountries.includes(id));
  const title=territory.countries?(inactive?'Région hors campagne':'Bonus régional'):(inactive?'Pays hors campagne':'Bonus local');
  labels.push(territoryBadge(territory,{bonusTitle:title,inactive}));
 }
 return `<span class="agent-regional-bonuses" role="group" aria-label="${esc(translateText('Bonus d’origine'))}">${labels.join('')}</span>`;
}
const portraitFiles={
 p0:'iris-portrait-transparent.webp',p12:'bishop-portrait-transparent.webp',p13:'amber-portrait-transparent.webp',p14:'lei-portrait-transparent.webp',
 p15:'apero-portrait-transparent.webp',p16:'mira-portrait-transparent.webp',p17:'midnight-portrait-transparent.webp',p18:'mercer-portrait-transparent.webp',
 p19:'marlowe-portrait-transparent.webp',p20:'nox-portrait-transparent.webp',p21:'adler-portrait-transparent.webp',p22:'dante-portrait-transparent.webp',
 p23:'selin-portrait-transparent.webp',p24:'rocket-portrait-transparent.webp',p25:'alba-portrait-transparent.webp',p26:'raven-portrait-transparent.webp',
 p27:'link-portrait.webp',p28:'viktor-portrait.webp',p29:'monroe-portrait.webp',p30:'tara-portrait.webp'
};
export const portraitAsset=a=>{const file=portraitFiles[a.templateId||a.id];return file?`./assets/${file}?v=${BUILD_VERSION}`:null;};
export const portraitThumbnailAsset=a=>{const file=portraitFiles[a.templateId||a.id];return file?`./assets/portrait-thumbs/${file}?v=${BUILD_VERSION}`:null;};
export const portraitBackgroundAsset=a=>portraitFiles[a.templateId||a.id]?`./assets/agent-portrait-background.webp?v=${BUILD_VERSION}`:null;
export function portraitSvg(a,width,height){const asset=portraitThumbnailAsset(a),background=portraitBackgroundAsset(a),n=a.portrait??0;return asset?`${background?`<image href="${background}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice"/>`:''}<image href="${asset}" width="${width}" height="${height}" preserveAspectRatio="xMidYMin slice"/>`:`<svg width="${width}" height="${height}" viewBox="${n%3*362} ${Math.floor(n/3)*362} 362 362" preserveAspectRatio="xMidYMid slice"><image href="./assets/agents.png?v=252" width="1086" height="1448"/></svg>`;}
export function portrait(a,cls=''){const asset=portraitThumbnailAsset(a);if(asset)return `<div class="portrait ${portraitBackgroundAsset(a)?'portrait-cutout':''} ${cls}" role="img" aria-label="Portrait de ${esc(a.name)}"><img class="iris-portrait" src="${asset}" alt=""></div>`;const n=a.portrait??0;return `<div class="portrait ${cls}" role="img" aria-label="Portrait de ${esc(a.name)}"><svg viewBox="${n%3*362} ${Math.floor(n/3)*362} 362 362" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="./assets/agents.png?v=252" width="1086" height="1448"/></svg></div>`;}
export function statlines(a){return `<div class="stats">${a.stats.map((n,i)=>`<div><span class="stat-label">${icon(['scan','target','shield'][i])} ${STAT_NAMES[i]}</span><i><b style="width:${n*10}%"></b></i><strong>${n}</strong></div>`).join('')}</div>`;}
export const TALENT_ICONS={chef:'crown',informatique:'terminal',enquete:'file',surveillance:'eye',contacts:'people',diplomatie:'seal',langues:'world',infiltration:'ghost',tactique:'target',combat:'cuffs',drones:'drone',planB:'target',endurance:'shield'};
export const talentIcon=t=>icon(TALENT_ICONS[t]);
export function sortedTalents(a){return [...a.talents,...(a.chief?['chef']:[])].sort((x,y)=>translateText(TALENTS[x][0]).localeCompare(translateText(TALENTS[y][0]),gameLanguage(),{sensitivity:'base'}));}
const readingLabels={energy:['bolt','Énergie'],exposure:['eye','Exposition']};
export function agentReadingLabel(kind,tone=''){
 const [glyph,name]=readingLabels[kind];
 return `<span class="agent-reading-label${tone?' reading-'+tone:''}">${icon(glyph)} ${name}</span>`;
}

const talentEffects={
 chef:{text:'+5 % de réussite aux coéquipiers dans le même pays si le chef est vivant, libre et hors transit.'},
 drones:{text:'Peut lancer une reconnaissance par drone sans réserver de satellite.'},
 langues:{text:'À l’étranger uniquement. Se cumule avec les autres talents.'},
 tactique:{text:'Après une préparation réussie, +5 % à la prochaine tentative d’arrestation de l’équipe sur cette cible.'},
 endurance:{text:'Réduit de 25 % l’{0} dépensée en mission, quel que soit le résultat.',reading:'energy'},
 infiltration:{text:'Réduit de 20 % les gains d’{0} en mission, quel que soit le résultat.',reading:'exposure'},
 planB:{text:'+{0} % sur la prochaine mission avec jet lancée dans les deux tours suivant un échec.',value:PLAN_B_BONUS}
};

export function talentDescription(t){
 const actions=TALENT_ACTIONS[t];
 const effect=talentEffects[t];
 const bonus=formatText('+{0} %',t==='langues'?5:10);
 const details=effect?formatText(effect.text,effect.reading?agentReadingLabel(effect.reading,'green'):effect.value):'';
 const actionList=actions.length?`<p class="talent-help-lead">${formatText('{0} de réussite sur',`<b>${esc(bonus)}</b>`)}</p><ul>${actions.map(a=>`<li>${esc(a.name)}</li>`).join('')}</ul>`:'';
 const notes=details?`<p class="${actions.length?'talent-help-note':'talent-help-effect'}">${details}</p>`:'';
 return `<div class="talent-help">${actionList}${notes}</div>`;
}

export function talentTooltip(t){
 return `<template><strong class="talent-tooltip-title">${talentIcon(t)} <span>${esc(TALENTS[t][0])}</span></strong>${talentDescription(t)}</template>`;
}

export function talentBadge(t){
 return `<span data-rich-tooltip>${talentIcon(t)} <span>${esc(TALENTS[t][0])}</span>${talentTooltip(t)}</span>`;
}
export function talents(a){return `<div class="talents">${sortedTalents(a).map(talentBadge).join('')}</div>`;}
export function brand(){return compactBrandMarkup();}
export function campaignHeading(id,glyph,title,status=''){
 return `<header class="campaign-panel-heading"><h1 id="${id}">${icon(glyph)} <span>${esc(title)}</span></h1>${status}</header>`;
}
export function heading(k,title,sub='',right=''){return `<div class="page-heading"><div><div class="eyebrow">${k}</div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div>${right}</div>`;}
export const formatScore=n=>Math.round(n);
