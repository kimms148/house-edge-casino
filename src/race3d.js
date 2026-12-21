/* ---------------- 3D 경주 화면 (경마 · 달팽이) ----------------
   경주 결과와 위치 계산은 기존 엔진(startRace · 함께 경주)이 그대로 한다.
   여기서는 매 프레임 받은 위치(0~1)를 3D 장면에 그리기만 한다.
   분위기: 조명탑 아래 야간 경마장 / 라운지의 호두나무 테이블 (검정 · 금 · 크림).
   three.js 는 경주 화면을 처음 열 때 /vendor 에서 불러오고, 실패하면 기존 2D 화면을 쓴다.
   빛 번짐 · 반사 조명(/vendor/jsm)은 못 불러오거나 느린 기기면 빼고 그린다. */
const R3D=(()=>{
  let T=null,X=null,loading=null,renderer=null,camera=null,running=false,cur=null,clock=null,ENV=null,composer=null,rpass=null,bloom=null;
  const scenes={};
  const on=()=>LS.get('he.no3d',false)!==true;
  const glOK=(()=>{try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'));}catch(e){return false;}})();
  const LOW=(navigator.hardwareConcurrency||8)<=4||Math.min(screen.width||999,innerWidth)<700;
  const J='/vendor/jsm/';
  function load(){if(!loading)loading=import('/vendor/three.module.min.js').then(async m=>{T=m;
      try{const [a,b,c,d,e]=await Promise.all([import(J+'environments/RoomEnvironment.js'),import(J+'postprocessing/EffectComposer.js'),import(J+'postprocessing/RenderPass.js'),import(J+'postprocessing/UnrealBloomPass.js'),import(J+'postprocessing/OutputPass.js')]);
        X={RoomEnvironment:a.RoomEnvironment,EffectComposer:b.EffectComposer,RenderPass:c.RenderPass,UnrealBloomPass:d.UnrealBloomPass,OutputPass:e.OutputPass};}catch(err){X=null;}
      return m;}).catch(e=>{loading=null;throw e;});return loading;}
  const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
  const SERIF=s=>`600 ${s}px "Cormorant Garamond",Georgia,"Times New Roman",serif`,KSERIF=s=>`600 ${s}px "Noto Serif KR","Nanum Myeongjo","Malgun Gothic",serif`;
  const light=c=>{const x=new T.Color(c);return x.r*.3+x.g*.59+x.b*.11>.55;};

  /* 도우미 */
  function canvasTex(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat[0],repeat[1]);}return t;}
  function noiseFill(g,w,h,base,amt,n){g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=(Math.random()-.5)*amt;g.fillStyle=v>0?`rgba(255,255,255,${v})`:`rgba(0,0,0,${-v})`;g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);}}
  // 이름표: 검은 판 + 금 테두리 + 세리프 번호 (내 선택은 금 바탕)
  function label(no,name,color,mine){const t=canvasTex(320,96,(g,w,h)=>{g.fillStyle=mine?'rgba(70,52,18,.95)':'rgba(6,6,8,.88)';g.fillRect(6,16,w-12,64);g.strokeStyle=mine?'#e9cf94':'rgba(212,176,106,.8)';g.lineWidth=mine?4:2;g.strokeRect(7,17,w-14,62);
      g.fillStyle=color;g.fillRect(16,26,44,44);g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=2;g.strokeRect(16,26,44,44);g.fillStyle=light(color)?'#151515':'#fff';g.font=SERIF(34);g.textAlign='center';g.textBaseline='middle';g.fillText(no,38,50);
      g.fillStyle='#f6efdf';g.font=KSERIF(27);g.textAlign='left';let s=name;while(g.measureText(s).width>220&&s.length>1)s=s.slice(0,-1);g.fillText(s!==name?s+'…':s,74,50);});
    const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.renderOrder=10;return s;}
  const std=(color,o={})=>new T.MeshStandardMaterial(Object.assign({color,roughness:.65,metalness:0},o));
  const phys=(color,o={})=>new T.MeshPhysicalMaterial(Object.assign({color,roughness:.5},o));
  const GOLD=()=>std('#d4b06a',{metalness:1,roughness:.28});
  const glow=(c,i=4)=>new T.MeshStandardMaterial({color:'#000',emissive:c,emissiveIntensity:i});
  function mesh(geo,mat,x=0,y=0,z=0,parent){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;if(parent)parent.add(m);return m;}
  const checker=()=>canvasTex(16,128,(g,w,h)=>{for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){g.fillStyle=((x+y)/8)%2?'#111':'#f3ecdc';g.fillRect(x,y,8,8);}});
  const SH=1024;

  /* ===== 야간 경마장 ===== */
  const S=64,R=30,P=2*S+2*Math.PI*R,FIN=S*.72,HD=P/2; // 반 바퀴: 뒤 직선 → 마지막 곡선 → 홈 직선 결승
  function trackPos(s,off){s=((s%P)+P)%P;const r=R+off;
    if(s<S)return{x:-S/2+s,z:r,hx:1,hz:0};
    if(s<S+Math.PI*R){const a=(s-S)/R;return{x:S/2+r*Math.sin(a),z:r*Math.cos(a),hx:Math.cos(a),hz:-Math.sin(a)};}
    if(s<2*S+Math.PI*R){const q=s-S-Math.PI*R;return{x:S/2-q,z:-r,hx:-1,hz:0};}
    const a=(s-2*S-Math.PI*R)/R;return{x:-S/2-r*Math.sin(a),z:-r*Math.cos(a),hx:-Math.cos(a),hz:Math.sin(a)};}
  function horseWorld(){const sc=new T.Scene(),W={scene:sc,crowd:null,base:[]};
    sc.add(new T.Mesh(new T.SphereGeometry(800,32,16),new T.MeshBasicMaterial({side:T.BackSide,fog:false,map:canvasTex(1024,512,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#03050c');gr.addColorStop(.47,'#0c1626');gr.addColorStop(.5,'#0a0f0c');gr.addColorStop(1,'#0a0f0c');g.fillStyle=gr;g.fillRect(0,0,w,h);
      for(let i=0;i<900;i++){const y=Math.random()*h*.45;g.fillStyle=`rgba(255,248,230,${Math.random()*.8*(1-y/(h*.45))})`;g.fillRect(Math.random()*w,y,Math.random()<.1?2:1,Math.random()<.1?2:1);}})})));
    sc.fog=new T.Fog('#070b12',150,520);sc.environment=ENV;sc.environmentIntensity=.32;
    sc.add(new T.HemisphereLight('#3a4f78','#0b1208',ENV?.35:.7));
    const key=new T.DirectionalLight('#ffeccc',2.6);key.position.set(-30,80,90);key.castShadow=true;key.shadow.mapSize.set(SH,SH);Object.assign(key.shadow.camera,{left:-100,right:100,top:70,bottom:-70,far:300});key.shadow.bias=-.0004;key.shadow.normalBias=.03;sc.add(key);
    const moon=new T.DirectionalLight('#8fa8d8',.35);moon.position.set(80,60,-80);sc.add(moon);
    const ground=mesh(new T.PlaneGeometry(1200,1200),std('#fff',{map:canvasTex(256,256,(g,w,h)=>noiseFill(g,w,h,'#1f4a2a',.1,3000),[50,50]),roughness:.95}));ground.rotation.x=-Math.PI/2;ground.castShadow=false;sc.add(ground);
    const ring=(p,r,rev)=>{const pts=[];for(let i=0;i<=160;i++){const q=trackPos(i/160*P,r-R);pts.push(new T.Vector2(q.x,-q.z));}if(rev)pts.reverse();p.setFromPoints(pts);};
    const RI=R-1.6,RO=R+11,shape=new T.Shape(),hole=new T.Path();ring(shape,RO);ring(hole,RI,true);shape.holes.push(hole);
    const tg=new T.ShapeGeometry(shape,80);tg.rotateX(-Math.PI/2);const uv=tg.attributes.uv,pos=tg.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/14,pos.getZ(i)/14);
    const dirt=canvasTex(256,256,(g,w,h)=>{noiseFill(g,w,h,'#7a5636',.22,7000);for(let i=0;i<40;i++){g.strokeStyle='rgba(40,25,12,.14)';g.beginPath();const y=Math.random()*h;g.moveTo(0,y);g.lineTo(w,y+rnd(-4,4));g.stroke();}});dirt.wrapS=dirt.wrapT=T.RepeatWrapping;
    const track=mesh(tg,std('#fff',{map:dirt,roughness:1}));track.position.y=.02;track.castShadow=false;sc.add(track);
    const inner=new T.Shape();ring(inner,RI-.3);const ig=new T.ShapeGeometry(inner,60);ig.rotateX(-Math.PI/2);const igu=ig.attributes.uv,igp=ig.attributes.position;for(let i=0;i<igu.count;i++)igu.setXY(i,igp.getX(i)/12,igp.getZ(i)/12);
    const stripe=canvasTex(256,256,(g,w,h)=>{noiseFill(g,w,h,'#1d5233',.08,2000);for(let i=1;i<8;i+=2){g.fillStyle='rgba(255,255,255,.05)';g.fillRect(i*w/8,0,w/8,h);}});stripe.wrapS=stripe.wrapT=T.RepeatWrapping;
    const inf=mesh(ig,std('#fff',{map:stripe,roughness:.9}));inf.position.y=.03;inf.castShadow=false;sc.add(inf);
    const pond=mesh(new T.CircleGeometry(9,48),std('#0b1a26',{roughness:.05,metalness:.6}));pond.rotation.x=-Math.PI/2;pond.position.set(-8,.05,-2);pond.scale.set(1.7,1,1);pond.castShadow=false;sc.add(pond);
    const lampG=new T.SphereGeometry(.18,10,8),lampM=glow('#ffd58a',6);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;mesh(lampG,lampM,-8+Math.cos(a)*15,.15,-2+Math.sin(a)*9,sc);}
    const railMat=std('#f4f1ea',{roughness:.35,emissive:'#f4f1ea',emissiveIntensity:.08});
    for(const off of [RI-R-.2,RO-R+.2]){const pts=[];for(let i=0;i<=240;i++){const q=trackPos(i/240*P,off);pts.push(new T.Vector3(q.x,1.05,q.z));}
      sc.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),480,.09,6,true),railMat));
      const inst=new T.InstancedMesh(new T.CylinderGeometry(.06,.06,1.05,6),railMat,110),m4=new T.Matrix4();for(let i=0;i<110;i++){const q=trackPos(i/110*P,off);m4.makeTranslation(q.x,.52,q.z);inst.setMatrixAt(i,m4);}inst.castShadow=true;sc.add(inst);}
    // 조명탑: 빛나는 램프 + 옅은 빛기둥
    const towerM=std('#20242a',{metalness:.7,roughness:.4}),coneM=new T.MeshBasicMaterial({color:'#ffe7b8',transparent:true,opacity:.045,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),lampC=glow('#fff1d2',9),lampD=new T.CircleGeometry(.55,14);
    for(const [x,z] of [[-60,52],[0,58],[60,52],[-60,-52],[0,-58],[60,-52]]){const t=new T.Group();t.position.set(x,0,z);sc.add(t);
      mesh(new T.CylinderGeometry(.5,.9,34,8),towerM,0,17,0,t);const head=mesh(new T.BoxGeometry(7,3.2,.8),towerM,0,35,0,t);head.lookAt(0,0,0);
      const lamps=new T.Group();lamps.position.set(0,35,0);lamps.lookAt(0,0,0);t.add(lamps);for(let i=0;i<4;i++)for(let k=0;k<2;k++)mesh(lampD,lampC,-2.4+i*1.6,-.7+k*1.4,.45,lamps).castShadow=false;
      const cone=new T.Mesh(new T.ConeGeometry(16,40,24,1,true),coneM),dir=new T.Vector3(-x,-35,-z).normalize();cone.position.set(x,35,z);cone.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),dir);cone.position.addScaledVector(dir,20);sc.add(cone);}
    // 먼 숲 실루엣 + 도시 불빛
    const treeI=new T.InstancedMesh(new T.ConeGeometry(3,10,7),std('#0b1710',{roughness:1}),110),tm=new T.Matrix4();let tn=0;
    for(let i=0;i<110;i++){const a=Math.random()*Math.PI*2,d=rnd(120,200),x=Math.cos(a)*d*1.5,z=Math.sin(a)*d;if(z>R+8&&Math.abs(x)<70)continue;const s=rnd(.8,1.6);tm.compose(new T.Vector3(x,5*s,z),new T.Quaternion(),new T.Vector3(s,s,s));treeI.setMatrixAt(tn++,tm);}treeI.count=tn;sc.add(treeI);
    const cityG=new T.BufferGeometry(),cp=[];for(let i=0;i<900;i++){const a=Math.random()*Math.PI*2,d=rnd(330,460);cp.push(Math.cos(a)*d,rnd(.5,9),Math.sin(a)*d);}cityG.setAttribute('position',new T.Float32BufferAttribute(cp,3));
    sc.add(new T.Points(cityG,new T.PointsMaterial({color:'#ffcf8a',size:1.6,fog:false,transparent:true,opacity:.8})));
    // 관중석 + 유리 VIP 라운지
    const stand=new T.Group();sc.add(stand);const sz=R+15,conc=std('#2a2b2e',{roughness:.8});
    for(let k=0;k<9;k++)mesh(new T.BoxGeometry(70,1,2.2),conc,0,.5+k,sz+k*2.1,stand);
    mesh(new T.BoxGeometry(72,12,1),std('#17181b'),0,6,sz+19.5,stand);
    const lounge=canvasTex(512,128,(g,w,h)=>{g.fillStyle='#0b0b0d';g.fillRect(0,0,w,h);for(let x=6;x<w;x+=24){g.fillStyle=`rgba(255,${200+Math.random()*30},${120+Math.random()*50},${rnd(.55,.95)})`;g.fillRect(x,20,18,62);}g.fillStyle='#d4b06a';g.fillRect(0,96,w,3);});
    mesh(new T.BoxGeometry(60,5,6),new T.MeshStandardMaterial({color:'#111',map:lounge,emissive:'#fff',emissiveMap:lounge,emissiveIntensity:1.6,roughness:.2,metalness:.3}),0,16.5,sz+12,stand);
    mesh(new T.BoxGeometry(74,.6,24),std('#121316',{roughness:.4,metalness:.5}),0,19.4,sz+10,stand).rotation.x=-.05;mesh(new T.BoxGeometry(74,.25,.3),GOLD(),0,19.2,sz-2,stand);
    for(let x=-34;x<=34;x+=17)mesh(new T.CylinderGeometry(.3,.3,19,10),std('#d9d3c6',{roughness:.3}),x,9.6,sz+1,stand);
    const ppl=new T.InstancedMesh(new T.CapsuleGeometry(.24,.5,3,6),std('#fff',{roughness:.8}),760),pm=new T.Matrix4(),col=new T.Color();let n=0;
    const tints=['#151515','#f3ecdc','#1d3a6e','#7a1420','#2a2a2e','#c9a560','#e8e2d6','#3a3a40'];
    for(let k=0;k<9;k++)for(let x=-34;x<34;x+=.8){if(Math.random()<.27||n>=760)continue;pm.makeTranslation(x+rnd(-.15,.15),1.5+k,sz+k*2.1);ppl.setMatrixAt(n,pm);ppl.setColorAt(n,col.set(tints[Math.floor(Math.random()*tints.length)]));W.base.push(new T.Vector3(x,1.5+k,sz+k*2.1));n++;}
    ppl.count=n;stand.add(ppl);W.crowd=ppl;
    // 결승: 체크 선 + 금 기둥 + 검은 FINISH 표지
    const fp=trackPos(FIN,0);
    const line=mesh(new T.PlaneGeometry(.6,RO-RI),std('#fff',{map:checker(),roughness:.7}));line.rotation.x=-Math.PI/2;line.position.set(fp.x,.05,(RI+RO)/2);line.castShadow=false;sc.add(line);
    mesh(new T.CylinderGeometry(.16,.2,7.4,16),GOLD(),fp.x,3.7,RO+1.3,sc);mesh(new T.SphereGeometry(.42,20,14),GOLD(),fp.x,7.6,RO+1.3,sc);
    mesh(new T.BoxGeometry(.2,1.5,4),new T.MeshStandardMaterial({color:'#0b0b0d',emissive:'#fff',emissiveIntensity:1.2,emissiveMap:canvasTex(320,112,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);g.strokeStyle='#d4b06a';g.lineWidth=3;g.strokeRect(6,6,w-12,h-12);g.fillStyle='#e9cf94';g.font=SERIF(58);g.textAlign='center';g.textBaseline='middle';g.fillText('FINISH',w/2,h/2+4);})}),fp.x,5.9,RO+1.3,sc).rotation.y=Math.PI/2;
    // 전광판 (출발 문 뒤쪽 배경)
    mesh(new T.BoxGeometry(22,8,.6),std('#0b0b0d',{metalness:.6,roughness:.4}),-20,10,-R-22,sc);
    mesh(new T.PlaneGeometry(21,7.2),new T.MeshStandardMaterial({color:'#000',emissive:'#fff',emissiveIntensity:1.4,emissiveMap:canvasTex(640,220,(g,w,h)=>{g.fillStyle='#050505';g.fillRect(0,0,w,h);g.strokeStyle='#d4b06a';g.lineWidth=3;g.strokeRect(10,10,w-20,h-20);g.fillStyle='#e9cf94';g.font=SERIF(74);g.textAlign='center';g.fillText('HOUSE EDGE',w/2,105);g.fillStyle='#d4b06a';g.font=SERIF(34);g.fillText('THE NIGHT DERBY',w/2,165);})}),-20,10,-R-21.68,sc).castShadow=false;
    for(const x of [-28,-12])mesh(new T.BoxGeometry(.6,6,.6),std('#202227',{metalness:.6}),x,3,-R-22,sc);
    // 출발 문: 반 바퀴 전 (뒤 직선), 짙은 초록 + 금 장식
    const gate=new T.Group();sc.add(gate);const gp=trackPos(FIN-HD+2.2,0);gate.position.set(gp.x,0,0);
    for(let i=0;i<=6;i++)mesh(new T.BoxGeometry(2.6,2.4,.12),std('#0d3b2c',{roughness:.4,metalness:.3}),0,1.2,-(R-.1+i*1.55),gate);
    mesh(new T.BoxGeometry(2.8,.45,10.2),std('#0a2e22',{metalness:.3}),0,2.6,-(R+4.55),gate);mesh(new T.BoxGeometry(2.85,.08,10.3),GOLD(),0,2.86,-(R+4.55),gate);W.gate=gate;
    const spot=new T.SpotLight('#ffdca0',0,40,.32,.6,1.2);spot.position.set(0,22,0);sc.add(spot,spot.target);W.spot=spot;
    return W;}
  const COATS=['#5a3418','#141212','#7a3416','#94391b','#9a9a9a','#d8cfc0','#3b2414','#6b4a2a'];
  function makeHorse(i,name,silkC,mine){const g=new T.Group(),coat=std(COATS[i%COATS.length],{roughness:.4,metalness:.08}),
      dark=std('#120e0c',{roughness:.6}),silk=std(silkC,{roughness:.32,metalness:.1}),white=std('#f3efe6',{roughness:.5}),gold=GOLD();
    const body=new T.Group();g.add(body);
    mesh(new T.CapsuleGeometry(.42,1.25,6,16),coat,0,1.36,0,body).rotation.z=Math.PI/2;mesh(new T.SphereGeometry(.48,18,12),coat,.66,1.38,0,body);mesh(new T.SphereGeometry(.5,18,12),coat,-.62,1.43,0,body);
    mesh(new T.CylinderGeometry(.19,.34,1.02,14),coat,.98,1.82,0,body).rotation.z=-.72;
    const head=new T.Group();head.position.set(1.36,2.12,0);body.add(head);mesh(new T.CapsuleGeometry(.15,.5,6,12),coat,.14,-.1,0,head).rotation.z=-2.05;mesh(new T.SphereGeometry(.12,10,8),dark,.37,-.28,0,head);
    for(const z of [-.08,.08]){mesh(new T.ConeGeometry(.05,.17,8),coat,-.04,.16,z,head);mesh(new T.SphereGeometry(.035,8,6),dark,.12,.02,z*1.7,head);}
    mesh(new T.TorusGeometry(.17,.018,6,18),gold,.12,-.12,0,head).rotation.y=Math.PI/2;
    mesh(new T.BoxGeometry(.1,.98,.07),dark,.9,1.98,0,body).rotation.z=-.72;
    const tail=new T.Group();tail.position.set(-1.05,1.55,0);body.add(tail);mesh(new T.ConeGeometry(.12,1,8),dark,-.32,-.32,0,tail).rotation.z=2.36;
    mesh(new T.BoxGeometry(.92,.56,.94),std('#fff',{roughness:.6,map:canvasTex(160,96,(c,w,h)=>{c.fillStyle=silkC;c.fillRect(0,0,w,h);c.strokeStyle='#d4b06a';c.lineWidth=6;c.strokeRect(5,5,w-10,h-10);c.fillStyle=light(silkC)?'#151515':'#f6efdf';c.font=SERIF(66);c.textAlign='center';c.textBaseline='middle';c.fillText(i+1,w/2,h/2+4);})}),0,1.62,0,body);
    const jk=new T.Group();jk.position.set(.15,1.9,0);body.add(jk);mesh(new T.BoxGeometry(.55,.36,.38),silk,.08,.28,0,jk).rotation.z=-.75;
    mesh(new T.SphereGeometry(.17,14,10),silk,.42,.55,0,jk);mesh(new T.TorusGeometry(.16,.025,6,16),gold,.42,.55,0,jk).rotation.y=Math.PI/2;
    for(const z of [-.2,.2]){mesh(new T.CylinderGeometry(.05,.05,.5,6),silk,.42,.25,z,jk).rotation.z=-1.1;mesh(new T.BoxGeometry(.35,.12,.12),white,-.02,.02,z*1.05,jk).rotation.z=.9;}
    const legs=[];for(const [x,z,ph] of [[.66,-.22,0],[.66,.22,.35],[-.62,-.22,Math.PI],[-.62,.22,Math.PI+.35]]){const hip=new T.Group();hip.position.set(x,1.12,z);body.add(hip);
      mesh(new T.CylinderGeometry(.12,.08,.58,8),coat,0,-.28,0,hip);const knee=new T.Group();knee.position.y=-.56;hip.add(knee);mesh(new T.CylinderGeometry(.065,.06,.5,8),coat,0,-.25,0,knee);mesh(new T.CylinderGeometry(.08,.09,.1,8),dark,0,-.52,0,knee);legs.push({hip,knee,ph,front:x>0});}
    const lb=label(i+1,name,silkC,mine);lb.scale.set(2.8,.84,1);lb.position.y=3.4;g.add(lb);
    if(mine){const ar=new T.Mesh(new T.OctahedronGeometry(.22),glow('#e9cf94',3));ar.position.y=4.35;g.add(ar);g.userData.arrow=ar;}
    Object.assign(g.userData,{body,legs,head,tail,label:lb,mine,phase:Math.random()*6});return g;}
  function animHorse(h,speed,dt,t){const u=h.userData;u.phase+=dt*(speed>.5?lerp(6,15,clamp(speed/22,0,1)):1.2);const p=u.phase,amp=speed>.5?clamp(speed/14,.3,1):.05;
    for(const l of u.legs){const a=p+l.ph;l.hip.rotation.z=Math.sin(a)*.75*amp;l.knee.rotation.z=(l.front?-1:1)*Math.max(0,Math.sin(a+(l.front?1.3:-1.3)))*1.1*amp;}
    u.body.position.y=Math.abs(Math.sin(p))*.13*amp;u.body.rotation.z=Math.sin(p)*.04*amp;u.head.rotation.z=Math.sin(p+1)*.12*amp;u.tail.rotation.z=Math.sin(t*3)*.2+(speed>.5?-.4:0);
    if(u.arrow){u.arrow.rotation.y=t*2;u.arrow.position.y=4.35+Math.sin(t*3)*.08;}}

  /* ===== 라운지의 달팽이 테이블 ===== */
  const SN=22;
  function snailWorld(){const sc=new T.Scene(),W={scene:sc};
    sc.background=new T.Color('#060607');sc.fog=new T.Fog('#060607',22,70);sc.environment=ENV;sc.environmentIntensity=.45;
    sc.add(new T.HemisphereLight('#3a3226','#050505',ENV?.25:.6));
    const key=new T.SpotLight('#ffe0b0',900,0,.62,.7,2);key.position.set(SN/2,16,6);key.target.position.set(SN/2,0,0);key.castShadow=true;key.shadow.mapSize.set(SH,SH);key.shadow.bias=-.0004;key.shadow.normalBias=.02;sc.add(key,key.target);W.key=key;
    const rim=new T.SpotLight('#9fb6ff',220,0,.5,.8,2);rim.position.set(SN+8,8,-10);rim.target.position.set(SN/2,0,0);sc.add(rim,rim.target);
    mesh(new T.PlaneGeometry(200,200),std('#0d0b0a',{roughness:.6,metalness:.2}),0,-3,0,sc).rotation.x=-Math.PI/2;
    const bok=canvasTex(64,64,(g,w,h)=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,220,160,1)');gr.addColorStop(.5,'rgba(255,200,120,.35)');gr.addColorStop(1,'rgba(255,200,120,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);});
    for(let i=0;i<40;i++){const s=new T.Sprite(new T.SpriteMaterial({map:bok,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:rnd(.15,.5),fog:false}));const k=rnd(1.5,4);s.scale.set(k,k,1);s.position.set(rnd(-25,50),rnd(1,10),rnd(-34,-20));sc.add(s);}
    const wood=canvasTex(1024,256,(g,w,h)=>{g.fillStyle='#3a2012';g.fillRect(0,0,w,h);for(let i=0;i<110;i++){g.strokeStyle=`rgba(${20+Math.random()*40},${10+Math.random()*16},5,${rnd(.15,.45)})`;g.lineWidth=rnd(.5,2.5);g.beginPath();const y=Math.random()*h;g.moveTo(0,y);for(let x=0;x<=w;x+=32)g.lineTo(x,y+Math.sin(x*.012+i)*5);g.stroke();}},[2,1]);
    const lacq=phys('#fff',{map:wood,roughness:.35,clearcoat:1,clearcoatRoughness:.08});
    mesh(new T.BoxGeometry(SN+10,.5,8),lacq,SN/2,-.27,0,sc);mesh(new T.BoxGeometry(SN+10.3,.12,8.3),GOLD(),SN/2,-.56,0,sc);
    for(const [x,z] of [[-4,-3.4],[-4,3.4],[SN+4,-3.4],[SN+4,3.4]])mesh(new T.CylinderGeometry(.22,.16,2.6,14),lacq,x,-1.85,z,sc);
    mesh(new T.BoxGeometry(SN+5,.04,5.2),phys('#fff',{map:canvasTex(256,256,(g,w,h)=>noiseFill(g,w,h,'#0f4a36',.08,5000),[8,1]),roughness:1,sheen:.6,sheenColor:new T.Color('#2f8a63')}),SN/2+.5,0,0,sc).castShadow=false;
    const gold=GOLD();for(let i=0;i<=4;i++)mesh(new T.BoxGeometry(SN+5,.03,.05),gold,SN/2+.5,.035,-2.4+i*1.2,sc);
    for(const z of [-2.75,2.75]){mesh(new T.CylinderGeometry(.06,.06,SN+5,10),gold,SN/2+.5,.22,z,sc).rotation.z=Math.PI/2;for(let x=-1.5;x<=SN+2.5;x+=3)mesh(new T.CylinderGeometry(.035,.035,.22,6),gold,x,.11,z,sc);}
    mesh(new T.BoxGeometry(.06,.03,4.8),gold,0,.04,0,sc);
    const fin=mesh(new T.PlaneGeometry(.4,4.8),std('#fff',{map:checker()}),SN,.03,0,sc);fin.rotation.x=-Math.PI/2;fin.castShadow=false;
    const arch=new T.Mesh(new T.TorusGeometry(2.75,.06,10,48,Math.PI),gold);arch.position.set(SN,0,0);arch.rotation.y=Math.PI/2;arch.castShadow=true;sc.add(arch);
    mesh(new T.PlaneGeometry(3.6,.5),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.6,map:canvasTex(512,72,(g,w,h)=>{g.fillStyle='#f3ecdc';g.fillRect(0,0,w,h);g.fillStyle='#d4b06a';g.fillRect(0,4,w,3);g.fillRect(0,h-7,w,3);g.fillStyle='#3a2a10';g.font=SERIF(40);g.textAlign='center';g.textBaseline='middle';g.fillText('F I N I S H',w/2,h/2+2);})}),SN,2.25,0,sc).rotation.y=Math.PI/2;
    // 소품: 샴페인 잔 · 촛불 · 칩 더미
    const glass=new T.MeshPhysicalMaterial({color:'#fff',roughness:.04,transparent:true,opacity:.28,clearcoat:1});
    const champ=new T.MeshPhysicalMaterial({color:'#e8c76a',roughness:.1,transparent:true,opacity:.85});
    const prof=[[0,0],[.32,0],[.33,.02],[.05,.05],[.04,.7],[.06,.74],[.2,.9],[.24,1.3],[.25,1.6]].map(([x,y])=>new T.Vector2(x,y));
    for(const [x,z] of [[SN+2.4,-3.2],[SN+3.1,-2.9],[-2.2,3.3]]){const gl=new T.Mesh(new T.LatheGeometry(prof,28),glass);gl.position.set(x,0,z);gl.scale.setScalar(.9);sc.add(gl);const lq=new T.Mesh(new T.CylinderGeometry(.21,.17,.42,20),champ);lq.position.set(x,1.07,z);sc.add(lq);}
    for(const [x,z] of [[-3,-3.3],[SN+3.4,3.2]]){mesh(new T.CylinderGeometry(.13,.13,.9,14),std('#f3ecdc',{roughness:.7}),x,.45,z,sc);mesh(new T.CylinderGeometry(.18,.2,.08,14),gold,x,.04,z,sc);
      const fl=new T.Mesh(new T.SphereGeometry(.06,8,6),glow('#ffcf80',12));fl.scale.y=1.8;fl.position.set(x,1,z);sc.add(fl);const pl=new T.PointLight('#ffb860',3,6,2);pl.position.set(x,1.1,z);sc.add(pl);}
    const chipTex=c=>canvasTex(128,128,(g)=>{g.fillStyle=c;g.beginPath();g.arc(64,64,64,0,7);g.fill();g.strokeStyle='#f3ecdc';g.lineWidth=14;g.setLineDash([18,22]);g.beginPath();g.arc(64,64,54,0,7);g.stroke();g.setLineDash([]);g.lineWidth=3;g.beginPath();g.arc(64,64,36,0,7);g.stroke();});
    const chipG=new T.CylinderGeometry(.3,.3,.07,24);
    ['#7a1420','#0d4a35','#151515'].forEach((c,s)=>{const face=std('#fff',{map:chipTex(c),roughness:.4}),m=[std(c,{roughness:.4}),face,face],h=Math.floor(rnd(5,11));for(let k=0;k<h;k++){const ch=mesh(chipG,m,-2.6+s*.7+rnd(-.02,.02),.035+k*.072,-2+s*.1,sc);ch.rotation.y=rnd(0,6);}});
    return W;}
  function shellGeo(color){const turns=3.3,steps=240,ring=18,pos=[],cols=[],idx=[],base=new T.Color(color),dark=base.clone().multiplyScalar(.4),lt=base.clone().lerp(new T.Color('#fff3dc'),.3),gc=new T.Color('#d4b06a'),rho0=.36,b=Math.log(rho0/.02)/(turns*2*Math.PI);
    const at=th=>{const rho=rho0*Math.exp(-b*th);return new T.Vector3(Math.cos(th)*rho,Math.sin(th)*rho,(1-rho/rho0)*.12);};
    for(let i=0;i<=steps;i++){const th=i/steps*turns*2*Math.PI,rho=rho0*Math.exp(-b*th),c=at(th),Tg=at(th+.01).sub(c).normalize(),N=c.clone().setZ(0).normalize().negate(),B=new T.Vector3().crossVectors(Tg,N).normalize();N.crossVectors(B,Tg).normalize();
      for(let k=0;k<ring;k++){const a=k/ring*Math.PI*2,v=c.clone().addScaledVector(N,Math.cos(a)*rho*.66).addScaledVector(B,Math.sin(a)*rho*.69);pos.push(v.x,v.y,v.z);
        const cc=base.clone().lerp(dark,(.5+.5*Math.sin(th*2.2))*.5).lerp(lt,Math.pow(Math.max(0,-Math.cos(a)),2)*.4).lerp(gc,Math.pow(Math.max(0,Math.cos(a)),18)*.9);cols.push(cc.r,cc.g,cc.b);}}
    for(let i=0;i<steps;i++)for(let k=0;k<ring;k++){const a=i*ring+k,b2=i*ring+(k+1)%ring,c=(i+1)*ring+k,d=(i+1)*ring+(k+1)%ring;idx.push(a,c,b2,b2,c,d);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(idx);g.computeVertexNormals();return g;}
  const SKINS=['#cdb38a','#c4b58c','#d1b791','#c9b190'];
  function makeSnail(i,name,color,mine){const g=new T.Group(),skin=new T.MeshPhysicalMaterial({color:SKINS[i%4],roughness:.3,clearcoat:1,clearcoatRoughness:.2});
    const body=new T.Group();g.add(body);const foot=mesh(new T.CapsuleGeometry(.19,1.05,6,14),skin,.05,.11,0,body);foot.rotation.z=Math.PI/2;foot.scale.set(.55,1,.85);
    mesh(new T.CapsuleGeometry(.13,.28,6,10),skin,.62,.25,0,body).rotation.z=-.9;
    const head=new T.Group();head.position.set(.74,.36,0);body.add(head);mesh(new T.SphereGeometry(.14,14,10),skin,0,0,0,head);
    const eyes=[],white=std('#f6efdf',{roughness:.25}),black=std('#0a0a0a',{roughness:.1});
    for(const z of [-.07,.07]){const st=new T.Group();st.position.set(.02,.08,z);head.add(st);mesh(new T.CylinderGeometry(.022,.03,.42,8),skin,0,.21,0,st);mesh(new T.SphereGeometry(.06,12,8),white,0,.44,0,st);mesh(new T.SphereGeometry(.03,8,6),black,.04,.45,0,st);st.rotation.z=-.35;st.rotation.x=z>0?.25:-.25;eyes.push(st);
      mesh(new T.CylinderGeometry(.018,.022,.14,6),skin,.12,-.03,z*.9,head).rotation.z=-1.2;}
    const shellG=new T.Group();shellG.position.set(-.12,.52,0);shellG.rotation.z=.25;body.add(shellG);
    const shell=new T.Mesh(shellGeo(color),new T.MeshPhysicalMaterial({vertexColors:true,roughness:.25,clearcoat:1,clearcoatRoughness:.06,metalness:.05}));shell.castShadow=true;shell.scale.setScalar(1.05);shellG.add(shell);
    const disc=canvasTex(128,128,(c)=>{c.fillStyle='#0b0b0d';c.beginPath();c.arc(64,64,60,0,7);c.fill();c.strokeStyle='#d4b06a';c.lineWidth=8;c.beginPath();c.arc(64,64,54,0,7);c.stroke();c.fillStyle='#e9cf94';c.font=SERIF(70);c.textAlign='center';c.textBaseline='middle';c.fillText(i+1,64,70);});
    for(const z of [.2,-.2]){const d=new T.Mesh(new T.CircleGeometry(.14,20),new T.MeshStandardMaterial({map:disc,metalness:.4,roughness:.3}));d.position.set(0,0,z);if(z<0)d.rotation.y=Math.PI;shellG.add(d);}
    const lb=label(i+1,name,color,mine);lb.scale.set(1.8,.54,1);lb.position.y=1.45;g.add(lb);
    const zz=new T.Sprite(new T.SpriteMaterial({map:canvasTex(256,128,(c,w,h)=>{c.font=`italic ${SERIF(72)}`;c.fillStyle='#e9cf94';c.textAlign='center';c.textBaseline='middle';c.fillText('z Z',w/2,h/2);}),transparent:true,depthTest:false}));zz.scale.set(.8,.4,1);zz.position.set(.4,1.08,0);zz.visible=false;g.add(zz);
    const lines=new T.Group();g.add(lines);for(let k=0;k<5;k++){const l=new T.Mesh(new T.PlaneGeometry(.9,.022),new T.MeshBasicMaterial({color:'#ffe3a8',transparent:true,opacity:.75,side:T.DoubleSide,blending:T.AdditiveBlending}));l.position.set(-1.1,.2+k*.12,(Math.random()-.5)*.4);lines.add(l);}lines.visible=false;
    if(mine){const ar=new T.Mesh(new T.OctahedronGeometry(.12),glow('#e9cf94',3));ar.position.y=1.95;g.add(ar);g.userData.arrow=ar;}
    Object.assign(g.userData,{shell:shellG,eyes,foot,zz,lines,label:lb,mine,phase:Math.random()*6});return g;}
  function animSnail(s,speed,st,dt,t){const u=s.userData;u.phase+=dt*(st===1?0:4+speed*6);const p=u.phase;
    u.foot.scale.y=1+Math.sin(p)*.07*(st===1?0:1);u.shell.position.y=.52+Math.sin(p)*.02;u.shell.rotation.z=.25+Math.sin(p*.5)*.03;
    const es=lerp(u.eyes[0].scale.y,st===1?.35:1,.15);u.eyes.forEach((e,i)=>{e.scale.y=es;e.rotation.z=-.35+Math.sin(t*2+i)*.15+(st===2?-.5:0);});
    u.zz.visible=st===1;if(st===1){u.zz.position.y=1.08+Math.sin(t*2)*.08;u.zz.material.opacity=.6+Math.sin(t*3)*.3;}
    u.lines.visible=st===2;if(st===2)u.lines.children.forEach((l,i)=>{l.position.x=-1.1-((t*6+i*.37)%1)*.8;});
    if(u.arrow){u.arrow.rotation.y=t*2;u.arrow.position.y=1.95+Math.sin(t*3)*.05;}}

  /* ===== 화면 하나 (경주 한 판) ===== */
  function ensureRenderer(){if(renderer)return;renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(LOW?1:1.25,devicePixelRatio||1));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
    camera=new T.PerspectiveCamera(40,1.6,.1,1200);clock=new T.Clock();
    if(X){try{const pm=new T.PMREMGenerator(renderer);ENV=pm.fromScene(new X.RoomEnvironment(),.04).texture;pm.dispose();}catch(e){ENV=null;}
      if(!LOW)try{composer=new X.EffectComposer(renderer);rpass=new X.RenderPass(new T.Scene(),camera);composer.addPass(rpass);bloom=new X.UnrealBloomPass(new T.Vector2(256,256),.5,.55,.82);composer.addPass(bloom);composer.addPass(new X.OutputPass());}catch(e){composer=null;}}}
  function getWorld(kind){if(!scenes[kind])scenes[kind]=kind==='horse'?horseWorld():snailWorld();return scenes[kind];}
  function create(host,o){ // o:{kind,names,colors,mine,onOff}
    ensureRenderer();const W=getWorld(o.kind),sc=W.scene;
    if(W.runners)W.runners.forEach(r=>{sc.remove(r.obj);r.trail&&sc.remove(r.trail);});
    const horse=o.kind==='horse';if(W.spot)W.spot.intensity=0;if(W.key)W.key.intensity=900;
    W.runners=o.names.map((nm,i)=>{const obj=horse?makeHorse(i,nm,o.colors[i],i===o.mine):makeSnail(i,nm,o.colors[i],i===o.mine);obj.traverse(m=>{if(m.isMesh){if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();m.castShadow=!m.material.blending&&m.geometry.boundingSphere.radius>.2;}});sc.add(obj);
      const r={i,obj,lane:horse?.9+i*1.55:-1.8+i*1.2,x:0,px:0,over:0,speed:0,st:0};
      if(!horse){const tr=new T.Mesh(new T.PlaneGeometry(1,.24),new T.MeshPhysicalMaterial({color:'#dfe9ff',roughness:.02,clearcoat:1,transparent:true,opacity:.32}));tr.rotation.x=-Math.PI/2;tr.position.set(0,.028,r.lane);tr.scale.x=.001;sc.add(tr);r.trail=tr;}
      return r;});
    if(W.gate)W.gate.visible=true;
    const box=document.createElement('div');box.className='r3';box.innerHTML='<div class="r3-cv"></div><div class="r3-lb t"></div><div class="r3-lb b"></div><div class="r3-rank"></div><button type="button" class="r3-cam">중계</button><button type="button" class="r3-off">2D로 보기</button>';
    host.appendChild(box);
    const v={W,o,box,horse,racing:false,cam:'tv',orbit:horse?.7:-.4,first:true,camPos:new T.Vector3(),camLook:new T.Vector3(),winner:-1,vic:null,rankT:0,fin:0,
      set(xs,sts){for(const r of W.runners){r.x=xs[r.i]||0;if(sts)r.st=sts[r.i]||0;}if(!v.racing&&xs.some(x=>x>0)){v.racing=true;box.classList.add('cine');if(W.gate)setTimeout(()=>{W.gate.visible=false;},120);}},
      finish(w){v.winner=w;},
      celebrate(){v.wantConf=true;},
      destroy(){if(cur===v)cur=null;if(v.conf){W.scene.remove(v.conf.im);v.conf=null;}box.remove();}};
    box.querySelector('.r3-cam').onclick=e=>{e.stopPropagation();v.cam=v.cam==='tv'?'top':'tv';e.target.textContent=v.cam==='tv'?'중계':'위에서';};
    box.querySelector('.r3-off').onclick=e=>{e.stopPropagation();LS.set('he.no3d',true);v.destroy();host.classList.remove('r3-on');if(o.onOff)o.onOff();};
    // 경주 전에는 끌어서 카메라를 돌려 볼 수 있다
    const cv=box.querySelector('.r3-cv');let drag=null;cv.addEventListener('pointerdown',e=>{drag=e.clientX;});addEventListener('pointerup',()=>drag=null);
    cv.addEventListener('pointermove',e=>{if(drag!=null&&!v.racing){v.orbit-=(e.clientX-drag)*.006;drag=e.clientX;}});
    cv.appendChild(renderer.domElement);
    cur=v;place(v,0);startLoop();return v;}
  function place(v,dt){const W=v.W;
    for(const r of W.runners){
      if(r.x>=1){if(r.fo==null)r.fo=++v.fin;r.over=Math.min(v.horse?18:2.4,r.over+dt*(v.horse?lerp(r.speed,0,.02):r.speed*.6));} // 결승 뒤에는 조금 더 달려 나간다
      const d=v.horse?r.x*HD+r.over:r.x*SN+r.over;
      const sp=dt>0?Math.max(0,(d-r.px)/dt):0;r.speed=lerp(r.speed,sp,.15);r.px=d;
      if(v.horse){const p=trackPos(FIN-HD+d,r.lane);r.obj.position.set(p.x,0,p.z);r.obj.rotation.y=Math.atan2(-p.hz,p.hx);}
      else{r.obj.position.set(d,0,r.lane);if(r.trail){r.trail.scale.x=Math.max(.001,d);r.trail.position.x=d/2;}}}}
  function camTarget(v,t){const W=v.W,rs=W.runners,lead=[...rs].sort((a,b)=>b.px-a.px),focus=lead[0];
    // 우승 장면: 우승자 둘레를 천천히 돈다 (말은 바깥쪽 높이, 달팽이는 정면)
    if(v.vic!=null){const w=rs[v.winner].obj.position;
      if(!v.horse){const sw=Math.sin((t-v.vic)*.5)*.4;return{pos:new T.Vector3(w.x+2.6*Math.cos(sw),2.3,w.z+2.6*Math.sin(sw)),look:new T.Vector3(w.x-.2,.35,w.z)};}
      const p=trackPos(FIN-HD+rs[v.winner].px,0),a=Math.atan2(p.hz,-p.hx)+.9-(t-v.vic)*.35;return{pos:new T.Vector3(w.x+Math.sin(a)*11,4.6,w.z+Math.cos(a)*11),look:new T.Vector3(w.x,1.6,w.z)};}
    if(v.horse){
      if(!v.racing){const gp=trackPos(FIN-HD,0),cx=gp.x-1,cz=-(R+4.5),a=clamp(v.orbit,-.35,1.5);return{pos:new T.Vector3(cx+Math.sin(a)*14,4.6,cz-Math.cos(a)*14),look:new T.Vector3(cx-1,1.4,cz)};}
      const fp=focus.obj.position,p=trackPos(FIN-HD+focus.px,5);
      if(v.cam==='top')return{pos:new T.Vector3(fp.x-p.hx*6,42,fp.z-p.hz*6+8),look:new T.Vector3(fp.x+p.hx*6,0,fp.z+p.hz*6)};
      // 1등을 바깥쪽 옆에서 따라간다
      const lx=fp.x,lz=fp.z,ox=p.hz,oz=-p.hx;return{pos:new T.Vector3(lx+ox*13-p.hx*7,4.4,lz+oz*13-p.hz*7),look:new T.Vector3(lx+p.hx*2.5,1.4,lz+p.hz*2.5)};}
    if(!v.racing){const a=v.orbit;return{pos:new T.Vector3(-2.5+Math.sin(a)*7,2.4,Math.cos(a)*7),look:new T.Vector3(1.2,.35,0)};}
    const x=focus.px;
    if(v.cam==='top')return{pos:new T.Vector3(x-1,11,1.5),look:new T.Vector3(x+1.5,0,0)};
    return{pos:new T.Vector3(x-2,1.6,5.4),look:new T.Vector3(x+.6,.3,focus.lane*.4)};}
  function paintRank(v){const rs=[...v.W.runners].sort((a,b)=>(a.fo!=null&&b.fo!=null)?a.fo-b.fo:(a.fo!=null?-1:b.fo!=null?1:b.px-a.px)),o=v.o;
    v.box.querySelector('.r3-rank').innerHTML='<h5>STANDINGS</h5>'+(v.winner>=0?[rs.find(r=>r.i===v.winner),...rs.filter(r=>r.i!==v.winner)]:rs).slice(0,6).map((r,k)=>`<div class="${r.i===o.mine?'me':''}"><i>${k+1}</i><b style="background:${o.colors[r.i]};color:${light(o.colors[r.i])?'#151515':'#fff'}">${r.i+1}</b><span>${esc(o.names[r.i])}</span><em>${!v.horse&&r.x<1?(r.st===1?'잠듦':r.st===2?'질주':''):r.x>=1&&r.i===v.winner?'1st':''}</em></div>`).join('');}
  function frame(){if(!cur||!document.body.contains(cur.box)){running=false;if(cur&&!document.body.contains(cur.box))cur=null;return;}
    requestAnimationFrame(frame);if(document.hidden)return;
    const v=cur,dt=Math.min(.05,clock.getDelta()),t=clock.elapsedTime,cv=v.box.querySelector('.r3-cv'),w=cv.clientWidth,h=cv.clientHeight;
    if(!w||!h)return;const sz=renderer.getSize(new T.Vector2());if(sz.x!==w||sz.y!==h){renderer.setSize(w,h,false);renderer.domElement.style.width='100%';renderer.domElement.style.height='100%';camera.aspect=w/h;camera.updateProjectionMatrix();if(composer){composer.setSize(w,h);bloom.resolution.set(w/2,h/2);}}
    place(v,dt);
    // 우승자가 들어오고 잠시 뒤: 스포트라이트 + 우승 카메라
    if(v.vic==null&&v.winner>=0&&v.W.runners[v.winner]&&v.W.runners[v.winner].x>=1){v.vicAt=v.vicAt||t;if(t-v.vicAt>.9){v.vic=t;v.box.classList.remove('cine');const wo=v.W.runners[v.winner].obj;if(v.wantConf&&!v.conf)confetti(v);if(v.W.spot){v.W.spot.intensity=900;v.W.spot.target=wo;}if(v.W.key)v.W.key.intensity=420;}}
    for(const r of v.W.runners){const u=r.obj.userData;u.label.visible=v.vic==null;u.label.material.opacity=v.racing&&v.o.mine>=0&&!u.mine?.55:1;
      if(v.horse)animHorse(r.obj,v.racing?r.speed:0,dt,t);else animSnail(r.obj,v.racing?r.speed:0,r.x>=1?0:r.st,dt,t);}
    if(!v.racing&&!v.horse)v.orbit+=dt*.04;
    if(v.W.crowd&&(v.fc=(v.fc||0)+1)%2===0){const m=new T.Matrix4(),jump=v.racing?.2:.04;v.W.base.forEach((b,i)=>{m.makeTranslation(b.x,b.y+Math.max(0,Math.sin(t*9+i*1.7))*jump,b.z);v.W.crowd.setMatrixAt(i,m);});v.W.crowd.instanceMatrix.needsUpdate=true;}
    const tg=camTarget(v,t);if(v.first){v.camPos.copy(tg.pos);v.camLook.copy(tg.look);v.first=false;}else{const k=1-Math.pow(.03,dt);v.camPos.lerp(tg.pos,k);v.camLook.lerp(tg.look,Math.min(1,k*1.3));}
    camera.position.copy(v.camPos);camera.lookAt(v.camLook);
    if(t-v.rankT>.25){v.rankT=t;paintRank(v);}
    if(v.conf)stepConfetti(v,dt);
    // 느리면 빛 번짐을 끄고 해상도를 낮춘다
    perf.n++;perf.s+=dt;if(perf.n>=45){const avg=perf.s/perf.n;perf.n=0;perf.s=0;if(avg>1/38){if(useBloom&&composer)useBloom=false;else if(renderer.getPixelRatio()>1){renderer.setPixelRatio(1);renderer.setSize(w,h,false);}}}
    if(composer&&useBloom){rpass.scene=v.W.scene;composer.render();}else renderer.render(v.W.scene,camera);}
  const perf={n:0,s:0};let useBloom=true;
  // 내 선택이 이기면 우승자 위로 금빛 꽃가루가 터진다
  function confetti(v){const N=v.horse?160:110,sc=v.horse?1:.35,geo=new T.PlaneGeometry(.22*sc,.32*sc),mat=new T.MeshStandardMaterial({color:'#fff',metalness:.6,roughness:.3,side:T.DoubleSide,emissive:'#3a2a08'}),im=new T.InstancedMesh(geo,mat,N);
    const cols=['#e9cf94','#d4b06a','#fff3d6','#c0392b','#f1e3b0','#7fb8a0'],c=new T.Color(),p=v.W.runners[v.winner].obj.position,parts=[];
    for(let i=0;i<N;i++){im.setColorAt(i,c.set(cols[i%cols.length]));const a=Math.random()*Math.PI*2,sp=rnd(2,7)*sc;parts.push({p:new T.Vector3(p.x,(v.horse?3:1)+rnd(0,1)*sc,p.z),u:new T.Vector3(Math.cos(a)*sp,rnd(5,11)*sc,Math.sin(a)*sp),r:new T.Euler(rnd(0,6),rnd(0,6),0),w:rnd(4,12)});}
    im.frustumCulled=false;v.W.scene.add(im);v.conf={im,parts,t:0,g:9*sc};}
  function stepConfetti(v,dt){const C=v.conf,m=new T.Matrix4(),q=new T.Quaternion(),one=new T.Vector3(1,1,1);C.t+=dt;
    C.parts.forEach((o,i)=>{o.u.y-=C.g*dt;o.u.multiplyScalar(1-1.6*dt);if(o.u.y<-1.6)o.u.y=-1.6;o.p.addScaledVector(o.u,dt);o.r.x+=o.w*dt;o.r.y+=o.w*.7*dt;q.setFromEuler(o.r);m.compose(o.p,q,one);C.im.setMatrixAt(i,m);});
    C.im.instanceMatrix.needsUpdate=true;if(C.t>5){v.W.scene.remove(C.im);C.im.geometry.dispose();C.im.material.dispose();v.conf=null;}}
  function startLoop(){if(running)return;running=true;clock.getDelta();requestAnimationFrame(frame);}
  // host 위에 3D 화면을 올린다. 준비되면 view 를, 못 쓰면 null 을 돌려준다.
  async function mount(host,o){if(!on()||!glOK||!host)return null;try{await load();}catch(e){return null;}
    if(!document.body.contains(host))return null;try{const v=create(host,o);host.classList.add('r3-on');return v;}catch(e){console.warn('3D',e);return null;}}
  return {mount,enabled:on,supported:()=>glOK,enable(){LS.set('he.no3d',false);},preload(){if(on()&&glOK)load().catch(()=>{});}};
})();
