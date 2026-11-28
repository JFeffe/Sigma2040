import {readStorageItem} from './storage-keys.js?v=249';

import {settingsSelect} from './settings-controls.js?v=249';

const KEY='shadow-mandate-2040-graphics-quality';
export const GRAPHICS={ '1080p':{width:1920,height:1080,terrain:640},'1440p':{width:2560,height:1440,terrain:800},'4k':{width:3840,height:2160,terrain:1200} };
let quality='1080p';try{const saved=readStorageItem(localStorage,KEY);if(Object.hasOwn(GRAPHICS,saved))quality=saved;}catch{}
export const graphicsQuality=()=>quality;
export const terrainLimit=()=>GRAPHICS[quality].terrain;
let outputResolution=null;
const outputSizes={'1280x720':[1280,720],'1600x900':[1600,900],'1920x1080':[1920,1080],'2560x1440':[2560,1440]};
export function setOutputResolution(value){
 const next=Object.hasOwn(outputSizes,value)?outputSizes[value]:null;
 if(next===outputResolution)return;
 outputResolution=next;
 if(typeof window!=='undefined')window.dispatchEvent(new Event('graphicschange'));
}
export function renderRatio(width,height,dpr=globalThis.devicePixelRatio||1,mode=quality){
 if(!(width>0&&height>0))return 1;
 const preset=GRAPHICS[mode]||GRAPHICS['1080p'];
 const [w,h]=outputResolution||[preset.width,preset.height];
 const fit=width>=height?Math.min(w/width,h/height):Math.min(h/width,w/height);
 return outputResolution?fit:Math.min(Math.max(.1,Number(dpr)||1),fit);
}
export function applyGraphics(){if(typeof document!=='undefined')document.documentElement.dataset.graphics=quality;}
export function setGraphicsQuality(value){quality=Object.hasOwn(GRAPHICS,value)?value:'1080p';try{localStorage.setItem(KEY,quality);}catch{}applyGraphics();if(typeof window!=='undefined')window.dispatchEvent(new Event('graphicschange'));}
export function graphicsMarkup(desktop=false){
 const options=desktop?[['1080p','Fluide'],['1440p','Équilibré'],['4k','Haute qualité']]:
  [['1080p','1080p · Fluide'],['1440p','1440p · Équilibré'],['4k','4K · Haute qualité']];
 return `<section class="option-group"><h3>Graphismes</h3>
  ${settingsSelect('graphicsQuality','Globe et effets',options,quality)}
 </section>`;
}
