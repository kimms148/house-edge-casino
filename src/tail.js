
/* ---------------- lobby ---------------- */
const ART={
  coin:`<div class="mini-coin">앞</div>`,
  rps:`<div class="mini-glyph">✌️</div>`,
  horse:`<div class="mini-glyph" style="transform:scaleX(-1)">🏇</div>`,
  snail:`<div class="mini-glyph" style="transform:scaleX(-1)">🐌</div>`,
  oddeven:`<div class="mini-dice"><div class="die" style="width:48px;height:48px;padding:7px;border-radius:9px">${'<i></i>'.repeat(9)}</div><div class="die" style="width:48px;height:48px;padding:7px;border-radius:9px">${'<i></i>'.repeat(9)}</div></div>`,
  baccarat:`<div class="mini-cards"><span>A♠</span><span>9♥</span></div>`,
  slot:`<div class="mini-slot"><span>7</span><span>7</span><span>7</span></div>`,
  blackjack:`<div class="mini-cards"><span>A♣</span><span style="color:#16110f">K♠</span></div>`,
  roulette:`<svg width="86" height="86" viewBox="0 0 100 100" aria-hidden="true">${Array.from({length:18},(_,i)=>{const a0=i*20*Math.PI/180,a1=(i+1)*20*Math.PI/180;return `<path d="M50 50 L${50+46*Math.cos(a0)} ${50+46*Math.sin(a0)} A46 46 0 0 1 ${50+46*Math.cos(a1)} ${50+46*Math.sin(a1)} Z" fill="${i===0?'#2f6b45':i%2?'#9d2a20':'#16181a'}" stroke="#8a6a32" stroke-width=".6"/>`;}).join('')}<circle cx="50" cy="50" r="26" fill="#1c1e21" stroke="#8a6a32"/><circle cx="50" cy="50" r="7" fill="#a8823f"/><circle cx="74" cy="22" r="4" fill="#eeeae2"/></svg>`,
  crash:`<svg width="140" height="76" viewBox="0 0 150 80"><path d="M5 75 Q 90 72 140 10" stroke="#c9a560" stroke-width="3" fill="none"/><circle cx="140" cy="10" r="5" fill="#d9d3c8"/><text x="10" y="30" font-family="DM Mono, monospace" font-size="18" fill="#d9d3c8">2.41x</text></svg>`
};
$('#games').innerHTML=GIDS.map((id,i)=>`<button type="button" class="gcard" data-g="${id}"><div class="gart">${ART[id]}<span class="gkey">${String(i+1).padStart(2,'0')}</span></div><div class="gbody"><h3>${META[id].name}</h3><p>${META[id].desc}</p><div class="gmeta"><span>${META[id].pay}</span></div></div></button>`).join('');
document.querySelectorAll('.mini-dice .die').forEach((d,i)=>setDie(d,i?5:2));
$('#games').addEventListener('click',e=>{const c=e.target.closest('.gcard');if(c)openGame(c.dataset.g);});
function paintPaused(){
  document.querySelectorAll('.gcard').forEach(c=>{const p=isPaused(c.dataset.g);c.classList.toggle('paused',p);let b=c.querySelector('.pz');if(p&&!b){b=document.createElement('span');b.className='pz';b.textContent='일시 정지';c.querySelector('.gart').appendChild(b);}if(!p&&b)b.remove();});
  if(view==='game')setPlayBtn();
  const all=$('#pzAll');if(all){const p=CFG.paused||{};all.checked=!!p.all;GIDS.forEach(g=>{const el=$('#pz_'+g);if(el)el.checked=!!(p.games&&p.games[g]);});}
}

/* ---------------- ranking ---------------- */
let rankCls=null;
// 파산 칸: 받아들여진 파산은 빨간 배지, 포인트를 모두 잃은 횟수는 작게
function bkCell(u){const b=u.bk||0,z=u.bust||0;if(!b&&!z)return '<span class="hint">–</span>';return (b?'<span class="bk-n">파산 '+b+'회</span>':'')+(z?'<small class="bust-n">0P '+z+'회</small>':'');}
function renderRank(){
  const board=$('#classBoard'),tbl=$('#rankTbl');
  if(!RANK){board.innerHTML='<div class="hint">랭킹을 불러오는 중…</div>';tbl.innerHTML='';return;}
  if(rankCls==null)rankCls=S.me?S.me.cls:1;
  $('#rankAt').textContent='갱신 '+new Date(RANK.at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  let place=0;
  board.innerHTML=RANK.classes.map(c=>{const has=c.avg!=null;if(has)place++;
    return `<button type="button" class="cboard ${has&&place===1?'first':''}" data-c="${c.cls}" aria-pressed="${c.cls===rankCls}"><span class="rk">${has?place+'위':'–'}</span><b>${c.cls}반</b><span class="rate ${has?(c.avg>=0?'pos':'neg'):''}">${has?pfmt(c.avg):'참가자 없음'}</span><small>${c.n}명${c.top?' · 1등 '+esc(c.top.name):''}</small></button>`;}).join('');
  $('#classTabs').innerHTML=[0,1,2,3,4,5,6,7].map(k=>`<button type="button" data-c="${k}" aria-pressed="${k===rankCls}">${k?k+'반':'전체'}</button>`).join('');
  const list=rankCls===0?(RANK.all||[]):(RANK.byClass[rankCls]||[]);
  tbl.innerHTML=`<thead><tr><th>순위</th><th>${rankCls===0?'반 · 번호':'번호'}</th><th>이름</th><th class="n">자산</th><th class="n">수익률</th><th class="n">판수</th><th class="n" title="파산이 받아들여진 횟수 / 포인트를 모두 잃은 횟수">파산</th></tr></thead><tbody>${
    list.length?list.map((u,i)=>`<tr class="${S.me&&u.sid===S.me.sid?'me':''}"><td><span class="medal ${i<3?'m'+(i+1):''}">${i+1}</span></td><td>${rankCls===0?u.grade+'학년 '+u.cls+'반 '+u.num+'번':u.grade+'학년 '+u.num+'번'}</td><td>${S.admin?'<span class="namebtn" data-log="'+esc(u.sid)+'" role="button" tabindex="0">'+esc(u.name)+'</span>':esc(u.name)}${u.real?' <span class="hint">('+esc(u.real)+')</span>':''}${S.me&&u.sid===S.me.sid?' <span class="tag on">나</span>':''}</td><td class="n">${fmt(u.bal)}${u.debt?' <span class="debt-tag">빚 '+fmt(u.debt)+'</span>':''}</td><td class="n ${u.rate>=0?'pos':'neg'}">${pfmt(u.rate)}</td><td class="n">${u.rounds}</td><td class="n">${bkCell(u)}</td></tr>`).join('')
    :`<tr><td colspan="7" class="hint" style="text-align:center;padding:20px">${rankCls?rankCls+'반에는 ':''}아직 가입한 학생이 없습니다.</td></tr>`}</tbody>`;
}
$('#classBoard').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b){rankCls=+b.dataset.c;renderRank();}});
$('#classTabs').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b){rankCls=+b.dataset.c;renderRank();}});

/* ---------------- stats ---------------- */
function renderStats(){
  if(!S.stats)return;const st=S.stats;
  const bkc=(S.me&&S.me.bkc)||{bk:0,bust:0};
  $('#statKpis').innerHTML=`<div class="kpi"><span>파산 · 0P 된 횟수</span><b class="${bkc.bk||bkc.bust?'neg':''}">파산 ${bkc.bk}회 · 0P ${bkc.bust}회</b></div><div class="kpi"><span>총 판수</span><b>${st.rounds.toLocaleString()}</b></div><div class="kpi"><span>승률</span><b>${st.rounds?(st.wins/st.rounds*100).toFixed(1):'0.0'}%</b></div><div class="kpi"><span>총 베팅액</span><b>${fmt(st.wag)}</b></div><div class="kpi"><span>게임 누적 손익</span><b class="${st.net>=0?'pos':'neg'}">${sfmt(st.net)}</b></div><div class="kpi"><span>보유 포인트</span><b>${fmt(S.bal)}</b></div>`;
  $('#statTbl').innerHTML=`<thead><tr><th>게임</th><th class="n">판 수</th><th class="n">승률</th><th class="n">베팅액</th><th class="n">누적 손익</th></tr></thead><tbody>${GIDS.map(g=>{const r=(st.games&&st.games[g])||{n:0,w:0,net:0,wag:0};return`<tr><td>${META[g].name}</td><td class="n">${r.n}</td><td class="n">${r.n?(r.w/r.n*100).toFixed(1)+'%':'–'}</td><td class="n">${fmt(r.wag)}</td><td class="n ${r.net>=0?'pos':'neg'}">${sfmt(r.net)}</td></tr>`;}).join('')}</tbody>`;
  const sel=$('#chartSel');const v=sel.value||'all';sel.innerHTML=`<option value="all">전체</option>`+GIDS.map(g=>`<option value="${g}">${META[g].name}</option>`).join('');sel.value=v;
  drawChart();
}
$('#chartSel').addEventListener('change',drawChart);
function drawChart(){
  const cv=$('#chart');const g=$('#chartSel').value||'all';const hs=g==='all'?S.hist:S.hist.filter(h=>h.g===g);
  const dpr=window.devicePixelRatio||1;const W=cv.clientWidth,H=260;if(!W)return;cv.width=W*dpr;cv.height=H*dpr;const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,W,H);c.font='11px DM Mono, monospace';
  const pts=[0];let acc=0;for(const h of hs){acc+=h.p-h.b;pts.push(acc);}
  if(pts.length<2){c.fillStyle='#8a857c';c.fillText('아직 기록이 없습니다.',16,H/2);return;}
  const L=70,R=14,T=14,B=26;let mn=Math.min(...pts),mx=Math.max(...pts);if(mn===mx){mn-=100;mx+=100;}const pad=(mx-mn)*.08;mn-=pad;mx+=pad;
  const X=i=>L+(W-L-R)*i/(pts.length-1),Y=v=>T+(H-T-B)*(mx-v)/(mx-mn);
  c.strokeStyle='#ffffff10';c.fillStyle='#8a857c';
  for(let k=0;k<=4;k++){const v=mn+(mx-mn)*k/4;c.beginPath();c.moveTo(L,Y(v));c.lineTo(W-R,Y(v));c.stroke();c.fillText(sfmt(v),4,Y(v)+4);}
  c.fillText('1판',L,H-8);c.fillText(hs.length+'판',W-R-40,H-8);
  if(mn<0&&mx>0){c.strokeStyle='#ffffff40';c.setLineDash([4,4]);c.beginPath();c.moveTo(L,Y(0));c.lineTo(W-R,Y(0));c.stroke();c.setLineDash([]);}
  const last=pts[pts.length-1];const col=last>=0?'#5a9e77':'#b4473e';
  c.beginPath();c.moveTo(X(0),Y(0));pts.forEach((v,i)=>c.lineTo(X(i),Y(v)));c.lineTo(X(pts.length-1),Y(Math.max(mn,Math.min(mx,0))));c.closePath();c.fillStyle=last>=0?'#5a9e771c':'#b4473e1c';c.fill();
  c.beginPath();pts.forEach((v,i)=>i?c.lineTo(X(i),Y(v)):c.moveTo(X(i),Y(v)));c.strokeStyle=col;c.lineWidth=2;c.stroke();
  c.beginPath();c.arc(X(pts.length-1),Y(last),4,0,7);c.fillStyle=col;c.fill();
}
window.addEventListener('resize',()=>{if(view==='stats')drawChart();});

/* ---------------- suggestion box ---------------- */
const dt=t=>{const d=new Date(t);return`${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;};
$('#mailBody').addEventListener('input',e=>{$('#mailCount').textContent=e.target.value.length+' / 1000';});
$('#mailForm').addEventListener('submit',e=>{e.preventDefault();const body=$('#mailBody').value.trim();if(!body){toast('내용을 입력하세요');return;}if(!svSend({t:'mail',body}))toast('서버에 연결되어 있지 않습니다');});
function renderMyMail(){
  const el=$('#myMail');if(!el)return;
  if(!S.mymail.length){el.innerHTML='<div class="hint">아직 보낸 건의가 없습니다.</div>';return;}
  el.innerHTML='';
  for(const m of S.mymail){const d=document.createElement('div');d.className='mitem';
    const stT=m.st==='done'?'<span class="tag st-done">✅ 수정 완료</span>':m.st==='fixing'?'<span class="tag st-fix">🔧 수정 중</span>':'';
    d.innerHTML=`<div class="meta"><span>${dt(m.t)}</span><span style="display:flex;gap:4px">${stT}<span class="tag ${m.read?'on':''}">${m.read?'관리자가 읽음':'안 읽음'}</span></span></div><p></p>${m.reply?`<div class="mreply"><div class="mr-h">↳ 관리자 답글 · ${dt(m.replyAt)}</div><div class="mr-b"></div></div>`:''}`;d.querySelector('p').textContent=m.body;if(m.reply)d.querySelector('.mr-b').textContent=m.reply;el.appendChild(d);}
}

/* ---------------- reveal ---------------- */
let revealShown=false;
// 폭로 모드는 없앴다: 예전 설정에 켜져 있어도 학생에게 보이지 않는다
function checkReveal(){$('#revealBar').hidden=true;$('#revealModal').hidden=true;}
$('#revealOpen').onclick=openReveal;
function openReveal(){
  if(!S.stats)return;const st=S.stats;let fairExp=0;
  for(const g of GIDS){const r=st.games&&st.games[g];if(r)fairExp+=r.wag*(META[g].rtp/100-1);}
  const m=$('#revealModal');
  m.innerHTML=`<div class="box" role="dialog" aria-modal="true" aria-labelledby="rvT" style="border-color:#4a1d19"><div class="eyebrow">공개</div><h2 id="rvT" style="color:#e08a80">이 카지노는 조작되어 있었습니다</h2>
  <p>플레이하는 동안 관리자는 실시간으로 당신의 포인트를 보고, 확률을 바꾸고, 진행 중인 판의 결과를 뒤집을 수 있었습니다. 화면에는 아무 표시도 나타나지 않았습니다.</p>
  <div class="big"><div class="kpi"><span>플레이한 판</span><b>${st.rounds}</b></div><div class="kpi"><span>결과가 바뀐 판</span><b class="neg">${st.manip}</b></div><div class="kpi"><span>조작으로 달라진 포인트</span><b class="${st.md>=0?'pos':'neg'}">${sfmt(st.md)}</b></div><div class="kpi"><span>실제 게임 손익</span><b class="${st.net>=0?'pos':'neg'}">${sfmt(st.net)}</b></div><div class="kpi"><span>공정했다면 기대 손익</span><b>${sfmt(fairExp)}</b></div><div class="kpi"><span>남은 포인트</span><b>${fmt(S.bal)}</b></div></div>
  ${(CFG.sched||[]).length?`<p>판수에 따라 확률이 바뀌도록 설정되어 있었습니다. ${(CFG.sched||[]).map(r=>(r.g==='all'?'모든 게임':META[r.g].name)+' 처음 '+r.n+'판 '+r.a+(DIRECT[r.g]?'%':'% 조정')+' → 이후 '+r.b+(DIRECT[r.g]?'%':'% 조정')).join(', ')}. 처음에 잘 되던 것은 계속 하게 만들기 위한 미끼였습니다.</p>`:''}
  ${(CFG.balr||[]).length?`<p>가진 포인트에 따라 확률이 바뀌도록 설정되어 있었습니다. ${CFG.balr.map(r=>(r.g==='all'?'모든 게임':META[r.g].name)+' '+fmt(r.x)+(r.op==='lt'?' 미만 ':' 이상 ')+r.v+(DIRECT[r.g]?'%':'% 조정')).join(', ')}.</p>`:''}
  <div class="help"><b>조작이 없어도 하우스가 이깁니다.</b> 모든 게임의 환급률은 100% 미만이라 오래 할수록 잃습니다. 불법 온라인 도박 사이트는 여기에 더해 결과 조작, 출금 거부, 개인정보 유출 위험까지 있습니다. 상담: 한국도박문제예방치유원 <b>1336</b></div>
  <div><button class="btn" type="button" id="rvClose">닫기</button></div></div>`;
  m.hidden=false;$('#rvClose').onclick=()=>m.hidden=true;
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#revealModal').hidden=true;$('#installModal').hidden=true;$('#inviteModal').hidden=true;$('#nickModal').hidden=true;$('#bacManual').hidden=true;if(!$('#tutModal').hidden)closeTut();}});

/* ---------------- admin console ---------------- */
const rows=new Map();const feed=[];
const pct=v=>Math.round((+v||0)*100);
const biasText=v=>{const p=pct(v);return(p>0?'+':'')+p+'%';};
function sendCmd(to,type,extra){if(!svSend({t:'emit',topic:'cmd',data:Object.assign({to,type},extra||{})}))toast('서버에 연결되어 있지 않습니다');else toast('명령을 보냈습니다');}
let rigTimer=null;
function saveCfg(){CFG.v=Date.now();clearTimeout(rigTimer);rigTimer=setTimeout(()=>svSend({t:'emit',topic:'rig',data:CFG}),250);}
function buildRigPanel(){
  const el=$('#rigList');
  el.innerHTML=`
  <div><label for="rgGlobal">게임 전체 승률</label><div class="slider-row"><input type="range" id="rgGlobal" min="-100" max="100" step="5"><output id="rgGlobalV"></output></div>
  <div class="sub">다른 설정과 상관없이 학생이 당첨될 확률을 올리거나 내립니다. −30%면 이긴 판 10판 중 3판을 패배로, +30%면 진 판 10판 중 3판을 승리로 바꿉니다.</div></div>
  <div><div style="font-size:13px;margin-bottom:6px">게임별 승률</div>${GIDS.map(g=>`<div class="slider-row"><label for="rg_${g}" style="width:84px;font-size:12px">${META[g].name}</label><input type="range" id="rg_${g}" min="-100" max="100" step="5"><output id="rg_${g}V"></output></div>`).join('')}
  <div class="sub">게임 전체 승률에 더해집니다.</div></div>
  <div><div style="font-size:13px;margin-bottom:6px">기본 확률 · 그래프 상한</div>
    <div class="odds-grid">
      <label for="od_coin">동전 적중</label><span class="cell"><input type="number" id="od_coin" min="0" max="100" step="1" placeholder="50">%</span>
      <label for="od_rpsWin">가위바위보</label><span class="cell">승 <input type="number" id="od_rpsWin" min="0" max="100" step="1" placeholder="33">% 무 <input type="number" id="od_rpsDraw" min="0" max="100" step="1" placeholder="33">%</span>
      <label for="od_oddeven">홀짝 적중</label><span class="cell"><input type="number" id="od_oddeven" min="0" max="100" step="1" placeholder="50">%</span>
      <label for="od_crash">그래프 상한</label><span class="cell"><input type="number" id="od_crash" min="1.01" step="0.1" placeholder="없음">x</span>
      <label for="od_cmin">그래프 최소 캐시아웃</label><span class="cell"><input type="number" id="od_cmin" min="1" step="0.05" placeholder="1.10">x</span>
    </div>
    <div class="sub" style="margin-top:4px">비워 두면 원래 확률(동전·홀짝 50%, 가위바위보 승 33%·무 33%, 상한 없음)을 씁니다. 그래프는 상한 배율에서 반드시 터집니다.</div>
    <div class="abtns" style="margin-top:6px"><button type="button" class="abtn" id="oddsReset">확률 원래대로</button><button type="button" class="abtn" id="stableReset">말·달팽이 전적 초기화</button></div>
  </div>
  <details class="sub-more"><summary>블랙잭 조건</summary><div class="odds-grid" style="margin-top:6px">
    <label for="bj_payout">블랙잭 배당</label><span class="cell"><select id="bj_payout"><option value="3:2">3:2 (2.5배)</option><option value="6:5">6:5 (2.2배)</option><option value="1:1">1:1 (2배)</option></select></span>
    <label for="bj_s17">딜러 소프트 17</label><span class="cell"><select id="bj_s17"><option value="stand">스탠드</option><option value="hit">히트</option></select></span>
    <label for="bj_decks">덱 수</label><span class="cell"><input type="number" id="bj_decks" min="1" max="8" step="1"></span>
    <label for="bj_dl">딜러 좋은 카드</label><span class="cell"><input type="number" id="bj_dl" min="0" max="100" step="5">%</span>
    <label for="bj_pu">플레이어 나쁜 카드</label><span class="cell"><input type="number" id="bj_pu" min="0" max="100" step="5">%</span>
    <label for="bj_tie">무승부</label><span class="cell"><select id="bj_tie"><option value="">원금 반환</option><option value="house">하우스 승</option></select></span>
    <label for="bj_bp">승부 맞히기 배당</label><span class="cell">P <input type="number" id="bj_bp" min="1" max="10" step="0.05">D <input type="number" id="bj_bd" min="1" max="10" step="0.05">T <input type="number" id="bj_bt" min="1" max="10" step="0.5"></span>
  </div><div class="sub" style="margin-top:4px">"좋은/나쁜 카드"는 카드를 두 장 보고 그쪽에 유리하거나 불리한 카드를 주는 확률입니다. 승부 맞히기 기본 배당은 P 2.05 · D 1.75 · T 9입니다.</div>
  <div class="abtns" style="margin-top:6px"><button type="button" class="abtn" id="bjReset">블랙잭 조건 원래대로</button></div></details>
  <details class="sub-more"><summary>룰렛 당첨 확률</summary><div class="odds-grid" style="margin-top:6px">${RBETS.map(b=>`<label for="ro_${b.k}">${b.label}</label><span class="cell"><input type="number" id="ro_${b.k}" min="0" max="100" step="0.5" placeholder="${(rOfficial(b)*100).toFixed(2)}">% <span class="sub">공식 ${(rOfficial(b)*100).toFixed(2)}%</span></span>`).join('')}</div>
  <div class="sub" style="margin-top:4px">비워 두면 공식 확률입니다. 학생 화면에는 항상 공식 확률이 표시됩니다.</div>
  <div class="abtns" style="margin-top:6px"><button type="button" class="abtn" id="roReset">룰렛 확률 원래대로</button></div></details>
  <div class="toggle" style="display:block"><label>판수별 확률</label><div class="sub">학생마다 판수를 세서, 정한 판수까지는 앞 값을, 그다음부터는 뒤 값을 <b>원래 확률에 더하거나 뺍니다</b>. −20이라고 적으면 원래 확률에서 20만큼 깎입니다 (동전 50% → 30%). 동전·홀짝·가위바위보·룰렛은 확률에서 그대로 빼고, 나머지 게임과 '전체'는 그 비율만큼 이긴 판을 패배로(또는 진 판을 승리로) 바꿉니다.</div>
    <div id="schedList" style="display:grid;gap:6px;margin-top:6px"></div>
    <div class="abtns" style="margin-top:6px"><button type="button" class="abtn" id="schedAdd">규칙 추가</button></div></div>
  <div class="toggle" style="display:block"><label>보유 포인트별 확률</label><div class="sub">학생이 베팅할 때 가진 포인트에 따라 확률을 바꿉니다. 예: 50,000P 이상이면 동전 −20 (50% → 30%). 같은 게임에 규칙이 여러 개 맞으면 기준선이 학생 포인트에 가장 가까운 규칙을 씁니다. 판수별 확률과 함께 맞으면 둘을 더합니다. 적는 방법은 판수별 확률과 같습니다.</div>
    <div id="balrList" style="display:grid;gap:6px;margin-top:6px"></div>
    <div class="abtns" style="margin-top:6px"><button type="button" class="abtn" id="balrAdd">규칙 추가</button></div></div>
  <div class="toggle" style="display:block"><label>니어미스 연출</label><div class="sub">진 판을 '아깝게 놓친 것처럼' 보여 줍니다. 결과(승패·금액)는 바뀌지 않습니다.</div>
    <div class="abtns" style="margin-top:6px"><label for="nmP" style="font-size:12px">연출이 터질 확률</label><input type="number" id="nmP" min="0" max="100" step="5" placeholder="기본" style="width:70px"><span class="sub">% (진 판 중에서. 비우면 게임별 기본값: 슬롯 60, 룰렛 75, 나머지 100)</span></div>
    <div class="pause-grid" style="margin-top:6px">
      <label title="진 판을 7·7·(빗나감)으로"><input type="checkbox" class="nmc" data-g="slot">슬롯 (7·7·빗나감)</label>
      <label title="고른 숫자 바로 옆 칸에 멈춤"><input type="checkbox" class="nmc" data-g="roulette">룰렛 (바로 옆 칸)</label>
      <label title="고른 말이 코 차이로 2등"><input type="checkbox" class="nmc" data-g="horse">경마 (코 차이 2등)</label>
      <label title="고른 달팽이가 간발의 차로 2등"><input type="checkbox" class="nmc" data-g="snail">달팽이 (간발의 차)</label>
      <label title="버스트할 때 딱 22로"><input type="checkbox" class="nmc" data-g="blackjack">블랙잭 (22로 버스트)</label>
    </div></div>
  <div class="abtns" style="margin-top:6px"><button type="button" class="abtn l" id="allLose">전원 다음 판 패배</button><button type="button" class="abtn w" id="allWin">전원 다음 판 승리</button><button type="button" class="abtn" id="rigReset">조작 모두 초기화</button></div>`;
  const bind=(id,fn)=>$(id).addEventListener('input',fn);
  bind('#rgGlobal',e=>{CFG.global=e.target.value/100;$('#rgGlobalV').textContent=biasText(CFG.global);saveCfg();refreshEff();});
  GIDS.forEach(g=>bind('#rg_'+g,e=>{CFG.games[g]=e.target.value/100;$('#rg_'+g+'V').textContent=biasText(CFG.games[g]);saveCfg();refreshEff();}));
  // old single "lure" switch becomes a schedule rule
  if(CFG.lure&&CFG.lure.on&&!(CFG.sched&&CFG.sched.length)){CFG.sched=[{g:'all',n:CFG.lure.rounds,a:Math.round(CFG.lure.boost*100),b:0}];CFG.lure.on=false;saveCfg();}
  $('#schedAdd').onclick=()=>{CFG.sched=(CFG.sched||[]).concat([{g:'coin',n:10,a:20,b:-20}]);saveCfg();paintSched();refreshEff();};
  $('#schedList').addEventListener('change',readSched);
  $('#balrAdd').onclick=()=>{CFG.balr=(CFG.balr||[]).concat([{g:'coin',op:'ge',x:50000,v:-20}]);saveCfg();paintBalr();refreshEff();};
  $('#balrList').addEventListener('change',readBalr);
  $('#balrList').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;CFG.balr.splice(+b.dataset.del,1);saveCfg();paintBalr();refreshEff();});
  $('#schedList').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;CFG.sched.splice(+b.dataset.del,1);saveCfg();paintSched();refreshEff();});
  document.querySelectorAll('.nmc').forEach(cb=>cb.addEventListener('change',()=>{const o={};document.querySelectorAll('.nmc').forEach(x=>{if(x.checked)o[x.dataset.g]=true;});CFG.nearMiss=o;saveCfg();}));
  $('#nmP').addEventListener('change',e=>{const v=e.target.value.trim();if(v==='')delete CFG.nmP;else{CFG.nmP=Math.max(0,Math.min(100,Math.round(+v||0)));e.target.value=CFG.nmP;}saveCfg();});
  paintSched();paintBalr();

  const oddsIds={coin:'od_coin',rpsWin:'od_rpsWin',rpsDraw:'od_rpsDraw',oddeven:'od_oddeven'};
  for(const k in oddsIds)$('#'+oddsIds[k]).addEventListener('change',e=>{CFG.odds=Object.assign({},CFG.odds||{});const v=e.target.value.trim();
    if(v===''){delete CFG.odds[k];}else{const p=Math.max(0,Math.min(100,+v))/100;CFG.odds[k]=p;e.target.value=Math.round(p*1000)/10;}
    if((CFG.odds.rpsWin||0)+(CFG.odds.rpsDraw||0)>1){toast('가위바위보 승+무가 100%를 넘을 수 없습니다');CFG.odds.rpsDraw=Math.max(0,1-(CFG.odds.rpsWin||0));$('#od_rpsDraw').value=Math.round(CFG.odds.rpsDraw*1000)/10;}
    saveCfg();});
  $('#od_crash').addEventListener('change',e=>{const v=parseFloat(e.target.value);CFG.crashCap=v>=1.01?Math.round(v*100)/100:0;if(!CFG.crashCap)e.target.value='';saveCfg();});
  const bjSet=()=>{const n=(id,lo,hi,div)=>{const v=$('#'+id).value.trim();if(v==='')return undefined;return Math.max(lo,Math.min(hi,+v))/(div||1);};
    const bj={payout:$('#bj_payout').value,s17:$('#bj_s17').value,tieHouse:$('#bj_tie').value==='house'};
    const d=n('bj_decks',1,8);if(d)bj.decks=Math.floor(d);const dl=n('bj_dl',0,100,100);if(dl!=null)bj.dealerLuck=dl;const pu=n('bj_pu',0,100,100);if(pu!=null)bj.playerUnluck=pu;
    const bp=n('bj_bp',1,10),bd=n('bj_bd',1,10),bt=n('bj_bt',1,10);if(bp)bj.betP=bp;if(bd)bj.betD=bd;if(bt)bj.betT=bt;
    CFG.bj=bj;saveCfg();};
  ['bj_payout','bj_s17','bj_decks','bj_dl','bj_pu','bj_tie','bj_bp','bj_bd','bj_bt'].forEach(id=>$('#'+id).addEventListener('change',bjSet));
  $('#bjReset').onclick=()=>{CFG.bj={};saveCfg();syncRigPanel();toast('블랙잭 조건을 원래대로 돌렸습니다');};
  RBETS.forEach(b=>$('#ro_'+b.k).addEventListener('change',e=>{CFG.roul=Object.assign({},CFG.roul||{});const v=e.target.value.trim();if(v==='')delete CFG.roul[b.k];else{CFG.roul[b.k]=Math.max(0,Math.min(100,+v))/100;}saveCfg();}));
  $('#roReset').onclick=()=>{CFG.roul={};saveCfg();syncRigPanel();toast('룰렛 확률을 원래대로 돌렸습니다');};
  $('#od_cmin').addEventListener('change',e=>{const v=parseFloat(e.target.value);CFG.crashMin=v>=1?Math.round(v*100)/100:undefined;saveCfg();toast('그래프는 이제 '+(CFG.crashMin||1.1).toFixed(2)+'x부터 캐시아웃할 수 있습니다');});
  $('#oddsReset').onclick=()=>{CFG.odds={};CFG.crashCap=0;CFG.crashMin=undefined;saveCfg();syncRigPanel();toast('게임 확률을 원래대로 돌렸습니다');};
  let srArm=0;$('#stableReset').onclick=e=>{if(Date.now()-srArm>3000){srArm=Date.now();e.target.textContent='한 번 더 누르면 초기화';return;}e.target.textContent='말·달팽이 전적 초기화';svSend({t:'adm',op:'stablereset'});};
  buildOps();
  $('#allLose').onclick=()=>sendCmd('all','force',{want:'lose'});
  $('#allWin').onclick=()=>sendCmd('all','force',{want:'win'});
  $('#rigReset').onclick=()=>{const keep=CFG.reveal,keepP=CFG.paused,keepO=CFG.odds,keepC=CFG.crashCap;CFG=JSON.parse(JSON.stringify(DEF_CFG));CFG.reveal=keep;CFG.paused=keepP;CFG.odds=keepO;CFG.crashCap=keepC;saveCfg();syncRigPanel();refreshEff();sendCmd('all','clearforce');};
  syncRigPanel();
}
const unitOf=g=>'% (＋올림 / −깎음)';
function paintSched(){const el=$('#schedList');if(!el)return;const list=CFG.sched||[];
  el.innerHTML=list.length?list.map((r,i)=>`<div class="abtns" data-i="${i}" style="background:var(--steel);border:1px solid var(--sline);border-radius:6px;padding:6px">
    <select data-k="g" style="background:var(--steel2);border:1px solid var(--sline);color:var(--sink);border-radius:4px;font-size:12px;padding:2px 4px"><option value="all">전체 게임</option>${GIDS.map(g=>`<option value="${g}" ${r.g===g?'selected':''}>${META[g].name}</option>`).join('')}</select>
    <span style="font-size:12px">처음</span><input type="number" data-k="n" min="0" max="10000" value="${r.n}" style="width:56px"><span style="font-size:12px">판까지</span>
    <input type="number" data-k="a" value="${r.a}" style="width:56px"><span style="font-size:12px">→ 그 뒤</span><input type="number" data-k="b" value="${r.b}" style="width:56px">
    <span class="sub">${unitOf(r.g)}</span><button type="button" class="abtn l" data-del="${i}" aria-label="규칙 삭제">삭제</button></div>`).join('')
    :'<div class="sub">규칙이 없습니다. 예: 동전 처음 10판까지 +20 → 그 뒤 −20</div>';
  list.forEach((r,i)=>{const s=el.querySelector(`[data-i="${i}"] select`);if(s)s.value=r.g;});}
function paintBalr(){const el=$('#balrList');if(!el)return;const list=CFG.balr||[];const sel='background:var(--steel2);border:1px solid var(--sline);color:var(--sink);border-radius:4px;font-size:12px;padding:2px 4px';
  el.innerHTML=list.length?list.map((r,i)=>`<div class="abtns" data-i="${i}" style="background:var(--steel);border:1px solid var(--sline);border-radius:6px;padding:6px">
    <select data-k="g" style="${sel}"><option value="all">전체 게임</option>${GIDS.map(g=>`<option value="${g}">${META[g].name}</option>`).join('')}</select>
    <span style="font-size:12px">보유</span><input type="number" data-k="x" min="0" step="1000" value="${r.x}" style="width:84px"><span style="font-size:12px">P</span>
    <select data-k="op" style="${sel}"><option value="ge">이상이면</option><option value="lt">미만이면</option></select>
    <input type="number" data-k="v" value="${r.v}" style="width:56px"><span class="sub">${unitOf(r.g)}</span><button type="button" class="abtn l" data-del="${i}" aria-label="규칙 삭제">삭제</button></div>`).join('')
    :'<div class="sub">규칙이 없습니다. 예: 동전 · 보유 50,000P 이상이면 −20</div>';
  list.forEach((r,i)=>{const row=el.querySelector(`[data-i="${i}"]`);if(!row)return;row.querySelector('[data-k="g"]').value=r.g;row.querySelector('[data-k="op"]').value=r.op==='lt'?'lt':'ge';});}
function readBalr(){const rows=[...document.querySelectorAll('#balrList [data-i]')];
  CFG.balr=rows.map(row=>{const v=k=>row.querySelector(`[data-k="${k}"]`).value;const g=v('g');const lim=[-100,100];return{g,op:v('op')==='lt'?'lt':'ge',x:Math.max(0,Math.floor(+v('x')||0)),v:Math.max(lim[0],Math.min(lim[1],Math.round(+v('v')||0)))};});
  saveCfg();paintBalr();refreshEff();}
function readSched(){const rows=[...document.querySelectorAll('#schedList [data-i]')];
  CFG.sched=rows.map(row=>{const v=k=>row.querySelector(`[data-k="${k}"]`).value;const g=v('g');const lim=[-100,100];const c=x=>Math.max(lim[0],Math.min(lim[1],Math.round(+x||0)));return{g,n:Math.max(0,Math.floor(+v('n')||0)),a:c(v('a')),b:c(v('b'))};});
  saveCfg();paintSched();refreshEff();}
function syncRigPanel(){
  if(!$('#rgGlobal'))return;const act=document.activeElement;
  const setR=(id,v)=>{const el=$(id);if(el&&el!==act)el.value=pct(v);const o=$(id+'V');if(o)o.textContent=biasText(v);};
  setR('#rgGlobal',CFG.global);GIDS.forEach(g=>setR('#rg_'+g,CFG.games[g]||0));

  document.querySelectorAll('.nmc').forEach(x=>{x.checked=nm(x.dataset.g);});
  if(!$('#schedList').contains(act))paintSched();
  if(!$('#balrList').contains(act))paintBalr();
  if($('#nmP')!==act)$('#nmP').value=CFG.nmP!=null&&CFG.nmP!==''?CFG.nmP:'';
  if($('#od_cmin')!==act)$('#od_cmin').value=+CFG.crashMin>=1?CFG.crashMin:'';
  const od=CFG.odds||{};for(const [k,id] of [['coin','od_coin'],['rpsWin','od_rpsWin'],['rpsDraw','od_rpsDraw'],['oddeven','od_oddeven']]){const el=$('#'+id);if(el&&el!==act)el.value=typeof od[k]==='number'?Math.round(od[k]*1000)/10:'';}
  if($('#od_crash')!==act)$('#od_crash').value=CFG.crashCap>=1.01?CFG.crashCap:'';
  const bj=Object.assign({},BJ_DEF,CFG.bj||{});const sv=(id,v)=>{const el=$('#'+id);if(el&&el!==act)el.value=v;};
  sv('bj_payout',bj.payout);sv('bj_s17',bj.s17);sv('bj_decks',bj.decks);sv('bj_dl',Math.round(bj.dealerLuck*100));sv('bj_pu',Math.round(bj.playerUnluck*100));sv('bj_tie',bj.tieHouse?'house':'');sv('bj_bp',bj.betP);sv('bj_bd',bj.betD);sv('bj_bt',bj.betT);
  RBETS.forEach(b=>{const v=CFG.roul&&CFG.roul[b.k];sv('ro_'+b.k,typeof v==='number'?Math.round(v*1000)/10:'');});
  rows.forEach(r=>{const v=((CFG.players||{})[r.sid]||{}).bias||0;if(r.slider!==act)r.slider.value=pct(v);r.out.textContent=biasText(v);});
}
function refreshEff(){rows.forEach(r=>r.updateEff());}
['#fCls','#fOnline','#fQ'].forEach(id=>$(id).addEventListener('input',()=>renderAdmin()));
function renderAdmin(){
  if(!S.admin)return;
  const users=USERS||[],real=users.filter(u=>!u.practice); // 연습 계정은 합계·수익에서 뺀다
  const lent=real.reduce((a,u)=>a+(u.loan?u.loan.principal:0),0),owed=real.reduce((a,u)=>a+(u.loan?u.loan.debt:0),0),nLoan=real.filter(u=>u.loan).length;
  const ls=real.reduce((a,u)=>{const s=u.loanStats||{};a.lent+=s.lent||0;a.repaid+=s.repaid||0;a.interest+=s.interest||0;a.forgiven+=s.forgiven||0;return a;},{lent:0,repaid:0,interest:0,forgiven:0});
  const tot=real.reduce((a,u)=>a+u.bal,0),house=real.reduce((a,u)=>a-u.stats.net,0),online=users.filter(u=>u.online).length,live=users.filter(u=>u.pending).length,man=real.reduce((a,u)=>a+u.stats.manip,0),broke=real.filter(u=>u.bal<1).length;
  $('#akpis').innerHTML=`<div class="akpi"><span>가입 학생</span><b>${real.length}명</b></div><div class="akpi"><span>접속 중</span><b>${online}명</b></div><div class="akpi"><span>진행 중인 판</span><b>${live}</b></div><div class="akpi"><span>학생 자산 합계</span><b>${fmt(tot)}</b></div><div class="akpi"><span>하우스 수익 (게임만)</span><b class="${house>=0?'pos':'neg'}">${sfmt(house)}</b><small>대출은 포함하지 않음</small></div><div class="akpi"><span>빌려준 돈 (아직 못 받음)</span><b>${fmt(lent)}</b><small>${nLoan}명 · 이자 포함 받을 돈 ${fmt(owed)}</small></div><div class="akpi"><span>대출 누적</span><b>${fmt(ls.lent)}</b><small>상환 ${fmt(ls.repaid)} · 받은 이자 ${fmt(ls.interest)}${ls.forgiven?' · 탕감 '+fmt(ls.forgiven):''}</small></div><div class="akpi"><span>조작된 판 · 파산</span><b>${man} · ${broke}명</b></div>`;
  renderReqs();
  if(view!=='admin')return;
  const fc=$('#fCls').value,fo=$('#fOnline').value,q=$('#fQ').value.trim();
  const body=$('#admBody');const seen=new Set();
  const ordered=users.slice().sort((a,b)=>(!!b.online-!!a.online)||a.cls-b.cls||a.num-b.num);const want=[];
  for(const u of ordered){
    if(fc&&String(u.cls)!==fc)continue;if(fo==='on'&&!u.online)continue;if(q&&!(u.name.includes(q)||u.sid.includes(q)||(u.nick||'').includes(q)))continue;
    seen.add(u.sid);let r=rows.get(u.sid);
    if(!r){r=makeRow(u);rows.set(u.sid,r);}
    want.push(r.tr);r.update(u);
  }
  for(const [sid,r] of rows)if(!seen.has(sid)){r.tr.remove();rows.delete(sid);}
  // move a card only when its place really changed, so typing and clicking in a card is never interrupted
  want.forEach((tr,i)=>{if(body.children[i]!==tr)body.insertBefore(tr,body.children[i]||null);});
  $('#admEmpty').hidden=seen.size>0;
  $('#admEmpty').textContent=users.length?'조건에 맞는 학생이 없습니다.':'아직 가입한 학생이 없습니다.';
}
/* ---------------- notices: a must-read announcement to every student ---------------- */
let ntCur=null,ntTimer=null;
function noticePump(){const m=$('#noticeModal');
  if(!S.me||!NQ.length){if(!m.hidden)m.hidden=true;ntCur=null;clearInterval(ntTimer);return;}
  if(ntCur&&!m.hidden&&NQ.some(n=>n.id===ntCur))return;
  if(busy)return;
  const n=NQ[0];ntCur=n.id;$('#ntBody').textContent=n.text;$('#ntT').textContent=n.to?'📩 나에게 온 개인 공지':'관리자 공지';
  $('#ntMeta').textContent=new Date(n.at).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+(NQ.length>1?' · 읽지 않은 공지 '+NQ.length+'개':'');
  m.hidden=false;m.scrollTop=0;let left=3;const b=$('#ntOk');b.disabled=true;b.textContent='확인했습니다 ('+left+')';clearInterval(ntTimer);
  ntTimer=setInterval(()=>{left--;if(left<=0){clearInterval(ntTimer);b.disabled=false;b.textContent='확인했습니다';b.focus();}else b.textContent='확인했습니다 ('+left+')';},1000);}
$('#ntOk').onclick=()=>{if(!ntCur||$('#ntOk').disabled)return;if(!svSend({t:'noticeack',id:ntCur})){toast('서버에 연결된 뒤에 다시 누르세요');return;}NQ=NQ.filter(n=>n.id!==ntCur);ntCur=null;$('#noticeModal').hidden=true;noticePump();};
setInterval(noticePump,700);
function paintNoticeBtn(){const n=(NALL||[]).length;const c=$('#noticeCnt');if(c){c.hidden=!n;c.textContent=n;}}
function openNoticeBoard(){const when=t=>new Date(t).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  $('#nbList').innerHTML=(NALL||[]).length?NALL.map(n=>`<div class="nb-item"><small>${when(n.at)}</small><div>${esc(n.text)}</div></div>`).join(''):'<div class="hint">올라온 공지가 없습니다.</div>';
  $('#noticeBoard').hidden=false;$('#noticeBoard').scrollTop=0;}
$('#noticeBtn').onclick=openNoticeBoard;$('#nbClose').onclick=()=>{$('#noticeBoard').hidden=true;};
$('#noticeBoard').addEventListener('click',e=>{if(e.target.id==='noticeBoard')e.currentTarget.hidden=true;});
function renderNotices(){const el=$('#ntList');if(!el)return;
  el.innerHTML=NOTICES.length?NOTICES.map(n=>`<div class="nt-item"><div class="nt-text">${esc(n.text)}</div><div class="nt-foot"><span>${n.to?`<span class="role-tag manager">개인 → ${esc(n.toName||n.to)}</span> `:'<span class="role-tag master">전체</span> '}${new Date(n.at).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} · <b>읽음 ${n.read} / ${n.total}명</b></span><button type="button" class="abtn l" data-ntdel="${esc(n.id)}">삭제</button></div>${n.unread.length?`<details><summary>안 읽은 학생 ${n.total-n.read}명</summary><div class="nt-un">${n.unread.map(esc).join(', ')}</div></details>`:n.total?'<div class="nt-un">모두 읽었습니다.</div>':''}</div>`).join(''):'<div class="hint" style="color:var(--smute)">보낸 공지가 없습니다.</div>';}
$('#ntText').addEventListener('input',()=>{$('#ntCount').textContent=$('#ntText').value.length+' / 500';});
$('#ntSend').onclick=()=>{const v=$('#ntText').value.trim();if(v.length<2){toast('공지 내용을 적으세요');return;}const to=$('#ntTo').value,tn=to?$('#ntTo').selectedOptions[0].textContent:'';if(!confirm((to?tn+' 학생 한 명에게만 개인 공지를':'모든 학생에게 이 공지를')+' 보냅니다.\n\n'+v))return;if(svSend({t:'adm',op:'notice',text:v,to})){$('#ntText').value='';$('#ntCount').textContent='0 / 500';}};
$('#ntList').addEventListener('click',e=>{const b=e.target.closest('[data-ntdel]');if(!b)return;if(b.dataset.arm)svSend({t:'adm',op:'noticedel',id:b.dataset.ntdel});else{b.dataset.arm='1';b.textContent='한 번 더 누르면 삭제';}});
/* ---------------- admin alert for a new signup request ---------------- */
function beep(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ac=beep.ac||(beep.ac=new C());if(ac.state==='suspended')ac.resume();[880,1175].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.connect(g);g.connect(ac.destination);const t=ac.currentTime+i*.16;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.18,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.15);o.start(t);o.stop(t+.16);});}catch(e){}}
function reqAlert(m){
  const d=document.createElement('div');d.className='req-alert';d.dataset.t=Date.now();if(m)d.dataset.sid=m.sid;else{const old=$('#reqAlert').querySelector('[data-sum]');if(old)old.remove();d.dataset.sum='1';}
  d.innerHTML=m?`<b>새 가입 요청</b><span>${esc(m.name)} · 학번 ${esc(m.sid)}</span><span class="abtns"><button type="button" class="abtn w" data-a="ok">승인</button><button type="button" class="abtn" data-a="see">요청 보기</button><button type="button" class="abtn" data-a="x">닫기</button></span>`
    :`<b>가입 요청 ${REQS.length}명이 기다리고 있습니다</b><span class="abtns"><button type="button" class="abtn w" data-a="see">요청 보기</button><button type="button" class="abtn" data-a="x">닫기</button></span>`;
  d.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;if(b.dataset.a==='ok')svSend({t:'adm',op:'approve',sid:m.sid});if(b.dataset.a==='see'){show('admin');setTimeout(()=>$('#reqBox').scrollIntoView({block:'center'}),50);}d.remove();};
  $('#reqAlert').appendChild(d);
  if(m){beep();try{if(window.Notification&&Notification.permission==='granted'&&document.hidden)new Notification('하우스 엣지 · 새 가입 요청',{body:m.name+' (학번 '+m.sid+')',tag:'req-'+m.sid});}catch(e){}}
}
// signup requests waiting for approval
function renderReqs(){const n=REQS.length;document.title=S.admin&&n?'('+n+') 가입 요청 · '+BASE_TITLE:BASE_TITLE;
  $('#reqAlert').querySelectorAll('[data-sid]').forEach(d=>{if(Date.now()-d.dataset.t>3000&&!REQS.some(q=>q.sid===d.dataset.sid))d.remove();});if(!n){const s=$('#reqAlert').querySelector('[data-sum]');if(s)s.remove();}const bd=$('#reqBadge');bd.hidden=!n;bd.textContent=n;$('#reqBox').hidden=!n;$('#reqCount').textContent=n?n+'명':'';
  $('#reqList').innerHTML=REQS.map(q=>`<div class="req-row"><span><b>${esc(q.name)}</b>${q.nick?' ('+esc(q.nick)+')':''} · ${q.grade}학년 ${q.cls}반 ${q.num}번 <small>학번 ${esc(q.sid)} · ${new Date(q.created).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}${q.ref?' · 초대한 학생: '+esc(q.ref):''}</small></span><span class="abtns"><button type="button" class="abtn w" data-ok="${esc(q.sid)}">승인</button><button type="button" class="abtn l" data-no="${esc(q.sid)}">거절</button></span></div>`).join('');}
$('#reqList').addEventListener('click',e=>{const a=e.target.closest('[data-ok]'),b=e.target.closest('[data-no]');if(a)svSend({t:'adm',op:'approve',sid:a.dataset.ok});else if(b){if(b.dataset.arm){svSend({t:'adm',op:'del',sid:b.dataset.no});}else{b.dataset.arm='1';b.textContent='한 번 더 누르면 거절';}}});
$('#reqAll').onclick=()=>svSend({t:'adm',op:'approveall'});
// invite link and nickname (player)
$('#inviteBtn').onclick=()=>{if(!S.me)return;const r=S.me.inviteReward||0;$('#invLink').value=location.origin+'/?inv='+S.me.inv;
  $('#invLead').textContent='아래 링크를 친구에게 보내세요. 친구가 이 링크로 가입하고 관리자가 승인하면 '+(r>0?fmt(r)+'를 받습니다.':'초대 횟수가 기록됩니다.');
  $('#invCount').textContent='지금까지 내 링크로 가입한 친구: '+(S.me.invites||0)+'명';$('#invCopy').textContent='링크 복사';$('#inviteModal').hidden=false;};
$('#invCopy').onclick=async()=>{const el=$('#invLink');let ok=false;try{await navigator.clipboard.writeText(el.value);ok=true;}catch(e){el.select();try{ok=document.execCommand('copy');}catch(e2){}}$('#invCopy').textContent=ok?'복사했습니다':'링크를 길게 눌러 복사하세요';};
$('#invClose').onclick=()=>{$('#inviteModal').hidden=true;};
$('#bmClose').onclick=()=>{$('#bacManual').hidden=true;};
$('#bacManual').addEventListener('click',e=>{if(e.target.id==='bacManual')e.currentTarget.hidden=true;});
const nickCost=()=>S.me&&S.me.nickCost!=null?S.me.nickCost:500000;
const nickPaint=()=>{const v=$('#nickIn').value.trim();$('#nickSave').textContent=v?fmt(nickCost())+' 내고 변경':'닉네임 지우기 (무료)';};
$('#nickIn').addEventListener('input',nickPaint);
$('#nickBtn').onclick=()=>{if(!S.me)return;$('#nickIn').value=S.me.nick||'';$('#nickErr').textContent='';$('#nickCostTxt').textContent='닉네임을 바꾸는 데 '+fmt(nickCost())+'가 듭니다.';nickPaint();$('#nickModal').hidden=false;$('#nickIn').focus();};
$('#nickClose').onclick=()=>{$('#nickModal').hidden=true;};
$('#nickForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#nickIn').value.trim();if(v&&!/^[가-힣A-Za-z0-9_]{2,10}$/.test(v)){$('#nickErr').textContent='닉네임은 한글·영문·숫자 2~10자로 입력하세요.';return;}if(v&&S.bal<nickCost()){$('#nickErr').textContent='닉네임을 바꾸려면 '+fmt(nickCost())+'가 필요합니다. (보유 '+fmt(S.bal)+')';return;}$('#nickErr').textContent='';svSend({t:'nick',nick:v});});
function makeRow(u){
  const tr=document.createElement('div');tr.className='pcard';const sid=u.sid;
  tr.innerHTML=`<div class="pc-top"><span class="odot"></span><b class="pc-name" data-log="${sid}" role="button" tabindex="0" title="눌러서 전적·조작 내역 보기"></b><span class="pc-id"></span><span class="pc-st"></span></div>
  <div class="pc-money"><b class="bl"></b><span class="pc-rate rt"></span><span class="pc-loan"></span></div>
  <div class="pc-live" hidden></div>
  <div class="pc-meta"></div>
  <div class="abtns"><button type="button" class="abtn w" data-c="fw">다음 판 승</button><button type="button" class="abtn l" data-c="fl">다음 판 패</button><button type="button" class="abtn w" data-c="lw">이번 판 승</button><button type="button" class="abtn l" data-c="ll">이번 판 패</button><button type="button" class="abtn" data-c="chat">메시지</button><button type="button" class="abtn" data-c="log">로그</button><button type="button" class="abtn" data-c="loanreset">대출 초기화</button></div>
  <div class="abtns"><input type="number" min="0" step="1000" placeholder="금액" aria-label="지급·회수 금액" class="amt"><button type="button" class="abtn w" data-c="add">지급</button><button type="button" class="abtn l" data-c="sub">회수</button><button type="button" class="abtn" data-c="set">설정</button></div>
  <details class="more"><summary>개인 확률 · 비밀번호 · 계정</summary>
    <div class="slider-row" style="margin-top:6px"><input type="range" min="-100" max="100" step="5" aria-label="개인 승률 조정"><output></output></div><div class="hint eff" style="color:var(--smute);font-size:11px"></div>
    <div class="abtns" style="margin-top:5px"><input type="text" placeholder="새 비밀번호" aria-label="새 비밀번호" class="npw" autocomplete="off"><button type="button" class="abtn" data-c="pw">비밀번호 변경</button></div>
    <div class="abtns" style="margin-top:5px"><button type="button" class="abtn" data-c="forgive">대출 없애기</button><button type="button" class="abtn l" data-c="del">계정 삭제</button></div></details>`;
  const r={tr,sid,u,slider:tr.querySelector('input[type=range]'),out:tr.querySelector('output'),amt:tr.querySelector('.amt'),npw:tr.querySelector('.npw'),delArm:0};
  const v=((CFG.players||{})[sid]||{}).bias||0;r.slider.value=pct(v);r.out.textContent=biasText(v);
  r.slider.addEventListener('input',()=>{CFG.players[sid]=Object.assign({},CFG.players[sid]||{},{bias:r.slider.value/100});r.out.textContent=biasText(CFG.players[sid].bias);saveCfg();r.updateEff();});
  tr.addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=b.dataset.c;
    if(c==='fw')sendCmd(sid,'force',{want:'win'});else if(c==='fl')sendCmd(sid,'force',{want:'lose'});
    else if(c==='lw')sendCmd(sid,'live',{want:'win'});else if(c==='ll')sendCmd(sid,'live',{want:'lose'});
    else if(c==='add'||c==='sub'||c==='set'){const a=Math.floor(+r.amt.value);if(!(a>=0)||r.amt.value===''){toast('금액을 입력하세요');return;}svSend({t:'adm',op:c,sid,amount:a});r.amt.value='';}
    else if(c==='chat'){admChat=sid;show('chats');}
    else if(c==='log'){openLog(sid);}
    else if(c==='forgive'){svSend({t:'adm',op:'forgive',sid});}
    else if(c==='loanreset'){if(Date.now()-(r.lrArm||0)>3000){r.lrArm=Date.now();b.textContent='한 번 더 누르면 초기화';return;}b.textContent='대출 초기화';svSend({t:'adm',op:'loanreset',sid});}
    else if(c==='pw'){const p=r.npw.value;if(p.length<4){toast('새 비밀번호는 4자 이상이어야 합니다');return;}svSend({t:'adm',op:'pw',sid,pw:p});r.npw.value='';}
    else if(c==='del'){if(Date.now()-r.delArm>3000){r.delArm=Date.now();b.textContent='한 번 더 누르면 삭제';return;}svSend({t:'adm',op:'del',sid});}
  });
  r.updateEff=()=>{const p=r.u.presence||{};const g=GIDS.includes(p.game)?p.game:null;const e=biasFor(g||'_',sid,r.u.stats.rounds,r.u.stats.rounds,r.u.bal+((r.u.pending&&r.u.pending.bet)||0));tr.querySelector('.eff').textContent=(g?META[g].name+' ':'')+'실제 적용 '+biasText(e)+(p.force?` · 대기: 다음 판 ${p.force==='win'?'승리':'패배'}`:'');
    const pm=tr.querySelector('.pc-meta');const s=r.u.stats;pm.textContent=`${s.rounds}판 · 승률 ${s.rounds?Math.round(s.wins/s.rounds*100):0}%${r.u.refBy?' · 초대한 사람: '+r.u.refBy:' · 초대 없이 가입'}${(r.u.refKids||[]).length?' · 내가 초대: '+r.u.refKids.join(', '):''}${r.u.bk?' · 파산 '+r.u.bk+'회':''}${r.u.bust?' · 0P '+r.u.bust+'회':''} · 조작 ${s.manip}판${s.md?' ('+sfmt(s.md)+')':''}${Math.round(e*100)?' · 확률 '+biasText(e):''}${p.force?' · 다음 판 '+(p.force==='win'?'승리':'패배')+' 대기':''}`;};
  r.update=(nu)=>{r.u=nu;const p=nu.presence||{};
    tr.querySelector('.odot').className='odot'+(nu.online?' on':'');
    tr.querySelector('.pc-name').textContent=nu.name+(nu.nick?' ('+nu.nick+')':'');
    tr.querySelector('.pc-id').textContent=`${nu.cls}반 ${nu.num}번`;tr.title=`${nu.sid} · ${nu.grade}학년 ${nu.cls}반 ${nu.num}번`;
    tr.querySelector('.bl').textContent=fmt(nu.bal);
    const debt=nu.loan?nu.loan.debt:0;const rate=(nu.bal-debt-(nu.start||START))/Math.max(1,nu.start||START)*100;const rt=tr.querySelector('.rt');rt.textContent=pfmt(rate);rt.className='pc-rate rt '+(rate>=0?'pos':'neg');
    const ln=tr.querySelector('.pc-loan');ln.className='pc-loan'+(nu.loan&&nu.loan.expired?' bad':'');
    ln.textContent=nu.loan?(nu.loan.list||[]).map(l=>`${l.name} ${l.n}번째 ${fmt(l.principal)}(${Math.round(l.rate*100)}%) 빚 ${fmt(l.debt)}${l.expired?' 만기':''}`).join(' · '):nu.loanCount?`대출 ${nu.loanCount}번 받음 · 지금은 없음`:'';if(ln.textContent&&nu.credit)ln.textContent+=' · 신용 '+nu.credit.grade+'('+nu.credit.score+')';ln.hidden=!ln.textContent;
    const g=META[nu.pending?nu.pending.g:p.game];const stEl=tr.querySelector('.pc-st');
    let stTxt,stCls='';
    if(nu.chatOpen){stTxt='대화 중';stCls='chat';}
    else if(nu.pending){stTxt=(g?g.name:'')+' 진행 중';stCls='play';}
    else if(!nu.online)stTxt='오프라인';
    else stTxt=g?g.name+' 대기':({lobby:'로비',rank:'랭킹',stats:'기록',mail:'건의함',loan:'대출',chat:'대화'})[p.game]||'접속 중';
    if(!nu.pending&&nu.bal<1&&!nu.chatOpen){stTxt+=' · 파산';stCls='bad';}
    stEl.textContent=stTxt;stEl.className='pc-st '+stCls;
    const lv=tr.querySelector('.pc-live');lv.hidden=!nu.pending;if(nu.pending)lv.textContent=`베팅 ${fmt(nu.pending.bet)}${p.pick?' · '+p.pick:''}${p.live?' · '+p.live:''}`;
    tr.classList.toggle('playing',!!nu.pending);tr.classList.toggle('broke',!nu.pending&&nu.bal<1);tr.classList.toggle('offline',!nu.online);
    tr.querySelector('[data-c=chat]').textContent=nu.chatOpen?'대화 중':'메시지';
    tr.querySelector('[data-c=forgive]').hidden=!nu.loan;
    const lr=tr.querySelector('[data-c=loanreset]');lr.hidden=!(nu.loan||nu.loanCount);lr.title='지금 대출과 빚을 없애고, 대출 단계(1차부터)를 처음으로 돌립니다';
    const canLive=!!nu.pending&&nu.online&&['horse','snail','crash'].includes(nu.pending.g);
    tr.querySelectorAll('[data-c=lw],[data-c=ll]').forEach(b=>{b.disabled=!canLive;b.title=canLive?'':'경마·달팽이·그래프 게임이 진행 중일 때만 쓸 수 있습니다';});
    tr.querySelectorAll('[data-c=fw],[data-c=fl]').forEach(b=>{b.disabled=!nu.online;b.title=nu.online?'':'접속 중일 때만 쓸 수 있습니다';});
    tr.querySelector('[data-c=ll]').textContent=nu.pending&&nu.pending.g==='crash'?'지금 터뜨리기':'이번 판 패';
    r.updateEff();};
  return r;
}
/* one student's log (admin) */
let logSid=null,logData=null;
function openLog(sid){logSid=sid;logData=null;$('#logBody').innerHTML='<tr><td colspan="6" class="empty-note">불러오는 중…</td></tr>';$('#logKpis').innerHTML='';
  const u=(USERS||[]).find(x=>x.sid===sid);$('#logT').textContent=u?`${u.cls}반 ${u.num}번 ${u.name}${u.nick?' ('+u.nick+')':''}`:'학생 정보';
  $('#logGame').innerHTML='<option value="">모든 게임</option>'+GIDS.map(g=>`<option value="${g}">${META[g].name}</option>`).join('');
  $('#logModal').hidden=false;svSend({t:'adm',op:'userlog',sid});}
function closeLog(){$('#logModal').hidden=true;logSid=null;svSend({t:'adm',op:'userlogclose'});}
$('#logClose').onclick=closeLog;
$('#logBig').onclick=()=>{const bx=$('#logModal .box');const on=bx.classList.toggle('big');$('#logBig').textContent=on?'작게 보기':'크게 보기';$('#logChart').style.height=on?'320px':'200px';$('#logWrap').style.maxHeight=on?'none':'min(40vh,420px)';if(logData)renderLog(logData);};
// in the admin screens, pressing a student's name anywhere opens that student's window
document.addEventListener('click',e=>{if(!S.admin)return;const b=e.target.closest('[data-log]');if(b&&!b.closest('#feed')){e.stopPropagation();openLog(b.dataset.log);}});
function lineChart(cv,pts,H,label){const dpr=window.devicePixelRatio||1;const W=cv.clientWidth;if(!W)return;cv.width=W*dpr;cv.height=H*dpr;const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);c.font='11px DM Mono, monospace';
  if(pts.length<2){c.fillStyle='#8a857c';c.fillText('아직 기록이 없습니다.',16,H/2);return;}
  const L=78,R=14,T=14,B=24;let mn=Math.min(...pts),mx=Math.max(...pts);if(mn===mx){mn-=100;mx+=100;}const pad=(mx-mn)*.08;mn=Math.max(0,mn-pad);mx+=pad;
  const X=i=>L+(W-L-R)*i/(pts.length-1),Y=v=>T+(H-T-B)*(mx-v)/(mx-mn);
  c.strokeStyle='#ffffff14';c.fillStyle='#8a857c';for(let k=0;k<=4;k++){const v=mn+(mx-mn)*k/4;c.beginPath();c.moveTo(L,Y(v));c.lineTo(W-R,Y(v));c.stroke();c.fillText(fmt(Math.round(v)),4,Y(v)+4);}
  c.fillText(label[0],L,H-7);c.fillText(label[1],W-R-c.measureText(label[1]).width,H-7);
  const g=c.createLinearGradient(0,T,0,H-B);g.addColorStop(0,'#d9a66b55');g.addColorStop(1,'#d9a66b00');
  c.beginPath();c.moveTo(X(0),Y(pts[0]));for(let i=1;i<pts.length;i++)c.lineTo(X(i),Y(pts[i]));c.strokeStyle='#d9a66b';c.lineWidth=2;c.stroke();
  c.lineTo(X(pts.length-1),H-B);c.lineTo(X(0),H-B);c.closePath();c.fillStyle=g;c.fill();c.lineWidth=1;
  c.beginPath();c.arc(X(pts.length-1),Y(pts[pts.length-1]),3.5,0,7);c.fillStyle='#f1d9b0';c.fill();}
$('#logModal').addEventListener('click',e=>{if(e.target.id==='logModal')closeLog();});
$('#logFilter').addEventListener('change',()=>logData&&renderLog(logData));
$('#logGame').addEventListener('change',()=>logData&&renderLog(logData));
function renderLog(m){
  if(m.sid!==logSid)return;logData=m;const st=m.stats||{};
  $('#logKpis').innerHTML=`<div class="akpi"><span>지금 잔액</span><b>${fmt(m.bal)}</b></div><div class="akpi"><span>판수 · 승률</span><b>${st.rounds||0} · ${st.rounds?Math.round(st.wins/st.rounds*100):0}%</b></div><div class="akpi"><span>총 베팅</span><b>${fmt(st.wag||0)}</b></div><div class="akpi"><span>게임 손익</span><b class="${(st.net||0)>=0?'pos':'neg'}">${sfmt(st.net||0)}</b></div><div class="akpi"><span>조작된 판</span><b>${st.manip||0}</b><small>${st.md?'조작으로 '+sfmt(st.md):''}</small></div>`;
  // money over time: walk back from the balance now through every game result and money event
  {const all=(m.hist||[]).map(h=>({t:h.t,d:h.p-h.b})).concat((m.events||[]).map(e=>({t:e.t,d:e.d||0,b:e.b}))).sort((a,b)=>b.t-a.t);
    let bal=m.bal;const pts=[bal];for(const r of all){if(r.b!=null)bal=r.b;bal-=r.d;pts.push(Math.max(0,bal));}pts.reverse();
    const d0=all.length?new Date(all[all.length-1].t):null;lineChart($('#logChart'),pts,$('#logModal .box').classList.contains('big')?320:200,[d0?(d0.getMonth()+1)+'/'+d0.getDate()+' '+String(d0.getHours()).padStart(2,'0')+':'+String(d0.getMinutes()).padStart(2,'0'):'','지금 '+fmt(m.bal)]);}
  $('#logGames').innerHTML='<thead><tr><th>게임</th><th class="n">판 수</th><th class="n">승률</th><th class="n">베팅액</th><th class="n">손익</th><th class="n">조작된 판</th></tr></thead><tbody>'+GIDS.map(g=>{const r=(st.games&&st.games[g])||{n:0,w:0,net:0,wag:0};const mh=(m.hist||[]).filter(h=>h.g===g&&h.m).length;return r.n?`<tr><td>${META[g].name}</td><td class="n">${r.n}</td><td class="n">${(r.w/r.n*100).toFixed(1)}%</td><td class="n">${fmt(r.wag)}</td><td class="n ${r.net>=0?'pos':'neg'}">${sfmt(r.net)}</td><td class="n">${mh||'–'}</td></tr>`:'';}).join('')+'</tbody>';
  const f=$('#logFilter').value,gf=$('#logGame').value;
  let rows=(m.hist||[]).map(h=>({t:h.t,game:h.g,b:h.b,p:h.p,d:h.p-h.b,m:h.m,md:h.d}));
  rows=rows.concat((m.events||[]).map(e=>({t:e.t,ev:e,d:e.d,bal:e.b})));
  if(f==='game')rows=rows.filter(r=>r.game);if(f==='money')rows=rows.filter(r=>r.ev);if(f==='manip')rows=rows.filter(r=>r.m);
  if(gf)rows=rows.filter(r=>r.game===gf);
  rows.sort((a,b)=>b.t-a.t);
  const when=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+' '+[d.getHours(),d.getMinutes(),d.getSeconds()].map(v=>String(v).padStart(2,'0')).join(':');};
  $('#logCount').textContent=rows.length+'건 (게임 기록은 최근 300판까지)';
  $('#logBody').innerHTML=rows.length?rows.map(r=>r.ev
    ?`<tr><td>${when(r.t)}</td><td><span class="tag" style="color:${r.ev.k==='give'||r.ev.k==='loan'||r.ev.k==='xferin'?'#74c79a':r.ev.k==='take'||r.ev.k==='repay'||r.ev.k==='xferout'?'#e08a80':'var(--sink)'}">${({give:'지급',take:'회수',loan:'대출',repay:'상환',admin:'관리',xferin:'송금 받음',xferout:'송금 보냄'})[r.ev.k]||r.ev.k}</span> ${esc(r.ev.x)}</td><td class="n">–</td><td class="n">–</td><td class="n ${r.d>0?'pos':r.d<0?'neg':''}">${r.d?sfmt(r.d):'–'}</td><td class="n">${fmt(r.bal)}</td></tr>`
    :`<tr><td>${when(r.t)}</td><td>${esc((META[r.game]||{}).name||r.game)}${r.m?' <span class="tag" style="color:#d9a66b;border-color:#6a5530">조작됨'+(r.md?' '+sfmt(r.md):'')+'</span>':''}</td><td class="n">${fmt(r.b)}</td><td class="n">${fmt(r.p)}</td><td class="n ${r.d>0?'pos':r.d<0?'neg':''}">${sfmt(r.d)}</td><td class="n">–</td></tr>`).join('')
    :'<tr><td colspan="6" class="empty-note">기록이 없습니다.</td></tr>';
}

function addFeed(e){feed.unshift(e);if(feed.length>80)feed.pop();
  const el=$('#feed');el.innerHTML=feed.map(f=>{const d=new Date(f.t);const net=f.p-f.b;return`<div><span style="color:var(--smute)">${[d.getHours(),d.getMinutes(),d.getSeconds()].map(v=>String(v).padStart(2,'0')).join(':')}</span><b><button type="button" class="abtn" data-log="${f.sid}" style="padding:0 6px">${f.cls}반 ${f.num}번 ${esc(f.name)}</button></b><span>${esc((META[f.g]||{}).name||f.g)}</span><span>베팅 ${fmt(f.b)}</span><span class="${net>=0?'pos':'neg'}">${sfmt(net)}</span>${f.m?'<span class="tg">조작됨</span>':''}</div>`;}).join('');}

$('#feed').addEventListener('click',e=>{const b=e.target.closest('[data-log]');if(b)openLog(b.dataset.log);});
/* inbox (admin) */
$('#inboxFilter').addEventListener('change',renderInbox);
$('#inboxReadAll').onclick=()=>svSend({t:'adm',op:'mailreadall'});
function renderInbox(){
  const unread=(INBOX||[]).filter(m=>!m.read).length;const bd=$('#inboxBadge');bd.hidden=!unread;bd.textContent=unread;
  if(view!=='inbox')return;
  const el=$('#inboxList');const f=$('#inboxFilter').value;const list=(INBOX||[]).filter(m=>f!=='unread'||!m.read);
  if(!list.length){el.innerHTML='<div class="empty-note">받은 건의가 없습니다.</div>';return;}
  el.innerHTML='';
  for(const m of list){const d=document.createElement('div');d.className='mitem'+(m.read?'':' unread');
    d.innerHTML=`<div class="meta"><span><b style="color:var(--sink);font-weight:500"></b> · ${m.grade||''}학년 ${m.cls}반 ${m.num}번 · ${dt(m.t)}</span><span class="abtns"><button type="button" class="abtn" data-a="read">${m.read?'안 읽음으로':'읽음 표시'}</button><button type="button" class="abtn${m.st==='fixing'?' w':''}" data-a="st" data-st="fixing">🔧 수정 중</button><button type="button" class="abtn${m.st==='done'?' w':''}" data-a="st" data-st="done">✅ 수정 완료</button><button type="button" class="abtn l" data-a="del">삭제</button></span></div><p></p><div class="mreply adm">${m.reply?`<div class="mr-h">↳ 단 답글 · ${dt(m.replyAt)}</div>`:''}<textarea maxlength="1000" rows="2" placeholder="이 건의에 답글 달기 (학생의 보낸 건의 밑에 보입니다)"></textarea><div class="abtns"><button type="button" class="abtn w" data-a="reply">${m.reply?'답글 고치기':'답글 달기'}</button>${m.reply?'<button type="button" class="abtn l" data-a="unreply">답글 지우기</button>':''}</div></div>`;d.querySelector('textarea').value=m.reply||'';
    d.querySelector('.meta b').textContent=m.name;if(m.sid){d.querySelector('.meta b').dataset.log=m.sid;d.querySelector('.meta b').classList.add('namebtn');}d.querySelector('p').textContent=m.body;
    let arm=0;d.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;
      if(b.dataset.a==='read')svSend({t:'adm',op:'mailread',id:m.id});
      else if(b.dataset.a==='st')svSend({t:'adm',op:'mailst',id:m.id,st:m.st===b.dataset.st?'':b.dataset.st});
      else if(b.dataset.a==='reply'){const v=d.querySelector('textarea').value.trim();if(!v){toast('답글 내용을 적으세요');return;}svSend({t:'adm',op:'mailreply',id:m.id,text:v});}
      else if(b.dataset.a==='unreply')svSend({t:'adm',op:'mailreply',id:m.id,text:''});
      else{if(Date.now()-arm>3000){arm=Date.now();b.textContent='한 번 더 누르면 삭제';return;}svSend({t:'adm',op:'maildel',id:m.id});}});
    el.appendChild(d);}
}

/* ---------------- admin top-up: coins fly into the balance ---------------- */
function adminNote(text){if(busy){whenIdle('note'+Math.random(),()=>adminNote(text));return;}const wrap=document.createElement("div");wrap.className="gift";wrap.innerHTML="<div class=\"gbox\"><span>"+esc(text)+"</span></div>";document.body.appendChild(wrap);setTimeout(()=>wrap.remove(),3500);}
function giftArrive(amount,text){
  if(busy){whenIdle('gift'+Math.random(),()=>giftArrive(amount,text));return;}
  const wrap=document.createElement('div');wrap.className='gift';wrap.innerHTML='<div class="gbox"><span>'+esc(text||'관리자가 용돈을 지급했습니다')+'</span><b>+'+fmt(amount)+'</b></div>';document.body.appendChild(wrap);
  const box=wrap.querySelector('.gbox'),bal=$('#bal');
  setTimeout(()=>{const a=box.getBoundingClientRect(),b=bal.getBoundingClientRect();const n=Math.min(18,6+Math.floor(Math.log10(Math.max(10,amount))*3));
    for(let i=0;i<n;i++){const c=document.createElement('div');c.className='coin-fly';c.style.left=(a.left+a.width/2-9+(rnd()-.5)*60)+'px';c.style.top=(a.top+a.height/2-9)+'px';wrap.appendChild(c);
      const dx=b.left+14-parseFloat(c.style.left),dy=b.top+b.height/2-9-parseFloat(c.style.top);
      c.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx*0.5+(rnd()-.5)*120}px,${dy*0.5-80}px) scale(1.2)`,opacity:1,offset:.5},{transform:`translate(${dx}px,${dy}px) scale(.6)`,opacity:.2}],{duration:900+rnd()*300,delay:i*60,easing:'cubic-bezier(.5,0,.6,1)',fill:'forwards'});}
    setTimeout(()=>{bal.classList.remove('gifted');void bal.offsetWidth;bal.classList.add('gifted');},900);
  },500);
  setTimeout(()=>wrap.remove(),3500);
}

/* ---------------- ops settings (admin): start points, give to everyone ---------------- */
function buildOps(){
  $('#opsList').innerHTML=`
  <div><div class="toggle" style="border-top:0;padding-top:0"><span><label for="pzAll">모든 게임 정지</label><div class="sub">켜면 새 판을 시작할 수 없습니다. 진행 중인 판은 끝까지 진행됩니다.</div></span><input type="checkbox" id="pzAll"></div>
  <div class="sub">게임별 정지</div><div class="pause-grid">${GIDS.map(g=>`<label><input type="checkbox" id="pz_${g}" data-g="${g}">${META[g].name}</label>`).join('')}</div></div>
  <div style="border-top:1px solid var(--sline);padding-top:10px"></div>
  <div><label for="opStart">가입 시 지급 포인트</label><div class="abtns" style="margin-top:4px"><input type="number" id="opStart" min="0" step="1000"><button type="button" class="abtn" id="opStartSave">저장</button></div><div class="sub">이미 가입한 학생에게는 영향이 없습니다. 수익률은 각자 가입할 때 받은 포인트를 기준으로 계산합니다.</div></div>
  <div><label for="opInv">친구 초대 보상</label><div class="abtns" style="margin-top:4px"><input type="number" id="opInv" min="0" step="500"><button type="button" class="abtn" id="opInvSave">저장</button></div><div class="sub">초대 링크로 가입한 친구를 승인하면 링크 주인에게 이만큼 지급합니다. 0이면 보상 없이 횟수만 셉니다.</div></div>
  <div><label for="opGarn">대출 자동 상환 비율 (%)</label><div class="abtns" style="margin-top:4px"><input type="number" id="opGarn" min="0" max="100" step="5"><button type="button" class="abtn" id="opGarnSave">저장</button></div><div class="sub">빚이 있는 학생이 게임에서 이기면 딴 돈(순이익)의 이만큼이 자동으로 대출소에 갑니다. 0이면 끕니다.</div></div>
  <div class="toggle" style="display:block"><label for="opAllAmt">한꺼번에 지급 · 회수</label><div class="abtns" style="margin-top:4px"><select id="opAllCls" style="background:var(--steel);border:1px solid var(--sline);color:var(--sink);border-radius:4px;padding:3px 6px;font-size:12px"><option value="0">전체</option>${[1,2,3,4,5,6,7].map(k=>`<option value="${k}">${k}반</option>`).join('')}</select><input type="number" id="opAllAmt" min="1" step="1000" placeholder="금액"><button type="button" class="abtn w" id="opAllGive">지급</button><button type="button" class="abtn l" id="opAllTake">회수</button></div></div>`;
  $('#opsList').insertAdjacentHTML('beforeend',`<div><label for="opInvCr">친구 초대 신용 점수</label><div class="abtns" style="margin-top:4px"><input type="number" id="opInvCr" min="0" max="50" step="1"><button type="button" class="abtn" id="opInvCrSave">저장</button></div><div class="sub">초대한 친구의 가입을 승인하면 링크 주인의 신용 점수가 이만큼 오릅니다. 0이면 오르지 않습니다.</div></div>
  <div class="toggle" style="display:block"><label for="opPwCur">관리자 비밀번호 변경</label><div class="abtns" style="margin-top:4px"><input type="password" id="opPwCur" placeholder="지금 비밀번호" autocomplete="current-password" style="width:120px"><input type="password" id="opPwNew" placeholder="새 비밀번호 (4자 이상)" autocomplete="new-password" style="width:150px"><input type="password" id="opPwNew2" placeholder="새 비밀번호 확인" autocomplete="new-password" style="width:130px"><button type="button" class="abtn" id="opPwSave">변경</button></div><div class="sub">다음 로그인부터 새 비밀번호를 씁니다. 잊어버리면 되돌릴 수 없으니 적어 두세요.</div></div>`);
  $('#opInvCrSave').onclick=()=>{const v=Math.floor(+$('#opInvCr').value);if(!(v>=0&&v<=50)||$('#opInvCr').value===''){toast('0~50 사이로 입력하세요');return;}svSend({t:'adm',op:'settings',inviteCredit:v});};
  $('#opPwSave').onclick=()=>{const a=$('#opPwCur').value,b=$('#opPwNew').value,c=$('#opPwNew2').value;if(!a||!b){toast('지금 비밀번호와 새 비밀번호를 입력하세요');return;}if(b.length<4){toast('새 비밀번호는 4자 이상이어야 합니다');return;}if(b!==c){toast('새 비밀번호 확인이 일치하지 않습니다');return;}if(svSend({t:'adm',op:'adminpw',cur:a,pw:b})){$('#opPwCur').value=$('#opPwNew').value=$('#opPwNew2').value='';}};
  $('#opsList').insertAdjacentHTML('beforeend',`<div class="toggle" style="display:block"><label>모든 학생 계정 삭제</label><div class="sub">가입한 학생과 가입 요청, 포인트·기록·대출·대화·건의를 전부 지웁니다. 되돌릴 수 없습니다. 확률 설정과 운영 설정은 그대로 둡니다.</div><div class="abtns" style="margin-top:4px"><button type="button" class="abtn l" id="opDelAll">모든 학생 삭제…</button></div></div>`);
  if(window.Notification){$('#opsList').insertAdjacentHTML('afterbegin',`<div><label>가입 요청 알림</label><div class="sub">새 가입 요청이 오면 어느 화면에 있든 오른쪽 위에 알림 카드가 뜨고 소리가 납니다. 다른 탭을 보고 있을 때도 알림을 받으려면 브라우저 알림을 켜세요.</div><div class="abtns" style="margin-top:4px"><button type="button" class="abtn" id="opNotif"></button></div><div style="border-top:1px solid var(--sline);margin-top:10px"></div></div>`);
    const pn=()=>{const p=Notification.permission;$('#opNotif').textContent=p==='granted'?'브라우저 알림 켜짐':p==='denied'?'브라우저에서 알림이 차단됨':'브라우저 알림 켜기';$('#opNotif').disabled=p!=='default';};pn();
    $('#opNotif').onclick=()=>{try{const r=Notification.requestPermission(pn);if(r&&r.then)r.then(pn);}catch(e){}};}
  $('#opDelAll').onclick=()=>{const n=(USERS||[]).length+(REQS||[]).length;const v=prompt('학생 '+n+'명(가입 요청 포함)의 계정과 기록을 모두 지웁니다. 되돌릴 수 없습니다.\n계속하려면 아래에 "모두 삭제"라고 입력하세요.');if(v==null)return;if(v.trim()!=='모두 삭제'){toast('문구가 달라서 삭제하지 않았습니다');return;}svSend({t:'adm',op:'delall',confirm:'모두 삭제'});};
  const setP=()=>{CFG.paused={all:$('#pzAll').checked,games:{}};GIDS.forEach(g=>{if($('#pz_'+g).checked)CFG.paused.games[g]=true;});saveCfg();paintPaused();};
  $('#pzAll').addEventListener('change',()=>{setP();toast($('#pzAll').checked?'모든 게임을 멈췄습니다':'모든 게임을 다시 열었습니다');});
  GIDS.forEach(g=>$('#pz_'+g).addEventListener('change',e=>{setP();toast(META[g].name+(e.target.checked?' 정지':' 다시 시작'));}));
  paintPaused();
  $('#opStartSave').onclick=()=>{const v=Math.floor(+$('#opStart').value);if(!(v>=0)||$('#opStart').value===''){toast('포인트를 입력하세요');return;}svSend({t:'adm',op:'settings',startBal:v});};
  $('#opInvSave').onclick=()=>{const v=Math.floor(+$('#opInv').value);if(!(v>=0)||$('#opInv').value===''){toast('포인트를 입력하세요');return;}svSend({t:'adm',op:'settings',inviteReward:v});};
  $('#opGarnSave').onclick=()=>{const v=Math.floor(+$('#opGarn').value);if(!(v>=0&&v<=100)||$('#opGarn').value===''){toast('0~100 사이로 입력하세요');return;}svSend({t:'adm',op:'settings',garnish:v});};
  const all=take=>{const a=Math.floor(+$('#opAllAmt').value);if(!(a>0)){toast('금액을 입력하세요');return;}svSend({t:'adm',op:'giveall',amount:a,cls:+$('#opAllCls').value,take});$('#opAllAmt').value='';};
  $('#opAllGive').onclick=()=>all(false);$('#opAllTake').onclick=()=>all(true);
  syncOps();
}
function syncOps(){const el=$('#opStart');if(el&&el!==document.activeElement)el.value=SETTINGS.startBal;const gn=$('#opGarn');if(gn&&gn!==document.activeElement)gn.value=SETTINGS.garnish==null?30:SETTINGS.garnish;const iv=$('#opInv');if(iv&&iv!==document.activeElement)iv.value=SETTINGS.inviteReward==null?1000:SETTINGS.inviteReward;const ic=$('#opInvCr');if(ic&&ic!==document.activeElement)ic.value=SETTINGS.inviteCredit==null?5:SETTINGS.inviteCredit;}

/* ---------------- loan (player): three lenders ---------------- */
const LENDER_ART={
  gold:{en:'GOLD BRIDGE CAPITAL',copy:'다음 판이 당신을 기다립니다',fine:'업계 최저 금리 시간당 10%부터 · 3분 입금',mark:'⛩'},
  moon:{en:'BLACKMOON CREDIT',copy:'심사 없이 3초 입금',fine:'다른 곳에서 거절당해도 OK · 시간당 20%부터',mark:'☾'},
  red:{en:'REDLINE LOAN',copy:'어디서도 안 될 때, 여기선 됩니다',fine:'신용 1점 이상 · 연체자 환영 · 시간당 40%부터',mark:'☎'},
  dark:{en:'ABYSS CAPITAL',copy:'모든 문이 닫힌 자에게만',fine:'파산자 전용 · 신용 무관 · 시간당 90% · 최대 500만P',mark:'◉'}};
const LENDER_NAME={gold:'골드브릿지 캐피탈',moon:'블랙문 크레딧',red:'레드라인 대부',dark:'심연 캐피탈'};
function lenderBanner(k,ad){const A=LENDER_ART[k];return`<div class="bn ${k}"><span class="bn-en">${A.en}</span><span class="bn-name">${LENDER_NAME[k]}</span><span class="bn-copy">${A.copy}</span><span class="bn-fine">${A.fine}</span><span class="bn-mark" aria-hidden="true">${A.mark}</span>${ad?'<span class="bn-cta">지금 바로 빌리기 →</span>':''}</div>`;}
let loanTimer=null,loanSel=null;
// 대출소 창구 직원 캐릭터 (직접 그린 SVG)
const LCHAR={
gold:{name:'황금수 지배인',role:'골드브릿지 캐피탈',svg:'<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M14 120c4-26 22-38 46-38s42 12 46 38z" fill="#1f2a44"/><path d="M40 86l20 30 20-30-8-4-12 14-12-14z" fill="#2c3a5e"/><path d="M47 84l13 20 13-20z" fill="#fff"/><path d="M57 88h6l3 19-6 6-6-6z" fill="#d9a82e"/><circle cx="82" cy="98" r="3" fill="#ffd34d"/><rect x="52" y="68" width="16" height="18" rx="5" fill="#ecc19c"/><ellipse cx="60" cy="52" rx="24" ry="27" fill="#f6d2b0"/><ellipse cx="36" cy="55" rx="4" ry="6" fill="#efc6a2"/><ellipse cx="84" cy="55" rx="4" ry="6" fill="#efc6a2"/><path d="M35 50c-1-21 12-31 26-31s26 9 25 29c-5-10-14-15-27-15-11 0-18 6-24 17z" fill="#2b2118"/><path d="M47 30c8-5 20-5 30 2" stroke="#4a3a2a" stroke-width="2" fill="none"/><circle cx="50" cy="54" r="7.5" fill="#fff3" stroke="#d9a82e" stroke-width="2.4"/><circle cx="70" cy="54" r="7.5" fill="#fff3" stroke="#d9a82e" stroke-width="2.4"/><path d="M57.5 54h5" stroke="#d9a82e" stroke-width="2.4"/><circle cx="50" cy="55" r="2.2" fill="#222"/><circle cx="70" cy="55" r="2.2" fill="#222"/><path d="M52 63q8-4 16 0" stroke="#2b2118" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M50 68q10 8 20 0" stroke="#8a3b2a" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="44" cy="64" rx="4" ry="2.5" fill="#f3a58a" opacity=".5"/><ellipse cx="76" cy="64" rx="4" ry="2.5" fill="#f3a58a" opacity=".5"/></svg>',
  say:{ok:['어서 오십시오, 고객님. 업계 최저 금리로 모시겠습니다.','신용이 곧 재산입니다. 천천히 둘러보세요.','오늘도 한 판 하시게요? 든든하게 채워 드리죠.'],busy:['기한 안에만 갚으시면 신용 점수가 오릅니다.','이자는 시간마다 붙습니다. 잊지 마세요, 고객님.'],hot:['고객님, 기한이 얼마 안 남았습니다. 지금 바로 상환하시죠.','웃는 얼굴로 말씀드릴 때 갚으시는 게 좋습니다.'],late:['고객님… 기한이 지났습니다. 신용이 깎이고 있어요.','저도 더는 웃으면서 못 기다립니다. 당장 갚으십시오!'],off:['죄송합니다. 저희는 B등급 이상 고객님만 모십니다.']}},
moon:{name:'문 실장',role:'블랙문 크레딧',svg:'<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M10 120c2-30 22-46 50-46s48 16 50 46z" fill="#241a4a"/><path d="M60 92a9 9 0 1 0 7 15a7 7 0 1 1-7-15z" fill="#c9b8ff"/><path d="M26 64c0-28 15-46 34-46s34 18 34 46c0 12-5 20-9 24H35c-4-4-9-12-9-24z" fill="#1a1238"/><path d="M34 64c0-22 11-36 26-36s26 14 26 36" fill="#120c2a"/><ellipse cx="60" cy="60" rx="19" ry="22" fill="#eadff3"/><path d="M40 52c5-12 13-17 20-17s15 5 20 17c-5-4-9-6-13-6l-7 6-7-6c-4 0-8 2-13 6z" fill="#0d0820"/><path d="M47 60q5-4 10 0" stroke="#5b2a9a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M63 60q5-4 10 0" stroke="#5b2a9a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M53 72q8 4 14-3" stroke="#7a2a6a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M80 66a5 5 0 1 0 4 7a4 4 0 1 1-4-7z" fill="#ffe14d"/><circle cx="46" cy="66" r="3" fill="#c9a0e6" opacity=".5"/><circle cx="74" cy="66" r="3" fill="#c9a0e6" opacity=".5"/></svg>',
  say:{ok:['다른 데서 거절당하셨죠? 괜찮아요. 저희는 안 물어봐요.','심사요? 그런 거 없어요. 3초면 들어갑니다.','쉿… 조용히, 빠르게. 그게 블랙문 방식이죠.'],busy:['기한… 기억하시죠? 저희는 잊지 않거든요.','조금 더 필요하세요? 이자는 좀 오르지만요.'],hot:['시간 얼마 없는 거 아시죠? 저 지금 웃는 거 아니에요.','이자 계속 붙어요. 빨리요.'],late:['기한이 지났네요. 이제 주변 분들께 연락드려야 할까요?','장난은 여기까지예요. 당장 갚으세요.'],off:['C등급 이상만 받아요. 신용 좀 올리고 오세요.']}},
red:{name:'강철두 팀장',role:'레드라인 대부',svg:'<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M12 120c4-28 22-40 48-40s44 12 48 40z" fill="#9a0f14"/><path d="M22 120c3-18 10-28 20-33l-4 33zM98 120c-3-18-10-28-20-33l4 33z" fill="#6e0a0e"/><path d="M44 84l16 20 16-20z" fill="#111"/><path d="M46 88q14 16 28 0" stroke="#ffcf4a" stroke-width="3" fill="none"/><rect x="49" y="66" width="22" height="20" rx="6" fill="#d39e76"/><path d="M33 50c0-20 12-30 27-30s27 10 27 30v6c0 16-12 26-27 26S33 72 33 56z" fill="#e0b08a"/><ellipse cx="33" cy="56" rx="4" ry="6" fill="#d8a680"/><ellipse cx="87" cy="56" rx="4" ry="6" fill="#d8a680"/><path d="M33 46c1-17 13-25 27-25s26 8 27 25c-5-6-13-9-27-9s-22 3-27 9z" fill="#262626"/><path d="M37 49h46v4c0 7-4 10-10 10h-5c-5 0-7-3-8-6-1 3-3 6-8 6h-5c-6 0-10-3-10-10z" fill="#0b0b0b"/><path d="M42 52h7M66 52h7" stroke="#ffffff55" stroke-width="2" stroke-linecap="round"/><path d="M74 64l7 9M76 67l-3 2M78 70l-3 2" stroke="#a5523a" stroke-width="1.6" stroke-linecap="round"/><path d="M51 74q9-5 18 0" stroke="#6b2a1a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M44 42l10 3M76 42l-10 3" stroke="#262626" stroke-width="3" stroke-linecap="round"/></svg>',
  say:{ok:['돈 필요해? 등급 같은 건 안 따진다. 빌려 가.','어디서도 안 되지? 여기선 된다. 대신 이자는 세다.','망설이지 마. 다음 판에서 다 찾으면 되잖아.'],busy:['6시간이다. 1분이라도 넘기면 그때부턴 내가 찾아간다.','갚을 돈 준비는 되고 있겠지?'],hot:['시간 다 돼 간다. 지금 갚아. 두 번 말 안 한다.','표정 보면 모르겠냐? 빨리 갚아.'],late:['기한 지났다. 오늘 안에 해결 못 하면 각오해.','너 지금 장난하냐?! 당장 가져와!!'],off:['신용 0점? 파산한 놈한텐 안 빌려준다. 1점이라도 만들어 와.','…오늘은 장사 안 한다.']}},
dark:{name:'흑묵 회장',role:'심연 캐피탈',svg:'<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M8 120c4-30 24-44 52-44s48 14 52 44z" fill="#0b0b10"/><path d="M44 80l16 26 16-26z" fill="#1c1c26"/><path d="M57 84h6l2 20-5 5-5-5z" fill="#7a0010"/><path d="M24 64C24 32 40 12 60 12s36 20 36 52c0 10-3 18-7 24H31c-4-6-7-14-7-24z" fill="#040406"/><ellipse cx="60" cy="56" rx="21" ry="24" fill="#2b2b33"/><path d="M38 52c4-15 12-22 22-22s18 7 22 22c-6-7-13-10-22-10s-16 3-22 10z" fill="#040406"/><ellipse cx="50" cy="55" rx="9" ry="5" fill="#ff1f3a" opacity=".22"/><ellipse cx="70" cy="55" rx="9" ry="5" fill="#ff1f3a" opacity=".22"/><ellipse cx="50" cy="55" rx="4.5" ry="2" fill="#ff2a44"/><ellipse cx="70" cy="55" rx="4.5" ry="2" fill="#ff2a44"/><path d="M51 70q9 5 18 0" stroke="#8a8a98" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M84 96l8-2M86 102l8-1" stroke="#3a3a48" stroke-width="2" stroke-linecap="round"/></svg>',
  say:{ok:['…여기까지 왔군. 다들 결국 여기로 온다.','세 곳 다 등을 돌렸지? 우리는 안 돌린다. 대신 대가는 크다.','500만. 한 번에 다 되찾을 수 있다… 그렇게 믿고 싶겠지.'],busy:['시간당 90%. 여섯 시간이면 원금의 여섯 배가 넘는다.','도망칠 곳은 없다. 여기가 마지막이니까.'],hot:['시계 소리가 들리나? 우리는 들린다.','웃음이 사라졌군. 갚을 시간이다.'],late:['기한은 끝났다. 이제 너는 우리 것이다.','어둠 속에서는 아무도 너를 못 찾는다… 우리 빼고!!'],off:['…아직 네가 올 곳이 아니다.']}}};
// 표정 단계: 0 평소 · 1 언짢음 · 2 화남 · 3 폭발
const LFACE={gold:{f:'#f6d2b0',e:[50,70],ey:54,by:44,m:[60,69,11],v:[78,30]},moon:{f:'#eadff3',e:[52,68],ey:60,by:54,m:[60,71,9],v:[76,40]},red:{f:'#e0b08a',e:[49,71],ey:52,by:44,m:[60,74,11],v:[78,30]},dark:{f:'#2b2b33',e:[50,70],ey:55,by:46,m:[60,70,10],v:[78,34]}};
function lcSvg(k,mood){const s=LCHAR[k].svg;if(!mood)return s;const F=LFACE[k],[x1,x2]=F.e,by=F.by,[mx,my,mr]=F.m,[vx,vy]=F.v,sw=mood>=2?3.6:3;
  let o='';
  if(mood>=2)o+='<ellipse cx="60" cy="'+(F.ey+6)+'" rx="22" ry="20" fill="#ff2a1a" opacity="'+(mood>=3?.42:.24)+'"/>';
  const d=mood>=2?5:3;o+='<path d="M'+(x1-8)+' '+(by-d)+'L'+(x1+6)+' '+(by+d)+'M'+(x2+8)+' '+(by-d)+'L'+(x2-6)+' '+(by+d)+'" stroke="#1a0d08" stroke-width="'+sw+'" stroke-linecap="round"/>';
  o+='<ellipse cx="'+mx+'" cy="'+my+'" rx="'+mr+'" ry="5" fill="'+F.f+'"/>'+(mood>=2?'<ellipse cx="'+mx+'" cy="'+my+'" rx="'+mr+'" ry="5" fill="#ff2a1a" opacity="'+(mood>=3?.42:.24)+'"/>':'');
  if(mood===1)o+='<path d="M'+(mx-7)+' '+my+'h14" stroke="#5a2a1a" stroke-width="2.6" stroke-linecap="round"/>';
  else if(mood===2)o+='<path d="M'+(mx-8)+' '+(my+3)+'q8-7 16 0" stroke="#5a1a0a" stroke-width="2.8" fill="none" stroke-linecap="round"/>';
  else o+='<ellipse cx="'+mx+'" cy="'+(my+1)+'" rx="7" ry="5.5" fill="#3a0806"/><ellipse cx="'+mx+'" cy="'+(my+3.5)+'" rx="4" ry="2" fill="#e0504a"/><path d="M'+(mx-6)+' '+(my-2.5)+'h12" stroke="#fff" stroke-width="2"/>';
  if(mood>=2){const vein=(x,y,r)=>'<path d="M'+(x-r)+' '+(y-r*.3)+'q'+r*.7+' 0 '+r*.7+' '+(-r*.7)+'M'+(x+r)+' '+(y-r*.3)+'q'+(-r*.7)+' 0 '+(-r*.7)+' '+(-r*.7)+'M'+(x-r)+' '+(y+r*.3)+'q'+r*.7+' 0 '+r*.7+' '+r*.7+'M'+(x+r)+' '+(y+r*.3)+'q'+(-r*.7)+' 0 '+(-r*.7)+' '+r*.7+'" stroke="#e0201a" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    o+=vein(vx,vy,6);if(mood>=3)o+=vein(120-vx,vy+4,5);}
  if(mood>=3)o+='<g class="lc-steam" fill="#fff" opacity=".8"><circle cx="26" cy="34" r="6"/><circle cx="21" cy="23" r="4.5"/><circle cx="94" cy="34" r="6"/><circle cx="99" cy="23" r="4.5"/></g>';
  return s.replace('</svg>',o+'</svg>');}
const lcMood=a=>{if(!a)return 0;const age=Date.now()-a.at;return a.late||age>LOAN_TERM?3:age>LOAN_TERM*.75?2:age>LOAN_TERM/3?1:0;};
function lcSay(k,st){const L=LCHAR[k].say[st]||LCHAR[k].say.ok;return L[Math.floor(Date.now()/9000)%L.length];}
function loanPick(k){loanSel=k;if(view==='loan')renderLoan();}
const hm=ms=>{const m=Math.max(0,Math.floor(ms/60000));return Math.floor(m/60)+'시간 '+(m%60)+'분';};
const whenTxt=t=>{const d=new Date(t);return(d.getMonth()+1)+'/'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
const loanAmt={};
function borrowForm(L,more){const cr=S.me.credit||{},lmin=cr.min||1000,avail=L.avail==null?(cr.avail==null?500000:cr.avail):L.avail,cnt=L.count||0,rate=L.rates[Math.min(cnt,2)],a=L.active,exp=!!(a&&a.at+LOAN_TERM<=Date.now());
  if(loanAmt[L.k]!=null&&loanAmt[L.k]>avail)loanAmt[L.k]=avail;const amt=Math.max(0,Math.floor(+loanAmt[L.k]||0));
  const lock=!!L.locked,full=avail<lmin,off=lock||full||exp,can=!busy&&!off;
  return `<div class="row"><span>${more?'더 빌릴 금액':'빌릴 금액'} <b style="color:var(--brass2)">최대 ${fmt(avail)}</b></span><span class="loan-in"><input type="number" data-amt="${L.k}" min="${lmin}" max="${avail}" step="1000" value="${amt||''}" aria-label="${L.name} 빌릴 금액" ${off?'disabled':''}>P</span></div>
          <div class="row"><span>${more?'더 빌리면 바뀌는 이자 (빚 전체)':'시간당 이자'}</span><b>시간당 ${Math.round(rate*100)}%</b></div>
          ${more?'':`<div class="row"><span>6시간 뒤 갚을 돈</span><b style="color:#e08a80" data-due="${L.k}">${fmt(amt*(1+rate*6))}</b></div>
          <div class="row"><span>필요한 신용 등급</span><b style="color:${lock?'#e08a80':'inherit'}">${L.fixed?'파산자 전용':L.min>0&&L.min<25?'신용 '+L.min+'점 이상':L.min?L.minGrade+' 이상':'누구나'}</b></div>`}
          <div class="row"><span>${L.fixed?'이 대출소 한도 (고정)':'이 대출소 한도 (등급 한도 × '+(L.mult||1)+')'}</span><b>${fmt(L.cap==null?avail:L.cap)}</b></div>
          <div class="hint" style="text-align:right">최소 ${fmt(lmin)}부터 · <button type="button" class="linkbtn" data-fill="${L.k}" data-max="${avail}" ${off?'disabled':''}>최대 금액 넣기</button></div>
          ${L.ban?`<button class="btn primary" type="button" data-unban="${L.k}" data-fee="${L.banFee}" ${L.banPaid||busy?'disabled':''}>${L.banPaid?'✅ 거래 재개 비용 냄':'💸 '+fmt(L.banFee)+' 내고 거래 재개'}</button>`:''}<button ${L.ban?'hidden':''} class="btn ${more?'':'primary'}" type="button" data-loan="${L.k}" data-rate="${rate}" data-max="${avail}" ${can?'':'disabled'}>${L.ban?'거래 금지':lock?(L.min>0&&L.min<25?'신용 점수 부족':'신용 등급 부족'):exp?'만기 지남 · 먼저 갚기':full?'한도를 모두 썼습니다':more?'더 빌리기':'빌리기'}</button>
          <div class="hint">${L.ban?'모든 창구('+L.banTot+'곳)에 신용 100점 최대 한도만큼 내면 대출 금지가 풀립니다. 지금 '+L.banN+'/'+L.banTot+'곳 냄':lock?(L.min>0&&L.min<25?'신용 점수가 '+L.min+'점 이상이어야 합니다. 지금 '+(cr.score||0)+'점입니다.':'지금 등급('+(cr.grade||'B')+')으로는 여기서 빌릴 수 없습니다.'):exp?'만기가 지난 대출은 갚아야 더 빌릴 수 있습니다.':full?'이 대출소의 한도('+fmt(L.cap||0)+')를 모두 빌렸습니다.':can?(more?'기한은 처음 빌린 때부터 6시간 그대로입니다.':''):'판이 끝난 뒤에 빌릴 수 있습니다.'}</div>`;}
function renderLoan(){
  paintBk();
  const el=$('#loanCard');if(!el||!S.me)return;clearInterval(loanTimer);
  const paint=()=>{
    const Ls=myLenders();const td=totalDebt();
    $('#loanTotal').textContent=td?'빚 합계 '+fmt(td)+' ('+activeOf().length+'곳)':'';
    const cr=S.me.credit||{score:50,grade:'B'},gp=S.me.garnish==null?30:S.me.garnish;
    $('#creditBar').innerHTML=`<span>신용 등급</span><span class="cg ${cr.grade}">${cr.grade}</span><span>${cr.score}점 / 100</span><span class="meter"><i style="width:${cr.score}%"></i></span><span><b>등급 한도 ${fmt(cr.limit||500000)}</b> · 대출소에 따라 1~5배</span><span class="hint">${td&&gp?'빚이 있는 동안 딴 돈의 '+gp+'%가 자동 상환됩니다':'등급이 오르면 한도가 늘어납니다'}</span>`;
    if(Ls.some(L=>L.ban))$('#creditBar').insertAdjacentHTML('beforeend','<div class="loan-ban"><b>⛔ 대출 영구 금지</b><span>심연 캐피탈 빚을 남기고 파산해서 이제 어떤 대출소도 돈을 빌려주지 않습니다. 풀려면 <b>모든 창구에 각각 신용 100점 최대 한도</b>(골드 100만 · 블랙문 300만 · 레드라인 500만 · 심연 500만P)를 내야 합니다. 지금 '+(Ls[0].banN||0)+'/'+(Ls[0].banTot||4)+'곳 냄.</span></div>');
    if(!Ls.some(L=>L.k===loanSel))loanSel=(activeOf()[0]||Ls[0]||{}).k;
    const parts=Ls.map((L,li)=>{
      const a=L.active,cnt=L.count||0,ti=Math.min(cnt,2);
      const tiers=`<div class="tiers">${L.rates.map((rt,i)=>`<span class="${!a&&i===ti?'next':i<ti?'used':''}">${i===2?'3번째~':(i+1)+'번째'}<br>시간당 ${Math.round(rt*100)}%</span>`).join('')}</div>`;
      let body;
      if(a){const debt=debtNow(a),left=a.at+LOAN_TERM-Date.now(),exp=left<=0,hrs=(Date.now()-a.at)/3600000;
        body=`<div class="eyebrow" style="color:${exp?'#e08a80':'var(--mute)'}">${exp?'만기 지남 · 게임 불가':'대출 사용 중'}</div>
          <div><div class="hint">지금 갚아야 할 금액</div><div class="loan-big">${fmt(debt)}</div></div>
          <div class="row"><span>빌린 돈</span><b>${fmt(a.principal)}</b></div>
          <div class="row"><span>지금까지 붙은 이자 (지금 시간당 ${Math.round(a.rate*100)}%)</span><b>${fmt(debt+(a.paid||0)-a.principal)}</b></div>
          ${a.paid?`<div class="row"><span>자동 상환으로 이미 낸 돈</span><b>−${fmt(a.paid)}</b></div>`:''}
          <div class="row"><span>${exp?'사용 기간':'게임에 쓸 수 있는 남은 시간'}</span><b style="color:${exp?'#e08a80':'inherit'}">${exp?'끝남':hm(left)}</b></div>
          <button class="btn primary" type="button" data-repay="${L.k}" ${S.bal>=debt&&!busy?'':'disabled'}>${fmt(debt)} 갚기</button>
          <div class="hint">${S.bal>=debt?'':'갚으려면 '+fmt(debt-S.bal)+'가 더 필요합니다.'}</div>
          <div class="topup"><div class="eyebrow">더 빌리기</div>${borrowForm(L,true)}</div>`;}
      else body=borrowForm(L,false);
      const mood=lcMood(a),st=a?(mood>=3?{c:'late',t:'만기 지남'}:{c:mood>=2?'hot':'busy',t:'빚 '+fmt(debtNow(a))}):L.ban?{c:'ban',t:'거래 금지'}:L.locked?{c:'off',t:L.min>0&&L.min<25?'신용 부족':'등급 부족'}:{c:'ok',t:'바로 상담'};
      return{L,st,mood,no:li+1,html:`<div class="lender counter ${L.k}"><div class="glass">${lenderBanner(L.k)}<div class="lc-big mood${mood}">${lcSvg(L.k,mood)}</div><div class="grill" aria-hidden="true"></div><div class="glass-plate">${li+1}번 창구</div></div><div class="ledge" aria-hidden="true"></div><div class="lc-say ${L.k} mood${mood}"><span class="lc-ava mood${mood}">${lcSvg(L.k,mood)}</span><div class="lc-bub"><b>${LCHAR[L.k].name}</b><small>${LCHAR[L.k].role} · ${li+1}번 창구</small><p>${lcSay(L.k,st.c)}</p></div></div><div class="lbody slip"><div class="slip-h"><b>${a?'대출 거래 내역':'대출 신청서'}</b><span>${LENDER_NAME[L.k]} · ${li+1}번 창구</span></div>${body}</div></div>`};
    });
    const sel=parts.find(p=>p.L.k===loanSel)||parts[0];
    el.innerHTML=`<div class="bank-hall"><div class="bank-sign"><span>HOUSE EDGE 금융센터</span><b>대출 상담 창구</b><small>원하는 창구를 눌러 상담을 받으세요</small></div><div class="tellers n${parts.length}" role="tablist" aria-label="대출 창구">${parts.map(p=>`<button type="button" role="tab" class="teller ${p.L.k}${p===sel?' on':''}" data-teller="${p.L.k}" aria-selected="${p===sel}"><span class="t-ava mood${p.mood}">${lcSvg(p.L.k,p.mood)}</span><span class="t-led">0${p.no}</span><span class="t-no">${p.no}번 창구</span><b class="t-name">${LENDER_NAME[p.L.k]}</b><span class="t-rate">지금 이자 시간당 ${Math.round((p.L.active?p.L.active.rate:p.L.rates[Math.min(p.L.count||0,2)])*100)}%</span><span class="t-st ${p.st.c}"><i></i>${p.st.t}</span></button>`).join('')}</div>${sel?sel.html:''}</div>`;
  };
  paint();loanTimer=setInterval(()=>{if(view!=='loan'){clearInterval(loanTimer);return;}if(!el.contains(document.activeElement))paint();},1000);
}
$('#loanCard').addEventListener('click',e=>{const b=e.target.closest('[data-teller]');if(b){loanPick(b.dataset.teller);}});
$('#loanCard').addEventListener('click',e=>{const b=e.target.closest('[data-fill]');if(!b||b.disabled)return;const i=$('#loanCard').querySelector('[data-amt="'+b.dataset.fill+'"]');if(i){i.value=b.dataset.max;i.dispatchEvent(new Event('input',{bubbles:true}));}});
$('#loanCard').addEventListener('click',e=>{const b=e.target.closest('[data-pct]');if(!b||b.disabled)return;const i=$('#loanCard').querySelector('[data-amt="'+b.dataset.k+'"]');if(!i)return;
  i.value=Math.max(+b.dataset.min,Math.floor(+b.dataset.max*(+b.dataset.pct)/100));i.dispatchEvent(new Event('input',{bubbles:true}));});
$('#loanCard').addEventListener('input',e=>{const i=e.target.closest('[data-amt]');if(!i)return;const k=i.dataset.amt;loanAmt[k]=Math.max(0,Math.floor(+i.value||0));
  $('#loanCard').querySelectorAll('[data-pct][data-k="'+k+'"]').forEach(b=>b.setAttribute('aria-pressed',String(loanAmt[k]===Math.max(+b.dataset.min,Math.floor(+b.dataset.max*(+b.dataset.pct)/100)))));
  const due=$('#loanCard').querySelector('[data-due="'+k+'"]'),btn=$('#loanCard').querySelector('[data-loan="'+k+'"]');if(due&&btn)due.textContent=fmt(loanAmt[k]*(1+(+btn.dataset.rate)*6));});
$('#loanCard').addEventListener('click',e=>{const u=e.target.closest('[data-unban]');if(!u||u.disabled)return;const L=myLenders().find(x=>x.k===u.dataset.unban);if(!confirm((L?L.name:'')+'에 '+fmt(+u.dataset.fee)+'를 내고 거래 재개를 신청할까요?\n되돌릴 수 없습니다. 모든 창구에 내야 대출 금지가 풀립니다.'))return;if(!svSend({t:'unban',k:u.dataset.unban}))toast('서버에 연결되어 있지 않습니다');});
$('#loanCard').addEventListener('click',e=>{const b=e.target.closest('[data-loan],[data-repay]');if(!b||b.disabled)return;
  if(b.dataset.loan){const cr=S.me.credit||{},a=Math.floor(+loanAmt[b.dataset.loan]||0);if(a<(cr.min||1000)){toast('빌릴 금액을 '+fmt(cr.min||1000)+' 이상으로 적으세요');return;}if(a>+b.dataset.max){toast('이 대출소에서 더 빌릴 수 있는 돈은 '+fmt(+b.dataset.max)+'까지입니다');return;}}
  const m=b.dataset.loan?{t:'loan',k:b.dataset.loan,amount:Math.floor(+loanAmt[b.dataset.loan]||0)}:{t:'repay',k:b.dataset.repay};if(!svSend(m))toast('서버에 연결되어 있지 않습니다');});
['#lobbyAd','#brokeAd'].forEach(id=>$(id).addEventListener('click',()=>show('loan')));
$('#lobbyLottoBtn').onclick=()=>show('lotto');
$('#brokeLoan').onclick=()=>show('loan');
setInterval(()=>{if(S.me&&activeOf().length&&!busy)updateBal();},30000);

/* ---------------- 1:1 chat ---------------- */
const tm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
function paintLog(el,msgs,mine,key){
  const sig=(key||'')+'|'+(msgs||[]).length+'|'+(((msgs||[]).at(-1)||{}).t||0);if(el._sig===sig)return;el._sig=sig;
  el.innerHTML='';
  for(const m of msgs||[]){const d=document.createElement('div');d.className='bubble '+(m.from==='system'?'sys':m.from===mine?'me':'them');d.textContent=m.body;
    if(m.from!=='system'){const s=document.createElement('small');s.textContent=(m.from===mine?'나':m.from==='admin'?'관리자':'학생')+' · '+tm(m.t);d.appendChild(s);}
    el.appendChild(d);}
  el.scrollTop=el.scrollHeight;
}
function renderChat(){
  const ch=S.chat;paintLog($('#chatLog'),ch?ch.msgs:[],'user');
  const open=!!(ch&&ch.open);$('#chatIn').disabled=!open;$('#chatState').textContent=open?'대화 중':'대화가 끝났습니다';
}
$('#chatForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#chatIn').value.trim();if(!v)return;if(svSend({t:'chat',body:v}))$('#chatIn').value='';else toast('서버에 연결되어 있지 않습니다');});

let admChat=null;const typingAt={};let typingTimer=null;
function chatTyping(sid){typingAt[sid]=Date.now();paintTyping();clearTimeout(typingTimer);typingTimer=setTimeout(paintTyping,3200);}
function paintTyping(){const el=$('#admTyping');if(!el)return;const on=!!admChat&&Date.now()-(typingAt[admChat]||0)<3000;el.hidden=!on;if(on){const lg=$('#admChatLog');lg.scrollTop=lg.scrollHeight;}}
let typeSent=0;$('#chatIn').addEventListener('input',()=>{if($('#chatIn').value&&Date.now()-typeSent>1200){typeSent=Date.now();svSend({t:'typing'});}});
function renderChats(){
  const list=Object.entries(CHATS||{}).filter(([,c])=>c&&Array.isArray(c.msgs));const unread=list.reduce((a,[,c])=>a+(c.unread||0),0);
  const bd=$('#chatBadge');bd.hidden=!unread;bd.textContent=unread;
  if(view!=='chats')return;
  const pick=$('#chatPick');const cur0=pick.value;
  const psig=(USERS||[]).map(u=>u.sid+(u.online?'+':'-')).join();
  if(pick._sig!==psig&&document.activeElement!==pick){pick._sig=psig;pick.innerHTML='<option value="">새 대화: 학생 고르기</option>'+(USERS||[]).slice().sort((a,b)=>a.cls-b.cls||a.num-b.num).map(u=>`<option value="${u.sid}">${u.cls}반 ${u.num}번 ${esc(u.name)}${u.online?' (접속 중)':''}</option>`).join('');pick.value=cur0;}
  if(admChat&&!CHATS[admChat]){const nu=(USERS||[]).find(x=>x.sid===admChat);if(nu)list.push([admChat,{name:nu.name,cls:nu.cls,num:nu.num,open:false,unread:0,msgs:[],fresh:true}]);}
  if(document.activeElement!==pick)pick.value=admChat&&[...pick.options].some(o=>o.value===admChat)?admChat:'';
  list.sort((a,b)=>(!!b[1].fresh-!!a[1].fresh)||(b[1].open-a[1].open)||((b[1].msgs.at(-1)||{}).t||0)-((a[1].msgs.at(-1)||{}).t||0));
  const cl=$('#convList');const csig=admChat+'|'+list.map(([sid,c])=>sid+':'+(c.open?1:0)+':'+(c.unread||0)+':'+c.msgs.length+':'+((c.msgs.at(-1)||{}).t||0)).join();
  if(cl._sig!==csig){cl._sig=csig;cl.innerHTML='';
  if(!list.length)cl.innerHTML='<div class="empty-note">아직 대화가 없습니다.</div>';
  for(const [sid,c] of list){const b=document.createElement('button');b.type='button';b.className='conv';b.setAttribute('aria-pressed',String(sid===admChat));
    const last=c.msgs[c.msgs.length-1];
    b.innerHTML=`<span><b style="font-weight:500"></b> ${c.open?'<span class="tag on">대화 중</span>':''} ${c.unread?'<span class="badge" style="display:inline-block;min-width:18px;padding:0 5px;border-radius:9px;background:var(--red);color:#fff;font-size:11px;text-align:center">'+c.unread+'</span>':''}</span><small></small>`;
    b.querySelector('b').textContent=c.cls+'반 '+c.num+'번 '+c.name;b.querySelector('small').textContent=last?last.body:c.fresh?'새 대화 · 메시지를 보내면 시작됩니다':'';
    b.onclick=()=>{admChat=sid;renderChats();};cl.appendChild(b);}}
  const c=admChat&&CHATS[admChat];const u=admChat&&(USERS||[]).find(x=>x.sid===admChat);
  $('#admChatTitle').textContent=admChat?((u?u.cls+'반 '+u.num+'번 '+u.name:(c?c.name:admChat))):'대화를 고르세요';
  if(admChat){$('#admChatTitle').dataset.log=admChat;$('#admChatTitle').className='namebtn';}else{delete $('#admChatTitle').dataset.log;$('#admChatTitle').className='';}
  $('#admChatIn').disabled=!admChat;$('#admChatClose').hidden=!(c&&c.open);
  $('#admChatState').textContent=!admChat?'':c&&c.open?(u&&u.pending?'학생이 판을 끝내면 대화 화면으로 넘어갑니다':'대화 중 · 학생은 게임을 할 수 없습니다'):'메시지를 보내면 대화가 시작됩니다';
  if(c&&c.msgs.length&&(c.msgs.at(-1)||{}).from==='user'&&Date.now()-(c.msgs.at(-1).t||0)<1500)typingAt[admChat]=0;
  paintLog($('#admChatLog'),c?c.msgs:[],'admin',admChat);paintTyping();
  if(c&&c.unread)svSend({t:'adm',op:'chatseen',sid:admChat});
}
$('#chatPick').addEventListener('change',e=>{if(e.target.value){admChat=e.target.value;e.target.blur();renderChats();$('#admChatIn').closest('.chat-box').scrollIntoView({block:'nearest'});$('#admChatIn').focus();toast('대화 상대를 골랐습니다. 메시지를 적어 보내세요');}});
$('#admChatForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#admChatIn').value.trim();if(!v||!admChat)return;if(svSend({t:'adm',op:'chat',sid:admChat,body:v}))$('#admChatIn').value='';});
let ccArm=0;$('#admChatClose').onclick=e=>{if(!admChat)return;if(Date.now()-ccArm>3000){ccArm=Date.now();e.target.textContent='한 번 더 누르면 끝내기';return;}e.target.textContent='대화 끝내기';svSend({t:'adm',op:'chatclose',sid:admChat});};

/* ---------------- 함께 경주: rooms between students ---------------- */
let ROOMLIST=[],roomSkew=0,raceRun=null,raceDone=null,roomsBuilt=false;
const RICON={horse:'🐎',snail:'🐌'},RNAME={horse:'경마',snail:'달팽이 경주'};
const myRoom=()=>S.me?ROOMLIST.find(r=>r.players.some(p=>p.sid===S.me.sid))||null:null;
const srvNow=()=>Date.now()+roomSkew;const secLeft=t=>Math.max(0,Math.ceil((t-srvNow())/1000));
function onRooms(m){roomSkew=(m.now||Date.now())-Date.now();ROOMLIST=m.list||[];
  if(S.admin){paintRoomsAdm();return;}if(!S.me)return;
  const n=ROOMLIST.filter(r=>r.state==='wait').length;$('#pvpN').textContent=n?'열린 방 '+n+'개':'';
  const r=myRoom();
  if(r&&r.state==='race'&&(!raceRun||raceRun.id!==r.id)&&(!raceDone||raceDone.id!==r.id))startRoomRace(r);
  roomInvites();paintVote();if(view==='rooms')renderRooms();}
// a new room: everyone online who is not in a room gets an invitation card with the minimum bet
const seenRooms=new Set();
function roomInvites(){const box=$('#reqAlert'),mine=myRoom();
  box.querySelectorAll('[data-room]').forEach(d=>{const x=ROOMLIST.find(r=>r.id===d.dataset.room);if(mine||!x||x.state!=='wait'||x.players.length>=x.cap)d.remove();});
  for(const x of ROOMLIST){if(seenRooms.has(x.id))continue;seenRooms.add(x.id);
    if(mine||x.state!=='wait'||x.players.length>=x.cap||x.host===S.me.sid)continue;
    const h=x.players.find(p=>p.sid===x.host)||x.players[0]||{name:'?'};const d=document.createElement('div');d.className='room-invite';d.dataset.room=x.id;
    d.innerHTML=`<b>${RICON[x.g]} 함께 ${RNAME[x.g]}에 참가하시겠습니까?</b><span>${esc(h.name)} 님이 방을 만들었습니다.</span><span>최소 베팅금 <b class="num">${fmt(x.min)}</b> · 최대 ${x.cap}명 · 이긴 한 명이 판돈을 모두 가져갑니다.</span><span class="ri-btns"><button type="button" class="btn primary" data-a="join">${fmt(x.min)} 걸고 참가</button><button type="button" class="btn" data-a="see">방 보기</button><button type="button" class="btn" data-a="x">닫기</button></span>`;
    d.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
      if(a==='join'){if(busy){toast('판이 끝난 뒤에 참가할 수 있습니다');return;}if(S.bal<x.min){toast('보유 포인트가 최소 베팅금보다 적습니다');return;}svSend({t:'room',op:'join',id:x.id,bet:x.min});show('rooms');}
      else if(a==='see'){if(busy){toast('판이 끝난 뒤에 이동할 수 있습니다');return;}show('rooms');}
      d.remove();};
    box.appendChild(d);setTimeout(()=>d.remove(),60000);}}
function paintRoomsAdm(){const el=$('#roomsAdm');if(!el)return;el.innerHTML=ROOMLIST.length?ROOMLIST.map(r=>`<div style="border:1px solid var(--sline);border-radius:6px;padding:7px 9px"><b>${RICON[r.g]} ${RNAME[r.g]}</b> · ${({wait:'모으는 중',vote:'시작 투표 중',race:'경주 중'})[r.state]} · 판돈 ${fmt(r.pot)} · 최소 ${fmt(r.min)}<div style="color:var(--smute);margin-top:3px">${r.players.map(p=>'<span style="display:inline-flex;gap:5px;align-items:center;margin:2px 8px 2px 0"><span class="namebtn" data-log="'+esc(p.sid)+'">'+esc(p.name)+'</span> '+fmt(p.bet)+' ('+p.pct+'%)'+(r.race?(r.race.winner===p.lane?' 🏆':''):' <button type="button" class="abtn '+(r.fix===p.sid?'w':'')+'" data-rw="'+esc(r.id)+'" data-sid="'+esc(p.sid)+'" style="padding:1px 7px">'+(r.fix===p.sid?'✔ 승자로 정함':'승자로')+'</button>')+'</span>').join('')}</div>${r.race?(r.fixed?'<div style="color:#d9a66b;margin-top:3px">관리자가 정한 승자</div>':''):'<div style="color:var(--smute);margin-top:3px">'+(r.fix?'출발하면 정해 둔 학생이 이깁니다. 다시 누르면 풀립니다.':'정하지 않으면 모두 같은 확률로 승자가 정해집니다.')+'</div>'}</div>`).join(''):'<span class="hint" style="color:var(--smute)">열린 방이 없습니다.</span>';}
document.addEventListener('click',e=>{if(!S.admin)return;const b=e.target.closest('[data-rw]');if(b)svSend({t:'adm',op:'roomwin',id:b.dataset.rw,sid:b.dataset.sid});});
function paintVote(){const r=myRoom(),vm=$('#voteModal');const need=!!(r&&r.state==='vote'&&S.me&&!r.vote.yes.includes(S.me.sid)&&!r.vote.no.includes(S.me.sid));
  vm.hidden=!need;if(!need)return;const n=r.players.length;
  $('#vtLead').textContent=(r.vote.by==='host'?'방장이 지금 시작하자고 요청했습니다. ':'1분이 지났지만 자리가 다 차지 않았습니다. ')+'지금 '+n+'명으로 '+RNAME[r.g]+'를 시작할까요? 과반수('+(Math.floor(n/2)+1)+'명 이상)가 동의하면 바로 시작합니다.';
  $('#vtCount').textContent='동의 '+r.vote.yes.length+'명 · 거절 '+r.vote.no.length+'명 · 남은 시간 '+secLeft(r.vote.until)+'초 (고르지 않으면 거절로 셉니다)';}
$('#vtYes').onclick=()=>{svSend({t:'room',op:'vote',yes:true});$('#voteModal').hidden=true;};
$('#vtNo').onclick=()=>{svSend({t:'room',op:'vote',yes:false});$('#voteModal').hidden=true;};
function roomPanel(r){const me=S.me.sid,host=r.host===me,n=r.players.length;
  const st=r.state==='vote'?'시작 투표 중 · 동의 '+r.vote.yes.length+'명 / '+n+'명 · 남은 시간 <span data-until="'+r.vote.until+'">'+secLeft(r.vote.until)+'</span>초'
    :n<2?'다른 학생이 들어오기를 기다리는 중입니다. 자리가 다 차면 바로 출발합니다.'
    :'자리가 다 차면 바로 출발합니다. <span data-until="'+r.waitUntil+'">'+secLeft(r.waitUntil)+'</span>초 뒤에도 다 차지 않으면 지금 인원으로 시작할지 묻습니다.';
  return `<div class="room-box"><div class="eyebrow">${RICON[r.g]} ${RNAME[r.g]} · ${n} / ${r.cap}명 · 최소 베팅금 ${fmt(r.min)}</div>
    <div><div class="hint">판돈 (이긴 한 명이 모두 가져감)</div><div class="loan-big">${fmt(r.pot)}</div></div>
    <div class="room-players">${r.players.map(p=>`<div class="rp ${p.sid===me?'me':''}"><span>${RICON[r.g]} ${p.lane+1}번</span><b>${esc(p.name)}${p.sid===r.host?' <span class="tag on">방장</span>':''}${p.sid===me?' <span class="tag on">나</span>':''}</b><span class="num">${fmt(p.bet)}</span><span>이길 확률 ${p.pct}%</span></div>`).join('')}</div>
    <div class="hint">${st}</div>${r.note?'<div class="hint" style="color:#e08a80">'+esc(r.note)+'</div>':''}
    <div style="display:flex;gap:8px;flex-wrap:wrap">${host&&r.state==='wait'?`<button class="btn primary" type="button" data-ro="start" ${n<2?'disabled':''}>지금 시작 요청</button>`:''}${r.state!=='race'?'<button class="btn" type="button" data-ro="leave">나가기 (건 돈 돌려받기)</button>':''}</div>
    <div class="hint">이길 확률은 모두 같습니다. 하우스가 떼는 돈은 없고, 진 사람의 돈은 모두 이긴 사람에게 갑니다.</div></div>`;}
function renderRooms(force){const el=$('#roomsBody');if(!el||!S.me)return;
  if(raceRun||raceDone)return;
  const r=myRoom();
  if(r){roomsBuilt=false;el.innerHTML=roomPanel(r);return;}
  if(!roomsBuilt||force||!$('#rmMin')){roomsBuilt=true;
    el.innerHTML=`<div class="room-box"><div class="eyebrow">방 만들기</div>
      <div class="room-form"><label>게임<select id="rmG"><option value="horse">🐎 경마 (최대 6명)</option><option value="snail">🐌 달팽이 경주 (최대 4명)</option></select></label>
      <label>최소 베팅금<span class="loan-in"><input type="number" id="rmMin" min="100" step="100" value="${Math.max(100,Math.min(1000,Math.floor(S.bal)))}">P</span></label>
      <label>내 베팅금<span class="loan-in"><input type="number" id="rmBet" min="100" step="100" value="${Math.max(100,Math.min(1000,Math.floor(S.bal)))}">P</span></label></div>
      <button class="btn primary" type="button" id="rmMake">방 만들기</button>
      <div class="hint">방장이 최소 베팅금을 정합니다 (내 보유 포인트까지). 참가자는 그 이상을 겁니다. 이길 확률은 모두 같고, 이긴 한 명이 판돈을 모두 가져갑니다. 자리가 다 차면 바로 출발하고, 1분 안에 다 차지 않으면 지금 인원으로 시작할지 투표합니다.</div></div>
      <h3 style="margin:16px 0 8px;font-size:15px">열린 방</h3><div id="rmList" style="display:grid;gap:8px"></div>`;
    $('#rmMin').addEventListener('change',()=>{if(+$('#rmBet').value<+$('#rmMin').value)$('#rmBet').value=$('#rmMin').value;});
    $('#rmMake').onclick=()=>svSend({t:'room',op:'create',g:$('#rmG').value,min:Math.floor(+$('#rmMin').value||0),bet:Math.floor(+$('#rmBet').value||0)});}
  const ls=$('#rmList');if(ls.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
  ls.innerHTML=ROOMLIST.length?ROOMLIST.map(x=>{const h=x.players.find(p=>p.sid===x.host)||x.players[0]||{name:'?'};const open=x.state==='wait'&&x.players.length<x.cap;
    return `<div class="room-row"><span><b>${RICON[x.g]} ${RNAME[x.g]}</b> · 방장 ${esc(h.name)} · ${x.players.length} / ${x.cap}명<small>최소 ${fmt(x.min)} · 판돈 ${fmt(x.pot)}${open?'':' · '+({wait:'가득 참',vote:'시작 투표 중',race:'경주 중'})[x.state]}</small></span>${open?`<span class="loan-in"><input type="number" min="${x.min}" step="100" value="${x.min}" data-jb="${x.id}" aria-label="내 베팅금">P <button class="btn primary" type="button" data-join="${x.id}">참가</button></span>`:''}</div>`;}).join(''):'<div class="hint">열린 방이 없습니다. 방을 만들어 보세요.</div>';}
$('#roomsBody').addEventListener('click',e=>{const j=e.target.closest('[data-join]'),o=e.target.closest('[data-ro]');
  if(j){const i=$('#roomsBody').querySelector('[data-jb="'+j.dataset.join+'"]');svSend({t:'room',op:'join',id:j.dataset.join,bet:Math.floor(+i.value||0)});}
  else if(o)svSend({t:'room',op:o.dataset.ro});});
$('#pvpBtn').onclick=()=>show('rooms');$('#roomsBack').onclick=()=>show('lobby');
setInterval(()=>{if(S.admin||!S.me)return;if(!$('#voteModal').hidden)paintVote();if(view==='rooms')document.querySelectorAll('#roomsBody [data-until]').forEach(s=>{s.textContent=secLeft(+s.dataset.until);});},500);
// the race itself: the winner was fixed by the server; every screen draws the same finish
function startRoomRace(r){raceRun={id:r.id};$('#voteModal').hidden=true;
  const me=S.me.sid,mine=r.players.find(p=>p.sid===me),win=r.players[r.race.winner],iWon=win.sid===me,end=r.race.startAt+r.race.dur;
  const finish=()=>{raceRun=null;raceDone={id:r.id,r,iWon,mine,win};if(view==='rooms')paintRaceEnd();else{toast('함께 경주: '+(iWon?'이겼습니다! +'+fmt(r.pot-mine.bet):win.name+' 님이 이겼습니다. −'+fmt(mine.bet)));raceDone=null;}};
  if(!busy&&view!=='rooms')show('rooms');
  if(view!=='rooms'){setTimeout(finish,Math.max(0,end-srvNow()));return;}
  let seed=0;for(const ch of r.id)seed=(seed*31+ch.charCodeAt(0))>>>0;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const T=r.players.map((p,i)=>r.race.dur*(i===r.race.winner?.8+rand()*.04:.9+rand()*.1)),K=r.players.map(()=>2+Math.floor(rand()*3)),PH=r.players.map(()=>rand()*6.28);
  $('#roomsBody').innerHTML=`<div class="room-box"><div class="eyebrow">${RICON[r.g]} ${RNAME[r.g]} · 판돈 ${fmt(r.pot)}</div><div class="r3-host" id="rcHost"></div><div class="race-track">${r.players.map(p=>`<div class="rc-lane ${p.sid===me?'me':''}"><span class="rc-name">${p.lane+1}. ${esc(p.name)}</span><div class="rc-road"><span class="rc-run" data-l="${p.lane}">${RICON[r.g]}</span></div></div>`).join('')}</div><div class="hint" id="rcMsg" style="text-align:center;font-size:15px">곧 출발합니다…</div></div>`;
  const runs=[...document.querySelectorAll('#roomsBody .rc-run')];let v3=null;
  R3D.mount($('#rcHost'),{kind:r.g==='snail'?'snail':'horse',names:r.players.map(p=>p.name),colors:r.players.map((p,i)=>COLORS[i%COLORS.length]),mine:r.players.findIndex(p=>p.sid===me)}).then(v=>{v3=v;});
  const iv=setInterval(()=>{const t=srvNow()-r.race.startAt;const msg=$('#rcMsg');
    if(t<0){if(msg)msg.textContent='출발 '+Math.ceil(-t/1000)+'초 전';return;}
    if(v3)v3.set(T.map((Ti,i)=>{const u=Math.min(1,t/Ti);return u>=1?1:Math.max(0,Math.min(.999,u+.07*Math.sin(u*Math.PI*K[i]+PH[i])*(1-u)*Math.min(1,u*6)));}),null);
    if(msg&&msg.textContent!=='달리는 중!')msg.textContent='달리는 중!';
    runs.forEach((el,i)=>{const u=Math.min(1,t/T[i]);const pos=Math.max(0,Math.min(1,u+.07*Math.sin(u*Math.PI*K[i]+PH[i])*(1-u)*Math.min(1,u*6)));el.style.left='calc('+(pos*100).toFixed(2)+'% - '+(pos*34).toFixed(1)+'px)';if(u>=1)el.classList.add('fin');});
    if(t>=r.race.dur){clearInterval(iv);if(v3){v3.finish(r.race.winner);if(iWon&&v3.celebrate)v3.celebrate();}setTimeout(()=>{if(v3)v3.destroy();finish();},v3?3600:0);}},50);}
function paintRaceEnd(){const d=raceDone;if(!d)return;const r=d.r;
  $('#roomsBody').innerHTML=`<div class="room-box" id="rcEnd"><div class="eyebrow">${RICON[r.g]} ${RNAME[r.g]} 결과</div><div class="loan-big" style="color:${d.iWon?'var(--brass2)':'#e08a80'}">${d.iWon?'승리! +'+fmt(r.pot-d.mine.bet):'패배 −'+fmt(d.mine.bet)}</div>
    <p style="font-size:14px">🏆 <b>${esc(d.win.name)}</b> 님이 판돈 ${fmt(r.pot)}를 모두 가져갔습니다.</p>
    <div class="room-players">${r.players.map(p=>`<div class="rp ${p.sid===S.me.sid?'me':''}"><span>${p.lane===r.race.winner?'🏆':RICON[r.g]} ${p.lane+1}번</span><b>${esc(p.name)}</b><span class="num">${fmt(p.bet)}</span><span class="${p.lane===r.race.winner?'pos':'neg'}">${p.lane===r.race.winner?'+'+fmt(r.pot-p.bet):'−'+fmt(p.bet)}</span></div>`).join('')}</div>
    <button class="btn primary" type="button" id="rcOk">확인</button></div>`;
  if(d.iWon)winFx($('#rcEnd'));
  $('#rcOk').onclick=()=>{raceDone=null;roomsBuilt=false;renderRooms(true);};}

/* ---------------- app install (PWA) ---------------- */
(function(){
  if(!location.protocol.startsWith('http'))return;
  const standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  const ua=navigator.userAgent;
  const os=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'ios':/android/i.test(ua)?'android':'desktop';
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
  let deferred=null,installed=false;const btn=$('#installBtn'),gbtn=$('#gateInstall');
  // 이 기기에 이미 설치했으면 설치하라는 버튼 · 문구를 모두 숨긴다
  const hideInstall=()=>{btn.hidden=true;gbtn.hidden=true;$('#gateInstallNote').hidden=true;};
  if(!standalone&&!LS.get('he.installed',false)){btn.hidden=false;gbtn.hidden=false;$('#gateInstallNote').hidden=false;}
  // Already installed on this device (Chrome/Edge)? Then the button explains how to open it instead.
  const markInstalled=()=>{installed=true;LS.set('he.installed',true);hideInstall();$('#instDone').hidden=false;$('#instLead').hidden=true;$('#installModal .steps').hidden=true;};
  if(standalone)LS.set('he.installed',true);
  if(navigator.getInstalledRelatedApps)navigator.getInstalledRelatedApps().then(l=>{if(l&&l.length)markInstalled();}).catch(()=>{});
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;LS.del('he.installed');installed=false;if(!standalone){btn.hidden=false;gbtn.hidden=false;$('#gateInstallNote').hidden=false;}});
  window.addEventListener('appinstalled',()=>{deferred=null;markInstalled();$('#installModal').hidden=true;toast('앱이 설치되었습니다. 작업 표시줄이나 홈 화면 아이콘으로 여세요');});
  btn.onclick=gbtn.onclick=async()=>{
    if(installed){$('#installModal').hidden=false;return;}
    if(deferred){deferred.prompt();try{const r=await deferred.userChoice;if(r&&r.outcome==='accepted')markInstalled();}catch(e){}deferred=null;return;}
    document.querySelectorAll('#installModal .step').forEach(s=>s.classList.toggle('here',s.dataset.os===os));
    const steps=$('#installModal .steps');const here=steps.querySelector('.here');if(here)steps.prepend(here);
    $('#installModal').hidden=false;
  };
  $('#installClose').onclick=()=>{$('#installModal').hidden=true;};
  // First time someone opens the signup form in a browser tab: suggest installing the app first.
  $('#segSignup').addEventListener('click',()=>{if(standalone||installed||LS.get('he.installed',false)||LS.get('he.installAsked',false))return;LS.set('he.installAsked',true);gbtn.click();});
})();

/* ---------------- boot ---------------- */
setBet(S.bet);showGate();svConnect();

/* ---------- 파산 시 빚 갚기 안내 ---------- */
const REPAY_HTML='<div class="rc-top">💸 파산했나요? 다시 시작할 수 있습니다</div><div class="rc-main">친구 초대와 출석 보상으로<br><em>건실하게 빚 갚으세요</em></div><div class="rc-sub">친구를 초대하면 보상 포인트, 매일 접속하면 출석 보너스를 받습니다. 또 빌려서 메우면 빚만 늘어납니다.</div><div class="rc-acts"><button type="button" class="btn primary" data-rc="invite">👫 친구 초대하기</button><button type="button" class="btn" data-rc="loan">💳 빚 확인하기</button></div>';
function fillRepay(){document.querySelectorAll('[data-repay]').forEach(el=>{if(!el.dataset.f){el.dataset.f=1;el.innerHTML=REPAY_HTML;}});}
fillRepay();
document.addEventListener('click',e=>{const b=e.target.closest('[data-rc]');if(!b)return;e.stopPropagation();if(b.dataset.rc==='invite'){$('#inviteBtn').click();}else show('loan');},true);
/* ---------- 파산 신청 ---------- */
let BKME=null,BKLIST=[];
function paintBk(){bkLobby();const el=$('#bkBox');if(!el)return;if(!S.me||S.admin){el.innerHTML='';return;}
  const has=typeof activeOf==='function'&&activeOf().length>0,b=BKME;
  if(b&&b.st==='wait'){el.innerHTML='<div class="bk-card wait"><b>파산 신청 중</b><div class="hint">'+new Date(b.at).toLocaleString('ko-KR')+'에 신청했습니다. 관리자가 결정하지 않으면 <b data-bkleft>'+bkLeftTxt()+'</b> 뒤 자동으로 받아들여집니다. 그동안 빚과 이자는 그대로 늘어납니다.</div><button class="btn" id="bkCancel">신청 취소하기</button></div>';$('#bkCancel').onclick=()=>{if(!confirm('파산 신청을 취소할까요? 빚은 그대로 남습니다. 나중에 다시 신청할 수 있습니다.'))return;svSend({t:'bkcancel'});};return;}
  if(!has){el.innerHTML=b?'<div class="bk-card '+b.st+'"><b>지난 파산 신청: '+(b.st==='ok'?'받아들여짐':b.st==='cancel'?'내가 취소함':'거절됨')+'</b></div>'+(b.st==='ok'?'<div class="repay-call" data-repay></div>':''):'';fillRepay();return;}
  el.innerHTML='<div class="bk-card"><b>파산 신청</b><div class="hint">도저히 갚을 수 없을 때 마지막으로 하는 선택입니다. 관리자가 받아들이면 <b>빚은 모두 없어지지만</b>, 지금 가진 포인트는 <b>모두 압류</b>되고 신용 점수는 <b>0점</b>이 됩니다.</div><button class="btn" id="bkGo">파산 신청하기</button></div>'+
    (b?'<div class="hint" style="margin-top:6px">지난 신청: '+(b.st==='ok'?'받아들여짐':b.st==='cancel'?'내가 취소함':'거절됨')+'</div>':'');
  $('#bkGo').onclick=bkOpen;
}
function paintBkAdm(){const el=$('#bkAdm');if(!el)return;const wait=BKLIST.filter(b=>b.st==='wait');$('#bkAdmCnt').textContent=wait.length?'대기 '+wait.length+'건':'';
  const row=b=>'<div style="border:1px solid var(--sline);border-radius:6px;padding:7px 9px"><b class="namebtn" data-log="'+esc(b.sid)+'">'+esc(b.name)+'</b> <span class="hint">'+esc(b.sid)+' · '+new Date(b.at).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</span><div>신청 때 빚 '+fmt(b.debt)+' · 보유 '+fmt(b.bal)+(b.st==='wait'?' · 지금 빚 '+fmt(b.nowDebt):'')+'</div>'+(b.reason?'<div class="hint" style="white-space:pre-line">사유:\n'+esc(b.reason)+'</div>':'')+
    (b.st==='wait'?'<div class="hint">⏱ 아무도 결정하지 않으면 <b data-bkadm="'+(b.autoAt||b.at+300000)+'"></b> 뒤 자동 수락</div><div style="display:flex;gap:6px;margin-top:5px"><button class="btn primary" data-bk="bkok" data-id="'+b.id+'">받아들이기</button><button class="btn" data-bk="bkno" data-id="'+b.id+'">거절</button></div>':'<div class="hint">'+(b.st==='ok'?(b.auto?'⏱ 자동 수락 (빚 ':'받아들임 (빚 ')+fmt(b.cleared||0)+' 없앰, '+fmt(b.lost||0)+' 압류)':b.st==='cancel'?'학생이 스스로 취소함':'거절함')+'</div>')+'</div>';
  el.innerHTML=BKLIST.length?wait.concat(BKLIST.filter(b=>b.st!=='wait').slice(0,8)).map(row).join(''):'<span class="hint" style="color:var(--smute)">신청이 없습니다.</span>';}
document.addEventListener('click',e=>{if(!S.admin)return;const b=e.target.closest('[data-bk]');if(!b)return;if(b.dataset.bk==='bkok'&&!confirm('파산을 받아들이면 이 학생의 빚을 모두 없애고, 보유 포인트를 0으로, 신용 점수를 0점으로 만듭니다. 진행할까요?'))return;svSend({t:'adm',op:b.dataset.bk,id:b.dataset.id});});

/* ---------- DB 백업 · 복원 ---------- */
var DBINFO=null;
function paintDbInfo(){const el=$('#dbInfo');if(!el||!DBINFO)return;const d=DBINFO;
  const fmt=t=>{const x=new Date(t);return x.getFullYear()+'.'+(x.getMonth()+1)+'.'+x.getDate()+' '+String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0');};
  let h='저장소: <b>'+esc(d.kind==='postgres'?'Postgres DB':d.kind)+'</b> · 학생 '+d.users+'명<br>';
  if(d.expires){const warn=d.left!=null&&d.left<=7;h+='DB 만료일: <b'+(warn?' style="color:var(--bad,#e5484d)"':'')+'>'+esc(d.expires)+(d.left!=null?' ('+(d.left<=0?'만료됨':'D-'+d.left)+')':'')+'</b><br>';}
  else if(d.kind!=='postgres')h+='<b style="color:var(--bad,#e5484d)">DB에 연결되지 않았습니다. 서버를 다시 켜면 데이터가 사라질 수 있으니 백업을 받아 두세요.</b><br>';
  h+='마지막 백업: '+(d.lastBackup?'<b>'+fmt(d.lastBackup)+'</b>':'<b>없음</b>');el.innerHTML=h;}
async function bkFetch(url,body){const r=await fetch(API_ORIGIN+url,{method:'POST',headers:{authorization:'Bearer '+(LS.get('he.token','')||'')},body:body||''});return r;}
$('#bkDown').addEventListener('click',async()=>{const b=$('#bkDown');b.disabled=true;
  try{const r=await bkFetch('/api/backup');if(!r.ok){let msg='백업에 실패했습니다.';try{msg=(await r.json()).msg||msg}catch(e){}toast(msg);return;}
    const cd=r.headers.get('content-disposition')||'';const name=(cd.match(/filename="([^"]+)"/)||[])[1]||'house-edge-backup.json';
    const blob=await r.blob();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    toast('백업 파일을 받았습니다: '+name);}catch(e){toast('백업에 실패했습니다. 인터넷 연결을 확인하세요.');}finally{b.disabled=false;}});
$('#bkUp').addEventListener('click',()=>{$('#bkFile').value='';$('#bkFile').click();});
$('#bkFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;
  let info='';try{const j=JSON.parse(await f.text());if(j.app!=='house-edge')throw 0;const x=new Date(j.at);info='\n\n파일: '+f.name+'\n백업 시각: '+x.toLocaleString()+'\n학생 '+Object.keys(j.users||{}).length+'명';}catch(err){toast('하우스 엣지 백업 파일이 아닙니다.');return;}
  if(!confirm('이 백업으로 복원할까요?'+info+'\n\n지금 서버의 학생 · 포인트 · 기록이 모두 이 파일 내용으로 바뀝니다. 접속 중인 학생은 로그아웃됩니다.'))return;
  const b=$('#bkUp');b.disabled=true;try{const r=await bkFetch('/api/restore',f);let j={};try{j=await r.json()}catch(err){}toast(j.msg||(r.ok?'복원했습니다.':'복원에 실패했습니다.'));}catch(err){toast('복원에 실패했습니다. 인터넷 연결을 확인하세요.');}finally{b.disabled=false;}});

/* ---------- 당첨 소식 띠 (가짜 소식 섞임) ---------- */
const TKQ=[];let tkBusy=false;
function tickPush(e){if(!e||!S.me)return;if(e.fake)TKQ.push(e);else{const i=TKQ.findIndex(x=>x.fake);TKQ.splice(i<0?TKQ.length:i,0,e);}while(TKQ.length>4){const i=TKQ.findIndex(x=>x.fake);TKQ.splice(i<0?0:i,1);}$('#ticker').hidden=false;if(!tkBusy)tickNext();}
function tickNext(){const e=TKQ.shift();if(!e){tkBusy=false;return;}tkBusy=true;
  const g=(META[e.g]&&META[e.g].name)||'게임',big=e.amt>=1000000;
  const el=document.createElement('div');el.className='tk-item'+(big?' big':'');
  el.innerHTML='<span class="tk-who"><b>'+esc(e.n)+'</b> 님 · <b>'+esc(g)+'</b> 당첨'+(big?' 🎉':'')+'</span><span class="tk-amt">+'+fmt(e.amt)+'</span>';
  const tr=$('#tkTrack');tr.innerHTML='';tr.appendChild(el);$('#ticker').classList.toggle('tk-real',!e.fake);
  setTimeout(tickNext,6500);}

/* ---------- 출석 보너스 · 손실 캐시백 ---------- */
function showDaily(m){
  const old=document.getElementById('dailyModal');if(old)old.remove();
  const days=[1,2,3,4,5,6,7].map(d=>{const amt=Math.round((m.base||0)*(1+0.5*(d-1)));return '<div class="dd'+(d<=Math.min(m.streak,7)?' on':'')+(d===Math.min(m.streak,7)?' now':'')+'"><small>'+d+'일</small>'+(m.base?'<b>'+fmt(amt).replace('P','')+'</b>':'')+'</div>';}).join('');
  const w=document.createElement('div');w.id='dailyModal';w.className='daily-wrap';
  w.innerHTML='<div class="daily-box"><div class="daily-eye">DAILY BONUS</div><h3>'+(m.bonus?m.streak+'일 연속 출석!':'다시 오셨네요!')+'</h3>'
    +(m.bonus?'<div class="daily-days">'+days+'</div><div class="daily-amt">+'+fmt(m.bonus)+'</div><div class="daily-sub">'+(m.streak<7?'내일 또 오면 <b>'+fmt(Math.round(m.base*(1+0.5*Math.min(m.streak,6))))+'</b>! 하루라도 빠지면 1일부터 다시 시작합니다.':'최고 단계 보너스! 내일도 놓치지 마세요.')+'</div>':'')
    +(m.cash?'<div class="daily-cash">💸 지난번에 잃은 <b>'+fmt(m.loss)+'</b>의 '+m.pct+'%를 돌려드립니다<div class="daily-amt sm">+'+fmt(m.cash)+'</div><div class="daily-sub">잃어도 돌려받으니까, 부담 없이 다시 도전하세요!</div></div>':'')
    +'<button class="btn primary" type="button" id="dailyGo">받고 바로 게임하기</button></div>';
  document.body.appendChild(w);
  $('#dailyGo').onclick=()=>{w.remove();if(view!=='game')show('lobby');};
}

/* ---------- 대출소 독촉 메시지: 오래될수록 더 자주, 더 크게 화면을 가린다 ---------- */
function showDun(m){
  if(busy){whenIdle('dun',()=>showDun(m));return;}
  const old=document.getElementById('dunBox');if(old){if(old.querySelector('#dunClose').disabled)return;old.remove();}
  const lv=m.lv||0,wait=m.late?15000:[3000,6000,10000][lv]||3000;
  const w=document.createElement('div');w.id='dunBox';w.className='dun-wrap lv'+lv+' k-'+(m.k||'gold');
  const now=new Date(),hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const mood=m.late?3:Math.min(2,lv+0)+(lv>=1?0:0),ck=LCHAR[m.k]?m.k:'gold';
  w.innerHTML='<div class="dun-box" role="alertdialog" aria-label="독촉 메시지"><div class="dun-char mood'+(m.late?3:lv)+'" aria-hidden="true">'+lcSvg(ck,m.late?3:lv)+'</div><div class="dun-main"><div class="dun-top"><span class="dun-ic">'+(lv===2?'⚠️':'✉️')+'</span><b>'+esc(m.from)+'</b><small>'+(m.late?'추심 통보':lv===2?'최종 독촉':'문자 메시지')+' · '+hm+'</small></div>'
    +'<div class="dun-text">'+esc(m.text)+'</div><div class="dun-debt">현재 빚 <b>'+fmt(m.debt)+'</b></div>'
    +'<div class="dun-acts"><button type="button" class="btn primary" id="dunPay">대출 탭에서 갚기</button><button type="button" class="btn" id="dunClose" disabled>닫기 ('+Math.ceil(wait/1000)+')</button></div></div></div>';
  document.body.appendChild(w);
  try{if(navigator.vibrate)navigator.vibrate(lv===2?[300,100,300,100,600]:lv===1?[200,80,200]:[120]);}catch(e){}
  if(typeof sfxDun==='function')sfxDun(lv,!!m.late);
  const cb=$('#dunClose');let left=Math.ceil(wait/1000);
  const iv=setInterval(()=>{left--;if(left<=0){clearInterval(iv);cb.disabled=false;cb.textContent='닫기';}else cb.textContent='닫기 ('+left+')';},1000);
  cb.onclick=()=>{clearInterval(iv);w.remove();};
  $('#dunPay').onclick=()=>{clearInterval(iv);w.remove();if(!busy)show('loan');else toast('판이 끝나면 대출 탭에서 갚으세요');};
}

/* ---------- 결과 내보내기 (관리자) ---------- */
$('#reportDown').addEventListener('click',async()=>{const b=$('#reportDown');b.disabled=true;
  try{const r=await bkFetch('/api/report');if(!r.ok){toast('결과 표를 받지 못했습니다.');return;}
    const cd=r.headers.get('content-disposition')||'';const name=(cd.match(/filename="([^"]+)"/)||[])[1]||'house-edge-results.csv';
    const blob=await r.blob();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    toast('결과 표를 받았습니다: '+name);}catch(e){toast('결과 표를 받지 못했습니다.');}finally{b.disabled=false;}});

/* ---------- 운영 설정: 미끼 기능 켜고 끄기 ---------- */
const _buildOps=buildOps;buildOps=function(){_buildOps();
  $('#opsList').insertAdjacentHTML('beforeend',`<div style="border-top:1px solid var(--sline)"></div>
  <div class="toggle"><span><label for="opTicker">가짜 당첨 소식</label><div class="sub">화면 위에 "김*수 님이 슬롯에서 +482,000P 당첨!" 같은 소식이 계속 흐릅니다. 대부분 지어낸 이름과 금액이고, 진짜 큰 당첨도 섞입니다.</div></span><input type="checkbox" id="opTicker"></div>
  <div class="toggle"><span><label for="opAds">양옆 광고 배너</label><div class="sub">학생 게임 화면 양쪽에 가짜 도박 사이트·대출소 광고가 번쩍이며 붙어 있습니다. 대출소 광고를 누르면 바로 대출 탭으로 갑니다. (넓은 화면은 양옆, 폰·세로 화면은 화면 아래쪽 띠로 나옴)</div></span><input type="checkbox" id="opAds"></div>
  <div class="toggle"><span><label for="opDun">대출 독촉 메시지</label><div class="sub">빚이 있으면 대출소 이름으로 문자가 와서 게임 화면을 가립니다 (기한 6시간). 처음 2시간은 100초마다 문자, 2시간이 넘으면 60초마다 큰 창, 4시간 30분이 넘으면 35초마다, 연체되면 30초마다 빨간 추심 통보가 옵니다. 몇 초 동안은 닫을 수 없습니다.</div></span><input type="checkbox" id="opDun"></div>
  <div><label for="opDaily">출석 보너스 (첫날 포인트)</label><div class="abtns" style="margin-top:4px"><input type="number" id="opDaily" min="0" step="500"><button type="button" class="abtn" id="opDailySave">저장</button></div><div class="sub">하루 처음 접속하면 지급합니다. 연속으로 오면 하루마다 50%씩 커져서 7일째에 4배가 됩니다. 하루 빠지면 처음부터. 0이면 끕니다.</div></div>
  <div><label for="opCash">손실 캐시백 (%)</label><div class="abtns" style="margin-top:4px"><input type="number" id="opCash" min="0" max="100" step="5"><button type="button" class="abtn" id="opCashSave">저장</button></div><div class="sub">지난번 접속한 날 게임에서 잃은 포인트의 이만큼을 다음 출석 때 돌려줍니다. "잃어도 괜찮다"는 느낌을 줘서 다시 하게 만듭니다. 0이면 끕니다.</div></div>`);
  $('#opTicker').addEventListener('change',e=>svSend({t:'adm',op:'settings',ticker:e.target.checked}));
  $('#opAds').addEventListener('change',e=>svSend({t:'adm',op:'settings',ads:e.target.checked}));
  $('#opDun').addEventListener('change',e=>svSend({t:'adm',op:'settings',dun:e.target.checked}));
  $('#opDailySave').onclick=()=>{const v=Math.floor(+$('#opDaily').value);if(!(v>=0)||$('#opDaily').value===''){toast('0 이상으로 입력하세요');return;}svSend({t:'adm',op:'settings',daily:v});};
  $('#opCashSave').onclick=()=>{const v=Math.floor(+$('#opCash').value);if(!(v>=0&&v<=100)||$('#opCash').value===''){toast('0~100 사이로 입력하세요');return;}svSend({t:'adm',op:'settings',cashback:v});};
  syncOps();};
const _syncOps=syncOps;syncOps=function(){_syncOps();if(!SETTINGS)return;
  const t=$('#opTicker');if(t)t.checked=SETTINGS.ticker!==false;const d=$('#opDun');if(d)d.checked=SETTINGS.dun!==false;const ad=$('#opAds');if(ad)ad.checked=SETTINGS.ads!==false;
  const dl=$('#opDaily');if(dl&&dl!==document.activeElement)dl.value=SETTINGS.daily==null?1000:SETTINGS.daily;
  const cs=$('#opCash');if(cs&&cs!==document.activeElement)cs.value=SETTINGS.cashback==null?10:SETTINGS.cashback;};

/* ---------- 관리자 콘솔: 알리미 앱 다운로드 ----------
   설치된 하우스 엣지 앱 안에서 누르면 알리미도 그 앱 안에서 열려 설치할 수 없다.
   그래서 안드로이드는 크롬 브라우저로, 나머지는 새 탭으로 알리미 설치 화면을 연다. */
// 알리미는 카지노와 다른 주소의 별개 앱이다.
const NOTIFY_URL=/^(localhost|127.0.0.1)$/.test(location.hostname)?location.origin+'/notify':'https://house-edge-notify.onrender.com';
function paintNotifyBtn(){const b=$('#notifyInstall');if(!b)return;let d=false;try{d=localStorage.getItem('he.nInstalled')==='1';}catch(e){}
  b.textContent=d?'✅ 알리미 설치됨 · 열기':'📲 알리미 앱 다운로드';const n=$('#notifyInstallNote');if(n&&d)n.innerHTML='이 기기에 알리미 앱을 설치했습니다. 컴퓨터는 <b>시작 메뉴</b>, 폰·탭은 <b>홈 화면</b>의 <b>HE 알리미</b>로 여세요. <a href="#" id="notifyReset" style="color:var(--mute)">지웠다면 다시 설치</a>';
  const r=$('#notifyReset');if(r)r.onclick=e=>{e.preventDefault();try{localStorage.removeItem('he.nInstalled');}catch(x){}location.reload();};}
$('#notifyInstall').addEventListener('click',async()=>{
  const url=NOTIFY_URL+(NOTIFY_URL.endsWith('/notify')?'':'/')+'?install=1';
  let done=false;try{done=localStorage.getItem('he.nInstalled')==='1';}catch(e){}
  if(done){const w=window.open(NOTIFY_URL+'/','_blank');if(!w)location.href=NOTIFY_URL+'/';return;}
  // 최신 크롬·엣지: 콘솔에서 바로 알리미 앱 설치 창을 띄운다
  if(navigator.install&&!NOTIFY_URL.endsWith('/notify')){try{await navigator.install(NOTIFY_URL+'/',NOTIFY_URL+'/');toast('알리미 앱을 설치했습니다. 시작 메뉴·홈 화면의 HE 알리미로 여세요.');try{localStorage.setItem('he.nInstalled','1');}catch(e){}paintNotifyBtn();return;}catch(e){}}
  // 안 되면 진짜 브라우저에서 알리미 사이트를 연다 (거기서 [앱으로 설치])
  const android=/android/i.test(navigator.userAgent),inApp=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(android&&inApp){
    // 설치된 카지노 앱 안에서는 링크가 설치할 수 없는 미니 창으로 열린다. 안드로이드에 크롬(기본 브라우저)으로 열라고 넘긴다.
    const u=new URL(url);location.href='intent://'+u.host+u.pathname+u.search+'#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url='+encodeURIComponent(url)+';end';
    toast('크롬에서 알리미가 열리면 [📲 앱으로 설치]를 누르세요');return;}
  if(android){location.href=url;return;}
  const w=window.open(url,'_blank');if(!w)location.href=url;});
(function(){const n=$('#notifyInstallNote');if(!n)return;const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios)n.innerHTML='아이폰: 열린 화면에서 사파리 <b>공유 버튼</b> → <b>홈 화면에 추가</b>. 하우스 엣지 앱 안에서 눌렀다면 사파리에서 이 사이트를 열고 눌러 주세요.';})(); paintNotifyBtn();

/* ---------- 양옆 광고 배너 (가짜 도박 사이트·대출소) ---------- */
const AD_LENDERS={
gold:`<div class="ad-l" data-go="loan:gold" style="background:#1a1206;background-image:repeating-linear-gradient(135deg,rgba(255,207,74,.08) 0 14px,transparent 14px 28px);border-color:#ffcf4a">
  <div class="ad-rib" style="background:#ffcf4a;color:#1a1206">1금융 수준</div>
  <div class="ad-ring" style="border-color:#ffcf4a;color:#ffcf4a;background:#2a1d08;font-size:26px">⛩<b>GOLD</b><small>BRIDGE</small></div>
  <div class="ad-sub" style="color:#ffe9a8">업계 최저 금리<br>신용 B등급 우대</div>
  <div class="ad-big" style="color:#ffcf4a;text-shadow:0 3px 0 #7a4a08">이자<br>10%<span>부터</span></div>
  <div class="ad-chips"><i style="background:#ffcf4a;color:#1a1206">3분 입금</i><i style="background:#fff;color:#1a1206">최대 50만P</i><i style="background:#7a4a08;color:#ffe9a8">상환 시 신용↑</i></div>
  <div class="ad-code" style="background:#2a1d08;color:#ffcf4a;border-color:#ffcf4a">대출코드 GB10</div>
  <div class="ad-cta" style="background:#ffcf4a;color:#1a1206">지금 대출 ▶</div>
  <div class="ad-fine" style="color:#ffe9a8">★ 4.9 · 오늘 <span class="ad-cnt" data-n="1284">1,284</span>명 이용<br>*시간당 10%→20%→30% · 6시간 내 미상환 시 연체</div>
  <div class="ad-sh"></div></div>`,
moon:`<div class="ad-l" data-go="loan:moon" style="background:#0b0b2a;background-image:radial-gradient(circle at 80% 20%,rgba(143,107,255,.4),transparent 50%);border-color:#8f6bff">
  <div class="ad-rib" style="background:#ff4fd8;color:#fff">거절자 OK</div>
  <div class="ad-stamp" style="color:#ff4fd8;border-color:#ff4fd8">무심사</div>
  <div class="ad-ring" style="border-color:#c9b8ff;color:#fff;background:#1a1450;font-size:32px">☾<b style="color:#c9b8ff">BLACK</b><small style="color:#c9b8ff">MOON</small></div>
  <div class="ad-sub" style="color:#c9b8ff">다른 곳에서<br>거절당하셨나요?</div>
  <div class="ad-big" style="color:#fff;font-size:28px;text-shadow:0 0 12px #8f6bff,0 3px 0 #3a2a8a">심사 없이<br><em style="color:#ffe14d;font-size:40px">3초</em></div>
  <div class="ad-chips"><i style="background:#8f6bff;color:#fff">최대 150만P</i><i style="background:#ff4fd8;color:#fff">C등급 환영</i><i style="background:#fff;color:#0b0b2a">추가 대출 즉시</i><i style="background:#1a1450;color:#ffe14d;border:1px solid #ffe14d">비밀 보장</i></div>
  <div class="ad-code" style="background:#1a1450;color:#ffe14d;border-color:#8f6bff">대출코드 MOON3</div>
  <div class="ad-cta" style="background:#8f6bff;color:#fff">3초 입금 ▶</div>
  <div class="ad-fine" style="color:#c9b8ff">상담 @blackmoon_24h<br>*시간당 20%→40%→60% · 연체 시 신용 −25</div>
  <div class="ad-sh"></div></div>`,
red:`<div class="ad-l" data-go="loan:red" style="background:#b00012;background-image:repeating-linear-gradient(45deg,rgba(0,0,0,.18) 0 10px,transparent 10px 20px);border-color:#ffef3a">
  <div class="ad-rib" style="background:#111;color:#ffef3a">신용무관</div>
  <div class="ad-stamp" style="color:#ffef3a;border-color:#ffef3a">연체자 환영</div>
  <div class="ad-ring" style="border-color:#ffef3a;color:#ffef3a;background:#111;font-size:30px">☎<b style="color:#fff">RED</b><small>LINE</small></div>
  <div class="ad-sub" style="color:#fff;background:#111;border-radius:3px;padding:2px 4px">어디서도 안 될 때<br>여기선 됩니다</div>
  <div class="ad-big" style="color:#ffef3a;text-shadow:0 3px 0 #111">D등급도<br>OK</div>
  <div class="ad-chips"><i style="background:#ffef3a;color:#b00012">최대 250만P</i><i style="background:#111;color:#fff">파산자 가능</i><i style="background:#fff;color:#b00012">24시간 즉시</i><i style="background:#111;color:#ffef3a">서류 X 전화 X</i></div>
  <div class="ad-code" style="background:#111;color:#ffef3a;border-color:#ffef3a">대출코드 RED0</div>
  <div class="ad-cta" style="background:#ffef3a;color:#b00012">바로 받기 ▶</div>
  <div class="ad-fine" style="color:#fff">한도 조회 0초<br>*시간당 40%→60%→80% · 미상환 시 추심 진행</div>
  <div class="ad-sh"></div></div>`};
// 옆·아래 광고판: 우리 카지노의 게임과 로또·함께 경주. 누르면 그 게임으로 바로 간다
const AD_GAMES=[
 {go:'game:horse',art:'🏇',bg:'linear-gradient(160deg,#0f5a2a,#063816 60%,#0a2a12)',deco:'repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 2px,transparent 2px 22px)',c:'#f6ffe9',a:'#ffe14d',t:'경마',s:'고배당 한 방!'},
 {go:'game:snail',art:'🐌',bg:'linear-gradient(160deg,#5b2d8a,#2c1450)',deco:'radial-gradient(circle at 20% 80%,rgba(255,255,255,.12) 0 18px,transparent 19px)',c:'#fff',a:'#ffb3f2',t:'달팽이 경주',s:'적중 3.8배'},
 {go:'game:slot',art:'🎰',bg:'linear-gradient(160deg,#7a0010,#2a0006)',deco:'repeating-linear-gradient(0deg,rgba(255,215,0,.09) 0 3px,transparent 3px 12px)',c:'#ffe9a8',a:'#ff4d4d',t:'슬롯머신',s:'777 = 500배'},
 {go:'game:crash',art:'📈',bg:'linear-gradient(160deg,#04233f,#020d1a)',deco:'linear-gradient(135deg,transparent 48%,rgba(80,220,255,.35) 49% 51%,transparent 52%)',c:'#dff6ff',a:'#4fe3ff',t:'그래프',s:'터지기 전에 캐시아웃'},
 {go:'game:roulette',art:'🎡',bg:'radial-gradient(circle at 80% 50%,#1d6b3a,#0b2e19 70%)',deco:'repeating-conic-gradient(from 0deg at 85% 50%,rgba(200,30,30,.35) 0 10deg,rgba(0,0,0,.35) 10deg 20deg)',c:'#fff',a:'#ffd34d',t:'룰렛',s:'숫자 36배'},
 {go:'game:blackjack',art:'🃏',bg:'linear-gradient(160deg,#0d4d2c,#062a18)',deco:'radial-gradient(ellipse at 50% 120%,rgba(255,215,120,.25),transparent 60%)',c:'#fff',a:'#ffd34d',t:'블랙잭',s:'블랙잭 2.5배'},
 {go:'game:baccarat',art:'♠️',bg:'linear-gradient(160deg,#3a0a0a,#120202)',deco:'repeating-linear-gradient(45deg,rgba(255,215,120,.08) 0 6px,transparent 6px 14px)',c:'#ffe9c4',a:'#ffcf4a',t:'바카라',s:'타이 9배'},
 {go:'game:coin',art:'🪙',bg:'linear-gradient(160deg,#6b4a12,#2a1c05)',deco:'radial-gradient(circle at 80% 40%,rgba(255,230,140,.3),transparent 50%)',c:'#fff3c4',a:'#ffe14d',t:'동전 뒤집기',s:'앞? 뒤? 1.95배'},
 {go:'game:rps',art:'✌️',bg:'linear-gradient(160deg,#0a3d91,#04214f)',deco:'repeating-radial-gradient(circle at 85% 50%,rgba(255,255,255,.08) 0 4px,transparent 4px 14px)',c:'#fff',a:'#7fd8ff',t:'가위바위보',s:'이기면 1.95배'},
 {go:'game:oddeven',art:'🎲',bg:'linear-gradient(160deg,#8a1c00,#3a0b00)',deco:'radial-gradient(circle,rgba(255,255,255,.12) 2px,transparent 3px) 0 0/14px 14px',c:'#fff',a:'#ffd34d',t:'홀짝',s:'주사위 합 맞히기'},
 {go:'lotto',art:'🎟️',bg:'linear-gradient(160deg,#a0005a,#3d0022)',deco:'radial-gradient(circle at 75% 30%,rgba(255,240,120,.35) 0 8px,transparent 9px),radial-gradient(circle at 90% 70%,rgba(120,220,255,.35) 0 7px,transparent 8px)',c:'#fff',a:'#ffef3a',t:'로또',s:'매시 정각 추첨'},
 {go:'rooms',art:'🏁',bg:'linear-gradient(160deg,#2b2b2b,#0b0b0b)',deco:'repeating-conic-gradient(rgba(255,255,255,.1) 0 25%,transparent 0 50%) 0 0/16px 16px',c:'#fff',a:'#ffd34d',t:'함께 경주',s:'친구랑 판돈 걸기'}];
function adWall(i){const g=AD_GAMES[i%AD_GAMES.length];
  return `<div class="ad-w ad-g" data-go="${g.go}" style="background:${g.deco},${g.bg};border-color:${g.a};animation-delay:${(Math.random()*1.6).toFixed(2)}s"><span class="ad-g-art" aria-hidden="true">${g.art}</span><div class="ad-g-tx"><b style="color:${g.c}">${g.t}</b><small style="color:${g.a}">${g.s}</small></div><span class="ad-g-go" style="background:${g.a}">PLAY▶</span><div class="ad-sh" style="animation-delay:${(Math.random()*2).toFixed(2)}s"></div></div>`;}
function adRail(side){
  const L=side==='l'?[AD_LENDERS.gold,adWall(0),adWall(1),adWall(2),AD_LENDERS.red,adWall(3),adWall(4),adWall(5)]
                    :[AD_LENDERS.moon,adWall(6),adWall(7),adWall(8),AD_LENDERS.gold,adWall(9),adWall(10),adWall(11),AD_LENDERS.red];
  const one=L.join('');return `<div class="ad-roll" style="animation-duration:${side==='l'?70:82}s">${one}${one}</div>`;}
const AD_MINI={
gold:'<div class="ad-m" data-go="loan:gold" style="background:#1a1206;border-color:#ffcf4a;color:#ffcf4a"><div class="ad-mr" style="border-color:#ffcf4a;background:#2a1d08">⛩</div><div class="ad-mt"><small style="color:#ffe9a8">골드브릿지 · 신용 B 우대</small><b>이자 10%부터</b></div><div class="ad-mc" style="background:#ffcf4a;color:#1a1206">지금 대출▶</div><div class="ad-sh"></div></div>',
moon:'<div class="ad-m" data-go="loan:moon" style="background:#0b0b2a;border-color:#8f6bff;color:#fff"><div class="ad-mr" style="border-color:#c9b8ff;background:#1a1450">☾</div><div class="ad-mt"><small style="color:#c9b8ff">블랙문 · 거절자 OK</small><b>심사 없이 <em style="color:#ffe14d;font-style:normal">3초</em></b></div><div class="ad-mc" style="background:#8f6bff;color:#fff">3초 입금▶</div><div class="ad-sh"></div></div>',
red:'<div class="ad-m" data-go="loan:red" style="background:#b00012;border-color:#ffef3a;color:#ffef3a"><div class="ad-mr" style="border-color:#ffef3a;background:#111">☎</div><div class="ad-mt"><small style="color:#fff">레드라인 · 연체자 환영</small><b>D등급도 OK</b></div><div class="ad-mc" style="background:#ffef3a;color:#b00012">바로 받기▶</div><div class="ad-sh"></div></div>'};
function adBarHtml(){const L=[AD_MINI.gold,adWall(0),adWall(7),AD_MINI.moon,adWall(1),adWall(4),AD_MINI.red,adWall(10),adWall(2),adWall(11)].join('');
  return '<div class="ad-bar-roll">'+L+L+'</div>';}
function adsBuild(){if($('#adRailL'))return;
  {const b=document.createElement('aside');b.id='adBar';b.className='ad-bar ad-rail';b.setAttribute('aria-label','광고');b.innerHTML=adBarHtml();document.body.appendChild(b);}
  for(const s of ['l','r']){const r=document.createElement('aside');r.id=s==='l'?'adRailL':'adRailR';r.className='ad-rail ad-side ad-side-'+s;r.setAttribute('aria-label','광고');r.innerHTML=adRail(s);document.body.appendChild(r);}
  for(const r of document.querySelectorAll('.ad-rail'))
    r.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;
      if(busy){toast('판이 끝나면 이동할 수 있습니다');return;}
      const go=b.dataset.go,[kind,arg]=go.split(':');
      if(kind==='loan'){loanSel=arg||loanSel;show('loan');if(arg)toast('🏦 '+LENDER_NAME[arg]+' 창구로 안내합니다');}
      else if(kind==='game'&&GAMES[arg]){openGame(arg);}
      else if(kind==='lotto'||kind==='rooms')show(kind);
      else show('lobby');});
  // "오늘 n명 이용" 숫자가 계속 오른다
  setInterval(()=>{document.querySelectorAll('.ad-cnt').forEach(e=>{e.dataset.n=+e.dataset.n+1+Math.floor(Math.random()*3);e.textContent=(+e.dataset.n).toLocaleString();});},4000);}
let adsOn=null;
function adsPaint(){const on=!!(S.me&&!S.admin&&S.me.ads!==false&&!$('#appShell').hidden);
  if(on)adsBuild();
  if(on!==adsOn){adsOn=on;document.body.classList.toggle('ads-on',on);}
  if(on){const h=($('.top')||{}).offsetHeight||60;document.documentElement.style.setProperty('--ad-top',h+'px');}}
setInterval(adsPaint,1000);window.addEventListener('resize',adsPaint);


/* ---------- 관리자 계정 (master · manager1, 2, 3 …) ---------- */
function paintRole(){const r=S.role||'master',a=S.aid||'master';
  document.body.classList.toggle('role-manager',r==='manager');
  $('#whoText').innerHTML='<b>'+esc(a)+'</b> <span class="role-tag '+r+'">'+(r==='master'?'MASTER':'MANAGER')+'</span>';
  const P=S.perms||{},G=S.permGroups||[];
  document.querySelectorAll('[data-perm]').forEach(el=>el.classList.toggle('perm-off',r!=='master'&&!P[el.dataset.perm]));
  const n=$('#roleNote');if(n){n.hidden=r==='master';const on=G.filter(g=>P[g.k]).map(g=>g.label),off=G.filter(g=>!P[g.k]).map(g=>g.label);n.innerHTML='<b>'+esc(a)+'</b> 계정이 쓸 수 있는 것: <b>'+(on.length?on.map(esc).join(', '):'보기만')+'</b>'+(off.length?'<br>master 계정만: '+off.map(esc).join(', ')+' · 백업 · 결과 내보내기 · 알리미 앱':'');}
  paintPermTable();}
let permSel=null;
function paintPermTable(){const el=$('#permTable');if(!el||S.role!=='master'||!S.permAll)return;const ids=Object.keys(S.permAll),G=S.permGroups||[];
  if(!ids.includes(permSel))permSel=ids[0];const P=S.permAll[permSel]||{};const on=G.filter(g=>P[g.k]).length;
  el.innerHTML='<div class="perm-tabs">'+ids.map(i=>{const n=G.filter(g=>(S.permAll[i]||{})[g.k]).length;return '<button type="button" data-psel="'+esc(i)+'" class="'+(i===permSel?'on':'')+'"><b>'+esc(i)+'</b><small>'+n+' / '+G.length+'개 허용</small></button>';}).join('')+'</div>'
   +'<div class="perm-list"><div class="hint" style="margin-bottom:6px"><b>'+esc(permSel)+'</b> 계정이 쓸 수 있는 기능 · '+on+'개 켜짐</div>'
   +G.map(g=>'<label class="perm-row'+(P[g.k]?' on':'')+'"><span>'+esc(g.label)+'</span><input type="checkbox" data-pa="'+esc(permSel)+'" data-pk="'+g.k+'"'+(P[g.k]?' checked':'')+'></label>').join('')+'</div>';}
document.addEventListener('click',e=>{const b=e.target.closest('[data-psel]');if(!b)return;permSel=b.dataset.psel;paintPermTable();});
document.addEventListener('change',e=>{const b=e.target.closest('[data-pa]');if(!b)return;svSend({t:'adm',op:'mgrperm',aid:b.dataset.pa,k:b.dataset.pk,on:b.checked});});
document.addEventListener('focusin',e=>{if(e.target.id!=='ntTo'||!S.admin)return;const s=e.target,v=s.value;const us=(USERS||[]).slice().sort((a,b)=>(a.grade-b.grade)||(a.cls-b.cls)||(a.num-b.num));s.innerHTML='<option value="">전체 학생</option>'+us.map(u=>'<option value="'+esc(u.sid)+'">'+esc(u.grade+'-'+u.cls+'-'+u.num+' '+u.name+' ('+u.sid+')')+'</option>').join('');s.value=v;});
function paintAdminsOnline(list){const el=$('#admOnline');if(!el)return;
  if(!list.length){el.innerHTML='<span class="hint">아무도 없습니다.</span>';return;}
  el.innerHTML=list.map(x=>{const me=x.aid===S.aid,mins=Math.max(0,Math.round((Date.now()-x.since)/60000));
    return '<span class="adm-chip '+x.role+(me?' me':'')+'"><i></i><b>'+esc(x.aid)+'</b>'+(me?' (나)':'')+'<small>'+(mins<1?'방금 접속':mins<60?mins+'분째':Math.floor(mins/60)+'시간째')+(x.n>1?' · 창 '+x.n+'개':'')+'</small></span>';}).join('');}
let RIGLOG=[];
function rigLogRecv(m){if(m.list)RIGLOG=m.list.slice();paintRigLog();}
function paintRigLog(){const el=$('#rigLogList');if(!el)return;const f=(document.querySelector('input[name=rlF]:checked')||{}).value||'';
  const L=RIGLOG.filter(e=>!f||e.aid!=='master');
  if(!L.length){el.innerHTML='<span class="hint">아직 기록이 없습니다.</span>';return;}
  const dt=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':'+String(d.getSeconds()).padStart(2,'0');};
  el.innerHTML=L.slice().reverse().map(e=>'<div class="rl-row'+(e.aid==='master'?'':' mgr')+'"><div class="rl-h"><span class="t">'+dt(e.at)+'</span><b>'+esc(e.aid)+((S.mgrNames&&S.mgrNames[e.aid])?' · '+esc(S.mgrNames[e.aid].name):'')+'</b></div>'+
    e.items.map(it=>'<div class="rl-it"><span>'+esc(it.label)+'</span>'+(it.f?'<s>'+esc(it.f)+'</s> → ':'')+'<em>'+esc(it.t)+'</em></div>').join('')+'</div>').join('');}
document.addEventListener('change',e=>{if(e.target&&e.target.name==='rlF')paintRigLog();});
let ADMLOG=[];
function admLogRecv(m){if(m.list)ADMLOG=m.list.slice();if(m.e){ADMLOG.push(m.e);if(S.role==='master'){toast('🕵 '+m.e.aid+': '+m.e.text);}}
  if(ADMLOG.length>60)ADMLOG=ADMLOG.slice(-60);const el=$('#admLogList');if(!el)return;
  if(!ADMLOG.length){el.innerHTML='<span class="hint" style="color:var(--smute)">아직 manager 계정이 바꾼 것이 없습니다.</span>';return;}
  el.innerHTML=ADMLOG.slice().reverse().map(e=>{const d=new Date(e.at);return '<div class="adm-log-row"><span class="t">'+(d.getMonth()+1)+'/'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+'</span><b>'+esc(e.aid)+'</b><span>'+esc(e.text)+'</span></div>';}).join('');}

/* ---------- 학생 콘솔에서 개인 공지 ---------- */
$('#logNtBtn').addEventListener('click',()=>{const bx=$('#logNtBox');bx.hidden=!bx.hidden;if(!bx.hidden)setTimeout(()=>$('#logNtText').focus(),30);});
$('#logNtCancel').addEventListener('click',()=>{$('#logNtBox').hidden=true;});
$('#logNtText').addEventListener('input',()=>{$('#logNtCount').textContent=$('#logNtText').value.length+' / 500';});
$('#logNtSend').addEventListener('click',()=>{const v=$('#logNtText').value.trim();if(v.length<2){toast('공지 내용을 적으세요');return;}if(!logSid)return;
  const nm=(logData&&logData.name)||logSid;if(!confirm(nm+' 학생에게만 개인 공지를 보냅니다.\n\n'+v))return;
  if(svSend({t:'adm',op:'notice',text:v,to:logSid})){$('#logNtText').value='';$('#logNtCount').textContent='0 / 500';$('#logNtBox').hidden=true;}});
new MutationObserver(()=>{if($('#logModal').hidden){$('#logNtBox').hidden=true;}}).observe($('#logModal'),{attributes:true,attributeFilter:['hidden']});

/* ---------- 학생 콘솔에서 이름 바꾸기 ---------- */
const curLogUser=()=>(USERS||[]).find(x=>x.sid===logSid);
$('#logRnBtn').addEventListener('click',()=>{const bx=$('#logRnBox');bx.hidden=!bx.hidden;if(!bx.hidden){const u=curLogUser();$('#logRnName').value=u?u.name:'';setTimeout(()=>{$('#logRnName').focus();$('#logRnName').select();},30);}});
$('#logRnCancel').addEventListener('click',()=>{$('#logRnBox').hidden=true;});
const rnSave=()=>{const v=$('#logRnName').value.trim().replace(/\s+/g,' ');if(!/^[가-힣A-Za-z ]{2,12}$/.test(v)){toast('이름은 한글 또는 영문 2~12자로 입력하세요');return;}const u=curLogUser();if(u&&u.name===v){toast('지금 이름과 같습니다');return;}
  if(!confirm((u?u.name:logSid)+' → '+v+'\n\n이 학생의 이름을 바꿀까요?'))return;if(svSend({t:'adm',op:'rename',sid:logSid,name:v}))$('#logRnBox').hidden=true;};
$('#logRnSave').addEventListener('click',rnSave);$('#logRnName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();rnSave();}});
new MutationObserver(()=>{if($('#logModal').hidden)$('#logRnBox').hidden=true;}).observe($('#logModal'),{attributes:true,attributeFilter:['hidden']});
// 이름이 바뀌면 열려 있는 학생 창 제목도 바꾼다
const _renderAdminRn=renderAdmin;renderAdmin=function(){_renderAdminRn.apply(this,arguments);if(logSid&&!$('#logModal').hidden){const u=curLogUser();if(u)$('#logT').textContent=`${u.cls}반 ${u.num}번 ${u.name}${u.nick?' ('+u.nick+')':''}`;}};

/* ---------- 효과음: 이기면 밝고 신나게, 지면 작고 짧게 (Web Audio로 직접 만든다) ---------- */
const SFX={ac:null,on:LS.get('he.snd','1')!=='0'};
function sfxCtx(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!SFX.ac)SFX.ac=new C();if(SFX.ac.state==='suspended')SFX.ac.resume();return SFX.ac;}catch(e){return null;}}
function tone(ac,out,f,t,dur,type,vol,f2){const o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g);g.connect(out);o.start(t);o.stop(t+dur+0.02);}
// 독촉 효과음: 문자 알림 → 진동+삑삑 → 사이렌 → 문 쾅쾅 + 사이렌
function sfxNoise(ac,out,t,dur,vol,freq){const n=Math.floor(ac.sampleRate*dur),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
  const s=ac.createBufferSource();s.buffer=b;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=freq||800;const g=ac.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(out);s.start(t);}
function sfxDun(lv,late){if(!SFX.on)return;const ac=sfxCtx();if(!ac)return;const t=ac.currentTime+0.03;
  if(late){const out=sfxBus(ac,0.9);for(let i=0;i<3;i++){const k=t+i*0.32;tone(ac,out,110,k,0.22,'sine',0.9,38);sfxNoise(ac,out,k,0.18,0.8,500);}
    const s=t+1.05;for(let i=0;i<3;i++){tone(ac,out,520,s+i*0.5,0.25,'sawtooth',0.28,1150);tone(ac,out,1150,s+i*0.5+0.25,0.25,'sawtooth',0.28,520);}tone(ac,out,55,s,1.5,'sawtooth',0.18,45);return;}
  if(lv>=2){const out=sfxBus(ac,0.6);for(let i=0;i<3;i++){tone(ac,out,600,t+i*0.5,0.25,'sawtooth',0.25,1200);tone(ac,out,1200,t+i*0.5+0.25,0.25,'sawtooth',0.25,600);}for(let i=0;i<8;i++)tone(ac,out,150,t+i*0.09,0.06,'square',0.12);return;}
  if(lv===1){const out=sfxBus(ac,0.5);for(let i=0;i<6;i++)tone(ac,out,140,t+i*0.08,0.06,'sawtooth',0.22);tone(ac,out,1000,t+0.55,0.1,'square',0.18);tone(ac,out,1000,t+0.72,0.1,'square',0.18);return;}
  const out=sfxBus(ac,0.45);tone(ac,out,1318,t,0.14,'sine',0.5);tone(ac,out,1760,t+0.13,0.22,'sine',0.5);}
function sfxBus(ac,vol){const g=ac.createGain();g.gain.value=vol;const c=ac.createDynamicsCompressor();g.connect(c);c.connect(ac.destination);return g;}
// 동전 하나 '찰' — 금속 배음 + 짧은 쇳소리 잡음
function coinClink(ac,out,t,vol){const f=2400+Math.random()*1800;
  [[1,0.9,0.18],[2.76,0.5,0.11],[5.4,0.3,0.07],[8.93,0.18,0.05]].forEach(([m,a,d])=>{let fq=f*m;while(fq>12000)fq/=2;tone(ac,out,fq,t,d+Math.random()*0.04,'sine',vol*a);});
  try{const n=Math.floor(ac.sampleRate*0.03),b=ac.createBuffer(1,n,ac.sampleRate),dd=b.getChannelData(0);for(let i=0;i<n;i++)dd[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
    const src=ac.createBufferSource(),hp=ac.createBiquadFilter(),g=ac.createGain();src.buffer=b;hp.type='highpass';hp.frequency.value=5000;g.gain.value=vol*0.6;src.connect(hp);hp.connect(g);g.connect(out);src.start(t);}catch(e){}}
// 동전이 쏟아지는 '찰랑찰랑'
function coinJingle(ac,out,t,n,span){for(let i=0;i<n;i++){const k=i/n,st=t+span*(k*k*0.5+k*0.5)+Math.random()*0.025;coinClink(ac,out,st,0.16*(1-k*0.55));}}
function sfxCoins(n){if(!SFX.on)return;const ac=sfxCtx();if(!ac)return;coinJingle(ac,sfxBus(ac,0.5),ac.currentTime+0.02,n||10,0.6);}
function sfxWin(big){if(!SFX.on)return;const ac=sfxCtx();if(!ac)return;const t=ac.currentTime+0.02,out=sfxBus(ac,big?0.55:0.45);
  // 밝은 상승 아르페지오 (도-미-솔-도)
  const up=[523.25,659.25,783.99,1046.5];up.forEach((f,i)=>{tone(ac,out,f,t+i*0.075,0.32,'triangle',0.32);tone(ac,out,f*2,t+i*0.075,0.22,'sine',0.08);});
  // 마지막 화음을 길게
  [1046.5,1318.5,1568].forEach(f=>tone(ac,out,f,t+0.3,big?0.9:0.6,'triangle',0.16));
  // 코인 반짝임
  for(let i=0;i<(big?6:3);i++){const st=t+0.32+i*0.055+Math.random()*0.03;tone(ac,out,2093+Math.random()*1600,st,0.12,'sine',0.06);}
  // 돈 찰랑찰랑
  coinJingle(ac,out,t+0.28,big?26:12,big?1.4:0.7);
  if(big){// 큰 당첨: 팡파르 한 번 더, 한 옥타브 위로
    const t2=t+0.75;[783.99,1046.5,1318.5,1568,2093].forEach((f,i)=>tone(ac,out,f,t2+i*0.06,0.45,'square',0.06));
    [1046.5,1318.5,1568,2093].forEach(f=>tone(ac,out,f,t2+0.32,1.1,'triangle',0.13));}}
function sfxLose(){if(!SFX.on)return;const ac=sfxCtx();if(!ac)return;const t=ac.currentTime+0.02,out=sfxBus(ac,0.22);
  // 작고 짧게 내려가는 두 음
  tone(ac,out,392,t,0.16,'sine',0.22);tone(ac,out,294,t+0.13,0.28,'sine',0.18,262);}
function sfxPush(){if(!SFX.on)return;const ac=sfxCtx();if(!ac)return;const t=ac.currentTime+0.02,out=sfxBus(ac,0.2);tone(ac,out,660,t,0.12,'sine',0.18);}
function sfxBet(){if(!SFX.on)return;const ac=sfxCtx();if(!ac)return;const t=ac.currentTime+0.01,out=sfxBus(ac,0.18);tone(ac,out,1400,t,0.05,'square',0.06);tone(ac,out,2100,t+0.03,0.06,'sine',0.08);}
function paintSnd(){$('#sndIc').textContent=SFX.on?'🔊':'🔇';$('#sndBtn').setAttribute('aria-label',SFX.on?'효과음 끄기':'효과음 켜기');$('#sndBtn').classList.toggle('off',!SFX.on);}
$('#sndBtn').addEventListener('click',()=>{SFX.on=!SFX.on;LS.set('he.snd',SFX.on?'1':'0');paintSnd();if(SFX.on){sfxCtx();sfxPush();}toast(SFX.on?'효과음을 켰습니다':'효과음을 껐습니다');});
paintSnd();
// 결과가 나올 때 소리
const _showResultSfx=showResult;showResult=function(bet,pay,text){_showResultSfx.apply(this,arguments);const net=pay-bet;
  if(net>0)sfxWin(pay>=bet*3||net>=20000);else if(net<0)sfxLose();else sfxPush();};
// 베팅할 때 작은 칩 소리 (첫 클릭에서 오디오도 깨운다)
$('#playBtn').addEventListener('click',()=>{if(!busy&&cur&&S.me)sfxBet();},true);

/* ---------- 하우스 콘솔 탭 ---------- */
const AT={cur:LS.get('he.admTab','stu')};
function tabVisible(k){const p=document.querySelector('.apanel[data-ap="'+k+'"]');if(!p)return false;const r=S.role||'master';
  return [...p.querySelectorAll(':scope > .abox')].some(b=>!b.classList.contains('perm-off')&&!(r!=='master'&&b.classList.contains('master-only')));}
function paintAdmTabs(){const tabs=[...document.querySelectorAll('#admTabs [data-at]')];
  tabs.forEach(b=>{b.hidden=!tabVisible(b.dataset.at);});
  if(!tabVisible(AT.cur))AT.cur='stu';
  tabs.forEach(b=>{const on=b.dataset.at===AT.cur;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));});
  document.querySelectorAll('.apanel').forEach(p=>{p.hidden=p.dataset.ap!==AT.cur;});}
$('#admTabs').addEventListener('click',e=>{const b=e.target.closest('[data-at]');if(!b)return;moveMyPw();AT.cur=b.dataset.at;LS.set('he.admTab',AT.cur);paintAdmTabs();});
function setTabBadge(id,n){const el=$(id);if(!el)return;el.hidden=!n;el.textContent=n||'';}
const _paintBkAdmT=paintBkAdm;paintBkAdm=function(){_paintBkAdmT.apply(this,arguments);setTabBadge('#atBk',BKLIST.filter(b=>b.st==='wait').length);};
// 내 비밀번호 변경 칸은 운영 설정에서 '계정 · 권한' 탭으로 옮긴다 (manager 도 쓸 수 있게)
function moveMyPw(){const i=$('#opPwCur');if(!i||i.closest('#myPwSlot'))return;const blk=i.closest('.toggle');if(!blk)return;blk.style.borderTop='0';blk.style.paddingTop='0';blk.querySelector('label').textContent='지금 로그인한 계정의 비밀번호';$('#myPwSlot').appendChild(blk);}
moveMyPw();

/* ---------- manager 자리 · 이름 · 비밀번호 · 등록 신청 ---------- */
const mgrName=aid=>{const x=(S.mgrNames||{})[aid];return x&&x.name?x.name:'';};
const fdt=t=>new Date(t).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
function paintMgr(){if(S.role!=='master'){setTabBadge('#atMgr',0);return;}const ids=Object.keys(S.mgrNames||{});
  const sl=$('#mgrSlots');if(sl)sl.innerHTML=(ids.length?'':'<span class="hint">manager 계정이 없습니다. 신청을 승인하거나 임명 링크를 만드세요.</span>')+ids.map(a=>{const x=S.mgrNames[a];return '<div class="mgr-slot'+(x?' on':'')+'"><b>'+esc(a)+'</b>'+(x?'<span class="mgr-nm">'+esc(x.name)+'</span><small>'+esc(x.sid)+' · '+fdt(x.at)+' 임명</small>':'<span class="hint">이름 없음 (처음부터 있던 계정)</span>')+'<button type="button" class="abtn l" data-mdel="'+esc(a)+'">🗑 삭제</button>'+'</div>';}).join('');
  const rl=$('#mgrReqList'),R=S.mreqs||[];const wait=R.filter(r=>r.st==='wait');
  if(rl)rl.innerHTML=(wait.length?'':'<span class="hint" style="color:var(--smute)">기다리는 신청이 없습니다.</span>')+
    wait.map(r=>'<div class="mgr-req"><div><b>'+esc(r.name)+'</b> <span class="hint">'+esc(r.sid)+' · '+fdt(r.at)+(r.stu?' · 학생 계정 실명 확인됨':' · 학생 계정 없음')+'</span></div><div class="abtns">'+'<button type="button" class="abtn w" data-mok="'+esc(r.id)+'">승인 → 새 manager</button>'+'<button type="button" class="abtn l" data-mno="'+esc(r.id)+'">거절</button></div></div>').join('')+
    (R.some(r=>r.st!=='wait')?'<div class="hint" style="margin-top:4px">지난 신청: '+R.filter(r=>r.st!=='wait').slice(0,6).map(r=>esc(r.name)+' '+(r.st==='ok'?'→ '+esc(r.slot):r.st==='gone'?'(삭제됨)':'(거절)')).join(' · ')+'</div>':'');
  setTabBadge('#atMgr',wait.length);
  const pl=$('#mgrPwList');if(pl)pl.innerHTML=ids.map(a=>{const at=(S.pwAt||{})[a];return '<div class="mgr-pw"><label for="mpw_'+esc(a)+'"><b>'+esc(a)+'</b>'+(mgrName(a)?' <span class="mgr-nm">'+esc(mgrName(a))+'</span>':'')+'<small>'+(at?fdt(at)+'에 바꿈':'처음 비밀번호 그대로')+'</small></label><div class="abtns"><input type="password" id="mpw_'+esc(a)+'" placeholder="새 비밀번호 (4자 이상)" autocomplete="new-password"><button type="button" class="abtn" data-mpw="'+esc(a)+'">바꾸기</button></div></div>';}).join('');}
document.addEventListener('click',e=>{if(!S.admin)return;let b;
  if((b=e.target.closest('[data-mpw]'))){const a=b.dataset.mpw,i=$('#mpw_'+a),v=i.value;if(v.length<4){toast('새 비밀번호는 4자 이상이어야 합니다');return;}if(!confirm(a+' 비밀번호를 바꿀까요? 그 계정은 다음 로그인부터 새 비밀번호를 써야 합니다.'))return;if(svSend({t:'adm',op:'mgrpw',aid:a,pw:v}))i.value='';}
  else if((b=e.target.closest('[data-mok]'))){const r=(S.mreqs||[]).find(x=>x.id===b.dataset.mok);if(!r)return;if(!confirm(r.name+' ('+r.sid+') 을(를) 새 manager 로 임명할까요?\n다음 번호 아이디를 받고, 비밀번호는 신청자가 정한 것을 씁니다.'))return;svSend({t:'adm',op:'mgrok',id:r.id});}
  else if((b=e.target.closest('[data-mno]'))){if(!confirm('이 신청을 거절할까요?'))return;svSend({t:'adm',op:'mgrno',id:b.dataset.mno});}
  else if((b=e.target.closest('[data-mdel]'))){const a=b.dataset.mdel;if(!confirm(a+(mgrName(a)?' ('+mgrName(a)+')':'')+' 계정을 삭제할까요?\n바로 로그아웃되고 다시 들어올 수 없습니다. 권한 설정도 지워집니다.'))return;svSend({t:'adm',op:'mgrdel',aid:a});}});
// 이름을 접속자 목록 · 권한 탭 · 내 계정 표시에 붙인다
const _paintAdmOnlineN=paintAdminsOnline;paintAdminsOnline=function(list){_paintAdmOnlineN.call(this,list);const el=$('#admOnline');if(!el)return;
  el.querySelectorAll('.adm-chip').forEach((ch,i)=>{const x=list[i];if(x&&x.name){const b=ch.querySelector('b');if(b&&!ch.querySelector('.mgr-nm'))b.insertAdjacentHTML('afterend',' <span class="mgr-nm">'+esc(x.name)+'</span>');}});};
const _paintPermTableN=paintPermTable;paintPermTable=function(){_paintPermTableN.apply(this,arguments);document.querySelectorAll('#permTable [data-psel]').forEach(b=>{const n=mgrName(b.dataset.psel);if(n&&!b.querySelector('.mgr-nm'))b.querySelector('b').insertAdjacentHTML('afterend',' <span class="mgr-nm">'+esc(n)+'</span>');});};
const _paintRoleT=paintRole;paintRole=function(){_paintRoleT.apply(this,arguments);const n=mgrName(S.aid);if(n){const b=$('#whoText b');if(b&&!$('#whoText .mgr-nm'))b.insertAdjacentHTML('afterend',' <span class="mgr-nm">'+esc(n)+'</span>');}moveMyPw();paintMgr();paintAdmTabs();};
paintAdmTabs();

/* ---------- 로그인 화면: manager 등록 신청 ---------- */
function showMgrForm(on){const gr=document.querySelector('#gate .gate-reset');if(gr)gr.hidden=on;$('#mgrForm').hidden=!on;$('#mgOpen').hidden=true;document.querySelector('#gate .seg').hidden=on;if(on){$('#loginForm').hidden=true;$('#signupForm').hidden=true;$('#mgErr').textContent='';$('#mgSid').focus();}else setSeg(false);}
$('#mgOpen').onclick=()=>showMgrForm(true);$('#mgBack').onclick=()=>showMgrForm(false);
$('#segLogin').addEventListener('click',()=>showMgrForm(false));
$('#mgrForm').addEventListener('submit',e=>{e.preventDefault();const sid=$('#mgSid').value.trim(),name=$('#mgName').value.replace(/\s/g,''),pw=$('#mgPw').value,pw2=$('#mgPw2').value,er=$('#mgErr');er.className='form-err';
  if(!/^\d{5}$/.test(sid)){er.textContent='학번 5자리를 적으세요.';return;}
  if(!/^[가-힣]{2,5}$/.test(name)){er.textContent='이름은 본명(한글 2~5자)으로 적어 주세요.';return;}
  if(pw.length<4){er.textContent='비밀번호는 4자 이상으로 정하세요.';return;}
  if(pw!==pw2){er.textContent='비밀번호 확인이 일치하지 않습니다.';return;}
  if(!svSend({t:'mgrapply',sid,name,pw,tok:(typeof ML!=='undefined'&&ML.tok)||undefined})){er.textContent='서버에 연결하는 중입니다. 잠시 후 다시 시도하세요.';}});

/* ---------- 학생끼리 송금 (수수료 90%) ---------- */
const XF={ok:false,t:0};
function xferCalc(){const a=Math.floor(+$('#xfAmt').value)||0,el=$('#xfCalc');if(a<=0){el.innerHTML='';return;}
  const got=Math.floor(a*0.1),fee=a-got;el.innerHTML='<div><span>보내는 돈</span><b>'+fmt(a)+'</b></div><div class="fee"><span>수수료 (90%)</span><b>−'+fmt(fee)+'</b></div><div class="got"><span>친구가 받는 돈</span><b>'+fmt(got)+'</b></div>'+(a>S.bal?'<div class="bad">보유 포인트('+fmt(S.bal)+')보다 많습니다</div>':'');}
$('#xferBtn').onclick=()=>{if(!S.me)return;if(S.me.practice){toast('연습 계정은 송금할 수 없습니다');return;}XF.ok=false;$('#xfTo').value='';$('#xfAmt').value='';$('#xfWho').textContent='';$('#xfErr').textContent='';$('#xfCalc').innerHTML='';document.querySelectorAll('input[name=xfR]').forEach(x=>x.checked=false);$('#xfEtc').value='';$('#xfEtc').hidden=true;$('#xfSend').disabled=false;$('#xferModal').hidden=false;$('#xfTo').focus();};
$('#xfClose').onclick=()=>{$('#xferModal').hidden=true;};
$('#xferModal').addEventListener('click',e=>{if(e.target.id==='xferModal')$('#xferModal').hidden=true;});
$('#xfTo').addEventListener('input',()=>{const v=$('#xfTo').value.replace(/\D/g,'');$('#xfTo').value=v;XF.ok=false;$('#xfWho').textContent='';if(v.length===5)svSend({t:'xferchk',to:v});});
$('#xfAmt').addEventListener('input',xferCalc);
$('#xferForm').addEventListener('submit',e=>{e.preventDefault();const to=$('#xfTo').value.trim(),a=Math.floor(+$('#xfAmt').value)||0,er=$('#xfErr');er.textContent='';
  if(!XF.ok){er.textContent='받는 사람 학번을 확인하세요.';return;}
  const reasons=[...document.querySelectorAll('input[name=xfR]:checked')].map(x=>x.value),etc=$('#xfEtc').value.trim();if(!reasons.length){er.textContent='송금 사유를 하나 이상 고르세요.';return;}if(reasons.includes('기타 사유')&&etc.length<2){er.textContent='기타 사유를 골랐으면 무슨 일인지 적어 주세요.';$('#xfEtc').focus();return;}if(a<100){er.textContent='최소 100P부터 보낼 수 있습니다.';return;}if(a>S.bal){er.textContent='보유 포인트가 모자랍니다.';return;}if(busy){er.textContent='판이 끝난 뒤에 보낼 수 있습니다.';return;}
  const got=Math.floor(a*0.1);if(!confirm(fmt(a)+'를 보냅니다.\n수수료 90%('+fmt(a-got)+')가 사라지고 친구는 '+fmt(got)+'만 받습니다.\n되돌릴 수 없습니다. 보낼까요?'))return;
  if(svSend({t:'xfer',to,amount:a,reasons,etc}))$('#xfSend').disabled=true;else er.textContent='서버에 연결하는 중입니다.';});
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#xferModal').hidden=true;});

/* ---------- 송금 내역 (학생 · 관리자) ---------- */
const XFL={list:[],total:0};
const xwhen=t=>new Date(t).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
function paintXferHist(){const el=$('#xfHist');if(!el||!S.me)return;const L=(XF.hist||[]).slice().reverse();
  el.innerHTML=L.length?L.map(e=>{const out=e.f===S.me.sid;return '<div class="xh '+(out?'out':'in')+'"><span class="xh-t">'+xwhen(e.at)+'</span><span class="xh-w">'+(out?'→ '+esc(e.tn)+' 에게 보냄':'← '+esc(e.fn)+' 에게서 받음')+'</span><b>'+(out?'−'+fmt(e.amt):'+'+fmt(e.got))+'</b>'+(out?'<small>친구는 '+fmt(e.got)+' 받음</small>':'<small>보낸 돈 '+fmt(e.amt)+'</small>')+(e.r?'<em class="xh-r">사유: '+esc(e.r)+'</em>':'')+'</div>';}).join(''):'<span class="hint">아직 주고받은 송금이 없습니다.</span>';}
$('#xferBtn').addEventListener('click',()=>{if(S.me)svSend({t:'xferhist'});});
function paintXferAdm(){const el=$('#xfAdmList');if(!el)return;const q=($('#xfAdmQ').value||'').trim();
  let L=XFL.list.slice().reverse();if(q)L=L.filter(e=>(e.fn+e.f+e.tn+e.to+(e.r||'')).includes(q));
  const sum=XFL.list.reduce((a,e)=>a+e.amt,0);$('#xfAdmSum').textContent='· '+XFL.list.length+'건 · 보낸 돈 합계 '+fmt(sum)+' · 수수료로 사라진 돈 '+fmt(XFL.total||0);
  el.innerHTML=L.length?L.slice(0,200).map(e=>'<div class="xh"><span class="xh-t">'+xwhen(e.at)+'</span><span class="xh-w"><b class="namebtn" data-log="'+esc(e.f)+'">'+esc(e.fn)+'</b> <small>'+esc(e.f)+'</small> → <b class="namebtn" data-log="'+esc(e.to)+'">'+esc(e.tn)+'</b> <small>'+esc(e.to)+'</small></span><b>'+fmt(e.amt)+'</b><small>받음 '+fmt(e.got)+' · 수수료 '+fmt(e.fee)+'</small>'+(e.r?'<em class="xh-r">사유: '+esc(e.r)+'</em>':'')+'</div>').join(''):'<span class="hint" style="color:var(--smute)">'+(q?'검색 결과가 없습니다.':'아직 송금이 없습니다.')+'</span>';}
$('#xfAdmQ').addEventListener('input',paintXferAdm);

/* ---------- manager 임명 링크 ---------- */
function paintMLinks(){const el=$('#mlList');if(!el||S.role!=='master')return;const L=S.mlinks||[];
  el.innerHTML=L.length?'<div class="hint">쓸 수 있는 링크:</div>'+L.map(l=>'<div class="mlink-row"><b>🎟 링크</b><small>'+xwhen(l.exp)+'까지</small><button type="button" class="abtn l" data-mldel="'+esc(l.id)+'">취소</button></div>').join(''):'';}
const _paintMgrL=paintMgr;paintMgr=function(){_paintMgrL.apply(this,arguments);paintMLinks();};
$('#mlMake').onclick=()=>{svSend({t:'adm',op:'mgrlink'});};
function mgrLinkMade(m){const url=API_ORIGIN+'/?mgr='+m.tok;$('#mlUrl').value=url;$('#mlNew').hidden=false;$('#mlUrl').select();}
$('#mlCopy').onclick=()=>{const v=$('#mlUrl').value;(navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(()=>toast('임명 링크를 복사했습니다. 한 번만 쓸 수 있으니 맡길 사람에게만 보내세요'),()=>{$('#mlUrl').select();document.execCommand('copy');toast('복사했습니다');});};
document.addEventListener('click',e=>{const b=e.target.closest('[data-mldel]');if(!b||!S.admin)return;if(!confirm('이 임명 링크를 취소할까요?'))return;svSend({t:'adm',op:'mgrlinkdel',id:b.dataset.mldel});});
// 링크로 들어온 사람
const ML={tok:(()=>{try{return sessionStorage.getItem('he.mgr')||'';}catch(e){return'';}})(),slot:'',asked:false};
function mgrLinkKick(){if(ML.tok&&!ML.asked){ML.asked=true;svSend({t:'mgrlinkchk',tok:ML.tok});}}
function mgrLinkRes(m){
  if(!m.ok){ML.tok='';try{sessionStorage.removeItem('he.mgr');}catch(e){}toast('이 manager 임명 링크는 이미 쓰였거나 기간이 끝났습니다');gateNote('이 manager 임명 링크는 이미 쓰였거나, 기간이 끝났거나, 취소되었습니다. master 에게 새 링크를 받으세요.');return;}
  ML.slot=m.slot;
  if(S.me||S.admin){if(!confirm('manager 임명 링크로 들어왔습니다. 지금 계정에서 로그아웃하고 '+m.slot+' 권한을 받을까요?')){ML.tok='';try{sessionStorage.removeItem('he.mgr');}catch(e){}return;}if(busy){toast('판이 끝난 뒤에 다시 링크를 여세요');return;}doLogout(false);}
  setTimeout(()=>{showMgrForm(true);const h=document.querySelector('#mgrForm .mg-head');h.classList.add('link');h.innerHTML='<b>🎟 manager 임명 링크</b><span><b>'+esc(m.slot)+'</b> (다음 번호) 권한을 승인 없이 바로 받습니다. 학번·본명·쓸 비밀번호를 적으세요. 링크는 '+xwhen(m.exp)+'까지, 한 번만 쓸 수 있습니다.'+(m.replaces?' (지금 이 자리의 '+esc(m.replaces)+' 은(는) 빠집니다)':'')+'</span>';
    $('#mgrForm button[type=submit]').textContent='🎟 '+m.slot+' 권한 받기';},50);}

$('#xfRetc').addEventListener('change',()=>{$('#xfEtc').hidden=!$('#xfRetc').checked;if($('#xfRetc').checked)$('#xfEtc').focus();});

/* ---------- 출석 달력 (닉네임 변경 옆 📅) ---------- */
let attMon=null;
function attBonusFor(streak,base){return base>0?Math.round(base*(1+0.5*(Math.min(streak,7)-1))):0;}
function attPaint(){const a=S.me&&S.me.att,dot=$('#attDot'),b=$('#attBtn');if(!b)return;b.hidden=!a;if(dot)dot.hidden=!a||a.last===a.today;if(document.getElementById('attModal'))attRender();}
function attOpen(){if(!S.me||!S.me.att){toast('연습 계정은 출석 보너스가 없습니다');return;}const a=S.me.att;attMon=a.today.slice(0,7);
  const w=document.createElement('div');w.id='attModal';w.className='att-wrap';w.innerHTML='<div class="att-box" role="dialog" aria-modal="true" aria-label="출석 달력"></div>';document.body.appendChild(w);
  w.addEventListener('click',e=>{if(e.target===w||e.target.closest('[data-attx]'))w.remove();const mv=e.target.closest('[data-attm]');if(mv){const[y,m]=attMon.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+(+mv.dataset.attm),1));attMon=d.toISOString().slice(0,7);attRender();}});
  attRender();}
function attRender(){const box=document.querySelector('#attModal .att-box');if(!box)return;const a=S.me.att,map=new Map((a.list||[]).map(x=>[x.d,x]));
  const[y,m]=attMon.split('-').map(Number),first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),n=new Date(Date.UTC(y,m,0)).getUTCDate();
  const cnt=[...map.keys()].filter(d=>d.startsWith(attMon)).length;
  let cells='';for(let i=0;i<first;i++)cells+='<div class="ac empty"></div>';
  for(let d=1;d<=n;d++){const key=attMon+'-'+String(d).padStart(2,'0'),e=map.get(key),dow=(first+d-1)%7,fut=key>a.today;
    cells+='<div class="ac'+(e?' on':'')+(key===a.today?' today':'')+(fut?' fut':'')+(dow===0?' sun':dow===6?' sat':'')+'"><small>'+d+'</small>'+(e?'<i class="stamp">출석</i>'+(e.b?'<b>+'+fmt(e.b).replace('P','')+'</b>':''):'')+'</div>';}
  const done=a.last===a.today,streak=done?a.streak:(a.last&&a.last===attPrev(a.today)?a.streak:0),next=attBonusFor(done?streak+1:streak+1,a.base);
  const strip=[1,2,3,4,5,6,7].map(d=>'<div class="dd'+(d<=Math.min(streak,7)?' on':'')+'"><small>'+d+'일</small>'+(a.base?'<b>'+fmt(attBonusFor(d,a.base)).replace('P','')+'</b>':'')+'</div>').join('');
  const canNext=attMon<a.today.slice(0,7);
  box.innerHTML='<button type="button" class="att-x" data-attx aria-label="닫기">✕</button><div class="daily-eye">ATTENDANCE</div><h3>출석 달력</h3>'
   +'<div class="att-stats"><div><small>연속 출석</small><b>'+streak+'일</b></div><div><small>총 출석</small><b>'+(a.days||map.size)+'일</b></div><div><small>받은 보너스</small><b>'+fmt(a.tot||0)+'</b></div></div>'
   +'<div class="att-nav"><button type="button" data-attm="-1" aria-label="이전 달">‹</button><b>'+y+'년 '+m+'월</b> <span class="hint">'+cnt+'일 출석</span><button type="button" data-attm="1" aria-label="다음 달"'+(canNext?'':' disabled')+'>›</button></div>'
   +'<div class="att-cal"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span>'+cells+'</div>'
   +'<div class="daily-days">'+strip+'</div>'
   +'<div class="daily-sub">'+(done?'오늘 출석 완료! 내일 오면 <b>'+fmt(next)+'</b>':'오늘 접속하면 출석 보너스 <b>'+fmt(next)+'</b>')+' · 하루라도 빠지면 1일부터 다시 시작합니다.</div>';}
function attPrev(day){return new Date(Date.parse(day+'T00:00:00Z')-86400000).toISOString().slice(0,10);}
$('#attBtn').onclick=attOpen;

/* ---------- 암흑 루트: 파산 후 심연 캐피탈이 연락해 온다 ---------- */
function darkOpenFx(){const w=document.createElement('div');w.className='dark-open';
  w.innerHTML='<div class="do-box" role="alertdialog" aria-label="심연 캐피탈"><div class="do-char">'+lcSvg('dark',0)+'</div><div class="do-eye">UNKNOWN CALLER</div><h3>…모든 문이 닫혔군.</h3><p>골드브릿지, 블랙문, 레드라인. 세 곳 모두 너를 버렸다.<br>하지만 <b>심연 캐피탈</b>은 다르다.</p><div class="do-terms"><span>시간당 <b>90%</b></span><span>최대 <b>5,000,000P</b></span><span>신용 무관</span></div><p class="do-sub">대출 탭에 <b>4번 창구</b>가 열렸다. 들어올지는 너의 선택이다.</p><div class="do-acts"><button type="button" class="btn" data-dox>나중에</button><button type="button" class="btn do-go" data-dogo>4번 창구로 가기</button></div></div>';
  document.body.appendChild(w);try{if(SFX.on){const ac=sfxCtx();if(ac){const o=sfxBus(ac,.5),t0=ac.currentTime+.05;tone(ac,o,55,t0,2.4,'sawtooth',.25,41);tone(ac,o,82,t0+.2,2,'sine',.3,61);tone(ac,o,1244,t0+.9,.5,'sine',.08);}}}catch(e){}
  w.addEventListener('click',e=>{if(e.target.closest('[data-dox]'))w.remove();else if(e.target.closest('[data-dogo]')){w.remove();loanSel='dark';show('loan');}});}

/* 대출 영구 금지 상태의 창구 직원 대사 */
LCHAR.gold.say.ban=['죄송합니다, 고객님. 심연 쪽 기록이 있으셔서… 저희는 거래가 불가합니다.'];
LCHAR.moon.say.ban=['심연 돈까지 떼먹었다면서요? 저희도 무서워서 못 빌려 드려요.'];
LCHAR.red.say.ban=['심연 돈 떼먹은 놈? 여기 발도 들이지 마.'];
LCHAR.dark.say.ban=['…우리 돈을 삼키고도 다시 왔나. 다음은 없다.'];

/* ---------- 파산 신청: 로비 버튼 + 사유 고르기 + 5분 자동 수락 카운트다운 ---------- */
const BK_AUTO_MS=5*60*1000;
const BK_REASONS=['게임에서 돈을 다 잃었어요','이자가 너무 빨리 불어났어요','빚을 갚으려고 또 빌렸어요 (돌려막기)','한 번에 크게 따서 갚으려고 했어요','기한 안에 갚을 방법이 없어요','독촉 메시지가 너무 무서워요'];
function bkLeftMs(){const b=BKME;return b&&b.st==='wait'?Math.max(0,(b.autoAt||b.at+BK_AUTO_MS)-Date.now()):0;}
function bkLeftTxt(){const s=Math.ceil(bkLeftMs()/1000);return s<=0?'곧':Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function bkLobby(){const b=$('#bkLobbyBtn');if(!b)return;const has=!!(S.me&&!S.admin&&typeof activeOf==='function'&&(activeOf().length||bkStuck())),wait=!!(BKME&&BKME.st==='wait');
  b.hidden=!(has||wait);b.classList.toggle('wait',wait);b.textContent=wait?'⏳ 파산 심사 중 · 자동 수락까지 '+bkLeftTxt():'🏳 파산 신청';}
setInterval(()=>{if(!(BKME&&BKME.st==='wait'))return;bkLobby();document.querySelectorAll('[data-bkleft]').forEach(e=>e.textContent=bkLeftTxt());},1000);
$('#bkLobbyBtn').onclick=()=>{if(BKME&&BKME.st==='wait'){show('loan');setTimeout(()=>{const x=$('#bkBox');if(x)x.scrollIntoView({block:'center',behavior:'smooth'});},200);return;}bkOpen();};
function bkStuck(){const Ls=(typeof myLenders==='function'?myLenders():[])||[];const reg=Ls.filter(L=>!L.fixed);return !!reg.length&&reg.every(L=>L.locked&&!L.ban)&&!Ls.some(L=>L.k==='dark');}
function bkOpen(){if(!S.me)return;if(busy){toast('판이 끝난 뒤에 신청할 수 있습니다');return;}const act=activeOf();if(!act.length&&!bkStuck()){toast('갚을 빚이 없으면 파산을 신청할 수 없습니다');return;}
  document.getElementById('bkModal')?.remove();const dark=act.some(a=>a.k==='dark');
  const w=document.createElement('div');w.id='bkModal';w.className='bk-wrap';
  w.innerHTML='<form class="bk-box" role="dialog" aria-modal="true" aria-labelledby="bkT"><button type="button" class="att-x" data-bkx aria-label="닫기">✕</button><div class="bk-eye">BANKRUPTCY</div><h3 id="bkT">파산 신청서</h3>'
   +'<div class="bk-sum"><div><small>없어지는 빚</small><b>'+fmt(totalDebt())+'</b></div><div><small>압류되는 포인트</small><b class="bad">'+fmt(S.bal)+'</b></div><div><small>신용 점수</small><b class="bad">0점</b></div></div>'
   +(dark?'<div class="bk-warn">⛔ 심연 캐피탈 빚이 남아 있습니다. 받아들여지면 <b>모든 대출이 영원히 금지</b>되고, 친구 초대와 출석 보너스로만 다시 시작할 수 있습니다.</div>':'<div class="bk-note">받아들여지면 레드라인까지 신용 부족으로 막히고, 파산자 전용 창구만 남습니다.</div>')
   +'<fieldset class="bk-rs"><legend>파산 사유 <small>(여러 개 고를 수 있어요)</small></legend>'+BK_REASONS.map((r,i)=>'<label><input type="checkbox" name="bkr" value="'+i+'"><span>'+esc(r)+'</span></label>').join('')
   +'<label><input type="checkbox" name="bkr" value="etc" id="bkEtcC"><span>기타</span></label><textarea id="bkEtc" maxlength="300" placeholder="더 적고 싶은 내용 (기타 사항)"></textarea></fieldset>'
   +'<div class="bk-auto">⏱ 신청 후 <b>5분</b> 안에 관리자가 결정하지 않으면 <b>자동으로 받아들여집니다.</b></div><div class="form-err" id="bkErr"></div>'
   +'<div class="bk-acts"><button type="button" class="btn" data-bkx>그만두기</button><button type="submit" class="btn bk-go">파산 신청하기</button></div></form>';
  document.body.appendChild(w);
  const etc=w.querySelector('#bkEtc'),etcC=w.querySelector('#bkEtcC');etc.addEventListener('input',()=>{if(etc.value.trim())etcC.checked=true;});
  w.addEventListener('click',e=>{if(e.target===w||e.target.closest('[data-bkx]'))w.remove();});
  w.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const picked=[...w.querySelectorAll('input[name=bkr]:checked')].map(x=>x.value);const note=etc.value.trim();
    if(!picked.length&&!note){w.querySelector('#bkErr').textContent='파산 사유를 하나 이상 고르세요.';return;}
    if(picked.includes('etc')&&!note){w.querySelector('#bkErr').textContent='기타를 골랐다면 내용을 적어 주세요.';etc.focus();return;}
    const lines=picked.filter(x=>x!=='etc').map(i=>'· '+BK_REASONS[+i]);if(note)lines.push('· 기타: '+note);
    if(!confirm('정말 파산을 신청할까요? 받아들여지면 가진 포인트를 모두 잃고 신용 점수가 0점이 됩니다.'))return;
    if(!svSend({t:'bankrupt',reason:lines.join('\n')})){toast('서버에 연결되어 있지 않습니다');return;}w.remove();});}

setInterval(()=>{document.querySelectorAll('[data-bkadm]').forEach(e=>{const s=Math.max(0,Math.ceil((+e.dataset.bkadm-Date.now())/1000));e.textContent=s?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'곧';});},1000);
