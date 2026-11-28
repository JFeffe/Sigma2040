import {esc} from './ui.js?v=249';

export function settingsSelect(id,label,options,value,extra=''){
 return `<label class="option-row" for="${id}">
  <span>${label}</span>
  <select id="${id}" data-native-select ${extra}>
   ${options.map(([key,text])=>`<option value="${esc(key)}" ${String(value)===String(key)?'selected':''}>${esc(text)}</option>`).join('')}
  </select>
 </label>`;
}

export function settingsToggle(id,label,checked){
 return `<label class="option-row option-toggle" for="${id}"><span>${label}</span>
  <input id="${id}" type="checkbox" ${checked?'checked':''}>
 </label>`;
}

export function settingsSlider(id,label,value,enabled){
 return `<div class="option-row option-range"><label for="${id}">${label}</label>
  <div><input id="${id}" type="range" min="0" max="100" value="${value}" ${enabled?'':'disabled'}>
  <output id="${id}Value" for="${id}">${value}%</output></div>
 </div>`;
}
