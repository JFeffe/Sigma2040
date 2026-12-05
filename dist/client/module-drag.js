import {requestGameFrame,cancelGameFrame} from './frame-clock.js?v=251';

export function mountModuleDrag(root){
 let drag=null,frame=0;
 const activation=card=>card.querySelector('[data-cmd="tech"]:not(:disabled)');
 const dropSlot=(x,y,card)=>{
  const slot=document.elementFromPoint(x,y)?.closest('[data-tech-drop]');
  return slot?.dataset.techArea===card.dataset.techArea?slot:null;
 };

 function clear(){
  if(!drag)return;
  const {pointer,card,ghost,slot}=drag;
  drag=null;
  cancelGameFrame(frame);frame=0;
  if(root.hasPointerCapture(pointer))root.releasePointerCapture(pointer);
  slot?.classList.remove('drag-over');
  card.classList.remove('module-in-hand');
  ghost?.remove();
  document.documentElement.classList.remove('module-dragging');
 }

 function move(){
  frame=0;
  if(!drag?.card.isConnected){clear();return;}
  const {x,y,offsetX,offsetY,width,height,ghost,scroller}=drag;
  const bounds=scroller.getBoundingClientRect();
  if(x>=bounds.left&&x<=bounds.right&&y>=bounds.top&&y<=bounds.bottom){
   const scroll=scroller.scrollTop;
   const step=y<bounds.top+32?-10:y>bounds.bottom-32?10:0;
   scroller.scrollTop+=step;
   if(scroller.scrollTop!==scroll)frame=requestGameFrame(move);
  }
  const slot=dropSlot(x,y,drag.card);
  if(slot!==drag.slot){
   drag.slot?.classList.remove('drag-over');
   slot?.classList.add('drag-over');
   drag.slot=slot;
  }
  const socket=slot?.querySelector('.module-socket'),well=socket?.getBoundingClientRect();
  const inset=well?socket.clientLeft+parseFloat(getComputedStyle(socket).paddingLeft):0;
  ghost.classList.toggle('module-aligned',!!well);
  ghost.style.inlineSize=(well?well.width-2*inset:width)+'px';
  ghost.style.blockSize=(well?well.height-2*inset:height)+'px';
  const left=well?well.x+inset:x-offsetX;
  const top=well?well.y+inset:y-offsetY;
  ghost.style.transform=`translate3d(${left}px,${top}px,0)`;
 }

 root.addEventListener('pointerdown',event=>{
  if(drag||!event.isPrimary||event.button!==0||event.target.closest('button,summary,a,select,label,input'))return;
  const card=event.target.closest('[data-tech-drag]');
  if(!card||!activation(card)||event.pointerType==='touch'&&!event.target.closest('.support-offer-copy'))return;
  const scroller=card.closest('.deck-main');
  if(!scroller)return;
  const bounds=card.getBoundingClientRect();
  drag={card,scroller,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,
   offsetX:event.clientX-bounds.x,offsetY:event.clientY-bounds.y,width:bounds.width,height:bounds.height};
 });
 window.addEventListener('pointermove',event=>{
  if(drag?.pointer!==event.pointerId)return;
  if(!drag.card.isConnected){clear();return;}
  drag.x=event.clientX;drag.y=event.clientY;
  if(!drag.ghost){
   if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<6)return;
   const ghost=drag.card.cloneNode(true);
   ghost.classList.add('module-drag-ghost');
   ghost.removeAttribute('data-tech-drag');
   // Keep the drag preview out of the original radio group.
   for(const radio of ghost.querySelectorAll('input[type="radio"]'))radio.removeAttribute('name');
   ghost.setAttribute('aria-hidden','true');
   ghost.inert=true;
   ghost.style.inlineSize=drag.width+'px';
   ghost.style.blockSize=drag.height+'px';
   ghost.style.setProperty('--support-tone',getComputedStyle(drag.card).getPropertyValue('--support-tone'));
   root.append(ghost);
   drag.ghost=ghost;
   drag.card.classList.add('module-in-hand');
   document.documentElement.classList.add('module-dragging');
   root.setPointerCapture(event.pointerId);
  }
  if(!frame)frame=requestGameFrame(move);
 });
 window.addEventListener('pointerup',event=>{
  if(drag?.pointer!==event.pointerId)return;
  const target=drag.ghost&&dropSlot(event.clientX,event.clientY,drag.card);
  const confirm=target&&drag.card.isConnected&&activation(drag.card);
  clear();
  if(confirm){
   const previousSlot=confirm.dataset.slot;
   confirm.dataset.slot=target.dataset.techDrop;
   try{confirm.click();}finally{
    if(previousSlot===undefined)delete confirm.dataset.slot;
    else confirm.dataset.slot=previousSlot;
   }
  }
 });
 window.addEventListener('pointercancel',event=>{if(drag?.pointer===event.pointerId)clear();});
 window.addEventListener('blur',clear);
 window.addEventListener('keydown',event=>{if(event.key==='Escape')clear();});
}
