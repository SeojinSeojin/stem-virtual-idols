import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Diagnostics omit the scenery. Both passes must frame the same desk coordinates.
function stationPosition(i){
  return new T.Vector3(i*2,[1.158,1.036,1.017,1.144][i],[.042,-.012,-.019,.04][i]);
}
function studio(S) {
  const groups={}, materials=new Map();
  const group=(name,parent=S.scene)=>{
    const g=new T.Group(); parent.add(g); groups[name]=g; return g;
  };
  const mesh=(g,geo,x,y,z,color)=>{
    if(!materials.has(color)) materials.set(color,typeof color==='string'?
      new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,metalness:.32,roughness:.32}));
    const m=new T.Mesh(geo,materials.get(color)); m.position.set(x,y,z); g.add(m); return m;
  };
  const box=(g,x,y,z,w,h,d,c,r=0)=>mesh(g,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),x,y,z,c);
  function panel(g,x,y,z,w,h,paint){
    const a=document.createElement('canvas');a.width=1024;a.height=512;
    paint(a.getContext('2d'));
    const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
    m.position.set(x,y,z);g.add(m);return m;
  }
  const sky=group('sky'),dev=group('studio'),pr=group('lounge'),stage=group('stage');
  // Stable window lights with three depth layers.
  const skyline=panel(sky,0,2,-5,22,9,c=>{
    const grad=c.createLinearGradient(0,0,0,440);
    grad.addColorStop(0,'#010101');grad.addColorStop(.55,'#030303');grad.addColorStop(1,'#191817');
    c.fillStyle=grad;c.fillRect(0,0,1024,512);
    let seed=31; const rand=()=>((seed=48271*seed%2147483647)/2147483647);
    for(let layer=0;layer<3;layer++) for(let x=0;x<1024;){
      const w=12+~~(rand()*37),y=130+layer*61+rand()*150;
      c.fillStyle=[['#474846','#464039','#41454a'],['#343536','#362d23','#283034'],['#14171a','#201e1b','#101012']][layer][~~(3*rand())];c.fillRect(x,y,w,512);
      c.fillStyle=['#f2cb91','#c5c6c0','#ba956b','#ffe9cb'][~~(4*rand())];c.fillRect(x,y,w,1);
      for(let v=y+4;v<512;v+=6)for(let u=x+2;u<x+w-3;u+=5)if(rand()>.68)c.fillRect(u,v,2,2);
      x+=w+rand()*6;
    }
  });
  skyline.material.fog=false;
  for(let i=-6;i<=6;i++){
    box(sky,i*1.24,2,-3.5,.056,6,.1,0x191919);
    box(sky,i*1.24+.035,2,-3.43,.009,6,.01,'#928775');
  }
  box(sky,0,-.04,0,15,.075,10,'#131414');
  const seat=(g,x,z)=>{
    box(g,x,.48,z,.5,.115,.44,0x33302b,.05);
    box(g,x,.78,z-.2,.5,.66,.11,0x282726,.05);
    mesh(g,new T.CylinderGeometry(.032,.05,.44),x,.22,z,0x665f7c);
    box(g,x,.05,z,.45,.04,.38,0x262646,.02);
  };
  function monitor(g,x,y,z,i) {
    box(g,x,y,z,.032,.47,.04,0x636380);
    box(g,x,y+.19,z,.79,.45,.046,0x201835,.02);
    panel(g,x,y+.19,z+.025,.75,.40,c=>{
      c.fillStyle='#080f29';c.fillRect(0,0,1024,512);
      c.fillStyle=['#f79aca','#88bcff','#feb5ab','#acacff'][i];c.fillRect(0,0,1024,7);
      c.font='600 37px monospace';
      ['●  stage / lights.js','', '  const tint = "rose";','  const fade = "fast";','  export { tint, fade };','','  $ git status','  On branch feature'].forEach((s,j)=>{
        if(j===6)c.fillStyle='#90f6ff';c.fillText(s,40,65+j*55);
      });
    });
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.09;
    box(dev,x,.86,-1.32,1.03,.065,.58,0x2e324a,.019);
    box(dev,x,.86,-1.025,1.01,.009,.01,'#d9c59a');
    for(const j of [-1,1])box(dev,x+.4*j,.42,-1.4,.04,.84,.33,0x383454);
    monitor(dev,x,1.14,-1.48,i);seat(dev,x+.15,-1.99);
    box(dev,x,.91,-1.16,.47,.025,.135,0x141428);
    for(let j=-7;j<=7;j++)box(dev,x+j*.028,.926,-1.16,.023,.008,.104,'#696a6c');
  }
  box(pr,0,.55,-1.87,4.6,.44,.88,0x48392e,.13);
  box(pr,0,1,-2.18,4.6,.88,.28,0x56463a,.12);
  for(const x of [-1.5,1.5]){
    for(let j=-7;j<=7;j++)box(pr,x+j*.053,1.6,-1.96,.024,3.4,.04,0x895046);
    mesh(pr,new T.SphereGeometry(.15,20,12),x,1.89,-1.1,'#ffceb0');
    box(pr,x,2.55,-1.1,.009,1.4,.009,'#ffd997');
  }
  // A single in-world display. Cache the two posted review comments as seekable states.
  const review=group('review',pr);
  const portrait=S.H>S.W;
  review.position.set(0,portrait?1.68:1.55,-.435);
  review.scale.setScalar(portrait?1.04:1);
  box(review,0,0,-.03,1.24,.64,.053,0x242629,.022);
  box(review,0,-.323,-.025,1.17,.004,.015,'#bca87b');
  for(let step=0;step<4;step++){
    const page=group('reviewPage'+step,review);
    panel(page,0,0,0,1.20,.60,c=>{
      const text=(s,x,y,size,color)=>{
        c.fillStyle=color;c.font='700 '+size+'px Pretendard, sans-serif';c.fillText(s,x,y);
      };
      c.fillStyle='#101820';c.fillRect(0,0,1024,512);
      text('PR #7',35,66,47,'#ffda91');
      text('feature  →  main',235,66,44,'#f3f7ff');
      text('REVIEW',785,66,40,'#86dfff');
      for(const [i,[code,reply]] of [['tint = "rose"','로즈로 가자'],['fade = "fast"','속도 확인해 줘']].entries()){
        const y=100+i*198,on=i===Number(step>=2);
        c.fillStyle=on?'#1a4546':'#202932';c.fillRect(24,y,976,84);
        text('+  '+code,50,y+59,52,on?'#a4ffe0':'#d4dce4');
        if(step>=1+2*i){
          text('↳  YUL',72,y+151,46,'#ffcf79');
          text(reply,296,y+151,49,'#fffbf6');
        }
      }
    });
  }
  mesh(pr,new T.CylinderGeometry(.8,.8,.08,48),0,.89,.93,0x3c263b);
  const plinth=group('plinth');
  box(plinth,-.42,.09,0,.84,.18,.68,0x312542);
  box(plinth,-.42,.155,.344,.84,.009,.01,'#efa5da');

  const desk=group('desk');
  box(desk,0,-.064,.56,1.28,.074,.56,0x242240,.023);
  box(desk,0,-.06,.842,1.22,.006,.01,'#7cefff');
  box(desk,.172,-.019,.41,.364,.025,.215,0x12142c,.01);
  for(let row=-2;row<=2;row++)for(let col=0;col<11;col++)
    box(desk,.012+col*.032,-.008,.405+row*.036,.029,.016,.031,row===-2?0x724e90:0x5f637d,.003);
  // One continuous pearl shell over a recessed graphite base. Dimensions in metres.
  const mouse=group('mouse',desk);
  mouse.position.set(-.101,-.014,.307);
  box(desk,-.11,-.026,.39,.19,.004,.226,0x22232a,.002);
  const base=mesh(desk,new T.CylinderGeometry(1,.94,.012,64),-.101,-.018,.369,0x17181e);
  base.scale.set(.038,1,.064);
  const shell=new T.SphereGeometry(1,64,40);
  const pos=shell.attributes.position;
  const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),.68);
  for(let i=0;i<pos.count;i++){
    const z=curve(pos.getZ(i)), y=pos.getY(i);
    pos.setXYZ(i,.038*curve(pos.getX(i))*(1-.065*z),
      (y>0?.036*(1-.19*z):.005)*curve(y),.062+.064*z);
  }
  shell.computeVertexNormals();
  mesh(mouse,shell,0,0,0,0xd7d6ce);
  // Follow the crown, so the seam stays flush across the curved nose.
  const seam=[];
  for(let i=0;i<=40;i++){
    const z=.15+.85*i/40;
    seam.push(new T.Vector3(0,.036*(1-.19*z)*curve(Math.sqrt(Math.max(0,1-z**(2/.68)))),.062+.064*z));
  }
  mesh(mouse,new T.TubeGeometry(new T.CatmullRomCurve3(seam),48,.00065,6,false),0,0,0,0x303038);
  const wheel=mesh(mouse,new T.CylinderGeometry(.009,.009,.006,32),0,.024,.101,0x272830);
  wheel.rotation.z=Math.PI/2;
  for(const x of [-.0031,.0031])
    mesh(mouse,new T.CylinderGeometry(.008,.008,.0004,32),x,.024,.101,0x999893).rotation.z=Math.PI/2;
  // Worktree tiles share furniture geometry but keep their own world-space marks.
  const offices=group('offices');
  for(let i=0;i<4;i++){
    const station=group('station'+i,offices);
    station.position.copy(stationPosition(i));
    const wall=panel(station,i%2?-1:1,.58,0,5,3,c=>{
      c.drawImage(skyline.material.map.image,0,0,1024,512);
    });
    wall.rotation.y=i%2?Math.PI/2:-Math.PI/2;
    const accent=['#e5ba76','#81cdff','#f7a8b7','#fce3bd'][i];
    box(station,0,-.061,.54,1.21,.069,.57,0x302d32,.015);
    box(station,0,-.013,.41,.444,.021,.193,0x191a22,.006);
    for(let row=-2;row<=2;row++)for(let col=-6;col<=6;col++)
      box(station,col*.032,-.004,.405+row*.036,.029,.016,.031,row===-2?0x736d65:0x555960,.003);
    box(station,0,.126,.715,.039,.31,.04,0x41434a);
    const bezel=group('bezel'+i,station);
    bezel.position.set(0,.31,.715);
    bezel.rotation.y=i%2?-.45:.45;
    box(bezel,0,0,0,.57,.335,.033,0x282932,.013);
    const screen=panel(bezel,0,0,-.020,.538,.31,c=>{
      c.fillStyle='#0d1319';c.fillRect(0,0,1024,512);
      c.fillStyle=accent;c.font='bold 53px monospace';
      const ref=Object.values(S.git.worktrees)[[0,1,3,2][i]];
      ['> '+ref,'  lights.js','  tint: "rose",','  fade: "fast"','✓ saved'].forEach((line,k)=>c.fillText(line,32,75+90*k));
    });
    screen.rotation.y=Math.PI;
    const cursor=group('cursor'+i,bezel);
    box(cursor,0,0,-.022,.013,.027,.002,accent);
  }
  const shared=group('shared');
  box(shared,0,1.085,.74,.73,.44,.035,0x202021,.015);
  box(shared,0,1.305,.74,.70,.004,.036,'#e9ce9f');
  box(shared,0,.82,.76,.064,.2,.04,0x555555);
  const tabletop=group('tables');
  for(let i=0;i<4;i++){
    const clone=desk.clone();clone.position.set((i-1.5)*1.07,.975,.08);tabletop.add(clone);
  }
  const rail=(g,a,b,c)=>{
    const v=new T.Vector3(...a),w=new T.Vector3(...b),mid=v.clone().lerp(w,.5);
    const obj=mesh(g,new T.CylinderGeometry(.014,.014,v.distanceTo(w),8),...mid.toArray(),c);
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),w.sub(v).normalize());
  };
  mesh(stage,new T.CylinderGeometry(3.5,3.52,.08,72),0,-.04,0,'#241941');
  for(const s of [-1,1]){
    const color=s>0?'#ff97c6':'#71dfff';
    for(const z of [0,-1,-2])rail(stage,[s*2.5,.03,z+1],[s*2.5,.03,z],color);
    for(const n of [0,1,2]){
      const o=mesh(stage,new T.TorusGeometry(1.86+n*.38,.012,6,80),0,1,-1.3-n*.4,color);
      o.scale.y=1.12; o.position.x=s*.46;
    }
  }
  const graph=group('graph',stage);
  const points={A:[-2,1.25,-1],B:[-1.45,1.95,-1],C:[-.72,1.95,-1],E:[0,1.95,-1],D:[-.25,1.25,-1],M:[1.19,1.25,-1],R:[1.94,1.25,-1]};
  for(const [key,v] of Object.entries(points)){
    const tint='BCE'.includes(key)?'#ff9bd1':'#8bdfff';
    const node=group(key,graph);
    for(const [pk,pv] of Object.entries(points))if(S.git.parents[S.git.ids[key]].includes(S.git.ids[pk]))rail(node,pv,v,tint);
    const gem=mesh(node,new T.OctahedronGeometry(.122),...v,tint);
    gem.scale.y=1.25;
  }
  // Batch stationary geometry by material. Keys and individual ref groups keep separate transforms.
  for(const g of [sky,dev,pr,stage,desk,...offices.children,...tabletop.children]){
    const buckets=new Map();
    for(const o of [...g.children])if(o.isMesh&&!o.material.map){
      o.updateMatrix();const list=buckets.get(o.material)||[];
      list.push((o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix));
      buckets.set(o.material,list);g.remove(o);
    }
    for(const [mat,geos] of buckets)g.add(new T.Mesh(mergeGeometries(geos),mat));
  }
  return groups;
}
export function gitSet(S,shot,t) {
  const port=S.H>S.W;
  for(const [id,m] of Object.entries(S.idols)){
    m.root.visible=shot.members.includes(id);
    if(!m.gitCloth){
      m.gitCloth=new Map();
      m.vrm.scene.traverse(o=>{if(o.isMesh)for(const mat of [o.material].flat())
        if(mat.color && /Onepice|Tops_01_CLOTH/.test(mat.name)) m.gitCloth.set(mat,mat.color.clone());});
    }
    const dye=shot.room==="stage"?({seol:0x627fca,bomi:0xb76589,yul:0xa48caa,haeon:0xaf98c5})[id]:0xffffff;
    for(const [mat,base] of m.gitCloth)mat.color.copy(base).multiply(new T.Color(dye));
  }
  if(S.cfg.debugShorts)return;
  const g=S.gitRoom ||=studio(S);
  for(const room of ['stage','lounge','studio'])g[room].visible=room===shot.room;
  g.plinth.visible=shot.members.length===2 && shot.members.includes('yul')!==shot.members.includes('haeon') && shot.kind!=='split';
  g.review.visible=shot.kind==='review';
  if(g.review.visible){
    const step=t<17.61?0:t<17.91?1:t<18.12?2:3;
    for(let i=0;i<4;i++)g['reviewPage'+i].visible=i===step;
  }
  g.shared.visible=shot.git===18;
  g.offices.visible=shot.git===19 && shot.kind==='split';
  if(g.offices.visible)g.studio.visible=false;
  g.tables.visible=shot.kind==='room';
  g.desk.visible=shot.typing;
  if(shot.typing){
    const id=shot.members[0];
    g.desk.position.y={seol:1.036,bomi:1.017,yul:1.158}[id];
    g.desk.position.z={seol:-.012,bomi:-.019,yul:.042}[id];
    g.desk.position.x=id==='yul'?-.005:.023;
    const press=S.idols[id].choreo.segs.find(s=>s.move==='gitType').press;
    g.mouse.rotation.x=.018*Math.max(...press.map(a=>Math.exp(-(((a-t)/.074)**2))));
  }
  for(const k of ['A','B','C','D','E','M','R'])g[k].visible=S.gitFrame.active.includes(k);
  g.stage.visible=shot.room==="stage" && shot.git!==13;
  g.graph.visible=S.gitFrame.variant==='merge' && !(shot.git===21 && shot.kind==='pair');
  if(port && shot.kind==='group')g.graph.position.y=.24;
  else g.graph.position.y=0;
}
export function gitSplit(S,shot,t,draw) {
  const {W,H}=S, port=H>W, count=shot.members.length;
  const canvas=S.tileCanvas ||=document.createElement('canvas');
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  const c=canvas.getContext('2d');c.fillStyle='#0d0a22';c.fillRect(0,0,W,H);
  const cols=count===2&&port?1:2,rows=count/cols;
  for(const [i,id] of shot.members.entries()){
    const m=S.idols[id],a=m.b('head').getWorldPosition(new T.Vector3());
    const w=W/cols,h=(count===4?(port?.71:.79):1)*H/rows;
    if(shot.git===19){
      for(const [j,key] of shot.members.entries()){
        S.idols[key].root.visible=i===j;
        if(S.gitRoom)S.gitRoom['station'+j].visible=i===j;
      }
      const tick=(Math.floor((t-shot.t0)*(13+i))+i*7)%28;
      if(S.gitRoom)S.gitRoom['cursor'+i].position.set(.12-.013*(tick%14),tick<14?.016:-.037,0);
      const sign=i%2?1:-1;
      // Cascade into four close angles. Stay in front of the monitor plane.
      const dt=t-shot.t0;
      const punch=dt-.61-i*.18;
      const focus=stationPosition(i).add(new T.Vector3(0,i<2?.23:.33,.20));
      if(punch<0){
        S.camera.position.copy(focus).add(new T.Vector3(sign*(port?1.21:1.24),.40,.65));
        S.camera.fov=port?46:44;
      }else{
        focus.copy(a);
        focus.y+=i<2?.001:.061;
        const push=Math.min(1,punch/1.1);
        S.camera.position.copy(focus).add(new T.Vector3(sign*(.35-.13*push),i<2?.089:.045,.608-.057*push));
        S.camera.fov=port?45:34;
      }
      S.camera.lookAt(focus);
    }else{
      a.y+=.04;
      S.camera.position.copy(a).add(new T.Vector3((i%2?.12:-.12),.04,.82+.04*Math.cos(t*3+i)));
      a.y-=port?.038:.018;
      S.camera.lookAt(a);S.camera.fov=port?42:36;
    }
    S.camera.aspect=w/h;
    S.camera.updateProjectionMatrix();draw();
    c.drawImage(S.renderer.domElement,(i%cols)*w+2,Math.floor(i/cols)*h+2,w-4,h-4);
  }
  if(shot.git===19)for(const key of shot.members)S.idols[key].root.visible=true;
  S.tiles=canvas;
}
