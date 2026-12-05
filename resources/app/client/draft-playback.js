// Room snapshots can contain a player's pick and several NPC picks at once.
// Reveal only the confirmed prefix that has reached the board on this client.
export function createDraftPlayback(refresh){
 let session=null,shown=0,timer=null;

 function reset(){
  clearTimeout(timer);
  session=null;shown=0;timer=null;
 }

 function frame(draft,key,announceOpening){
  if(session!==key||shown>draft.picks.length){
   reset();
   session=key;
   shown=announceOpening?0:draft.picks.length;
  }
  if(timer===null&&shown<draft.picks.length){
   shown++;
   timer=setTimeout(()=>{timer=null;refresh();},1800);
  }
  const announcement=timer===null?null:draft.picks[shown-1];
  if(shown===draft.picks.length)return {draft,announcement};
  const picks=draft.picks.slice(0,shown);
  const teams=Object.fromEntries(draft.countries.map(country=>[country,[]]));
  for(const {country,id} of picks)teams[country].push(id);
  return {draft:{...draft,picks,teams},announcement};
 }

 return {frame,reset};
}
