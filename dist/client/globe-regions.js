import {COUNTRY} from './data.js?v=252';
import {translateText} from './localization.js?v=252';
import {activeRegionalCountry} from './operation-map.js?v=252';
import {hasRegionalRules,operationRegion,operationRegions} from './operation-regions.js?v=252';
import {esc,icon} from './ui.js?v=252';

const views=['all','active','countries'];
const viewNames={
 all:'Toutes les régions',
 active:'Régions en jeu',
 countries:'Pays d’opération uniquement'
};

export const countryView=camera=>camera.countryView??'active';
export const nextCountryView=view=>views[(views.indexOf(view)+1)%views.length];
export const countryViewLabel=view=>translateText('Vue des pays')+' · '+translateText(viewNames[view]);

export function countryRegionState(s,id){
 const region=hasRegionalRules(s.regionRules)?operationRegion(id,s.regionRules):null;
 if(!region)return null;
 const active=activeRegionalCountry(s,region);
 return {region,kind:active===id?'active':active?'variant':'inactive'};
}

export function regionViewButtons(camera){
 const view=countryView(camera),label=esc(countryViewLabel(view));
 return `<button type="button" class="btn globe-region-toggle" data-map="region-labels" title="Noms des régions" aria-label="Noms des régions" aria-pressed="${!!camera.regionLabels}">${icon('regions')}</button>
  <button type="button" class="btn country-view-toggle" data-map="country-view" data-country-view="${view}" title="${label}" aria-label="${label}">${icon('layers')}</button>`;
}

export function globeRegionTags(s){
 if(!hasRegionalRules(s.regionRules))return '';
 return operationRegions(s.regionRules).map(region=>{
  const active=activeRegionalCountry(s,region);
  const name=esc(translateText(region.name));
  const detail=esc(translateText(active?COUNTRY[active].name:'Hors campagne'));
  return `<g class="globe-region-tag" data-region-id="${region.id}" data-region-state="${active?'active':'inactive'}" aria-label="${name} · ${detail}" style="--region-color:${region.color};display:none">
   <path class="globe-region-leader"/><g class="globe-region-tag-box"><rect rx="5"/><text x="8" y="13">${name}</text><text class="globe-region-tag-status" x="8" y="27">${detail}</text></g>
  </g>`;
 }).join('');
}
