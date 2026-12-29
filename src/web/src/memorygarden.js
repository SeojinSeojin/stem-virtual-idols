import * as T from 'three';
import {collector} from './gcmachine.js';
import {stage} from './gcstage.js';
const V=(...v)=>new T.Vector3(...v);
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
export function garden(sw) {
  let g;

  function add(geo,mat,x,y,z) {
    const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z);return m;
  }
  const metal=new T.MeshStandardMaterial({color:0xd9bd87,metalness:.37,roughness:.26});
  const stone=new T.MeshStandardMaterial({color:0x141518,roughness:.55});
  const pane=new T.MeshPhysicalMaterial({color:0x9aa3ad,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
  const rose=new T.MeshStandardMaterial({color:0xff6a6f,emissive:0x7a0f18,flatShading:true});
  const glassy=new T.MeshStandardMaterial({color:0x8f979f,emissive:0x1c1f22,flatShading:true});
  const ivory=new T.MeshBasicMaterial({color:0xffe6b9});
  const jewel=new T.OctahedronGeometry(1);
  const rod=new T.CylinderGeometry(1,1,1,10);
  const box=new T.BoxGeometry();
  // Cylindrical panoramas keep the horizon continuous through tracking shots.
  function panorama(mode){
    const canvas=document.createElement('canvas');
    canvas.width=6144;canvas.height=1536;
    const ctx=canvas.getContext('2d'), W=canvas.width;
    let seed=183;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const city=mode==='roof'||mode==='archive', dusk=mode==='pier';
    const sky=ctx.createLinearGradient(0,200,0,805);
    const tones=city?['#000000','#050506','#141518']:dusk?['#0a0c10','#5e3517','#ffb552']:['#478ac4','#89c7dc','#ffebd6'];
    tones.forEach((c,i)=>sky.addColorStop([0,.7,1][i],c));
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,1536);
    if(city)for(let i=0;i<1900;i++){
      ctx.fillStyle='rgba(255,243,226,'+rand()+')';ctx.fillRect(rand()*W,rand()*745,1.7,1.7);
    }
    for(let i=0;i<4;i++){
      const x=360+i*1536,y=dusk?742:575;
      ctx.fillStyle=city?'#e6ebff':'#fff5c8';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=65;
      ctx.beginPath();ctx.arc(x,y,city?34:57,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    }
    if(city){
      for(let layer=0;layer<3;layer++){
        for(let x=0;x<W;){
          const w=18+rand()*64,y=525+layer*121+rand()*240;
          ctx.fillStyle=['#1b1c1f','#101113','#08090a'][layer];ctx.fillRect(x,y,w,1200);
          if(rand()<.28)ctx.fillRect(x+w*.52,y-45,2,50);
          for(let a=x+5;a<x+w-6;a+=8)for(let b=y+6;b<1140;b+=11){
            if(rand()<.58)continue;
            ctx.fillStyle=rand()<.62?'#ffd9a0':'#dfe6ee';ctx.globalAlpha=.2+.68*rand();
            ctx.fillRect(a,b,4,5);
          }
          ctx.globalAlpha=1;x+=w+rand()*6;
        }
      }
    }else{
      for(let x=0;x<W;x++){
        ctx.fillStyle=dusk?'#1d1712':'#739ab2';
        ctx.fillRect(x,791-58*Math.pow(.5+.5*Math.sin(x*.011),3)-6*Math.sin(x*.06),1,120);
      }
      const water=ctx.createLinearGradient(0,797,0,1100);
      water.addColorStop(0,dusk?'#d98a35':'#69bbce');water.addColorStop(1,dusk?'#14100c':'#26587b');
      ctx.fillStyle=water;ctx.fillRect(0,797,W,800);
      for(let j=0;j<17500;j++){
        const x=rand()*W,y=rand()*350;
        ctx.fillStyle=Math.abs(x%1536-360)<50+rand()*y?'#fff3bc':'#ffffff55';
        ctx.fillRect(x,797+y,4+rand()*32,rand()*2.4);
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const wall=add(new T.CylinderGeometry(19,19,29.85,160,1,true),new T.MeshBasicMaterial({map,side:T.BackSide,fog:false}),0,1.3,0);
    wall.rotation.y=.56;
  }
  const beam=(m,x,y,z,w,h,d)=>{const a=add(box,m,x,y,z);a.scale.set(w,h,d);return a;};
  const cream=new T.MeshStandardMaterial({color:0xffe1b8});
  const wood=new T.MeshStandardMaterial({color:0x945947});
  const strip=new T.MeshBasicMaterial({color:0xffd39a});
  for(const mode of ['roof','coast','promenade','pier','archive']){
    g=sw.sets[mode]=new T.Group();sw.bloomMap[mode]=1.16;
    panorama(mode);
    const night=mode==='roof'||mode==='archive', dock=mode==='pier';
    beam(night?stone:dock?wood:cream,0,-.063,2,24,.12,10);
    for(let j=-3;j<7;j+=dock?.24:1.25)beam(night?metal:stone,0,0,j,24,.002,.009);
    if(mode==='archive')continue;
    for(const y of [.12,.91])beam(night?strip:metal,0,y,-2.9,24,.025,.03);
    for(let i=-10;i<=10;i++){
      beam(dock?wood:metal,i*1.2,.47,-2.9,.043,.94,.043);
    }
    if(dock){
      for(const sign of [-1,1]){
        beam(wood,sign*2.7,1.75,-2.6,.1,3.5,.1);
        for(let i=0;i<12;i++)add(new T.SphereGeometry(.048,10,8),strip,sign*(i+.5)*.23,2.42+.007*i*i,-2.6);
      }
    }
    if(mode==='roof'){
      for(let i=-5;i<=5;i++)beam(pane,i*1.2+.6,.5,-2.91,1.18,.79,.015);
    }
  }
  // The archive is enclosed by a ribbed brass vault.
  for(let i=-3;i<4;i++){
    add(new T.TorusGeometry(3,.038,8,64,Math.PI),metal,0,.8,i*1.15);
  }
  // Two wings of the archive frame the central aisle.
  const archive=new T.Group();g.add(archive);
  for(const side of [-1,1]){
    for(let row=0;row<5;row++){
      const y=.34+row*.51;
      archive.add(add(box,metal,side*1.48,y,-2.7));
      archive.children.at(-1).scale.set(1.48,.018,.3);
      for(let j=0;j<3;j++){
        const x=side*(.98+.5*j);
        const shell=add(jewel,(j+row)%2?glassy:ivory,x,y+.22,-2.7);
        shell.scale.set(.08,.16,.08);archive.add(shell);
        const frame=add(box,metal,x+.24*side,y+.25,-2.7);
        frame.scale.set(.009,.51,.14);archive.add(frame);
      }
    }
  }
  const props=new T.Group();sw.scene.add(props);
  const gem=add(jewel,rose,0,0,0);
  const band=add(new T.TorusGeometry(.055,.003,8,32),metal,0,0,0);
  const cache=[.0085,.022].map((r,i)=>{const m=add(rod,new T.MeshBasicMaterial({color:0xff3b46,transparent:true,opacity:i?.28:1,depthWrite:false,fog:false}),0,0,0);m.userData.r=r;return m;});
  props.add(gem,band,...cache);
  const links=stage(sw.scene);
  const machine=collector(sw.scene);
  return {post(t,{idols,camera,hide}){
    archive.visible=t>=31.34;
    const hand=(id,side)=>idols[id].b(side+'MiddleProximal').getWorldPosition(V());
    const a=hand('seol','left'), b=hand('bomi','right');
    const solo=t>=31.34 && t<34.76 || t>=35.87;
    const origin=b.clone();
    origin.y+=.085;
    const size=solo?1:0;
    gem.visible=band.visible=size>0;
    gem.position.copy(origin);gem.rotation.y=t*1.8;gem.scale.set(.062,.09,.062).multiplyScalar(size);
    band.position.copy(origin);band.rotation.set(.45,t,.6);band.scale.setScalar(size*1.45);
    // the reference that keeps L alive runs from the cache shelf to the crystal in her hands
    const q=V(-1.5,1.36,-2.6),d=origin.clone().sub(q);
    for(const m of cache){m.visible=solo;m.position.copy(origin).lerp(q,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());m.scale.set(m.userData.r,d.length(),m.userData.r);}
    const shot=sw.sb.shots.find(s=>t>=s.t0&&t<s.t1)||sw.sb.shots.at(-1);
    const portrait=camera.aspect<1, act=links.update(t,shot,{idols,portrait,hide,mouth:machine.mouthAt(t,shot,portrait)});
    machine.update(t,shot,{portrait,hide,act,carried:solo?origin:null});

  }};
}
