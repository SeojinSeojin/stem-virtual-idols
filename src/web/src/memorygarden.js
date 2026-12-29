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
  const props=new T.Group();sw.scene.add(props);
  const gem=add(jewel,rose,0,0,0);
  const band=add(new T.TorusGeometry(.055,.003,8,32),metal,0,0,0);
  const thread=add(rod,new T.MeshBasicMaterial({color:0xffca94,transparent:true}),0,0,0);
  props.add(gem,band,thread);
  const up=V(0,1,0);
  return {post(t,{idols,camera}){
    archive.visible=t>=31.34;
    const hand=(id,side)=>idols[id].b(side+'MiddleProximal').getWorldPosition(V());
    const a=hand('seol','left'), b=hand('bomi','right');
    const solo=t>=31.34 && t<32.49 || t>=35.87;
    const give=t>=6 && t<7.95;
    const origin=b.clone().lerp(a,give?ease(t,7.31,7.59):0);
    origin.y+=.064;
    const size=give?ease(t,6,6.23):solo?1:0;
    gem.visible=band.visible=size>0;
    gem.position.copy(origin);gem.rotation.y=t*1.8;gem.scale.set(.043,.06,.043).multiplyScalar(size);
    band.position.copy(origin);band.rotation.set(.45,t,.6);band.scale.setScalar(size);
    const end=solo?new T.Vector3(-1.5,1.36,-2.7):a;
    const start=solo?origin:b;
    thread.visible=t<2.8 || solo;
    thread.material.color.set(solo?0xff89ac:0xffdfae);
    thread.position.lerpVectors(start,end,.5);
    thread.quaternion.setFromUnitVectors(up,end.clone().sub(start).normalize());
    thread.scale.set(.0035,start.distanceTo(end),.0035);
    thread.material.opacity=solo?.86:1-ease(t,2.25,2.75);
    moon.material.color.set(0xeae1ff);
  }};
}
