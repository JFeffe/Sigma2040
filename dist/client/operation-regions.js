export const CURRENT_REGION_RULES=2;
export const hasRegionalRules=rules=>rules===1||rules===CURRENT_REGION_RULES;
export const PLAYER_COUNTRY_COLOR='#a34c63';

export const OPERATION_REGIONS = [
 {id:'CA',name:'Amérique du Nord',countries:['CA','MX','GL'],color:'#65c7ac'},
 {id:'BR',name:'Amérique du Sud',countries:['BR','CO','AR'],color:'#d78c6e'},
 {id:'DE',name:'Europe centrale',countries:['DE','PL','IT'],color:'#b29ae8'},
 {id:'TR',name:'Balkans',countries:['TR','GR','BG'],color:'#b4c37a'},
 {id:'ZA',name:'Sud de l’Afrique',countries:['ZA','NA','BW'],color:'#ceae93'},
 {id:'JP',name:'Asie de l’Est',countries:['JP','KR','TW'],color:'#83a5eb'},
 {id:'PT',name:'Atlantique',countries:['PT','ES','MA'],color:'#edbe68'},
 {id:'AU',name:'Indo-Pacifique',countries:['AU','NZ','ID'],color:'#82c98a'},
 {id:'SE',name:'Europe du Nord',countries:['SE','NO','FI'],color:'#a9d6e2',sector:'Surveillance polaire'},
 {id:'SA',name:'Moyen-Orient',countries:['SA','EG','IR'],color:'#d2a2c9',sector:'Corridors logistiques'}
];

// Save slots and drafts made with the first trios still use their original countries.
const previousTrios={
 CA:{name:'Amérique du Nord et centrale',countries:['CA','MX','PA']},
 DE:{countries:['DE','PL','CZ']},
 TR:{name:'Égée et Chypre',countries:['TR','GR','CY']},
 PT:{name:'Ibérie et Maroc'},
 AU:{name:'Océanie',countries:['AU','NZ','PG']}
};
const previousRegions=OPERATION_REGIONS.map(region=>previousTrios[region.id]?{...region,...previousTrios[region.id]}:region);
export const operationRegions=rules=>rules===1?previousRegions:OPERATION_REGIONS;
const indexRegions=regions=>new Map(regions.flatMap(region=>region.countries.map(id=>[id,region])));
const indexes={1:indexRegions(previousRegions),[CURRENT_REGION_RULES]:indexRegions(OPERATION_REGIONS)};
const allVariants=new Map([...indexes[1],...indexes[CURRENT_REGION_RULES]]);
export const operationRegion=(id,rules)=>(rules===undefined?allVariants:indexes[rules])?.get(id);
export const regionsForNationalities=(ids,rules)=>[...new Set(ids.map(id=>operationRegion(id,rules)).filter(Boolean))];

export const ADDITIONAL_COUNTRIES = [
 ['MX','MEX','Mexique','Ville de Mexico',-99.13,19.43],
 ['PA','PAN','Panama','Panama',-79.52,8.98],
 ['GL','GRL','Groenland','Nuuk',-51.72,64.18],
 ['CO','COL','Colombie','Bogotá',-74.07,4.71],
 ['AR','ARG','Argentine','Buenos Aires',-58.38,-34.6],
 ['PL','POL','Pologne','Varsovie',21.01,52.23],
 ['CZ','CZE','Tchéquie','Prague',14.42,50.08],
 ['IT','ITA','Italie','Rome',12.50,41.90],
 ['GR','GRC','Grèce','Athènes',23.73,37.98],
 ['CY','CYP','Chypre','Nicosie',33.36,35.17],
 ['BG','BGR','Bulgarie','Sofia',23.32,42.70],
 ['NA','NAM','Namibie','Windhoek',17.08,-22.57],
 ['BW','BWA','Botswana','Gaborone',25.91,-24.65],
 ['KR','KOR','Corée du Sud','Séoul',126.98,37.57],
 ['TW','TWN','Taïwan','Taipei',121.56,25.03],
 ['ES','ESP','Espagne','Madrid',-3.7,40.42],
 ['MA','MAR','Maroc','Rabat',-6.84,34.02],
 ['NZ','NZL','Nouvelle-Zélande','Auckland',174.76,-36.85],
 ['PG','PNG','Papouasie-Nouvelle-Guinée','Port Moresby',147.18,-9.44],
 ['ID','IDN','Indonésie','Jakarta',106.85,-6.21],
 ['SE','SWE','Suède','Stockholm',18.07,59.33],
 ['NO','NOR','Norvège','Oslo',10.75,59.91],
 ['FI','FIN','Finlande','Helsinki',24.94,60.17],
 ['SA','SAU','Arabie saoudite','Riyad',46.68,24.71],
 ['EG','EGY','Égypte','Le Caire',31.24,30.04],
 ['IR','IRN','Iran','Téhéran',51.39,35.69]
].map(([id,iso,name,city,lon,lat])=>({id,iso,name,city,pos:[lon,lat]}));
