import {stateAt} from './gcgraph.mjs';
import {FONT} from './hud.js';

const gold='#ffdc99', silver='#dde1f4', rose='#ffa6b5', ink='#271c30', mint='#c0f9e3';
export function drawMemory(c,W,H,t,shot,origin){
  const port=W<H, s=Math.min(W,H)/1080;
  c.save();
  c.scale(s,s);
  c.textAlign='center'; c.textBaseline='middle';
  const text=(str,x,y,size,color=gold)=>{
    c.font='600 '+size+'px '+FONT;
    c.fillStyle=color;c.fillText(str,x,y);
  };
  if(t>36.3){
    c.save();c.globalAlpha=Math.min(1,(t-36.3)*2);
    c.shadowColor=ink;c.shadowBlur=12*s;
    const x=port?540:1450,y=port?132:75;
    c.fillStyle='#25182ec9';c.beginPath();c.roundRect(x-184,y-24,368,155,28);c.fill();
    text('S T E M   P O P',x,y,22);
    c.font='56px Georgia, serif';c.fillStyle='#fff5ea';c.fillText('LET ME GO',x,y+55);
    text('Garbage Collection',x,y+105,26);
    c.restore();
  }
  if(!shot.graph){c.restore();return;}
  const replay=t>=17.88&&t<19.24;
  const time=replay?10.9+(t-17.88):t;
  const h=stateAt(time);
  c.translate(port?80:58,port?857:208);
  c.scale(port?1.13:1,port?.88:1);
  const frame=(x,y,w,d,color,fill)=>{
    c.beginPath();c.roundRect(x,y,w,d,18);
    c.fillStyle=fill;c.fill();c.strokeStyle=color;c.lineWidth=2;c.stroke();
  };
  frame(0,0,810,566,'#d9bd8780','#24182cee');
  const title=replay?'REPLAY   ·   Root → X':t<2.95?'Root → P':t<4?'No root path':t<6?'Reclaimed space':
    t<9?'Heap   ·   allocation':t<11.62?'Directed references':t<12.44?'Root → X removed':
    t<17.88?'Mark   ·   trace from Root':t<22.45?'X ⇄ Y   ·   no root path':
    t<23.56?'Sweep   ·   unmarked':t<29.25?'Reclaimed space':t<31?'Reusable slots':
    t<34.22?'Trace again   ·   L unused':t<37.86?'Memory leak   ·   L unused':'L unreachable   ·   next GC';
  text(title,405,53,39);
  const points={Root:[107,314]};
  const pos=i=>[357+289*(i%2),161+148*Math.floor(i/2)];
  h.slots.forEach((id,i)=>{if(id)points[id]=pos(i);});
  frame(224,90,562,448,'#d9bd8755','#35263e');
  text('HEAP',107,468,21,silver);text('→',168,468,29,silver);
  text('Root',107,314,35);
  c.strokeStyle=gold;c.beginPath();c.arc(107,314,61,0,Math.PI*2);c.stroke();
  for(const [a,b] of h.edges){
    const [x,y]=points[a], [u,v]=points[b], cycle=['X','Y'].includes(a);
    const col=a==='Root'?gold:a==='Cache'&&h.unneeded?rose:silver;
    c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));c.translate(0,cycle?-16:0);
    const len=Math.hypot(u-x,v-y)-76;
    c.fillStyle=col;c.fillRect(a==='Root'?61:74,-2,len-(a==='Root'?61:74),4);
    c.beginPath();c.moveTo(len,0);c.lineTo(len-21,-11);c.lineTo(len-21,11);c.fill();
    const active=h.pulse?.[0]===a&&h.pulse[1]===b;
    const progress=active?h.pulse[2]:(time*1.3)%1;
    if(active||time<12.44){
      c.fillStyle=active?gold:'#fff';c.shadowColor=gold;c.shadowBlur=15*s;
      c.beginPath();c.arc(74+(len-74)*progress,0,active?12:5,0,7);c.fill();
    }
    c.restore();
  }
  h.slots.forEach((id,i)=>{
    const [x,y]=pos(i),marked=h.marked.includes(id);
    const col=!id?mint:marked?gold:silver;
    frame(x-73,y-53,146,106,col,marked?'#644532':ink);
    if(id){
      c.save();c.translate(x,y);c.scale(1.32,1);
      for(let j=0;j<6;j++){
        c.rotate(Math.PI/3);c.fillStyle=j%2?col:'#ffffff';c.globalAlpha=marked?.26:.11;
        c.beginPath();c.moveTo(0,0);c.lineTo(-24,-40);c.lineTo(24,-40);c.fill();
      }
      c.restore();
    }
    text(id||'FREE',x,y,id?36:26,col);
    if(marked)text('✓',x+58,y-38,28);
    const sweep=i<2?4:t<28?23.56:34.22;
    const dt=t-sweep;
    if(!id&&i<4&&dt>=0&&dt<.72){
      c.fillStyle=gold;
      for(let j=0;j<28;j++) c.fillRect(x+57*Math.sin(j*7+dt),y+39*Math.cos(j*3)-dt*97,6-8*dt,6-8*dt);
    }
  });
  // Project the live hand into the archive plane before placing the first capsule.
  if(origin && t>=7.46 && t<7.85){
    const u=(t-7.46)/.39;
    const x=((origin.x+1)*W/(2*s)-(port?80:58))/(port?1.13:1);
    const y=((1-origin.y)*H/(2*s)-(port?857:208))/(port?.88:1);
    c.save();c.translate(x+(357-x)*u,y+(161-y)*u);c.rotate(Math.PI/4);
    c.fillStyle=rose;c.shadowColor=gold;c.shadowBlur=18*s;c.fillRect(-24,-24,48,48);c.restore();
  }
  for(const stop of [4,23.56,34.22]) if(t>=stop-.68&&t<stop+.32){
    c.fillStyle='#fff3baaa';c.fillRect(225+(t-stop+.68)*550,93,6,440);
  }
  c.restore();
}
