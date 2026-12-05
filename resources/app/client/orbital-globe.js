import {readStorageItem} from './storage-keys.js?v=252';
import {mountRelief} from './orbital-relief.js?v=252';
import {OPERATION_REGIONS,PLAYER_COUNTRY_COLOR} from './operation-regions.js?v=252';

const appearanceKey='shadow-mandate-2040-globe-view';
const radians=Math.PI/180;
const turn=2*Math.PI;
const svgNS='http://www.w3.org/2000/svg';

export function readGlobeAppearance(){
  try{
    if(readStorageItem(globalThis.localStorage,appearanceKey)==='classic')return 'classic';
  }catch{}
  return 'orbital';
}

export function toggleGlobeAppearance(camera){
  camera.appearance=camera.appearance==='orbital'?'classic':'orbital';
  try{localStorage.setItem(appearanceKey,camera.appearance);}catch{}
}

const satellites=[
  {node:32,inclination:40,distance:1.16,period:24000,phase:.18},
  {node:98,inclination:72,distance:1.22,period:26600,phase:.65}
].map(orbit=>{
  const node=orbit.node*radians,inclination=orbit.inclination*radians;
  return {
    ...orbit,
    nodeAxis:[Math.cos(node),0,Math.sin(node)],
    inclinedAxis:[-Math.sin(node)*Math.cos(inclination),Math.sin(inclination),Math.cos(node)*Math.cos(inclination)]
  };
});

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const scanSpeed=.016,scanWidth=10,scanLayers=14,poleLimit=89.997;
export const scanLongitude=time=>(time*scanSpeed+175)%360-180;
export function cityEcho(longitude,cityLongitude){
  const age=((longitude-cityLongitude)%360+360)%360/scanSpeed;
  return age<1200?Math.exp(-age/340)*(1-age/1200):0;
}
export function scanBand(longitude,width){
  const west=longitude-width,n=poleLimit;
  return {type:'Polygon',coordinates:[[[west,-n],[west,0],[west,n],[longitude,n],[longitude,0],[longitude,-n],[west,-n]]]};
}

export function projectOrbits([longitude,latitude]){
  const lon=longitude*radians,lat=latitude*radians;
  const sinLon=Math.sin(lon),cosLon=Math.cos(lon),sinLat=Math.sin(lat),cosLat=Math.cos(lat);
  // Use the globe's orthographic basis, including the screen's downward Y axis.
  const axes=[
    [-sinLon,0,cosLon],
    [sinLat*cosLon,-cosLat,sinLat*sinLon],
    [cosLat*cosLon,sinLat,cosLat*sinLon]
  ];
  return satellites.map(orbit=>({
    ...orbit,
    along:axes.map(axis=>dot(orbit.nodeAxis,axis)),
    across:axes.map(axis=>dot(orbit.inclinedAxis,axis))
  }));
}

export function orbitPoint(orbit,angle,{x,y,radius}){
  const cosine=Math.cos(angle),sine=Math.sin(angle),distance=radius*orbit.distance;
  return {
    x:x+distance*(orbit.along[0]*cosine+orbit.across[0]*sine),
    y:y+distance*(orbit.along[1]*cosine+orbit.across[1]*sine),
    depth:orbit.along[2]*cosine+orbit.across[2]*sine
  };
}

const fillColors={
  ocean:['#23262e','#14171e','#090b11'],
  outside:['#404047','#292b30','#1c1e25'],
  home:['#b8677d',PLAYER_COUNTRY_COLOR,'#623245'],
  power:['#62636c','#4e4f57','#34353c'],
  operation:['#a28a5c','#8e784d','#5e4e33'],
  ice:['#a0afba','#8c9eaa','#526573']
};

// A fixed star field sits behind the map canvas in both views.
function stars(){
  let seed=2040;
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  return Array.from({length:116},(_,i)=>{
    const x=(next()*587).toFixed(1),y=(next()*419).toFixed(1);
    const radius=(.42+next()**3*.95).toFixed(2),opacity=(.24+next()*.53).toFixed(2);
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${i%9===0?'#ecd4bb':'#cbd9eb'}" opacity="${opacity}"/>`;
  }).join('');
}
export const starField=`<svg class="globe-stars" aria-hidden="true" width="100%" height="100%">
  <defs><pattern id="map-star-tile" width="587" height="419" patternUnits="userSpaceOnUse">${stars()}</pattern></defs>
  <rect width="100%" height="100%" fill="url(#map-star-tile)"/>
</svg>`;

// Schematic Arctic pack ice, drawn entirely over the ocean around the geographic pole.
const iceEdge=Array.from({length:96},(_,i)=>{
  const a=i*turn/96;
  return [180-360*i/96,85.2+1.28*Math.cos(a-.7)+.60*Math.sin(5*a)+.37*Math.cos(11*a)+.22*Math.sin(19*a)];
});
export const polarIce={type:'Polygon',coordinates:[[...iceEdge,iceEdge[0]]]};
export const polarMarkup=`<path class="polar-ice" aria-hidden="true"/>`;
export const reliefMarkup='<foreignObject class="orbital-relief" aria-hidden="true"><canvas xmlns="http://www.w3.org/1999/xhtml"></canvas></foreignObject>';
export const radarMarkup=`<g class="orbital-radar" aria-hidden="true">
  ${Array.from({length:scanLayers},(_,k)=>`<path class="radar-band" fill-opacity="${(.003+.021*(k/(scanLayers-1))**1.5).toFixed(4)}"/>`).join('')}
  <path class="radar-beam"/></g>`;

export const orbitalGlobeBase=`<defs>
  ${Object.entries(fillColors).map(([role,[light,mid,edge]])=>`<radialGradient id="orbital-${role}" class="orbital-fill" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${light}"/><stop offset=".65" stop-color="${mid}"/><stop offset="1" stop-color="${edge}"/>
  </radialGradient>`).join('')}
  ${OPERATION_REGIONS.map(({id,color})=>`<radialGradient id="orbital-region-${id}" class="orbital-fill orbital-region-fill" gradientUnits="userSpaceOnUse" style="--region-color:${color}">
    <stop offset="0"/><stop offset=".65"/><stop offset="1"/>
  </radialGradient>`).join('')}
  <clipPath id="orbital-outside-disc"><path clip-rule="evenodd"/></clipPath>
  <radialGradient id="orbital-scan-light" gradientUnits="userSpaceOnUse">
    <stop stop-color="#c9eadc"/><stop offset=".72" stop-color="#c0e2d7" stop-opacity=".87"/>
    <stop offset="1" stop-color="#bbdcd3" stop-opacity=".22"/>
  </radialGradient>
  <radialGradient id="orbital-echo-glow"><stop stop-color="#b9ffe3" stop-opacity=".7"/><stop offset=".42" stop-color="#78f4ca" stop-opacity=".4"/><stop offset="1" stop-color="#78f4ca" stop-opacity="0"/></radialGradient>
  <mask id="orbital-far-mask" maskUnits="userSpaceOnUse" x="0" y="0" style="mask-type:luminance">
    <rect fill="white"/><circle fill="black"/>
  </mask>
</defs><circle class="orbital-atmosphere" aria-hidden="true"/>`;

const tracks=satellites.map((_,id)=>`<g class="orbital-system" data-orbit="${id}">
  <path class="orbital-track"/><path class="orbital-trail"/>
</g>`).join('');

export const orbitalTracks=`<g class="orbital-tracks" aria-hidden="true">
  <g class="orbital-far" mask="url(#orbital-far-mask)">${tracks}</g><g class="orbital-near">${tracks}</g>
</g>`;
export const supportActivityBadge=(x=9,y=-9)=>`<g class="orbital-satellite-activity" transform="translate(${x} ${y})" aria-hidden="true">
 <circle r="5.4"/><path d="M-2.6 0h1.3l1-2.4 1 4.8 1-2.4H3"/>
</g>`;
export const orbitalSatellites=slots=>`<g class="orbital-satellites">
  ${satellites.map((_,id)=>{
    const active=!!slots[id],label=`Satellite ${id+1} · ${active?'Actif':'Disponible'}`;
    return `<g class="orbital-system" data-orbit="${id}"><g class="orbital-satellite"
    role="button" tabindex="0" data-cmd="support-slot" data-id="${id}" aria-label="${label}">
    <title>${label}</title><circle class="satellite-hit" r="17"/>
    <path class="orbital-panels" d="M-11-2.2h6.2v4.4H-11ZM4.8-2.2H11v4.4H4.8Z"/>
    <path class="orbital-cells" d="M-8.4-2.2v4.4M7.6-2.2v4.4"/>
    <path class="orbital-body" d="M-5.1-.5H5.1v1H-5.1ZM-2.8-3.1h5.6v6.2h-5.6Z"/>
    ${active?supportActivityBadge():''}
  </g></g>`;
  }).join('')}
</g>`;

function orbitPath(points,visible=()=>true){
  let path='',joined=false;
  for(const point of points){
    if(!visible(point)){joined=false;continue;}
    path+=(joined?'L':'M')+point.x.toFixed(2)+' '+point.y.toFixed(2);
    joined=true;
  }
  return path;
}

const setAttributes=(element,attributes)=>{
  for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);
};

export function mountOrbitalGlobe(svg,camera,{d3,travelers,canMove,requestFrame,redraw,signal}){
  const layer=svg.querySelector('.orbital-satellites');
  const atmosphere=svg.querySelector('.orbital-atmosphere');
  const mask=svg.querySelector('#orbital-far-mask');
  const gradients=[...svg.querySelectorAll('.orbital-fill')];
  const scanLight=svg.querySelector('#orbital-scan-light');
  const outsideDisc=svg.querySelector('#orbital-outside-disc path');
  const trackLayer=svg.querySelector('.orbital-tracks');
  const satellites=[...layer.querySelectorAll('.orbital-satellite')];
  const radar=svg.querySelector('.orbital-radar'),beam=radar.querySelector('.radar-beam');
  const bands=[...radar.querySelectorAll('.radar-band')];
  const echoes=[...svg.querySelectorAll('.radar-echo')].map(el=>({el,halo:el.querySelector('.echo-halo'),longitude:Number(el.dataset.longitude)}));
  const relief=mountRelief(svg.querySelector('.orbital-relief'),redraw,signal);
  const sides=['far','near'].map(side=>[...trackLayer.querySelectorAll(`.orbital-${side} .orbital-system`)].map(group=>({
    track:group.querySelector('.orbital-track'),trail:group.querySelector('.orbital-trail')
  })));
  const courseLayer=svg.querySelector('.orbital-travel');
  const courses=travelers.map(({route,covert,color})=>{
    const group=document.createElementNS(svgNS,'g');
    if(covert)group.classList.add('covert');
    if(color)group.style.setProperty('--route-color',color);
    group.innerHTML='<path class="orbital-course"/><circle class="orbital-travel-light" r="3"/>';
    courseLayer.append(group);
    return {route,path:group.firstElementChild,light:group.lastElementChild};
  });
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let view=null,orbits=[],previous=null;

  function paintMotion(){
    const time=camera.orbitalTime;
    for(const [index,orbit] of orbits.entries()){
      const angle=((time/orbit.period+orbit.phase)%1)*turn;
      const position=orbitPoint(orbit,angle,view);
      const ahead=orbitPoint(orbit,angle+.03,view);
      const heading=(Math.atan2(ahead.y-position.y,ahead.x-position.x)+Math.PI/2)/radians;
      const tail=Array.from({length:19},(_,step)=>orbitPoint(orbit,angle-.54+step*.03,view));
      sides.forEach((side,sideIndex)=>{
        side[index].trail.setAttribute('d',orbitPath(tail,point=>(point.depth>=0)===(sideIndex===1)));
      });
      const satellite=satellites[index],far=position.depth<0;
      const onScreen=position.x>=-11&&position.y>=-11&&position.x<=view.width+11&&position.y<=view.height+11;
      const visible=onScreen&&(!far||Math.hypot(position.x-view.x,position.y-view.y)>=view.radius);
      satellite.style.display=visible?'':'none';
      if(visible){
        satellite.setAttribute('transform',`translate(${position.x} ${position.y}) rotate(${heading})`);
        // Clip the hit target as well as the drawing when it rounds the far limb.
        if(far)satellite.parentElement.setAttribute('clip-path','url(#orbital-outside-disc)');
        else satellite.parentElement.removeAttribute('clip-path');
      }
    }
    const longitude=scanLongitude(time),n=poleLimit;
    beam.setAttribute('d',view.path({type:'LineString',coordinates:[[longitude,-n],[longitude,0],[longitude,n]]})||'');
    bands.forEach((band,k)=>band.setAttribute('d',view.path(scanBand(longitude,scanWidth*(1-k/scanLayers)))||''));
    for(const {el,halo,longitude:cityLongitude} of echoes){
      const echo=cityEcho(longitude,cityLongitude);
      const opacity=echo.toFixed(3);
      if(el.getAttribute('opacity')!==opacity){
        el.setAttribute('opacity',opacity);
        if(echo>0)halo.setAttribute('r',(7+12*(1-echo)).toFixed(2));
      }
    }
    courses.forEach(({route,path,light},index)=>{
      const progress=(time/6800+.16+index*.19)%1;
      const tail=Math.max(0,progress-.22);
      const points=route.segment(tail,progress);
      path.setAttribute('d',view.path({type:'LineString',coordinates:points})||'');
      const position=points[points.length-1];
      const visible=d3.geoDistance(view.center,position)<Math.PI/2-.02;
      light.style.display=visible?'':'none';
      if(visible){
        const [cx,cy]=view.projection(position);
        setAttributes(light,{cx,cy});
      }
    });
  }

  function canAnimate(){
    return view&&!signal.aborted&&canMove()&&!document.hidden&&!reduced.matches
      &&!document.documentElement.classList.contains('reduce-feedback');
  }

  function sync(){
    if(canAnimate())requestFrame();
    else previous=null;
  }

  function advance(now,cameraChanged){
    if(!canAnimate()){previous=null;return false;}
    requestFrame();
    if(previous!==null&&!cameraChanged&&now-previous<32)return false;
    if(previous!==null)camera.orbitalTime+=now-previous;
    previous=now;
    return true;
  }

  layer.addEventListener('focusin',sync,{signal});
  layer.addEventListener('focusout',()=>queueMicrotask(sync),{signal});
  document.addEventListener('visibilitychange',sync,{signal});
  document.addEventListener('change',sync,{signal});
  reduced.addEventListener('change',sync,{signal});
  signal.addEventListener('abort',sync,{once:true});

  return {
    update(next,fast){
      view=next;
      layer.style.display=trackLayer.style.display=radar.style.display=courseLayer.style.display=atmosphere.style.display=next?'':'none';
      if(next){
        const {width,height,x,y,radius,center}=next;
        relief(next,fast);
        setAttributes(scanLight,{cx:x,cy:y,r:radius});
        for(const gradient of gradients)setAttributes(gradient,{cx:x-radius*.25,cy:y-radius*.37,r:radius*1.55});
        setAttributes(atmosphere,{cx:x,cy:y,r:radius});
        setAttributes(mask,{width,height});
        setAttributes(mask.firstElementChild,{width,height});
        setAttributes(mask.lastElementChild,{cx:x,cy:y,r:radius});
        outsideDisc.setAttribute('d',`M0 0H${width}V${height}H0Z M${x-radius} ${y}a${radius} ${radius} 0 1 0 ${2*radius} 0a${radius} ${radius} 0 1 0 ${-2*radius} 0Z`);
        orbits=projectOrbits(center);
        for(const [index,orbit] of orbits.entries()){
          const nearStart=Math.atan2(orbit.across[2],orbit.along[2])-Math.PI/2;
          sides.forEach((side,sideIndex)=>{
            const start=sideIndex===1?nearStart:nearStart+Math.PI;
            const points=Array.from({length:73},(_,step)=>orbitPoint(orbit,start+Math.PI*step/72,view));
            side[index].track.setAttribute('d',orbitPath(points));
          });
        }
        paintMotion();
      }
      sync();
    },
    sync,advance,paintMotion
  };
}
