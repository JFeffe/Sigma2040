import {missionCostFigures} from './operations-ui.js?v=252';
import {agentReadingLabel,esc,flag,portrait} from './ui.js?v=252';

export function orderPanel(actions,detail){
 return `<div class="order-panel"><nav class="order-panel-actions" aria-label="Actions">${actions}</nav><div class="order-panel-detail">${detail}</div></div>`;
}

export function countryOrderPicker(label,country,options){
 return `<details class="deployment-route"><summary><span>${esc(label)}</span> ${country?`${flag(country.id)} <strong>${esc(country.name)}</strong> · <span>${esc(country.city)}</span>`:'—'}</summary>${options}</details>`;
}

export function orderModifiers(candidate){
 const effects=candidate?.o.explanations||[];
 return effects.length?`<ul class="order-modifiers">${effects.map(text=>`<li>${esc(text)}</li>`).join('')}</ul>`:'';
}

// A one-turn order needs a duration column only when another candidate takes longer.
const compareDuration=rows=>rows.some(({o,reason})=>!reason&&o.duration>1);
const durationText=o=>o.duration+' '+(o.duration===1?'tour':'tours');

export function agentComparison(s,type,rows,{label,prefix,multiple=false,identity}){
 const duration=compareDuration(rows);
 const metric=(label,value)=>`<span class="deployment-metric"><small class="deployment-metric-label">${label}</small>${value}</span>`;
 const tag=multiple?'label':'div';
 return `<fieldset class="deployment-comparison${duration?'':' short-order'}"><legend class="sr-only">${esc(label)}</legend>
  <div class="deployment-columns" aria-hidden="true"><span>Agent</span><span>Réussite</span>${duration?'<span>Durée</span>':''}${agentReadingLabel('energy')}${agentReadingLabel('exposure')}</div>
  ${rows.map(row=>{
   const {a,o,reason}=row,id=esc(prefix+'-'+a.id);
   const cost=reason?null:missionCostFigures(s,a,type,o);
   return `<${tag} class="deployment-row${reason?' unavailable':''}">
    <span class="deployment-identity">${identity(row,id)}</span>
    ${reason?`<span class="deployment-unavailable" id="${id}">${esc(reason)}</span>`:`<span class="deployment-values" id="${id}">
     ${metric('Réussite',o.chance+' %')}${duration?metric('Durée',durationText(o)):''}
     ${metric('Énergie',cost.energy)}${metric('Exposition',cost.exposure)}</span>`}
   </${tag}>`;
  }).join('')}
 </fieldset>`;
}

export function orderAgentComparison(s,type,rows,{label,prefix,selected,locked,selectCommand,profileCommand,attributes='',subtitle}){
 return agentComparison(s,type,rows,{label,prefix,identity:({a,reason},id)=>{
  const name=esc(a.name),agentId=esc(a.id);
  const detail=subtitle?subtitle(a):a.status==='injured'?'Blessé':'';
  const photo=profileCommand?`<button type="button" class="order-agent-photo" data-cmd="${profileCommand}" data-id="${agentId}" aria-label="Consulter la fiche de ${name}">${portrait(a)}</button>`:portrait(a);
  return `${selected===undefined?'':'<span class="order-agent-indicator" aria-hidden="true"></span>'}${photo}<button type="button" id="${id}-choice" class="order-agent-choice" data-cmd="${selectCommand}" data-id="${agentId}" ${selected===undefined?'':`aria-pressed="${selected===a.id}"`} aria-describedby="${id}" ${attributes} ${locked||(reason&&selected!==undefined)?'disabled':''}><strong>${name}</strong>${detail?`<small>${esc(detail)}</small>`:''}</button>`;
 }});
}

export function orderReadings(s,type,candidates){
 const forecasts=candidates.filter(row=>row&&!row.reason).map(({a,o})=>({
  chance:o.chance+' %',duration:durationText(o),
  ...missionCostFigures(s,a,type,o)
 }));
 const figure=key=>{
  if(!forecasts.length)return '—';
  return forecasts.every(row=>row[key]===forecasts[0][key])?forecasts[0][key]:'Par agent';
 };
 return `<div class="order-readings" aria-label="Prévision de la mission">
  <div><strong>Réussite</strong><b>${figure('chance')}</b></div>
  ${compareDuration(candidates.filter(Boolean))?`<div><strong>Durée</strong><b>${figure('duration')}</b></div>`:''}
  <div><strong>Énergie</strong><span>${figure('energy')}</span></div>
  <div><strong>Exposition</strong><span>${figure('exposure')}</span></div>
 </div>`;
}
