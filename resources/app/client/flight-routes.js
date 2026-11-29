import {COUNTRY} from './data.js?v=250';

// Representative commercial corridors. Coordinates are [longitude, latitude].
// Qantas/LATAM connect Sydney to Brazil via Santiago; Qantas connects London via Singapore.
// The other intercontinental links use major gateways in the Emirates and Air Canada networks.
const airports={
  CDG:[2.55,49.01],IAD:[-77.46,38.95],PEK:[116.60,40.08],DEL:[77.10,28.56],
  SVO:[37.41,55.97],LHR:[-.45,51.47],YOW:[-75.67,45.32],BSB:[-47.92,-15.87],
  BER:[13.50,52.37],ESB:[32.99,40.13],JNB:[28.25,-26.14],HND:[139.78,35.55],
  LIS:[-9.14,38.77],SYD:[151.18,-33.95],SCL:[-70.79,-33.39],GRU:[-46.47,-23.44],
  SIN:[103.99,1.36],DXB:[55.36,25.25],IST:[28.75,41.28],FRA:[8.57,50.04],
  YYZ:[-79.63,43.68],YVR:[-123.18,49.19],LAX:[-118.41,33.94],PER:[115.97,-31.94]
};
const gateways={FR:'CDG',US:'IAD',CN:'PEK',IN:'DEL',RU:'SVO',GB:'LHR',CA:'YOW',
  BR:'BSB',DE:'BER',TR:'ESB',ZA:'JNB',JP:'HND',PT:'LIS',AU:'SYD'};
const connections={
  SCL:'SYD BSB GRU', PER:'SYD CDG', SIN:'SYD LHR CDG FRA IST DEL PEK HND JNB',
  DXB:'SYD LHR CDG FRA IST DEL PEK HND JNB GRU LIS SVO IAD YYZ',
  IST:'ESB BER CDG LHR LIS FRA SVO PEK HND GRU IAD JNB DEL YYZ',
  YYZ:'YOW YVR IAD GRU FRA CDG LHR LIS HND LAX DEL',
  YVR:'SYD HND YOW LAX LHR FRA', LAX:'SYD IAD HND PEK CDG LHR FRA GRU',
  FRA:'BER LIS ESB IAD JNB GRU HND DEL PEK CDG LHR',
  CDG:'BER LIS ESB IAD JNB GRU HND DEL PEK LHR YOW',
  LHR:'BER LIS IAD JNB GRU HND DEL PEK YOW',
  LIS:'BSB GRU IAD BER', SYD:'HND PEK DEL JNB', GRU:'BSB JNB IAD',
  SVO:'PEK DEL', HND:'PEK DEL IAD', PEK:'IAD', ESB:'BER', IAD:'YOW'
};
const neighbors=new Map(Object.keys(airports).map(id=>[id,[]]));
const preferred={'AU-GB':['SYD','SIN','LHR'],'AU-FR':['SYD','PER','CDG']};

function legCoordinates(from,to){
  // A representative southern Europe–East Asia track via the Caucasus and Central Asia.
  const europe=['CDG','LHR','FRA'],east=['HND','PEK'];
  const eastbound=europe.includes(from)&&east.includes(to);
  if(!eastbound&&!(europe.includes(to)&&east.includes(from)))return [airports[to]];
  const fixes=[[25,44],[48,41],[69,43],[91,41],[113,38]];
  return [...(eastbound?fixes:fixes.reverse()),airports[to]];
}
for(const [from,list] of Object.entries(connections)){
  for(const to of list.split(' ')){
    neighbors.get(from).push(to);
    neighbors.get(to).push(from);
  }
}

function airportPath(from,to,d3){
  const remaining=new Set(neighbors.keys()),cost=new Map([[from,0]]),previous=new Map();
  while(remaining.size){
    let next,lowest=Infinity;
    for(const id of remaining){
      if(cost.get(id)<lowest){next=id;lowest=cost.get(id);}
    }
    if(!next)return [];
    if(next===to)break;
    remaining.delete(next);
    for(const id of neighbors.get(next)){
      if(!remaining.has(id))continue;
      // The transfer allowance favors a nonstop flight over a marginally shorter detour.
      const total=lowest+d3.geoDistance(airports[next],airports[id])+.18;
      if(total<(cost.get(id)??Infinity)){previous.set(id,next);cost.set(id,total);}
    }
  }
  const path=[to];
  while(path[0]!==from)path.unshift(previous.get(path[0]));
  return path;
}

export function flightRoute(from,to,d3){
  // Resolve the same corridor in either direction, including equidistant connections.
  const reverse=from>to;
  const first=reverse?to:from,last=reverse?from:to;
  const ids=gateways[first]&&gateways[last]?[...(preferred[first+'-'+last]??airportPath(gateways[first],gateways[last],d3))]:[];
  if(reverse)ids.reverse();
  const coordinates=[COUNTRY[from].pos];
  if(ids.length)coordinates.push(airports[ids[0]]);
  for(let i=1;i<ids.length;i++)coordinates.push(...legCoordinates(ids[i-1],ids[i]));
  coordinates.push(COUNTRY[to].pos);
  const legs=[];
  let distance=0;
  for(let i=1;i<coordinates.length;i++){
    const at=d3.geoInterpolate(coordinates[i-1],coordinates[i]);
    if(at.distance===0)continue;
    legs.push({at,start:distance,end:distance+at.distance});
    distance+=at.distance;
  }
  function at(fraction){
    if(fraction<=0||!legs.length)return coordinates[0];
    if(fraction>=1)return coordinates.at(-1);
    const offset=fraction*distance,leg=legs.find(part=>offset<=part.end);
    return leg.at((offset-leg.start)/(leg.end-leg.start));
  }
  return {coordinates,at,segment(start,end){
    const corners=legs.filter(leg=>leg.end>start*distance&&leg.end<end*distance);
    return [at(start),...corners.map(leg=>leg.at(1)),at(end)];
  }};
}
