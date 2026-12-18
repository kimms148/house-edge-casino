/* ---------------- 3D 경주 화면 (경마 · 달팽이) ----------------
   경주 결과와 위치 계산은 기존 엔진(startRace · 함께 경주)이 그대로 한다.
   여기서는 매 프레임 받은 위치(0~1)를 3D 장면에 그리기만 한다.
   three.js 는 경주 화면을 처음 열 때 /vendor 에서 불러오고, 실패하면 기존 2D 화면을 쓴다. */
const R3D=(()=>{
  let T=null,loading=null,renderer=null,camera=null,running=false,cur=null,clock=null;
  const scenes={};
  const on=()=>LS.get('he.no3d',false)!==true;
  const glOK=(()=>{try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'));}catch(e){return false;}})();
  function load(){if(!loading)loading=import('/vendor/three.module.min.js').then(m=>{T=m;return m;}).catch(e=>{loading=null;throw e;});return loading;}
  const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;

  /* 도우미 */
  function canvasTex(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat[0],repeat[1]);}return t;}
  function noiseFill(g,w,h,base,amt,n){g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=(Math.random()-.5)*amt;g.fillStyle=v>0?`rgba(255,255,255,${v})`:`rgba(0,0,0,${-v})`;g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);}}
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
  function label(no,name,color,mine){const t=canvasTex(320,96,(g,w,h)=>{g.fillStyle=mine?'rgba(90,64,16,.92)':'rgba(10,11,12,.8)';rr(g,4,18,w-8,60,28);g.fill();if(mine){g.strokeStyle='#ffd36b';g.lineWidth=4;g.stroke();}
      g.fillStyle=color;g.beginPath();g.arc(48,48,26,0,7);g.fill();g.fillStyle='#111';g.font='700 30px DM Mono,Consolas,monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(no,48,50);
      g.fillStyle='#fff';g.font='700 27px "IBM Plex Sans KR",Malgun Gothic,sans-serif';g.textAlign='left';let s=name;while(g.measureText(s).width>210&&s.length>1)s=s.slice(0,-1);g.fillText(s!==name?s+'…':s,84,50);});
    const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.renderOrder=10;return s;}
  const std=(color,o={})=>new T.MeshStandardMaterial(Object.assign({color,roughness:.65,metalness:0},o));
  function mesh(geo,mat,x=0,y=0,z=0,parent){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;if(parent)parent.add(m);return m;}
  const checker=()=>canvasTex(16,128,(g,w,h)=>{for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){g.fillStyle=((x+y)/8)%2?'#111':'#fff';g.fillRect(x,y,8,8);}});

  /* ===== 경마장 ===== */
  const S=64,R=30,P=2*S+2*Math.PI*R,FIN=S*.72,HD=P/2; // 반 바퀴: 뒤 직선 → 마지막 곡선 → 홈 직선 결승
  function trackPos(s,off){s=((s%P)+P)%P;const r=R+off;
    if(s<S)return{x:-S/2+s,z:r,hx:1,hz:0};
    if(s<S+Math.PI*R){const a=(s-S)/R;return{x:S/2+r*Math.sin(a),z:r*Math.cos(a),hx:Math.cos(a),hz:-Math.sin(a)};}
    if(s<2*S+Math.PI*R){const q=s-S-Math.PI*R;return{x:S/2-q,z:-r,hx:-1,hz:0};}
    const a=(s-2*S-Math.PI*R)/R;return{x:-S/2-r*Math.sin(a),z:-r*Math.cos(a),hx:-Math.cos(a),hz:Math.sin(a)};}
  function horseWorld(){const sc=new T.Scene(),W={scene:sc,crowd:null,base:[]};
    sc.background=new T.Color('#9cc7e8');sc.fog=new T.Fog('#b9d6ea',120,420);
    sc.add(new T.HemisphereLight('#dbeeff','#4d6b35',.9));
    const sun=new T.DirectionalLight('#fff3dc',2.4);sun.position.set(-60,90,50);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-110,right:110,top:80,bottom:-80,far:300});sun.shadow.bias=-.0005;sc.add(sun);
    sc.add(new T.Mesh(new T.SphereGeometry(600,24,12),new T.MeshBasicMaterial({side:T.BackSide,fog:false,map:canvasTex(8,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#3f7fc0');gr.addColorStop(.45,'#9cc7e8');gr.addColorStop(.52,'#dfeaf0');gr.addColorStop(1,'#dfeaf0');g.fillStyle=gr;g.fillRect(0,0,w,h);})})));
    const ground=mesh(new T.PlaneGeometry(900,900),std('#fff',{map:canvasTex(256,256,(g,w,h)=>noiseFill(g,w,h,'#4f8a3a',.12,3000),[40,40]),roughness:.95}));ground.rotation.x=-Math.PI/2;ground.castShadow=false;sc.add(ground);
    const ring=(p,r,rev)=>{const pts=[];for(let i=0;i<=120;i++){const q=trackPos(i/120*P,r-R);pts.push(new T.Vector2(q.x,-q.z));}if(rev)pts.reverse();p.setFromPoints(pts);};
    const RI=R-1.6,RO=R+11,shape=new T.Shape(),hole=new T.Path();ring(shape,RO);ring(hole,RI,true);shape.holes.push(hole);
    const tg=new T.ShapeGeometry(shape,60);tg.rotateX(-Math.PI/2);const uv=tg.attributes.uv,pos=tg.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/14,pos.getZ(i)/14);
    const dirt=canvasTex(256,256,(g,w,h)=>{noiseFill(g,w,h,'#a87b4f',.22,6000);for(let i=0;i<30;i++){g.strokeStyle='rgba(80,50,25,.12)';g.beginPath();const y=Math.random()*h;g.moveTo(0,y);g.lineTo(w,y+rnd(-4,4));g.stroke();}});dirt.wrapS=dirt.wrapT=T.RepeatWrapping;
    const track=mesh(tg,std('#fff',{map:dirt,roughness:1}));track.position.y=.02;track.castShadow=false;sc.add(track);
    const railMat=std('#f4f1ea',{roughness:.4});
    for(const off of [RI-R-.2,RO-R+.2]){const pts=[];for(let i=0;i<=200;i++){const q=trackPos(i/200*P,off);pts.push(new T.Vector3(q.x,1.05,q.z));}
      sc.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),400,.09,6,true),railMat));
      const inst=new T.InstancedMesh(new T.CylinderGeometry(.06,.06,1.05,6),railMat,100),m4=new T.Matrix4();for(let i=0;i<100;i++){const q=trackPos(i/100*P,off);m4.makeTranslation(q.x,.52,q.z);inst.setMatrixAt(i,m4);}inst.castShadow=true;sc.add(inst);}
    const inner=new T.Shape();ring(inner,RI-.3);const ig=new T.ShapeGeometry(inner,40);ig.rotateX(-Math.PI/2);const igu=ig.attributes.uv,igp=ig.attributes.position;for(let i=0;i<igu.count;i++)igu.setXY(i,igp.getX(i)/12,igp.getZ(i)/12);
    const stripe=canvasTex(256,256,(g,w,h)=>{noiseFill(g,w,h,'#5c9a45',.1,2000);for(let i=1;i<8;i+=2){g.fillStyle='rgba(255,255,255,.07)';g.fillRect(i*w/8,0,w/8,h);}});stripe.wrapS=stripe.wrapT=T.RepeatWrapping;
    const inf=mesh(ig,std('#fff',{map:stripe,roughness:.95}));inf.position.y=.03;inf.castShadow=false;sc.add(inf);
    const pond=mesh(new T.CircleGeometry(9,40),std('#3d79a8',{roughness:.15,metalness:.2}));pond.rotation.x=-Math.PI/2;pond.position.set(-8,.05,-2);pond.scale.set(1.6,1,1);sc.add(pond);
    const trunk=std('#5b3d24'),leaf=std('#3f7a34',{roughness:.9}),leaf2=std('#2f6a2c',{roughness:.9});
    for(let i=0;i<60;i++){const a=Math.random()*Math.PI*2,d=rnd(110,190),x=Math.cos(a)*d*1.5,z=Math.sin(a)*d;if(z>R+8&&Math.abs(x)<60)continue;const h=rnd(5,9);
      mesh(new T.CylinderGeometry(.35,.5,h*.45,6),trunk,x,h*.22,z,sc);mesh(new T.ConeGeometry(h*.38,h*.85,8),i%2?leaf:leaf2,x,h*.8,z,sc);}
    const stand=new T.Group();sc.add(stand);const sz=R+15,conc=std('#c9c2b5',{roughness:.85});
    for(let k=0;k<9;k++)mesh(new T.BoxGeometry(70,1,2.2),conc,0,.5+k,sz+k*2.1,stand);
    mesh(new T.BoxGeometry(72,12,1),std('#8f877a'),0,6,sz+19.5,stand);mesh(new T.BoxGeometry(74,.5,22),std('#2d3a4a',{roughness:.5}),0,13.4,sz+9,stand).rotation.x=-.06;
    for(let x=-34;x<=34;x+=17)mesh(new T.CylinderGeometry(.3,.3,13,8),std('#e6e1d8'),x,6.6,sz+1,stand);
    const ppl=new T.InstancedMesh(new T.BoxGeometry(.55,.9,.4),std('#fff',{roughness:.8}),700),pm=new T.Matrix4(),col=new T.Color();let n=0;
    const tints=['#e15b4f','#f2c14e','#4f7fd9','#ffffff','#2f2f2f','#7fd07a','#e88fd0','#f39a3b'];
    for(let k=0;k<9;k++)for(let x=-34;x<34;x+=.8){if(Math.random()<.3||n>=700)continue;pm.makeTranslation(x+rnd(-.15,.15),1.45+k,sz+k*2.1);ppl.setMatrixAt(n,pm);ppl.setColorAt(n,col.set(tints[Math.floor(Math.random()*tints.length)]));W.base.push(new T.Vector3(x,1.45+k,sz+k*2.1));n++;}
    ppl.count=n;stand.add(ppl);W.crowd=ppl;
    const fp=trackPos(FIN,0);
    const line=mesh(new T.PlaneGeometry(.6,RO-RI),std('#fff',{map:checker(),roughness:.7}));line.rotation.x=-Math.PI/2;line.position.set(fp.x,.05,(RI+RO)/2);line.castShadow=false;sc.add(line);
    mesh(new T.CylinderGeometry(.18,.18,7,10),std('#fff'),fp.x,3.5,RO+1.3,sc);mesh(new T.SphereGeometry(.45,16,12),std('#d9b44a',{metalness:.6,roughness:.3}),fp.x,7.2,RO+1.3,sc);
    mesh(new T.BoxGeometry(.2,1.6,3.6),std('#fff',{map:canvasTex(256,96,(g,w,h)=>{g.fillStyle='#b4473e';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='700 54px Malgun Gothic';g.textAlign='center';g.textBaseline='middle';g.fillText('결승',w/2,h/2+2);})}),fp.x,5.6,RO+1.3,sc).rotation.y=Math.PI/2;
    mesh(new T.BoxGeometry(20,7,.6),std('#151515'),-20,9,-R-22,sc);
    mesh(new T.PlaneGeometry(19,6.2),new T.MeshBasicMaterial({map:canvasTex(512,180,(g,w,h)=>{g.fillStyle='#0b0b0b';g.fillRect(0,0,w,h);g.fillStyle='#ffd36b';g.font='700 64px Malgun Gothic';g.textAlign='center';g.fillText('HOUSE EDGE',w/2,80);g.fillStyle='#7ef0a6';g.font='40px DM Mono,Consolas';g.fillText('DERBY',w/2,140);})}),-20,9,-R-21.68,sc);
    // 출발 문: 반 바퀴 전 (뒤 직선)
    const gate=new T.Group();sc.add(gate);const gp=trackPos(FIN-HD+2.2,0);gate.position.set(gp.x,0,0);
    for(let i=0;i<=6;i++)mesh(new T.BoxGeometry(2.6,2.4,.12),std('#2f6b9a'),0,1.2,-(R-.1+i*1.55),gate);
    mesh(new T.BoxGeometry(2.8,.4,10.2),std('#e8e3d8'),0,2.6,-(R+4.55),gate);W.gate=gate;
    return W;}
  const COATS=['#6b4423','#1d1b1b','#8a3b1c','#a5401e','#a7a7a7','#d8cfc0'];
  function makeHorse(i,name,silkC,mine){const g=new T.Group(),coat=std(COATS[i%6],{roughness:.55}),dark=std('#1a1411',{roughness:.7}),silk=std(silkC,{roughness:.45}),white=std('#f3efe6');
    const body=new T.Group();g.add(body);
    mesh(new T.CapsuleGeometry(.42,1.25,4,12),coat,0,1.36,0,body).rotation.z=Math.PI/2;mesh(new T.SphereGeometry(.47,14,10),coat,.66,1.38,0,body);mesh(new T.SphereGeometry(.49,14,10),coat,-.62,1.43,0,body);
    mesh(new T.CylinderGeometry(.19,.33,1.0,10),coat,.98,1.82,0,body).rotation.z=-.72;
    const head=new T.Group();head.position.set(1.36,2.12,0);body.add(head);mesh(new T.CapsuleGeometry(.15,.48,4,8),coat,.14,-.1,0,head).rotation.z=-2.05;mesh(new T.SphereGeometry(.12,8,6),dark,.36,-.27,0,head);
    for(const z of [-.08,.08]){mesh(new T.ConeGeometry(.05,.16,6),coat,-.04,.16,z,head);mesh(new T.SphereGeometry(.035,6,5),dark,.12,.02,z*1.7,head);}
    mesh(new T.BoxGeometry(.1,.95,.07),dark,.9,1.98,0,body).rotation.z=-.72;
    const tail=new T.Group();tail.position.set(-1.05,1.55,0);body.add(tail);mesh(new T.ConeGeometry(.12,.95,8),dark,-.32,-.32,0,tail).rotation.z=2.36;
    mesh(new T.BoxGeometry(.9,.55,.94),std('#fff',{map:canvasTex(128,80,(c,w,h)=>{c.fillStyle=silkC;c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='700 54px DM Mono,Consolas';c.textAlign='center';c.textBaseline='middle';c.fillText(i+1,w/2,h/2+3);})}),0,1.62,0,body);
    const jk=new T.Group();jk.position.set(.15,1.9,0);body.add(jk);mesh(new T.BoxGeometry(.55,.36,.38),silk,.08,.28,0,jk).rotation.z=-.75;
    mesh(new T.SphereGeometry(.17,10,8),silk,.42,.55,0,jk);
    for(const z of [-.2,.2]){mesh(new T.CylinderGeometry(.05,.05,.5,6),silk,.42,.25,z,jk).rotation.z=-1.1;mesh(new T.BoxGeometry(.35,.12,.12),white,-.02,.02,z*1.05,jk).rotation.z=.9;}
    const legs=[];for(const [x,z,ph] of [[.66,-.22,0],[.66,.22,.35],[-.62,-.22,Math.PI],[-.62,.22,Math.PI+.35]]){const hip=new T.Group();hip.position.set(x,1.12,z);body.add(hip);
      mesh(new T.CylinderGeometry(.12,.08,.58,6),coat,0,-.28,0,hip);const knee=new T.Group();knee.position.y=-.56;hip.add(knee);mesh(new T.CylinderGeometry(.065,.06,.5,6),coat,0,-.25,0,knee);mesh(new T.CylinderGeometry(.08,.09,.1,6),dark,0,-.52,0,knee);legs.push({hip,knee,ph,front:x>0});}
    const lb=label(i+1,name,silkC,mine);lb.scale.set(4,1.2,1);lb.position.y=3.6;g.add(lb);
    if(mine){const ar=mesh(new T.ConeGeometry(.35,.7,4),new T.MeshBasicMaterial({color:'#ffd36b'}),0,4.7,0,g);ar.rotation.x=Math.PI;g.userData.arrow=ar;}
    Object.assign(g.userData,{body,legs,head,tail,phase:Math.random()*6});return g;}
  function animHorse(h,speed,dt,t){const u=h.userData;u.phase+=dt*(speed>.5?lerp(6,15,clamp(speed/22,0,1)):1.2);const p=u.phase,amp=speed>.5?clamp(speed/14,.3,1):.05;
    for(const l of u.legs){const a=p+l.ph;l.hip.rotation.z=Math.sin(a)*.75*amp;l.knee.rotation.z=(l.front?-1:1)*Math.max(0,Math.sin(a+(l.front?1.3:-1.3)))*1.1*amp;}
    u.body.position.y=Math.abs(Math.sin(p))*.13*amp;u.head.rotation.z=Math.sin(p+1)*.12*amp;u.tail.rotation.z=Math.sin(t*3)*.2+(speed>.5?-.4:0);if(u.arrow)u.arrow.position.y=4.7+Math.sin(t*4)*.15;}

  /* ===== 달팽이 정원 ===== */
  const SN=22;
  function snailWorld(){const sc=new T.Scene(),W={scene:sc};
    sc.background=new T.Color('#f2d9a8');sc.fog=new T.Fog('#f0d6a6',30,120);sc.add(new T.HemisphereLight('#fff4dd','#6b7a3a',1.0));
    const sun=new T.DirectionalLight('#ffe2b0',2.6);sun.position.set(-14,22,12);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-20,right:30,top:14,bottom:-14,far:80});sun.shadow.bias=-.0005;sc.add(sun);
    sc.add(new T.Mesh(new T.SphereGeometry(200,24,12),new T.MeshBasicMaterial({side:T.BackSide,fog:false,map:canvasTex(8,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#7fb3e0');gr.addColorStop(.45,'#f6d8a8');gr.addColorStop(.55,'#f3cf98');gr.addColorStop(1,'#7c8f45');g.fillStyle=gr;g.fillRect(0,0,w,h);})})));
    const ground=mesh(new T.PlaneGeometry(300,300),std('#fff',{map:canvasTex(256,256,(g,w,h)=>noiseFill(g,w,h,'#6f9440',.16,4000),[30,30]),roughness:1}),0,-2.6,0);ground.rotation.x=-Math.PI/2;ground.castShadow=false;sc.add(ground);
    const wood=canvasTex(512,128,(g,w,h)=>{g.fillStyle='#9a6a3c';g.fillRect(0,0,w,h);for(let i=0;i<60;i++){g.strokeStyle=`rgba(${60+Math.random()*30},${35+Math.random()*20},15,${rnd(.1,.3)})`;g.lineWidth=rnd(.5,2);g.beginPath();const y=Math.random()*h;g.moveTo(0,y);for(let x=0;x<=w;x+=32)g.lineTo(x,y+Math.sin(x*.02+i)*3);g.stroke();}},[3,1]);
    const tw=6.2,tl=SN+8;for(let i=0;i<5;i++)mesh(new T.BoxGeometry(tl,.3,tw/5-.04),std('#fff',{map:wood,roughness:.75}),SN/2,-.15,-tw/2+tw/10+i*tw/5,sc);
    for(const [x,z] of [[-3,-2.6],[-3,2.6],[SN+3,-2.6],[SN+3,2.6]])mesh(new T.BoxGeometry(.4,2.5,.4),std('#7a5230'),x,-1.4,z,sc);
    for(let i=0;i<=4;i++)mesh(new T.BoxGeometry(SN+3,.06,.05),std('#f4efe4'),SN/2+.5,.03,-2.4+i*1.2,sc);
    mesh(new T.BoxGeometry(.08,.05,4.8),std('#fff'),0,.03,0,sc);
    const fin=mesh(new T.PlaneGeometry(.5,4.8),std('#fff',{map:checker()}),SN,.035,0,sc);fin.rotation.x=-Math.PI/2;fin.castShadow=false;
    const arch=std('#c0463b');mesh(new T.CylinderGeometry(.06,.06,2.6,8),arch,SN,1.3,-2.7,sc);mesh(new T.CylinderGeometry(.06,.06,2.6,8),arch,SN,1.3,2.7,sc);
    mesh(new T.BoxGeometry(.06,.6,5.5),std('#fff',{map:canvasTex(512,64,(g,w,h)=>{g.fillStyle='#c0463b';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='700 40px Malgun Gothic';g.textAlign='center';g.textBaseline='middle';g.fillText('결승 · FINISH',w/2,h/2+2);})}),SN,2.5,0,sc);
    const lettuce=std('#7cc24a',{roughness:.6});for(let i=0;i<4;i++)for(let k=0;k<3;k++){const l=mesh(new T.SphereGeometry(.45,10,6),lettuce,SN+1.3+k*.4,.12,-1.8+i*1.2+rnd(-.2,.2),sc);l.scale.set(1,.25,.8);}
    const pot=std('#b85c38',{roughness:.8}),stem=std('#3f7a34'),flower=['#ff7aa2','#ffd35a','#ffffff','#9b7bff'];
    for(const [x,z,s] of [[-2,-4.5,1],[6,-5,1.3],[14,4.8,1.1],[25,-4.6,1.2],[-7,-4.4,.9],[20,5.2,1]]){mesh(new T.CylinderGeometry(.7*s,.5*s,1.1*s,12),pot,x,.55*s,z,sc);
      for(let k=0;k<5;k++){const fx=x+rnd(-.4,.4)*s,fz=z+rnd(-.4,.4)*s,h=rnd(.8,1.6)*s;mesh(new T.CylinderGeometry(.03,.03,h,5),stem,fx,1.1*s+h/2,fz,sc);mesh(new T.SphereGeometry(.18*s,8,6),std(flower[(k+Math.round(x+8))%4]),fx,1.1*s+h,fz,sc).scale.y=.6;}}
    for(let i=0;i<26;i++){const x=rnd(-40,70),z=rnd(-45,-18)*(Math.random()<.5?1:-1),h=rnd(4,9);mesh(new T.CylinderGeometry(.3,.4,h*.5,6),std('#5b3d24'),x,-2.6+h*.25,z,sc);mesh(new T.SphereGeometry(h*.4,10,8),std(i%2?'#4f8a3a':'#3f7a34',{roughness:.95}),x,-2.6+h*.75,z,sc);}
    for(let x=-10;x<40;x+=1.4)mesh(new T.BoxGeometry(.15,1.6,.1),std('#efe8da'),x,-1.8,-12,sc);mesh(new T.BoxGeometry(52,.15,.08),std('#efe8da'),15,-1.4,-12,sc);
    return W;}
  function shellGeo(color){const turns=3.3,steps=200,ring=16,pos=[],cols=[],idx=[],base=new T.Color(color),dark=base.clone().multiplyScalar(.45),light=base.clone().lerp(new T.Color('#fff3dc'),.35),rho0=.36,b=Math.log(rho0/.02)/(turns*2*Math.PI);
    const at=th=>{const rho=rho0*Math.exp(-b*th);return new T.Vector3(Math.cos(th)*rho,Math.sin(th)*rho,(1-rho/rho0)*.12);};
    for(let i=0;i<=steps;i++){const th=i/steps*turns*2*Math.PI,rho=rho0*Math.exp(-b*th),c=at(th),Tg=at(th+.01).sub(c).normalize(),N=c.clone().setZ(0).normalize().negate(),B=new T.Vector3().crossVectors(Tg,N).normalize();N.crossVectors(B,Tg).normalize();
      for(let k=0;k<ring;k++){const a=k/ring*Math.PI*2,v=c.clone().addScaledVector(N,Math.cos(a)*rho*.66).addScaledVector(B,Math.sin(a)*rho*.69);pos.push(v.x,v.y,v.z);
        const cc=base.clone().lerp(dark,(.5+.5*Math.sin(th*2.2))*.55).lerp(light,Math.pow(Math.max(0,-Math.cos(a)),2)*.5);cols.push(cc.r,cc.g,cc.b);}}
    for(let i=0;i<steps;i++)for(let k=0;k<ring;k++){const a=i*ring+k,b2=i*ring+(k+1)%ring,c=(i+1)*ring+k,d=(i+1)*ring+(k+1)%ring;idx.push(a,c,b2,b2,c,d);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(idx);g.computeVertexNormals();return g;}
  const SKINS=['#c9b48a','#b9c08a','#d1b58f','#c4b29a'];
  function makeSnail(i,name,color,mine){const g=new T.Group(),skin=new T.MeshPhysicalMaterial({color:SKINS[i%4],roughness:.35,clearcoat:1,clearcoatRoughness:.25});
    const body=new T.Group();g.add(body);const foot=mesh(new T.CapsuleGeometry(.19,1.05,4,12),skin,.05,.11,0,body);foot.rotation.z=Math.PI/2;foot.scale.set(.55,1,.85);
    mesh(new T.CapsuleGeometry(.13,.28,4,8),skin,.62,.25,0,body).rotation.z=-.9;
    const head=new T.Group();head.position.set(.74,.36,0);body.add(head);mesh(new T.SphereGeometry(.14,12,8),skin,0,0,0,head);
    const eyes=[],white=std('#fff',{roughness:.3}),black=std('#111',{roughness:.2});
    for(const z of [-.07,.07]){const st=new T.Group();st.position.set(.02,.08,z);head.add(st);mesh(new T.CylinderGeometry(.022,.03,.42,6),skin,0,.21,0,st);mesh(new T.SphereGeometry(.06,10,8),white,0,.44,0,st);mesh(new T.SphereGeometry(.03,6,5),black,.04,.45,0,st);st.rotation.z=-.35;st.rotation.x=z>0?.25:-.25;eyes.push(st);}
    const shell=new T.Mesh(shellGeo(color),new T.MeshPhysicalMaterial({vertexColors:true,roughness:.32,clearcoat:.9,clearcoatRoughness:.15}));shell.castShadow=true;shell.position.set(-.12,.52,0);shell.rotation.z=.25;shell.scale.setScalar(1.05);body.add(shell);
    const lb=label(i+1,name,color,mine);lb.scale.set(2.5,.75,1);lb.position.y=1.5;g.add(lb);
    const zz=new T.Sprite(new T.SpriteMaterial({map:canvasTex(128,128,(c,w,h)=>{c.font='80px serif';c.textAlign='center';c.textBaseline='middle';c.fillText('💤',w/2,h/2);}),transparent:true,depthTest:false}));zz.scale.set(.7,.7,1);zz.position.set(.4,1.05,0);zz.visible=false;g.add(zz);
    const lines=new T.Group();g.add(lines);for(let k=0;k<5;k++){const l=new T.Mesh(new T.PlaneGeometry(.9,.03),new T.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.7,side:T.DoubleSide}));l.position.set(-1.1,.2+k*.12,(Math.random()-.5)*.4);lines.add(l);}lines.visible=false;
    if(mine){const ar=mesh(new T.ConeGeometry(.18,.36,4),new T.MeshBasicMaterial({color:'#ffd36b'}),0,2.05,0,g);ar.rotation.x=Math.PI;g.userData.arrow=ar;}
    Object.assign(g.userData,{shell,eyes,foot,zz,lines,phase:Math.random()*6});return g;}
  function animSnail(s,speed,st,dt,t){const u=s.userData;u.phase+=dt*(st===1?0:4+speed*6);const p=u.phase;
    u.foot.scale.y=1+Math.sin(p)*.07*(st===1?0:1);u.shell.position.y=.52+Math.sin(p)*.02;
    const es=lerp(u.eyes[0].scale.y,st===1?.35:1,.15);u.eyes.forEach((e,i)=>{e.scale.y=es;e.rotation.z=-.35+Math.sin(t*2+i)*.15+(st===2?-.5:0);});
    u.zz.visible=st===1;if(st===1)u.zz.position.y=1.05+Math.sin(t*2)*.08;
    u.lines.visible=st===2;if(st===2)u.lines.children.forEach((l,i)=>{l.position.x=-1.1-((t*6+i*.37)%1)*.8;});if(u.arrow)u.arrow.position.y=2.05+Math.sin(t*4)*.08;}

  /* ===== 화면 하나 (경주 한 판) ===== */
  function ensureRenderer(){if(renderer)return;renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    camera=new T.PerspectiveCamera(45,1.6,.1,900);clock=new T.Clock();}
  function getWorld(kind){if(!scenes[kind])scenes[kind]=kind==='horse'?horseWorld():snailWorld();return scenes[kind];}
  function create(host,o){ // o:{kind,names,colors,mine,pre}
    ensureRenderer();const W=getWorld(o.kind),sc=W.scene;
    if(W.runners)W.runners.forEach(r=>{sc.remove(r.obj);r.trail&&sc.remove(r.trail);});
    const horse=o.kind==='horse';
    W.runners=o.names.map((nm,i)=>{const obj=horse?makeHorse(i,nm,o.colors[i],i===o.mine):makeSnail(i,nm,o.colors[i],i===o.mine);obj.traverse(m=>{if(m.isMesh)m.castShadow=true;});sc.add(obj);
      const r={i,obj,lane:horse?.9+i*1.55:-1.8+i*1.2,x:0,px:0,over:0,speed:0,st:0};
      if(!horse){const tr=new T.Mesh(new T.PlaneGeometry(1,.26),new T.MeshStandardMaterial({color:'#e6f3ff',roughness:.05,metalness:.3,transparent:true,opacity:.5}));tr.rotation.x=-Math.PI/2;tr.position.set(0,.012,r.lane);tr.scale.x=.001;sc.add(tr);r.trail=tr;}
      return r;});
    if(W.gate)W.gate.visible=true;
    const box=document.createElement('div');box.className='r3';box.innerHTML='<div class="r3-cv"></div><div class="r3-rank"></div><button type="button" class="r3-cam">📺 중계</button><button type="button" class="r3-off">2D로 보기</button>';
    host.appendChild(box);
    const v={W,o,box,horse,racing:false,done:false,cam:'tv',orbit:horse?.75:-.4,first:true,camPos:new T.Vector3(),camLook:new T.Vector3(),winner:-1,rankT:0,
      set(xs,sts){for(const r of W.runners){const nx=xs[r.i]||0;r.x=nx;if(sts)r.st=sts[r.i]||0;}if(!v.racing&&xs.some(x=>x>0)){v.racing=true;if(W.gate)setTimeout(()=>{W.gate.visible=false;},120);}},
      finish(w){v.winner=w;},
      destroy(){if(cur===v)cur=null;box.remove();}};
    box.querySelector('.r3-cam').onclick=e=>{e.stopPropagation();const order=['tv','me','top'];let k=(order.indexOf(v.cam)+1)%3;if(order[k]==='me'&&o.mine==null)k=(k+1)%3;v.cam=order[k];e.target.textContent={tv:'📺 중계',me:'🎯 내 선택',top:'🛰 위에서'}[v.cam];};
    box.querySelector('.r3-off').onclick=e=>{e.stopPropagation();LS.set('he.no3d',true);v.destroy();host.classList.remove('r3-on');if(o.onOff)o.onOff();};
    box.querySelector('.r3-cv').appendChild(renderer.domElement);
    cur=v;place(v,0);startLoop();return v;}
  function place(v,dt){const W=v.W;
    for(const r of W.runners){
      // 결승 뒤에는 조금 더 달려 나간다
      if(r.x>=1){r.over=Math.min(v.horse?18:2.4,r.over+dt*(v.horse?lerp(r.speed,0,.02):r.speed*.6));}
      const d=v.horse?r.x*HD+r.over:r.x*SN+r.over;
      const sp=dt>0?Math.max(0,(d-r.px)/dt):0;r.speed=lerp(r.speed,sp,.15);r.px=d;
      if(v.horse){const p=trackPos(FIN-HD+d,r.lane);r.obj.position.set(p.x,0,p.z);r.obj.rotation.y=Math.atan2(-p.hz,p.hx);}
      else{r.obj.position.set(d,0,r.lane);if(r.trail){r.trail.scale.x=Math.max(.001,d);r.trail.position.x=d/2;}}}}
  function camTarget(v){const W=v.W,rs=W.runners,lead=[...rs].sort((a,b)=>b.px-a.px),focus=v.cam==='me'&&v.o.mine!=null?rs[v.o.mine]:lead[0];
    if(v.horse){
      if(!v.racing){const gp=trackPos(FIN-HD,0),cx=gp.x+1,cz=-(R+5),a=v.orbit;return{pos:new T.Vector3(cx-Math.sin(a)*15,5.5,cz+Math.cos(a)*15),look:new T.Vector3(cx,1.3,cz)};}
      const fp=focus.obj.position,p=trackPos(FIN-HD+focus.px,5);
      if(v.cam==='top')return{pos:new T.Vector3(fp.x-p.hx*6,42,fp.z-p.hz*6+8),look:new T.Vector3(fp.x+p.hx*6,0,fp.z+p.hz*6)};
      const top3=lead.slice(0,3),cx=top3.reduce((a,r)=>a+r.obj.position.x,0)/top3.length,cz=top3.reduce((a,r)=>a+r.obj.position.z,0)/top3.length;
      const lx=v.cam==='me'?fp.x:lerp(cx,fp.x,.5),lz=v.cam==='me'?fp.z:lerp(cz,fp.z,.5);
      if(v.cam==='tv'&&focus.px>HD-28){const f=trackPos(FIN,0);return{pos:new T.Vector3(f.x+3,3.2,R+16),look:new T.Vector3(lx,1.4,lz)};}
      const ox=p.hz,oz=-p.hx;return{pos:new T.Vector3(lx+ox*17-p.hx*7,7.5,lz+oz*17-p.hz*7),look:new T.Vector3(lx+p.hx*3,1.4,lz+p.hz*3)};}
    if(!v.racing){const a=v.orbit;return{pos:new T.Vector3(-3+Math.sin(a)*8,3.2,Math.cos(a)*8),look:new T.Vector3(1.5,.3,0)};}
    const x=focus.px;
    if(v.cam==='top')return{pos:new T.Vector3(x-1,12,1.5),look:new T.Vector3(x+1.5,0,0)};
    if(v.cam==='tv'&&x>SN-3.5)return{pos:new T.Vector3(SN+3.2,.9,1.2),look:new T.Vector3(Math.min(x,SN+.5),.3,0)};
    if(v.cam==='me')return{pos:new T.Vector3(x-2.6,1.1,focus.lane+.9),look:new T.Vector3(x+1.2,.35,focus.lane)};
    return{pos:new T.Vector3(x-3.2,3.6,7.6),look:new T.Vector3(x+.4,.1,0)};}
  function paintRank(v){const rs=[...v.W.runners].sort((a,b)=>b.px-a.px),o=v.o;
    v.box.querySelector('.r3-rank').innerHTML=rs.slice(0,6).map((r,k)=>`<div class="${r.i===o.mine?'me':''}"><i>${k+1}</i><b style="background:${o.colors[r.i]}">${r.i+1}</b>${esc(o.names[r.i])}${!v.horse&&r.x<1?(r.st===1?' 💤':r.st===2?' 💨':''):r.x>=1&&r.i===v.winner?' 🏁':''}</div>`).join('');}
  function frame(){if(!cur||!document.body.contains(cur.box)){running=false;if(cur&&!document.body.contains(cur.box))cur=null;return;}
    requestAnimationFrame(frame);if(document.hidden)return;
    const v=cur,dt=Math.min(.05,clock.getDelta()),t=clock.elapsedTime,cv=v.box.querySelector('.r3-cv'),w=cv.clientWidth,h=cv.clientHeight;
    if(!w||!h)return;const sz=renderer.getSize(new T.Vector2());if(sz.x!==w||sz.y!==h){renderer.setSize(w,h,false);renderer.domElement.style.width='100%';renderer.domElement.style.height='100%';camera.aspect=w/h;camera.updateProjectionMatrix();}
    place(v,dt);
    for(const r of v.W.runners){if(v.horse)animHorse(r.obj,v.racing?r.speed:0,dt,t);else animSnail(r.obj,v.racing?r.speed:0,r.x>=1?0:r.st,dt,t);}
    if(!v.racing)v.orbit+=dt*.06;
    if(v.W.crowd){const m=new T.Matrix4(),jump=v.racing?.25:.04;v.W.base.forEach((b,i)=>{m.makeTranslation(b.x,b.y+Math.max(0,Math.sin(t*9+i*1.7))*jump,b.z);v.W.crowd.setMatrixAt(i,m);});v.W.crowd.instanceMatrix.needsUpdate=true;}
    const tg=camTarget(v);if(v.first){v.camPos.copy(tg.pos);v.camLook.copy(tg.look);v.first=false;}else{const k=1-Math.pow(.02,dt);v.camPos.lerp(tg.pos,k);v.camLook.lerp(tg.look,Math.min(1,k*1.3));}
    camera.position.copy(v.camPos);camera.lookAt(v.camLook);
    if(t-v.rankT>.25){v.rankT=t;paintRank(v);}
    renderer.render(v.W.scene,camera);}
  function startLoop(){if(running)return;running=true;clock.getDelta();requestAnimationFrame(frame);}
  // host 위에 3D 화면을 올린다. 준비되면 view 를, 못 쓰면 null 을 돌려준다.
  async function mount(host,o){if(!on()||!glOK||!host)return null;try{await load();}catch(e){return null;}
    if(!document.body.contains(host))return null;try{const v=create(host,o);host.classList.add('r3-on');return v;}catch(e){console.warn('3D',e);return null;}}
  return {mount,enabled:on,supported:()=>glOK,enable(){LS.set('he.no3d',false);},preload(){if(on()&&glOK)load().catch(()=>{});}};
})();
