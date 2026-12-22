// Exercise the packaged worker with a local stand-in, without using a credential.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const zh=require('./dist/game.js');
const en=require('./dist/game.en.js');
require('./dist/offline.js');
(async()=>{
 const src=fs.readFileSync(path.join(__dirname,'dist/server/index.js'));
 const {default:worker}=await import('data:text/javascript;base64,'+src.toString('base64'));
 const base='https://bus.example';
 const real=global.fetch;
 const send=(c)=>worker.fetch(new Request(base+'/api/react',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(c)}),{GEMINI_API_KEY:'local-fixture'});
 for(const path of ['/','/en.html','/offline.js','/style.css','/game.js','/app.js','/game.en.js','/app.en.js']){
  const r=await worker.fetch(new Request(base+path),{});
  assert.equal(r.status,200);
  assert.equal(await r.text(),fs.readFileSync(__dirname+'/dist'+(path==='/'?'/index.html':path),'utf8'));
 }
 assert.equal((await worker.fetch(new Request(base+'/api/react',{method:'POST',headers:{'Content-Type':'application/json'}}),{})).status,503);
 assert.equal((await send({...zh.npcContext(zh.initial()),firstReading:'private'})).status,502);
 let count=0;
 try{
  global.fetch=async (_url,req)=>{
   const pkt=JSON.parse(req.body);
   const c=JSON.parse(pkt.contents[0].parts[0].text);
   const actions=c.allowedActions.map(a=>a.id);
   assert.deepEqual(actions,pkt.generationConfig.responseJsonSchema.properties.actionId.enum);
   const reply=busOffline(c,actions,c.language==='en');
   count++;
   return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(reply)}]}}]});
  };
  for(const G of [zh,en]){
   let s=G.initial(1);
   for(const move of [null,'window','route','feet','stand','hold','pin','window','space','leave']){
    const c=G.npcContext(s,move);
    const res=await send(c);
    assert.equal(res.status,200);
    const {reply}=await res.json();
    s=move===null?G.applyOpening(s,reply):G.step(s,s.pending.predictions[0]?.id??null,move,reply);
   }
   assert.equal(s.ending.kind,'apart');
   assert.equal(s.history.length,9);
  }
  global.fetch=async()=>new Response(null,{status:402});
  assert.equal((await send(zh.npcContext(zh.initial()))).status,402);
  const status=await worker.fetch(new Request(base+'/api/status'),{GEMINI_API_KEY:'local-fixture'});
  assert.equal((await status.json()).defaultMode,'offline');
 }finally{global.fetch=real;}
 console.log('Worker assets, request boundaries and',count,'simulated service turns passed.');
})().catch(err=>{console.error(err.message.slice(0,250));process.exitCode=1;});
