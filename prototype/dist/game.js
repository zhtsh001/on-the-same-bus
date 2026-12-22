(function(root){
'use strict';
const VERSION='0.5-second-look', EN=false;
const opt=(id,label)=>({id,label});
const profiles=[
 {id:'a',stop:7,agenda:'到东门下车，去自提柜拿修好的眼镜。',discomfort:'右边袖口湿透了，正往下滴水。',phone:'取件码，今晚十一点半前有效。'},
 {id:'b',stop:9,agenda:'坐到终点，再换最后一班地铁。',discomfort:'右腿坐麻了，得站一会儿。',phone:'一张换乘地图，出口标着东门。'},
 {id:'c',stop:9,agenda:'坐到终点，回家。',discomfort:'窗缝漏风，右手一直捂着窗沿。',phone:'家里问，面包买了吗？'}
];
const stops=['西街','钟楼','河堤','东门','柳桥'];
const station=[0,0,0,0,1,2,3,3,4];
const titles=['空位','车窗','急刹','门要开了','钟楼','一张小票','东门','空下来的座位','柳桥'];
const times=['23:17','23:18','23:19','23:20','23:20','23:22','23:25','23:26','23:28'];
const environments=[
 '你坐到过道边，把包搁在膝上。\n靠窗坐着一个陌生人。',
 '外面黑下来。玻璃里，你们的肩膀几乎挨着。',
 '车猛地一刹。包从你膝上滑出去半截。',
 '前面有人按了下车铃。钟楼站快到了。',
 '车门打开。一个人从后排走了下去。',
 '过了河堤，车拐了个弯。\n一张小票从他的口袋滑到你鞋尖。',
 '“东门到了。”车门在你们身后打开。',
 '车驶离东门。过道对面空出一排座位。',
 '柳桥。车门开了。该下车了。'
];
const actionText={
 glance:'他看了你一眼，又低下头。',shift:'他收回手肘，往窗边挪了挪。',
 make_room:'他把两条腿收得很紧。',fold_phone:'他把手机扣在腿上，转向过道。',
 phone:'他低头划了一下手机。',check_stop:'他抬头看了看报站屏。',
 stand_aside:'他忽然站了起来，侧着身，停在座位前。',
 hold:'他握着栏杆，站在原地。',sit_back:'他松开手，坐回了窗边。',
 move_across:'他换到过道另一边坐下。',stay:'他没动。',
 brace_rail:'他的手从你面前掠过，抓住扶手。',brace_seat:'他一把按住了座椅边。',
 recover_ticket:'他弯腰捡起小票，抹平折痕。',wait_ticket:'他的视线落到小票上，手还停在口袋边。',
 search:'他拍了两下口袋，低头往座位底下找。',miss:'他的脸还朝着车门。没有回应。',
 npc_exit:'他从你身边走过，在东门下了车。你还有一站。',
 player_exit:'你在柳桥下了车。车又开了，他还在车上。'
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
 const offer=opt('return','把小票递给他'),point=opt('point','指给他看小票在哪儿');
 switch(s.turn){
  case 0:return [opt('bag','把包收紧，给他腾出地方'),opt('feet','把膝盖转向过道'),opt('window','从玻璃里看他一眼')];
  case 1:return [opt('glance','在玻璃里多停留一秒'),opt('window','擦开一小块雾，看街上的灯'),opt('route','抬头找路线图上的柳桥')];
  case 2:return [opt('steady','扶住椅背，先稳住自己'),opt('bag','赶紧把包拉回怀里'),opt('feet','侧过身，让开面前的空隙')];
  case 3:return [opt('stand','抱着包站起来，给他让路'),opt('feet','坐着，把腿收到一边'),opt('window','留在原位，继续看窗外')];
  case 4:return [
   up?opt('sit_back','趁门还开着，坐回去'):opt('stand','现在站起来，空出过道'),
   up?opt('hold',both?'再等一秒，让他先走':'扶住栏杆，继续等'):opt('stay','坐着，等车门关上'),
   opt('ask','问他，“你要下吗？”')];
  case 5:return [opt('pin','用鞋尖轻轻压住它'),opt('rescue','捡起来，先攥在手里'),opt('ignore','挪开脚，让它滑向他')];
  case 6:{
   const opts={hand:[offer,opt('release','把小票放在他看得见的地方')],shoe:[point,opt('rescue','弯腰拾起小票，夹在指间')],floor:[point,opt('ignore','留着小票，收回脚')],returned:[opt('nod','等他抬头，朝他点头'),opt('bag','把包带绕回手腕')]}[s.ticket];
   return [...opts,opt('ask','问他，“这是东门吧？”'),opt('window','看站台上的人上车')];
  }
  case 7:{
   const moved=s.position==='across';
   const options=[opt('space',moved?'换到车厢前面的单人座':'到过道对面的空位坐下'),opt('window',up?'留在栏杆边，看窗外':'留在原位，看窗外')];
   if(s.ticket==='hand')options.push(offer);
   if(['floor','shoe','seat'].includes(s.ticket))options.push(point);
   options.push(opt('ask','问他，“刚才你也在等我吗？”'));
   return options;
  }
  case 8:return [
   opt('leave',s.ticket==='hand'?'把小票搁在座位上，下车':'拿好包，下车'),
   s.ticket==='hand'?offer:opt('thanks','临下车，朝他说声“谢谢”')];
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
 return {hand:'那张纸还在你手里。',shoe:'小票的一角还压在你的鞋下。',floor:'小票停在他鞋边。',seat:'小票摊在座位边。',returned:'小票回到了他手里。'}[ticket]||'';
}
function trace(s){
 const prev=s.history.at(-1)?.action.id,up=s.playerPosition==='standing',other=s.position==='standing';
 switch(s.turn){
  case 1:return {bag:'你们之间空出一掌宽。',feet:'你的脚尖朝着车门。',window:'隔着玻璃，你看得见他的手。'}[prev];
  case 2:return {glance:'车窗里的两张脸同时晃了一下。',window:'雾又慢慢合上了。',route:'你还没数完剩下的站。'}[prev];
  case 3:return {steady:'包带还挂在你的手腕上。',bag:'包被你抱在胸前，像是随时要走。',feet:'从他到过道，刚好空出一条路。'}[prev];
  case 4:return up?(other?'两个座位都空了。你们谁也没往车门走。':'只有你站着。你的座位还空着。'):(other?'他站在里面。去车门得从你面前过。':'你们都还坐着。车门开始合拢。');
  case 5:return up?(other?'从钟楼到这里，你们站了整整一站。':'空座就在你身后。你站了一站。'):(other?'他还站着。窗边的位子一直空着。':'钟楼那一站，你们都没下车。');
  case 6:return visibleTicket(s.ticket);
  case 7:return s.ticket==='returned'?'他把小票折好，收回口袋。':visibleTicket(s.ticket);
  case 8:return prev==='space'?'你们已经隔开一段距离。':s.ticket==='hand'?visibleTicket(s.ticket):'司机还在等你。';
  default:return '';
 }
}
function readings(s){
 const a=s.lastDecision.actionId;
 if([2,5,8].includes(s.turn))return [];
 let xs;
 if(s.turn===3)xs=['他要下车。门一开他就会走。','他以为我要下车，在等我先走。','他只是想换个姿势。'];
 else if(s.turn===4)xs=s.position==='standing'?['他在等我挪开。','他也在给我让路。','他站着更舒服。']:['他刚才以为我要下。','他改主意了。','刚才那一下和我无关。'];
 else if(s.turn===6){
  if(s.ticket==='returned')xs=['他看见我给小票让了路。','他只顾着找东西。','他捡起小票就要走了。'];
  else if(s.ticket==='hand')xs=['他在等我把纸递回去。','他没看见我捡起来。','他正忙着认站。'];
  else if(s.ticket==='shoe')xs=['他以为我故意踩住了。','他没看见纸在我脚下。','他知道我替他拦住了。'];
  else xs=['他在等我帮忙。','他没找到小票。','他更担心坐过站。'];
 }else if(a==='move_across')xs=['他想离我远一点。','他把靠窗的位置留给我。','那边坐着更舒服。'];
 else if(s.turn===7)xs=['他在等我开口。','他以为我想一个人待着。','他有自己的事要想。'];
 else if(a==='shift')xs=['我坐得离他太近了。','他怕碰到我。','他只是想靠着窗。'];
 else if(a==='glance')xs=['他想跟我说什么。','他在等我挪一下。','他只是随意扫了一眼。'];
 else if(a==='check_stop')xs=['他快下车了。','我挡住他看站名了。','他在确认自己没坐错车。'];
 else if(a==='phone'||a==='fold_phone')xs=['他不想让人看见屏幕。','他有件事等着办。','他注意到了我的动作。'];
 else xs=['他在等我先动。','他不想打扰我。','他的心思在别处。'];
 return [...xs,'还看不出来。'].map((label,i)=>opt('p'+i,label));
}
function detail(s){
 if(s.lookUsed||[2,5,8].includes(s.turn))return null;
 const i=Math.abs(s.seed)%3;
 const early=['他的右袖口，比左边深了一截。','玻璃里，他的右脚跟一直抬着。','他的右手抵着窗框。车一颠，手指就收紧。'];
 const bell=['他的袖口悬在你的包上方。一滴水落在地板上。','他一直用左脚撑着，右脚尖轻轻点地。','他原先坐的地方，窗缝里夹着一小截纸，正不停地抖。'];
 const late=['他看了一眼时间，又望向东门站的自提柜。','他的手机上也有“东门”两个字。旁边画着地铁标志。','窗边那截纸还在抖。离开窗框，它就不动了。'];
 if(s.turn<3)return early[i];
 if(s.turn<5)return bell[i];
 return late[i];
}
function prepare(s){
 const cue=s.lastDecision.action;
 const text=s.turn===7&&s.position==='across'?'车驶离东门。过道对面的座位刚空出来。':environments[s.turn];
 const prior=s.turn===4?s.history[3]?.prediction:null;
 return {...s,pending:{title:titles[s.turn],time:times[s.turn],station:station[s.turn],text,
  cue,trace:trace(s),detail:detail(s),actions:actions(s),predictions:readings(s),
  echo:prior&&prior.id!=='p3'?prior.label:null}};
}
// Strip motives and unseen destinations from the passenger's view, including history.
function observable(s,a){
 const deeds={
  bag:s.turn===0?'把包往怀里收了收':s.turn===2?'把包拉回怀里':'把包带绕回手腕',
  stand:'抱着包站了起来',hold:'站在原地，手扶着栏杆',stay:'坐着没动',
  steady:'扶住椅背',feet:s.turn===2?'侧了侧身':'把膝盖转向过道',
  route:'抬头看路线图',sit_back:'坐回座位上',glance:'脸朝着窗玻璃',
  nod:'朝他点了点头',release:'把小票放在座位边',pin:'鞋尖压在小票一角',
  window:s.turn===1?'擦了擦窗上的雾':'朝窗外看',
  ignore:'把脚挪开了',rescue:'捡起小票，握在手里'
 };
 return deeds[a.id]||a.label;
}
function npcContext(s,actionId=null){
 const opening=actionId===null;
 const a=opening?opt('sit','你坐到过道边，把包搁在膝上。'):s.pending.actions.find(x=>x.id===actionId);
 if(!a)throw Error('invalid action');
 const terminal=!opening&&!directed(a.id)&&(a.id==='leave'||s.turn+1>=s.profile.stop);
 const nextNode=opening?0:directed(a.id)||terminal?s.turn:s.turn+1;
 const last=s.lastDecision;
 const env=terminal?(a.id==='leave'?'柳桥站，邻座刚下车。':'东门站，到了我下车的时候。'):
  (directed(a.id)?'车还在这一刻。 ':'')+environments[nextNode];
 const ticket=nextNode>=6?visibleTicket(ticketAfter(s,a.id,null)):'';
 return {node:opening?-1:s.turn,phase:opening?'opening':'response',nextNode,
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
  case 'return':return '他接过那张纸。“谢谢。”';
  case 'point':return '他顺着你的手指看过去，抬头朝你点了点头。';
  case 'nod':return '他望着你，也点了一下头。';
  case 'thanks':return '他抬起头。“不客气。”';
 }
 if(c.node===6)return '他看了眼站牌。“嗯，东门。”';
 if(c.node===7)return '他转过来。“你说钟楼那一站？”';
 return '他摇摇头。“我还没到。”';
}
function validateOptions(xs,kind){if(!Array.isArray(xs)||xs.length!==3||new Set(xs.map(x=>x.id)).size!==3)throw Error('模型选项不完整');for(const x of xs){if(typeof x.id!=='string'||typeof x.text!=='string'||!x.text.trim()||x.text.length>220||!(kind==='meaning'?kinds:forecasts).includes(x[kind]))throw Error('模型选项格式不符合要求');}}
function modelResponse(c,m,engine='gemini'){
 if(!m||typeof m.noticed!=='boolean'||(c.mustNotice&&!m.noticed)||!legalReactions(c).includes(m.actionId))throw Error('模型返回了无效行动');
 validateOptions(m.interpretations,'meaning');validateOptions(m.predictions,'behavior');
 const interpretation=m.interpretations.find(x=>x.id===m.interpretationId),prediction=m.predictions.find(x=>x.id===m.predictionId);
 if(!interpretation||!prediction||typeof m.reason!=='string'||m.reason.length>400)throw Error('模型选择不完整');
 if(!m.noticed&&interpretation.meaning!==c.priorUnderstanding)throw Error('没有观察就不能更新对玩家的理解');
 if(m.actionId==='acknowledge'&&!m.noticed)throw Error('未注意到玩家，不能确认联系');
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
