import {COUNTRY} from './data.js?v=248';
import {esc,flag,icon} from './ui.js?v=248';
import {travelInProgress} from './engine.js?v=248';
export function agentLocation(a,{compact=false,pin=false,flagOnly=false}={}){
 const moving=travelInProgress(a),from=moving?(a.task.origin||a.country):a.country,to=a.task?.target;
 const location=esc(COUNTRY[from].name)+(moving?' → '+esc(COUNTRY[to].name):'');
 const text=flagOnly?'':`<span>${moving?(compact?'En transit · ':'En transit depuis · '):compact?'':'Position · '}${location}${!moving&&a.country===a.faction?' · QG':''}</span>`;
 return `<span class="agent-deployment" title="${moving?'Trajet en cours':'Pays actuel'} : ${location}">${pin?icon('pin'):''}${flag(from)}${text}</span>`;
}
