import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync, rmSync } from 'node:fs';
import assert from 'node:assert/strict';
const out = 'dist/check-local.cjs';
await build({
  stdin: { contents: ['usage','memory/life','memory/store','memory/consolidate','reply','animations','renderer/recording','renderer/touch','renderer/surface-input','renderer/idle/actions/firefly','renderer/company/play','habits','renderer/idle/actions/invitation','renderer/idle/life'].map(m => "export * from './src/"+m+"';").join('\n'),resolveDir:process.cwd() },
  plugins: [{
    name: 'offline-anthropic',
    setup(builder) {
      builder.onResolve({filter: /^@anthropic-ai\/sdk$/}, () => ({path:'mock',namespace:'mock'}));
      builder.onLoad({filter:/.*/,namespace:'mock'}, () => ({contents: 'export default class Client { beta = { messages: { stream: globalThis.mockStream } } }'}));
    },
  }],
  bundle:true,platform:'node',packages:'external',loader:{'.md':'text','.applescript':'text'},outfile:out,
});
try {
  const { SurfaceInput, Play, IdleLife, invitation, favorite, reinforce, readHabits, Touch, firefly, createConversation, createSelf, firstSentence, createMeter, configureMeter, afterWake, openMemory, createLife, sumUpEpisode, compactPrompt, exampleAnimations, VoiceListener } = createRequire(import.meta.url)('../'+out);
  const db = openMemory(':memory:');
  configureMeter(db);
  const meter = createMeter(db);
  db.setValue('preferences',{ limit: 2 });
  const first = meter.reserve('chat');
  const second = meter.reserve('summary');
  assert.throws(()=>meter.reserve('dev'), /limite/);
  second({input_tokens:5,output_tokens:7});
  first({input_tokens:10,output_tokens:8,cache_read_input_tokens:124,cache_creation_input_tokens:9});
  const stats = createMeter(db).totals();
  assert.deepEqual([stats.chat,stats.summary,stats.input,stats.output,stats.read,stats.write],[1,1,15,15,124,9]);
  db.setValue('preferences',{offline:true});
  assert.throws(()=>meter.reserve('chat'),/local/);
  const id=db.openEpisode();
  db.addTurn(id,'(the owner came back into view; you spoke first)','Oi!');
  assert.equal(await sumUpEpisode(db,id),false);
  assert.equal(db.unsummed().length,0);
  db.setValue('preferences',{limit:19});
  process.env.ANTHROPIC_API_KEY='local-simulation';
  const requests=[];
  globalThis.mockStream = request => {
    requests.push(request);
    const parsed_output={speech:'Tudo certo.',mood:{happy:0,excited:0,confident:0,close:0},color:''};
    return {
      on(){},
      async finalMessage(){return {parsed_output,content:[{type:'text',text:JSON.stringify(parsed_output)}],usage:{input_tokens:2,output_tokens:1}};}
    };
  };
  const conversation=createConversation(createSelf());
  const signal=new AbortController().signal;
  for(let i=1;i<=17;i++) await conversation.reply('rodada '+i,signal);
  assert.equal(requests[15].messages.length,31);
  assert.equal(requests[16].messages.length,1);
  assert.match(requests[16].messages[0].content,/rodada 15[\s\S]*rodada 16[\s\S]*rodada 17/);
  await assert.rejects(conversation.reply('mais uma',signal),/limite/);
  assert.equal(requests.length,17);
  assert.equal(meter.totals().chat,18);
  db.close();
  const life=createLife(':memory:',()=>{});
  life.record('Teste',{speech:'Tudo bem.',remember:['owner: Prefere chá.']});
  const fact=life.facts()[0];
  life.editFact(fact.id,'Prefere café.');
  assert.equal(life.facts()[0].text,'Prefere café.');
  life.editFact(fact.id,null);
  assert.equal(life.facts().length,0);
  assert.equal(afterWake('Oi, Lua','Lua'),undefined);
  assert.equal(afterWake('Lua, que horas são?', 'lua'),'que horas são?');
  assert.equal(afterWake('Luar','Lua'),undefined);
  assert.equal(afterWake('Amigosi, oi','Anygoshi'),'oi');
  assert.equal(afterWake('Oi',''),'Oi');
  assert.equal(firstSentence('{"speech":"Essa frase ainda não acabou'),undefined);
  assert.equal(firstSentence('{"speech":"Essa frase já acabou. Mais'), 'Essa frase já acabou.');
  assert.ok(!compactPrompt.includes('<examples>'));
  const catalog=exampleAnimations();
  assert.ok(catalog.length>10 && catalog.every(a=>compactPrompt.includes(a.name+':')&&(a.point||a.body)));
  const before=readFileSync('src/prompt.md').length;
  console.log('Prompt bytes:',before,'->',Buffer.byteLength(compactPrompt),'motions:',catalog.length);
  let turns=0;
  const v=new VoiceListener({onLevel(){},onDiscard(){},onSpeechStart(){},onUtterance(){turns++;}});
  function sound(n){for(let i=0;i<n;i++)v.add(new Float32Array(1024).fill(0.1));for(let i=0;i<16;i++)v.add(new Float32Array(1024));}
  sound(1);assert.equal(turns,0);sound(3);assert.equal(turns,1);v.hold();sound(5);assert.equal(turns,1);
  const surface = new SurfaceInput();
  surface.beginTouch({x:10,y:20});
  surface.endTouch();
  assert.deepEqual(surface.sample(),{x:10,y:20,pressed:true});
  assert.equal(surface.sample(),undefined);
  surface.beginTouch({x:10,y:20});
  surface.sample();
  surface.moveTouch({x:12,y:25});
  assert.deepEqual(surface.sample(),{x:12,y:25,pressed:true});
  surface.cancel();
  assert.equal(surface.sample(),undefined);
  const pet = new Touch();
  const step = (time,x,pressed,enabled=true) => pet.step(1/60,time,{x,y:125,pressed},150,150,82,enabled,0.3);
  step(0,150,false);
  assert.ok(pet.gaze);
  step(2,150,false);
  assert.equal(pet.gaze,undefined);
  step(3,150,true);
  assert.ok(pet.contact);
  let sparks=0;
  for(let i=1;i<=90;i++) {
    step(3+i/60,150+40*Math.sin(i/10),true);
    if(pet.reward) sparks++;
  }
  assert.equal(sparks,1);
  assert.ok(pet.posture.eyeSmile>0.6);
  step(5,155,true,false);
  assert.deepEqual(pet.posture,{});
  for(const side of [-1,1]) for(let i=0;i<=100;i++) {
    firefly.play({progress:i/100,side},{
      spark(x,y,a){assert.ok(Math.abs(x)<120 && Math.abs(y)<120 && a>=0 && a<=1);},
      look(x,y){assert.ok(Math.abs(x)<=1 && Math.abs(y)<=1);},
      add(key,amount){assert.ok(Number.isFinite(amount));}
    });
  }
  const habits = readHabits(undefined);
  reinforce(habits, 'left', 8);
  assert.equal(favorite(habits, 8), undefined);
  reinforce(habits, 'left', 9);
  const store = openMemory(':memory:');
  store.setValue('company:habits', habits);
  const restored = readHabits(store.value('company:habits'));
  store.close();
  assert.equal(favorite(restored, 10),'left');
  assert.equal(favorite(restored, 18), undefined);
  for(let i=0;i<3;i++) reinforce(restored,'rhythm',8);
  assert.equal(favorite(restored, 8),'rhythm');
  assert.equal(invitation(undefined, 8).name,'stretch');
  assert.equal(invitation(undefined, 15).name,'firefly');
  assert.equal(invitation(undefined, 23).name,'yawn');
  const play = new Play();
  const taps = new Touch();
  let learned = [], flashes = [];
  for(let i=0;i<220;i++){
    const down = [0,19,50].some(start => i>=start && i<start+5);
    taps.step(1/60,i/60,{x:140,y:150,pressed:down},150,150,82,true,0);
    play.step(i/60,taps,true);
    if(play.learned) learned.push(play.learned);
    if(play.flash) flashes.push(i);
  }
  assert.deepEqual(learned,['rhythm']);
  assert.equal(flashes.length,3);
  assert.ok(Math.abs(flashes[1]-flashes[0]-19)<=1 && Math.abs(flashes[2]-flashes[1]-31)<=1);
  assert.ok(play.intercept({x:225,y:62,pressed:true},{x:80,y:-90,amount:1},150,150,4,true));
  play.step(4,taps,true);
  assert.equal(play.learned,'firefly');
  play.step(4.2,taps,false);
  assert.equal(play.busy,false);
  let gifts=0;
  for(let i=0;i<300;i++){
    const x=120+25*Math.sin(Math.floor(i/6)*0.6);
    taps.step(1/60,5+i/60,{x,y:140,pressed:i<90},150,150,82,true,0);
    play.step(5+i/60,taps,true);
    if(play.learned) assert.equal(play.learned,'left');
    if(play.heart>0.99) gifts++;
  }
  assert.ok(gifts>60 && !play.busy);
  const idle = new IdleLife();
  idle.habits = Array.from({length:4},()=>({firefly:3,left:0,right:0,rhythm:0}));
  const mood={happy:0,confident:0,close:0,excited:0};
  for(let i=0;i<1200;i++) assert.equal(idle.step(1/60,i/60,true,mood,true).spark,undefined);
  let seen=false;
  for(let i=1200;i<1850;i++) seen ||= Boolean(idle.step(1/60,i/60,true,mood,false).spark);
  assert.ok(seen);
  assert.equal(idle.step(1/60,31,false,mood,false).spark,undefined);
  console.log('Local checks passed.');
} finally {rmSync(out,{force:true});}
