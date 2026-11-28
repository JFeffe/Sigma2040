import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../dist/client/d3.min.js';
import {createGame,activateTech,cancelTech,moduleSlots} from '../dist/client/engine.js';
import {createCamera,headquartersMarker} from '../dist/client/globe.js';
import {BUILD_VERSION} from '../dist/client/build-version.js';
import {flightRoute} from '../dist/client/flight-routes.js';
import {COUNTRIES,COUNTRY} from '../dist/client/data.js';
import {makeScreens} from '../dist/client/screens.js';

const client = name => import(`../dist/client/${name}.js?v=${BUILD_VERSION}`);
const {orbitPoint,projectOrbits,toggleGlobeAppearance,polarIce,scanBand,scanLongitude,cityEcho,orbitalSatellites,supportActivityBadge} = await client('orbital-globe');
const {mapCountryName} = await client('globe-country-names');
const {gameLanguage,setGameLanguage} = await client('localization');

test('Both directions follow the same flight legs for every campaign country pair',()=>{
  const {d3}=globalThis;
  for(const from of COUNTRIES)for(const to of COUNTRIES){
    if(from===to)continue;
    const route=flightRoute(from.id,to.id,d3),reverse=flightRoute(to.id,from.id,d3);
    assert.deepEqual(route.coordinates,reverse.coordinates.toReversed());
    assert.deepEqual(route.at(0),from.pos);
    assert.deepEqual(route.at(1),to.pos);
    for(const fraction of [.1,.5,.8])assert.ok(d3.geoDistance(route.at(fraction),reverse.at(1-fraction))<1e-9);
  }
  const flight=flightRoute('AU','BR',d3),santiago=[-70.79,-33.39];
  assert.ok(flight.coordinates.some(point=>d3.geoDistance(point,santiago)<1e-9));
  const distance=d3.geoLength({type:'LineString',coordinates:flight.coordinates});
  const arrival=d3.geoLength({type:'LineString',coordinates:flight.coordinates.slice(0,3)})/distance;
  assert.ok(flight.segment(arrival-.1,arrival+.1).some(point=>d3.geoDistance(point,santiago)<1e-9));
});

test('The Arctic ice contains the North Pole, and Guiana has its own non-campaign geometry',()=>{
  const {d3}=globalThis;
  assert.ok(d3.geoContains(polarIce,[0,90]));
  assert.ok(d3.geoArea(polarIce)<.04);
  const world=JSON.parse(readFileSync(new URL('../dist/client/assets/world.json',import.meta.url)));
  assert.ok(d3.geoContains(world.find(f=>f.id==='ATA').geometry,[0,-89]));
  const france=world.find(f=>f.id==='FRA').geometry,guiana=world.find(f=>f.id==='GUF').geometry;
  assert.ok(d3.geoContains(guiana,[-53,4]));
  assert.ok(!d3.geoContains(france,[-53,4]));
  assert.ok(d3.geoContains(france,COUNTRY.FR.pos));
  assert.ok(d3.geoContains(france,[9.1,42.2]));
});

test('The radar covers one half-meridian and only lights cities crossed by its advancing edge',()=>{
  const {d3}=globalThis;
  for(const time of [0,11550,22500]){
    const longitude=scanLongitude(time);
    const band=scanBand(longitude,10);
    assert.ok(d3.geoArea(band)<.36);
    for(const latitude of [-70,0,70]){
      assert.ok(d3.geoContains(band,[longitude-5,latitude]));
      assert.ok(!d3.geoContains(band,[longitude+175,latitude]));
    }
    assert.equal(cityEcho(longitude,longitude),1);
    assert.ok(cityEcho(scanLongitude(time+350),longitude)>0);
    assert.equal(cityEcho(scanLongitude(time+1300),longitude),0);
    assert.equal(cityEcho(longitude,longitude+180),0);
  }
});

test('Both orbit planes stay attached to the geography through camera rotation',()=>{
  const {d3}=globalThis,shape={x:480,y:360,radius:280};
  const radians=Math.PI/180,angle=1.34;
  let previous;
  for(const center of [[21,34],[-73,22],[107,25]]){
    const tracks=projectOrbits(center);
    assert.equal(tracks.length,2);
    const points=tracks.map(orbit=>{
      const [x,y,z]=orbit.nodeAxis.map((component,index)=>
        component*Math.cos(angle)+orbit.inclinedAxis[index]*Math.sin(angle));
      const position=[Math.atan2(z,x)/radians,Math.asin(y)/radians];
      const projection=d3.geoOrthographic().rotate(center.map(value=>-value))
        .translate([shape.x,shape.y]).scale(shape.radius*orbit.distance);
      const [expectedX,expectedY]=projection(position);
      const actual=orbitPoint(orbit,angle,shape);
      assert.ok(Math.hypot(actual.x-expectedX,actual.y-expectedY)<1e-8);
      assert.equal(actual.depth>=0,d3.geoDistance(center,position)<=Math.PI/2);
      return [actual.x,actual.y];
    });
    assert.notDeepEqual(points[0],points[1]);
    if(previous)assert.notDeepEqual(points,previous);
    previous=points;
  }
});

test('The appearance button precedes the foreign agents, and the two views share a camera',()=>{
  const s=createGame('FR',['p0','p12','p13','p21'],42);
  const camera={...createCamera(),appearance:'classic',lon:71,lat:31,k:1.65};
  const worldMarkup=()=>makeScreens(s,'FR',null,[],camera).world();
  const classic=worldMarkup();
  const appearance=classic.indexOf('data-map="appearance"'),foreign=classic.indexOf('data-map="foreign"');
  assert.ok(appearance>=0&&appearance<foreign);
  assert.match(classic,/data-map="appearance"[^>]*aria-pressed="false"/);
  const before={...camera};
  toggleGlobeAppearance(camera);
  assert.deepEqual(camera,{...before,appearance:'orbital'});
  const orbital=worldMarkup();
  assert.match(orbital,/class="cartography[^"]* orbital-view/);
  assert.match(orbital,/data-map="appearance"[^>]*aria-pressed="true"/);
  toggleGlobeAppearance(camera);
  assert.deepEqual(camera,before);
});

test('The burgundy orbital globe is the default and a saved classic view is restored',()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const preferences=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>preferences.get(key)??null,
    setItem:(key,value)=>preferences.set(key,value),
  }});
  try{
    const camera=createCamera();
    assert.equal(camera.appearance,'orbital');
    toggleGlobeAppearance(camera);
    assert.equal(createCamera().appearance,'classic');
    preferences.clear();
    preferences.set('sigma2040-globe-view','classic');
    assert.equal(createCamera().appearance,'classic');
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  }
});

test('Globe satellites and HQ open their slots and share the activity icon while occupied',()=>{
  const s=createGame('FR',['p0','p12','p13','p21'],42);
  assert.match(headquartersMarker(s),/data-cmd="support-slot" data-id="hq" aria-label="Poste du QG · Disponible"/);
  assert.doesNotMatch(headquartersMarker(s),/orbital-satellite-activity/);
  const relay=activateTech(s,'relay','FR',1);
  const ai=activateTech(s,'ai','FR','hq');
  const html=orbitalSatellites(moduleSlots(s));
  assert.match(html,/data-orbit="0"[^]*?data-cmd="support-slot" data-id="0" aria-label="Satellite 1 · Disponible"/);
  assert.match(html,/data-orbit="1"[^]*?data-cmd="support-slot" data-id="1" aria-label="Satellite 2 · Actif"[^]*?orbital-satellite-activity/);
  assert.equal((html.match(/orbital-satellite-activity/g)||[]).length,1);
  assert.ok(html.includes(supportActivityBadge()));
  assert.ok(headquartersMarker(s).includes(supportActivityBadge(10,-10)));
  cancelTech(s,relay.id);
  cancelTech(s,ai.id);
  assert.doesNotMatch(orbitalSatellites(moduleSlots(s)),/orbital-satellite-activity/);
  assert.doesNotMatch(headquartersMarker(s),/orbital-satellite-activity/);
});
test('Every globe territory has a readable name in both game languages',()=>{
 const original=gameLanguage();
 const world=JSON.parse(readFileSync(new URL('../dist/client/assets/world.json',import.meta.url)));
 try{
  for(const lang of ['fr','en']){
   setGameLanguage(lang);
   for(const {id} of world)assert.notEqual(mapCountryName(id),id);
   assert.equal(mapCountryName('DEU'),lang==='fr'?'Allemagne':'Germany');
   assert.equal(mapCountryName('CYN'),lang==='fr'?'Chypre du Nord':'Northern Cyprus');
  }
 }finally{setGameLanguage(original);}
});
