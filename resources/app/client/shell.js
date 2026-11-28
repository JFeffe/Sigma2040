import {operationCountries} from './operation-map.js?v=248';
import {isNpcTutorial} from './tutorial-mode.js?v=248';
import {isTutorial,tutorialObjective} from './tutorial-rules.js?v=248';
import {inquiryIndicator} from './inquiry-notifications.js?v=248';
import {threatStatus} from './threat-status.js?v=248';
import {campaignRules} from './campaign-rules.js?v=248';
import {clockMarkup} from './campaign-clock.js?v=248';
import {newsTicker} from './news.js?v=248';
import {funding,moduleSlots,headquartersOccupants,governmentOptions,visiblePlots} from './engine.js?v=248';
import {COUNTRY} from './data.js?v=248';
import {icon,button,flag,brand,formatScore,esc} from './ui.js?v=248';
export function navigationAvailability(state,unreadInquiry=false,dismissed={}){
 if(state.ended||isTutorial(state)&&!isNpcTutorial(state))return {};
 const count=threatStatus(state).uncovered.length;
 const satellites=moduleSlots(state).filter(slot=>!slot).length,qg=!!headquartersOccupants(state).length;
 const free=satellites+Number(!qg);
 const government=!governmentOptions(state,'funding').error||!governmentOptions(state,'medical').error||operationCountries(state).some(c=>!governmentOptions(state,'diplomacy',c.id).error);
 const alerts={inquiry:inquiryIndicator(state,unreadInquiry),threats:count?{badge:String(count),label:`${count} menace${count>1?'s':''} non couverte${count>1?'s':''} par votre pays`,tone:'threats'}:null,operations:free?{badge:String(free),label:`${satellites} / 2 satellites libres · ${qg?'QG occupé':'QG libre'}`,tone:'modules'}:null,government:government?{badge:'!',label:'Au moins une faveur gouvernementale disponible',tone:'favors'}:null};
 for(const id of Object.keys(alerts))if(dismissed[id]){if(id==='threats'&&alerts[id])alerts[id]={...alerts[id],quiet:true};else alerts[id]=null;};return alerts;
}
export function gameShell(state,view,content,saveWarning,background='',unreadInquiry=false,dismissed={}){
 const danger=crisisAlert(state);
 const availability=navigationAvailability(state,unreadInquiry,dismissed),f=state.factions[state.player],tabs=[['world','world','Monde'],['inquiry','file','Enquête'],['threats','shield','Menaces'],['operations','module','Module'],['government','shield','Gouvernement'],['diplomacy','seal','Diplomatie'],['agents','people','Agents'],['journal','clock','Journal']];
 return `<div style="${isTutorial(state)?'--training-agents:'+Math.max(1,state.agents.filter(a=>a.faction===state.player&&!['dead','retired'].includes(a.status)).length):''}" class="command-deck obsidian-deck immersive-deck ${isTutorial(state)?'tutorial-deck':''} ${isNpcTutorial(state)?'npc-training':''} ${danger?'crisis-emergency':''} ${view==='world'?'world-active':'menu-active'}">${background?`<div class="world-backdrop">${background}</div>`:''}
  <header class="deck-header">
   <div class="deck-brand">${brand()}</div>
   <div class="deck-status" aria-label="Situation de la campagne">
    <div class="resource" data-resource="budget">
     <span class="division-flag" data-country-tooltip="${esc(COUNTRY[state.player].name)}">${flag(state.player)}</span>
     <span>+${funding(f).income}/TOUR</span><strong>${f.budget}<small> crédits</small></strong>
    </div>
    <button class="resource government-button" data-resource="confidence" data-cmd="nav" data-id="government" title="Confiance du gouvernement"><span>CONFIANCE</span><strong>${f.confidence}<small>%</small></strong></button>
    <div class="resource prestige-resource" data-resource="score"><span>PRESTIGE</span><strong>${formatScore(f.score)}<small> pts</small></strong></div>
    <div class="crisis-block ${danger?'crisis-critical':''}" data-resource="crisis"><span title="Crise mondiale">CRISE <small>+${campaignRules(state).crisisPerTurn}/TOUR</small></span><strong>${state.crisis}%</strong><i><b style="width:${state.crisis}%"></b></i></div>
    <div class="turn-block"><span>TOUR</span><strong>${String(state.tutorial?.mission==='simulation'?Math.min(10,state.turn):state.turn).padStart(2,'0')}<small>${state.tutorial?.mission==='simulation'?' / 10':isTutorial(state)&&!isNpcTutorial(state)?state.tutorial.mission==='arrest'?' / 6':'':' / '+campaignRules(state).maxTurns}</small></strong></div>
   </div>
   ${clockMarkup(state)}<div class="deck-system">${button(state.ended?'Voir le bilan':state.event?'Communication':`Terminer le tour ${icon('arrow')}`,'advance','primary',isTutorial(state)&&!state.ended&&(tutorialObjective(state).done||tutorialObjective(state).failed)?'disabled':'')}${button(icon('help'),'open-wiki','system-button',`aria-label="Wiki opérationnel" aria-expanded="${view==='wiki'}" aria-keyshortcuts="Control+Space"`)}${button(icon('settings'),'settings','system-button','aria-label="Paramètres"')}${button('Menu','main-menu','new-game-button','aria-label="Menu principal"')}</div>
   ${newsTicker(state)}${danger?`<section class="crisis-alert" role="alert"><span>${icon('shield')} <strong>ALERTE ROUGE · ${state.crisis} %</strong><span>${danger}</span></span>${button('Voir les menaces','nav','small','data-id="threats"')}</section>`:''}
  </header>
  <div class="deck-workspace">
   <nav class="deck-nav" aria-label="Sections du jeu">${tabs.map(([id,ico,name])=>`<button class="deck-tab ${view===id?'active':''} ${availability[id]&&!availability[id].quiet?'nav-available nav-'+availability[id].tone:''}" aria-label="${esc(availability[id]?name+' · '+availability[id].label:name)}" data-cmd="nav" data-id="${id}" ${view===id?'aria-current="page"':''}>${availability[id]?`<b class="nav-availability-badge" aria-hidden="true">${availability[id].badge}</b>`:''}${icon(ico)}<span>${name}${id==='diplomacy'&&!dismissed.diplomacy&&(state.requests||[]).some(r=>r.status==='pending')?' · '+state.requests.filter(r=>r.status==='pending').length:''}</span></button>`).join('')}</nav>
   <div class="deck-content">
    ${state.event?`<div class="pending-communication"><span>${icon('people')}<strong>Communication en attente</strong><span>${esc(state.event.title)}</span></span>${button('Reprendre la communication','communication','primary small')}</div>`:''}
    <main class="deck-main view-${view}">
     ${state.ended?`<div class="campaign-banner ${state.ended}">${icon(state.ended==='victory'?'seal':'shield')} Campagne terminée · ${state.ended==='victory'?'Victoire collective':'Fracture l’emporte'} ${button('Consulter le bilan','ending','small')}</div>`:''}
     ${saveWarning&&isTutorial(state)?'<div class="notice warning">Progression de formation non enregistrée. Gardez cette page ouverte.</div>':saveWarning?'<div class="notice warning">Sauvegarde locale indisponible. Ouvrez Sauvegardes pour exporter la partie ouverte.</div>':''}
     ${content}
    </main>
   </div>
  </div>
  <footer><span>${icon('lock')} ${saveWarning?'SAUVEGARDE INDISPONIBLE':'CANAL SÉCURISÉ · SAUVEGARDE LOCALE'}</span><span>DIVISION ${state.player} / ${state.agents.filter(a=>a.faction===state.player&&!['dead','retired'].includes(a.status)).length} AGENT(S)</span><span>SIGMA NETWORK / 2040</span></footer>
 </div>`;
}

export function crisisAlert(s){if(s.ended)return '';const passive=campaignRules(s).crisisPerTurn,uncovered=visiblePlots(s).filter(p=>p.turn===s.turn&&!Object.values(s.factions).some(f=>(f.defense[p.country]||0)>=p.turn));if(s.crisis+passive+uncovered.length*30>=100)return 'Défaite possible à cette fin de tour. Interceptez les attaques ou réduisez la crise par une arrestation.';if(s.crisis>=80)return 'La crise approche de 100 %. Protégez les pays menacés et accélérez les arrestations.';return '';}
