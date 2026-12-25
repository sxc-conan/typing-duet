const stage=document.getElementById('stage'), paper=document.getElementById('view'), pen=paper.getContext('2d');
const bg=document.createElement('canvas'),land=bg.getContext('2d');
let W=0,H=0,dpr=1,mini=false, moonX=0,moonY=0,moonR=0,boatX=0,horizon=0;
const gold=[255,200,119],jade=[113,244,226];
const rgba=(c,a)=>'rgba('+c.join(',')+','+lim(a)+')';
const TAU=Math.PI*2;
function randomSeed(s){return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}}
const rand=(i)=>{const m=Math.sin(i*147.7654+832.1)*43758.545;return m-Math.floor(m)};
function wash(g,x,y,r,c,fade=.3){
 if(r<=0)return;
 const w=g.createRadialGradient(x,y,0,x,y,r);w.addColorStop(0,rgba(c,fade));w.addColorStop(.40,rgba(c,fade*.43));w.addColorStop(1,rgba(c,0));g.fillStyle=w;g.fillRect(x-r,y-r,r*2,r*2)
}
function disk(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function seg(g,x,y,u,v,c,z=1){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=z;g.strokeStyle=c;g.stroke()}
function bake(){
 const g=land,r=randomSeed(3939);
 g.setTransform(dpr,0,0,dpr,0,0);
 const sky=g.createLinearGradient(0,0,0,H);
 [[0,'#071923'],[.27,'#193b4b'],[.44,'#58858a'],[.52,'#35767d'],[.78,'#153b46'],[1,'#071f2a']].forEach(([at,c])=>sky.addColorStop(at,c));
 g.fillStyle=sky;g.fillRect(0,0,W,H);
 const floating=document.body.classList.contains('mini'),mobile=W<=610&&!floating;
 moonX=W*(floating?.87:mobile?.744:.756);
 moonR=mobile?Math.min(H*.066,W*.079):Math.min(H*.096,W*.087);
 moonY=floating?H*.268:mobile?Math.max(Math.min(138+moonR,H*.388),H*.313):H*.25;
 horizon=H*.485;
 wash(g,moonX,horizon,W*.48,[154,193,182],.54);
 wash(g,moonX,moonY,H*.37,[251,221,162],.21);
 wash(g,moonX,moonY,moonR*1.67,[255,235,202],.18);
 const mg=g.createLinearGradient(0,moonY-moonR,0,moonY+moonR);
 mg.addColorStop(0,'#fff7dd');mg.addColorStop(1,'#edd7a7');disk(g,moonX,moonY,moonR,mg);
 for(let i=0;i<390;i++){
  let x=r()*W,y=r()*horizon;if(Math.hypot(x-moonX,y-moonY)<moonR*1.1)continue;
  disk(g,x,y,.2+r()*.48,rgba([245,247,228],r()*.74))
 }
 for(let i=0;i<84;i++){
  let x=r()*W,y=(.27+r()*.21)*H;
  g.save();g.translate(x,y);g.scale(1,.015+r()*.04);wash(g,0,0,W*(.067+r()*.23),[178,210,194],.03+r()*.089);g.restore()
 }
 const ridges=[
 [[.29,.24,.36,.27,.31,.29,.37,.32,.38,.29,.38,.39,.315,.361,.213,.26,.215],'#53808a','#819b93',.048],
 [[.24,.20,.281,.34,.38,.351,.384,.402,.33,.369,.41,.4,.385,.388,.329,.27,.28],'#305a68','#628887',.035],
 [[.238,.30,.315,.285,.36,.348,.421,.395,.426,.444,.439,.432,.457,.4,.36,.286,.319],'#193c4b','#426c70',.027],
 [[.28,.282,.37,.333,.405,.426,.417,.454,.44,.468,.492,.491,.502,.45,.446,.385,.302],'#102d39','#275361',.018],
 [[.28,.368,.392,.411,.453,.445,.476,.476,.523,.56,.56,.549,.511,.502,.477,.444,.40],'#081f2b','#143641',.011]
 ];
 for(let j=0;j<ridges.length;j++){
  const [h,c0,c1,f]=ridges[j];
  function ridge(x){
   let u=lim(x/W)*(h.length-1),i=Math.min(h.length-2,Math.floor(u)),z=u-i;
   let y=h[i]*(1-z)+h[i+1]*z;
   for(let k=0;k<6;k++){
    const q=12*2**k*x/W,m=Math.floor(q),b=q-m;
    const a0=rand(m+437*k+631*j)-.5,a1=rand(m+1+437*k+631*j)-.5;
    y+=f*(a0*(1-b)+a1*b)*(.63**k)
   }
   if(mobile||floating){
    const dip=lim(1-Math.abs(moonX-x)/(moonR*2.5));
    y+=dip*Math.max(0,(moonY+moonR*.67)/H-y)
   }
   return y*H
  }
  const gr=g.createLinearGradient(0,H*.29,0,horizon);
  gr.addColorStop(0,c0);gr.addColorStop(1,c1);g.fillStyle=gr;
  g.beginPath();g.moveTo(-5,horizon);
  for(let x=-2;x<=W+2;x+=1.3)g.lineTo(x,ridge(x)-r()*(j+1)*.4);
  g.lineTo(W+5,horizon);g.fill();
  g.save();g.clip();
  for(let k=0;k<W*.31;k++){
    let x=r()*W,y=ridge(x),w=r()*W*.027;
    g.fillStyle=r()>.5?'#050f1b09':'#e4f6e508';g.beginPath();g.moveTo(x,y-1);g.lineTo(x-(x>moonX?-1:1)*w*.98,y+H*.152);g.lineTo(x+w*.3,y+H*.088);g.closePath();g.fill()
  }
  g.restore();
  if(j>1){
   for(let i=0;i<W*.68;i++){
    const x=r()*W,y=ridge(x)+.65,sz=(r()**2+.16)*H*.004*(j-.6);
    if(y>horizon-2)continue;
    g.fillStyle=c0;g.beginPath();g.moveTo(x-sz*.17,y);g.lineTo(x,y-sz);g.lineTo(x+sz*.2,y);g.fill()
   }
  }
  if(j<3){g.save();g.translate(W*(.43+r()*.32),horizon-H*(.013+.035*(2-j)));g.scale(1,.056);wash(g,0,0,W*.42,[202,228,205],.18);g.restore()}
 }
 const lake=g.createLinearGradient(0,horizon,0,H);
 lake.addColorStop(0,'#3c6871');lake.addColorStop(.25,'#1b4350');lake.addColorStop(.74,'#102e3c');lake.addColorStop(1,'#091e29');
 g.fillStyle=lake;g.fillRect(0,horizon,W,H-horizon);
 g.save();g.globalAlpha=.31;
 for(let i=0;i<Math.floor((H-horizon)*dpr);i++){
  let depth=i/dpr,dy=depth/H,sh=(r()-.5)*(dy*52+5);
  g.drawImage(bg,0,Math.floor((horizon-1-depth*.76)*dpr),W*dpr,1,sh-20,horizon+depth,W+40,1.5/dpr)
 }
 g.restore();
 for(let i=0;i<W*3.9;i++){
  const z=r()**1.62,x=r()*W,y=horizon+z*(H-horizon),w=.8+r()*(2+z*18);
  seg(g,x,y,x+w,y,rgba(r()>.35?[210,235,214]:[1,18,31],r()*.092),.45+r()*.83);
 }
 for(let i=0;i<670;i++){
   let z=r()**1.9,y=horizon+z*H*.37,x=moonX+((r()+r()+r())-1.5)*(moonR*.94+z*W*.125),w=.6+r()**2*moonR*.36;
   seg(g,x-w,y,x+w,y,rgba([255,225,157],(.06+r()*.34)*Math.pow(1-z,1.5)),.45+r()*.94)
 }
 boatX=W*.591;
 g.save();g.translate(boatX,horizon+.041*H);let size=Math.min(H/515,W/910);g.scale(size,size);
 g.fillStyle='#071d28';g.beginPath();g.moveTo(-46,-6);g.quadraticCurveTo(-20,-.5,39,-4);g.lineTo(45,-6);g.lineTo(37,1);g.quadraticCurveTo(-8,5,-36,1);g.closePath();g.fill();
 g.beginPath();g.moveTo(-22,-3);g.quadraticCurveTo(-17,-22,4,-14);g.quadraticCurveTo(11,-12,12,-3);g.closePath();g.fill();
 seg(g,26,-3,26,-20,'#092431',1.25);seg(g,21,-19,32,-19,'#092431',1.2);seg(g,30,-18,30,-14,'#092431',.9);
 disk(g,30,-13,2,'#ffd290');wash(g,30,-13,14,gold,.36);
 for(let i=0;i<19;i++){let w=r()*6;seg(g,30-w,i+1,30+w,i+1,rgba(gold,r()*.32*(1-i/20)),.66)}
 g.restore();
 const veil=g.createLinearGradient(0,0,W,0);veil.addColorStop(0,'#061c2bad');veil.addColorStop(.41,'#041a2953');veil.addColorStop(.72,'#071f2907');veil.addColorStop(1,'#04192540');
 g.fillStyle=veil;g.fillRect(0,0,W,H);
 const fo=g.createLinearGradient(0,H*.72,0,H);fo.addColorStop(0,'#081c2600');fo.addColorStop(1,'#081d27');g.fillStyle=fo;g.fillRect(0,H*.72,W,H*.28);
 const noise=document.createElement('canvas');noise.width=noise.height=152;const nx=noise.getContext('2d'),tex=nx.createImageData(152,152);
 for(let i=0;i<tex.data.length;i+=4){let v=r()>.48?255:0;tex.data[i]=tex.data[i+1]=tex.data[i+2]=v;tex.data[i+3]=r()*8}nx.putImageData(tex,0,0);
 g.fillStyle=g.createPattern(noise,'repeat');g.fillRect(0,0,W,H)
}
let strikes=[],characters=[],currentTime=0,raf=null;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function resizeBoard(){
 const b=stage.getBoundingClientRect();
 W=b.width;H=b.height;dpr=Math.min(devicePixelRatio||1,2);mini=W<590;
 if(!W||!H)return;
 for(const c of [paper,bg]){c.width=Math.round(dpr*W);c.height=Math.round(dpr*H)}
 bake();drawBoard(currentTime);
}
const wireY=n=>(document.body.classList.contains('mini')?.528+.124*n:.532+.106*n)*H;
function reactNote(e,at){
 const s=e.wire??(e.who==='bot'?(e.p%2):e.kind==='send'?3:e.v>.62?2+(e.p%2):e.v>.30?1+e.p%2:(e.p>=5?0:1));
 strikes.push({s,t:at,x:e.x,v:e.v,g:e.who==='bot'?jade:gold,bot:e.who==='bot',seed:Math.floor(at*1000)+e.p*43,kind:e.kind});
 if(strikes.length>45)strikes.shift()
}
function setGlyph(ch,at,bot=false){
 const fresh=[...ch].filter(c=>!/[\s，。.！？]/.test(c)).slice(-6);
 const x=bot?.70:lim(strikes.at(-1)?.x??.50,mini?.27:.18,mini?.77:.82);
 fresh.forEach((c,i)=>characters.push({c,t:at+i*.072,x:x+(i-(fresh.length-1)/2)*Math.min(.064,30/W),bot}));
 characters=characters.slice(-14)
}
function drawBoard(now){
 currentTime=now;const g=pen;if(W<1||H<1)return;
 g.setTransform(dpr,0,0,dpr,0,0);g.drawImage(bg,0,0,W,H);
 // A separate slow blue wake shows the swells of the background below the strings.
 const pad=backgroundAt(now);
 if(pad&&pad.amount>.006){
  const a=pad.amount,f=reduced?0:now;
  const top=H*(.70+.038*pad.shape);
  for(let i=0;i<3;i++){
   const x0=W*.047,span=W*.906;
   const c=g.createLinearGradient(x0,0,x0+span,0);
   c.addColorStop(0,'#93cafa00');c.addColorStop(.28,rgba([133,202,255],a*.34/(1+i*.65)));
   c.addColorStop(.7,rgba([155,215,255],a*.66/(1+i*.65)));c.addColorStop(1,'#93cafa00');
   g.strokeStyle=c;g.lineWidth=i?.9:1.3;g.beginPath();
   for(let k=0;k<=120;k++){
    const u=k/120;
    const y=top+H*a*(.027*Math.sin(TAU*1.7*u+1.42*f+i*.58)+.011*Math.sin(TAU*2.5*u-.75*f+i*.95));
    if(k)g.lineTo(x0+span*u,y);else g.moveTo(x0,y)
   }
   g.stroke()
  }
 }
 strikes=strikes.filter(a=>now-a.t<2.16&&(a.damp==null||now-a.damp<.155));
 characters=characters.filter(a=>now-a.t<1.42);
 let heat=0;
 for(const a of strikes){const t=now-a.t;if(t>=0)heat=Math.max(heat,a.v*Math.exp(-t*2.6))}
 if(heat>.06){
  wash(g,W*.55,.69*H,W*.48,[206,131,73],heat*.11);
  if(!reduced)for(let i=0;i<86;i++){
    const y=H*((rand(i*53)+now*(.98+rand(i)*.86))%1),x=rand(2+i*35)*W-y*.096;
    if(y<H*.22||y>.89*H)continue;
    const l=(H*.028+rand(i+.5)*H*.051);
    seg(g,x,y,x-l*.096,y+l,rgba([218,229,213],heat*.29*rand(i+222)),.52+rand(i)*.52)
  }
 }
 for(let n=0;n<4;n++){
  const y=wireY(n),pad=Math.max(12,W*.046),cols=Array(9).fill(0);
  let energy=0,gas=gold;
  for(const a of strikes){
   let t=now-a.t;
   if(t<0||t>1.25||(a.s!==n&&a.kind!=='send'))continue;
   const k=(a.kind==='send'?.53:1)*(.57+.54*a.v)*Math.exp(-4.8*t);
   if(k>energy){energy=k;gas=a.g}
   for(let j=1;j<=8;j++)cols[j]+=Math.sin(j*Math.PI*lim((a.x*W-pad)/(W-2*pad)))*Math.sin(j*(TAU*(5.25-n*.45)*t+.51))*k/(j**1.31)*Math.exp(-j*t*2.2)
  }
  const S=W-2*pad,width=(mini?.43:.59)+n*.135;
  const grad=g.createLinearGradient(pad,0,pad+S,0);
  grad.addColorStop(0,'#bedece2e');grad.addColorStop(.18,'#d7e6d38c');grad.addColorStop(.5,'#e9dbbc96');grad.addColorStop(.86,'#d7e6d38c');grad.addColorStop(1,'#bedece2e');
  g.beginPath();g.moveTo(pad,y);
  if(energy<.009||reduced)g.lineTo(W-pad,y);
  else for(let x=0;x<S+3;x+=3){
    let u=Math.min(x/S,1),off=0;for(let j=1;j<=8;j++)off+=cols[j]*Math.sin(j*Math.PI*u);
    g.lineTo(pad+u*S,y+off*H*.019)
  }
  g.strokeStyle=grad;g.lineWidth=width;g.stroke();
  if(energy>.01){g.strokeStyle=rgba(gas,energy*.95);g.lineWidth=width+energy*1.2;g.stroke()}
  for(const pos of [pad,W-pad]){
   disk(g,pos,y,width+1,rgba(gas,.58+energy*.42));
   disk(g,pos,y,width*.6,'#f3f1d5')
  }
 }
 for(const a of strikes){
  const t=now-a.t;if(t<0)continue;
  const x=a.x*W,y=wireY(a.s),e=.76+a.v*.74,amp=(1-lim(t/2.1))**1.65*(a.damp==null?1:1-lim((now-a.damp)/.15));
  const radius=(10+H*.183*Math.pow(t,.70))*e*(reduced?.6:1);
  for(let j=0;j<3;j++){
    if(t<j*.12)continue;const sz=radius*(1-j*.22);
    g.beginPath();g.ellipse(x,y,sz,sz*.153,0,0,TAU);g.strokeStyle=rgba(a.g,amp*(.52-.114*j));g.lineWidth=1.03-j*.19;g.stroke()
  }
  const glow=amp*Math.exp(-t*2);
  wash(g,x,y,H*.136*e,a.g,glow*.50);
  const rr=(mini?4.4:5.9)*e*(.72+.42*Math.exp(-t*14));
  if(a.bot){
    g.beginPath();g.arc(x,y,rr*1.18,0,TAU);g.strokeStyle=rgba(jade,amp);g.lineWidth=2;g.stroke();
    disk(g,x,y,rr*.30,rgba([232,253,246],amp));
  }else{disk(g,x,y,rr,rgba(gold,amp));disk(g,x,y,rr*.46,rgba([255,247,209],amp))}
  if(!reduced&&t<.84){
   let r=randomSeed(a.seed||113);
   for(let i=0;i<4+12*a.v;i++){
    let speed=(.13+r()*.57)*H*e,lateral=(r()-.5)*W*.152,dy=-speed*t+H*1.15*t*t;
    let j=r();if(dy>0)continue;
    disk(g,x+lateral*t,y+dy,.65+j*1.35,rgba(a.g,(.51+.46*j)*amp))
   }
  }
 }
 for(const a of characters){
  const t=now-a.t;if(t<0)continue;
  const cy=H*(.712-(reduced?0:.078)*Math.pow(t,.68));
  const y=cy-Math.max(0,1-t/.15)*H*.033;
  const op=lim(t/.048)*lim((1.36-t)/.47);g.save();
  g.textAlign='center';g.textBaseline='middle';g.font='600 '+(mini?17:23)+'px "Songti SC","STSong",serif';g.shadowColor='#061821';g.shadowBlur=6;
  g.fillStyle=rgba(a.bot?jade:[255,223,165],op);g.fillText(a.c,a.x*W,y);g.restore()
 }
}
