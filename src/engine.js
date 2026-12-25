'use strict';
const bank = @@BANK@@;
const soundData = Object.fromEntries(Object.entries(bank).map(([name,b64])=>{
 const raw=atob(b64),s=new Float32Array(raw.length>>1);
 for(let i=0;i<s.length;i++){let n=raw.charCodeAt(2*i)+raw.charCodeAt(2*i+1)*256;s[i]=(n>32767?n-65536:n)/32768}
 return [name,s];
}));
const lim=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
// This maps language to playing style, not to a diagnosis of the writer's state.
const moods={
 wistful:{name:'思念',pace:1.18,pluck:.89,wood:.82,bow:.89,wind:.49,beat:0,step:0},
 plain:{name:'平常',pace:1,pluck:1,wood:1,bow:1,wind:1,beat:1,step:0},
 urgent:{name:'着急',pace:.73,pluck:1.07,wood:1.05,bow:.75,wind:.52,beat:1.34,step:-1},
 light:{name:'轻快',pace:.84,pluck:.95,wood:1.24,bow:.50,wind:.86,beat:.77,step:1},
 easy:{name:'轻松',pace:1.35,pluck:.84,wood:.74,bow:1.19,wind:1.3,beat:0,step:0},
 busy:{name:'忙碌',pace:.88,pluck:.89,wood:1.2,bow:.68,wind:.62,beat:1.12,step:0},
 wondering:{name:'疑问',pace:1.09,pluck:.95,wood:1,bow:.88,wind:1.1,beat:.36,step:0}
};
function decideMood(text=''){
 if(typeof text!=='string'||!text.trim())return 'plain';
 const q=text.replace(/```[\s\S]*?(```|$)|`[^`]*`|https?:\/\/\S+|<[^>]+>/g,' ')
  .replace(/[“「『《][^”」』》]{0,80}[”」』》]/g,'').replace(/\s+/g,'').toLowerCase().slice(-300);
 let s=q.replace(/(比如说?|例如|举例|包括|分为|像是|譬如|情绪是|有[几哪]种|模式有)[^。！？?！]{0,90}/g,'');
 const talk=/情绪|语气|例子|举例|等等|判断.*(轻松|忙碌)|之类|风格|模式|音色|怎么区分|识别|关键词/.test(q);
 if(talk||/(?:着急|忙碌|轻快|轻松).{0,2}还是.{0,2}(?:着急|忙碌|轻快|轻松)/.test(s)||/(?:着急|轻快|轻松|忙碌).{0,3}[、,，或].{0,3}(?:着急|轻快|轻松|忙碌)/.test(s))
  s=s.replace(/(着急|轻快|轻松|忙碌|紧迫|悠闲)(的|感)?/g,'');
 const question=/[?？]|吗[呀呢啊吧。！!，,]?$|为什[么麽]|怎么|为何|哪[个里些]|可以不可以|有没有|能不能|可不可以|是不是|是否|不明白|没[有]?听到|不清楚|没懂|疑惑/.test(q);
 const parts=s.split(/但是|但|不过|然而|可是|其实|现在反而|只是|[。！!；;]/).filter(Boolean);
 let result='plain';
 for(let part of parts){
  const noRush=/不(?:是|算|怎么|用|必|太|那么)?(?:特别|很|太|那么)?着急|别急|不急|不太急|没那么急|不用急|不用赶|不赶时间|不必着急|无需着急|别着急|不用着急|不需要着急|不用马上|不必马上|不需要马上|不慌|慢慢来|先歇一歇/.test(part);
  part=part.replace(/特别/g,'很').replace(/(?:并?不[是再太]?|不要|别|没[有那么]*|无需|不必|不用|不需要)(?:特别|那么|很|太|再|想|这么|感到|觉得)?(?:着急|赶时间|心急|焦虑|立刻|马上|轻松|开心|高兴|忙碌|轻快|繁忙|赶紧|急|忙)/g,'');
  if(/快来不及|来不及|马上就要|迫在眉睫|刻不容缓|快[点些帮去给把看查]|赶快|紧急|加急|赶紧|急需|很急|着急|救急|十万火急|急死|尽快|抓紧|赶时间|马上|立刻|火烧眉毛|马上得|现在就要|只剩.{0,5}分钟|截止时间快|要迟到|等不及|心急|快超时|要超时|还有[一二三四五六七八九十0-9]+分钟|asap|urgent/.test(part))result='urgent';
  else if(/忙[得碌死坏疯不过]|忙完又|很忙|太忙|事情好多|一堆[事活]|一件接一件|忙前忙后|手忙脚乱|排满|开不完|连着开|同时[要在得有做处理跟进]|一边.+一边|忙[了到]|加班|忙翻|好多[事情任务]|接连|好几个会|忙着|忙晕|又要.+又要|一整天都在|busy/.test(part))result='busy';
  else if(/终于(?:忙完|结束|做完|下班|休息)|松[了口一]|慢慢[来走聊看喝想]|轻松|放松|休息|悠闲|散[步心]|喝[个杯点]?茶|晒太阳|从容|歇[一下会儿]|舒[服缓]|慢点|躺[着平]|不用赶|relax|takeiteasy/.test(part))result='easy';
  else if(/好[耶诶哇棒]|棒极了|太[棒好赞开心爽]|开心|高兴|轻快|愉快|好消息|太顺利|真棒|真好|好喜欢|耶|哈{2,}|搞定[了啦]|成功[啦了]|超赞|惊喜|好玩|开心极了|太酷|爱了|好极了|开心|愉悦|好期待|🥳|🎉|😄|😆|happy|awesome/.test(part))result='light';
  else if(noRush)result='easy';
  else if(!talk&&!/(?:箫|萧声|听起来|音乐|音效|乐器|曲子|曲风|模式|词义|歌曲|句子|歌词|举例|悲伤的感觉|怎么判断)/.test(q)
    &&!/(?:不再|不太|没[有]?|别|不会|并不|并非|不想|不觉得|谈不上|不是)[^，。!?！？]{0,7}(?:想家|想念|怀念|思念|想起|想你|难过|伤感)/.test(part)
    &&/(?:有点|好|突然|很|特别|真|又|开始|我)(?:想家|想念|怀念|思念|想你)|想起(?:小时候|从前|故乡|家乡|远方|那年)|我想家了|很久没回家了/.test(part))result='wistful';
 }
 return result==='plain'&&question?'wondering':result
}

const scale=[57,59,62,64,66,69,71,74,76,78,81];
// Bass, then three close guitar voices. Keep common strings ringing when the bass moves.
const shapes={
 D:[50,54,57,62], G:[43,55,59,62], Bm7:[47,54,57,62], Em7:[40,55,59,62],
 A:[45,52,57,61], Asus4:[45,52,57,62], Dadd9:[50,54,57,64], D6:[50,54,57,59]
};
const routes={
 D:{G:1,Bm7:.79,Em7:.78,Asus4:.85},
 Bm7:{Em7:.92,G:1,Asus4:.86},
 G:{Asus4:.93,A:1,Em7:.87,D:.79},
 Em7:{A:1,Asus4:.96,G:.66},
 A:{D:1,Bm7:.63},Asus4:{D:1,Bm7:.68}
};
function nextChord(path,notes,mood,at){
 const last=path.at(-1);
 if(!last){
  const a=notes.at(-1)?.n%12;
  return a===4?'Dadd9':a===11?'D6':'D'
 }
 if(notes.length&&at-notes.at(-1).t>.47)return last;
 const from=shapes[last],rank=routes[last]||routes.D;
 const shades={easy:'G',light:'G',wondering:'Asus4',busy:'Em7',urgent:'A',wistful:'Bm7'};
 const keep=notes.filter(n=>at-n.t<1.95);
 const choices=path.length>=4&&!path.slice(-3).some(id=>id.startsWith('D'))?{D:1}:rank;
 let best=-1,name='D';
 for(const [id,progress] of Object.entries(choices)){
  const chord=shapes[id];
  const shift=chord.slice(1).reduce((v,p,i)=>v+Math.abs(p-from[i+1]),0);
  // 60% voice-leading and direction, 40% the accented recent notes and phrasing.
  const continuity=.72*progress+.28*lim(1-shift/12)
      -(path.at(-2)===id&&id!=='D'?.2:0)
      -(id!=='D'&&path.some((prev,j)=>prev===last&&path[j+1]===id)?.13:0);
  let sum=0,weight=0;
  for(const h of keep){
   const w=(h.accent?1.52:1)*Math.exp((h.t-at)*1.85);
   const distance=Math.min(...chord.map(p=>Math.abs((h.n-p+66)%12-6)));
   const d=(h.n-chord[0]+60)%12;
   const fit=distance===0?(d===0?1:d===10?.57:d===7?.83:.96):
              distance===1?0:d===2?.39:.23;
   sum+=w*fit;weight+=w
  }
  const fit=weight?sum/weight:.5;
  const interaction=.78*fit+.22*(shades[mood]===id?1:.25);
  const score=.60*continuity+.40*interaction;
  if(score>best){best=score;name=id}
 }
 return name
}
function homeChord(e){
 return e.mood==='wondering'||e.p%5===3?'Dadd9':e.p%5===1?'D6':'D'
}
function pickupChord(e){
 return ['A','G','Asus4','Em7','Bm7'][e.p%5]
}

const keys={};
['qwertyuiop','asdfghjkl','zxcvbnm','1234567890'].forEach((row,r)=>{
 const notes=[[5,3,5,6,7,8,6,7,8,9],[1,2,3,4,5,6,5,4,5],[0,1,2,3,4,2,5],[0,1,2,3,4,5,6,7,8,9]][r];
 Array.from(row).forEach((key,i)=>keys[key]={p:notes[i],x:.10+.8*i/(row.length-1)})
});
const ext=[2,5,4,7,6,4,3,5,2,3,1,2];
// Keep key timing intact. Within a phrase choose a nearby position on the D pentatonic scale.
function velocity(prev,t){
 let sum=0,w=0;
 for(let i=prev.length-1;i>=0&&i>=prev.length-5;i--){
  const dt=(i===prev.length-1?t:prev[i+1].t)-prev[i].t;
  if(dt>.73)break;
  const weight=.72**(prev.length-i-1);
  sum+=lim((.418-dt)/.31)*weight;w+=weight
 }
 return w?lim(sum/w*lim(.33+.29*w)):0;
}
function stroke(prev,t,key,via){
 const k=String(key).toLowerCase(),mapped=keys[k];
 const punc=/^[，。,.、；！：？?!;:'"\-\s]$/u.test(k);
 let p=via!=null?lim(via,0,10):mapped?mapped.p:punc?2:ext[(k.codePointAt(0)||prev.length)%ext.length];
 const x=mapped?mapped.x:.105+.078*p;
 const kind=k==='backspace'?'erase':punc?'air':'pluck';
 const last=prev.at(-1),gap=last?t-last.t:10;
 const v=kind==='pluck'?velocity(prev,t):0;
 // Fold only wide leaps. Preserve the pitch class unless a large jump would interrupt a rapid run.
 if(kind!=='pluck')p=last?.p??2;
 else{
  p=p===0?5:p===10?5:p;
  if(last&&gap<1.48){
   const d=p-last.p,limit=v>.63?2:3;
   if(Math.abs(d)>limit&&p-5*Math.sign(d)>=0&&p-5*Math.sign(d)<=10)p-=5*Math.sign(d);
   if(Math.abs(p-last.p)>limit)p=last.p+limit*Math.sign(p-last.p)
  }
 }
  p=lim(p,0,10);
 const run=gap>.68?1:(last.run||1)+1;
 return {t,p,x,kind,v,who:'you',run,accent:gap>.405||run%4===1,close:gap<.072,rush:gap<.082&&!!last?.close};
}
function tailOf(events){
 let out=[];
 for(let i=events.length-1;i>=0&&out.length<23;i--){
  const e=events[i];if(e.kind!=='pluck')continue;
  if(out.length&&(out.at(-1).t-e.t>2.6||out[0].t-e.t>6.5))break;
  out.push(e)
 }
 return out.reverse()
}
function replyFor(notes,ending,start=0,mood='plain'){
 const style=moods[mood]||moods.plain;
 const line=notes.slice(-7),last=line.at(-1);
 const es=(ending?.length?ending:[5,3,2]),out=[];
 let t=start,p=last?.p??4;
 const gaps=line.slice(1).map((e,i)=>e.t-line[i].t);
 const span=gaps.length?gaps.reduce((a,b)=>a+b)/gaps.length:.29;
 const beat=lim(span*1.18,.206,.41);
 const set=(kind,q,complete=false)=>{
  p=lim(q,0,10);
  out.push({t,p,x:.105+.078*p,v:.18,kind,who:'bot',slot:out.length,complete});
 };
 if(line.length){
  set('echo',p);
  // Reuse a recognizable pause, then turn the melodic contour back towards the tonic.
  if(gaps.length){
   const longest=gaps.indexOf(Math.max(...gaps));
   const slots=[...new Set([0,...(gaps[longest]>.34?[longest]:[]),gaps.length-1])].sort((a,b)=>a-b);
   for(const j of slots){
    t+=lim(gaps[j]*.88+.044,.13,.72);
    const d=line[j+1].p-line[j].p;
    let change=d?Math.sign(-d)*(Math.abs(d)>1?2:1):(es[(j+1)%es.length]%2?1:-1);
    if(p+change<0||p+change>10)change=-change;
    set('echo',p+change)
   }
  }
  t+=beat*1.32
 }
 if(!line.length){
  set('echo',3+es[0]%3);t+=beat*.77;
  set('echo',p+(es[1]%2?2:-1));t+=beat;
  set('echo',p+(p>5?-2:2));t+=beat*1.2
 }
 if(mood==='busy'||mood==='urgent'){
  set('echo',p+(p<6?1:-1));t+=beat*.65
 }
 const target=p>4?7:2;
 const lead=es[0]%2?target-1:target+1;
 const q=lead===p?(target>4?5:4):lead;
 set('finish',p+lim(q-p,-2,2));
 t+=beat*(es[1]%2?1.18:1.46);
 set('finish',mood==='wondering'?(p>=7?8:p+1):target,true);
 for(const e of out){
  e.mood=mood;e.t=start+(e.t-start)*style.pace;
  if(mood==='busy'&&e.slot)e.t=start+.18*e.slot+(e.slot%2?.049:0);
  if(mood==='light'&&e.slot&&!e.complete)e.t+=.027*(e.slot%2===1?1:-.6);
  if(mood==='urgent'&&e.slot)e.t=start+(e.t-start)*(1-e.slot*.023);
  if(mood==='light'&&e.slot){
   e.p=e.complete?7:lim(e.p+(e.slot%2?2:1),3,9)
  }
  if(mood==='busy'&&e.slot){
   const step=out[0].p>5?4:2;
   e.p=e.complete?2:step+[0,2,0,1][(e.slot-1)%4]
  }
  if(mood==='urgent'&&e.slot){
   e.p=e.complete?7:lim(Math.round(e.p*.5+out[0].p*.5)+Math.ceil(e.slot/2),2,9)
  }
  e.x=.105+e.p*.078;
 }
 if(line.length&&out.length>2){
  // The accompaniment uses the last played tempo, the response keeps the player's distinct pause.
  const duration=out.at(-1).t-start;
  out[0].interval=lim(.197+.32*span,.226,.335);
  out[0].duration=duration;
  out[0].energy=line.reduce((v,a)=>v+(a.v||0),0)/line.length
 }
 return out
}
function cadence(t,p=2){return {t,p,x:.5,v:0,kind:'send',who:'you'}}
function endingOf(text){
 const ps=Array.from(text).filter(c=>/[\u3400-\u9fff0-9a-zA-Z]/.test(c)).map(c=>c.codePointAt(0)%7+1);
 return ps.length?[ps.at(-1),ps.at(-2)??5,ps.at(-3)??4,2]:[5,4,2]
}
// Only keep a small musical outline. No sentence or key characters travel with the score.
function themeFor(reply,data={}){
 const line=reply.filter(e=>!e.cue),ending=data?.notes||[];
 const chunks=String(data?.lead||'').slice(0,240).replace(/https?:\/\/\S+|\]\(.*?\)|\x60[^\x60]*\x60|\*\*/g,'')
  .split(/[，。！：、,;；:？！?\n]+/).map(v=>[...v].filter(c=>/[\u3400-\u9fffA-Za-z0-9]/.test(c)))
  .filter(v=>v.length).slice(0,9);
 if(!line.length)return [];
 const opening=line.slice(0,2).map((e,j)=>({p:e.p,long:j===0||line[1].t-line[0].t>.32}));
 const phrases=chunks.map((v,i)=>{
  const syllables=v.reduce((n,c,j)=>n+(j+1)*c.codePointAt(0),0);
  const pitch=line[(i+1)%line.length].p;
  return {p:lim(Math.round((pitch+2+syllables%7)/2),1,9),long:v.length>=9}
 });
 if(!phrases.length)for(const [i,e] of line.slice(1).entries())
  phrases.push({p:lim(e.p+((ending[i]||3)%3-1),1,9),long:i%2===0});
 return [opening[0],...phrases.slice(0,1),...opening.slice(1),...phrases.slice(1),{p:line.at(-1).p,long:true}].slice(0,12)
}

function makeDemo(){
 const notes=[],t=[.28,.92,1.68,2.15,2.76,3.06,3.31,3.52,3.68,3.83,3.948,4.047,4.159,4.255,4.364,4.476,4.577,4.681,4.768,4.877,4.982,5.103,5.21,5.58,5.875,6.252,6.354,6.468,6.56,6.69];
 const letters='swrijfghtyuujhgfdsfgjkjuwktyjh';
 t.forEach((at,i)=>notes.push(stroke(notes,at,letters[i])));
 const send=7.13,echo=tailOf(notes),start=7.83,answer=replyFor(echo,[6,5,3,2],start);
 const preface=themeFor(replyFor([],[2,6,5,4],0,'plain'),{lead:'慢慢敲几下，换几个音，再打一段快的。'});
 const events=[...notes,cadence(send,notes.at(-1).p),...answer];
 const response=themeFor(answer,{lead:'听见了，换我来接住你的尾音。'});
 for(const e of events)e.theme=e.who==='bot'?response:preface;
 return {events,echo,send,start,duration:answer.at(-1).t+3.0};
}
const demo=makeDemo();
const colors={
 ep:{bow:0,xiao:1,drum:1,wood:1,strings:0,guitar:.72},
 reed:{bow:0,xiao:0,drum:1,wood:1,strings:0,guitar:.69},
 guitar:{bow:0,xiao:1,drum:1,wood:1,strings:0,guitar:1},
 ensemble:{bow:.53,xiao:1,drum:.74,wood:1,strings:.52,guitar:.72},
 silk:{bow:.8,xiao:0,drum:0,wood:.54,strings:1,guitar:0},
 pulse:{bow:0,xiao:0,drum:1.45,wood:1.06,strings:0,guitar:.84}
};
function createInstrument(ct,volume=.72){
 const buffers={},master=ct.createGain(),compress=ct.createDynamicsCompressor(),music=ct.createGain(),reply=ct.createGain();
 Object.entries(soundData).forEach(([name,d])=>{const b=ct.createBuffer(1,d.length,24000);b.getChannelData(0).set(d);buffers[name]=b});
 const sources=new Set();
 const bus=ct.createAnalyser(),out=ct.createAnalyser(),speaker=ct.createGain();
 bus.fftSize=out.fftSize=4096;
 const waves=new Float32Array(4096);
 function peak(node){
  node.getFloatTimeDomainData(waves);let a=0;
  for(const n of waves)a=Math.max(a,Math.abs(n));return a
 }
 const botSources=new Set(),fluteBus=ct.createGain(),drumBus=ct.createGain(),botDrumBus=ct.createGain();
 fluteBus.connect(reply);drumBus.connect(music);botDrumBus.connect(reply);
 let allowFlute=true,allowDrums=true;
 function sections(wind,kit){
   allowFlute=wind;allowDrums=kit;
   fluteBus.gain.setTargetAtTime(wind?1:0,ct.currentTime,.032);
   for(const ch of [drumBus,botDrumBus])ch.gain.setTargetAtTime(kit?1:0,ct.currentTime,.016);
 }
 master.gain.value=volume;
 music.connect(compress);reply.connect(bus).connect(compress);compress.connect(master).connect(out).connect(speaker).connect(ct.destination);
 compress.threshold.value=-13;compress.ratio.value=3.4;compress.knee.value=10;compress.attack.value=.003;compress.release.value=.14;
 // Two soft early reflections, no feedback or repeating accompaniment.
 for(const [time,level,pan] of [[.057,.087,-.43],[.099,.069,.47]]){
  const delay=ct.createDelay(.15),tone=ct.createBiquadFilter(),g=ct.createGain();
  delay.delayTime.value=time;tone.type='lowpass';tone.frequency.value=2850;g.gain.value=level;
  music.connect(delay);reply.connect(delay);let dest=delay.connect(tone).connect(g);
  if(ct.createStereoPanner){const pos=ct.createStereoPanner();pos.pan.value=pan;dest=dest.connect(pos)}
  dest.connect(compress)
 }
 const root={ep:62.01,reed:66.91,pad:69,nylon:59.07,bassg:50.09,kick:36,snare:38,hat:42,high:75.94,low:45.06,answer:62,bow:50.19,xiao:69.26,drum:37};
 let style='ep',mix=colors[style],bowAt=-50,windAt=-50,drumAt=-50,harmony=-1,lastP=-1,hand=false;
 const fingers=[];
 let gate=null,drumStep=0,anchorAt=-90,lastStroke=-90;
 // A touch starts a finite phrase. Its accompaniment runs on the audio clock, never on animation frames.
 let flowing=true,section=null,units=[],resolution=null;
 let tick=.288,nextTick=-90,index=0,smoothed=.33,lastTouch=-90,runLength=0;
 let chordsOn=true,notes=[],path=[],marks=[];
 const responseBed=ct.createGain(),handBed=ct.createGain();
 responseBed.connect(reply);handBed.connect(music);
 function chords(flag){
  if(chordsOn===flag)return;
  chordsOn=flag;rest(ct.currentTime,true);marks=[];
  for(const dest of [handBed,responseBed]){
   dest.gain.cancelScheduledValues(ct.currentTime);
   dest.gain.setTargetAtTime(chordsOn?1:0,ct.currentTime,.029)
  }
 }
 function chordAt(t){
  if(!chordsOn||!flowing)return '';
  let current=null;
  for(const m of marks){
   if(m.at>t||m.u&&!m.u.active)continue;
   if(!current||current.at<=m.at)current=m
  }
  return current&&t<current.until?current.id:''
 }
 function dampReply(){
  const t=ct.currentTime;
  responseBed.gain.cancelScheduledValues(t);
  responseBed.gain.setTargetAtTime(chordsOn?.20:0,t,.026);
  if(chordsOn)responseBed.gain.setTargetAtTime(1,t+.57,.26)
 }
 // A small spread between fingers softens a change without delaying a single key.
 function roll(id,t,level,span,bot=false,settle=false){
  const shape=shapes[id],spread=settle?.054:.050-.022*smoothed;
  const factor=mix.guitar?mix.guitar:.82;
  const levels=[.174,.115,.115,.103],positions=[-.26,-.07,.17,.30];
  for(let j=0;j<4;j++){
   const bass=!j,n=settle?shape[j]:[shape[0],shape[2],shape[3],shape[1]+12][j],name=mix.guitar?(bass?'bassg':'nylon'):(bass?'low':'high');
   sample(name,n,t+j*spread,level*levels[j]*factor,span-j*.068,positions[j],bot,
    bass?1580:3020,bass?.036:.022,bot?responseBed:handBed)
  }
  marks=marks.filter(m=>(!m.u||m.u.active)&&m.until>ct.currentTime-.4);
  marks.push({at:t,until:t+span,id,bot,u:section})
 }
 function voiced(u,i,t,pace){
  const shape=shapes[u.id],part=i%4;
  if(!part){
   if(!u.hold)roll(u.id,t,pace*(1.04-.04*smoothed),tick*4+.34);
   else{
    sample(mix.guitar?'nylon':'high',shape[2],t+.01,.083*pace,tick*3.7,.16,false,2200,.035,handBed);
    marks.push({at:t,until:t+tick*4,id:u.id,bot:false,u})
   }
  }else{
   // Same chord, changing the picked string. Leave the weakest subdivision open on a busy run.
   if(part===3&&smoothed>.69)return;
   const k=(i%8<4?[0,2,3,1]:[0,1,3,2])[part];
   sample(mix.guitar?'nylon':'high',shape[k],t+.009,(part===2?.111:.061)*pace*
     (mix.guitar?mix.guitar:.72),tick*3.5,k===1?.095:.22,false,2480,.025,handBed)
  }
  u.root=true
 }
 // Only amend a change that hasn't sounded. Never move the drum clock or a played note.
 function follow(t,e,f){
  const pending=units.filter(u=>u.active&&!u.closing&&u.at>t+.052);
  const j=pending.findIndex(u=>u.change);
  if(j<0)return;
  const future=pending.slice(j),first=future[0];
  const id=nextChord(path.slice(0,-1),notes,e.mood,first.at);
  if(id===first.id)return;
  path.pop();
  for(const u of future){
   cancelUnit(u,t);
   underpin(unit(u.at),u.at,e,f,u.i)
  }
 }

 // The accompaniment is finite and tied to actual notes. Each new reply supplies a new line.
 let source='codex',bedLevel=.58,weather=[],bedMain,bedBot,introGate=null;
 function patchBed(){
  for(const b of [bedMain,bedBot])if(b){
   b.gain.cancelScheduledValues(ct.currentTime);
   b.gain.setTargetAtTime(0,ct.currentTime,.044)
  }
  bedMain=ct.createGain();bedBot=ct.createGain();
  bedMain.connect(music);bedBot.connect(reply);
  bedMain.gain.value=bedBot.gain.value=bedLevel;weather=[];introGate=null
 }
 patchBed();
 function background(name,level){
  bedLevel=lim(level);
  if(name!==source){source=name;patchBed()}
  for(const b of [bedMain,bedBot]){
   b.gain.cancelScheduledValues(ct.currentTime);
   b.gain.setTargetAtTime(bedLevel,ct.currentTime,.04)
  }
 }
 function landscape(t){
  let value=0,last=null,shape=0;
  if(source==='off'||!bedLevel)return null;
  for(const m of weather){
   if(t<m.at||t>=m.end||m.u&&!m.u.active)continue;
   const age=t-m.at;
   const v=lim(age/.25)*lim((m.end-t)/.84);
   value+=.55*v;shape+=.55*v*Math.sin(m.p*.83);
   if(!last||last.at<=m.at)last=m
  }
  return last?{amount:lim(value*bedLevel*1.6),shape:shape/Math.max(.01,value),source:last.source}:null
 }
 function atmosphere(id,t,e,i,part){
  if(source==='off')return;
  const bot=e.who==='bot',ch=shapes[id]||shapes.D,theme=source==='codex'&&e.theme?.length?e.theme:null;
  const start=part==='intro',send=part==='send',end=part==='end',middle=part==='run';
  if(start){
   introGate=ct.createGain();introGate.connect(bedMain)
  }
  const mixBus=bot?bedBot:start?introGate:bedMain;
  const span=start?2.14:send?2.92:end?2.08:bot?lim((e.duration||1.14)+.94,1.26,2.65):tick*7.5+.16;
  const down=i%4===0,bar=Math.floor(i/4)+(style==='pulse'?0:1);
  const strength=(start?.82:send?.87:end?.87:bot?.83:1)*(style==='ensemble'||style==='silk'?.84:1);
  const root=ch[0]<48?ch[0]+12:ch[0];
  const voice=theme?theme[bar%theme.length]:null;
  const mid=ch[1]+(ch[1]<54?12:0);
  if(down){
   sample('pad',root,t,.225*strength,span,-.37,bot,1700,.25,mixBus);
   sample('pad',ch[2],t+.036,.172*strength,span*.97,.32,bot,2050,.28,mixBus);
   if(!theme||send||end)
    sample('pad',end?ch[1]+12:ch[3],t+.077,.147*strength,span*.96,.16,bot,2400,.33,mixBus)
  }
  let pitch=ch[3];
  if(start&&theme){
   // Bring back the first actual answering pitch on the very next key.
   pitch=scale[theme[0].p];
   sample('pad',pitch,t+.063,.193*strength,span*.86,.44,false,2140,.25,mixBus)
  }
  if(middle&&theme){
   const off=!down;
   if(off&&voice.long)return;
   // Preserve the direction of the answer while fitting the nearest chord tones.
   const step=off?theme[(bar+1)%theme.length]:voice;
   const target=lim(scale[step.p]+(bar%6===4?-3:0),56,74);
   const options=[...new Set([mid,ch[2],ch[3],ch[1]+12,root+12,ch[2]+12,ch[3]+12])].filter(n=>n>=55&&n<=74);
   pitch=options.sort((a,b)=>Math.abs(target-a)-Math.abs(target-b))[0];
   const len=tick*(off?3.3:voice.long?6.1:3.9);
   sample('pad',pitch,t+.046,(off?.16:.229)*strength,len,.51,bot,2650,.19,mixBus);
   sample('ep',pitch,t+.049,(off?.09:.129)*strength,len,.43,bot,2300,.043,mixBus)
  }
  if(!middle&&bot&&!end&&theme){
   const n=theme[0].p>6?ch[1]+12:ch[3];
   sample('ep',n,t+.083,.112,1.22,-.29,true,2250,.045,mixBus)
  }
  weather=weather.filter(m=>(!m.u||m.u.active)&&m.end>ct.currentTime);
  weather.push({at:t,end:t+span,p:pitch,u:section,opening:start,bot,source:theme?'codex':'strings'})
 }
 function melodic(e,t,n,v,strength,pan){
  const ep=style==='ep',kind=ep?'ep':'reed';
  const fast=e.close||v>.72,level=ep?.425-.102*v:.255-.050*v;
  const gain=strength*level*(n>72?1-.021*(n-72):1);
  const duration=ep?(flowing?2.06-.32*v:1.28-.53*v):(flowing?1.71-.27*v:1.02-.27*v);
  sample(kind,n,t,gain,duration,-.14+pan*(ep?.48:.19),false,
    ep?3950:2830,ep?.013:(fast?.031:.048));
  e[kind]=true
 }

 function unit(at,closing=false){
  const tone=ct.createGain(),kitGate=ct.createGain();tone.connect(chordsOn?handBed:music);kitGate.connect(drumBus);
  const u={at,closing,tone,kitGate,nodes:[],active:true,beat:'',root:false};
  units.push(u);return u
 }
 function cancelUnit(u,t){
  if(!u||!u.active||u.at<=t)return;
  u.active=false;
  for(const s of u.nodes)try{s.stop(t)}catch{}
  u.tone.gain.setValueAtTime(0,t);u.kitGate.gain.setValueAtTime(0,t)
 }
 function rest(t,forget=false){
  // Erasing keeps the phase for a quick correction, but doesn't play a new beat.
  const pending=units.filter(u=>u.active&&u.at>t&&!u.closing);
  for(const u of units)cancelUnit(u,t);
  resolution=null;nextTick=-90;
  if(forget){
   path=[];notes=[];index=runLength=0;lastTouch=-90;tick=.288;smoothed=.33;
  }else{
   notes.pop();runLength=Math.max(0,runLength-1);
   if(!runLength&&introGate){
    introGate.gain.setTargetAtTime(.00001,t,.038);
    for(const m of weather)if(m.opening)m.end=Math.min(m.end,t+.18);
    introGate=null
   }
   if(pending.some(u=>u.change))path.pop();
   if(pending.length&&runLength>=2){
    nextTick=pending[0].at;index=pending[0].i
   }else{index=0;path=[]}
  }
 }
 function lightAt(t){
  for(let i=units.length-1;i>=0;i--){
   const u=units[i];
   if(!u.active||u.at>t)continue;
   if(t-u.at<(u.closing?.46:.196))return u;
   break
  }
  return null
 }
 function underpin(u,t,e,f,i){
  section=u;
  const strong=style==='pulse',pace=.81+.24*smoothed;
  const part=i%8,down=part%4===0,up=part%4===2;
  u.i=i;
  if(chordsOn){
   u.change=down;
   if(down){
    const id=nextChord(path,notes,e.mood,t);
    u.hold=id===path.at(-1);path.push(id);if(path.length>6)path.shift()
   }
   u.id=path.at(-1)||'D';
   voiced(u,i,t,pace)
  }else if(mix.guitar){
   const pitch=[50,57,64,57,45,57,62,59][part];
   const amp=down?.155:up?.079:.045;
   sample(down?'bassg':'nylon',pitch,t+.004,amp*pace*(strong?.88:1),down?1.93:1.12,
          down?-.24:.16,false,down?1500:2380,down?.041:.025);
   u.root=true
  }else if(mix.strings&&down){
   sample('low',part===0?50:45,t,.109,1.48,-.18,false,1400,.045);
   u.root=true
  }
  if(i%4===0||(i%4===2&&source==='codex'&&e.theme?.length))
   atmosphere(u.id||(part<4?'D':'Asus4'),t,e,i,'run');
  if(allowDrums&&mix.drum&&f.beat){
   const voice=down?'kick':up?'snare':'hat';
   const level=(strong?.87:.52)*pace*f.beat*(i===0?.78:1);
   if(style==='ensemble'&&down){
    sample('drum',42,t,.26*level,.38,-.10,false,2100,.012);u.beat='hand'
   }else{kit(u,t,voice,level);u.beat=voice}
   // Only the light which is actually sounding is rendered as a beat, never as a keypress.
  }
  section=null
 }
 function closePhrase(at,e){
  const u=unit(at,true);section=u;
  if(chordsOn){
   u.id=homeChord(e);
   roll(u.id,at,.82,1.97,false,true)
  }else if(mix.guitar){
   sample('bassg',50,at,.133,1.83,-.18,false,1650,.047);
   sample('nylon',e.p%5===4?54:57,at+.039,.082,1.57,.11,false,2120,.038)
  }else{
   sample('low',50,at,.118,1.36,-.18,false,1430,.059)
  }
  atmosphere(u.id||'D',at,e,0,'end');
  u.root=true;section=null;resolution=u;
 }
 function accompany(e,t,f){
  units=units.filter(u=>u.active&&ct.currentTime-u.at<3.1);
  const gap=t-lastTouch;
  if(gap>1.58)rest(t,true);
  if(!runLength&&style!=='pulse')atmosphere(homeChord(e),t,e,0,'intro');
  if(resolution&&resolution.active&&resolution.at<=t){
   path=[resolution.id||'D'];notes=[];index=1;nextTick=resolution.at+tick
  }
  if(chordsOn)notes=[...notes,{n:scale[e.p],accent:e.accent,t}].slice(-7);
  cancelUnit(resolution,t);resolution=null;
  lastTouch=t;runLength++;
  if(runLength===1)smoothed=.32;
  else{
   // Fast keystrokes change intensity immediately. Tempo moves gradually over several beats.
   const rate=lim((.48-gap)/.38);
   smoothed+=lim(.20*(rate-smoothed),-.09,.09)
  }
  if(runLength<(style==='pulse'?1:3))return;
  if(chordsOn)follow(t,e,f);
  if(nextTick>0&&nextTick<t-.44&&!path.length){index=0;nextTick=-90}
  if(nextTick<0)nextTick=t+.016;
  while(nextTick<t-.048){index++;nextTick+=tick}
  const target=lim(.334-.094*smoothed+(e.mood==='easy'?.015:e.mood==='urgent'?-.012:0),.234,.34);
  let count=0;
  while(nextTick<=t+.86&&count++<5){
   const at=Math.max(t+.004,nextTick),u=unit(at);
   underpin(u,at,e,f,index++);
   if(u.beat){e.drum=true;e.piece=u.beat}
   tick+=lim((target-tick)*.26,-.009,.009);
   nextTick=at+tick
  }
  // One cadence, only if the player does not continue. No idle loop or timer.
  if(runLength>=4)closePhrase(nextTick,e)
 }

 function sample(name,midi,t,gain,len,pan=0,bot=false,dull=0,attack=.004,bed=null){
  if(gain<.0001)return;
  const rate=2**((midi-root[name])/12),node=ct.createBufferSource(),g=ct.createGain();
  node.buffer=buffers[name];node.playbackRate.value=rate;
  if(name==='reed'){
   node.playbackRate.setValueAtTime(rate,t);
   node.playbackRate.linearRampToValueAtTime(rate*.998,t+.36/rate);
   node.playbackRate.linearRampToValueAtTime(rate*.984,t+1.3/rate)
  }
  const span=Math.min(len,node.buffer.duration/rate-.004),long=name==='bow'||name==='xiao';
  const a=g.gain;
  a.setValueAtTime(.00001,t);a.linearRampToValueAtTime(gain,t+(long?.074:Math.min(span*.30,attack)));
  if(name==='pad'){
   a.setValueAtTime(gain,t+span*.38);
   a.linearRampToValueAtTime(.52*gain,t+span*.69);
   a.exponentialRampToValueAtTime(.00003,t+span)
  }else if(name==='reed'||name==='ep'){
   a.setValueAtTime(gain,t+span*(name==='ep'?.36:.32));
   a.linearRampToValueAtTime(gain*.56,t+span*.64);
   a.exponentialRampToValueAtTime(.00004,t+span)
  }else if(long){
   a.setValueAtTime(gain,t+span*.55);a.linearRampToValueAtTime(.65*gain,t+span*.77);
   a.linearRampToValueAtTime(.00001,t+span)
  }else if(flowing&&!bot&&['nylon','bassg','high','low'].includes(name)){
   // Retain the recorded natural decay. Use a long taper rather than a hard gate.
   a.setValueAtTime(gain,t+span*.4);
   a.linearRampToValueAtTime(gain*.52,t+span*.74);
   a.linearRampToValueAtTime(.00003,t+span)
  }else{
   a.setValueAtTime(gain,t+span*.42);a.exponentialRampToValueAtTime(.00004,t+span)
  }
  let dest=node;
  if(dull){const low=ct.createBiquadFilter();low.type='lowpass';low.frequency.value=dull;dest=dest.connect(low)}
  dest=dest.connect(g);
  if(ct.createStereoPanner){const pos=ct.createStereoPanner();pos.pan.value=lim(pan,-.76,.76);dest=dest.connect(pos)}
  const kit=name==='kick'||name==='snare'||name==='hat'||name==='drum';
  if(bed===bedMain||bed===bedBot){dest.connect(bed);if(section)section.nodes.push(node)}
  else if(section){dest.connect(kit?section.kitGate:section.tone);section.nodes.push(node)}
  else dest.connect(bed||(name==='xiao'?fluteBus:kit?(bot?botDrumBus:drumBus):bot?reply:gate||music));
  node.start(t);node.stop(t+span+.005);sources.add(node);if(bot)botSources.add(node);
  node.onended=()=>{sources.delete(node);botSources.delete(node)};
 }
 function bow(e,t,bot){
  if(!mix.bow||t-bowAt<1.38)return;
  if(e.kind==='pluck'&&t-bowAt<1.86&&!e.accent)return;
  // Low open strings are shared across rapid strokes. Each bow has a finite, tapering decay.
  let m=bot||e.kind==='send'?50:[45,47,50,45,50][e.p%5];
  if(!bot&&e.kind==='pluck'&&m===harmony&&t-bowAt<2.9)m=m===50?45:50;
  sample('bow',m,t,.112*mix.bow*(moods[e.mood]||moods.plain).bow,2.92,-.27,bot,1680);
  harmony=m;bowAt=t;e.bow=true
 }
 // Every played melody note has a separate release. Backspace only fades an existing one.
 function release(f,t,tau=.035){
  if(!f||f.released)return;
  f.released=true;f.node.gain.setTargetAtTime(.00001,t,tau)
 }
 function beginString(e,t){
  const current=fingers.filter(f=>!f.released).length;
  const last=fingers.at(-1);
  if(style==='reed'&&last&&t-last.t<1.5)release(last,t,flowing?(e.close?.036:.052):.027);
  else if(last&&last.p===e.p&&t-last.t<.47)release(last,t,flowing?.069:.027);
  if(flowing){
   const alive=fingers.filter(f=>!f.released&&t-f.t<2.24);
   if(alive.length>=4)release(alive[0],t,.128);
  }else if(current>=(e.v>.60?2:3))release(fingers.find(f=>!f.released),t,.04);
  gate=ct.createGain();gate.connect(music);fingers.push({node:gate,p:e.p,t});
  while(fingers.length>18)fingers.shift()
 }
 function endString(t){
  for(let i=fingers.length-1;i>=0;i--)if(!fingers[i].released){release(fingers[i],t,.032);break}
 }
 function guitar(e,t,n,gain,pan,bot=false){
  if(!mix.guitar)return;
  const bass=n<=54,speed=e.v||0;
  const sustain=flowing&&!bot?(bass?2.05:1.87)-.21*speed:(bass?1.72:1.51)-.88*speed;
  sample(bass?'bassg':'nylon',n,t,gain*mix.guitar,sustain*(e.mood==='easy'?1.14:1),pan,bot,3200+1050*speed,bass?.016:.013);
  e.guitar=true
 }
 function kit(e,t,voice,level,bot=false){
  if(!allowDrums||!mix.drum||!level)return;
  const strength=level*mix.drum;
  if(voice==='kick')sample('kick',36,t,.37*strength,.38,-.04,bot,1750,.006);
  if(voice==='snare')sample('snare',37.7,t,.214*strength,.233,.12,bot,4900,.005);
  if(voice==='hat')sample('hat',41.2,t,.085*strength,.118,.25,bot,7750,.004);
  e.drum=true;e.piece=voice
 }
 function rhythm(e,t,f){
  if(!allowDrums||!mix.drum||!f.beat||e.close)return;
  const strong=style==='pulse',hurry=e.mood==='busy'||e.mood==='urgent';
  if(!strong&&e.run<3&&!hurry)return;
  if(!strong&&!hurry&&e.v<.23)return;
  if(t-drumAt>(strong?1.15:.86))drumStep=0;
  if(t-drumAt<(strong?.142:.185))return;
  const pattern=['kick','hat','snare','hat','kick','hat','snare','hat'];
  const voice=pattern[drumStep++%pattern.length];
  const level=(strong?.92:.585)*(.68+.34*e.v)*f.beat;
  if(style==='ensemble'&&voice==='kick'){
    sample('drum',42,t,.26*level,.38,-.10,false,2100,.012);e.drum=true;e.piece='hand'
  }else kit(e,t,voice,level);
  drumAt=t
 }
 function hit(e,t=ct.currentTime){
  t=Math.max(t,ct.currentTime);e.ep=e.reed=e.wind=e.bow=e.drum=e.guitar=e.string=e.wood=false;e.piece='';
  if(e.kind==='erase'){if(flowing)rest(t);endString(t);lastP=-1;return e}
  // Committing text is visual. No second pluck for an IME selection or a space.
  if(e.kind==='air'||e.kind==='breath')return e;
  const n=scale[e.p],pan=(e.x-.5)*.76,v=e.v||0;
  const f=moods[e.mood]||moods.plain;
  if(e.who==='bot'){
   const gain=(e.cue?.345:e.slot===0?.46:e.complete?.353:.397)*Math.max(.86,mix.wood)*f.wood;
   if(e.slot===0&&!e.cue)bow(e,t,true);
   sample('answer',n,t,gain,(e.complete?1.28:.9)*f.pace,.24+pan*.34,true,5200,.009);
   e.wood=true;
   if(e.cue)return e;
   if(flowing&&(e.slot===0||e.complete)&&t-lastTouch>.82)
    atmosphere(e.complete?homeChord(e):pickupChord(e),t,e,0,e.complete?'end':'reply');
   if(flowing&&mix.drum&&allowDrums&&f.beat&&e.mood==='plain'&&style!=='pulse'&&e.slot===0&&e.interval){
    const amp=.32+.16*e.energy;
    for(let i=0;i*e.interval<e.duration-.09&&i<9;i++){
     kit(e,t+i*e.interval,['kick','hat','snare','hat'][i%4],amp*(i<4?1:.7),true)
    }
   }
   if((e.mood==='busy'||e.mood==='urgent'||style==='pulse'||e.mood==='light')&&mix.drum){
    const drumVoice=['kick','hat','snare','hat'][e.slot%4];
    kit(e,t,drumVoice,e.mood==='light'?.49:.79,true)
   }
   if(mix.strings){
    sample('high',n,t,.145*mix.strings,.85,.08+pan*.46,true,3650,.019);e.string=true
   }
   if(e.complete){
    // No automatic flute on ordinary questions, light or restful sentences.
    if(allowFlute&&mix.xiao&&e.mood==='wistful'&&t-windAt>1.9){
     sample('xiao',69,t+.05,.072,1.38,.28,true,2300);windAt=t;e.wind=true
    }
    if(flowing&&chordsOn){
     roll(homeChord(e),t,.99,2.04,true,true);
     if(mix.guitar)e.guitar=true;else e.string=true
    }else{
     guitar(e,t+.026,n-12,.23,-.19,true);
     if(!mix.guitar)sample('low',50,t,.13,1.3,-.12,true,1600,.022)
    }
   }else if(!e.slot){
    if(flowing&&chordsOn){
     const bed=chordAt(t);
     if(!bed||t-lastTouch>.95){
      const name=pickupChord(e);
      roll(name,t,.91,lim((e.duration||1.12)+.25,1,1.9),true);
      if(e.duration>.74){
       for(let j=1;j<=3&&j*e.interval<e.duration-.21;j++)
        sample(mix.guitar?'nylon':'high',shapes[name][[0,2,3,1][j]],t+j*e.interval,
            (j===2?.118:.070)*f.pluck,1.1,-.15,true,2250,.022,responseBed)
      }
      if(mix.guitar)e.guitar=true;else e.string=true
     }
    }else guitar(e,t+.02,50,.18,-.21,true)
   }
   return e
  }
  if(e.kind==='send'){
   const ended=resolution&&resolution.active&&resolution.at<=t&&t-resolution.at<1.12;
   if(flowing)rest(t,true);
   fingers.length=0;
   if(ended){anchorAt=t;drumStep=0;lastStroke=drumAt=-80;lastP=-1;return e}
   const rootNote=e.p%5===1?47:50;
   if(flowing)atmosphere(e.p%5===4||e.p%5===1?'Bm7':'Asus4',t,e,0,'send');
   if(flowing&&chordsOn){
    roll(e.p%5===4||e.p%5===1?'Bm7':'Asus4',t,.95,1.46,false,true);
    if(mix.guitar)e.guitar=true;else e.string=true
   }else if(mix.guitar){
    guitar(e,t,rootNote,.18,-.14);
    guitar(e,t+.047,57,.145,.075)
   }else{
    sample('low',rootNote,t,.166,1.39,-.12,false,1700,.023);e.string=true
   }
   anchorAt=t;drumStep=0;lastStroke=drumAt=-80;lastP=-1;
   return e
  }
  if(t-lastStroke>.71)drumStep=0;
  lastStroke=t;
  const strength=flowing?f.pluck*(e.close?.665:e.accent?.944:.887)*(lastP===e.p?.88:1):
     f.pluck*(e.close?.46:e.accent?1.02:.92)*(lastP===e.p?.82:1);
  beginString(e,t);
  if(style==='ep'||style==='reed')melodic(e,t,n,v,strength,pan);
  else if(mix.guitar){
   guitar(e,t,n-12,(flowing?.333-.068*v:.352-.082*v)*strength,-.13+pan*.53);
   if(!flowing&&t-anchorAt>1.40&&e.accent&&e.p>=4&&!e.close){
    const bass=e.p%5===1?47:50;
    sample('bassg',bass,t+.012,.11*mix.guitar,1.63,-.18,false,1250,.035);
    anchorAt=t
   }
  }
  if(mix.strings){
   // One soft pick per key, switching registers rather than doubling every note.
   const deep=v>.58&&e.accent;
   if(deep)sample('low',n-23.96,t,.30*strength*mix.strings,.78,-.06+pan*.44,false,3000,.020);
   else sample('high',n,t,(.467-.125*v)*strength*mix.strings,(flowing?1.45-.21*v:1.19-.65*v),-.17+pan*.55,false,3450+v*650,.017);
   e.string=true
  }
  gate=null;bow(e,t,false);if(flowing)accompany(e,t,f);else rhythm(e,t,f);lastP=e.p;
  return e
 }
 function duck(){dampReply();const t=ct.currentTime;reply.gain.cancelScheduledValues(t);reply.gain.setTargetAtTime(.64,t,.018);reply.gain.setTargetAtTime(1,t+.34,.195)}
 function stopReply(){
  const t=ct.currentTime;
  marks=marks.filter(m=>!m.bot);weather=weather.filter(m=>!m.bot);
  responseBed.gain.cancelScheduledValues(t);
  responseBed.gain.setTargetAtTime(chordsOn?1:0,t,.02);
  reply.gain.cancelScheduledValues(t);
  if(botSources.size){
   reply.gain.setTargetAtTime(.0001,t,.003);
   for(const s of botSources){try{s.stop(t+.014)}catch{}}
   botSources.clear()
  }
  reply.gain.setTargetAtTime(1,t+.016,.004)
 }
 function clear(){
  const t=ct.currentTime;
  for(const s of sources){try{s.stop(t+.016)}catch{}}
  rest(t,true);units=[];marks=[];weather=[];introGate=null;sources.clear();botSources.clear();fingers.length=0;gate=null;lastStroke=anchorAt=-90;drumStep=0;bowAt=windAt=drumAt=-50;hand=false;harmony=lastP=-1;
  for(const dest of [responseBed,handBed]){
   dest.gain.cancelScheduledValues(t);dest.gain.setTargetAtTime(chordsOn?1:0,t,.009)
  }
  for(const dest of [music,reply]){dest.gain.cancelScheduledValues(t);dest.gain.setTargetAtTime(.0001,t,.004);dest.gain.setTargetAtTime(1,t+.022,.01)}
 }
 return {hit,clear,duck,master,sections,stopReply,lightAt,chords,chordAt,landscape,background,flow(flag){if(flowing!==flag){rest(ct.currentTime,true);marks=[];patchBed();flowing=flag;drumAt=-90;drumStep=0}},listen:()=>[peak(bus),peak(out)],testSilence(){speaker.gain.value=0},mode(id){if(colors[id]){if(id!==style){rest(ct.currentTime,true);marks=[]}style=id;mix=colors[id];drumStep=0;drumAt=anchorAt=-90}},volume(v){master.gain.setTargetAtTime(v,ct.currentTime,.022)}}
}
