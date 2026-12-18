// Canvas overlay uses the same fixture and time sample as the architectural graph.
const ice='#88dcff', pink='#ff9fc9', gold='#ffda8c', green='#94ffda', white='#fffaff';
export function gitHUD(S,shot,t){
  const c=S.ctx, port=S.H>S.W, W=port?540:960, H=port?960:540;
  const g=S.gitFrame, id=g.ids, n=shot.git, cx=W/2;
  const u=(a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
  const side=shot.sidePanel&&!port;
  const x=!port&&n===3&&shot.kind==="keys"?720:side?682:cx,y=port?586:side?255:354;
  c.save();c.scale(S.W/W,S.H/H);
  function type(str,a,b,size=21,color=white,weight=700) {
    c.fillStyle=color;c.textAlign='center';c.font=weight+' '+size+'px Pretendard, sans-serif';
    c.fillText(str,a,b);
  }
  function plate(a,b,w,h,edge=ice){
    c.beginPath(); c.roundRect(a-w/2,b-h/2,w,h,15);
    const bg=c.createLinearGradient(a-w/2,b,a+w/2,b+h);
    bg.addColorStop(0,'rgba(13,16,19,.96)');bg.addColorStop(1,'rgba(29,28,26,.94)');
    c.fillStyle=bg;c.fill();c.lineWidth=1.25;c.strokeStyle=edge;c.stroke();
  }
  function rail(a,b,d,e,col=ice,width=3) {
    c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.strokeStyle=col;c.lineWidth=width;c.stroke();
  }
  function gem(a,b,col=ice,r=10){
    c.save(); c.translate(a,b); c.scale(r,r);
    c.beginPath();c.moveTo(0,-1.2);c.lineTo(1,0);c.lineTo(0,1.2);c.lineTo(-1,0);c.closePath();
    c.fillStyle=col;c.shadowBlur=11;c.shadowColor=col;c.fill();c.shadowBlur=0;
    c.beginPath();c.moveTo(0,-1.2);c.lineTo(-.18,.3);c.lineTo(-.94,0);c.fillStyle='#ffffffcd';c.fill();
    c.beginPath();c.moveTo(.9,0);c.lineTo(0,1.2);c.lineTo(-.18,.3);c.fillStyle='#20195169';c.fill();c.restore();
  }
  function card(a,b,title,detail,col=ice,width=380){
    plate(a,b,width,80,col);type(title,a,b-6,23,col);type(detail,a,b+23,20);
  }
  if(shot.kind==="keys"){
    const [cmd,press]=({1:['View history',1.93],3:['Clone repository',7.19],6:['Commit staged',11.79],7:['Push  ↑',14.19]})[n];
    const a=port?cx:177,b=port?110:59,f=1-u(shot.t0,press-.06);
    plate(a,b,282,54,t>=press?green:ice);
    const click=n===6?u(press,press+.20):0;
    if(click>0&&click<1){
      c.save();c.globalAlpha=1-click;c.strokeStyle=green;c.lineWidth=4;
      c.beginPath();c.arc(a+101,b+5,8+38*click,0,2*Math.PI);c.stroke();c.restore();
    }
    type(cmd,a,b+8,23,t>=press?green:ice);
    const j=a+101+40*f,h=b+5+49*f;
    c.beginPath();c.moveTo(j,h);c.lineTo(j+3,h+24);c.lineTo(j+10,h+15);c.lineTo(j+21,h+13);c.closePath();
    c.fillStyle=white;c.fill();
  }
  if(n===1 && t<1.5) {
    plate(port?x:118,port?106:54,184,41);
    type('Git  /  history',port?x:118,port?113:61,20);
  } else if (n===1 && t>=1.93){
    plate(x,y,390,86);
    rail(x-110,y-10,x-110+220*u(1.93,2.58),y-10);
    gem(x-110,y-10);gem(x-110+220*u(1.93,2.58),y-10,gold);
    type(id.root,x-110,y+26,18);type('main   '+id.A,x+84,y+26,19,gold);
  } else if(n===2){
    if(shot.kind==="room"||t>=5.7)card(x,y,'GitHub 공동 저장소','이 저장소의 별칭  ·  origin',pink,340);
  } else if(n===3 && t>=7.19){
    const k=u(7.19,7.83);
    plate(x,y,440,106);
    for(const [i,a] of [x-105,x+105].entries()){
      type(i?'YUL의 PC':'GitHub 공동 저장소',a,y-23,18,i?gold:ice);
      if(i&&k<1)continue;
      rail(a-42,y+3,a+42,y+3);gem(a-42,y+3);gem(a+42,y+3,gold);
      type(id.A,a,y+36,17);
    }
    if(k<1)for(const j of [-42,42])gem(x-105+j+210*k,y+3,j<0?ice:gold);
  } else if(n===4){
    const b=port?448:366,k=u(8.72,9.52);
    plate(x,b,422,114);
    type(k?'diverging history':'git branch feature',x,b-28,19,white);
    const a=x-120;
    for(const [s,tag,col] of [[-1,'main',ice],[1,'feature',pink]]){
      rail(a,b+10,a+155*k,b+10+s*20*k,col);
      gem(a,b+10,gold);if(k)gem(a+155*k,b+10+s*20*k,col);
      type(tag,x+124,b+16+s*19,18,col);
      rail(a+155*k+9,b+10+s*20*k,x+78,b+10+s*19,col,1);
    }
  } else if(n===5){
    const k=u(10.1,10.65);
    plate(x,y,435,110);
    type('WORKTREE',x-106,y-23,18);type('INDEX',x+110,y-23,18,green);
    type('notes',x-106,y+33,17,pink);type('flash',x-106+216*k,y+8,22,gold);
    rail(x,y-15,x,y+29,'#ffffff50',1);
  } else if(n===6){
    const captured=t>=11.79,develop=u(11.91,12.35);
    const a=port?cx:777-65*develop,b=port?537:293-48*develop;
    // Framing marks close around the staged tree, then lock into a print.
    const shutter=Math.max(0,1-Math.abs(t-11.79)/.086);
    c.save();c.translate(a,b-23*develop);c.rotate(-.058*develop);
    const scale=(port?.80:.84)-(port?.17:.01)*develop;c.scale(scale,scale);
    c.fillStyle=captured?'#fff6e8':'#455469';
    c.fillRect(-164,-106,328,212);
    c.fillStyle='#0d1a23';c.fillRect(-156,-98,312,162);
    type(captured?'SNAPSHOT':'STAGED',0,-68,18,ice);
    type('tint = "rose"',0,-33,22,white);
    type('fade = "fast"',0,-4,22,white);
    type('+ flash = "on"',0,31,24,green);
    if(shutter){
      c.fillStyle='#050608';
      for(const sign of [-1,1])c.fillRect(-156,-17+sign*81,312,-sign*82*shutter);
    }
    for(const j of [-1,1])for(const h of [-1,1]){
      rail(j*144,-17+h*70,j*120,-17+h*70,gold);
      rail(j*144,-17+h*70,j*144,-17+h*46,gold);
    }
    type(captured?'COMMIT   '+id.E:'git commit',0,92,22,captured?'#12243b':white);
    c.restore();
    if(captured){
      const h=b+(port?92:124);
      rail(a-76,h,a-76+152*develop,h);
      gem(a-76,h);gem(a-76+152*develop,h,gold,14);
      type(id.C,a-76,h+31,17);type(id.E,a+76,h+31,17,gold);
      c.fillStyle='rgba(255,249,221,'+(.62*(1-u(11.80,11.96)))+')';c.fillRect(0,0,W,H);
    }else type('notes  ·  제외',a,b+(port?113:140),20,pink);
  } else if(n===7 || n===8){
    const pushing=n===7,k=pushing?g.send:g.receive;
    const hub=port?[402,143]:[802,104],pc=port?[170,632]:[480,350];
    const point=q=>{
      const v=pushing?q:1-q;
      return [pc[0]+(hub[0]-pc[0])*v+(port?132:52)*Math.sin(Math.PI*v),
              pc[1]+(hub[1]-pc[1])*v];
    };
    function label(str,j,h,size,col){
      c.save();c.textAlign='center';c.font='800 '+size+'px Pretendard, sans-serif';
      c.strokeStyle='#061321';c.lineWidth=6;c.lineJoin='round';c.strokeText(str,j,h);
      type(str,j,h,size,col,800);c.restore();
    }
    // Leave a copy at the source. The incoming object is separate from HEAD.
    for(const [i,pos] of [hub,pc].entries()){
      const arrived=(i===0?g.send:g.receive)===1;
      const ready=(i===1&&pushing)||arrived;
      gem(...pos,ready?ice:'#8594a1',20);
      if(k<.85||ready)label(ready?id.E:id.C,pos[0],pos[1]+7,19,white);
    }
    label('GitHub 공동 저장소',hub[0],hub[1]-42,25,gold);
    label(pushing?'SEOL의 PC':'YUL의 PC',pc[0],pc[1]+48,24,white);
    label(pushing?'PUSH  ↑  공유하기':'FETCH  ↓  이력 받기',port?165:758,port?74:365,port?25:30,ice);
    if(!pushing)label('내 작업 파일은 그대로',port?395:758,port?676:398,21,white);
    if(k>0 && k<1){
      const swell=Math.sin(Math.PI*k),[j,h]=point(k);
      for(let i=16;i>0;i--){
        const v=Math.max(0,k-i*.023),[a,b]=point(v);
        rail(a,b,...point(v+.023),'rgba(70,199,255,'+(.74-i*.043)+')',19-i);
        if(i%3===0)gem(a+Math.sin(i)*27,b+Math.cos(i)*18,ice,8-i*.32);
      }
      // Rotating octahedron with a projected equator and eight triangular facets.
      const r=23+(port?70:90)*swell,ring=Array.from({length:4},(_,i)=>{
        const theta=i*Math.PI/2+t*4;
        return [j+r*Math.cos(theta),h+.26*r*Math.sin(theta),Math.sin(theta)];
      });
      c.save();c.shadowColor='#16abff';c.shadowBlur=26;
      for(const sign of [-1,1])for(let i=0;i<4;i++){
        const a=ring[i],b=ring[(i+1)%4];
        if(a[2]+b[2]<0)continue;
        c.beginPath();c.moveTo(j,h+sign*r*.95);c.lineTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.closePath();
        c.fillStyle=sign<0?(a[2]>b[2]?'#70edff':'#2d9aea'):(a[2]>b[2]?'#1346b3':'#166fe1');
        c.fill();c.strokeStyle='#adfaff';c.lineWidth=2;c.stroke();
      }
      c.restore();
      if(k<.87)label(id.E,j,h-4,26,white);
      if(k<.87)label('+ flash: on',j,h+26,22,green);
    }
  } else if(n===9){
    const b=port?578:342, k=g.integrate, fetch=u(shot.t0,16.13);
    plate(cx,b,port?510:650,154);
    const base=cx-53,tip=cx+38,end=cx+171;
    type('PULL   ·   main을 내 브랜치에 합치기',cx,b-47,21,white);
    type('GitHub main',cx-157,b-5,21,ice);
    type('내 feature',cx-157,b+47,21,gold);
    rail(base,b-11,tip,b-11,ice);rail(base,b-11,tip,b+39,gold);
    gem(base,b-11,white,8);gem(tip,b-11,ice,11);gem(tip,b+39,gold,11);
    type(id.D,tip,b-26,15,ice);type(id.myWork,tip,b+62,15,gold);
    const mx=tip+(end-tip)*k;
    rail(tip,b+39,mx,b+39,gold);rail(tip,b-11,mx,b-11+50*k,ice);
    gem(mx,b-11+50*k,ice,8+5*fetch);
    if(k===1){gem(end,b+39,green,15);type(id.P,end,b+65,16,green);}
    type(fetch<1?'받기 ↓':k<1?'병합 ↓':'완료 ✓',end,b-5,19,green);
  } else if(n===11){
    const title=t<19.36?'CONFLICT    /    tint':t<19.74?'rose    ·    git add tint':'test  ✓    /    approved';
    card(x,y,title,t<19.36?'main: blue    ≠    feature: rose':t<19.74?'SEOL   ·   use rose':'ready to merge',t<19.36?'#ff8599':green,390);
  } else if(n===13){
    // Preserve both tips and their new parent links in a single uninterrupted shot.
    const b=port?579:358,d=port?181:216,k=g.combine;
    const label=(str,a,h,col)=>{
      c.save();c.shadowColor='#050611';c.shadowBlur=6;
      c.font='800 23px Pretendard, sans-serif';c.textAlign='center';
      c.lineWidth=6;c.strokeStyle='#0b0e1e';c.strokeText(str,a,h);
      type(str,a,h,23,col,800);c.restore();
    };
    for(const [i,col] of [ice,pink].entries()){
      const s=i?1:-1,j=cx+s*d,h=b-64;
      const a=j-s*d*k,l=h+64*k;
      c.save();c.shadowBlur=12;c.shadowColor=col;
      rail(j,h,a,l,col,4);c.restore();
      gem(j,h,col,21);
      if(k<1)gem(a,l,white,8);
      label(i?'feature':'main',j,h-36,col);
    }
    if(k===1){
      gem(cx,b,gold,31+13*(1-u(21.42,21.65)));
      label('Merge  ·  '+id.M,cx,b+64,gold);
    }
  } else if(n===14){
    const k=g.compress, m=S.idols?.bomi;
    const hands=['right','left'].map((side,i)=>{
      if(!m)return [cx+(i?1:-1)*112,y];
      const bone=m.b(side+'MiddleProximal');
      const v=bone.getWorldPosition(bone.position.clone()).project(S.camera);
      return [(v.x+1)*W/2,(1-v.y)*H/2];
    });
    const j=(hands[0][0]+hands[1][0])/2,h=(hands[0][1]+hands[1][1])/2;
    const span=Math.abs(hands[0][0]-hands[1][0])*.32*(1-k*k);
    const a=port?cx:W-153,b=port?150:65;
    plate(a,b,284,104,gold);
    type('SQUASH   3 → 1',a,b-24,21,gold);
    type('feature',a-88,b+5,18,pink);type('main',a-88,b+35,18,ice);
    rail(a-12,b,a+96,b,pink);
    if(k===1)rail(a-12,b+29,a+96,b+29,ice);
    gem(a-12,b+29,ice);
    for(let i=-1;i<=1;i++){
      gem(a+42+54*i,b,pink,8);
      if(k<1)gem(j+span*i,h-Math.sin(Math.PI*k)*i*i*13,[pink,ice,green][i+1],Math.min(27,span*.4+7));
    }
    if(k>.78){
      gem(j,h,gold,39*u(22.88,23.08));
      if(k===1){
        gem(a+96,b+29,gold,10);
        type(id.Q,j,h+6,17,'#271b11');
      }
    }
  } else if(n===15){
    const b=port?578:side?254:354;
    const pos={A:[-179,9],B:[-118,-11],C:[-56,-11],E:[6,-11],D:[-80,36],M:[122,36],Q:[122,36],B2:[-4,36],C2:[67,36],E2:[141,36]};
    plate(x,b,454,143,pink);
    type('REBASE    /    replay',x,b-39,20);
    type('feature',x+130,b-5,17,pink);type('main',x-155,b+47,17,ice);
    const locate=k=>[x+pos[k][0],b+pos[k][1]];
    for(const key of g.active){
      if(!pos[key])continue;
      const col=['B','C','E'].includes(key)?pink:key.endsWith('2')?gold:ice;
      for(const parent of S.git.parents[id[key]]){
        const old=g.active.find(o=>id[o]===parent);
        if(old)rail(...locate(old),...locate(key),col);
      }
    }
    for(const k of g.active)if(pos[k])gem(...locate(k),['B','C','E'].includes(k)?pink:k==='A'||k==='D'?ice:gold,9);
    const mix=(a,d,p)=>a+(d-a)*p;
    for(const [i,k] of ['B','C','E'].entries()){
      const [a,h]=locate(k),[j,l]=locate(k+'2');
      const p=Math.min(1,Math.max(0,g.replay*3-i));
      if(p>0 && p<1)gem(mix(a,j,p),mix(h,l,p)-16*Math.sin(p*Math.PI),gold,8+6*Math.sin(p*Math.PI));
    }
  } else if(n===16){
    // E and its replay E2 introduce exactly the same file. Only the ancestry changes here.
    const b=port?578:365, hit=shot.t0+.48;
    const after=t>=hit, pulse=Math.sin(Math.PI*u(hit,hit+.34));
    plate(cx,b,port?482:544,138,after?gold:ice);
    type('같은 변경  ·  + flash = on',cx,b-38,21,green);
    type('부모',cx-186,b-4,18,white);
    type('해시',cx-186,b+43,21,white);
    type(id.C,cx-66,b-4,19,ice);
    type(id.E,cx-66,b+43,28,ice);
    if(after){
      type('→',cx+35,b-4,23,white);type('→',cx+35,b+43,26,white);
      type(id.C2,cx+142,b-4,19,gold);
      type(id.E2,cx+142,b+43,28+6*pulse,gold,800);
    }
  } else if(n===17) {
    card(x,y,'#8   ·   Remove flash',t<27.42?'OPEN   /   BOMI → YUL':'YUL   /   In progress',pink);
  } else if(n===18){
    card(x,port?208:55,'Actions    /    lights.yml','push    →    test    '+(t<28.88?'queued':t<29.38?'running':'passed  ✓'),t<29.38?ice:green);
  } else if(n===19){
    if(shot.kind==='split'){
      const b=H*(port?.355:.395);
      // All four checkouts remain attached to the same central repository.
      ['dev','demo','lights','fix'].forEach((dir,i)=>{
        const ref=S.git.worktrees[dir];
        const dx=i%2?1:-1,dy=i<2?-1:1;
        const a=x+dx*(port?161:267),h=b+dy*(port?23:16);
        const start=shot.t0+.18+.09*i,v=u(start,start+.56);
        rail(x,b,x+(a-x)*v,b+(h-b)*v,i%2?pink:ice,4);
        if(v<1){gem(x+(a-x)*v,b+(h-b)*v,white,6);return;}
        plate(a,h,port?159:221,32,i%2?pink:ice);
        c.fillStyle=gold;c.fillRect(a-(port?74:89),h-8,13,6);c.fillRect(a-(port?74:89),h-5,19,15);
        type('/'+dir+'  ·  '+ref,a+10,h+7,port?16:19);
      });
      plate(x,b,port?127:249,45,gold);
      type('Repository',x,b+7,20,gold);
    }else card(x,y,'/fix    ·    fix','git worktree');
  } else if(n===20){
    if(t<35.18){
      const glow=(1-g.inverse)*(.65+.35*Math.cos((t-33.52)*6));
      const a=port?433:shot.kind==="bust"?402:595,b=port?468:shot.kind==="bust"?300:144;
      c.save();c.globalAlpha=glow;
      for(let i=0;i<10;i++){
        const ang=i*Math.PI/5;
        rail(a,b,a+Math.cos(ang)*69,b+Math.sin(ang)*69,'#ffc883',3);
      }
      gem(a,b,'#ffae65',39);c.restore();
    }
    plate(x,y,444,112);
    type(g.inverse===1?'Revert  ·  새 커밋 '+id.R:'git revert '+id.E,x,y-26,21,gold);
    rail(x-125,y+8,x+125*g.inverse,y+8);
    for(const [j,k,v] of [[-125,'E','+ flash'],[0,'M','merge'],[125,'R','− flash']]){
      if(k==='R' && g.inverse<1)continue;
      gem(x+j,y+8,k==='R'?green:ice);type(v,x+j,y+42,18);
    }
  } else if(n===21 && shot.members.includes('bomi')){
    // A fictional editor view of the four contributions, separate from Git object IDs.
    const rows=[['SEOL','const lights = {',ice],['YUL','tint: "rose",',gold],
                ['BOMI','fade: "fast"',pink],['HAEON','};',green]];
    const b=port?578:363,fold=u(39.12,39.55);
    if(fold<1){
      c.save();c.globalAlpha=1-fold;
      const join=u(38.15,38.72);
      if(join>0){
        c.save();c.globalAlpha=join*(1-fold);
        plate(cx,b,374,160,green);type('lights.js',cx,b-53,19,white);c.restore();
      }
      rows.forEach(([name,code,col],i)=>{
        const k=u(37.8+i*.075,38.52+i*.075),v=1-k*k*(3-2*k);
        const j=cx+(i%2?1:-1)*v*(port?94:270),h=b-27+i*29;
        if(v>.08)plate(j,h,port?323:340,28,col);
        type(name,j-112,h+8,18,col);
        c.textAlign='left';c.font='bold 20px monospace';c.fillStyle=white;
        c.fillText(code,j-55+(i===1||i===2?20:0),h+8);
      });
      c.restore();
    }
    if(fold>0){
      c.save();c.globalAlpha=fold;plate(cx,b,370,56,green);
      type('GitHub   ✓   main   ·   '+id.R,cx,b+7,22,green);c.restore();
    }
  } else if(n===22){
    // Keep the recap stationary across the four ending portraits and group frame.
    const final=shot.kind==='group';
    if(final){
      const b=port?545:338;
      c.shadowColor='#110628';c.shadowBlur=9;
      type('S T E M    P O P     /     Git & GitHub',cx,b-42,17,gold);
      type('COMMIT TO YOU',cx,b,port?40:49,white,800);
      c.shadowBlur=0;
    }
    const recap=[['기록','Clone · Branch · Add · Commit',ice],
      ['협업','Push · Fetch · Pull · PR · Review',pink],
      ['통합','Conflict 해결 · Merge / Squash / Rebase',gold],
      ['관리','Issue · Actions · Worktree · Revert',green]];
    recap.forEach(([topic,ops,col],i)=>{
      const j=port?cx:cx+(i%2?222:-222),h=port?611+i*54:390+Math.floor(i/2)*63;
      plate(j,h,port?492:434,port?48:58,col);
      type(topic,j-(port?202:181),h+7,18,col);
      type(ops,j+29,h+7,port?19:18,white);
    });
  }
  c.restore();
}
