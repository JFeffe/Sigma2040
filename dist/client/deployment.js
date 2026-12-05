import {ACTIONS,COUNTRY} from './data.js?v=251';
import {mapCountries} from './operation-map.js?v=251';
import * as E from './engine.js?v=251';
import {button,esc,flag,icon,portrait,countryOption,countrySelect} from './ui.js?v=251';
import {agentComparison,countryOrderPicker,orderReadings} from './order-panel.js?v=251';

export function deploymentOptions(s,type,target){
 return E.team(s).filter(a=>!['dead','retired'].includes(a.status)).map(a=>({agent:a,...E.options(s,a.id,type,target)}));
}
export function agentTravelDestinations(s,id){
 const agent=E.team(s).find(a=>a.id===id);
 if(!agent)return [];
 return mapCountries(s).filter(c=>c.id!==agent.country&&(!c.power||c.id===agent.faction)).map(country=>({
  country,travel:E.options(s,id,'travel',country.id),sneak:E.options(s,id,'sneak',country.id)
 }));
}

function deploymentMode(type,prefix){
 return `<label class="deployment-mode"><span class="sr-only">Mode de déplacement</span><select data-move-field="type" id="${prefix}deploymentMode" aria-describedby="${prefix}deploymentModeHelp"><option value="travel" data-choice-icon="plane" ${type==='travel'?'selected':''}>Avec passeport</option><option value="sneak" data-choice-icon="ghost" ${type==='sneak'?'selected':''}>Passage clandestin</option></select></label>`;
}

export function movementSelection(s,country,agent=null){
 if(!agent)return {type:'travel',target:country,ids:[],canChooseDestination:false};
 const choice=agentTravelDestinations(s,agent).find(row=>!row.travel.error||!row.sneak.error);
 return {type:choice?.travel.error?'sneak':'travel',target:choice?.country.id,ids:[agent],canChooseDestination:true};
}

export function agentTravelPickerMarkup(s,id){
 const move=movementSelection(s,null,id);
 return deploymentPickerMarkup(s,move.type,move.target,move.ids,move);
}

export function updateMovement(s,move,input){
 const field=input.dataset.moveField;
 if(field==='type'&&['travel','sneak'].includes(input.value))move.type=input.value;
 else if(field==='target'&&move.canChooseDestination)move.target=input.value;
 else if(field!=='agent')return false;
 const checked=[...input.closest('.deployment-picker').querySelectorAll('input:checked')].map(el=>el.value);
 move.ids=deploymentOptions(s,move.type,move.target).filter(o=>!o.error&&checked.includes(o.agent.id)).map(o=>o.agent.id);
 return true;
}

function destinationPicker(s,countries,selected,prefix){
 const target=selected?.id;
 const options=countries.map(country=>{
  const reachable=['travel','sneak'].some(mode=>deploymentOptions(s,mode,country.id).some(row=>!row.error));
  return countryOption(country.id,`${country.name} · ${country.city}`,{selected:country.id===target,disabled:!reachable});
 }).join('');
 const choices=countrySelect((target?'':'<option value="" selected disabled>—</option>')+options,`id="${prefix}deploymentDestination" data-move-field="target" aria-label="Destination"`);
 return countryOrderPicker('Destination',selected,choices);
}

function fixedDestination(country){
 return `<div class="deployment-mode"><span>Destination</span><div class="deployment-destination-value">
  ${country?`${flag(country.id)}<strong>${esc(country.name)}</strong><span>· ${esc(country.city)}</span>`:'—'}${icon('lock')}
 </div></div>`;
}

export function deploymentPickerMarkup(s,type,target,selectedIds=[],{canChooseDestination=false,scope='',plot=null,locked='',message=''}={}){
 const countries=mapCountries(s).filter(c=>!c.power||c.id===s.player);
 const country=countries.find(c=>c.id===target);
 target=country?.id;
 const rows=target?deploymentOptions(s,type,target):[],available=rows.some(o=>!o.error);
 const selectedRows=rows.filter(o=>!o.error&&selectedIds.includes(o.agent.id));
 const selected=new Set(selectedRows.map(o=>o.agent.id));
 const prefix=scope?esc(scope)+'-':'';
 const destination=canChooseDestination?destinationPicker(s,countries,country,prefix):fixedDestination(country);
 const origins=new Set(rows.map(row=>row.agent.country));
 const origin=origins.size===1?COUNTRY[rows[0].agent.country]:null;
 const modeHelp=type==='travel'?'Départ sans arme. Arrivée signalée et +10 points d’exposition de base. Réussite automatique.':'Arme conservée. Réussite : exposition remise à zéro. Échec : voyage raté, exposition accrue et risque de blessure ou de capture.';
 const earliest=plot&&selectedRows.length?s.turn+Math.min(...selectedRows.map(o=>o.duration))-1:null;
 const protection=earliest===null?null:earliest+ACTIONS.protect.duration;
 const timing=earliest===null?'':`<p class="inquiry-warning"><span>Arrivée au plus tôt fin T${earliest}</span> · <span>Protection au plus tôt fin T${protection}</span>${protection>plot.turn?' · Trop tard pour cette attaque.':''}</p>`;
 return `<div class="${scope?'operation-card':'simple-modal'} deployment-picker" data-deployment-type="${esc(type)}" data-deployment-target="${esc(target)}"${canChooseDestination?' data-deployment-editable':''}>
  ${scope?'':'<span class="eyebrow">DÉPLOIEMENT</span>'}<header class="deployment-heading"><h2 id="${prefix}deploymentDialogTitle" tabindex="-1">${icon('plane')} ${scope?(canChooseDestination?'Voyager':'Déployer un agent'):'Choisir un agent'}</h2>
   ${origin?`<span class="deployment-origin">${flag(origin.id)} <span>Départ</span> · <span>${esc(origin.city)}</span></span>`:''}
  </header>
  <div class="deployment-fields">${destination}${deploymentMode(type,prefix)}</div>
  <p id="${prefix}deploymentModeHelp">${modeHelp}</p>
  ${agentComparison(s,type,rows.map(o=>({a:o.agent,o,reason:o.error})),{
   label:'Agents à déployer',prefix:prefix+'deploy',multiple:true,identity:({a,reason},id)=>
    `<input type="checkbox" data-move-field="agent" name="${scope?'moveAgent':'deployAgent'}" value="${esc(a.id)}" ${reason||locked?'disabled':''} aria-label="Déployer ${esc(a.name)}" aria-describedby="${origin?'':id+'-origin '}${id}" ${selected.has(a.id)?'checked':''}>${portrait(a)}
     <span><strong>${esc(a.name)}</strong>${origin?'':`<small id="${id}-origin">${esc(COUNTRY[a.country].city)}</small>`}</span>`
  })}
  ${available?'':'<p class="notice warning">Aucun agent disponible pour cette destination.</p>'}
  ${timing}<footer class="deployment-confirm">${deploymentConfirmation(s,type,selectedRows,{scope,locked,message})}</footer>
 </div>`;
}

export function deploymentConfirmation(s,type,selectedRows,{scope='',locked='',message=''}={}){
 const count=selectedRows.length,suffix=count>1?'s':'';
 const feedback=message||locked||`${count} agent${suffix} sélectionné${suffix}`;
 return orderReadings(s,type,selectedRows.map(o=>({a:o.agent,o})))
  +`<p id="${scope?esc(scope)+'-':''}deploymentCount" role="status">${esc(feedback)}</p>`
  +button(count?`Déployer ${count} agent${suffix}`:'Déployer les agents',scope?'workspace-confirm-movement':'confirm-deployment','primary wide',count&&!locked?'':'disabled');
}

// Validate the whole group before staging any order. Travel has no shared
// resource cost; each agent keeps the engine's own duration and modifiers.
export function assignDeployment(s,ids,type,target){
 if(!Array.isArray(ids)||ids.length<1||ids.length>4||new Set(ids).size!==ids.length||!['travel','sneak'].includes(type)||typeof target!=='string'||!Object.hasOwn(COUNTRY,target))throw Error('Déploiement invalide.');
 const agents=ids.map(id=>s.agents.find(a=>a.id===id&&a.faction===s.player));
 if(agents.some(a=>!a))throw Error('Un agent de ce groupe ne vous appartient pas.');
 for(const a of agents){const o=E.options(s,a.id,type,target);if(o.error)throw Error(`${a.name} : ${o.error}`);}
 return agents.map(a=>E.assign(s,a.id,type,target));
}
