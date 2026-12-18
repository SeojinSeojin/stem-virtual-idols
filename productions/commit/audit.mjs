// Passed to the existing Puppeteer driver. Evaluate the posed skeleton at every frame.
export async function audit({start,end}) {
 const {STEM}=window,{S}=STEM, rows=[];
 const at=(m,k)=>m.b(k).getWorldPosition(m.root.position.clone());
 for(let f=start;f<end;f++){
   const t=f/30;
   await STEM.frame(t,{warm:true});
   const shot=S.camShot, cast=shot.members.map(k=>S.idols[k]);
   const row={f,kind:shot.kind,git:shot.git};
   if(cast.length===2 && shot.kind!=='split'){
     const [a,b]=cast;
     row.head=at(a,'head').distanceTo(at(b,'head'));
     row.hands=at(a,'leftIndexDistal').distanceTo(at(b,'rightIndexDistal'));
     row.chest=at(a,'chest').distanceTo(at(b,'chest'));
     if(shot.git===21 && shot.members.includes('haeon')){
       row.shoulderGap=at(b,'rightHand').distanceTo(at(a,'rightUpperArm'));
       row.elbowToHead=at(b,'rightLowerArm').distanceTo(at(a,'head'));
     }
   }
   if(shot.typing){
     row.index=at(cast[0],'rightIndexDistal').sub(S.gitRoom.desk.position).toArray();
     row.leftKeys=['leftIndexDistal','leftMiddleDistal','leftLittleDistal'].map(k=>at(cast[0],k).sub(S.gitRoom.desk.position).toArray());
   }
   row.poses=cast.map(m=>['head','leftHand','rightHand','leftFoot','rightFoot'].map(k=>at(m,k).toArray().map(n=>+n.toFixed(4))));
   rows.push(row);
 }
 return {rows,qa:STEM.qa()};
}
