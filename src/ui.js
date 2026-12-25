const $=id=>document.getElementById(id),speak=(a,p)=>{if(nativeMac)window.webkit.messageHandlers.rain.postMessage({a,p})};
let live=nativeMac,paused=false,detail='等待输入',shortName='选定的 Codex 会话',waiting=false,ask=[],frozen=[],matched=0,tailN=0;
let lastKey=-100,botEnd=-100,botAt=-100,liveHeat=0,started=-1,score=[],cursor=0,duration=0,playType='',ac,inst,volume=.74,muted=false,seq=0,coda=[],replayData=null,highlight=-1,answering=false,loadState=0;
let nativeBase=0,lastNative=0,estimate=false,frameID=null,until=0,sendAt=-100,barTimer=0,coolUntil=0;
const now=()=>performance.now()/1000, recent=(t)=>t-lastKey<.68;
let fluteOn=true,drumsOn=true,legato=true,withChords=true;
let preset='ep',take=[],sentTake=[],botLine=[],meter={},lastBreath=-100,lastSendTime=-100;
const parts=Array.from(document.querySelectorAll('[data-v]'));
let backing='codex',balance=.58,activeTheme=[];
function backUI(){
 const name=backing==='codex'?(live?'Codex':'回奏'):backing==='strings'?'弦乐':'关';
 $('bed').options[0].textContent=live?'Codex 回复':'上次回奏';
 $('bedName').textContent=name;$('bed').value=backing;
 $('bed').title=backing==='codex'?(live?'把这段对话上一条正式回复变成伴奏，收到回复前先用弦乐':'根据本页上次回奏伴奏，没有回奏时先用弦乐'):'选择背景音乐';
 $('backMix').classList.toggle('off',backing==='off'||!legato);
 $('bgGain').value=Math.round(balance*100);
 $('bgGain').style.setProperty('--level',Math.round(balance*100)+'%');
 $('bgGain').title='背景音量 '+Math.round(balance*100)+'%';
 $('backMix').title=$('bgGain').title;
 $('bgGain').disabled=backing==='off'||!legato;
 inst?.background(backing,balance)
}
function backgroundAt(t){
 if(!legato||muted||!volume||!balance||paused||backing==='off')return null;
 return window.previewBed?.(t)||inst?.landscape(ac?.currentTime||0)||null
}
function backDisplay(t){
 const v=backgroundAt(t),a=v?.amount||0;
 const useReply=v?v.source==='codex':backing==='codex'&&(activeTheme.length||playType==='demo');
 $('bgLabel').textContent=useReply?(live&&playType!=='demo'?'回复伴奏':'回奏伴奏'):'轻弦乐';
 $('bgLabel').hidden=!legato||backing==='off';
 $('bedNow').textContent=$('bgLabel').hidden?'背景关':$('bgLabel').textContent;
 $('swell').classList.toggle('ring',!!a);
 $('bed').parentNode.classList.toggle('ring',a>.12);
 for(const [i,bar] of Array.from($('swell').children).entries()){
  const height=a?4+Math.round(a*(6+4*Math.sin(t*8+i*2.35))):[4,9,7,4][i];
  bar.style.height=height+'px'
 }
}
$('lead').onchange=()=>{wake();changeMix($('lead').value);info(now());refocus()};
$('bed').onchange=()=>{
 backing=$('bed').value;
 if(backing!=='off'&&!legato)$('flow').click();
 if(backing!=='off'&&!balance)balance=.58;
 backUI();info(now());refocus()
};
$('bgGain').oninput=()=>{balance=+$('bgGain').value/100;backUI();info(now())};
$('bgGain').onchange=refocus;

function partSwitch(){
 const mix=colors[preset];
 const kit=!!mix.drum&&drumsOn;
 const wind=!!mix.xiao&&fluteOn&&autoTone;
 const possible={ep:preset==='ep',reed:preset==='reed',pluck:mix.strings,guitar:mix.guitar,wood:true,drum:mix.drum,wind:mix.xiao,bow:mix.bow};
 for(const item of parts)if(item.tagName==='SPAN')item.hidden=!possible[item.dataset.v];
 $('kit').disabled=!mix.drum;
 $('kit').title=mix.drum?'点按开关架子鼓':'当前音色不含架子鼓';
 $('kit').textContent='架子鼓'+(kit?' · 开':' · 关');
 $('kit').setAttribute('aria-pressed',String(kit));
 $('flute').textContent=wind?'箫 · 随语气':'箫 · 关';
 $('flute').setAttribute('aria-pressed',String(wind));
 $('flute').title=autoTone?(wind?'仅思念时轻响，点按关闭':'点按恢复随语气演奏'):'语气已关闭，箫保持静音';
 $('flute').disabled=!autoTone||!mix.xiao;
 if(!mix.xiao)$('flute').title='当前音色不含箫';
 if(!kit)meter.drum=-10;
 if(!wind)meter.wind=-10;
 inst?.sections(wind,kit)
}
function refocus(){if(!live&&!playType)$('type').focus({preventScroll:true})}
$('kit').onclick=()=>{drumsOn=!drumsOn;partSwitch();info(now());refocus()};
$('flute').onclick=()=>{fluteOn=!fluteOn;partSwitch();info(now());refocus()};
function changeMix(name){
 preset=name;
 $('lead').value=name;$('leadName').textContent=$('lead').selectedOptions[0].textContent;
 inst?.mode(name);partSwitch()
}

function updateMeter(e,t){
 if(e.ep)meter.ep=t+1.03;
 if(e.reed)meter.reed=t+.86;
 if(e.guitar)meter.guitar=t+.88;
 if(e.string)meter.pluck=t+.59;
 if(e.wood)meter.wood=t+.66;
 if(e.bow)meter.bow=t+2.4;
 if(e.wind&&autoTone&&fluteOn)meter.wind=t+1.36;
 if(e.drum&&drumsOn&&(!legato||e.who==='bot'))meter.drum=t+.22
}
let pendingRoute=false,lastAudioUse=null;
function wake(){
 const t=now();
 const idle=nativeMac&&lastAudioUse!==null&&t-lastAudioUse>60&&!playType;
 const replace=ac&&(pendingRoute||idle||(ac.state==='interrupted'&&t-lastAudioUse>.9)||ac.state==='closed');
 if(!ac||replace){
  // Build before retiring the old graph. Do not reset the current take, theme, mix, or mute.
  const old=ac,oldInst=inst;
  let next,player;
  try{
   next=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
   player=createInstrument(next,muted?0:volume);
   if(window.rainOffline)player.testSilence();
   player.mode(preset);player.flow(legato);player.chords(withChords)
  }catch(err){
   if(next)next.close().catch(()=>{});
   if(!old)throw err;
   pendingRoute=true;
   return old.state
  }
  ac=next;inst=player;pendingRoute=false;partSwitch();backUI();
  if(old){
   try{oldInst.clear()}catch{}
   if(old.state!=='closed')old.close().catch(()=>{});
   speak('outputReady',true)
  }
 }
 lastAudioUse=t;
 if(ac.state!=='running'){const current=ac;current.resume().catch(()=>{if(current===ac)pendingRoute=true})}
 return ac.state
}
function volumeUI(){
 let v=muted?0:volume;$('volume').value=Math.round(v*100);
 $('volume').style.background='linear-gradient(to right,#f5d298 0 '+Math.round(v*100)+'%,#b0d3dc4f '+Math.round(v*100)+'% 100%)';
 $('soundW').setAttribute('d',v?'M16 9Q19 12 16 15M19 5Q25 12 19 19':'M16 9L22 15M22 9L16 15');$('sound').title=v?'静音':'打开声音';$('sound').setAttribute('aria-label',$('sound').title);if(inst)inst.volume(v)
}
$('volume').oninput=()=>{wake();muted=false;volume=+$('volume').value/100;volumeUI()};
$('sound').onclick=()=>{wake();if(!volume){volume=.74;muted=false}else muted=!muted;volumeUI()};
function mark(what,help,other=false){
 $('mode').textContent=what;$('helper').textContent=help;
 document.body.classList.toggle('other',other)
}
let autoTone=true,phraseMood='plain',answerMood='plain',sentMood='plain';
let sentLine=[],lastAnswer=[],lastChime=[],chunk='',chunkTime=-50,forget=null;
let replyState='',replyPhase='',replyToken=0,replyMatters=0,shownMood='plain',hintAt=-90,heardAt=-90;
function forgetWords(){
 clearTimeout(forget);chunk='';chunkTime=-50
}
function seeWords(s){
 if(!autoTone||!s||playType)return;
 const t=now();
 if(t-chunkTime>5.5)forgetWords();
 chunkTime=t;chunk=(chunk+s).slice(-48);
 phraseMood=decideMood(chunk);hintAt=t;
 clearTimeout(forget);forget=setTimeout(()=>{forgetWords();phraseMood='plain';info(now())},5600)
}
function flushReply(){
 replyToken++;replyPhase='';replyState='';replyMatters=0;
 activeTheme=[];sentLine=[];lastAnswer=[];lastChime=[];sentMood=answerMood=phraseMood=shownMood='plain';forgetWords()
}
function toneSwitch(){
 autoTone=!autoTone;forgetWords();phraseMood=sentMood='plain';
 speak('tone',autoTone);partSwitch();
 info(now())
}
function toneDisplay(t,bot,typing){
 const m=bot?(botLine.at(-1)?.mood||'plain'):typing||t-hintAt<5.5?phraseMood:waiting?sentMood:
     t-heardAt<10?shownMood:'plain';
 const text=autoTone?'语气 · '+moods[m].name:'语气关';
 if($('tone').textContent!==text)$('tone').textContent=text;
 $('tone').title=autoTone?'按文字调整演奏，点按关闭':'点按开启本地语气判断';
 $('tone').setAttribute('aria-pressed',String(autoTone));
 for(const id of ['hear','hearLarge']){
  const btn=$(id);
  btn.disabled=paused||playType==='demo';
  btn.textContent=(muted||!volume)?'开声试听':lastAnswer.length?'听回复':lastChime.length?'听提示':'试回奏';
  btn.title=lastAnswer.length?'只听上一次正式回复':lastChime.length?'再听一次进度提示':'试听回复的木琴音色';
  if(nativeMac)btn.title+='，同时重新连接声音输出'
 }
}
function watchLevel(phase,token){
 let maxBus=0,maxOut=0;
 for(const [i,ms] of [95,183,279,421,585,790].entries())setTimeout(()=>{
  if(token!==replyToken||!inst)return;
  const [b,o]=inst.listen();maxBus=Math.max(maxBus,b);maxOut=Math.max(maxOut,o);
  const ok=ac.state==='running'&&!muted&&volume>0&&maxBus>.002&&maxOut>.0002;
  if(i===5){
   const label=phase==='answer'?'正式回复':phase==='progress'?'进度提示':phase==='listen'?'回复重听':'试音';
   replyState=muted||!volume?'已静音':ok?label+' · '+replyMatters+' 音':'未出声 · 点击试听';
   heardAt=now();speak('level',{phase,bus:+maxBus.toFixed(4),out:+maxOut.toFixed(4),ok});
   info(now())
  }
 },ms)
}
function playResponse(notes,phase){
 if(!notes.length||paused)return;
 wake();
 inst.stopReply();
 const token=++replyToken,start=now()+.045,audioStart=ac.currentTime+.045;
 replyPhase=phase;replyMatters=notes.length;replyState='';shownMood=notes[0].mood||'plain';
 botAt=botEnd=-100;botLine=[];matched=0;tailN=0;
 coda=notes.map(e=>({...e,t:start+e.t,scheduled:true}));
 // Schedule directly on the audio clock, independent of the panel's drawing frame rate.
 for(const ev of coda)inst.hit(ev,audioStart+(ev.t-start));
 watchLevel(phase,token);paintUntil(coda.at(-1).t+3.05);
 for(const e of coda){
  setTimeout(()=>{if(token===replyToken&&coda.length){advance(now());info(now());timeline(now())}},Math.ceil((e.t-now())*1000)+12)
 }
}
function hearOnly(){
 if(paused||playType==='demo')return;
 if(playType==='replay')finishReplay();
 if(nativeMac)pendingRoute=true;
 wake();
 if(muted||!volume){muted=false;if(!volume)volume=.74;volumeUI()}
 const tones=lastAnswer.length?lastAnswer:lastChime.length?lastChime:replyFor([],[4,5,2],0,autoTone?'light':'plain');
 playResponse(tones,lastAnswer.length?'listen':lastChime.length?'progress':'test')
}
function liveResponse(data,phase='answer'){
 if(!live||paused||playType)return;
 const notes=Array.isArray(data)?data:data?.notes||[4,6,2];
 const sound=autoTone?decideMood(data?.lead):'plain';
 if(phase==='progress'){
  const a=sentLine.at(-1)?.p??3,p=lim(a,2,6);
  lastChime=[p,p+2].map((q,i)=>({p:q,t:i*.211,x:.105+q*.078,v:.18,kind:'cue',who:'bot',slot:i,cue:true,mood:sound}));
  playResponse(lastChime,'progress');return
 }
 answerMood=sound!=='plain'?sound:autoTone?sentMood:'plain';
 lastAnswer=replyFor(sentLine,notes,0,answerMood);
 activeTheme=themeFor(lastAnswer,data);
 for(const e of lastAnswer)e.theme=activeTheme;
 speak('theme',activeTheme.length);
 waiting=false;
 if(sentLine.length&&!ask.length)frozen=sentLine.slice();
 buildReplay(sentLine,lastAnswer,now());
 playResponse(lastAnswer,'answer');
}
function buildReplay(line,sequence,arrival){
 if(!sentTake.length)return;
 const part=makeTake(sentTake),sign=part.events,last=sign.at(-1);
 const send=last.t+lim(lastSendTime-sentTake.at(-1).t,.085,1.4);
 const mark={...cadence(send,line.at(-1)?.p??last.p),mood:sentMood,theme:last.theme};
 const replies=sequence.map(e=>({...e,t:e.t+send+lim(arrival-lastSendTime,.20,1.38)}));
 replayData={events:[...sign,mark,...replies],duration:replies.at(-1).t+2.66};
 sentTake=[]
}

$('tone').onclick=toneSwitch;
$('flow').onclick=()=>{
 legato=!legato;inst?.flow(legato);
 $('flow').setAttribute('aria-pressed',String(legato));
 $('flow').textContent=legato?'连奏 · 开':'连奏 · 关';
 $('flow').title=legato?'跟随手速平稳变速，停手时轻轻收尾。点按切回逐键弹奏':'点按开启连奏';
 meter.drum=-100;backUI();info(now());refocus()
};
const chordButtons=[$('chord'),$('chordMini')];
function toggleChords(){
 if(!legato){withChords=true;inst?.chords(true);$('flow').click()}
 else{withChords=!withChords;inst?.chords(withChords)}
 info(now());refocus()
}
for(const button of chordButtons)button.onclick=toggleChords;
function chordDisplay(t){
 const on=withChords&&legato;
 const id=on&&!paused&&!muted&&volume?(window.previewChord?.(t)||inst?.chordAt(ac?.currentTime||0)||''):'';
 const text='和弦 · '+(id||(on?'开':'关'));
 for(const button of chordButtons){
  if(button.lastElementChild.textContent!==text)button.lastElementChild.textContent=text;
  button.classList.toggle('ring',!!id);
  button.setAttribute('aria-pressed',String(on));
  button.title=!legato?'点按同时开启连奏和和弦':on?'切换和弦后点「重听」，对比同一段弹奏':'开启跟随按键变换的和弦'
 }
}
function beatDisplay(t){
 const b=legato?(window.previewBeat?.(t)||inst?.lightAt(ac?.currentTime||0)):null;
 $('flow').classList.toggle('beat',!!b);
 if(!b)return;
 if(b.beat&&drumsOn)meter.drum=t+.046;
 if(b.root){if(colors[preset].guitar)meter.guitar=t+.19;else meter.pluck=t+.18}
}
$('hear').onclick=$('hearLarge').onclick=hearOnly;
function info(t){
 const demoing=playType==='demo',replaying=playType==='replay',who=live&&!demoing?'Codex':'乐器';
 const suffix=demoing?'示范 · ':replaying?'重听 · ':'';
 const bot=t>=botAt&&t<botEnd,typing=recent(t)&&t>lastKey-.04;
 const cueNow=bot&&botLine.at(-1)?.cue;
 const botName=cueNow?'Codex 进度':replyPhase==='test'&&bot?'回奏试音':replyPhase==='listen'&&bot?'重听回复':who+' 回奏';
 if(paused&&live&&!demoing)mark('合奏已暂停','点「继续合奏」重新接收按键和回复。');
 else if(bot)mark(suffix+(typing?'合奏':botName),cueNow?'正式回复时再接着弹。':typing?'你弹的时候，回奏会轻下来。':'再敲几个字，和它合奏。',true);
 else if(waiting)mark(suffix+(live&&!demoing?'等待 Codex 回复':'等待回奏'),'听听它怎么接你的尾音。');
 else if(typing)mark(suffix+'正在弹奏',legato?'快敲一串，停半拍，再接着弹。':'停一下，让余音自然散开。');
 else if(t<botEnd+.85)mark('收尾','再敲一句，换个节奏。',true);
 else mark(suffix+(live?'与 Codex 合奏':'自由弹奏'),live?'回到当前对话打字，发送后听回奏。':'在下方打字，或在水面上下滑动拨弦。');
 const connected=paused?'已暂停':replaying?'正在重听':demoing?'正在示范':waiting?'已发送，等待回复':bot?'正在回奏':detail;
 const extra=replyState&&t-heardAt<11&&!playType&&!paused;
 const label=paused?'已暂停':muted||!volume?'已静音':bot?botName:extra?replyState:typing&&!playType?'正在弹奏':connected;
 $('liveState').textContent=label;
 $('miniText').textContent=waiting?'等待 Codex 回复':bot||extra||label.length>7?label:'本会话  ·  '+label;
 $('miniText').title=shortName+' · '+detail;
 if(live&&typing&&bot)$('miniText').textContent='你与 Codex 合奏';
 if(!live)$('miniText').textContent='自由弹奏';
 toneDisplay(t,bot,typing);
 $('stopLive').textContent=paused?'继续合奏':'暂停合奏';$('miniStop').textContent=paused?'继续':'暂停';
 $('partner').textContent=live&&!demoing?'Codex 回奏':'乐器回奏';$('partnerShort').textContent=live&&!demoing?'Codex':'回奏';
 if($('demo').dataset.play!==String(demoing)){$('demo').dataset.play=String(demoing);$('demo').innerHTML=demoing?'<span>■</span> 停止示范':'<span>▶</span> 听示范'}
 beatDisplay(t);chordDisplay(t);backDisplay(t);
 for(const el of parts)el.classList.toggle('active',t<(meter[el.dataset.v]||-100));
 $('rTitle').textContent=demoing?'示范':replaying?'重听':botLine.length?'一问一答':'你的旋律';
 const span=frozen.length?frozen.at(-1).t-frozen[0].t:0;
 const tip=frozen.length>1?('图中 '+frozen.length+' 音 · '+span.toFixed(1)+' 秒'):(frozen.length?'1 音':'上下看音高，左右看节奏');
 $('rNote').textContent=tip+(botLine.length?'　/　回应 '+botLine.length+' 音':'');
 const ready=!!(take.length||replayData);
 $('miniReplay').disabled=$('replay').disabled=(!ready||waiting||bot||paused||demoing)&&!replaying;
 $('miniReplay').textContent=replaying?'■ 停止':'↺ 重听';
 $('replay').textContent=replaying?'■　停止':'↺　重听';
 $('go').disabled=!ask.some(e=>e.kind==='pluck')||waiting||!!playType;
}
function timeline(t){
 const c=$('timeline'),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
 if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
 const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 const small=w<455;
 for(const y of [16,48]){
  seg(g,1,y,w-1,y,'#adc9be29',.8);
  for(let x=12;x<w-5;x+=24)seg(g,x,y-1.55,x,y+1.55,'#adc9be30',.8);
 }
 const span=events=>events.length?events.at(-1).t-events[0].t:0;
 const k=(w-24)/Math.max(1.05,span(frozen),span(botLine));
 for(const [i,row] of [frozen,botLine].entries()){
  const c=i?jade:gold,base=i?48:16;let prev=null;
  for(const e of row){
   const x=12+(e.t-row[0].t)*k,y=base+(5-e.p)*2.18;
   const r=small?2.45+1.04*e.v:3.3+1.28*e.v;
   if(prev){
     g.strokeStyle=rgba(c,.54);g.lineWidth=1.18;
     if(e.t-prev.t>.55)g.setLineDash([2,4]);
     g.beginPath();g.moveTo(prev.x,prev.y);
     g.bezierCurveTo(prev.x+(x-prev.x)*.35,prev.y,prev.x+(x-prev.x)*.65,y,x,y);
     g.stroke();g.setLineDash([])
   }
   if(t-e.t<.28)wash(g,x,y,17,c,.62);
   if(!i)disk(g,x,y,r,rgba(c,.99));
   else{
    disk(g,x,y,r+.3,'#0b2530');g.strokeStyle=rgba(c,.98);g.lineWidth=1.55;
    g.beginPath();g.arc(x,y,r+.25,0,TAU);g.stroke();
    if(e.complete)disk(g,x,y,1.03,rgba(c,1))
   }
   prev={x,y,t:e.t};
  }
 }
}
function show(t){info(t);timeline(t);drawBoard(t)}
function paintUntil(t){until=Math.max(until,t);if(!frameID)frameID=requestAnimationFrame(paint)}
function paint(){
 frameID=null;let t=now();advance(t);drawBoard(t);
 if(t>coolUntil||t>=until){info(t);timeline(t);coolUntil=t+.06}
 if(t<until||playType||coda.length)frameID=requestAnimationFrame(paint)
}
function renderEvent(e,clock){
 if(playType==='demo'&&e.who==='you'&&e.kind==='pluck'){
   const index=demo.events.indexOf(e);
   const ch=({0:'听',2:'见',4:'风',8:'听',10:'见',13:'雨',16:'落',19:'在',22:'湖',25:'面'})[index];
   if(ch)setGlyph(ch,clock)
 }
 let t=clock,ev={...e,t};
 updateMeter(e,t);
 if(ev.kind==='erase'){
  for(let i=strikes.length-1;i>=0;i--){
   const a=strikes[i];if(!a.bot&&a.kind==='pluck'&&a.damp==null){a.damp=t;break}
  }
 }else if(ev.kind!=='breath'&&ev.kind!=='air')reactNote(ev,t);
 if(e.who==='bot'){
  if(!e.cue&&(!replyPhase||replyPhase!=='test'))waiting=false;
  if(t>=botEnd)botAt=t;
  botEnd=t+(e.cue?.55:e.complete?1.59:1.1);
  botLine.push(ev);botLine=botLine.slice(-9);
  if(e.kind==='echo'){matched=e.slot+1;highlight=t+.3}
  else tailN++;
 }else if(e.kind==='send'){
  waiting=true;sendAt=t;lastKey=-100;frozen=tailOf(ask);matched=0;tailN=0;ask=[];botLine=[];
  if(!playType){sentLine=frozen.slice();sentTake=take;take=[];lastSendTime=t;replayData=null}
 }else{
  if(!playType){
   if(ev.kind==='pluck'&&take.length&&t-take.at(-1).t>5)take=[];
   if(ev.kind==='pluck'||take.length)take=[...take,ev].filter(a=>t-a.t<=18).slice(-160);
  }
  if(ev.kind==='breath')return;
  if(ev.kind==='erase'){
   if(ask.length)ask.pop();
   if(!waiting)frozen=tailOf(ask);
   liveHeat=ask.at(-1)?.v||0;return
  }
  if(ev.kind==='pluck'){ask.push(ev);ask=ask.slice(-26)}
  if(ev.kind==='air')return;
  lastKey=t;liveHeat=ev.v;
  if(!waiting){
   if(t>=botEnd){matched=0;tailN=0;botLine=[]}
   frozen=tailOf(ask)
  }
 }
}
function makeTake(list){
 if(!list?.length)return null;
 const events=list.map(e=>({...e,t:e.t-list[0].t+.12}));
 return {events,duration:events.at(-1).t+2.55}
}
function enqueueReply(t,ending,synthetic=false){
 const seqEvents=replyFor(sentLine,ending,0,sentMood);
 activeTheme=themeFor(seqEvents,{notes:ending});
 for(const e of seqEvents)e.theme=activeTheme;
 lastAnswer=seqEvents;answerMood=sentMood;
 buildReplay(sentLine,seqEvents,t);
 coda=seqEvents.map(e=>({...e,t:e.t+t}));paintUntil(coda.at(-1).t+3.1)
}
function stepHit(ev,when,t){
 if(inst&&!ev.scheduled){if(pendingRoute)wake();inst.hit(ev,Math.max(ac.currentTime,ac.currentTime+when-t))}
 renderEvent(ev,when);coolUntil=0
}
function advance(t){
 if(playType){
  while(cursor<score.length&&score[cursor].t+started<=t+.018){
   const e=score[cursor++];stepHit(e,e.t+started,t)
  }
  if(t>=started+duration){if(playType==='replay')finishReplay(false);else{playType='';started=-1;score=[];ask=[];playingChanged()}}
 }
 while(coda.length&&coda[0].t<=t+.018){
  const e=coda.shift();stepHit(e,e.t,t)
 }
}
function playingChanged(){
 $('type').readOnly=false;
 if(live)speak('enabled',!paused&&playType!=='demo');
 if(!live&&document.activeElement!==$('type')&&!$('about').matches(':not([hidden])'))$('type').focus({preventScroll:true})
}
let saved=null;
function clearAudio(all=false){
 take=[];sentTake=[];botLine=[];meter={};lastBreath=-100;
 replyToken++;replyState='';replyPhase='';if(all){saved=null;flushReply()}
 playType='';started=-1;score=[];cursor=0;duration=0;coda=[];strikes=[];characters=[];
 ask=[];frozen=[];waiting=false;botEnd=botAt=lastKey=-100;matched=0;tailN=0;seq=0;inst?.clear();
 if(all){$('type').value='';replayData=null;lastGlyph='';commitAt=-10}
 show(now())
}
function finishReplay(kill=true){
 const savedTake=saved;saved=null;
 if(kill)clearAudio();else{playType='';started=-1;score=[];cursor=0;duration=0;ask=[]}
 if(savedTake){
  take=savedTake.take;ask=savedTake.ask;sentTake=savedTake.sentTake;replayData=savedTake.replayData;
  if(kill){botLine=savedTake.botLine;frozen=savedTake.frozen}
 }
 lastKey=botAt=botEnd=-100;waiting=false;info(now());paintUntil(now()+.26);
 if(!live&&W>640)$('type').focus({preventScroll:true})
}
function replay(){
 if(playType==='replay'){finishReplay();return}
 const data=makeTake(take)||replayData;
 if(!data||waiting||paused||playType)return;
 saved={take,ask,sentTake,replayData,botLine,frozen};
 perform(data,'replay')
}
function perform(data,kind){
 wake();clearAudio();score=data.events;duration=data.duration;
 if(kind==='demo')replayData=data;
 started=now()+.05;playType=kind;if(kind!=='replay')playingChanged();paintUntil(started+duration+1.1)
}
function keyHit(k,p,x,ts,wire){
 wake();if(playType==='replay')finishReplay();else if(playType){clearAudio();playingChanged()}
 const time=now();
 if(waiting&&!live){waiting=false;coda=[]}
 let t=ts??time;
 if(ask.length&&t-ask.at(-1).t>3.4)ask=[];
 if(k!=='Backspace'&&(time<botEnd||coda.length)){inst.duck()}
 const ev=stroke(ask,t,k,p);ev.theme=activeTheme;
 if(ev.kind==='erase'){forgetWords();phraseMood='plain'}
 ev.mood=autoTone?phraseMood:'plain';
 if(ev.kind==='pluck'&&ev.mood==='light'&&ev.accent)ev.p=lim(ev.p+1,1,9);
 if(x!=null)ev.x=x;
 if(Number.isInteger(wire))ev.wire=wire;
 if(ev.kind==='air')ev.phrase=ask.length>=2&&t-ask.at(-1).t<1.5;
 inst.hit(ev,ac.currentTime);renderEvent(ev,t);paintUntil(time+3.9);coolUntil=0
}
function send(local=true,text=""){
 if(playType==='replay')finishReplay();
 if(!ask.length&&local)return;
 wake();if(playType){clearAudio();playingChanged()}
 coda=[];inst.stopReply();replyToken++;replyState='';replyPhase='';lastAnswer=[];lastChime=[];
 const message=local?$('type').value:text;
 sentMood=autoTone?(message&&typeof message==='string'?decideMood(message):phraseMood):'plain';
 phraseMood='plain';hintAt=-90;forgetWords();
 const t=now(),hit=cadence(t,ask.at(-1)?.p??2);
 hit.mood=sentMood;hit.theme=activeTheme;inst.hit(hit);renderEvent(hit,t);
 if(local)enqueueReply(t+.60,endingOf($('type').value),true);
 $('type').value='';paintUntil(t+3.6);coolUntil=0;
}
function halt(on){
 paused=on;saved=null;clearAudio(true);speak('enabled',live&&!paused);if(!paused)wake();info(now())
}
function updateMode(){
 backUI();
 $('bedHelp').textContent=(live?'「背景」选 Codex 时，本会话上一条正式回复的分句长短和回奏音高会影响下次打字时的伴奏。进度提示不改变伴奏。':'「背景」选回奏时，下段伴奏取自本页上次回奏。')+'收到第一句前先用轻弦乐。也可以只选弦乐或关闭背景。蓝色滑杆单独调背景音量，水面蓝线随它起伏。';
 document.body.classList.toggle('linked',live);
 $('switch').textContent=live?'自由弹奏':'接入 Codex';
 $('info').textContent=live?'按键跟随 Codex 输入框，回复只取本会话。':'输入只在本页处理，不上传。';
 $('why').textContent=live?'当前会话有进度消息时先响两下，正式回复再弹一小段。点「试回奏」试听，收到答复后点「听回复」只重听 Codex。没有声音时，点这个按钮也能重新连接声音输出。':'按回车后，木琴接你的尾音，换个走向收尾。回奏中再敲，木琴会轻下来。';
 $('privacy').textContent=live?'前台 Codex 输入框里的按键都能弹奏，上屏的汉字会短暂出现。开启「语气」时，用最近上屏的字和本会话新发送的消息片段、公开回复片段在本机判断，不联网，不额外保存原文。切换对话前可暂停，关闭窗口即退出。':'此模式在本页模拟回奏，未接入聊天窗口。没有循环伴奏，关闭页面即清空。';
 $('type').placeholder=W<560?'打字，或在水面拨弦':'在这里打字，按回车听它接着弹';
 info(now())
}
let composing=false,lastDown=-10,commitAt=-10,lastGlyph='';
function glyph(s,bot=false){
 if(!s)return;
 let text=Array.from(s).filter(c=>/[\u3400-\u9fff]/.test(c)).slice(-6).join('');
 if(!text||(now()-commitAt<.066&&lastGlyph===text))return;
 if(!bot&&live)seeWords(text);
 lastGlyph=text;commitAt=now();setTimeout(()=>{if(now()-commitAt>.1)lastGlyph=''},160);setGlyph(text,commitAt,bot);paintUntil(commitAt+2);

}
$('type').addEventListener('compositionstart',()=>composing=true);
$('type').addEventListener('compositionend',e=>{composing=false;glyph(e.data)});
$('type').addEventListener('keydown',e=>{
 if(live||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
 const k=e.code;
 if(k==='Enter'||k==='NumpadEnter'){
  if(!composing&&!e.isComposing&&e.keyCode!==229){e.preventDefault();send()}
  return
 }
 const name=({Backspace:'Backspace',Delete:'Backspace',Space:' ',Comma:',',Period:'.',Semicolon:';',Slash:'?',Quote:"'",Minus:'-'})[k]||(/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(k)?k.slice(-1):null);
 if(name){lastDown=now();keyHit(name)}
});
$('type').addEventListener('input',e=>{
 if(live)return;
 if(autoTone&&!e.isComposing){phraseMood=decideMood($('type').value);hintAt=now();paintUntil(now()+.18)}
 if(e.inputType==='deleteContentBackward'&&now()-lastDown>.08)keyHit('Backspace');
 if(e.inputType==='insertFromPaste'||!e.data)return;
 if(!e.isComposing)glyph(e.data);
 if(!e.isComposing&&now()-lastDown>.095&&e.data&&e.data.length===1&&now()-commitAt>.06){keyHit(e.data);lastDown=now()}
});
$('type').onpointerdown=()=>wake();
const strings=$('hitzone');
let gesture=null, keyboardString=0;
function playString(wire,q){
 // Keep neighbouring strings a scale step apart, with the bass string at the bottom.
 const pitch=1+Math.round((q-.08)*5/.84)+(3-wire);
 keyHit('a',pitch,q,undefined,wire)
}
function pluckAt(e){
 const box=stage.getBoundingClientRect(),step=wireY(1)-wireY(0);
 const wire=lim(Math.round((e.clientY-box.top-wireY(0))/step),0,3);
 const q=lim((e.clientX-box.left)/W,.08,.92);
 if(gesture.last===wire||paused&&live)return;
 if(gesture.last==null)playString(wire,q);
 else{
  const dir=Math.sign(wire-gesture.last);
  for(let i=gesture.last;i!==wire;i+=dir)playString(i+dir,q)
 }
 gesture.last=wire
}
strings.onpointerdown=e=>{
 if(gesture||e.button!==0||(live&&paused))return;
 e.preventDefault();strings.setPointerCapture(e.pointerId);
 gesture={id:e.pointerId,last:null};pluckAt(e);
 if(!live&&W>720)$('type').focus({preventScroll:true})
};
strings.onpointermove=e=>{if(gesture?.id===e.pointerId)pluckAt(e)};
strings.onpointerup=strings.onpointercancel=strings.onlostpointercapture=e=>{
 if(gesture?.id===e.pointerId)gesture=null
};
strings.onkeydown=e=>{
 if(!['Enter',' ','ArrowUp','ArrowDown'].includes(e.key)||paused&&live)return;
 e.preventDefault();
 if(e.key==='ArrowDown')keyboardString=(keyboardString+1)%4;
 if(e.key==='ArrowUp')keyboardString=(keyboardString+3)%4;
 playString(keyboardString,.5)
};
$('go').onclick=()=>{send();$('type').focus({preventScroll:true})};
$('demo').onclick=()=>{if(playType==='replay')finishReplay();if(playType){clearAudio();playingChanged()}else perform(demo,'demo')};
$('miniReplay').onclick=$('replay').onclick=replay;
$('erase').onclick=$('clear').onclick=()=>{clearAudio(true);playingChanged();speak('reset')};
$('stopLive').onclick=$('miniStop').onclick=()=>halt(!paused);
$('grant').onclick=()=>speak('settings');
$('compact').onclick=()=>speak('compact',!document.body.classList.contains('mini'));
$('switch').onclick=()=>{live=!live;paused=false;clearAudio(true);updateMode();playingChanged();wake();speak('enabled',live)};
$('help').onclick=()=>{$('about').hidden=false};
$('close').onclick=()=>{$('about').hidden=true;if(!live)$('type').focus({preventScroll:true})};
$('about').onclick=e=>{if(e.target===$('about'))$('close').click()};
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('about').hidden)$('close').click();else if(playType==='replay')finishReplay();else if(playType){clearAudio();playingChanged()}else if(live)halt(!paused)}});
function resize(){resizeBoard();timeline(now());updateMode()}
window.addEventListener('resize',resize);
window.macEvent=(what,a)=>{
 if(what==='permission'){$('grant').hidden=!a;return}
 if(what==='audio'){wake();return}
 if(what==='route'){
  // Wait for the next played note. Routing alone must never start playback.
  pendingRoute=true;return
 }
 if(what==='compact'){
  document.body.classList.toggle('mini',a);$('compact').textContent=a?'展开':'悬浮小窗';resize();return
 }
 if(what==='status'){detail=a;info(now());return}
 if(playType==='replay'&&['key','sent','answer','progress'].includes(what))finishReplay();
 if(!live||paused||playType)return;
 if(what==='key'){
  const stamp=now();
  if(!lastNative||a.ts-lastNative>1.5||a.ts<=lastNative||Math.abs((a.ts+nativeBase)-stamp)>.25)nativeBase=stamp-a.ts;
  lastNative=a.ts;
  keyHit(a.kind===1?'Backspace':a.kind===2?' ':'a',a.p,a.x,a.ts+nativeBase)
 }else if(what==='glyph')glyph(a);
 else if(what==='sent')send(false,a);
 else if(what==='progress')liveResponse(a,'progress');
 else if(what==='answer')liveResponse(a);
 else if(what==='cancel'){waiting=false;coda=[];info(now())}
};
changeMix(preset);resize();volumeUI();
if(nativeMac){
 wake();speak('ready',true)
}else if(W>680)$('type').focus({preventScroll:true});
