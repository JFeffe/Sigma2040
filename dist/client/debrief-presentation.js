import {formatText,setLocalizedHTML,translateText} from './localization.js?v=251';
import {menuMotionReduced} from './main-menu.js?v=251';
import {button} from './ui.js?v=251';

const openingDuration=1360;
const wipeDuration=120;

export function debriefFrameMarkup(){
 return `<div class="debrief-frame">
  <div class="debrief-radar" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <header class="debrief-header">
   <span class="debrief-counter" aria-live="polite"></span>
   <div class="debrief-heading"><h2 id="turnDebriefTitle" tabindex="-1">Débriefing</h2><span class="debrief-scope"></span></div>
   ${button('Passer','debrief-skip','small','title="Passer le débriefing"')}
  </header>
  <div class="debrief-page">
   <div class="debrief-content"></div>
   <div class="debrief-page-wipe" aria-hidden="true" hidden><i></i><i></i></div>
  </div>
  <footer class="debrief-footer"></footer>
 </div>`;
}

export function updateDebriefFrame(dialog,markup,{turn,scope,index,total}){
 const content=dialog.querySelector('.debrief-content');
 const footer=dialog.querySelector('.debrief-footer');
 const focused=footer.contains(document.activeElement)?document.activeElement.dataset.cmd:null;
 const counter=dialog.querySelector('.debrief-counter');
 const count=formatText('Tour {0} · {1} / {2}',String(turn).padStart(2,'0'),index+1,total);
 if(counter.textContent!==count)counter.textContent=count;
 dialog.querySelector('.debrief-scope').textContent=translateText(scope);
 setLocalizedHTML(content,markup);
 content.scrollTop=0;
 const controls=content.querySelector('.reveal-controls,.milestone-actions');
 footer.replaceChildren(...(controls?.childNodes??[]));
 controls?.remove();
 if(focused){
  const control=[...footer.children].find(el=>el.dataset.cmd===focused)||footer.querySelector('.primary');
  control?.focus({preventScroll:true});
 }
}

export function startDebriefOpening(dialog){
 if(menuMotionReduced())return 0;
 const frame=dialog.querySelector('.debrief-frame');
 frame.style.setProperty('--debrief-opening-duration',`${openingDuration}ms`);
 frame.setAttribute('data-opening','');
 setTimeout(()=>frame.removeAttribute('data-opening'),openingDuration);
 return openingDuration;
}

export function stopDebriefMotion(dialog){
 dialog.querySelector('.debrief-frame')?.removeAttribute('data-opening');
 const mask=dialog.querySelector('.debrief-page-wipe:not([hidden])');
 if(!mask)return;
 mask.hidden=true;
 for(const strip of mask.children)for(const animation of strip.getAnimations())animation.cancel();
}

export async function wipeDebriefPage(dialog,update,finalPage=false){
 const mask=dialog.querySelector('.debrief-page-wipe');
 if(!mask||menuMotionReduced()||!mask.animate){update();return;}
 const strips=[...mask.children];
 const page=mask.parentElement;
 if(finalPage)dialog.querySelector('.debrief-frame').append(mask);
 mask.hidden=false;
 let animations=[];
 function phase(leaving){
  animations.forEach(animation=>animation.cancel());
  animations=strips.map((strip,i)=>{
   const center={transform:'translateX(0)'};
   const sign=(i===0?-1:1)*(leaving?-1:1);
   const outside={transform:`translateX(${sign*105}%)`};
   return strip.animate(leaving?[center,outside]:[outside,center],{
    duration:wipeDuration,fill:'both',easing:leaving?'cubic-bezier(.54,.01,.7,.66)':'cubic-bezier(.22,.65,.28,1)'
   });
  });
  let timer;
  const deadline=new Promise(resolve=>{timer=setTimeout(resolve,wipeDuration+28);});
  return Promise.race([Promise.all(animations.map(animation=>animation.finished)),deadline]).finally(()=>clearTimeout(timer));
 }
 try{
  await phase(false);
  if(update())await phase(true);
 }catch{
  // Leaving or skipping the debrief cancels the mask.
 }finally{
  mask.hidden=true;
  if(finalPage)page.append(mask);
  animations.forEach(animation=>animation.cancel());
 }
}
