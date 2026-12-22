(function(root){
'use strict';
const VERSION='0.5-second-look', EN=true;
const opt=(id,label)=>({id,label});
const profiles=[
 {id:'a',stop:7,agenda:'Get off at East Gate to pick up his repaired glasses from a locker.',discomfort:'His right cuff is soaked. Water drips from it.',phone:'A locker code, good until 11:30 tonight.'},
 {id:'b',stop:9,agenda:'Ride to the end of the line and catch the last train.',discomfort:'His right leg has gone numb. He needs to stand for a while.',phone:'A transit map with an exit marked East Gate.'},
 {id:'c',stop:9,agenda:'Ride to the end of the line, then head home.',discomfort:'A draft slips in through the window. He keeps his right hand over the gap.',phone:'A message from home. “Did you get the bread?”'}
];
const stops=['West Street','Bell Tower','Riverbank','East Gate','Willow Bridge'];
const station=[0,0,0,0,1,2,3,3,4];
const titles=['An empty seat','The window','A sudden stop','Before the doors open','Bell Tower','A receipt','East Gate','A row of empty seats','Willow Bridge'];
const times=['23:17','23:18','23:19','23:20','23:20','23:22','23:25','23:26','23:28'];
const environments=[
 'You take the aisle seat and rest your bag on your knees.\nA stranger sits by the window.',
 'Outside, it gets dark. In the glass, your shoulders almost touch.',
 'The driver hits the brakes. Your bag slides halfway off your lap.',
 'Someone up front rings the bell. Bell Tower is next.',
 'The doors open. Someone from the back gets off.',
 'Past Riverbank, the bus takes a turn.\nA receipt slips from his pocket and skids to the tip of your shoe.',
 '“East Gate.” The doors open behind you.',
 'The bus pulls away from East Gate. A row of seats opens up across the aisle.',
 'Willow Bridge. The doors open. Your stop.'
];
const actionText={
 glance:'He glances at you, then looks down again.',shift:'He draws in his elbow and shifts toward the window.',
 make_room:'He tucks his legs in tight.',fold_phone:'He lays his phone face down on his lap and turns toward the aisle.',
 phone:'He looks down and swipes his phone.',check_stop:'He looks up at the next stop on the display.',
 stand_aside:'He gets up all at once, turns sideways, and stops in front of his seat.',
 hold:'He holds the rail and stays where he is.',sit_back:'He lets go and sits back down by the window.',
 move_across:'He takes a seat across the aisle.',stay:'He stays still.',
 brace_rail:'His hand sweeps past you and grabs the rail.',brace_seat:'He grips the edge of the seat.',
 recover_ticket:'He bends down, picks up the receipt, and smooths out the creases.',wait_ticket:'His eyes settle on the receipt. His hand is still by his pocket.',
 search:'He pats his pocket twice and looks under the seat.',miss:'He’s still facing the doors. No reply.',
 npc_exit:'He slips past you and gets off at East Gate. One more stop for you.',
 player_exit:'You get off at Willow Bridge. The bus pulls away with him still on it.'
};
const kinds=['unknown','space','exit','contact','private'];
const forecasts=['stay','adjust','reach_out','leave'];
function initial(seed=0){
 return {version:VERSION,seed,profile:{...profiles[Math.abs(seed)%3]},turn:0,impression:'unknown',
  impressionSource:null,position:'seated',playerPosition:'seated',ticket:'pocket',lookUsed:false,
  history:[],opening:null,lastDecision:null,done:false,ending:null,pending:null};
}
function directed(id){return ['ask','return','point','nod','thanks'].includes(id);}
function classify(id){
 if(directed(id))return 'reach_out';
 if(id==='leave')return 'leave';
 return ['bag','feet','stand','space','steady','sit_back','rescue','pin','release'].includes(id)?'adjust':'stay';
}
function actions(s){
 const up=s.playerPosition==='standing', both=up && s.position==='standing';
 const offer=opt('return','Hold the receipt out to him'),point=opt('point','Point out the receipt');
 switch(s.turn){
  case 0:return [opt('bag','Pull your bag close to make room for him'),opt('feet','Turn your knees toward the aisle'),opt('window','Glance at his reflection')];
  case 1:return [opt('glance','Let your eyes linger on the glass a second longer'),opt('window','Wipe a patch of glass clear and watch the streetlights'),opt('route','Look up and find Willow Bridge on the route map')];
  case 2:return [opt('steady','Grab the seat back to steady yourself'),opt('bag','Pull your bag quickly to your chest'),opt('feet','Turn sideways to clear a path')];
  case 3:return [opt('stand','Hold your bag close and stand to let him pass'),opt('feet','Stay seated and swing your legs to one side'),opt('window','Stay put and keep looking out the window')];
  case 4:return [
   up?opt('sit_back','Sit back down while the doors are still open'):opt('stand','Stand up now to let him through'),
   up?opt('hold',both?'Give him another second to go first':'Hold the rail and keep waiting'):opt('stay','Stay seated and wait for the doors to close'),
   opt('ask','Ask, “Are you getting off?”')];
  case 5:return [opt('pin','Pin it gently with the tip of your shoe'),opt('rescue','Pick it up and hold on to it for now'),opt('ignore','Move your foot and let it slide toward him')];
  case 6:{
   const opts={hand:[offer,opt('release','Set the receipt where he can see it')],shoe:[point,opt('rescue','Bend down and pick it up between two fingers')],floor:[point,opt('ignore','Draw your foot back and leave it there')],returned:[opt('nod','Wait for him to look up, then give him a nod'),opt('bag','Loop the strap back around your wrist')]}[s.ticket];
   return [...opts,opt('ask','Ask, “This is East Gate, right?”'),opt('window','Watch people board at the stop')];
  }
  case 7:{
   const moved=s.position==='across';
   const options=[opt('space',moved?'Move to a single seat up front':'Take an empty seat across the aisle'),opt('window',up?'Stay by the rail and look out the window':'Stay put and look out the window')];
   if(s.ticket==='hand')options.push(offer);
   if(['floor','shoe','seat'].includes(s.ticket))options.push(point);
   options.push(opt('ask','Ask, “Were you waiting for me, too?”'));
   return options;
  }
  case 8:return [
   opt('leave',s.ticket==='hand'?'Leave the receipt on the seat and get off':'Take your bag and get off'),
   s.ticket==='hand'?offer:opt('thanks','Say “Thanks” on your way out')];
 }
}
function positionAfter(s,id){
 if(id==='stand')return 'standing';
 if(id==='sit_back')return 'seated';
 if(id==='space')return s.position==='across'?'front':'across';
 return s.playerPosition;
}
function ticketAfter(s,id,reply){
 if(reply==='recover_ticket'||(reply==='acknowledge'&&['point','return'].includes(id)))return 'returned';
 if(id==='rescue')return 'hand';
 if(id==='pin')return 'shoe';
 if(id==='release'||(id==='leave'&&s.ticket==='hand'))return 'seat';
 if(id==='ignore'||s.turn===4||s.ticket==='shoe'&&id==='space')return 'floor';
 return s.ticket;
}
function visibleTicket(ticket){
 return {hand:'The paper is still in your hand.',shoe:'One corner of the receipt is still under your shoe.',floor:'The receipt comes to rest by his shoe.',seat:'The receipt lies flat at the edge of the seat.',returned:'The receipt is back in his hand.'}[ticket]||'';
}
function trace(s){
 const prev=s.history.at(-1)?.action.id,up=s.playerPosition==='standing',other=s.position==='standing';
 switch(s.turn){
  case 1:return {bag:'There’s a hand’s breadth between you now.',feet:'Your feet point toward the doors.',window:'You can see his hand in the glass.'}[prev];
  case 2:return {glance:'Both faces in the glass jolt at once.',window:'The glass slowly fogs up again.',route:'You haven’t finished counting the stops.'}[prev];
  case 3:return {steady:'The strap still hangs from your wrist.',bag:'You clutch your bag to your chest as if you’re about to leave.',feet:'There’s just enough room for him to reach the aisle.'}[prev];
  case 4:return up?(other?'Both seats are empty. Neither of you moves toward the doors.':'Only you are standing. Your seat is still empty.'):(other?'He’s standing by the window. He has to get past you to reach the doors.':'You’re both still seated. The doors start to close.');
  case 5:return up?(other?'You’ve both been standing for a whole stop, all the way from Bell Tower.':'Your empty seat is right behind you. You’ve stood for a whole stop.'):(other?'He’s still standing. The window seat has been empty all this time.':'Neither of you got off at Bell Tower.');
  case 6:return visibleTicket(s.ticket);
  case 7:return s.ticket==='returned'?'He folds the receipt and slips it back into his pocket.':visibleTicket(s.ticket);
  case 8:return prev==='space'?'There’s some distance between you now.':s.ticket==='hand'?visibleTicket(s.ticket):'The driver is still waiting for you.';
  default:return '';
 }
}
function readings(s){
 const a=s.lastDecision.actionId;
 if([2,5,8].includes(s.turn))return [];
 let xs;
 if(s.turn===3)xs=['This is his stop. He’ll go as soon as the doors open.','He thinks I’m getting off. He’s waiting for me to go first.','He just wants to shift his weight.'];
 else if(s.turn===4)xs=s.position==='standing'?['He’s waiting for me to move out of the way.','He’s making room for me, too.','He’s more comfortable standing.']:['He thought this was my stop.','He changed his mind.','That had nothing to do with me.'];
 else if(s.turn===6){
  if(s.ticket==='returned')xs=['He saw me move my foot to let it slide past.','He was too busy looking for it to notice anything else.','Now that he’s found it, he’ll get off.'];
  else if(s.ticket==='hand')xs=['He’s waiting for me to hand it back.','He didn’t see me pick it up.','He’s trying to tell which stop this is.'];
  else if(s.ticket==='shoe')xs=['He thinks I stepped on it on purpose.','He didn’t see it under my shoe.','He knows I stopped it for him.'];
  else xs=['He’s waiting for me to help.','He hasn’t found the receipt.','He’s more worried about missing his stop.'];
 }else if(a==='move_across')xs=['He wants some distance from me.','He’s leaving the window seat for me.','It’s more comfortable over there.'];
 else if(s.turn===7)xs=['He’s waiting for me to say something.','He thinks I want to be left alone.','He has things of his own to think about.'];
 else if(a==='shift')xs=['I’m sitting too close to him.','He’s trying not to brush against me.','He just wants to lean against the window.'];
 else if(a==='glance')xs=['He wants to say something to me.','He’s waiting for me to shift over.','It was just a passing glance.'];
 else if(a==='check_stop')xs=['He’s getting off soon.','I’m blocking his view of the stop name.','He’s making sure he’s on the right bus.'];
 else if(a==='phone'||a==='fold_phone')xs=['He doesn’t want anyone seeing his screen.','He’s got something to take care of.','He noticed me move.'];
 else xs=['He’s waiting for me to move first.','He doesn’t want to bother me.','His mind is elsewhere.'];
 return [...xs,'I can’t tell yet.'].map((label,i)=>opt('p'+i,label));
}
function detail(s){
 if(s.lookUsed||[2,5,8].includes(s.turn))return null;
 const i=Math.abs(s.seed)%3;
 const early=['His right cuff is a shade darker than his left.','In the glass, you can see his right heel hovering above the floor.','His right hand presses against the window frame. His fingers tighten with every bump.'];
 const bell=['His cuff hangs over your bag. A drop of water hits the floor.','His weight is on his left foot. His right toe barely touches the floor.','By his seat, a scrap of paper caught in the window frame keeps fluttering.'];
 const late=['He checks the time, then looks at the pickup lockers at East Gate.','His phone says “East Gate” too. Next to it, a subway symbol.','That scrap of paper still flutters by the window. Away from the frame, it falls still.'];
 if(s.turn<3)return early[i];
 if(s.turn<5)return bell[i];
 return late[i];
}
function prepare(s){
 const cue=s.lastDecision.action;
 const text=s.turn===7&&s.position==='across'?'The bus pulls away from East Gate. A seat has just opened up across the aisle.':environments[s.turn];
 const prior=s.turn===4?s.history[3]?.prediction:null;
 return {...s,pending:{title:titles[s.turn],time:times[s.turn],station:station[s.turn],text,
  cue,trace:trace(s),detail:detail(s),actions:actions(s),predictions:readings(s),
  echo:prior&&prior.id!=='p3'?prior.label:null}};
}
// Strip motives and unseen destinations from the passenger's view, including history.
function observable(s,a){
 const deeds={
  bag:s.turn===0?'Pulled the bag a little closer':s.turn===2?'Pulled the bag back onto their lap':'Loop the strap back around your wrist',
  stand:'Stood up, holding the bag',hold:'Stood still, holding the rail',stay:'Stayed seated',
  steady:'Gripped the seat back',feet:s.turn===2?'Turned sideways':'Turn your knees toward the aisle',
  route:'Looked up at the route map',sit_back:'Sat back down',glance:'Faced the window',
  nod:'Nodded at him',release:'Set the receipt on the edge of the seat',pin:'The toe of a shoe on one corner of the receipt',
  window:s.turn===1?'Wiped the mist off the glass':'Looked out the window',
  ignore:'Moved their foot away',rescue:'Picked up the receipt and held onto it'
 };
 return deeds[a.id]||a.label;
}
function npcContext(s,actionId=null){
 const opening=actionId===null;
 const a=opening?opt('sit','You take the aisle seat and rest your bag on your knees.'):s.pending.actions.find(x=>x.id===actionId);
 if(!a)throw Error('invalid action');
 const terminal=!opening&&!directed(a.id)&&(a.id==='leave'||s.turn+1>=s.profile.stop);
 const nextNode=opening?0:directed(a.id)||terminal?s.turn:s.turn+1;
 const last=s.lastDecision;
 const env=terminal?(a.id==='leave'?'Willow Bridge. The person next to me just got off.':'East Gate. Time for me to get off.'):
  (directed(a.id)?'We’re still in the same moment.  ':'')+environments[nextNode];
 const ticket=nextNode>=6?visibleTicket(ticketAfter(s,a.id,null)):'';
 return {language:'en',node:opening?-1:s.turn,phase:opening?'opening':'response',nextNode,
  ownSituation:{...s.profile},ownPosition:s.position,playerPosition:positionAfter(s,a.id),
  environmentNow:[env,ticket].filter(Boolean).join(' '),ownPreviousAction:last?.action||null,playerObservableAction:{id:a.id,text:observable(s,a)},
  priorUnderstanding:s.impression,priorDecision:last?{interpretation:last.interpretation,prediction:last.prediction,actionId:last.actionId}:null,
  observedHistory:s.history.filter(e=>e.npc.after.noticed).map(e=>({node:e.turn,observedAction:e.npc.after.observation,understanding:e.npc.after.understanding})),
  mustNotice:opening||directed(a.id)||!['window','ignore','steady','stay'].includes(a.id)||last?.noticed===false,
  terminal:terminal?(a.id==='leave'?'player_exit':'npc_exit'):null};
}
function legalReactions(c){
 if(c.terminal)return [c.terminal];
 const id=c.playerObservableAction.id,standing=c.ownPosition==='standing';
 if(directed(id))return ['acknowledge','miss'];
 switch(c.nextNode){
  case 2:return ['brace_rail','brace_seat'];
  case 3:return ['stand_aside','check_stop','make_room'];
  case 4:return standing?['hold','sit_back','check_stop']:['stand_aside','stay','glance'];
  case 5:return ['wait_ticket','search','glance'];
  case 6:if(id==='ignore')return ['recover_ticket','search'];
   if(id==='pin')return ['search','glance','check_stop'];
   if(id==='rescue')return ['search','glance','stay'];
   break;
  case 7:return standing?['sit_back','move_across','check_stop']:['move_across','glance','stay'];
  case 8:return ['glance','check_stop','stay'];
 }
 return ['glance','shift','fold_phone','check_stop','stay','phone'].filter(a=>a!==c.priorDecision?.actionId);
}
function acknowledged(c){
 switch(c.playerObservableAction.id){
  case 'return':return 'He takes the paper. “Thanks.”';
  case 'point':return 'He follows your finger, then looks up and nods at you.';
  case 'nod':return 'He meets your eyes and nods back.';
  case 'thanks':return 'He looks up. “You’re welcome.”';
 }
 if(c.node===6)return 'He checks the sign. “Yeah, East Gate.”';
 if(c.node===7)return 'He turns to you. “Back at Bell Tower?”';
 return 'He shakes his head. “Not my stop yet.”';
}
function validateOptions(xs,kind){if(!Array.isArray(xs)||xs.length!==3||new Set(xs.map(x=>x.id)).size!==3)throw Error('The model returned an incomplete set of options.');for(const x of xs){if(typeof x.id!=='string'||typeof x.text!=='string'||!x.text.trim()||x.text.length>220||!(kind==='meaning'?kinds:forecasts).includes(x[kind]))throw Error('The model returned a malformed option.');}}
function modelResponse(c,m,engine='gemini'){
 if(!m||typeof m.noticed!=='boolean'||(c.mustNotice&&!m.noticed)||!legalReactions(c).includes(m.actionId))throw Error('The model returned an invalid action.');
 validateOptions(m.interpretations,'meaning');validateOptions(m.predictions,'behavior');
 const interpretation=m.interpretations.find(x=>x.id===m.interpretationId),prediction=m.predictions.find(x=>x.id===m.predictionId);
 if(!interpretation||!prediction||typeof m.reason!=='string'||m.reason.length>400)throw Error('The model left a choice incomplete.');
 if(!m.noticed&&interpretation.meaning!==c.priorUnderstanding)throw Error('A passenger cannot revise an impression without noticing anything.');
 if(m.actionId==='acknowledge'&&!m.noticed)throw Error('A passenger cannot acknowledge a gesture they missed.');
 return {noticed:m.noticed,observation:m.noticed?c.playerObservableAction.text:'',understanding:interpretation.text,interpretations:m.interpretations,interpretation,predictions:m.predictions,prediction,actionOptions:legalReactions(c).map(id=>({id,text:id==='acknowledge'?acknowledged(c):actionText[id]})),actionId:m.actionId,action:m.actionId==='acknowledge'?acknowledged(c):actionText[m.actionId],reason:m.reason,contact:m.actionId==='acknowledge',nextUnderstanding:interpretation.meaning,engine};
}
function offlineResponse(c){
 if(!root.busOffline&&typeof require==='function')require('./offline.js');
 return modelResponse(c,root.busOffline(c,legalReactions(c),EN),'offline');
}
function applyPosition(s,r){
 const position=({stand_aside:'standing',sit_back:'seated',move_across:'across'})[r.actionId]||s.position;
 return {...s,position,lastDecision:r,impression:r.nextUnderstanding};
}
function applyOpening(s,m=null){
 if(s.turn!==0||s.history.length||s.opening)throw Error('Opening already played');
 const c=npcContext(s),r=m?modelResponse(c,m):offlineResponse(c);
 return prepare({...applyPosition(s,r),opening:r});
}
function step(s,predictionId,actionId,m=null,firstReadingId=null,replay=null){
 if(s.done||!s.opening)throw Error('No active scene');
 const q=s.pending;
 const pred=q.predictions.find(x=>x.id===predictionId)||null;
 if(q.predictions.length?!pred:predictionId!==null)throw Error('Invalid reading');
 const firstReading=q.predictions.find(x=>x.id===firstReadingId)||null;
 if(firstReadingId!==null&&(!q.detail||!firstReading))throw Error('No second look available');
 const action=q.actions.find(x=>x.id===actionId);
 if(!action)throw Error('Invalid action');
 const c=npcContext(s,actionId);
 // A private change of mind alone cannot alter a recorded passenger response.
 const same=replay&&replay.turn===s.turn&&replay.action.id===actionId&&replay.npc.before===s.lastDecision;
 const r=same?replay.npc.after:m?modelResponse(c,m):offlineResponse(c);
 const event={turn:s.turn,station:q.station,time:q.time,title:q.title,seen:q.text+'\n'+q.cue,trace:q.trace,
  firstReading,detail:firstReading?q.detail:null,prediction:pred,action,
  npc:{before:s.lastDecision,after:r},replayed:!!same,
  predictionFollowup:{expected:s.lastDecision.prediction,actual:action.label,actualBehavior:classify(actionId)},feedback:r.action};
 const ns={...applyPosition(s,r),turn:s.turn+1,history:[...s.history,event],
  impressionSource:r.nextUnderstanding!==s.impression?s.turn:s.impressionSource,
  playerPosition:positionAfter(s,actionId),ticket:ticketAfter(s,actionId,r.actionId),lookUsed:s.lookUsed||!!firstReading};
 if(r.contact||c.terminal||ns.turn>=s.profile.stop){
  if(!r.contact&&!c.terminal)event.departure=actionText[s.profile.stop===7?'npc_exit':'player_exit'];
  const text=[r.action,event.departure].filter(Boolean).join('\n');
  return {...ns,done:true,ending:{kind:r.contact?'contact':'apart',text},pending:null};
 }
 return prepare(ns);
}
const api={VERSION,stops,initial,applyOpening,step,npcContext,offlineResponse,legalReactions,modelResponse,classify,visibleTicket};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.WalkGame=api;
})(typeof window!=='undefined'?window:globalThis);
