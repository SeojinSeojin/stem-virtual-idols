import {stateAt,viewTime,isReplay} from './gcgraph.mjs';
import {FONT} from './hud.js';

const ink='#170f24', paper='#fff5ed',gold='#ffd178',rose='#ff97b2',mint='#8bf3d3',dim='#c8bedb';
const clamp=x=>Math.min(1,Math.max(0,x));
function caption(t,replay) {
  if(replay) return ['REPLAY   /   BEFORE MARK',t<18.89?'Root reaches the cycle':'The root link breaks'];
  if(t<6) return ['01    /    RECLAIM',t<2.95?'Root reaches P':'No root path',t<4?'P and Q are unreachable':'Both slots are free'];
  if(t<9) return ['02    /    HEAP',t<8.36?'Free slot':'Allocated'];
  if(t<12.44) return ['03    /    REFERENCES',t<11.62?'Follow the arrows':'Root loses X'];
  if(t<17) return ['04    /    MARK',t<14.8?'Trace from Root':'Four objects marked'];
  if(t<22.12) return ['05    /    CYCLE','No path from Root','X and Y point only to each other'];
  if(t<26) return ['06    /    SWEEP',t<23.56?'Reclaim X and Y':'Two free slots','Marked objects stay allocated'];
  if(t<31) return ['07    /    REUSE',t<29.25?'Two free slots':'New objects, same slots'];
  return ['08    /    CACHE',t<33.94?'Unused, still reachable':'Memory leak','The cache keeps L alive'];
}

export function drawMemory(c,W,H,t,shot){
  if(!shot.graph && t<35.87) return;
  const port=W<H, s=Math.min(W,H)/1080, w=W/s;
  c.save(); c.scale(s,s); c.textBaseline='middle'; c.textAlign='center';
  function text(str,x,y,size,col=paper,maxWidth=w-72){
    c.font='700 '+size+'px '+FONT;c.fillStyle=col;c.fillText(str,x,y,maxWidth);
  }
  function rect(x,y,width,height,r,fill,stroke,line=4){
    c.beginPath();c.roundRect(x,y,width,height,r);c.fillStyle=fill;c.fill();
    if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke();}
  }
  function gem(x,y,scale,color){
    c.save();c.translate(x,y);c.scale(scale,scale);
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3);c.fillStyle=i%2?paper:color;c.globalAlpha=i%2?.5:1;
      c.beginPath();c.moveTo(0,0);c.lineTo(-26,-45);c.lineTo(26,-45);c.fill();
    }
    c.restore();
  }
  if(!shot.graph){
    // Keep the path above BOMI, outside the face and caption safe areas.
    const x=port?540:365, y=port?190:136;
    rect(x-304,y-83,608,166,32,'#190d22ed',rose,3);
    text('MEMORY LEAK',x,y-33,49,rose);
    text('Root  →  Cache  →  L',x,y+33,46);
    c.restore();return;
  }
  // Beat zero and tempo come from the measured song grid. Seek-safe, no timers.
  const beat=(t-.36)*152/60, phase=beat%1;
  const kick=(1-phase)**3;
  const replay=isReplay(t), time=viewTime(t);
  const h=stateAt(time), [label,title,detail]=caption(t,replay);
  // The graph is a board beside the performers and the collector, never a full-screen insert.
  const full=t>=10.47&&t<17.88, bw=port?1080:1884, bh=port?(full?1050:958):914;
  if(port){c.translate(75,54);c.scale(.861,.861);}else{c.translate(829,28);c.scale(.56,.56);}
  c.beginPath();c.roundRect(0,0,bw,bh,46);c.save();c.shadowColor='#0d071688';c.shadowBlur=34*s;
  const bg=c.createLinearGradient(0,0,0,bh);
  bg.addColorStop(0,'#32203df2');bg.addColorStop(1,ink+'f2');
  c.fillStyle=bg;c.fill();c.restore();c.lineWidth=4;c.strokeStyle='#d9b073';c.stroke();c.clip();
  // A travelling pool of light behind the stage, with a beat meter beside the chapter.
  const px=w*(.5+.34*Math.sin(beat*.56));
  const halo=c.createRadialGradient(px,540,1,px,540,920);
  halo.addColorStop(0,'#84497c66');halo.addColorStop(1,'#84497c00');
  c.fillStyle=halo;c.fillRect(0,0,bw,bh);
  for(const sign of [-1,1]) for(let j=0;j<7;j++){
    const bar=6+31*Math.pow(Math.max(0,Math.cos(phase*6.283-j*.71)),3);
    rect(w/2+sign*(296+16*j)-4,(port?66:65)-bar/2,8,bar,4,j<4?rose:gold);
  }
  text(label,w/2,port?66:65,port?39:33,rose);
  text(t>=4&&t<6?detail:title,w/2,port?158:151,port?80:78);
  const row=t<6?0:t>=17.88&&t<31?1:t>=31?2:null;
  const single=t>=7.95&&t<9;
  const focused=row!==null||single;
  const cycle=row===1,cache=row===2;
  const root=port?[540,284]:[211,536];
  const sx=port?304:319,sy=port?142:133;
  const pos=i=>port?[276+(i%2)*528,focused?600:530+Math.floor(i/2)*190]:
    [790+(i%2)*746,focused?536:342+Math.floor(i/2)*193];
  const positions={Root:root};
  const visible=i=>single?i===0:row===null||Math.floor(i/2)===row;
  h.slots.forEach((id,i)=>{if(id&&visible(i))positions[id]=pos(i)});
  const top=port?(focused?460:410):(focused?343:221);
  const height=port?(focused?262:600):(focused?382:626);
  rect(port?36:462,top,port?1008:1386,height,43,'#21182e','#776285',4);
  const hx=port?211:586;
  rect(hx-83,top-27,166,54,23,'#59446a');
  text('HEAP',hx,top,36);
  if(!single){
    rect(root[0]-141,root[1]-63,282,126,63,gold);
    text('ROOT',...root,54,ink);
  }
  // Terminate each arrow at the boundary of the actual slot, not its centre.
  function arrow(a,b){
    if(!positions[a]||!positions[b])return;
    const [x,y]=positions[a], [u,v]=positions[b];
    const double=a==='X'||a==='Y', offset=double?34:0;
    const col=a==='Root'?gold:a==='Cache'&&h.unneeded?rose:paper;
    const active=h.pulse?.[0]===a&&h.pulse[1]===b;
    const fromRoot=a==='Root', vertical=port&&fromRoot;
    let points;
    if(vertical){
      // Route the root fan down the left margin to avoid crossing any slot.
      const rail=57;
      points=[[x-141,y],[rail,y],[rail,v],[u-sx/2-4,v]];
    }else{
      const dir=u>x?1:-1;
      const x0=x+(fromRoot?141:sx/2)*dir,x1=u-(sx/2+3)*dir;
      points=[[x0,y+offset*dir],[x1,v+offset*dir]];
    }
    c.beginPath();for(const p of points)c.lineTo(...p);
    c.lineWidth=10;c.lineJoin='round';c.strokeStyle=col;c.stroke();
    const end=points.at(-1),pre=points.at(-2);
    c.save();c.translate(...end);c.rotate(Math.atan2(end[1]-pre[1],end[0]-pre[0]));
    c.fillStyle=col;c.beginPath();c.moveTo(0,0);c.lineTo(-39,-23);c.lineTo(-39,23);c.fill();c.restore();
    // Silver moving dashes are direction cues only. Solid gold is reserved for tracing.
    if(!active && (double||cache||t<12.44)){
      c.save();c.beginPath();for(const p of points)c.lineTo(...p);
      c.lineWidth=8;c.strokeStyle=double?'#9168b7':cache&&a==='Cache'?'#af395d':'#9f755a';
      c.setLineDash([24,62]);c.lineDashOffset=-beat*86;c.stroke();c.restore();
    }
    if(double&&cycle){
      const travel=(beat*.5+(a==='Y'?.5:0))%1;
      const dir=Math.sign(end[0]-pre[0]);
      c.save();c.translate(pre[0]+(end[0]-pre[0])*travel,end[1]);
      c.scale(dir,1);c.globalAlpha=Math.min(1,Math.sin(travel*Math.PI)*3);
      c.shadowColor=rose;c.shadowBlur=20*s;c.strokeStyle=rose;c.lineWidth=14;
      c.beginPath();c.moveTo(-25,-22);c.lineTo(6,0);c.lineTo(-25,22);c.stroke();
      c.restore();
    }
    if(active){
      const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
      let left=h.pulse[2]*lengths.reduce((sum,l)=>sum+l,0);
      for(const [i,len] of lengths.entries()){
        if(left>len){left-=len;continue;}
        const [a,b]=points[i], [f,g]=points[i+1];
        c.save();c.shadowBlur=28*s;c.shadowColor=gold;c.fillStyle=gold;
        c.beginPath();c.arc(a+(f-a)*left/len,b+(g-b)*left/len,23,0,7);c.fill();c.restore();break;
      }
    }
  }
  h.edges.forEach(([a,b])=>arrow(a,b));
  h.slots.forEach((id,i)=>{
    if(!visible(i))return;
    const [x,y]=pos(i), marked=h.marked.includes(id);
    const color=!id?mint:marked?gold:cache&&id==='L'?rose:dim;
    const visit=h.trace().findIndex(e=>e[1]===id);
    const arrival=(t>=32.5?32.5:12.44)+(visit+1)*(t>=32.5?.36:.59);
    const pop=marked?arrival:single?8.36:!id?(row===0?4:23.56):i===2?29.25:i===3?29.85:-1;
    const hit=t-pop;
    if(hit>=0&&hit<.36){
      const pad=hit*95;
      c.save();c.globalAlpha=1-hit/.36;
      rect(x-sx/2-pad,y-sy/2-pad,sx+2*pad,sy+2*pad,24+pad,'transparent',color,8);
      c.restore();
    }
    if(!id&&!single){
      const ripple=(beat*.5+i*.5)%1, r=56*ripple;
      c.save();c.globalAlpha=.84*(1-ripple);
      rect(x-sx/2-r,y-sy/2-r,sx+2*r,sy+2*r,24+r,'transparent',mint,9);
      c.restore();
    }
    const k=clamp((t-pop)/.25);
    c.save();c.translate(x,y);const accent=cycle&&id&&i%2===Math.floor(beat)%2;
    const zoom=1+.105*Math.sin(k*Math.PI)+(accent?.066*kick:0);c.scale(zoom,zoom);
    rect(-sx/2,-sy/2,sx,sy,24,marked?gold:!id?'#173533':'#392e49',color,6);
    if(id&&!marked)gem(-sx*.34,5*Math.sin(beat*2+i),.59+.1*kick,cache?rose:dim);
    text(id?(marked?'✓ '+id:id):'FREE',id&&!marked?26:0,1,id==='Cache'?55:70,marked?ink:id?paper:mint,sx-48);
    c.restore();
    const sweptAt=row===0?4:23.56, age=t-sweptAt;
    if(!id&&age>=0&&age<.58&&t<25.26){
      for(let j=0;j<13;j++)gem(x+Math.sin(j*15)*age*317,y+age*(101*Math.cos(j*3)-190),.28*(1-age/.58),mint);
    }
  });
  // New allocations enter from above. Their slots stay FREE until impact.
  if(t>=28.36&&t<29.85)for(const [i,when] of [[2,29.25],[3,29.85]]){
    const k=1-(when-t)/.47;
    if(k>0&&k<1){
      const [x,y]=pos(i);
      gem(x,y-sy/2-50-(1-k*k)*(port?278:147),k,rose);
    }
  }
  if(single){
    text('Object A',...pos(1),55,gold);
    const k=clamp((t-7.95)/.41);
    if(k<1)gem(pos(1)[0]-k*(pos(1)[0]-pos(0)[0]),pos(0)[1]-103*Math.sin(k*Math.PI),1.08,rose);
  }
  // At the cut, snap the severed ends apart. No line crosses the gap.
  for(const cut of [2.95,11.62,17.88+.4/.39]){
    const k=(t-cut)/.46;
    if(k<0||k>1)continue;
    const [x,y]=port?[57,focused?430:625]:[485,536];
    c.save();c.translate(x,y);c.globalAlpha=1-k;c.strokeStyle=rose;c.lineWidth=11;
    for(let j=0;j<8;j++){
      c.rotate(Math.PI/4);c.beginPath();c.moveTo(16+k*82,0);c.lineTo(58+k*82,0);c.stroke();
    }
    c.restore();
  }
  if(cycle&&!replay){
    text('✓  A     ✓  B     ✓  Cache     ✓  L',w/2,port?790:789,port?51:47,gold);
  }
  if(cache)text('L is no longer needed',w/2,port?790:787,port?54:51,rose);
  if(detail&&t>=17.88)text(detail,w/2,port?876:858,port?45:41,dim);
  for(const stop of [4,23.56]){
    const k=(t-stop+.5)/.92;
    if(k>=0&&k<1){
      const x=(port?44:475)+k*(port?991:1360);
      const trail=c.createLinearGradient(x-253,0,x,0);
      trail.addColorStop(0,'#8bf3d300');trail.addColorStop(1,'#8bf3d355');
      c.fillStyle=trail;c.fillRect(x-253,top+20,253,height-40);
      c.fillStyle=mint;c.fillRect(x,top+20,9,height-40);
    }
  }
  c.restore();
}
