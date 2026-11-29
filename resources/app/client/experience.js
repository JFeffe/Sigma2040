import {languageSettingsMarkup,translateText} from './localization.js?v=250';
import {readStorageItem} from './storage-keys.js?v=250';
import {applyGraphics,graphicsMarkup} from './graphics.js?v=250';
import {musicMarkup} from './music.js?v=250';
import {settingsSelect,settingsSlider,settingsToggle} from './settings-controls.js?v=250';
import {applyTextSize,desktopDisplayMarkup,hasDesktopDisplay} from './desktop-display.js?v=250';
import {playSound,preloadLogoSound} from './sound-cues.js?v=250';
import {threatStatus} from './threat-status.js?v=250';
import {agentReadings,readingChange} from './agent-readings.js?v=250';
import * as E from './engine.js?v=250';
import {COUNTRY,TECH} from './data.js?v=250';
import {proofTitle} from './intelligence.js?v=250';
import {esc,button,portrait,icon} from './ui.js?v=250';
const PREF='shadow-mandate-2040-feedback-settings';
const textSizes=[100,115,130,150];
let prefs={sound:false,volume:25,motion:'system',infoBar:true,textSize:100};
try{
 const saved=JSON.parse(readStorageItem(localStorage,PREF)||'{}');
 prefs={
  sound:saved.sound===true,volume:Number.isFinite(saved.volume)?Math.min(100,Math.max(0,saved.volume)):25,
  motion:saved.motion==='reduced'?'reduced':'system',infoBar:saved.infoBar!==false,
  textSize:textSizes.includes(saved.textSize)?saved.textSize:100
 };
}catch{}
let baseline=null,notices=[],resourceChanges={},agentChanges={},budgetSlot=null,expires=0;
let threatCampaign=null;
const warnedThreats=new Set();
const signed=n=>(n>0?'+':'−')+Math.abs(Math.round(n*100)/100);
export function feedbackSnapshot(s){
 const f=s.factions[s.player],modules={};
 for(const [slot,occupant] of E.moduleSlots(s).entries())if(occupant?.t)modules[occupant.t.id]=slot;
 for(const module of E.headquartersSupports(s))modules[module.id]='hq';
 return {
  campaign:`${s.seed}:${s.player}`,turn:s.turn,log:s.logId,modules,
  resources:{budget:f.budget,confidence:f.confidence,score:f.score,crisis:s.crisis},
  agents:Object.fromEntries(s.agents.filter(a=>a.faction===s.player).map(a=>[a.id,{name:a.name,energy:100-a.fatigue,exposure:a.exposure,status:a.status}])),
  proofs:Object.fromEntries(f.evidence.map(e=>[e.id,e.contested?'discarded':e.verified?'verified':'pending']))
 };
}
export function feedbackDiff(before,after){
 const resources={},agents={},proofs=[],alerts=[];if(!before||before.campaign!==after.campaign)return {resources,agents,proofs,alerts};
 for(const [k,v] of Object.entries(after.resources))if(v!==before.resources[k])resources[k]=v-before.resources[k];
 for(const [id,a] of Object.entries(after.agents)){
  const old=before.agents[id];if(!old)continue;
  const energy=a.energy-old.energy,exposure=a.exposure-old.exposure;
  if(energy||exposure)agents[id]={energy,exposure};
  const previous=E.exposurePenalty(old),penalty=E.exposurePenalty(a);
  if(penalty>previous)alerts.push({kind:'exposure',agentId:id,exposure:a.exposure,text:`${a.name} · seuil d’exposition franchi. −${penalty} points aux passages clandestins, arrestations et extractions.`});
  if(a.status!==old.status&&['captured','dead','injured'].includes(a.status))alerts.push({kind:'condition',agentId:id,status:a.status,text:`${a.name} · ${a.status==='captured'?'capturé : organiser une extraction.':a.status==='dead'?'décédé : un poste est vacant.':'blessé : soins au QG recommandés.'}`});
 }
 for(const [id,status] of Object.entries(after.proofs))if(before.proofs[id]!==status)proofs.push({id,status,fresh:!before.proofs[id]});
 return {resources,agents,proofs,alerts};
}
export function resetExperience(){baseline=null;notices=[];resourceChanges={};agentChanges={};budgetSlot=null;threatCampaign=null;warnedThreats.clear();}
export function trackThreatCues(s){
 if(s.ended)return;
 const campaign=`${s.seed}:${s.player}`;
 if(threatCampaign!==campaign){threatCampaign=campaign;warnedThreats.clear();}
 const due=threatStatus(s).uncovered.filter(p=>p.turn===s.turn&&!warnedThreats.has(p.id));
 if(!due.length)return;
 for(const plot of due)warnedThreats.add(plot.id);
 playCue('imminent');
}
function moduleBudgetSlot(before,after,amount){
 if(!amount||!before||before.campaign!==after.campaign||before.turn!==after.turn)return null;
 const [from,to]=amount>0?[after.modules,before.modules]:[before.modules,after.modules];
 const changed=Object.keys(to).filter(id=>!Object.hasOwn(from,id));
 if(changed.length!==1)return null;
 return to[changed[0]];
}
export function trackExperience(s){const next=feedbackSnapshot(s),old=baseline,diff=feedbackDiff(baseline,next);baseline=next;
 if(Object.keys(diff.resources).length||Object.keys(diff.agents).length||old?.turn!==next.turn||old?.campaign!==next.campaign){
  resourceChanges=diff.resources;
  agentChanges=diff.agents;
  budgetSlot=moduleBudgetSlot(old,next,diff.resources.budget);
  expires=Date.now()+7000;
 }
 const added=diff.proofs.map(p=>{const proof=s.proofs.find(e=>e.id===p.id);return {key:'proof:'+p.id,kind:'proof',proofId:p.id,status:p.status,turn:s.turn,text:`${p.status==='verified'?'Preuve vérifiée':p.status==='discarded'?'Pièce écartée': 'Nouvelle pièce · à vérifier'} — ${proofTitle(proof)}`};});
 for(const a of diff.alerts)added.push({...a,key:a.kind+':'+a.agentId,turn:s.turn});
 for(const item of added){notices=notices.filter(n=>n.key!==item.key);notices.push(item);}
 notices=notices.filter(n=>n.kind!=='proof'||s.factions[s.player].evidence.some(e=>e.id===n.proofId)).slice(-16);
 const incoming=old?E.visibleLogs(s).filter(l=>l.id>old.log):[];if(diff.alerts.length||incoming.some(l=>l.type==='danger'))playCue('alert');else if(diff.proofs.length||incoming.some(l=>l.type==='clue'))playCue('discovery');
}
export function dismissNotices(){notices=[];}
export function evidenceFreshness(id){const n=notices.find(n=>n.proofId===id);return n?`<span class="proof-update">${n.status==='pending'?'NOUVELLE PIÈCE':n.status==='verified'?'VÉRIFICATION TERMINÉE':'PIÈCE ÉCARTÉE'}</span>`:'';}
const exposureNoticeReading=n=>n.kind==='exposure'?agentReadings(n,{exposureOnly:true,compact:true,help:false}):'';
export function feedbackNotices(){return notices.length?`<details class="feedback-notices"><summary>${icon('radar')} ${notices.length} nouveauté${notices.length>1?'s':''} à consulter${notices.some(n=>n.kind!=='proof')?' · Attention requise':''}</summary><div class="feedback-notice-list">${notices.map(n=>`<article class="feedback-notice ${n.kind==='proof'?'':'attention'}"><div><small class="activity-meta">Reçu au tour ${n.turn}</small><p>${esc(n.text)}</p>${exposureNoticeReading(n)}</div>${n.kind==='proof'?button('Ouvrir la pièce','proof','small',`data-id="${esc(n.proofId)}"`):n.status==='dead'?button('Recruter un remplaçant','recruit','small'):button('Voir le dossier','select-agent','small',`data-id="${esc(n.agentId)}"`)}</article>`).join('')}${button('Marquer comme consulté','dismiss-feedback','small')}</div></details>`:'';}
export function paintResourceFeedback(){
 if(Date.now()>expires)return;
 const targets={budget:'[data-resource="budget"]',confidence:'[data-resource="confidence"]',score:'[data-resource="score"]',crisis:'[data-resource="crisis"]'};
 for(const [key,value] of Object.entries(resourceChanges)){
  const atModule=key==='budget'&&budgetSlot!==null;
  const node=document.querySelector(atModule?`.console-slot[data-tech-slot="${budgetSlot}"]`:targets[key]);
  const label=atModule?(Math.abs(value)===1?' crédit':' crédits'):key==='confidence'?' confiance':'';
  appendDelta(node,value,key==='crisis',label);
 }
 for(const [id,change] of Object.entries(agentChanges)){for(const card of document.querySelectorAll('.agent-card'))if(card.dataset.id===id&&change.energy)appendDelta(card.querySelector('.compact-energy'),change.energy,false,' énergie','energy');}
}
function appendDelta(node,value,inverse,label,kind){
 if(!node||node.querySelector(`[data-delta-label="${label}"]`))return;
 const tag=document.createElement('span');tag.className='resource-delta '+((value>0)!==inverse?'good':'danger');tag.dataset.deltaLabel=label;
 if(kind)tag.innerHTML=readingChange(kind,value);
 else tag.textContent=signed(value);
 if(label)tag.append(' '+translateText(label.trim()));
 node.append(tag);setTimeout(()=>tag.remove(),Math.max(0,expires-Date.now()));
}
export function reportUpdates(s,scope='all'){
 const labels={budget:'Crédits',confidence:'Confiance',score:'Prestige',crisis:'Crise'};
 const effects=Object.entries(resourceChanges).filter(([key])=>scope==='all'||(scope==='world'?key==='crisis':key!=='crisis'))
  .map(([key,value])=>`<span class="effect ${(value>0)!==(key==='crisis')?'good':'danger'}"><strong>${signed(value)}</strong> <span>${labels[key]}</span></span>`).join('');
 const notes=notices.filter(n=>scope!=='world'&&n.turn===s.turn)
  .map(n=>`<p class="${n.kind==='proof'?'':'attention'}">${esc(n.text)}</p>${exposureNoticeReading(n)}`).join('');
 return effects||notes?`<div class="report-updates">${effects?`<div class="result-effects">${effects}</div>`:''}${notes}</div>`:'<p class="turn-report-quiet">Aucun changement</p>';
}
export function activityLinks(s,l){
 const links=[];const own=s.agents.filter(a=>a.faction===s.player).find(a=>l.text.includes(a.name));if(own)links.push({cmd:'select-agent',id:own.id,label:'Dossier '+own.name});
 const target=E.knownTargets(s).find(t=>l.text.includes(t.name));if(target)links.push({cmd:'suspect',id:target.id,label:'Dossier '+target.name});
 const country=Object.values(COUNTRY).find(c=>l.text.includes(c.city));if(country)links.push({cmd:'map-country',id:country.id,label:country.city});
 return links;
}
export function activityRows(s,logs,compact=false){return logs.map(l=>{const a=s.agents.filter(a=>a.faction===s.player).find(a=>l.text.includes(a.name)),links=activityLinks(s,l),tone=['danger','warning'].includes(l.type)?'attention':l.type==='clue'?'discovery':'';return `<article class="activity-row ${tone} ${compact?'compact':''}"><div class="activity-avatar">${a?portrait(a):icon(l.type==='clue'?'file':l.type==='move'?'plane':l.type==='score'?'seal':'radar')}</div><div class="activity-copy"><span class="activity-meta">Tour ${l.turn} · ${l.faction?'Unité':'Mondial'}${l.type==='danger'?' · ALERTE':l.type==='clue'?' · RENSEIGNEMENT':''}</span><p>${esc(l.text)}</p>${links.length?`<div class="activity-links">${links.map(x=>button(x.label,x.cmd,'small',`data-id="${esc(x.id)}"`)).join('')}</div>`:''}</div></article>`;}).join('');}
export function transmission(r){
 if(r.condition==='dead'||r.condition==='captured')return '';
 if(r.condition==='injured')return 'Je suis blessé. Besoin de soins dès le retour.';
 if(r.status==='INTERROMPUE')return 'La situation a changé. En attente de nouveaux ordres.';
 if(r.status==='ÉCHEC')return r.agentId==='p15'?'Ça bloque. Il me faut une autre approche.':'Opération compromise. Je n’ai pas obtenu le résultat attendu.';
 const specific={travel:'Sur place. Liaison établie.',sneak:'Passage effectué. Je suis sur place, exposition remise à zéro.',rest:'Repos terminé. Prêt pour la suite.',fieldRest:'Repos terminé. Je reprends la liaison.',heal:'Soins terminés. Prêt à reprendre.',hide:'Profil bas terminé. Liaison rétablie.',findSafehouse:'Planque trouvée. Je peux récupérer ici.',arrest:'Cible en détention.',rescue:'Extraction réussie. Notre agent est libre.'};
 if(specific[r.type])return specific[r.type];
 const lines={p25:['Rapport transmis. Personne n’a posé de questions.','Mission terminée. La voie est libre.'],p26:['Compte rendu transmis. Je reste sur place.','Mission terminée. L’équipe peut compter sur moi.'],p23:['Rapport transmis. Les prochaines étapes sont prêtes.','Opération terminée. Je prépare la suite.'],p24:['Compte rendu envoyé. On fait le point ensemble.','Mission terminée. Je reste à l’écoute.'],p22:['Rapport transmis. Les indices concordent.','Mission terminée. Je reste sur la piste.'],p21:['Compte rendu transmis. Nos interlocuteurs attendent la suite.','Mission terminée. Les dispositions nécessaires ont été prises.'],p20:['Rapport envoyé. Tout est sous contrôle.','Opération terminée. Je reste en veille.'],p19:['Livraison effectuée. Les détails sont dans mon rapport.','Objectif atteint. Je garde un œil sur la route.'],p0:['Compte rendu transmis. À vous de jouer.','Résultat confirmé. Je reste à votre disposition.'],p12:['Compte rendu envoyé. Quelle est la suite ?','Objectif de mission atteint.'],p13:['C’est fait. Le résultat est dans le dossier.','Compte rendu transmis. On passe à la suite ?'],p14:['Terminé. En attente.','Mission accomplie.'],p15:['Rapport envoyé. Tout est dedans.','Terminé. Je reste joignable sur le canal.'],p18:['Affaire réglée. Vous trouverez les détails dans mon rapport.','Compte rendu envoyé. Je reste en contact.'],p17:['Rapport transmis. Les faits sont dans le dossier.','Opération terminée. Je prépare la suite.'],p16:['Résultat transmis. Je reste attentive.','Compte rendu envoyé au commandement.']};
 const choices=lines[r.agentId]||['Compte rendu transmis.','Opération terminée. En attente des ordres.'];return choices[r.turn%choices.length];
}
export function applyPreferences(){
 applyGraphics();
 if(typeof document==='undefined')return;
 document.documentElement.classList.toggle('reduce-feedback',prefs.motion==='reduced');
 document.documentElement.toggleAttribute('data-hide-info-bar',!prefs.infoBar);
 applyTextSize(prefs.textSize);
}
export function updatePreference(key,value){
 if(key==='sound')prefs.sound=!!value;
 if(key==='volume')prefs.volume=Math.max(0,Math.min(100,Number(value)||0));
 if(key==='motion')prefs.motion=value==='reduced'?'reduced':'system';
 if(key==='infoBar')prefs.infoBar=!!value;
 if(key==='textSize'&&textSizes.includes(Number(value)))prefs.textSize=Number(value);
 try{localStorage.setItem(PREF,JSON.stringify(prefs));}catch{}
 if(key==='sound'||key==='volume')preloadLogoCue();
 applyPreferences();
}
export function settingsMarkup({tab='general',saves='',navigation=''}={}){
 const panels=[['general','Général'],['display','Affichage'],['audio','Audio'],['saves','Sauvegardes']];
 const contents={
  general:`${languageSettingsMarkup()}<section class="option-group">
   <h3>Interface</h3>
   ${settingsToggle('showInfoBar','Afficher la barre Info',prefs.infoBar)}
  </section>${navigation}`,
  display:`<section class="option-group">
   <h3>Interface</h3>
   ${settingsSelect('textSize','Taille du texte',textSizes.map(size=>[size,size+' %']),prefs.textSize)}
   ${settingsSelect('feedbackMotion','Animations de l’interface',[
    ['system','Suivre les préférences de l’appareil'],['reduced','Réduire les animations']
   ],prefs.motion)}
  </section>${graphicsMarkup(hasDesktopDisplay())}${desktopDisplayMarkup()}`,
  audio:`${musicMarkup()}<section class="option-group">
   <h3>Effets sonores</h3>
   ${settingsToggle('feedbackSound','Activer les effets sonores',prefs.sound)}
   ${settingsSlider('feedbackVolume','Volume des effets',prefs.volume,prefs.sound)}
   <div class="option-actions">${button('Écouter un signal','test-sound','small',prefs.sound?'':'disabled')}</div>
  </section>`,
  saves:saves||'<p class="option-note">Les sauvegardes de campagne sont accessibles depuis le menu principal.</p>'
 };
 return `<div class="settings-modal">
  <header class="settings-header"><h2 id="settingsTitle" tabindex="-1">${navigation?'Options':'Paramètres'}</h2></header>
  <nav class="settings-tabs" role="tablist" aria-label="Catégories de paramètres">
   ${panels.map(([id,label])=>button(label,'settings-tab','small',
    `id="settings-tab-${id}" data-id="${id}" role="tab" aria-selected="${id===tab}" aria-controls="settings-${id}" tabindex="${id===tab?0:-1}"`)).join('')}
  </nav>
  <div class="settings-content">
   ${panels.map(([id])=>`<section id="settings-${id}" data-settings-panel="${id}" role="tabpanel"
    aria-labelledby="settings-tab-${id}" ${id===tab?'':'hidden'}>${contents[id]}</section>`).join('')}
  </div>
 </div>`;
}
export function preloadLogoCue(){
 if(prefs.sound&&prefs.volume>0)preloadLogoSound();
}

export function playCue(kind='transmission'){
 if(!prefs.sound||prefs.volume===0||typeof window==='undefined'||document.hidden)return;
 return playSound(kind,prefs.volume/100);
}

export function techUnavailable(s,id){return s.ended?'Campagne terminée.':E.techCapacityError(s,id)||(s.factions[s.player].budget<TECH[id].cost?`Il manque ${TECH[id].cost-s.factions[s.player].budget} crédit(s).`:'');}
