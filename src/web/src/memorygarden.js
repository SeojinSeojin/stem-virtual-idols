import * as T from 'three';
const V=(...v)=>new T.Vector3(...v);
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
export function garden(sw) {
  const g=sw.sets.conservatory=new T.Group();
  sw.bloomMap.conservatory=1.14;
  function add(geo,mat,x,y,z) {
    const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z);return m;
  }
  const metal=new T.MeshStandardMaterial({color:0xd9bd87,metalness:.37,roughness:.26});
  const stone=new T.MeshStandardMaterial({color:0x665269,roughness:.17});
  const pane=new T.MeshPhysicalMaterial({color:0x9789ba,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
  const rose=new T.MeshStandardMaterial({color:0xffb4bc,emissive:0x6e243d,flatShading:true});
  const ivory=new T.MeshBasicMaterial({color:0xffe6b9});
  const jewel=new T.OctahedronGeometry(1);
  const rod=new T.CylinderGeometry(1,1,1,10);
  const box=new T.BoxGeometry();
  add(box,stone,0,-.062,-6).scale.set(30,.12,34);
  const moon=add(new T.SphereGeometry(2,48,24),ivory,-1,4,-21);
  const arch=new T.TorusGeometry(2.45,.034,8,72,Math.PI);
  for(let i=0;i<11;i++){
    const z=4-i*2;
    add(arch,metal,0,2.6,z);
    add(box,metal,0,.001,z).scale.set(5,.002,.014);
    for(const s of [-1,1]){
      const x=s*2.45;
      add(rod,stone,x,1.3,z).scale.set(.085,2.6,.085);
      for(const y of [.14,2.48,2.59]) add(rod,metal,x,y,z).scale.set(.12,.065,.12);
      add(box,pane,x,1.35,z-1).scale.set(.015,2.7,2);
      add(box,metal,x,.82,z-1).scale.set(.04,.035,2);
      add(box,metal,x*.84,.001,z-1).scale.set(.015,.002,2);
      const h=1.52+.84*Math.sin(i*7+s);
      add(rod,metal,s*1.74,h/2+2,z).scale.set(.006,4-h,.006);
      add(jewel,ivory,s*1.74,h,z).scale.set(.055,.18,.055);
      for(let j=0;j<14;j++){
        const a=j*1.62+i;
        add(jewel,j%3?rose:metal,x+.16*Math.cos(a),j*.145,.15*Math.sin(a)+z)
          .scale.set(.085,.06,.075);
      }
    }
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
        const shell=add(jewel,(j+row)%2?rose:ivory,x,y+.22,-2.7);
        shell.scale.set(.08,.16,.08);archive.add(shell);
        const frame=add(box,metal,x+.24*side,y+.25,-2.7);
        frame.scale.set(.009,.51,.14);archive.add(frame);
      }
    }
    for(let n=0;n<7;n++){
      const pts=Array.from({length:36},(_,j)=>V(side*2.45+.16*Math.cos(j*.66),j*.064,.15*Math.sin(j*.66)-n*2));
      add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),60,.018,5),stone,0,0,0);
      for(let j=2;j<35;j+=3){
        const q=pts[j];
        for(let k=0;k<5;k++){
          const angle=k*Math.PI*.4;
          const petal=add(jewel,rose,q.x+.057*Math.cos(angle),q.y+.057*Math.sin(angle),q.z+.04);
          petal.scale.set(.071,.038,.043);petal.rotation.z=angle;
        }
      }
    }
  }
  const gem=add(jewel,rose,0,0,0);
  const band=add(new T.TorusGeometry(.055,.003,8,32),metal,0,0,0);
  const thread=add(rod,new T.MeshBasicMaterial({color:0xffca94,transparent:true}),0,0,0);
  const up=V(0,1,0);
  return {post(t,{idols,camera}){
    archive.visible=!!sw.sb.shots.find(s=>t>=s.t0&&t<s.t1)?.graph;
    const hand=(id,side)=>idols[id].b(side+'MiddleProximal').getWorldPosition(V());
    const facing=t>=19.92&&t<21.52;
    const a=hand('seol',facing?'right':'left'), b=hand('bomi',facing?'left':'right');
    const solo=t>=31.34&&t<34.6||t>=36.26;
    const give=t>=8.66&&t<10.36;
    const origin=give?a.clone().lerp(b,ease(t,9.12,9.64)):b.clone();
    origin.y+=.071;
    const size=give?ease(t,8.66,9)*(1-ease(t,9.94,10.36)):
      solo?1-ease(t,37.65,37.92):ease(t,6,6.43)*(1-ease(t,7.41,7.46));
    gem.visible=band.visible=size>0;
    gem.position.copy(origin);gem.rotation.y=t*1.8;gem.scale.set(.047,.068,.047).multiplyScalar(size);
    band.position.copy(origin);band.rotation.set(.45,t,.6);band.scale.setScalar(size);
    camera.updateMatrixWorld();
    sw.memoryOrigin=origin.clone().project(camera);
    const end=solo?origin.clone().add(V(-.8,.1,0)):a;
    thread.visible=t<2.8||give||solo&&t<37.92||t>=19.92&&t<21.52;
    thread.position.lerpVectors(b,end,.5);
    thread.quaternion.setFromUnitVectors(up,end.clone().sub(b).normalize());
    thread.scale.set(.005,b.distanceTo(end),.005);
    thread.material.opacity=t<3?1-ease(t,2.42,2.8):1-ease(t,37.6,37.92);
    moon.material.color.set(0xffe6fe).lerp(new T.Color(0xffd39e),ease(t,36,38.7));
  }};
}
