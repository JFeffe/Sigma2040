import {formatText,translateText} from './localization.js?v=250';
import {settingsSelect} from './settings-controls.js?v=250';
import {setOutputResolution} from './graphics.js?v=250';
import {setGameFrameLimit} from './frame-clock.js?v=250';
import {esc} from './ui.js?v=250';

const bridge=globalThis.shadowMandateDisplay;
const modes=[['windowed','Fenêtré'],['borderless','Sans bordure'],['fullscreen','Plein écran']];
const resolutions=[['auto','Automatique'],...['1280x720','1600x900','1920x1080','2560x1440'].map(key=>[key,key.replace('x',' × ')])];
const frameLimits=['30','60','120','144'];
const fields=[
 ['windowMode','Mode de fenêtre',modes],
 ['resolution','Résolution',resolutions],
 ['frameLimit','Limite d’images par seconde',frameLimits],
];
let state,changing=false,error='';
let textSize;

export const hasDesktopDisplay=()=>!!bridge;
export function applyTextSize(percent){
 if(textSize===percent)return;
 textSize=percent;
 if(bridge)bridge.setTextSize(percent);
 else document.documentElement.style.setProperty('--ui-text-scale',String(percent/100));
}
const monitorLabel=()=>state?.refreshRate?
 formatText('Fréquence de l’écran ({0} Hz)',state.refreshRate):translateText('Fréquence de l’écran');

function statusText(){
 if(!state)return '';
 return formatText('Zone de jeu · {0} × {1} px',state.width,state.height);
}

function resolutionHelp(){
 if(!state)return '';
 if(state.windowMode!=='windowed')return translateText('La résolution règle le rendu du jeu en plein écran et sans bordure.');
 if(state.resolution==='auto')return '';
 const [width,height]=state.resolution.split('x').map(Number);
 if(state.width+3<width||state.height+3<height)return translateText('La fenêtre s’ajuste à l’espace disponible sur l’écran.');
 return '';
}

export function desktopDisplayMarkup(){
 if(!bridge)return '';
 return `<section class="option-group" data-desktop-display>
  <h3>Fenêtre Windows</h3>
  ${fields.map(([key,label,options])=>settingsSelect(key,label,key==='frameLimit'?
   [['monitor',monitorLabel()],...options.map(value=>[value,formatText('{0} i/s',value)])]:options,
   state?.[key],`data-display-setting ${!state||changing?'disabled':''}`)).join('')}
  <p class="option-note" data-display-status aria-live="polite" ${state?'':'hidden'}>${esc(statusText())}</p>
  <p class="option-note" data-display-help ${resolutionHelp()?'':'hidden'}>${esc(resolutionHelp())}</p>
  <p class="option-note warning" data-display-error role="alert" ${error?'':'hidden'}>${esc(translateText(error))}</p>
 </section>`;
}

function syncDisplayControls(){
 for(const section of document.querySelectorAll('[data-desktop-display]')){
  for(const select of section.querySelectorAll('[data-display-setting]')){
   select.disabled=changing||!state;
   if(state)select.value=state[select.id];
  }
  section.querySelector('#frameLimit option[value="monitor"]').textContent=monitorLabel();
  for(const [selector,text] of [
   ['[data-display-status]',statusText()],
   ['[data-display-help]',resolutionHelp()],
   ['[data-display-error]',translateText(error)]
  ]){
   const node=section.querySelector(selector);
   if(node.textContent!==text)node.textContent=text;
   node.hidden=!text;
  }
 }
}

function receiveDisplay(next){
 state=next;
 setGameFrameLimit(next.frameLimit==='monitor'?0:Number(next.frameLimit));
 setOutputResolution(next.resolution);
 syncDisplayControls();
}

export async function initDesktopDisplay(){
 if(!bridge)return;
 try{
  bridge.onChange(receiveDisplay);
  receiveDisplay(await bridge.read());
 }catch{
  error='Les réglages de la fenêtre Windows sont indisponibles.';
 }
}

export async function changeDesktopDisplay(select){
 if(!state||changing)return;
 changing=true;
 const {id,value}=select;
 error='';
 syncDisplayControls();
 select.value=value;
 try{
  receiveDisplay(await bridge.write(id,value));
 }catch{
  error='Impossible d’appliquer ce réglage de fenêtre.';
 }finally{
  changing=false;
  syncDisplayControls();
 }
}
