// Render with the same VRMs, cameras, world and face animation as the film.
export function cover(t) {
  const {S}=window.STEM,c=S.ctx;
  c.save();c.scale(S.W/1280,S.H/720);
  const shade=c.createLinearGradient(0,430,0,720);
  shade.addColorStop(0,'#09082600');shade.addColorStop(1,'#07051e');
  c.fillStyle=shade;c.fillRect(0,430,1280,290);
  function text(s,x,y,size,col='#fff'){
    c.font='800 '+size+'px Pretendard'; c.fillStyle=col;c.textAlign='center';
    c.shadowBlur=12;c.shadowColor='#130329';c.fillText(s,x,y);
  }
  function gem(x,y,col){
    c.save();c.shadowBlur=20;c.shadowColor=col;c.translate(x,y);c.rotate(Math.PI/4);
    c.fillStyle=col;c.fillRect(-12,-12,24,24);c.fillStyle='#ffffff88';c.fillRect(-12,-12,9,24);c.restore();
  }
  function line(a,b,color){
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=6;c.stroke();
  }
  const blue='#6cdcff',pink='#ff85b4',gold='#ffdd96';
  if(t>30){
    const a=t<38;
    const mid=[640,532];
    for(const sign of [-1,1]){
      const pos=[640+sign*104,484],col=sign<0?blue:pink;
      line(pos,mid,col);gem(...pos,col);
    }
    gem(...mid,gold);
    text(a?'Git & GitHub':'COMMIT TO YOU',640,641,a?104:101);
    text(a?'S T E M   P O P    /    COMMIT TO YOU':'S T E M   P O P     ×     Git & GitHub',640,689,30,gold);
  } else {
    c.fillStyle='#100c2bed';c.beginPath();c.roundRect(562,50,665,619,32);c.fill();
    text('Git & GitHub',895,143,72);
    for(const [j,name] of ['MERGE','SQUASH','REBASE'].entries()){
      const y=244+j*145;
      text(name,722,y+12,47,[blue,pink,gold][j]);
      const root=[866,y],main=[963,y+30],tip=[1058,y-36],end=[1159,y+30];
      line(root,main,blue);line(root,[961,y-36],pink);line([961,y-36],tip,pink);
      for(const q of [[961,y-36],tip])gem(...q,pink);
      line(main,end,blue);
      if(j===0)line(tip,end,pink);
      if(j===1)text('× 1',1108,y+12,25,gold);
      if(j===2)gem(1058,y+30,gold);
      gem(...root,blue);gem(...main,blue);gem(...end,gold);
    }
  }
  c.restore();
}
