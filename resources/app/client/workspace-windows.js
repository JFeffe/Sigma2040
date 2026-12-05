import {countryOnMap} from './operation-map.js?v=252';
import {createFloatingWindows} from './floating-windows.js?v=252';
import {createCountryInquiryController} from './country-inquiry.js?v=252';
import {movementSelection,updateMovement} from './deployment.js?v=252';
import {countryOperationsMarkup,countryOperationModel,floatingAgentMarkup} from './country-operations.js?v=252';
import {COUNTRY,ACTIONS} from './data.js?v=252';
import {visibleTeam} from './cooperative.js?v=252';

// Match the case file footprint in the command view, with room for its three columns.
export function caseWindowRect(vw,vh){
 const width=Math.min(vw-16,Math.max(900,Math.round(vw*.705)));
 const height=vw<760?vh-16:Math.min(vh-16,Math.round(vh*.845));
 return {x:Math.round((vw-width)/2),y:Math.round((vh-height)/2),width,height};
}

export function createGameWorkspace(api){
 const windows=createFloatingWindows();let context=null;
 function refresh(){
  const s=api.state(),next=s?api.context():null;
  if(context!==next){windows.clear();context=next;}
  const active=api.active();windows.setVisible(active);if(!active||!s)return;
  for(const r of windows.values()){
   if(r.kind==='country'){
    if(r.selection.origin&&!s.agents.some(a=>a.id===r.selection.origin&&a.country===r.id)){r.close();continue;}
    r.setHTML(countryOperationsMarkup(s,r.id,r.selection,r.pending?'Confirmation en cours…':api.readOnlyReason()));
   }
   if(r.kind==='agent')r.setHTML(floatingAgentMarkup(s,r.id));
   if(r.controller)r.controller.refreshCountryInquiry();
  }
 }
 function country(id,{type=null,group=null,agent=null,move=false}={}){
  if(!api.active()||!countryOnMap(api.state(),id))return;if(COUNTRY[id].power&&id!==api.state().player){api.selectCountry(id);return;}
  api.showWorld();refresh();
  const actor=agent&&api.state().agents.find(a=>a.id===agent&&a.faction===api.state().player&&a.country===id);
  const key=actor?'agent-orders:'+agent:'country:'+id;
  const title=actor?actor.name+' · '+COUNTRY[id].name:'Pays · '+COUNTRY[id].name;
  const r=windows.open(key,title,{width:760,previousWidth:[520,610],className:'country-operations-window'});
  r.kind='country';r.id=id;
  if(!r.pending){
   r.selection={group,type,agent:actor?.id,origin:actor?.id,boost:false};
   if(move)r.selection.movement=movementSelection(api.state(),id,actor?.id);
  }
  refresh();
 }
 async function inquiry(id,threat=false,agentId=null){
  if(!api.active())return;api.showWorld();refresh();const key=(threat?'threat:':'case:')+id,existing=windows.get(key);
  if(existing){
   windows.open(key,'');
   if(threat&&!existing.pending&&existing.selection.movement){existing.selection.movement=null;existing.selection.message='';refresh();}
   if(agentId)await existing.controller.handleInquiryCommand('inquiry-agent',agentId);
   return;
  }
  const s=api.state(),title=threat?'Menace':'Dossier · '+(s.suspects.find(t=>t.id===id)?.name||id);
  const geometry=threat?{width:760,previousWidth:[520,630]}:{defaultRect:caseWindowRect};
  const r=windows.open(key,title,{...geometry,className:'country-inquiry-modal'});
  r.selection={};
  r.controller=createCountryInquiryController({...api,modal:r.el,setContent:r.setHTML,movement:()=>r.selection.movement,
   movementMessage:()=>r.selection.message,readOnlyReason:()=>r.pending?'Confirmation en cours…':api.readOnlyReason()});
  r.controller.openCountryInquiry(id,threat,agentId);
  if(!r.el.querySelector('.country-inquiry'))r.close();
 }
 async function command(cmd,id,el){
  if(cmd==='workspace-country'){country(id,{type:el?.dataset.type,group:el?.dataset.group,agent:el?.dataset.agent});return true;}
  if(cmd==='country-inquiry'||cmd==='country-threat'||cmd==='suspect'){await inquiry(id,cmd==='country-threat',el?.dataset.agent||null);return true;}
  const root=el?.closest('[data-workspace-window]'),r=root&&windows.get(root.dataset.workspaceWindow);
  if(cmd==='workspace-travel'||cmd==='workspace-deploy'){
   if(api.readOnlyReason()||r?.pending)return true;
   const actor=cmd==='workspace-travel'?api.state().agents.find(a=>a.id===id&&a.faction===api.state().player):null;
   if(cmd==='workspace-travel'&&!actor)return true;
   if(r){
    if(r.selection.movement)return true;
    r.selection.movement=movementSelection(api.state(),actor?.country||id,actor?.id);
    r.selection.message='';refresh();
    r.el.querySelector('.deployment-picker h2')?.focus({preventScroll:true});
   }else country(actor?.country||id,{agent:actor?.id,move:true});
   return true;
  }
  if(!r)return false;
  if(r.pending)return true;
  if(cmd==='workspace-protect'){
   r.selection.movement=null;r.selection.message='';refresh();
   r.el.querySelector('#inquiryActionTitle')?.focus({preventScroll:true});return true;
  }
  if(cmd==='workspace-confirm-movement'){
   const move=r.selection.movement,reason=api.readOnlyReason();if(!move||reason){if(reason)api.notify(reason);return true;}
   const ids=[...r.el.querySelectorAll('.deployment-picker input:checked:not(:disabled)')].map(input=>input.value);
   if(!ids.length)return true;
   r.pending=true;refresh();
   try{await api.submitDeployment(ids,move.type,move.target);move.ids=[];r.selection.message='Déploiement confirmé.';}
   catch(e){r.selection.message=e.message;api.notify(e.message);}
   finally{r.pending=false;refresh();}
   return true;
  }
  if(cmd.startsWith('inquiry-')){await r.controller?.handleInquiryCommand(cmd,id);return true;}
  if(!cmd.startsWith('workspace-'))return false;
  if(cmd==='workspace-action'){
   if(!r.selection.movement&&r.selection.type===id)return true;
   r.selection={group:el.dataset.group,type:id,origin:r.selection.origin,agent:r.selection.origin||r.selection.agent,boost:false};refresh();
   r.el.querySelector('.country-operation-types [aria-selected="true"]')?.focus({preventScroll:true});
  }
  if(cmd==='workspace-proof'){
   r.selection.target=id;r.selection.message='';refresh();
   r.el.querySelector('.country-proof-choice[aria-pressed="true"]')?.focus();
  }
  if(cmd==='workspace-agent'){
   r.selection.agent=id;r.selection.message='';refresh();
   r.el.querySelector('[data-cmd="workspace-agent"][aria-pressed="true"]')?.focus({preventScroll:true});
  }
  if(cmd==='workspace-boost'){
   r.selection.boost=!r.selection.boost;r.selection.message='';refresh();
   r.el.querySelector('[data-cmd="workspace-boost"]')?.focus({preventScroll:true});
  }
  if(cmd==='workspace-confirm'){
   const s=api.state(),m=countryOperationModel(s,r.id,r.selection),row=m.selected,reason=api.readOnlyReason()||row?.reason||(!row?'Agent indisponible.':'');
   if(reason){api.notify(reason);refresh();return true;}
   r.pending=true;refresh();
   try{await api.assign({id:row.a.id,type:m.type,target:row.target,useCredits:!!r.selection.boost});r.selection.message=`${row.a.name} · ${ACTIONS[m.type].name} : ordre confirmé.`;r.selection.agent=null;r.selection.boost=false;}
   catch(e){api.notify(e.message);r.selection.message=e.message;}
   finally{r.pending=false;refresh();}
  }
  return true;
 }
 function change(el){
  const root=el.closest('[data-workspace-window]'),r=root&&windows.get(root.dataset.workspaceWindow);if(!r)return false;
  if(r.pending)return true;
  if(r.selection?.movement&&el.dataset.moveField){
   if(updateMovement(api.state(),r.selection.movement,el)){
    r.selection.message='';refresh();
    if(el.type==='checkbox')r.el.querySelector(`[data-move-field="agent"][value="${CSS.escape(el.value)}"]`)?.focus({preventScroll:true});
   }
   return true;
  }
  if(el.matches('[data-country-target]')){
   r.selection.target=el.value;r.selection.message='';refresh();
   r.el.querySelector('.deployment-route summary')?.focus({preventScroll:true});
  }else r.controller?.handleInquiryChange(el);
  return true;
 }
 return {country,agent:api.openAgent,inquiry,command,change,refresh,readOnlyReason:api.readOnlyReason,clear:()=>windows.clear()};
}
