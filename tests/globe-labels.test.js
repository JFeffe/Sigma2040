import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../dist/client/engine.js';
import {COUNTRIES} from '../dist/client/data.js';
import {countryPin,layoutCountryLabels} from '../dist/client/globe.js';

test('Every strategic country has a map name, independent city marker and centered status icons',()=>{
 const s=E.createGame('FR',['p0','p12','p13','p14'],42);s.factions.FR.access.DE=true;s.factions.FR.authorized.DE=true;s.factions.FR.safehouses.push('DE');
 const pins=COUNTRIES.filter(c=>!c.expansion).map(c=>countryPin(s,c,[],[]));assert.equal(pins.length,12);
 for(let i=0;i<12;i++){assert.match(pins[i],new RegExp(`data-id="${COUNTRIES[i].id}"`));assert.ok(pins[i].includes(COUNTRIES[i].name.toLocaleUpperCase('fr')));assert.ok(pins[i].includes(COUNTRIES[i].city));assert.match(pins[i],/class="pin-country"/);assert.doesNotMatch(pins[i],/pin-card/);assert.equal((pins[i].match(/class="map-status /g)||[]).length,COUNTRIES[i].power?0:5);assert.equal((pins[i].match(/<svg x="-7" y="-7" width="14" height="14"/g)||[]).length,COUNTRIES[i].power?0:5);}
 assert.match(pins[COUNTRIES.findIndex(c=>c.id==='DE')],/map-status access is-active/);
 assert.match(pins[COUNTRIES.findIndex(c=>c.id==='DE')],/map-status mandate is-active/);
 assert.match(pins[COUNTRIES.findIndex(c=>c.id==='DE')],/map-status safehouse is-active/);
});

test('Complete readouts fit inside wide and narrow views without covering another country',()=>{
 const points=[['FR',650,350],['GB',645,338],['DE',670,342],['RU',760,315],['TR',735,385],['IN',855,430],['CN',970,360],['JP',1040,390],['US',300,370],['CA',298,350],['BR',420,550],['ZA',680,600]];
 for(const [width,height] of [[1200,800],[600,600],[360,600]]){
  const ps=points.map(([id,x,y])=>{
   const operation=!COUNTRIES.find(c=>c.id===id).power;
   const labelBox=operation?{left:-58,right:58,top:-28,bottom:26}:{left:-34,right:34,top:-14,bottom:2};
   return {id,x:x*width/1200,y:y*height/800,operation,labelBox};
  });
  const layout=layoutCountryLabels(ps,width,height,'FR'),boxes=[];
  for(const {id,x,y,labelBox:box} of ps){
   const {dx,dy}=layout[id];
   const b={left:x+dx+box.left,right:x+dx+box.right,top:y+dy+box.top,bottom:y+dy+box.bottom};
   assert.ok(b.left>=6&&b.right<=width-6&&b.top>=6&&b.bottom<=height-6,id);
   assert.ok(boxes.every(a=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top),id);
   boxes.push(b);
  }
 }
});

test('A neutral country at a crowded edge keeps the entire label inside the viewport',()=>{
 const p={id:'JP',x:286,y:34,operation:true,labelBox:{left:-60,right:60,top:-29,bottom:25}};
 const overlay={left:0,right:320,top:43,bottom:160};
 for(const selected of ['FR','JP']){
  const {dx,dy}=layoutCountryLabels([p],320,160,selected,[overlay]).JP;
  assert.equal(p.x+dx+p.labelBox.right,314);
  assert.ok(p.y+dy+p.labelBox.top>=6);
 }
});

test('A neutral country reserves clearance around the city in overview and close-up',()=>{
 const p={id:'JP',operation:true,labelBox:{left:-55,right:55,top:-23,bottom:26}};
 for(const [x,y] of [[170,120],[280,180]])for(const selected of ['FR','JP']){
  const cityBox={left:x-13,right:x+13,top:y-13,bottom:y+13};
  const {dx,dy}=layoutCountryLabels([{...p,x,y,cityBox}],400,300,selected).JP;
  assert.ok(Math.hypot(dx,dy)<=46);
  assert.ok(y+dy+p.labelBox.top>=cityBox.bottom||y+dy+p.labelBox.bottom<=cityBox.top);
 }
});

test('The selected country reserves its full label beyond the overview nudge range',()=>{
 const nameBox={left:-35,right:35,top:-24,bottom:-5};
 const labelBox={left:-55,right:55,top:-24,bottom:38};
 const points=[
  {id:'FR',x:335,y:355,nameBox,labelBox},
  {id:'GB',x:426,y:337,nameBox,labelBox},
  {id:'DE',x:350,y:180,nameBox,labelBox}
 ];
 const hud={left:0,right:840,top:0,bottom:200};
 const panel={left:200,right:450,top:170,bottom:300};
 const layout=layoutCountryLabels(points,840,610,'DE',[hud,panel]);
 assert.ok(layout.DE);
 assert.ok(Math.hypot(layout.DE.dx,layout.DE.dy)>64);
 assert.ok(layout.FR&&layout.GB);
 const reserved=[hud,panel];
 for(const p of points){
  const {dx,dy}=layout[p.id],box=labelBox;
  const bounds={left:p.x+dx+box.left,right:p.x+dx+box.right,top:p.y+dy+box.top,bottom:p.y+dy+box.bottom};
  assert.ok(reserved.every(other=>bounds.right<=other.left||bounds.left>=other.right||bounds.bottom<=other.top||bounds.top>=other.bottom),p.id);
  reserved.push(bounds);
 }
});

test('Cooperation labels show the viewing faction’s live level with five slots',()=>{
 const s=E.createGame('FR',['p0','p12','p13','p14'],42),country=COUNTRIES.find(c=>c.id==='DE');
 for(const [level,name] of ['Hostile','Réticente','Neutre','Favorable','Soutien total'].entries()){
  s.factions.FR.cooperation.DE=level;const pin=countryPin(s,country,[],[]);
  assert.equal((pin.match(/cooperation-bar filled/g)||[]).length,level+1);
  assert.equal((pin.match(/cooperation-bar empty/g)||[]).length,4-level);
  assert.ok(pin.includes(name));assert.ok(pin.indexOf('pin-cooperation')<pin.indexOf('class="pin-name"')&&pin.indexOf('class="pin-name"')<pin.indexOf('pin-status-row'));
 }
 for(const c of COUNTRIES.filter(c=>c.power))assert.doesNotMatch(countryPin(s,c,[],[]),/pin-cooperation/);
 s.player='US';s.factions.US.cooperation.DE=0;assert.match(countryPin(s,country,[],[]),/cooperation-0/);
});
