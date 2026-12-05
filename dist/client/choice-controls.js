import {flag,icon} from './ui.js?v=251';

const controls=new WeakMap();

function controlLabel(select){
 const ids=select.getAttribute('aria-labelledby')?.split(/\s+/)||[];
 const label=select.labels?.[0]?.cloneNode(true);
 label?.querySelectorAll('select,.choice-control').forEach(child=>child.remove());
 return select.getAttribute('aria-label')||ids.map(id=>document.getElementById(id)?.textContent.trim()).filter(Boolean).join(' ')||label?.textContent.trim()||'';
}

function updateSelection(select,view){
 const buttons=[...view.querySelectorAll('button')];
 const selected=buttons.find(button=>button.dataset.index===String(select.selectedIndex));
 const tabStop=selected&&!selected.disabled?selected:buttons.find(button=>!button.disabled);
 for(const button of buttons){
  button.setAttribute('aria-checked',String(button===selected));
  button.tabIndex=button===tabStop?0:-1;
 }
 const detail=view.querySelector('.choice-detail');
 const option=select.options[select.selectedIndex];
 const description=option?.dataset.choiceDetail||'';
 detail.textContent=description;detail.hidden=!description;
}

function selectOption(select,view,button){
 if(button.disabled)return;
 const index=Number(button.dataset.index);
 if(select.selectedIndex===index){
  const route=select.closest('.deployment-route');
  if(route){route.open=false;route.querySelector('summary').focus({preventScroll:true});}
  return;
 }
 const scope=select.closest('dialog')||document;
 const replacement=select.id?'#'+CSS.escape(select.id):select.hasAttribute('data-country-target')?'[data-country-target]':null;
 select.selectedIndex=index;
 updateSelection(select,view);
 select.dispatchEvent(new Event('change',{bubbles:true}));
 if(!button.isConnected&&replacement){
  const next=scope.querySelector(replacement);
  if(next instanceof HTMLSelectElement){
   const closed=next.closest('details:not([open])');
   if(closed)closed.querySelector('summary')?.focus({preventScroll:true});
   else focusChoice(next);
  }
 }
}

function keyChoice(event,select,view){
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
 const buttons=[...view.querySelectorAll('button:not(:disabled)')],at=buttons.indexOf(event.target);
 if(at<0)return;
 event.preventDefault();
 const offset=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;
 const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(at+offset+buttons.length)%buttons.length;
 buttons[next].focus();selectOption(select,view,buttons[next]);
}

function enhance(select){
 if(select.hasAttribute('data-native-select'))return;
 const old=controls.get(select);
 const focused=old?.contains(document.activeElement);
 const view=document.createElement('span');
 view.className=`choice-control${select.classList.contains('country-select')?' choice-countries':''}`;
 const choices=document.createElement('span');choices.className='choice-options';choices.setAttribute('role','radiogroup');
 const label=controlLabel(select);if(label)choices.setAttribute('aria-label',label);
 const description=select.getAttribute('aria-describedby');if(description)choices.setAttribute('aria-describedby',description);
 let group;
 for(const option of select.options){
  if(!option.value&&option.disabled&&select.options.length>1)continue;
  const parent=option.closest('optgroup');
  if(parent&&group!==parent){
   const title=document.createElement('span');title.className='choice-group-title';title.textContent=parent.label;choices.append(title);
  }
  group=parent;
  const button=document.createElement('button');button.type='button';button.className='choice-option';
  button.setAttribute('role','radio');button.dataset.index=option.index;
  button.disabled=select.disabled||option.disabled||!!parent?.disabled;
  if(option.dataset.choiceName){
   const emblem=document.createElement('span');emblem.className='country-option-flag';emblem.setAttribute('aria-hidden','true');
   emblem.innerHTML=flag(option.value);button.append(emblem);
  }
  if(option.dataset.choiceIcon)button.insertAdjacentHTML('beforeend',icon(option.dataset.choiceIcon));
  button.append(option.dataset.choiceName||option.label.trim());
  choices.append(button);
 }
 const detail=document.createElement('span');detail.className='choice-detail';detail.setAttribute('aria-live','polite');
 view.append(choices,detail);
 view.addEventListener('click',event=>{
  const button=event.target.closest('.choice-option');if(!button)return;
  // These controls can be nested in the original select's label.
  event.preventDefault();selectOption(select,view,button);
 });
 view.addEventListener('keydown',event=>keyChoice(event,select,view));
 select.hidden=true;select.classList.add('choice-source');
 old?.remove();select.after(view);controls.set(select,view);
 updateSelection(select,view);
 if(focused)view.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
 return view;
}

export function focusChoice(select){
 const existing=controls.get(select);
 const view=existing?.isConnected?existing:enhance(select);
 (view?.querySelector('[tabindex="0"]')||select).focus({preventScroll:true});
}

export function mountChoiceControls(root){
 root.querySelectorAll('select').forEach(enhance);
 new MutationObserver(records=>{
  const changed=new Set();
  for(const record of records){
   const select=record.target.closest?.('select');if(select)changed.add(select);
   for(const node of record.addedNodes){
    if(node instanceof HTMLSelectElement)changed.add(node);
    node.querySelectorAll?.('select').forEach(item=>changed.add(item));
   }
  }
  for(const select of changed){if(select.isConnected)enhance(select);}
 }).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','selected','label','value']});
}
