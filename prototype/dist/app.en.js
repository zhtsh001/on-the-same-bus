'use strict';
const G=window.WalkGame,view=document.getElementById('view'),restart=document.getElementById('restart');
let state=null,phase='intro',prediction=null,first=null,snapshots=[],mode='checking',version=0,lastAction=null;
let branch=null,previousSeed=-1,service=false,preferOnline=false,controller=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const para=(s,cls='')=>s?'<p class="'+cls+'">'+esc(s)+'</p>':'';
const button=(key,label,cls='')=>'<button class="'+cls+'" data-do="'+key+'">'+esc(label)+'</button>';
function show(html){
 view.innerHTML=html;
 view.focus({preventScroll:true});
 window.scrollTo(0,0);
}
function setMode(value){
 mode=value;
 document.getElementById('mode').textContent=mode==='checking'?'Connecting…':mode==='gemini'?'Online · Interactive fiction':'Offline · Local rules';
}
async function checkService(){
 try{
  if(location.protocol==='file:')return false;
  const response=await fetch('/api/status',{signal:AbortSignal.timeout(5000)});
  if(!response.ok)return false;
  const status=await response.json();
  preferOnline=status.ready&&status.defaultMode!=='offline';
  return !!status.ready;
 }catch{return false;}
}
function intro(){
 version++;
 controller?.abort();
 phase='intro';state=null;snapshots=[];branch=null;prediction=first=null;restart.hidden=true;
 if(mode!=='checking')setMode(preferOnline?'gemini':'offline');
 show('<div class="intro"><p class="eyebrow">23:17　West Street · Last bus</p><h1>On the Same Bus</h1>'+
 '<p class="lead">Your phone is at 1%. You turn off the screen.<br>Four stops to Willow Bridge. One seat left.</p>'+
 button('start','Take a seat','primary')+(service?preferOnline?button('local','Play offline','minor'):button('online','Try online','minor'):'')+'</div>');
}
function start(selection){
 if(phase!=='intro')return;
 if(mode==='checking'){phase='waiting';show(para('The bus pulls in.','waiting'));ready.then(()=>{if(phase==='waiting'&&!state){phase='intro';start(selection);}});return;}
 if(selection!=='start')setMode(selection==='online'?'gemini':'offline');
 // The next stranger has a different reason for taking this bus.
 const seed=previousSeed<0?Math.floor(Math.random()*3):(previousSeed+1+Math.floor(Math.random()*2))%3;
 previousSeed=seed;state=G.initial(seed);restart.hidden=false;
 perform(null);
}
function enter(){
 prediction=first=null;
 phase=state.pending.predictions.length?'interpret':'action';
 render();
}
function route(index){
 return '<div class="route" aria-label="Bus stops">'+G.stops.map((stop,i)=>
 '<span '+(i===index?'aria-current="step" class="current"':i<index?'class="past"':'')+'>'+esc(stop)+'</span>').join('')+'</div>';
}
function render(){
 const q=state.pending,reading=phase==='interpret',choices=reading?q.predictions:q.actions;
 const previous=branch?.turn===state.turn?branch.old:null;
 const echo=reading&&q.echo?para('Before the doors opened, you thought…','label')+para(q.echo,'muted'):'';
 const memory=previous?'<div class="branch-note">'+para('Last time, you chose to…','muted')+para(previous.action.label)+'</div>':'';
 const clue=first?'<blockquote>'+esc(q.detail)+'</blockquote>':'';
 const thought=prediction?'<div class="prediction"><span class="label">Your thought</span>'+para(prediction.label)+button('rethink','Reconsider','minor')+'</div>':'';
 const look=q.detail&&prediction&&!first?button('look','Look again · Once per ride','look'):'';
 const heading=reading?(first?'What do you think now?':q.echo?'And now?':'What do you make of it?'):'What do you do?';
 const compared=branch?.turn===state.turn-1?contrast():'';
 show(route(q.station)+para(q.time+'　'+q.title,'eyebrow')+para(q.text,'scene-text')+
  para(q.cue,'npc-action')+para(q.trace,'trace')+compared+memory+echo+clue+thought+look+
  '<h3>'+heading+'</h3><div class="choices">'+choices.map((c,i)=>
  '<button data-pick="'+c.id+'"><span class="key">'+(i+1)+'</span>'+esc(c.label)+'</button>').join('')+'</div>');
}
function pick(id){
 if(phase==='interpret'){
  prediction=state.pending.predictions.find(x=>x.id===id);
  if(!prediction)return;
  phase='action';render();
 }else if(phase==='action')perform(id);
}
async function perform(id){
 const before=state,gen=++version;
 const old=branch?.turn===before.turn?branch.old:null;
 const repeat=old&&id===old.action.id;
 lastAction=id;phase='waiting';
 try{
  let reply=null;
  if(mode==='gemini'&&!repeat){
   show(para(id===null?'The doors close behind you.':'A moment passes in the hum of the engine.','waiting'));
   controller=new AbortController();
   const current=controller;
   const timer=setTimeout(()=>current.abort(),42000);
   try{
    const response=await fetch('/api/react',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify(G.npcContext(before,id)),signal:controller.signal});
    if(!response.ok)throw Error(response.status===402?'billing':'unavailable');
    reply=(await response.json()).reply;
    if(!reply)throw Error('No response');
   }finally{clearTimeout(timer);}
  }
  if(gen!==version)return;
  if(id===null)state=G.applyOpening(before,reply);
  else{
   const next=G.step(before,prediction?.id??null,id,reply,first?.id??null,old);
   snapshots[before.turn]=before;state=next;
  }
 }catch(error){
  if(gen!==version)return;
  phase='error';
  show('<h2>The ride is on hold</h2>'+para(error.message==='billing'?'Online play is unavailable. You can keep your place and continue offline.':'The reply didn’t come through. Your choice is still here.')+
   '<div class="choices">'+(mode==='gemini'?button('offline','Continue offline with local rules','primary'):'')+
   button('retry','Try again')+
   (id===null?'':button('back-action','Go back to your options'))+'</div>');
  return;
 }
 if(state.done)ending();else enter();
}
function ending(){
 phase='ending';
 const close=state.ending.kind==='contact',last=state.history.at(-1);
 const remnant=!close&&state.profile.stop===7&&['hand','shoe','seat'].includes(state.ticket)?G.visibleTicket(state.ticket):'';
 show(para(last.time+'　'+G.stops[last.station],'eyebrow')+
  '<h2>'+(close?'This time, you know':'Separate stops')+'</h2>'+para(last.action.label,'muted')+
  para(state.ending.text,'lead')+para(remnant,'trace')+(branch?.turn===last.turn?contrast():'')+
  '<div class="choices">'+button('recap','See what he was thinking','primary')+button('restart','Ride again')+'</div>');
}
function contrast(){
 if(!branch)return '';
 const old=branch.old,now=state.history[branch.turn];
 if(!now)return '';
 const row=e=>para(e.prediction?.label)+para(e.action.label,'trace')+(now.replayed?'':para(e.feedback));
 const pair=now.replayed&&old.prediction?.id===now.prediction?.id?'':'<div class="compare">'+
  '<div><span class="label">Last time</span>'+row(old)+'</div>'+
  '<div><span class="label">This time</span>'+row(now)+'</div></div>';
 return '<div class="branch-note">'+pair+
  para(now.replayed?'Same gesture, same recorded response. Your thoughts were yours alone.':'Another way it might have gone.','muted')+'</div>';
}
function optionsList(title,xs,chosen){
 return '<details><summary>'+title+'</summary><ul class="facts">'+xs.map(x=>
 '<li'+(x.id===chosen?' class="selected"':'')+'>'+esc(x.text)+(x.id===chosen?' <strong>· His choice</strong>':'')+'</li>').join('')+'</ul></details>';
}
function item(label,text){
 return text?'<p><strong>'+label+'</strong><br>'+esc(text)+'</p>':'';
}
function decision(r,next){
 return item('What he saw',r.observation||'He missed that moment.')+
  item('What he thought',r.interpretation.text)+optionsList('Three ways he read it',r.interpretations,r.interpretation.id)+
  item('What he expected you to do',r.prediction.text)+optionsList('Three possibilities he considered',r.predictions,r.prediction.id)+
  item('What he did',r.action)+item('Why he did it',r.reason)+optionsList('What he could have done',r.actionOptions,r.actionId)+
  (next?item('What you did next',next.action.label):'')+
  para(r.engine==='offline'?'Offline · Local rules':'Online','muted');
}
function jump(e,label='Return to this moment'){
 return '<button class="revisit" data-revisit="'+e.turn+'">'+label+'</button>';
}
function mine(e){
 return (e.firstReading?item('Your first impression',e.firstReading.label)+item('What you noticed on a second look',e.detail):'')+
  (e.prediction?item(e.firstReading?'What you thought then':'Your thought',e.prediction.label):'')+item('What you did',e.action.label);
}
function record(e){
 return '<article class="record"><h3>'+esc(e.time+'　'+e.title)+'</h3>'+para(e.seen,'muted')+para(e.trace,'muted')+
  '<div class="compare"><div><span class="label">You</span>'+mine(e)+jump(e)+'</div>'+
  '<div><span class="label">His side</span>'+decision(e.npc.after,state.history[e.turn+1])+'</div></div>'+
  para(e.departure)+'</article>';
}
function question(e){
 const next=e.npc.after;
 if(!next.noticed)return 'He missed that moment. How much did it matter to you?';
 if(e.turn===3&&e.action.id==='stand'&&next.interpretation.meaning==='exit')
  return e.prediction.id==='p0'?'You each thought the other was getting off. Who made whom more certain?':'You were making room. He saw someone about to get off.';
 if(e.action.id==='pin'&&state.ticket!=='returned')return 'The same shoe that stopped the receipt could have hidden it from him.';
 if(e.turn===6&&state.ending.kind==='apart'&&state.ticket==='hand'&&state.profile.stop===7)return 'When you picked it up, did you think it would ride past his stop with you?';
 if(e.firstReading&&e.prediction.id!==e.firstReading.id)return 'In the second you changed your mind, what could he have seen?';
 if(e.prediction&&e.prediction.id==='p3'&&next.interpretation.meaning!=='unknown')return 'While you were still unsure, he already had a theory about you.';
 return 'From that gesture alone, could he guess what went through your mind?';
}
function spotlight(e){
 const before=e.npc.before,after=e.npc.after;
 return para(e.time+'　'+e.title,'eyebrow')+'<h2>One moment, two people</h2>'+
  '<blockquote>'+esc(before.action)+'</blockquote><div class="compare"><div><span class="label">You</span>'+mine(e)+
  '</div><div><span class="label">Him</span>'+item('Why he did that',before.reason)+
  item('What he expected you to do',before.prediction.text)+item('What he could see',after.observation)+item('What he thought afterward',after.noticed?after.interpretation.text:'He missed that moment.')+'</div></div>'+
  para(question(e),'trace')+jump(e,'Go back and try a different move');
}
function recap(){
 phase='recap';
 const h=state.history,profile=state.profile;
 const focus=(branch&&h[branch.turn])||
  (state.ending.kind==='apart'&&state.ticket==='hand'&&h[6])||
  h.find(e=>e.turn===3&&e.action.id==='stand'&&e.npc.after.interpretation.meaning==='exit')||
  h.find(e=>e.firstReading&&e.firstReading.id!==e.prediction.id)||
  h.find(e=>e.action.id==='pin')||h.find(e=>e.detail)||h[3];
 const comparison=branch?contrast()+'<div class="compare"><div>'+item('How it ended last time',branch.ending.text)+
   '</div><div>'+item('How it ended this time',state.ending.text)+'</div></div>':'';
 show(spotlight(focus)+comparison+
  '<article class="record"><h3>Before you got on</h3>'+para(profile.agenda+' '+profile.discomfort)+item('On his phone',profile.phone)+'</article>'+
  '<article class="record"><h3>The ride, moment by moment</h3>'+para('Your thoughts stayed private. His guesses were recorded as he acted, one moment at a time.','muted')+
  '<details><summary>What he noticed when you sat down</summary>'+decision(state.opening,h[0])+'</details>'+
  h.map(e=>'<details><summary>'+esc(e.time+'　'+e.title+'　·　'+e.action.label)+'</summary>'+record(e)+'</details>').join('')+'</article>'+
  '<div class="choices">'+button('restart','Ride again','primary')+button('download','Save a record of this ride')+'</div>');
}
function revisit(n){
 if(phase!=='recap'||!snapshots[n])return;
 branch={turn:n,old:state.history[n],ending:state.ending};
 state=snapshots[n];snapshots=snapshots.slice(0,n);enter();
}
function download(){
 const data={version:G.VERSION,mode,seed:state.seed,initialNpcFacts:state.profile,ending:state.ending,
  opening:state.opening,nodes:state.history,comparison:branch};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='On-the-Same-Bus-both-sides.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
view.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||!view.contains(b))return;
 if(b.dataset.pick)return pick(b.dataset.pick);
 if(b.dataset.revisit!==undefined)return revisit(Number(b.dataset.revisit));
 switch(b.dataset.do){
  case 'start':case 'local':case 'online':start(b.dataset.do);break;
  case 'retry':perform(lastAction);break;
  case 'offline':setMode('offline');perform(lastAction);break;
  case 'back-action':phase='action';render();break;
  case 'look':first=prediction;prediction=null;phase='interpret';render();break;
  case 'rethink':prediction=null;phase='interpret';render();break;
  case 'recap':recap();break;
  case 'download':download();break;
  case 'restart':intro();break;
 }
});
document.addEventListener('keydown',e=>{
 if(!['interpret','action'].includes(phase)||e.repeat||e.metaKey||e.ctrlKey||e.altKey||!['1','2','3','4'].includes(e.key))return;
 const xs=phase==='interpret'?state.pending.predictions:state.pending.actions;
 const c=xs[Number(e.key)-1];if(c){e.preventDefault();pick(c.id);}
});
restart.onclick=()=>{if(confirm('Discard this ride and start again?'))intro();};
setMode('checking');intro();
const ready=checkService().then(ok=>{
 service=ok;setMode(ok&&preferOnline?'gemini':'offline');
 if(phase==='intro'&&ok)intro();
});
