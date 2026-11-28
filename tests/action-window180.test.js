import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../dist/client/engine.js';
import {icon} from '../dist/client/ui.js';
import {makeScreens} from '../dist/client/screens.js';
import {actionResources} from '../dist/client/presentation.js';
import {initCountryInquiry,openCountryInquiry,handleInquiryCommand,refreshCountryInquiry} from '../dist/client/country-inquiry.js';

const fresh=()=>E.createGame('FR',['p0','p12','p13','p14'],42);
function dialog(s){
 let html='',locked='';const body={scrollTop:0};
 const modal={open:false,className:'',classList:{contains:c=>modal.className===c},close(){this.open=false;},querySelector(q){return q==='.inquiry-body'?body:q==='.country-inquiry'?{remove(){html='';}}:null;},insertAdjacentHTML(_,value){html+=value;}};
 const previous=globalThis.document;globalThis.document={activeElement:null};
 initCountryInquiry({state:()=>s,modal,readOnlyReason:()=>locked,notify(){},showModal(h,c){html=h;modal.className=c;modal.open=true;},openAgent(){},async assign(p){E.assign(s,p.id,p.type,p.target,p.useCredits);}});
 return {modal,body,html:()=>html,lock(value){locked=value;},restore(){globalThis.document=previous;}};
}
const buttonTag=(html,id)=>html.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>'))?.[0];

test('Dossier shows the success effect above lean details and preserves the disclosure during selection',async()=>{
 const s=fresh(),a=E.team(s)[0],b=E.team(s)[1],t=E.knownTargets(s)[0];a.country=b.country=t.country;a.stats=[5,5,5];a.talents=['informatique'];s.factions.FR.access[t.country]=true;
 const d=dialog(s);
 try{
  openCountryInquiry(t.id);await handleInquiryCommand('inquiry-action','hack');await handleInquiryCommand('inquiry-agent',a.id);
  assert.match(buttonTag(d.html(),'inquiryEffects'),/aria-expanded="false"/);
  assert.match(d.html(),/portfolio-agent-stat[^>]*>[\s\S]*?Habileté 5/);
  assert.match(d.html(),/portfolio-talent[^>]*>[\s\S]*?<b>\+10 %<\/b>/);
  assert.doesNotMatch(d.html(),/inquiry-odds-details/);assert.ok(d.html().includes(icon('research')));
  const mechanics=d.html().match(/<p id="inquiryMechanics"[^>]*>(.*?)<\/p>/s)[1];
  assert.match(mechanics,/preuve brute.*\+1 tour de hack/);assert.doesNotMatch(mechanics,/Habileté|Informatique|talent/i);
  assert.ok(d.html().indexOf('inquiryMechanics')<d.html().indexOf('id="inquiryEffects"'));
  await handleInquiryCommand('inquiry-effects');d.body.scrollTop=125;await handleInquiryCommand('inquiry-agent',b.id);
  assert.match(buttonTag(d.html(),'inquiryEffects'),/aria-expanded="true"/);assert.equal(d.body.scrollTop,125);assert.doesNotMatch(d.html(),/Informatique · absent|decision-box/);
  await handleInquiryCommand('inquiry-action','drone');assert.ok(d.html().includes(icon('module')));assert.match(d.html(),/Module · 1 place/);
  assert.match(d.html().match(/<p id="inquiryMechanics"[^>]*>(.*?)<\/p>/s)[1],/suspects présents sont localisés/);
 }finally{d.restore();}
});

test('Portfolio boost sits below assignment, shows percentages and charges only a confirmed boosted order',async()=>{
 const s=fresh(),a=E.team(s)[0],t=E.knownTargets(s)[0],f=s.factions.FR;a.country=t.country;a.stats=[5,5,5];a.talents=[];f.access[t.country]=true;
 const base=E.options(s,a.id,'collect',t.id),boosted=E.options(s,a.id,'collect',t.id,true),budget=f.budget,d=dialog(s);
 try{
  openCountryInquiry(t.id);await handleInquiryCommand('inquiry-action','collect');
  const footer=d.html().match(/<footer class="inquiry-footer portfolio-order-controls">([\s\S]*?)<\/footer>/)[1];
  assert.match(footer,/data-cmd="inquiry-confirm"[\s\S]*id="inquiryBoost"/);
  assert.ok(footer.includes(icon('boost')));
  assert.ok(footer.includes('<strong>+10 %</strong>'));
  assert.ok(footer.includes('6 crédits'));
  assert.ok(footer.includes(`${base.chance} % → ${boosted.chance} %`));
  assert.doesNotMatch(footer,/Credits charged on assignment|Crédits débités à l’affectation|\bpts\b/i);
  assert.match(d.html(),new RegExp('portfolio-balance" aria-label="Solde">'+budget+' crédits'));
  await handleInquiryCommand('inquiry-boost');assert.match(buttonTag(d.html(),'inquiryBoost'),/aria-pressed="true"/);assert.match(d.html(),new RegExp('<b>'+boosted.chance+' %</b>'));assert.equal(f.budget,budget);
  await handleInquiryCommand('inquiry-boost');assert.match(buttonTag(d.html(),'inquiryBoost'),/aria-pressed="false"/);await handleInquiryCommand('inquiry-confirm');assert.equal(a.task.chance,base.chance);assert.equal(a.task.bonusCredits,0);assert.equal(f.budget,budget);
  E.cancel(s,a.id);openCountryInquiry(t.id);await handleInquiryCommand('inquiry-action','collect');await handleInquiryCommand('inquiry-boost');await handleInquiryCommand('inquiry-confirm');assert.equal(a.task.chance,boosted.chance);assert.equal(a.task.bonusCredits,6);assert.equal(f.budget,budget-6);
 }finally{d.restore();}
});

test('Portfolio shows parallel field and HQ orders in their tabs and keeps prerequisites tied to results',async()=>{
 const s=fresh(),[field,hq]=E.team(s),t=E.knownTargets(s)[0],f=s.factions.FR;
 field.country=t.country;f.access[t.country]=true;
 const proof=s.proofs.find(p=>p.suspect===t.id);
 f.evidence.push({id:proof.id,verified:false,contested:false});
 const d=dialog(s);
 const step=id=>d.html().match(new RegExp('<button[^>]*data-cmd="inquiry-step"[^>]*data-id="'+id+'"[^>]*>[\\s\\S]*?<\\/button>'))?.[0];
 try{
  openCountryInquiry(t.id);
  assert.match(d.html(),/portfolio-parallel[\s\S]*Vérifier une preuve au QG/);
  await handleInquiryCommand('inquiry-agent',field.id);
  await handleInquiryCommand('inquiry-confirm');
  await handleInquiryCommand('inquiry-step','validation');
  await handleInquiryCommand('inquiry-agent',hq.id);
  await handleInquiryCommand('inquiry-confirm');
  assert.equal(hq.task.target,proof.id);
  assert.match(step('proofs'),new RegExp(field.name+'[\\s\\S]*Ordre planifié'));
  assert.match(step('validation'),new RegExp(hq.name+'[\\s\\S]*Ordre planifié'));
  assert.match(step('arrest'),/pending/);
  E.cancel(s,field.id);
  await handleInquiryCommand('inquiry-step','intervention');
  await handleInquiryCommand('inquiry-action','intimidate');
  await handleInquiryCommand('inquiry-confirm');
  assert.match(step('intervention'),/Intimider un intermédiaire/);
  assert.doesNotMatch(step('proofs'),/portfolio-stage-order/);
  assert.ok(d.modal.open);
 }finally{d.restore();}
});

test('Budget loss clears and disables boost without blocking a free base action; caps, read-only and prerequisites retain their reasons',async()=>{
 const s=fresh(),a=E.team(s)[0],t=E.knownTargets(s)[0],f=s.factions.FR;a.country=t.country;a.stats=[5,5,5];a.talents=[];f.access[t.country]=true;
 const d=dialog(s);
 try{
  openCountryInquiry(t.id);await handleInquiryCommand('inquiry-action','collect');await handleInquiryCommand('inquiry-boost');f.budget=0;refreshCountryInquiry();
  assert.match(buttonTag(d.html(),'inquiryBoost'),/disabled/);assert.match(buttonTag(d.html(),'inquiryBoost'),/aria-pressed="false"/);assert.match(d.html(),/portfolio-balance is-insufficient" aria-label="Solde">0 crédits/);assert.match(d.html(),/Budget insuffisant/);await handleInquiryCommand('inquiry-boost');assert.equal(a.task,null);await handleInquiryCommand('inquiry-confirm');assert.equal(a.task.bonusCredits,0);assert.equal(f.budget,0);E.cancel(s,a.id);
  f.budget=18;a.stats[0]=10;a.talents=['enquete'];refreshCountryInquiry();assert.match(buttonTag(d.html(),'inquiryBoost'),/disabled/);assert.match(d.html(),/plafond de 90 %/);await handleInquiryCommand('inquiry-boost');await handleInquiryCommand('inquiry-confirm');assert.equal(a.task.bonusCredits,0);assert.equal(f.budget,18);
  E.cancel(s,a.id);f.access[t.country]=false;openCountryInquiry(t.id);await handleInquiryCommand('inquiry-action','collect');assert.match(d.html(),/accès aux preuves/i);assert.match(d.html(),/is-missing/);
  d.lock('Tour confirmé');refreshCountryInquiry();assert.match(d.html(),/Tour confirmé/);assert.match(buttonTag(d.html(),'inquiryBoost'),/disabled/);await handleInquiryCommand('inquiry-confirm');assert.equal(a.task,null);
 }finally{d.restore();}
});

test('Threat boost shows the current balance and re-enables at six without charging the preview',async()=>{
 const s=fresh(),a=E.team(s)[0],p=E.visiblePlots(s)[0],f=s.factions.FR;
 a.country=p.country;a.stats=[5,5,5];a.talents=[];f.budget=5;
 const d=dialog(s);
 try{
  await handleInquiryCommand('country-threat',p.id);await handleInquiryCommand('inquiry-agent',a.id);
  assert.match(d.html(),/mission-boost-balance is-insufficient"><span>Solde<\/span> <b>5<\/b>/);
  assert.match(buttonTag(d.html(),'inquiryBoost'),/disabled/);
  await handleInquiryCommand('inquiry-boost');assert.match(buttonTag(d.html(),'inquiryBoost'),/aria-pressed="false"/);assert.equal(f.budget,5);
  f.budget=6;refreshCountryInquiry();assert.doesNotMatch(buttonTag(d.html(),'inquiryBoost'),/disabled/);assert.doesNotMatch(d.html(),/mission-boost-balance is-insufficient/);
  const boosted=E.options(s,a.id,'protect',p.country,true).chance;
  await handleInquiryCommand('inquiry-boost');assert.match(buttonTag(d.html(),'inquiryBoost'),/aria-pressed="true"/);assert.equal(f.budget,6);
  await handleInquiryCommand('inquiry-confirm');assert.equal(a.task.type,'protect');assert.equal(a.task.chance,boosted);assert.equal(a.task.bonusCredits,6);assert.equal(f.budget,0);
 }finally{d.restore();}
});

test('Energy and exposure are below the agents and distinguish both outcomes using actual talent reductions',async()=>{
 const s=fresh(),a=E.team(s)[0],t=E.knownTargets(s)[0];a.country=t.country;a.talents=['endurance','infiltration'];
 const d=dialog(s);
 try{
  openCountryInquiry(t.id);await handleInquiryCommand('inquiry-action','drone');
  const html=d.html(),costs=html.slice(html.indexOf('<div class="inquiry-costs"'));
  assert.ok(html.indexOf('class="inquiry-costs"')>html.indexOf('class="inquiry-agents"'));assert.match(costs,/Durée[\s\S]*Énergie[\s\S]*<b class="reading-red">−9<\/b>/);assert.match(costs,/\+8<\/b> <small>réussite<\/small>/);assert.match(costs,/\+15<\/b> <small>échec<\/small>/);
 }finally{d.restore();}
});

test('Operation screen keeps slots, blocked reasons and cancellation while removing the requested explanatory blocks and orders box',()=>{
 const s=fresh(),a=E.team(s)[0];a.country='DE';E.assign(s,a.id,'protect','DE');E.activateTech(s,'relay');E.activateTech(s,'ai');
 const html=makeScreens(s,s.player,null,[],{}).operations();
 assert.match(html,/Modules d’opération/);assert.ok(html.includes(icon('module')));
 assert.match(html,/0 \/ 2 satellites libres/);assert.match(html,/Poste occupé/);
 assert.match(html,/data-cmd="cancel"/);assert.match(html,/data-cmd="cancel-tech"/);assert.match(html,/Le poste du QG est occupé/);
 assert.doesNotMatch(html,/Ordres de l’unité|opération\(s\) en cours|Les ordres se résolvent|CONFIRMER SUR LA CARTE|console-instructions|console-cancel-rule|console-orders/);
 for(const type of ['protect','drone'])assert.match(actionResources(type),/Module · 1 place/);
 assert.match(actionResources('counter'),/Recherche \+2/);
});
