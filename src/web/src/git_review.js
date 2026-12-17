import * as THREE from 'three';

export function reviewSet(S,t) {
  const lounge = t >= 17.28;
  for (const [name,idol] of Object.entries(S.idols))
    idol.root.visible = lounge === ['seol','yul'].includes(name);
  if (S.cfg.debugShorts) return;
  if (!S.reviewRoom) {
    const room = new THREE.Group();
    S.scene.add(room);
    const box = (x,y,z,w,h,d,color) => {
      const obj = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshBasicMaterial({color}));
      obj.position.set(x,y,z);
      room.add(obj);
      return obj;
    };
    box(-.52,.09,0,1.04,.18,.65,0x201738);
    box(0,1,-2.6,10,6,.1,0x100e29);
    const lights = [];
    for(let i=-5;i<=5;i++){
      box(i*.58,1,-2.42,.55,5,.05,0x211937);
      lights.push(box(i*.58,1,-2.38,.015,5,.02,0xb78bff));
      for(let j=0;j<5;j++) box(i*.58+.1,.85+j*.22,-2.32,.008,.1,.02,0x775489);
    }
    for(const side of [-1,1]){
      const x=side*.95;
      box(x,1.35,-1.25,1.18,.71,.055,0x0e1021);
      box(x,1.68,-1.21,1.13,.012,.02,0x7568c7);
      for(let i=0;i<11;i++){
        const len=.1+.43*Math.abs(Math.cos(i*3.7));
        box(x-.4+(i%3)*.05+len/2,1.6-i*.049,-1.21,len,.012,.01,[0x64cadd,0x816bd9,0xef85bc][i%3]);
      }
      box(x,1.35,-1.17,.02,.57,.02,0x413362);
      for(let i=0;i<4;i++) box(x+.23,1.15+i*.13,-1.2,.36,.085,.01,0x302c55);
    }
    box(0,.944,.59,2.4,.055,.48,0x232040);
    box(0,.96,.835,2.4,.008,.01,0x6de8ff);
    for(const x of [-.43,.43]) for(let i=-6;i<=6;i++) for(let j=0;j<4;j++)
      box(x+i*.038,.982,.46+j*.043,.034,.016,.037,j===3?0x755ecb:0x524877);
    S.reviewRoom=lights;
  }
  S.reviewRoom.forEach((o,i)=>o.material.color.set(lounge?0xff93bc:0x6dcfff).multiplyScalar(1+.3*Math.sin(t*4+i)));
}

// The contact halo tracks the posed finger through camera moves.
export function reviewHUD(S,t) {
  if (S.cfg.debugShorts || t < 9.6 || t >= 21.94) return;
  const c=S.ctx, sky='#76ecff', rose='#ff91cf', gold='#ffd390', mint='#87ffca';
  const ramp=(a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
  c.save();
  c.scale(S.W/960,S.H/540);
  const line=(x,y,u,v,color,w=3)=>{
    c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.strokeStyle=color; c.lineWidth=w; c.stroke();
  };
  const dot=(x,y,color,r=10)=>{
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI);
    c.fillStyle=color; c.shadowBlur=13; c.shadowColor=color; c.fill(); c.shadowBlur=0;
  };
  const label=(text,x,y,color='white',size=22)=>{
    c.fillStyle=color; c.font='bold '+size+'px sans-serif'; c.textAlign='center'; c.fillText(text,x,y);
  };
  function plate(x,y,w,h,col) {
    c.beginPath(); c.roundRect(x-w/2,y-h/2,w,h,17);
    c.fillStyle='rgba(11,12,38,.92)'; c.fill();
    c.strokeStyle=col; c.lineWidth=1.5; c.stroke();
  }
  function touch(id,a,b,x,y,col){
    if(t<a || t>b) return;
    const side=['seol','bomi'].includes(id)?'left':'right';
    const idol=S.idols[id];
    const tip=idol.b(side+'IndexDistal') || idol.b(side+'Hand');
    const v=tip.getWorldPosition(new THREE.Vector3()).project(S.camera);
    const u=480*(1+v.x), w=270*(1-v.y);
    const k=ramp(a,b);
    c.save(); c.globalAlpha=Math.sin(Math.PI*k)**.5;
    line(u,w,x,y,col,2); dot(u,w,col,6);
    c.beginPath(); c.arc(u,w,12+25*k,0,2*Math.PI);
    c.lineWidth=2; c.strokeStyle=col; c.stroke(); c.restore();
  }

  if(t<12.5) {
    const focus=t>=11.03, x=focus?610:516, y=focus?225:328;
    const k=ramp(9.86,10.45), commit=ramp(11.42,11.87);
    plate(x,y,focus?265:188,144,sky);
    label(focus?'COMMIT':'git add',x,y-39,sky);
    if(commit<1){
      plate(x,y+12-9*k,150-60*commit,38,rose);
      if(commit<.45) label('flash.js',x,y+19-9*k,rose,20);
    }
    if(focus) {
      line(x-77,y+10,x-77+120*commit,y+10,sky);
      dot(x-77,y+10,sky,8);
      if(commit) dot(x+43,y+10,gold,17*commit);
      if(commit===1) label('e12bf80',x+39,y+49,gold,19);
    } else label(k===1?'STAGED':'',x,y+59,mint,17);
    touch('bomi',9.86,10.66,x-75,y+12,sky);
    touch('bomi',11.26,12.28,x-77,y+10,gold);
  } else if(t<13.78) {
    dot(480,307+Math.sin(t*6)*6,gold,11);
  } else if(t<17.28) {
    const push=ramp(14.15,14.83), fetch=ramp(14.94,15.55), pull=ramp(16.23,16.93);
    plate(480,75,224,86,sky);
    label('origin / feature',480,66,sky,20);
    label(push===1?'e12bf80':'91c60df',480,95,gold,20);
    const x=420;
    line(x,321,480,123,'#97b6ed',2);
    line(480,123,x+123,257,'#97b6ed',2);
    dot(x,321,gold);
    dot(x+(480-x)*push,321-198*push,gold);
    if(fetch) dot(480+(x+123-480)*fetch,123+134*fetch,gold);
    plate(x+57,375,260,64,mint);
    label(t<14.9?'PUSH ↑':t<15.65?'FETCH ↓':pull===1?'HEAD = e12bf80':'PULL  ·  feature',x+57,383,mint);
    if(t>=14.94) {
      line(x+123,321,x+123,257,sky);
      dot(x+123,321-64*pull,sky,8);
      if(fetch===1) dot(x+123,257,gold,8);
    }
    touch('bomi',13.89,14.68,x,321,rose);
    touch('haeon',14.95,15.56,x+123,257,sky);
    touch('haeon',16.23,17.22,x+123,257,mint);
  } else if(t<18.86) {
    const y=t<18.1?325:338;
    plate(480,y,218,106,sky);
    label('PR #7',480,y-16,sky);
    label(t<18.1?'feature → main':'Review tint',480,y+22,'white',21);
    touch('yul',17.33,18.08,589,y+24,sky);
  } else if(t<20.45) {
    const k=ramp(19.36,19.75);
    plate(480,320,208,135,k===1?mint:'#ff6779');
    label(k===1?'RESOLVED':'CONFLICT',480,290,k===1?mint:'#ff7884');
    label('tint.css',480,321,'white',18);
    const grad=c.createLinearGradient(400,0,560,0);
    grad.addColorStop(0,sky); grad.addColorStop(1,rose);
    if(k===1) line(400,353,560,353,grad,16);
    else {
      line(400,353,469+11*k,353,sky,16);
      line(491-11*k,353,560,353,rose,16);
    }
    touch('seol',19,19.96,400,353,mint);
  } else {
    const k=ramp(20.61,21.36);
    plate(480,344,265,120,sky);
    label('MERGE COMMIT',480,315,sky,19);
    for(const [x,color] of [[395,sky],[565,rose]]) {
      dot(x,343,color,9);
      line(x,343,x+(480-x)*k,343+37*k,color,4);
    }
    if(k===1) dot(480,380,gold,13);
  }
  c.restore();
}
