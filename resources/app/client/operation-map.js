import {COUNTRIES,COUNTRY} from './data.js?v=252';
import {OPERATION_REGIONS,hasRegionalRules,operationRegion} from './operation-regions.js?v=252';

const fields=COUNTRIES.filter(c=>!c.power);
const legacyFields=fields.filter(c=>!c.expansion).map(c=>c.id);
const expandedFields=fields.map(c=>c.id);
const regions=OPERATION_REGIONS.map(region=>region.id);
const quickFromHQ={
 FR:['DE','TR','PT','SE'],GB:['CA','DE','PT','SE'],US:['CA','BR','PT'],
 RU:['DE','TR','JP','SE','SA'],IN:['ZA','JP','AU','SA'],CN:['TR','JP','AU']
};
const routeKey=(from,to)=>[from,to].sort().join('-');
const quickField=new Set(['BR-CA','CA-JP','BR-ZA','DE-TR','DE-PT','PT-TR','AU-ZA','AU-JP','DE-SE','PT-SE','SA-TR','SA-ZA']);
const legacyQuick=new Set(['BR-US','IN-JP','CN-TR']);
const regionId=id=>operationRegion(id)?.id??id;

export function travelTurns(from,to,s){
 const a=COUNTRY[from],b=COUNTRY[to];
 if(s?.operationCountries&&a.power!==b.power)
  return quickFromHQ[a.power?from:to].includes(regionId(a.power?to:from))?1:2;
 if(s?.operationCountries&&!a.power&&!b.power)
  return from===to||quickField.has(routeKey(regionId(from),regionId(to)))?1:2;
 return legacyQuick.has(routeKey(from,to))||Math.abs(a.pos[0]-b.pos[0])+Math.abs(a.pos[1]-b.pos[1])<=60?1:2;
}
export const operationIds=s=>s?.operationCountries??legacyFields;
export const operationCountries=s=>operationIds(s).map(id=>COUNTRY[id]);
export const mapCountries=s=>[...COUNTRIES.filter(c=>c.power),...operationCountries(s)];
export const countryOnMap=(s,id)=>!!COUNTRY[id]&&(COUNTRY[id].power||operationIds(s).includes(id));
export const activeRegionalCountry=(s,region)=>region.countries.find(id=>operationIds(s).includes(id));

function compatibleRegions(participants,ids){
 if(!Array.isArray(participants)||participants.length!==4||new Set(participants).size!==4||participants.some(id=>!Object.hasOwn(quickFromHQ,id)))return false;
 const near=ids.filter(id=>participants.some(hq=>quickFromHQ[hq].includes(id)));
 return near.length>=5&&participants.every(hq=>{
  const accessible=ids.filter(id=>quickFromHQ[hq].includes(id)).length;
  return accessible>=2&&accessible<=3;
 })&&ids.every(id=>ids.some(other=>other!==id&&quickField.has(routeKey(id,other))));
}

export function validOperationMap(participants,ids,mode,regionRules){
 if(!Array.isArray(ids)||ids.length!==(mode==='cooperative'?8:6)||new Set(ids).size!==ids.length)return false;
 if(mode==='cooperative')return regionRules===undefined&&ids.every(id=>expandedFields.includes(id));
 if(hasRegionalRules(regionRules)){
  const selected=ids.map(id=>operationRegion(id,regionRules)?.id);
  return !selected.includes(undefined)&&new Set(selected).size===6&&compatibleRegions(participants,selected);
 }
 return regionRules===undefined&&ids.every(id=>expandedFields.includes(id))&&compatibleRegions(participants,ids);
}

function selections(ids,count,start=0){
 if(!count)return [[]];
 const result=[];
 for(let i=start;i<=ids.length-count;i++){
  for(const tail of selections(ids,count-1,i+1))result.push([ids[i],...tail]);
 }
 return result;
}

// The historical selector enumerates the two omitted fields in this order.
const legacySelections=[];
for(let a=0;a<expandedFields.length-1;a++)for(let b=a+1;b<expandedFields.length;b++){
 legacySelections.push(expandedFields.filter((_,index)=>index!==a&&index!==b));
}
const regionalSelections=selections(regions,6);
const regionalCache=new Map();
export function compatibleOperationRegions(participants){
 const key=[...participants].sort().join(',');
 if(!regionalCache.has(key))regionalCache.set(key,regionalSelections.filter(ids=>compatibleRegions(participants,ids)));
 return regionalCache.get(key).map(ids=>[...ids]);
}

function drawIndex(seed,length){
 let roll=(seed^0x85ebca6b)>>>0;
 roll=Math.imul(roll^(roll>>>16),0x7feb352d);
 roll=Math.imul(roll^(roll>>>15),0x846ca68b);
 roll=(roll^(roll>>>16))>>>0;
 return Math.floor(roll/4294967296*length);
}

export function selectOperationMap(participants,seed,mode,regionRules){
 if(mode==='cooperative')return [...expandedFields];
 const regional=hasRegionalRules(regionRules);
 const candidates=regional?compatibleOperationRegions(participants):legacySelections.filter(ids=>compatibleRegions(participants,ids));
 if(!candidates.length)throw Error('Aucune carte compatible avec les superpuissances choisies.');
 const ids=candidates[drawIndex(seed,candidates.length)];
 if(!regional)return [...ids];
 return ids.map(id=>{
  const {countries}=operationRegion(id,regionRules);
  const variantSeed=seed^Math.imul(regions.indexOf(id)+1,0x9e3779b9);
  return countries[drawIndex(variantSeed,countries.length)];
 });
}
