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
  } else if(n===6 && t>=11.79){
    const k=u(11.79,12.18);
    plate(x,y,382,86);
    rail(x-100,y-8,x-100+185*k,y-8);
    gem(x-100,y-8);gem(x-100+185*k,y-8,gold,10+10*Math.sin(k*Math.PI));
    type(id.C,x-100,y+26,18);type('snapshot  '+id.E,x+75,y+26,18,gold);
    c.fillStyle='rgba(255,233,192,'+(.38*(1-k))+')';c.fillRect(0,0,W,H);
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
    plate(x,y,434,110);
    type(t<16.13?'Pull  ·  이력 받기':'Pull  ·  내 브랜치에 합치기',x,y-23,20);
    for(const [i,v] of [id.local,id.E].entries()){
      const h=y-1+32*i;type(v,x-131,h+6,17,i?gold:ice);
      rail(x-76,h,x-76+174*g.integrate,h+(16-32*i)*g.integrate,i?gold:ice);
    }
    if(g.integrate===1){gem(x+98,y+15,green);type(id.P,x+154,y+21,16);}
  } else if(n===10){
    card(x,y,'PR #7    feature → main',t<18.1?'tint      − white     + rose':'YUL   ·   Keep rose?',pink);
  } else if(n===11){
    const title=t<19.36?'CONFLICT    /    tint':t<19.74?'rose    ·    git add tint':'test  ✓    /    approved';
    card(x,y,title,t<19.36?'main: blue    ≠    feature: rose':t<19.74?'SEOL   ·   use rose':'ready to merge',t<19.36?'#ff8599':green,390);
  } else if(n>=13 && n<=15){
    const b=port?578:side?254:354,mode=g.variant;
    const pos={A:[-179,9],B:[-118,-11],C:[-56,-11],E:[6,-11],D:[-80,36],M:[122,36],Q:[122,36],B2:[-4,36],C2:[67,36],E2:[141,36]};
    plate(x,b,454,143,mode==='merge'?ice:pink);
    type(({merge:'MERGE    /    2 parents',squash:'SQUASH    /    1 parent',rebase:'REBASE    /    replay'})[mode],x,b-39,20);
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
    if(mode==='merge' && g.combine<1)for(const k of ['D','E']){
      const [a,h]=locate(k),[j,l]=locate('M');
      rail(a,h,mix(a,j,g.combine),mix(h,l,g.combine),gold);
    }
    if(mode!=='merge')for(const [i,k] of ['B','C','E'].entries()){
      const [a,h]=locate(k),[j,l]=locate(mode==='squash'?'Q':k+'2');
      const p=mode==='squash'?g.compress:Math.min(1,Math.max(0,g.replay*3-i));
      if(p>0 && p<1)gem(mix(a,j,p),mix(h,l,p)-16*Math.sin(p*Math.PI),gold,8+6*Math.sin(p*Math.PI));
    }
  } else if(n===16){
    plate(x,y,390,132,gold);type('REBASE   /   new IDs',x,y-39,19,gold);
    ['B','C','E'].forEach((k,i)=>type(id[k]+'    →    '+id[k+'2'],x,y-11+29*i,21,i<=Math.floor((t-25.12)*3)?gold:white));
  } else if(n===17) {
    card(x,y,'#8   ·   Remove flash',t<27.42?'OPEN   /   BOMI → YUL':'YUL   /   In progress',pink);
  } else if(n===18){
    card(x,port?208:55,'Actions    /    lights.yml','push    →    test    '+(t<28.88?'queued':t<29.38?'running':'passed  ✓'),t<29.38?ice:green);
  } else if(n===19){
    if(shot.kind==='split'){
      const b=H*(port?.355:.395);
      plate(x,b,port?280:308,45);
      type('worktree   /   1 repo',x,b+7,21);
      Object.entries(S.git.worktrees).forEach(([dir,ref],i)=>{
        const a=W*(i%2?.75:.25),h=b+(i<2?-52:52);
        plate(a,h,port?200:242,36,i%2?pink:ice);
        type('/'+dir+'   ·   '+ref,a,h+6,18);
      });
    }else card(x,y,'/fix    ·    fix','shared history, separate files');
  } else if(n===20){
    plate(x,y,444,112);
    type('git revert '+id.E,x,y-26,21,gold);
    rail(x-125,y+8,x+125*g.inverse,y+8);
    for(const [j,k,v] of [[-125,'E','+ flash'],[0,'M','merge'],[125,'R','− flash']]){
      if(k==='R' && g.inverse<1)continue;
      gem(x+j,y+8,k==='R'?green:ice);type(v,x+j,y+42,18);
    }
  } else if(n===21 && t>39.03){
    plate(x,y,310,52,green);type('origin/main   ·   '+id.R,x,y+7,21,green);
  } else if(n===22 && t>=41.87){
    const b=port?607:383;
    c.shadowColor='#110628';c.shadowBlur=9;
    type('S T E M    P O P     /     Git & GitHub',x,b-42,17,gold);
    type('COMMIT TO YOU',x,b,port?40:49,white,800);
  }
  c.restore();
}
