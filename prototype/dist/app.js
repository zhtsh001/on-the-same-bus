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
 document.getElementById('mode').textContent=mode==='checking'?'正在连接…':mode==='gemini'?'在线 · 文字短篇':'离线 · 本地规则';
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
 show('<div class="intro"><p class="eyebrow">23:17　西街 · 末班车</p><h1>同车</h1>'+
 '<p class="lead">手机还剩 1% 的电。你按灭了屏幕。<br>离柳桥还有四站，车上只剩一个空位。</p>'+
 button('start','坐下','primary')+(service?preferOnline?button('local','离线试玩','minor'):button('online','尝试在线版','minor'):'')+'</div>');
}
function start(selection){
 if(phase!=='intro')return;
 if(mode==='checking'){phase='waiting';show(para('车靠站了。','waiting'));ready.then(()=>{if(phase==='waiting'&&!state){phase='intro';start(selection);}});return;}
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
 return '<div class="route" aria-label="沿途车站">'+G.stops.map((stop,i)=>
 '<span '+(i===index?'aria-current="step" class="current"':i<index?'class="past"':'')+'>'+esc(stop)+'</span>').join('')+'</div>';
}
function render(){
 const q=state.pending,reading=phase==='interpret',choices=reading?q.predictions:q.actions;
 const previous=branch?.turn===state.turn?branch.old:null;
 const echo=reading&&q.echo?para('门开之前，你想的是…','label')+para(q.echo,'muted'):'';
 const memory=previous?'<div class="branch-note">'+para('上一次，你选择了…','muted')+para(previous.action.label)+'</div>':'';
 const clue=first?'<blockquote>'+esc(q.detail)+'</blockquote>':'';
 const thought=prediction?'<div class="prediction"><span class="label">你心里想</span>'+para(prediction.label)+button('rethink','改个想法','minor')+'</div>':'';
 const look=q.detail&&prediction&&!first?button('look','再看一眼 · 本趟仅一次','look'):'';
 const heading=reading?(first?'现在，你怎么想？':q.echo?'现在呢？':'你怎么想？'):'你怎么做？';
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
   show(para(id===null?'车门在身后关上了。':'引擎声里，过了一会儿。','waiting'));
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
  show('<h2>这一刻还停在原地</h2>'+para(error.message==='billing'?'在线版暂不可用。可以保留这趟车的进度，改用离线规则。':'这次回应没有完成。你的选择还在。')+
   '<div class="choices">'+(mode==='gemini'?button('offline','改用离线规则，继续这趟车','primary'):'')+
   button('retry','再试一次')+
   (id===null?'':button('back-action','返回动作选择'))+'</div>');
  return;
 }
 if(state.done)ending();else enter();
}
function ending(){
 phase='ending';
 const close=state.ending.kind==='contact',last=state.history.at(-1);
 const remnant=!close&&state.profile.stop===7&&['hand','shoe','seat'].includes(state.ticket)?G.visibleTicket(state.ticket):'';
 show(para(last.time+'　'+G.stops[last.station],'eyebrow')+
  '<h2>'+(close?'这一回，你知道了':'各自到站')+'</h2>'+para(last.action.label,'muted')+
  para(state.ending.text,'lead')+para(remnant,'trace')+(branch?.turn===last.turn?contrast():'')+
  '<div class="choices">'+button('recap','听听他当时怎么想','primary')+button('restart','再坐一趟')+'</div>');
}
function contrast(){
 if(!branch)return '';
 const old=branch.old,now=state.history[branch.turn];
 if(!now)return '';
 const row=e=>para(e.prediction?.label)+para(e.action.label,'trace')+(now.replayed?'':para(e.feedback));
 const pair=now.replayed&&old.prediction?.id===now.prediction?.id?'':'<div class="compare">'+
  '<div><span class="label">上一次</span>'+row(old)+'</div>'+
  '<div><span class="label">这一次</span>'+row(now)+'</div></div>';
 return '<div class="branch-note">'+pair+
  para(now.replayed?'动作相同，重放他当时的回应。他听不见你的想法。':'这是另一次可能的经过。','muted')+'</div>';
}
function optionsList(title,xs,chosen){
 return '<details><summary>'+title+'</summary><ul class="facts">'+xs.map(x=>
 '<li'+(x.id===chosen?' class="selected"':'')+'>'+esc(x.text)+(x.id===chosen?' <strong>· 当时的选择</strong>':'')+'</li>').join('')+'</ul></details>';
}
function item(label,text){
 return text?'<p><strong>'+label+'</strong><br>'+esc(text)+'</p>':'';
}
function decision(r,next){
 return item('他看到的',r.observation||'这一下，他没注意。')+
  item('他心里想',r.interpretation.text)+optionsList('他想到的三种解释',r.interpretations,r.interpretation.id)+
  item('他猜你会…',r.prediction.text)+optionsList('他想到的三种可能',r.predictions,r.prediction.id)+
  item('他做了什么',r.action)+item('他的理由',r.reason)+optionsList('当时能做的事',r.actionOptions,r.actionId)+
  (next?item('后来你做了什么',next.action.label):'')+
  para(r.engine==='offline'?'本地规则记录':'在线记录','muted');
}
function jump(e,label='回到这一刻'){
 return '<button class="revisit" data-revisit="'+e.turn+'">'+label+'</button>';
}
function mine(e){
 return (e.firstReading?item('第一反应',e.firstReading.label)+item('你再看了一眼',e.detail):'')+
  (e.prediction?item(e.firstReading?'再看之后':'你心里想',e.prediction.label):'')+item('你的动作',e.action.label);
}
function record(e){
 return '<article class="record"><h3>'+esc(e.time+'　'+e.title)+'</h3>'+para(e.seen,'muted')+para(e.trace,'muted')+
  '<div class="compare"><div><span class="label">你</span>'+mine(e)+jump(e)+'</div>'+
  '<div><span class="label">他接着想</span>'+decision(e.npc.after,state.history[e.turn+1])+'</div></div>'+
  para(e.departure)+'</article>';
}
function question(e){
 const next=e.npc.after;
 if(!next.noticed)return '他错过的那一下，你当时有多在意？';
 if(e.turn===3&&e.action.id==='stand'&&next.interpretation.meaning==='exit')
  return e.prediction.id==='p0'?'你以为他要下车。他以为你要下车。是谁让谁更确信了？':'你想给他让路。他却看见了一个准备下车的人。';
 if(e.action.id==='pin'&&state.ticket!=='returned')return '同一只鞋，能拦住小票，也能挡住他的视线。';
 if(e.turn===6&&state.ending.kind==='apart'&&state.ticket==='hand'&&state.profile.stop===7)return '你捡起它的时候，想过它会跟你一起坐过站吗？';
 if(e.firstReading&&e.prediction.id!==e.firstReading.id)return '你改主意的那一秒，他能看出什么变化？';
 if(e.prediction&&e.prediction.id==='p3'&&next.interpretation.meaning!=='unknown')return '你还拿不准的时候，他已经对你有了一个猜测。';
 return '只看这个动作，他能猜到你心里的那句话吗？';
}
function spotlight(e){
 const before=e.npc.before,after=e.npc.after;
 return para(e.time+'　'+e.title,'eyebrow')+'<h2>同一刻，两个人</h2>'+
  '<blockquote>'+esc(before.action)+'</blockquote><div class="compare"><div><span class="label">你</span>'+mine(e)+
  '</div><div><span class="label">他</span>'+item('他刚才为什么这么做',before.reason)+
  item('他以为你会…',before.prediction.text)+item('他看见的',after.observation)+item('等你做完，他想',after.noticed?after.interpretation.text:'这一下，他没注意。')+'</div></div>'+
  para(question(e),'trace')+jump(e,'回到这里，换个动作');
}
function recap(){
 phase='recap';
 const h=state.history,profile=state.profile;
 const focus=(branch&&h[branch.turn])||
  (state.ending.kind==='apart'&&state.ticket==='hand'&&h[6])||
  h.find(e=>e.turn===3&&e.action.id==='stand'&&e.npc.after.interpretation.meaning==='exit')||
  h.find(e=>e.firstReading&&e.firstReading.id!==e.prediction.id)||
  h.find(e=>e.action.id==='pin')||h.find(e=>e.detail)||h[3];
 const comparison=branch?contrast()+'<div class="compare"><div>'+item('上一次的终点',branch.ending.text)+
   '</div><div>'+item('这一次的终点',state.ending.text)+'</div></div>':'';
 show(spotlight(focus)+comparison+
  '<article class="record"><h3>在你上车以前</h3>'+para(profile.agenda+' '+profile.discomfort)+item('他的手机上',profile.phone)+'</article>'+
  '<article class="record"><h3>这一趟，逐刻回看</h3>'+para('你的想法留在你这边。他的每一次猜测，都记在他做出动作的那一刻。','muted')+
  '<details><summary>你坐下时，他先看见了什么</summary>'+decision(state.opening,h[0])+'</details>'+
  h.map(e=>'<details><summary>'+esc(e.time+'　'+e.title+'　·　'+e.action.label)+'</summary>'+record(e)+'</details>').join('')+'</article>'+
  '<div class="choices">'+button('restart','再坐一趟','primary')+button('download','保存这趟车的记录')+'</div>');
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
 const a=document.createElement('a');a.href=url;a.download='同车-双方过程记录.json';a.click();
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
restart.onclick=()=>{if(confirm('清除本局，重新上车？'))intro();};
setMode('checking');intro();
const ready=checkService().then(ok=>{
 service=ok;setMode(ok&&preferOnline?'gemini':'offline');
 if(phase==='intro'&&ok)intro();
});
