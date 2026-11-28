export const OPERATION_REGIONS = [
 {id:'CA',name:'Amérique du Nord et centrale',countries:['CA','MX','PA']},
 {id:'BR',name:'Amérique du Sud',countries:['BR','CO','AR']},
 {id:'DE',name:'Europe centrale',countries:['DE','PL','CZ']},
 {id:'TR',name:'Égée et Chypre',countries:['TR','GR','CY']},
 {id:'ZA',name:'Sud de l’Afrique',countries:['ZA','NA','BW']},
 {id:'JP',name:'Asie de l’Est',countries:['JP','KR','TW']},
 {id:'PT',name:'Ibérie et Maroc',countries:['PT','ES','MA']},
 {id:'AU',name:'Océanie',countries:['AU','NZ','PG']},
 {id:'SE',name:'Europe du Nord',countries:['SE','NO','FI'],sector:'Surveillance polaire'},
 {id:'SA',name:'Moyen-Orient',countries:['SA','EG','IR'],sector:'Corridors logistiques'}
];

const byCountry = new Map(OPERATION_REGIONS.flatMap(region=>region.countries.map(id=>[id,region])));
export const operationRegion = id=>byCountry.get(id);
export const regionsForNationalities = ids=>[...new Set(ids.map(operationRegion).filter(Boolean))];

export const ADDITIONAL_COUNTRIES = [
 ['MX','MEX','Mexique','Ville de Mexico',-99.13,19.43],
 ['PA','PAN','Panama','Panama',-79.52,8.98],
 ['CO','COL','Colombie','Bogotá',-74.07,4.71],
 ['AR','ARG','Argentine','Buenos Aires',-58.38,-34.6],
 ['PL','POL','Pologne','Varsovie',21.01,52.23],
 ['CZ','CZE','Tchéquie','Prague',14.42,50.08],
 ['GR','GRC','Grèce','Athènes',23.73,37.98],
 ['CY','CYP','Chypre','Nicosie',33.36,35.17],
 ['NA','NAM','Namibie','Windhoek',17.08,-22.57],
 ['BW','BWA','Botswana','Gaborone',25.91,-24.65],
 ['KR','KOR','Corée du Sud','Séoul',126.98,37.57],
 ['TW','TWN','Taïwan','Taipei',121.56,25.03],
 ['ES','ESP','Espagne','Madrid',-3.7,40.42],
 ['MA','MAR','Maroc','Rabat',-6.84,34.02],
 ['NZ','NZL','Nouvelle-Zélande','Auckland',174.76,-36.85],
 ['PG','PNG','Papouasie-Nouvelle-Guinée','Port Moresby',147.18,-9.44],
 ['SE','SWE','Suède','Stockholm',18.07,59.33],
 ['NO','NOR','Norvège','Oslo',10.75,59.91],
 ['FI','FIN','Finlande','Helsinki',24.94,60.17],
 ['SA','SAU','Arabie saoudite','Riyad',46.68,24.71],
 ['EG','EGY','Égypte','Le Caire',31.24,30.04],
 ['IR','IRN','Iran','Téhéran',51.39,35.69]
].map(([id,iso,name,city,lon,lat])=>({id,iso,name,city,pos:[lon,lat]}));
