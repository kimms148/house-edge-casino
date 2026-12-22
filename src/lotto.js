/* ---------- 회원가입: 학생 명단과 학번·이름 비교 ---------- */
let rosT=0;
function rosAsk(){clearTimeout(rosT);const sid=$('#suSid').value.trim(),name=$('#suName').value.trim();const n=$('#suRos');
  if(sid.length!==5||name.length<2){n.hidden=true;return;}rosT=setTimeout(()=>svSend({t:'rostchk',sid,name}),350);}
$('#suSid').addEventListener('input',rosAsk);$('#suName').addEventListener('input',rosAsk);
function rosChkRes(m){const n=$('#suRos');if(m.sid!==$('#suSid').value.trim()||m.name!==$('#suName').value.trim())return;
  if(m.st==='mismatch'){n.className='ros-note bad';n.textContent='⚠️ 학번과 이름이 학생 명단과 맞지 않습니다. 학번과 실명을 다시 확인하세요.';n.hidden=false;}
  else if(m.st==='unknown'){n.className='ros-note bad';n.textContent='⛔ 양정고등학교 2학년 학생이 아닙니다. 학생 명단에 없는 학번이라 가입할 수 없습니다.';n.hidden=false;}
  else if(m.st==='grade'){n.className='ros-note bad';n.textContent='⛔ 양정고등학교 2학년 학생이 아닙니다. 2학년만 가입할 수 있습니다.';n.hidden=false;}
  else if(m.st==='ok'){n.className='ros-note ok';n.textContent='✓ 학생 명단과 일치합니다.';n.hidden=false;}
  else n.hidden=true;}

/* ---------- master: 학생 명단 · 누가 들어왔나 (반별로 폈다 접었다) ---------- */
let ROS=null;const ROS_OPEN=new Set(JSON.parse(LS.get('he.rosOpen','[]')||'[]'));
const ROS_ST={ok:['가입','ok'],wait:['승인 대기','wait'],diff:['이름 다름','diff'],none:['미가입','none']};
function paintRoster(m){if(m)ROS=m;if(!ROS)return;const q=($('#rosQ').value||'').trim();
  const all=ROS.list,joined=all.filter(x=>x.st==='ok'||x.st==='diff').length,on=all.filter(x=>x.on).length;
  $('#rosSum').textContent=all.length?`명단 ${all.length}명 · 가입 ${joined}명 · 승인 대기 ${all.filter(x=>x.st==='wait').length}명 · 미가입 ${all.filter(x=>x.st==='none').length}명 · 지금 접속 ${on}명`:'';
  if(!all.length&&!ROS.extra.length){$('#rosList').innerHTML='<span class="hint">명단이 아직 없습니다. [명단 고치기]에서 붙여 넣으세요.</span>';return;}
  const groups={};for(const x of all){const k=x.sid.slice(1,3);(groups[k]=groups[k]||[]).push(x);}
  const hit=x=>!q||x.sid.includes(q)||x.name.includes(q)||(x.uname||'').includes(q);
  let h=Object.keys(groups).sort().map(k=>{const g=groups[k],vis=g.filter(hit);if(q&&!vis.length)return '';
    const j=g.filter(x=>x.st==='ok'||x.st==='diff').length,open=q||ROS_OPEN.has(k);
    return `<details class="ros-cls" data-k="${k}"${open?' open':''}><summary><b>${+k}반</b><span class="ros-bar"><i style="width:${Math.round(j/g.length*100)}%"></i></span><span class="num">${j} / ${g.length}명 가입</span>${g.some(x=>x.on)?`<span class="ros-on">● ${g.filter(x=>x.on).length}명 접속</span>`:''}</summary>
      <div class="ros-rows">${vis.map(x=>{const s=ROS_ST[x.st];return `<div class="ros-r ${s[1]}"><span class="num">${x.sid}</span><b>${esc(x.name)}</b>${x.st==='diff'?`<small>가입 이름: ${esc(x.uname)}</small>`:''}<span class="sp"></span>${x.on?'<span class="ros-on">● 접속</span>':''}<span class="ros-tag ${s[1]}">${s[0]}</span></div>`;}).join('')}</div></details>`;}).join('');
  // 반별 한눈에 보기: 가입한 학생은 초록색
  const chip=x=>'<span class="ros-chip '+(x.st==='ok'||x.st==='diff'?'ok':x.st)+(x.on?' on':'')+'" title="'+x.sid+' · '+ROS_ST[x.st][0]+(x.on?' · 접속 중':'')+'">'+esc(x.name)+'</span>';
  if(!q&&all.length)h='<div class="ros-grid"><div class="ros-legend"><span class="ros-chip ok">가입</span><span class="ros-chip wait">승인 대기</span><span class="ros-chip none">미가입</span><span class="ros-chip ok on">접속 중</span></div>'+Object.keys(groups).sort().map(k=>{const g=groups[k],j=g.filter(x=>x.st==='ok'||x.st==='diff').length;return '<div class="ros-gr"><b>'+(+k)+'반 <small>'+j+'/'+g.length+'</small></b><div>'+g.map(chip).join('')+'</div></div>';}).join('')+'</div>'+h;
  const ex=ROS.extra.filter(hit);
  if(ex.length)h+=`<details class="ros-cls extra"${q||ROS_OPEN.has('x')?' open':''} data-k="x"><summary><b>⚠️ 명단에 없는 가입자</b><span class="num">${ex.length}명</span></summary><div class="ros-rows">${ex.map(x=>`<div class="ros-r diff"><span class="num">${esc(x.sid)}</span><b>${esc(x.name)}</b><span class="sp"></span>${x.on?'<span class="ros-on">● 접속</span>':''}<span class="ros-tag diff">${x.st==='wait'?'승인 대기':'가입'}</span></div>`).join('')}</div></details>`;
  $('#rosList').innerHTML=h||'<span class="hint">찾는 학생이 없습니다.</span>';}
$('#rosList').addEventListener('toggle',e=>{const d=e.target;if(!d.matches||!d.matches('details.ros-cls')||$('#rosQ').value.trim())return;if(d.open)ROS_OPEN.add(d.dataset.k);else ROS_OPEN.delete(d.dataset.k);LS.set('he.rosOpen',JSON.stringify([...ROS_OPEN]));},true);
$('#rosQ').addEventListener('input',()=>paintRoster());
$('#rosOpenAll').onclick=()=>{if(!ROS)return;ROS.list.forEach(x=>ROS_OPEN.add(x.sid.slice(1,3)));ROS_OPEN.add('x');LS.set('he.rosOpen',JSON.stringify([...ROS_OPEN]));paintRoster();};
$('#rosCloseAll').onclick=()=>{ROS_OPEN.clear();LS.set('he.rosOpen','[]');paintRoster();};
const rosCountTxt=()=>{const n=($('#rosText').value.match(/\d{5}\s*[가-힣]{2,5}/g)||[]).length;$('#rosCount').textContent=n+'명 읽음';};
$('#rosEditBtn').onclick=()=>{const e=$('#rosEdit');e.hidden=!e.hidden;if(!e.hidden){$('#rosText').value=ROS?ROS.list.map(x=>x.sid+' '+x.name).join('\n'):'';rosCountTxt();$('#rosText').focus();}};
$('#rosText').addEventListener('input',rosCountTxt);
$('#rosCancel').onclick=()=>{$('#rosEdit').hidden=true;};
$('#rosSave').onclick=()=>{const t=$('#rosText').value;if(!/\d{5}\s*[가-힣]{2,5}/.test(t)){toast('학번 이름 형식으로 적어 주세요');return;}if(!confirm('학생 명단을 이 내용으로 통째로 바꿀까요?'))return;svSend({t:'adm',op:'roster',text:t});$('#rosEdit').hidden=true;};

/* ---------- 가입 요청에 명단 비교 표시 ---------- */
const _renderReqsRos=renderReqs;renderReqs=function(){_renderReqsRos.apply(this,arguments);
  document.querySelectorAll('#reqList [data-ok]').forEach(b=>{const q=REQS.find(r=>r.sid===b.dataset.ok);if(!q||!q.ros||q.ros==='off'||q.ros==='ok')return;const row=b.closest('.req-row');if(!row||row.querySelector('.ros-warn'))return;
    const w=document.createElement('div');w.className='ros-warn';w.textContent=q.ros==='mismatch'?'⚠️ 명단의 이름과 다릅니다':'⚠️ 학생 명단에 없는 학번입니다';row.firstElementChild.appendChild(w);});};

/* ---------- 로또 4/12 ---------- */
const LT_N=12;
const LT={st:null,sel:[],playing:false,seen:LS.get('he.ltSeen','')};
const LT_RANK={4:'🏆 1등',3:'🎉 2등',2:'✨ 3등'};
const LT_COL=['','#e8c15a','#e3803a','#d9534f','#c2477f','#8d5bc9','#4f7fd9','#38a7b8','#4bb27a','#9bbf3c','#b9b2a5','#e06aa8','#5fc4e8'];
const ltBall=(n,cls)=>`<span class="lt-ball c${n} ${cls||''}"><span>${n}</span></span>`;
const ltWait=ms=>new Promise(r=>setTimeout(r,ms));
const ltShuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const ltSlot=id=>{if(id.length<=10)return '오후 1시';const h=+id.slice(11,13);return h===0?'자정':h===6?'오전 6시':h===12?'낮 12시':h===18?'오후 6시':h+'시';};
const ltDay=id=>{const [y,mo,d]=id.split('-');return (+mo)+'월 '+(+d)+'일 '+ltSlot(id);};
// 소리: 기존 효과음 설정(켜기/끄기)을 따른다
function lt(f,t,d,type,v,f2){if(!SFX.on)return;const ac=sfxCtx();if(!ac)return;tone(ac,ac.destination,f,ac.currentTime+t,d,type||'sine',v,f2);}
const ltClick=()=>lt(1500,0,.05,'square',.05);
const ltPop=n=>{lt(420+n*40,0,.12,'triangle',.25,900+n*60);lt(1800,.02,.08,'sine',.08);};
const ltHit=()=>[784,988,1319].forEach((f,i)=>lt(f,i*.07,.25,'triangle',.18));
const ltRoll=dur=>{for(let t=0;t<dur;t+=.055)lt(110+Math.random()*30,t,.05,'square',.03+.05*t/dur);};
const ltJack=()=>{[523,659,784,1047,1319,1568,2093].forEach((f,i)=>lt(f,i*.08,.5,'triangle',.18));[1047,1319,1568].forEach(f=>lt(f,.7,1.4,'triangle',.12));if(typeof sfxCoins==='function')setTimeout(()=>sfxCoins(18),400);};
const ltWin=()=>{[659,784,1047].forEach((f,i)=>lt(f,i*.09,.35,'triangle',.18));if(typeof sfxCoins==='function')setTimeout(()=>sfxCoins(8),300);};
const ltLose=()=>{lt(330,0,.25,'sine',.15);lt(247,.2,.45,'sine',.12,220);};

$('#ltPick').innerHTML=Array.from({length:LT_N},(_,i)=>`<button type="button" data-n="${i+1}" aria-pressed="false" aria-label="${i+1}번">${ltBall(i+1)}</button>`).join('');
function ltMineCnt(){return LT.st?LT.st.mine.length:0;}
function ltPaintPick(){document.querySelectorAll('#ltPick button').forEach(b=>{const on=LT.sel.includes(+b.dataset.n);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  $('#ltCnt').textContent=LT.sel.length+' / 4';const st=LT.st;
  const full=st&&ltMineCnt()>=st.max,off=st&&!st.on;
  const ed=LT.edit&&st&&st.mine.find(t=>t.id===LT.edit);if(LT.edit&&!ed)LT.edit=null;
  $('#ltBuy').disabled=!st||LT.sel.length!==4||(!ed&&(full||off));
  $('#ltBuy').textContent=ed?'이 번호로 바꾸기':off?'판매 중지':full?'이번 회차는 다 샀습니다':'구매하기';
  const cx=$('#ltEditX');if(cx)cx.hidden=!ed;}
$('#ltPick').addEventListener('click',e=>{const b=e.target.closest('[data-n]');if(!b)return;const n=+b.dataset.n;
  if(LT.sel.includes(n))LT.sel=LT.sel.filter(x=>x!==n);else if(LT.sel.length<4)LT.sel.push(n);else{b.animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:180});return;}
  ltClick();ltPaintPick();});
$('#ltAuto').onclick=async()=>{LT.sel=[];ltPaintPick();for(const n of ltShuf(Array.from({length:LT_N},(_,i)=>i+1)).slice(0,4)){await ltWait(110);LT.sel.push(n);ltClick();ltPaintPick();}};
$('#ltClr').onclick=()=>{LT.sel=[];ltPaintPick();};
$('#ltBuy').onclick=()=>{if(LT.sel.length!==4||!LT.st)return;if(LT.edit){const ns=LT.sel.slice().sort((a,b)=>a-b);if(!confirm('이 로또의 번호를 바꿀까요?\n새 번호: '+ns.join(' · ')))return;$('#ltBuy').disabled=true;svSend({t:'lottoedit',id:LT.edit,nums:LT.sel});return;}if(!confirm(`로또 한 장을 ${fmt(LT.st.price)}에 살까요?\n번호: ${LT.sel.slice().sort((a,b)=>a-b).join(' · ')}`))return;$('#ltBuy').disabled=true;svSend({t:'lottobuy',nums:LT.sel});};
// 산 로또 번호 수정: [번호 수정]을 누르면 위 번호판에 그 번호가 올라오고, 고친 뒤 [이 번호로 바꾸기]
$('#ltMine').addEventListener('click',e=>{const b=e.target.closest('[data-ed]');if(!b||!LT.st)return;const t=LT.st.mine.find(x=>x.id===b.dataset.ed);if(!t)return;
  if(LT.edit===t.id){LT.edit=null;LT.sel=[];}else{LT.edit=t.id;LT.sel=t.n.slice();}ltPaint();ltPaintPick();const pk=$('#ltPick');if(pk&&LT.edit)pk.scrollIntoView({behavior:'smooth',block:'center'});});
function ltEditCancel(){LT.edit=null;LT.sel=[];ltPaint();ltPaintPick();}
$('#ltEditX').onclick=ltEditCancel;
function ltErr(msg){const e=$('#ltErr');e.textContent=msg;e.hidden=false;clearTimeout(e._t);e._t=setTimeout(()=>e.hidden=true,5000);ltPaintPick();}
function ltTkHTML(t,i,draw){const m=draw?t.n.filter(x=>draw.includes(x)).length:null;
  const st=t.paid==='lost'?' <small class="lt-lost">사라짐</small>':t.paid===true&&t.pay?' <small class="lt-got">받음'+(t.bonus?' +'+fmt(t.bonus):'')+'</small>':'';
  const res=m==null?'':LT_RANK[m]?`<span class="res ${m===4?'j':'w'}">${LT_RANK[m]}${t.pay!=null?' +'+fmt(t.pay):''}${st}</span>`:`<span class="res l">${m}개 · 꽝</span>`;
  const eb=draw?'':`<button type="button" class="lt-edit${LT.edit===t.id?' on':''}" data-ed="${t.id}">${LT.edit===t.id?'수정 중':'번호 수정'}</button>`;
  return `<div class="lt-tk" data-i="${i}"><span class="no">No.${String(i+1).padStart(2,'0')}</span><span class="bs">${t.n.map(n=>ltBall(n,draw?(draw.includes(n)?'hit':'miss'):'')).join('')}</span><span class="pr">${fmt(t.p)}</span>${res}${eb}</div>`;}
function ltPaint(){const st=LT.st;if(!st)return;
  $('#ltPrice').innerHTML=`한 장 <b class="num">${fmt(st.price)}</b> · 한 회차 ${st.max}장까지`;
  $('#ltMineN').textContent=`(${ltDay(st.drawId)} 추첨 · ${st.mine.length}/${st.max}장)`;
  $('#ltMine').innerHTML=st.mine.length?st.mine.map((t,i)=>ltTkHTML(t,i)).join(''):'<p class="hint">이번 회차에 산 로또가 없습니다. 위에서 번호를 골라 사 보세요.</p>';
  const hideL=st.last&&st.last.liveEnd>svNow()&&LT.watched!==st.last.id;
  if(hideL){$('#ltLast').innerHTML='<p class="lt-hide">🔴 지금 LIVE 추첨 방송 중입니다. 결과는 방송에서 확인하세요.</p>';}
  else if(st.last){const L=st.last;$('#ltLast').innerHTML=`<div class="lt-lastnums"><span class="hint">${ltDay(L.id)} 당첨 번호</span><div>${L.nums.slice().sort((a,b)=>a-b).map(n=>ltBall(n)).join('')}</div></div>`+
      (L.mine.length?`<div class="lt-tks">${L.mine.map((t,i)=>ltTkHTML(t,i,L.nums)).join('')}</div>`:'<p class="hint">이 회차에는 로또를 사지 않았습니다.</p>')+(()=>{const c=ltClaimable();if(c)return `<div class="lt-claimbox"><button type="button" class="lt-buy" id="ltLastClaim">🎁 당첨금 ${fmt(c.pay)} 받기</button><span>남은 시간 <b class="num" id="ltLastClaimLeft">${ltMMSS(c.deadline-svNow())}</b></span><p>${ltWarnTxt()}</p></div>`;const lost=L.mine.filter(t=>t.paid==='lost').reduce((a,t)=>a+t.pay,0);const bon=L.mine.reduce((a,t)=>a+(t.bonus||0),0);return (lost?`<p class="lt-lostmsg">⏰ 2시간 안에 받지 않아 당첨금 ${fmt(lost)}이 같은 등수에게 넘어갔습니다.</p>`:'')+(bon?`<p class="lt-bonusmsg">🎁 같은 등수가 받지 않은 몫 ${fmt(bon)}을 더 받았습니다.</p>`:'');})()+`<button type="button" class="abtn" id="ltReplay" style="margin-top:10px">▶ 추첨 방송 다시 보기</button>`;
    $('#ltReplay').onclick=()=>ltPlay(L.id,L.nums,L.mine,true);const lc=$('#ltLastClaim');if(lc)lc.onclick=()=>ltClaim(L.id);}
  const HS=hideL?st.hist.filter(h=>h.id!==st.last.id):st.hist;
  $('#ltHist').innerHTML=HS.length?HS.map(h=>`<div class="lt-hrow"><span class="hint">${ltDay(h.id)}</span><span>${h.nums.slice().sort((a,b)=>a-b).map(n=>ltBall(n)).join('')}</span></div>`).join(''):'<p class="hint">아직 없습니다.</p>';
  const P=st.pools,tx=st.tax;
  $('#ltOdds').innerHTML=`<thead><tr><th>등수</th><th class="n">확률 (한 장)</th><th class="n">상금 (나눠 가짐)</th></tr></thead><tbody>
    <tr class="top"><td>🏆 1등 · 4개</td><td class="n">1 / 495 (0.20%)</td><td class="n">${fmt(P[4])}</td></tr>
    <tr><td>🎉 2등 · 3개</td><td class="n">32 / 495 (6.5%)</td><td class="n">${fmt(P[3])}</td></tr>
    <tr><td>✨ 3등 · 2개</td><td class="n">168 / 495 (33.9%)</td><td class="n">${fmt(P[2])}</td></tr>
    <tr><td>1개 이하</td><td class="n">294 / 495 (59.4%)</td><td class="n">꽝</td></tr></tbody>`;
  $('#ltRule').innerHTML=`같은 등수에 당첨된 로또가 여러 장이면 상금을 <b>장수대로 똑같이 나눕니다</b>. 당첨금에서 <b>세금 ${tx}%</b>를 뗍니다. <br><b class="lt-warnline">${ltWarnTxt()}</b>`;
  $('#ltLiveBig').hidden=!LT.live;
  ltPaintPick();}
function ltTick(){const st=LT.st;if(!st)return;let s=Math.max(0,Math.floor((st.next-svNow())/1000));const p=x=>String(x).padStart(2,'0');
  $('#ltCd').textContent=p(Math.floor(s/3600))+':'+p(Math.floor(s%3600/60))+':'+p(s%60);
  const today=new Date(svNow()+9*3600e3).toISOString().slice(0,10);$('#ltWhen').textContent=(st.drawId.slice(0,10)===today?'오늘 ':'내일 ')+ltSlot(st.drawId)+' 추첨';
  if(s<=0&&!LT.asked){LT.asked=true;setTimeout(()=>{LT.asked=false;svSend({t:'lotto'});},20000);}}
setInterval(()=>{if(view==='lotto')ltTick();},1000);
function svNow(){return Date.now()+(LT.skew||0);}
function ltState(m){const was=LT.st;LT.st=m;ltPaint();ltTick();
  if(m.edited){LT.edit=null;LT.sel=[];ltPaint();ltPaintPick();toast('로또 번호를 바꿨습니다: '+m.edited.n.join(' · '));}
  if(m.bought){LT.sel=[];ltPaintPick();lt(880,0,.08,'triangle',.15);lt(1320,.07,.12,'triangle',.15);toast('로또를 샀습니다: '+m.bought.n.join(' · '));}
  if(m.now)LT.skew=m.now-Date.now();
  if(m.last&&m.last.liveEnd>svNow())ltLive({id:m.last.id,nums:m.last.nums,mine:m.last.mine,liveEnd:m.last.liveEnd});}
function ltDrawMsg(m){LT.st=m.state;ltPaint();ltWarnHide();ltLive(m);}
/* LIVE: 빨간 표시로 알리고, 누른 사람만 방송을 본다 */
function ltLive(m){LT.live=m;document.body.classList.add('lt-is-live');$('#ltLiveBar').hidden=!!LT.playing;$('#ltLiveBig').hidden=false;
  $('#ltLiveMine').textContent=m.mine&&m.mine.length?'· 내 로또 '+m.mine.length+'장':'· 구경하기';
  clearTimeout(LT.liveT);LT.liveT=setTimeout(ltLiveOff,Math.max(5000,m.liveEnd-svNow()+15000));}
function ltLiveOff(){LT.live=null;setTimeout(ltPaint,50);document.body.classList.remove('lt-is-live');$('#ltLiveBar').hidden=true;$('#ltLiveBig').hidden=true;}
function ltEnterLive(){const m=LT.live;if(!m){toast('지금은 LIVE 추첨이 없습니다');return;}if(busy){toast('판이 끝난 뒤에 볼 수 있습니다');return;}$('#ltLiveBar').hidden=true;ltPlay(m.id,m.nums,m.mine,false);}
$('#ltLiveBar').onclick=ltEnterLive;$('#ltLiveBig').onclick=ltEnterLive;
/* 추첨 1분 전: 크게 알린다 */
function ltWarnTick(){const st=LT.st;if(!st)return;const left=st.next-svNow();
  if(left<=60000&&left>0){if(LT.warned!==st.drawId){LT.warned=st.drawId;ltWarnShow();}$('#ltWarnS').textContent=Math.ceil(left/1000);}
  else if(!$('#ltWarn').hidden&&left<=0)ltWarnHide();}
function ltWarnShow(){const w=$('#ltWarn');w.hidden=false;w.classList.remove('min');
  $('#ltWarnMine').textContent=LT.st.mine.length?'내 로또 '+LT.st.mine.length+'장이 추첨에 들어갑니다':'아직 로또를 사지 않았습니다';
  [0,.18,.36].forEach((t,i)=>lt(880+i*220,t,.22,'square',.09));setTimeout(()=>{if(!w.hidden)w.classList.add('min');},7000);if(busy)w.classList.add('min');}
function ltWarnHide(){$('#ltWarn').hidden=true;}
$('#ltWarnX').onclick=e=>{e.stopPropagation();$('#ltWarn').classList.add('min');};
$('#ltWarn').onclick=()=>{if(!busy)show('lotto');};
setInterval(ltWarnTick,1000);

/* 추첨기 드럼 */
const ltCv=$('#ltCan'),ltG=ltCv.getContext('2d');const CX=150,CY=185,R=128,BR=16;
let ltBalls=[],ltMix=0,ltRaf=0;
function ltReset(){ltBalls=Array.from({length:LT_N},(_,i)=>({n:i+1,x:CX+(Math.random()-.5)*120,y:CY+40+Math.random()*60,vx:(Math.random()-.5)*2,vy:0}));}
function ltStep(){for(const b of ltBalls){if(b.out||b.held)continue;b.vy+=.32;
    if(ltMix&&b.y>CY+R*.35&&Math.random()<.22){b.vy-=6+Math.random()*7*ltMix;b.vx+=(Math.random()-.5)*5*ltMix;}
    b.vx*=.995;b.vy*=.995;b.x+=b.vx;b.y+=b.vy;const dx=b.x-CX,dy=b.y-CY,d=Math.hypot(dx,dy),lim=R-BR;
    if(d>lim){const nx=dx/d,ny=dy/d;b.x=CX+nx*lim;b.y=CY+ny*lim;const dot=b.vx*nx+b.vy*ny;b.vx-=1.8*dot*nx;b.vy-=1.8*dot*ny;b.vx*=.92;b.vy*=.92;}}
  for(let i=0;i<ltBalls.length;i++)for(let j=i+1;j<ltBalls.length;j++){const a=ltBalls[i],b=ltBalls[j];if(a.out||b.out||a.held||b.held)continue;
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.01;if(d<BR*2){const o=(BR*2-d)/2,nx=dx/d,ny=dy/d;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
      const p=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(p>0){a.vx-=p*nx;a.vy-=p*ny;b.vx+=p*nx;b.vy+=p*ny;}}}}
const ltShade=hex=>{const v=parseInt(hex.slice(1),16);return `rgb(${(v>>16)*.45|0},${(v>>8&255)*.45|0},${(v&255)*.45|0})`;};
function ltDrawBall(x,y,n){const g=ltG,c=LT_COL[n],gr=g.createRadialGradient(x-BR*.35,y-BR*.4,BR*.1,x,y,BR);gr.addColorStop(0,'#fff');gr.addColorStop(.25,c);gr.addColorStop(1,ltShade(c));
  g.fillStyle=gr;g.beginPath();g.arc(x,y,BR,0,7);g.fill();g.fillStyle='rgba(255,255,255,.88)';g.beginPath();g.arc(x,y,BR*.5,0,7);g.fill();
  g.fillStyle='#151515';g.font=`500 ${Math.round(BR*.85)}px "DM Mono",monospace`;g.textAlign='center';g.textBaseline='middle';g.fillText(n,x,y+1);}
function ltRender(){const g=ltG;g.clearRect(0,0,300,330);
  g.fillStyle='#2a2216';g.beginPath();g.moveTo(CX-70,CY+R+6);g.lineTo(CX+70,CY+R+6);g.lineTo(CX+95,330);g.lineTo(CX-95,330);g.fill();
  const gl=g.createRadialGradient(CX-40,CY-60,10,CX,CY,R);gl.addColorStop(0,'rgba(255,255,255,.10)');gl.addColorStop(.7,'rgba(255,255,255,.03)');gl.addColorStop(1,'rgba(255,255,255,.12)');
  g.fillStyle=gl;g.beginPath();g.arc(CX,CY,R,0,7);g.fill();g.fillStyle='rgba(255,255,255,.08)';g.fillRect(CX-23,0,46,CY-R+4);
  for(const b of ltBalls)if(!b.out)ltDrawBall(b.x,b.y,b.n);
  g.strokeStyle='rgba(201,165,96,.75)';g.lineWidth=4;g.beginPath();g.arc(CX,CY,R+2,0,7);g.stroke();
  g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=6;g.beginPath();g.arc(CX,CY,R-10,Math.PI*1.1,Math.PI*1.45);g.stroke();
  g.fillStyle=ltMix?'#ff6a6a':'#3c4a42';g.beginPath();g.arc(CX,CY+R+16,5,0,7);g.fill();}
function ltLoop(){ltStep();ltRender();ltRaf=requestAnimationFrame(ltLoop);}

/* 추첨 방송 */
async function ltPull(n,idx,last,tks,sk){const b=ltBalls.find(x=>x.n===n);b.held=true;
  if(!sk.v){const sx=b.x,sy=b.y,ex=CX,ey=CY-R+BR,T=last?900:620,t0=performance.now();
    await new Promise(res=>{const f=now=>{const k=Math.min(1,(now-t0)/T),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;b.x=sx+(ex-sx)*e;b.y=sy+(ey-sy)*e;if(k<1&&!sk.v)requestAnimationFrame(f);else res();};requestAnimationFrame(f);});
    await new Promise(res=>{const t1=performance.now();const f=now=>{const k=Math.min(1,(now-t1)/320);b.y=ey-k*(ey+10);if(k<1&&!sk.v)requestAnimationFrame(f);else res();};requestAnimationFrame(f);});}
  b.out=true;const slot=document.querySelectorAll('#ltSlots .lt-slot')[idx];
  if(!sk.v){const sr=slot.getBoundingClientRect(),cr=ltCv.getBoundingClientRect(),sc=cr.width/300,ox=cr.left+CX*sc;
    const fl=document.createElement('div');fl.className='lt-flyer';fl.innerHTML=ltBall(n);$('#ltShow').appendChild(fl);fl.style.left=(ox-26)+'px';fl.style.top=(cr.top-30)+'px';
    await ltWait(20);fl.style.transform=`translate(${sr.left+sr.width/2-ox}px,${sr.top+sr.height/2-cr.top+4}px) scale(1.15)`;await ltWait(700);fl.remove();}
  slot.innerHTML=ltBall(n);if(!sk.v)ltPop(n);
  let any=false;document.querySelectorAll('#ltShowTks .lt-tk').forEach(el=>{const t=tks[+el.dataset.i];if(t&&t.n.includes(n)){any=true;el.querySelectorAll('.lt-ball').forEach(x=>{if(+x.textContent===n)x.classList.add('hit');});}});
  if(any){slot.classList.add('hit');if(!sk.v)setTimeout(ltHit,160);}}
async function ltPlay(id,nums,tks,replay){if(LT.playing)return;LT.playing=true;LT.watched=id;LT.showId=id;const sk={v:false};LT.sk=sk;
  if(!replay){LT.seen=id;LS.set('he.ltSeen',id);}
  const box=$('#ltShow');box.hidden=false;document.body.classList.add('lt-open');$('#ltResult').classList.remove('on');
  $('#ltShowT').textContent=ltDay(id)+' 로또 추첨'+(replay?' · 다시 보기':'');$('#ltShow').classList.toggle('replay',!!replay);$('#ltLiveBar').hidden=true;
  $('#ltShowTks').innerHTML=tks.length?tks.map((t,i)=>ltTkHTML(t,i)).join(''):'<p class="hint" style="text-align:center">이번 회차에는 산 로또가 없습니다. 구경만 하세요.</p>';
  $('#ltSlots').innerHTML='<div class="lt-slot"><span class="q">?</span></div>'.repeat(4);
  ltReset();cancelAnimationFrame(ltRaf);ltLoop();const cap=$('#ltCap');cap.className='lt-cap';
  const W=ms=>sk.v?Promise.resolve():ltWait(ms);
  for(const s of ['3','2','1']){if(sk.v)break;cap.textContent=s;cap.classList.add('gold');lt(s==='1'?880:660,0,.15,'square',.08);await W(650);}
  cap.textContent='공을 섞는 중…';cap.classList.remove('gold');ltMix=1;if(!sk.v)ltRoll(2.2);await W(2300);
  for(let i=0;i<4;i++){const last=i===3;cap.textContent=last?'마지막 공…!':(i+1)+'번째 공';cap.classList.toggle('gold',last);
    if(last){ltMix=1.4;if(!sk.v)ltRoll(1.8);await W(1900);}else{ltMix=.8;await W(900);}
    ltMix=.25;await ltPull(nums[i],i,last,tks,sk);await W(last?500:650);}
  ltMix=0;cap.textContent='당첨 번호: '+nums.slice().sort((a,b)=>a-b).join(' · ');cap.classList.add('gold');
  await W(700);ltResult(nums,tks);}
function ltResult(nums,tks){let best=0,pay=0,gross=0,spent=0;
  document.querySelectorAll('#ltShowTks .lt-tk').forEach(el=>{const t=tks[+el.dataset.i];el.outerHTML=ltTkHTML(t,+el.dataset.i,nums);});
  for(const t of tks){const m=t.n.filter(n=>nums.includes(n)).length;best=Math.max(best,m);pay+=t.pay||0;gross+=t.gross||0;spent+=t.p;}
  const tax=gross-pay,taxL=gross?`<p class="hint">상금 ${fmt(gross)} − 세금 ${fmt(tax)}</p>`:'';
  const cp=(()=>{const c=ltClaimable();return c&&c.id===LT.showId?c.pay:0;})();const after=cp?`<p class="lt-rwarn">${ltWarnTxt()}</p>`:pay?(tks.some(t=>t.paid==='lost')?'<p class="lt-lostmsg">⏰ 2시간이 지나 당첨금이 같은 등수에게 넘어갔습니다.</p>':'<p class="hint">✅ 이미 받은 당첨금입니다.</p>'):'';
  const b=$('#ltRbox'),close=cp?`<button type="button" class="lt-buy lt-claimbtn" id="ltRClaim" style="margin-top:14px">🎁 ${fmt(cp)} 받기</button><button type="button" class="lt-later" id="ltRClose">나중에 받기 (2시간 안에)</button>`:`<button type="button" class="lt-buy" id="ltRClose" style="margin-top:14px">닫기</button>`,sp=`<p class="hint">산 로또 ${tks.length}장 · ${fmt(spent)}</p>`;
  if(!tks.length){b.className='lt-rbox';b.innerHTML=`<div class="eyebrow">RESULT</div><div class="big lt-rnums">${nums.slice().sort((a,b)=>a-b).map(n=>ltBall(n)).join('')}</div><p class="hint">이번 회차 당첨 번호입니다.</p>${close}`;}
  else if(best===4){b.className='lt-rbox jack';b.innerHTML=`<div class="eyebrow">JACKPOT · 1등</div><div class="big">🏆 4개 모두 적중!</div><div class="amt num">+${fmt(pay)}</div>${taxL}${sp}${after}${close}`;ltJack();ltCelebrate(3);}
  else if(best===3){b.className='lt-rbox gold2';b.innerHTML=`<div class="eyebrow">WINNER · 2등</div><div class="big">🎉 3개 적중!</div><div class="amt num">+${fmt(pay)}</div>${taxL}${sp}${after}${close}`;ltWin();ltCelebrate(2);}
  else if(best===2){b.className='lt-rbox';b.innerHTML=`<div class="eyebrow">WINNER · 3등</div><div class="big">✨ 2개 적중</div><div class="amt num">+${fmt(pay)}</div>${taxL}${sp}${after}${close}`;ltWin();ltCelebrate(1);}
  else{b.className='lt-rbox lose';b.innerHTML=`<div class="eyebrow">RESULT</div><div class="big">꽝</div><p class="hint" style="font-size:15px">가장 많이 맞힌 개수: ${best}개</p><p class="hint">로또 ${tks.length}장에 쓴 ${fmt(spent)}는 하우스가 가져갔습니다.</p>${close}`;ltLose();}
  $('#ltResult').classList.add('on');
  const closeShow=()=>{$('#ltResult').classList.remove('on');$('#ltShow').hidden=true;document.body.classList.remove('lt-open','lt-flash');cancelAnimationFrame(ltRaf);LT.playing=false;ltPaint();};
  $('#ltRClose').onclick=closeShow;$('#ltRClose').id='ltRClose2';const rc=$('#ltRClaim');if(rc)rc.onclick=()=>ltClaim(LT.showId);}
/* 당첨 연출: 등수가 높을수록 화려하게 (화면 번쩍 + 폭죽 + 금화 비) */
function ltCelebrate(lv){if(lv>=2){document.body.classList.remove('lt-flash');void document.body.offsetWidth;document.body.classList.add('lt-flash');}
  ltConfetti(lv===3?320:lv===2?160:80,lv>=2);
  const bursts=lv===3?9:lv===2?4:1;for(let i=1;i<bursts;i++)setTimeout(()=>{ltBurst(innerWidth*(Math.random()<.5?.06+Math.random()*.2:.74+Math.random()*.2),innerHeight*(.12+Math.random()*.6),lv===3?70:45);if(lv>=2)lt(200+Math.random()*100,0,.25,'sawtooth',.05,60);},i*420);
  if(lv===3)for(let i=0;i<6;i++)setTimeout(()=>ltCoinRain(40),600+i*700);}
function ltBurst(x,y,n){ltSizeFx2();const cols=['#ffd36b','#ff6a6a','#7ef0a6','#6aa8ff','#ff9f43','#ffffff','#c77dff'];const c=cols[Math.floor(Math.random()*cols.length)];
  for(let i=0;i<n;i++){const a=Math.PI*2*i/n,sp=4+Math.random()*5;ltParts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:3+Math.random()*3,c:Math.random()<.3?'#fff':c,a:0,va:0,life:60,spark:true});}
  if(!ltFxOn){ltFxOn=true;requestAnimationFrame(ltFxLoop);}}
function ltCoinRain(n){ltSizeFx2();for(let i=0;i<n;i++)ltParts.push({x:Math.random()*innerWidth,y:-20-Math.random()*200,vx:(Math.random()-.5)*2,vy:Math.random()*3,r:Math.random()*5+6,c:'#e8c15a',a:Math.random()*6,va:(Math.random()-.5)*.3,life:0,coin:true});
  if(!ltFxOn){ltFxOn=true;requestAnimationFrame(ltFxLoop);}}
function ltSizeFx2(){if(ltFx.width!==Math.round(innerWidth*devicePixelRatio))ltSizeFx();}
$('#ltSkip').onclick=()=>{if(LT.sk)LT.sk.v=true;};

/* 색종이 · 금화 */
const ltFx=$('#ltFx'),ltFg=ltFx.getContext('2d');let ltParts=[],ltFxOn=false;
function ltSizeFx(){ltFx.width=innerWidth*devicePixelRatio;ltFx.height=innerHeight*devicePixelRatio;ltFg.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);}
function ltConfetti(n,gold){ltSizeFx();const cols=gold?['#ffd36b','#fff1b8','#ff9f43','#e8c15a','#ffffff']:['#7ef0a6','#4f7fd9','#e8c15a','#d9534f','#c2477f'];
  for(let i=0;i<n;i++)ltParts.push({x:innerWidth/2+(Math.random()-.5)*160,y:innerHeight*.42,vx:(Math.random()-.5)*16,vy:-Math.random()*16-5,r:Math.random()*6+4,c:cols[i%cols.length],a:Math.random()*6,va:(Math.random()-.5)*.4,life:0,coin:gold&&Math.random()<.35});
  if(!ltFxOn){ltFxOn=true;requestAnimationFrame(ltFxLoop);}}
function ltFxLoop(){const g=ltFg;g.clearRect(0,0,innerWidth,innerHeight);ltParts=ltParts.filter(p=>p.life<220&&p.y<innerHeight+40);for(const p of ltParts)if(p.spark){p.vx*=.96;p.vy*=.96;}
  for(const p of ltParts){p.life++;p.vy+=.32;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.a+=p.va;g.save();g.translate(p.x,p.y);g.rotate(p.a);g.globalAlpha=Math.min(1,(220-p.life)/40);
    if(p.spark){g.fillStyle=p.c;g.beginPath();g.arc(0,0,p.r,0,7);g.fill();}
    else if(p.coin){g.fillStyle='#e8c15a';g.beginPath();g.ellipse(0,0,p.r*1.3,p.r*1.3*Math.abs(Math.cos(p.a*2)),0,0,7);g.fill();g.strokeStyle='#8a6a20';g.stroke();}
    else{g.fillStyle=p.c;g.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);}g.restore();}
  if(ltParts.length)requestAnimationFrame(ltFxLoop);else{ltFxOn=false;g.clearRect(0,0,innerWidth,innerHeight);}}

/* ---------- 당첨금 받기: 추첨 후 2시간 안에 [받기]를 눌러야 들어온다 ---------- */
const ltWarnTxt=()=>`⚠️ 당첨금은 추첨 후 <b>2시간 안에 [받기]</b>를 눌러야 들어옵니다. 2시간이 지나면 받을 수 없고, 내 몫은 <b>같은 등수에서 받기를 누른 사람</b>이 모두 가져갑니다.`;
// 지금 받을 수 있는 당첨금 (받지 않은 당첨 표의 합)
function ltClaimable(){const st=LT.st;if(!st||!st.last)return null;const L=st.last;if(L.expired||svNow()>L.deadline)return null;
  const pay=L.mine.filter(t=>t.paid===false&&t.pay).reduce((a,t)=>a+t.pay,0);return pay?{id:L.id,pay,deadline:L.deadline,m:Math.max(...L.mine.filter(t=>t.paid===false&&t.pay).map(t=>t.m))}:null;}
const ltMMSS=ms=>{const s=Math.max(0,Math.floor(ms/1000)),p=x=>String(x).padStart(2,'0');return (s>=3600?Math.floor(s/3600)+':':'')+p(Math.floor(s/60)%60)+':'+p(s%60);};
function ltClaim(id){if(LT.claiming)return;LT.claiming=true;svSend({t:'lottoclaim',id:id||(LT.st&&LT.st.last&&LT.st.last.id)});setTimeout(()=>LT.claiming=false,3000);}
function ltClaimed(m){LT.claiming=false;
  if(m.ok){toast((LT_RANK[m.m]||'')+' 로또 당첨금 '+fmt(m.pay)+'을 받았습니다');if(typeof sfxCoins==='function')sfxCoins(m.m===4?24:12);ltConfetti(60,true);
    if($('#ltResult').classList.contains('on'))$('#ltRClose2')&&$('#ltRClose2').click();}
  else toast(m.msg||'받을 수 없습니다');}
function ltHeir(m){toast('🎁 같은 등수가 받지 않은 로또 당첨금 '+fmt(m.pay)+'이 더 들어왔습니다');ltConfetti(80,true);if(typeof sfxCoins==='function')sfxCoins(20);}
function ltClaimTick(){const c=ltClaimable(),bar=$('#ltClaimBar');
  if(!c||LT.playing){bar.hidden=true;}else{bar.hidden=false;const left=c.deadline-svNow();$('#ltClaimAmt').textContent=fmt(c.pay);$('#ltClaimLeft').textContent=ltMMSS(left);bar.classList.toggle('urgent',left<10*60e3);}
  const lb=$('#ltLastClaimLeft');if(lb&&c)lb.textContent=ltMMSS(c.deadline-svNow());}
setInterval(ltClaimTick,1000);
$('#ltClaimBar').onclick=()=>{if(busy){toast('판이 끝난 뒤에 받을 수 있습니다');return;}ltClaim();};
function ltPaid(m){toast((LT_RANK[m.m]||'')+' 로또 당첨금 '+fmt(m.pay)+'이 들어왔습니다');if(typeof sfxCoins==='function')sfxCoins(m.m===4?24:12);}
/* 화면 연결 */
const _showLt=show;show=function(v){_showLt.apply(this,arguments);if(view==='lotto'){if(!LT.st)svSend({t:'lotto'});ltPaint();ltTick();}};
const _enterPlayerLt=enterPlayer;enterPlayer=function(){_enterPlayerLt.apply(this,arguments);LT.st=null;svSend({t:'lotto'});};

/* ---------- 관리자: 로또 현황 · 참여자 · 설정 · 조작 ---------- */
const RIG_LAB={random:'조작 없음 (무작위)',fixed:'번호 직접 정하기',nojack:'1등 안 나오게',min:'당첨금 가장 적게',max:'당첨금 가장 많게'};
function paintLtAdm(m){const st=m;LT.adm=m;
  $('#ltAdmNow').innerHTML=`<div class="lt-adm-k"><span>${ltDay(st.drawId)} 추첨</span><b class="num">${st.sold}장</b><small>${st.buyers}명 참여</small></div>
    <details class="lt-adm-tk" open><summary>참여한 학생의 로또 (${st.list.length}장)</summary>${st.list.length?'<div class="lt-adm-rows">'+st.list.map(x=>`<div><span class="num">${esc(x.sid)}</span><b>${esc(x.name)}</b><span class="bs">${x.n.map(n=>ltBall(n)).join('')}</span><small>${fmt(x.p)}</small></div>`).join('')+'</div>':'<p class="hint">아직 아무도 사지 않았습니다.</p>'}</details>`;
  const L=st.last;$('#ltAdmLast').innerHTML=L?`<h4>지난 추첨 · ${ltDay(L.id)} ${L.rigged?'<span class="lt-rigged">조작: '+esc(RIG_LAB[L.rigged]||L.rigged)+'</span>':''}</h4><div class="lt-lastnums">${L.nums.slice().sort((a,b)=>a-b).map(n=>ltBall(n)).join('')}</div>
    <p class="hint">${L.sold}장 판매 · 받은 돈 ${fmt(L.take)} · 1등 ${L.cnt?L.cnt[4]:0}장 · 2등 ${L.cnt?L.cnt[3]:0}장 · 3등 ${L.cnt?L.cnt[2]:0}장 · 당첨금 ${fmt(L.payout)} (세금 ${fmt(L.tax||0)}) · 받아 감 ${fmt(L.claimed||0)}${L.expired?' · 미수령 '+fmt(L.lost||0)+' (같은 등수에게 '+fmt(L.moved||0)+(L.house?', 하우스 '+fmt(L.house):'')+')':' · 받기 마감 '+new Date(L.deadline).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})}</p>
    ${L.list.length?'<details class="lt-adm-tk"><summary>지난 회차 참여자 결과</summary><div class="lt-adm-rows">'+L.list.map(x=>`<div><span class="num">${esc(x.sid)}</span><b>${esc(x.name)}</b><span class="bs">${x.n.map(n=>ltBall(n,L.nums.includes(n)?'hit':'miss')).join('')}</span><small>${LT_RANK[x.m]?LT_RANK[x.m]+' +'+fmt(x.pay)+(x.paid==='lost'?' · <b class="lt-lost">미수령 → 같은 등수</b>':x.paid===true?' · <b class="lt-got">받음'+(x.bonus?' +'+fmt(x.bonus):'')+'</b>':' · 아직 안 받음'):x.m+'개 꽝'}</small></div>`).join('')+'</div></details>':''}`:'<p class="hint">아직 추첨한 적이 없습니다.</p>';
  const r=st.rig||{mode:'random'};$('#ltRigNow').innerHTML=r.mode==='random'?'지금: 조작 없음':'<b class="lt-rigged">지금: '+esc(RIG_LAB[r.mode])+(r.nums?' → '+r.nums.join(' · '):'')+'</b> (다음 추첨 한 번만)';
  $('#ltRigReset').hidden=r.mode==='random';if(!LT.rigTouched){$('#ltRigMode').value=r.mode;LT.rigSel=(r.nums||[]).slice();ltRigPaint();}}
$('#ltRigPick').innerHTML=Array.from({length:LT_N},(_,i)=>`<button type="button" data-n="${i+1}">${ltBall(i+1)}</button>`).join('');
LT.rigSel=[];
function ltRigPaint(){document.querySelectorAll('#ltRigPick button').forEach(b=>b.classList.toggle('on',(LT.rigSel||[]).includes(+b.dataset.n)));$('#ltRigPick').hidden=$('#ltRigMode').value!=='fixed';}
$('#ltRigPick').addEventListener('click',e=>{const b=e.target.closest('[data-n]');if(!b)return;const n=+b.dataset.n;LT.rigTouched=true;if(LT.rigSel.includes(n))LT.rigSel=LT.rigSel.filter(x=>x!==n);else if(LT.rigSel.length<4)LT.rigSel.push(n);ltRigPaint();});
$('#ltRigMode').onchange=()=>{LT.rigTouched=true;ltRigPaint();};
$('#ltRigReset').onclick=()=>{LT.rigTouched=false;LT.rigSel=[];$('#ltRigMode').value='random';ltRigPaint();svSend({t:'adm',op:'lottorig',mode:'random',nums:[]});};
$('#ltRigSave').onclick=()=>{const mode=$('#ltRigMode').value;if(mode==='fixed'&&LT.rigSel.length!==4){toast('번호 4개를 고르세요');return;}LT.rigTouched=false;svSend({t:'adm',op:'lottorig',mode,nums:LT.rigSel});};
function syncLtOps(){if(!SETTINGS)return;const set=(id,v)=>{const e=$(id);if(e&&e!==document.activeElement&&v!=null)e.value=v;};
  set('#ltAdmPrice',SETTINGS.lottoPrice);set('#ltAdmMax',SETTINGS.lottoMax);set('#ltAdmTax',SETTINGS.lottoTax);set('#ltAdmP4',SETTINGS.lottoP4);set('#ltAdmP3',SETTINGS.lottoP3);set('#ltAdmP2',SETTINGS.lottoP2);
  const o=$('#ltAdmOn');if(o)o.checked=SETTINGS.lottoOn!==false;}
const _syncOpsLt=syncOps;syncOps=function(){_syncOpsLt.apply(this,arguments);syncLtOps();};
$('#ltAdmSave').onclick=()=>{const g=id=>Math.floor(+$(id).value);const m={t:'adm',op:'settings',lottoPrice:g('#ltAdmPrice'),lottoMax:g('#ltAdmMax'),lottoTax:g('#ltAdmTax'),lottoP4:g('#ltAdmP4'),lottoP3:g('#ltAdmP3'),lottoP2:g('#ltAdmP2')};
  if(!(m.lottoPrice>=100)||!(m.lottoMax>=1)||!(m.lottoTax>=0&&m.lottoTax<=100)){toast('값을 확인하세요');return;}svSend(m);};
$('#ltAdmOn').onchange=e=>svSend({t:'adm',op:'settings',lottoOn:e.target.checked});
