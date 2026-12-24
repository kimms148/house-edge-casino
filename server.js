// 하우스 엣지 — 교육용 모의 카지노 서버
// - 학번/이름/비밀번호로 회원가입, 포인트와 기록은 서버(DB)에 저장
// - 반별 수익률 랭킹, 건의함(관리자 우편함)
// - 관리자(아이디 manager)는 실시간 관찰, 확률 조작, 자산 지급·회수
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const store = require('./store');

const PORT = process.env.PORT || 3000;
const PROD = process.env.NODE_ENV === 'production';
const MANAGER_ID = process.env.MANAGER_ID || 'manager';
const MANAGER_PW = process.env.MANAGER_PW || 'manager';
const START = 10000;
const APP = path.join(__dirname, 'public', 'app.html');
const GAMES = ['coin', 'rps', 'horse', 'snail', 'oddeven', 'baccarat', 'slot', 'crash', 'blackjack', 'roulette'];
const MAX_MULT = { coin: 1.95, rps: 1.95, horse: 40, snail: 40, oddeven: 1.95, baccarat: 9, slot: 500, crash: 100000, blackjack: 10, roulette: 36 };

/* ---------------- http ---------------- */
const HEAD = '<!doctype html><html lang="ko"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0d0e0f">' +
  '<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">' +
  '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-title" content="하우스 엣지"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">' +
  '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}img{max-width:100%}[hidden]{display:none!important}</style>' +
  '</head><body>';
// 배포 버전: 페이지·서비스 워커 내용의 해시. 설치한 앱도 이 값이 바뀌면 스스로 새로 고친다.
let VERSION = '';
let cachedPage = null;
function page() {
  if (cachedPage && PROD) return cachedPage;
  const body = fs.readFileSync(APP, 'utf8');
  VERSION = crypto.createHash('sha256').update(body + fs.readFileSync(path.join(__dirname, 'public', 'sw.js'), 'utf8')).digest('hex').slice(0, 12);
  cachedPage = HEAD.replace('<head>', `<head><meta name="app-version" content="${VERSION}">`) + body + '</body></html>';
  return cachedPage;
}
page();
const STATIC = {
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/sw.js': ['sw.js', 'text/javascript; charset=utf-8'],
  '/notify.webmanifest': ['notify.webmanifest', 'application/manifest+json'],
  '/favicon.ico': ['icons/favicon-32.png', 'image/png'],
  '/vendor/three.module.min.js': ['vendor/three.module.min.js', 'text/javascript; charset=utf-8'],
};
// 3D 경주용 three.js 추가 파일 (빛 번짐 · 반사 조명)
for (const f of ['environments/RoomEnvironment.js', 'postprocessing/EffectComposer.js', 'postprocessing/MaskPass.js', 'postprocessing/OutputPass.js', 'postprocessing/Pass.js', 'postprocessing/RenderPass.js', 'postprocessing/ShaderPass.js', 'postprocessing/UnrealBloomPass.js', 'shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js', 'shaders/OutputShader.js']) STATIC['/vendor/jsm/' + f] = ['vendor/jsm/' + f, 'text/javascript; charset=utf-8'];
for (const f of ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png']) { STATIC['/icons/' + f] = ['icons/' + f, 'image/png']; STATIC['/notify-icons/' + f] = ['notify-icons/' + f, 'image/png']; }

const NOTIFY_URL = process.env.NOTIFY_URL || 'https://house-edge-notify.onrender.com';
const CONSOLE_ORIGINS = (process.env.CONSOLE_ORIGINS || 'https://house-edge-console.onrender.com,http://localhost:5175').split(',');
const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
  if (url === '/version') { page(); res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify({ v: VERSION })); return; }
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(page()); return;
  }
  // 알리미는 이제 별도 주소(NOTIFY_URL)의 독립 사이트다. 예전 주소로 오면 그리로 보낸다.
  if ((url === '/notify' || url === '/notify/') && !/^(localhost|127.0.0.1)(:|$)/.test(req.headers.host || '')) { res.writeHead(302, { location: NOTIFY_URL + '/' + ((req.url || '').includes('install=1') ? '?install=1' : '') }); res.end(); return; }
  if (url === '/notify' || url === '/notify/') {
    fs.readFile(path.join(__dirname, 'public', 'notify.html'), (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(buf);
    });
    return;
  }
  // 관리자 콘솔 앱(다른 주소)이 백업 · 보고서를 받을 수 있게 허용
  if (url.startsWith('/api/') && CONSOLE_ORIGINS.includes(req.headers.origin || '')) {
    res.setHeader('access-control-allow-origin', req.headers.origin); res.setHeader('vary', 'Origin');
    res.setHeader('access-control-allow-headers', 'authorization, content-type'); res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    res.setHeader('access-control-expose-headers', 'content-disposition');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  }
  if (url === '/api/report') { reportRoute(req, res); return; }
  if (url === '/api/backup' || url === '/api/restore') { backupRoute(req, res, url); return; }
  if (url === '/admin' || url === '/admin/') { res.writeHead(302, { location: '/' }); res.end(); return; }
  if (STATIC[url]) {
    const [file, type] = STATIC[url];
    fs.readFile(path.join(__dirname, 'public', file), (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': url === '/sw.js' ? 'no-cache' : 'public, max-age=86400' });
      res.end(buf);
    });
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('not found');
});

/* ---------------- data ---------------- */
let DB = { users: {}, mail: {}, meta: {} };
const tokens = new Map(); // tokenHash -> {sid} | {admin:true}
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
function eqHex(a, b) { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && crypto.timingSafeEqual(x, y); }
function eqStr(a, b) { return eqHex(sha(a), sha(b)); }
// 관리자 비밀번호: 콘솔에서 바꾸면 해시로 저장한다. 바꾼 적이 없으면 처음 정해진 비밀번호를 쓴다.
// 관리자 계정 3개: master 는 모든 것을, manager1·manager2 는 게임 확률(조작)만 바꿀 수 있다.
// 비밀번호를 콘솔에서 바꾸면 DB.meta.adminPws 에 해시로 저장한다. 바꾼 적이 없으면 아래 처음 비밀번호를 쓴다.
// manager 계정은 manager1, manager2, manager3 … 차례대로 늘어나고 master 가 지울 수 있다
const DEF_PW = { master: 'master', manager1: '1111', manager2: '2222' };
const mgrNum = id => +(/^manager(\d+)$/.exec(id) || [])[1] || 0;
const mgrList = () => (DB.meta.mgrList || ['manager1', 'manager2']).slice().sort((a, b) => mgrNum(a) - mgrNum(b));
const isAdminId = id => id === 'master' || mgrList().includes(String(id));
// 'master' 는 master 아이디(또는 아이디 없는 예전 세션)뿐. 지워진 manager 아이디는 절대 master 가 되지 않는다
const adminRole = aid => (!aid || aid === 'master' ? 'master' : 'manager');
const adminPwOk = (aid, pw) => { if (!isAdminId(aid)) return false; const a = (DB.meta.adminPws || {})[aid]; if (a && a.salt) return eqHex(hashPw(pw, a.salt), a.hash); return DEF_PW[aid] ? eqStr(pw, DEF_PW[aid]) : false; };
const nextMgrId = () => { const used = new Set(mgrList().map(mgrNum)); let n = 1; while (used.has(n)) n++; return 'manager' + n; };
function addMgr() { const id = nextMgrId(); DB.meta.mgrList = mgrList().concat([id]); store.saveMeta('mgrList', DB.meta.mgrList); return id; }

// 학번 5자리: [학년][반 2자리][번호 2자리] — 20319 = 2학년 3반 19번
function parseSid(sid) {
  if (!/^\d{5}$/.test(sid)) return null;
  const grade = +sid[0], cls = +sid.slice(1, 3), num = +sid.slice(3, 5);
  if (grade < 1 || grade > 3 || cls < 1 || cls > 7 || num < 1 || num > 19) return null;
  return { grade, cls, num };
}
// 가입 승인: 관리자가 승인하기 전에는 로그인할 수 없다. (이 기능 이전에 가입한 학생은 approved 값이 없고, 승인된 것으로 본다)
const XFER_FEE = 90, XFER_MIN = 100;
const XFER_REASONS = ['빚 갚기', '빌린 돈 돌려주기', '선물', '내기 정산', '친구 도와주기', '기타 사유']; // 마지막은 직접 설명 // 송금 수수료 %, 최소 송금액
const isApproved = u => !!u && u.approved !== false;
const approvedUsers = () => Object.values(DB.users).filter(isApproved);
// 닉네임: 랭킹과 화면에 보이는 이름. 없으면 실명.
const NICK_RE = /^[가-힣A-Za-z0-9_]{2,10}$/;
const disp = u => u.nick || u.name;
// 닉네임을 바꾸는 값. 가입할 때 정하는 것과 닉네임을 지워 실명으로 돌아가는 것은 무료.
const NICK_COST = 500000;
function nickError(nick, sid) {
  if (!NICK_RE.test(nick)) return '닉네임은 한글·영문·숫자 2~10자로 입력하세요.';
  const low = nick.toLowerCase();
  for (const x of Object.values(DB.users)) if (x.sid !== sid && ((x.nick || '').toLowerCase() === low || x.name === nick)) return '이미 다른 사람이 쓰는 닉네임(또는 이름)입니다.';
  return '';
}
// 친구 초대: 학생마다 초대 코드 하나. 그 링크로 가입한 친구가 승인되면 링크 주인이 보상을 받는다.
function invOf(u) { if (!u.inv) { u.inv = crypto.randomBytes(5).toString('hex'); store.saveUser(u); } return u.inv; }
const byInv = code => Object.values(DB.users).find(x => x.inv && x.inv === code && isApproved(x)) || null;
function newStats() { const g = {}; for (const k of GAMES) g[k] = { n: 0, w: 0, net: 0, wag: 0 }; return { rounds: 0, wins: 0, net: 0, wag: 0, manip: 0, md: 0, games: g }; }
function publicUser(u) {
  const ch = chatOf(u.sid);
  return { sid: u.sid, name: u.name, practice: !!u.practice, nick: u.nick || '', inv: invOf(u), invites: u.invites || 0, inviteReward: settings().inviteReward, ads: settings().ads !== false, nickCost: NICK_COST, att: u.practice ? null : attInfo(u), credit: creditInfo(u), garnish: settings().garnish, grade: u.grade, cls: u.cls, num: u.num, bal: u.bal, start: userStart(u), loan: loanSummary(u), lenders: lenderState(u), stats: u.stats, bkc: { bk: u.bkCount || 0, bust: u.bustCount || 0 }, hist: u.hist.slice(-300), chat: ch && ch.open ? { open: true, msgs: ch.msgs } : null };
}
function issueToken(payload) {
  const t = crypto.randomBytes(24).toString('base64url');
  tokens.set(sha(t), payload);
  if (payload.sid) { const u = DB.users[payload.sid]; u.sessions = (u.sessions || []).concat([sha(t)]).slice(-6); store.saveUser(u); }
  if (payload.admin) { DB.meta.adminSessions = (DB.meta.adminSessions || []).concat([sha(t) + ':' + (payload.aid || 'master')]).slice(-30); store.saveMeta('adminSessions', DB.meta.adminSessions); }
  return t;
}
function resolveToken(t) {
  if (typeof t !== 'string' || t.length > 100) return null;
  const h = sha(t);
  if (tokens.has(h)) { const p = tokens.get(h); if (p && p.admin && p.aid && !isAdminId(p.aid)) { tokens.delete(h); return null; } return p; }
  const as = (DB.meta.adminSessions || []).find(x => x === h || x.startsWith(h + ':')); if (as) { const aid = as.split(':')[1] || 'master'; if (!isAdminId(aid)) return null; const p = { admin: true, aid }; tokens.set(h, p); return p; }
  for (const u of Object.values(DB.users)) if ((u.sessions || []).includes(h)) { const p = { sid: u.sid }; tokens.set(h, p); return p; }
  return null;
}
/* ---------------- settings, loans, stable, chat ---------------- */
// 대출 단계: 1차 10,000P 시간당 20%, 2차 50,000P 40%, 3차 100,000P 60% (단리, 각각 6시간 사용). 3차 이후는 없음.
// 대출소 세 곳. 빌리는 금액은 같고(1차 1만, 2차 5만, 3차 이후 10만), 이자율만 다르다. 각 대출소는 따로 센다.
const LOAN_AMOUNTS = [10000, 50000, 100000];
const LENDERS = [
  { k: 'gold', name: '골드브릿지 캐피탈', rates: [0.10, 0.20, 0.30], min: 50, mult: 1 },
  { k: 'moon', name: '블랙문 크레딧', rates: [0.20, 0.40, 0.60], min: 25, mult: 3 },
  { k: 'red', name: '레드라인 대부', rates: [0.40, 0.60, 0.80], min: 1, mult: 5 }, // 신용 1점 이상 (파산 직후 0점이면 못 빌림)
  // 암흑 루트: 파산이 받아들여진 학생에게만 열린다. 여기 빚을 남기고 또 파산하면 모든 대출이 영구 금지된다. 시간당 90%, 신용 무관, 최대 500만P.
  { k: 'dark', name: '심연 캐피탈', rates: [0.90, 0.90, 0.90], min: 0, cap: 5000000, hidden: true },
];
// 관리자가 대출을 초기화해서 보관된 기록도 센다
const usedAll3 = u => ['gold', 'moon', 'red'].every(k => (u.loans || []).concat(u.loansArchived || []).some(l => lenderOf(l) === k));
// 파산이 받아들여진 학생에게는 모두 열린다
// 4번 창구(심연 캐피탈): 파산이 받아들여지면 열리고, 빚을 모두 갚으면 다시 닫힌다
const darkOpen = u => !!u.dark;
const credStuck = u => !u.dark && !u.loanBan && LENDERS.filter(L => !L.hidden).every(L => creditOf(u) < L.min);
// 심연 캐피탈의 연락: 접속해 있으면 바로, 아니면 다음 접속 때 한 번
function darkCall(u, ms) { if (!u.dark || u.darkSeen || !userConns(u.sid).length) return; u.darkSeen = Date.now(); store.saveUser(u); setTimeout(() => { for (const cc of userConns(u.sid)) send(cc, { t: 'darkopen' }); }, ms); }
const LENDER = Object.fromEntries(LENDERS.map(L => [L.k, L]));
const LOAN_TIERS = LOAN_AMOUNTS.map((amount, i) => ({ amount, rate: LENDERS[0].rates[i] }));
const LOAN_TERM = 6 * 3600 * 1000; // 갚을 기한 6시간
const lenderOf = l => l.lender || 'gold';
const loanCount = (u, k) => (u.loans || []).filter(l => !k || lenderOf(l) === k).length;
const lastLoanAt = (u, k) => { const l = (u.loans || []).filter(x => lenderOf(x) === (k || 'gold')).pop(); return l ? l.at : 0; };
// 다음 단계 대출까지 기다리는 시간 없음: 갚았거나 빚이 없으면 0P일 때 바로 다음 단계를 빌릴 수 있다.
const nextLoanAt = () => 0;
const activeLoans = u => Object.entries(u.loanBy || {}).filter(([, l]) => l).map(([k, l]) => Object.assign({ k }, l));
// 빚 = 원금 + 이자 − 자동 상환으로 이미 낸 돈
const debtOne = (l, now) => Math.max(0, Math.floor(l.principal * (1 + (l.rate || 0.2) * Math.max(0, ((now || Date.now()) - l.at) / 3600000))) - (l.paid || 0) - (l.adj || 0));
// 신용 점수 0~100 (처음 50). 제때 갚으면 오르고, 연체하거나 돌려막으면 내려간다.
const creditOf = u => typeof u.credit === 'number' ? u.credit : 50;
const gradeOf = s => s >= 75 ? 'A' : s >= 50 ? 'B' : s >= 25 ? 'C' : 'D';
// 대출 한도(대출소마다 따로): 신용 등급이 오르면 늘어난다. 기본(B) 100,000P.
const LIMITS = { A: 1000000, B: 500000, C: 300000, D: 100000 };
const LOAN_MIN = 1000;
const limitOf = u => LIMITS[gradeOf(creditOf(u))];
// 대출소별 한도: 이자가 비싼 곳일수록 더 많이 빌려준다 (등급 한도 × 1, 3, 5). 한도 안에서는 빚이 있어도 더 빌릴 수 있다.
const capOf = (u, L) => L.cap || limitOf(u) * (L.mult || 1);
// 대출 영구 금지 풀기: 창구마다 신용 100점(A등급)일 때 빌릴 수 있는 최대 금액을 내야 한다. 모든 창구에 내면 금지가 풀린다.
const banFee = L => L.cap || LIMITS.A * (L.mult || 1);
const borrowed = u => activeLoans(u).reduce((s, l) => s + l.principal, 0);
const creditInfo = u => ({ score: creditOf(u), grade: gradeOf(creditOf(u)), limit: limitOf(u), avail: limitOf(u), each: true, min: LOAN_MIN, limits: LIMITS });
// 갚아서 오르는 점수: 한도에 비해 얼마나 빌렸는지 × 얼마나 오래 빌렸는지(1시간이면 전부). 하루에 최대 15점.
// 100P를 빌리고 바로 갚는 식으로는 점수가 오르지 않는다.
function repayGain(u, ln, base) {
  const frac = Math.min(1, ln.principal / (ln.lim || limitOf(u))), held = Math.min(1, (Date.now() - ln.at) / 3600000);
  const day = (u.cgain || []).filter(x => Date.now() - x.t < 24 * 3600000);
  const g = Math.max(0, Math.min(Math.floor(base * frac * held), 15 - day.reduce((s, x) => s + x.d, 0)));
  if (g > 0) day.push({ t: Date.now(), d: g }); u.cgain = day; return g;
}
function addCredit(u, d, why) { const b = creditOf(u); u.credit = Math.max(0, Math.min(100, b + d)); if (u.credit !== b) logEv(u, 'admin', '신용 점수 ' + b + ' → ' + u.credit + ' (' + why + ')', 0); }
// A등급은 한도 1.5배
const limitMult = u => creditOf(u) >= 75 ? 1.5 : 1;
// 기한(6시간)을 넘긴 대출은 한 번씩 연체로 기록한다
function checkLate(u) { let ch = false; for (const [k, l] of Object.entries(u.loanBy || {})) if (l && !l.late && Date.now() - l.at > LOAN_TERM) { l.late = true; u.lateCount = (u.lateCount || 0) + 1; addCredit(u, -25, LENDER[k].name + ' 연체'); ch = true; notifyAdmins('대출 연체', disp(u) + ' (' + u.sid + ') · ' + LENDER[k].name + ' 빚 ' + debtOne(l).toLocaleString() + 'P가 기한 6시간을 넘겼습니다.', 'late-' + u.sid + '-' + k); } if (ch) store.saveUser(u); return ch; }
// 대출 하나를 닫는다 (직접 상환 또는 자동 상환으로 다 갚음)
function closeLoan(u, k, extraPaid) {
  const ln = u.loanBy[k]; const recs = (u.loans || []).filter(x => lenderOf(x) === k && x.at >= ln.at && !x.repaidAt && !x.forgivenAt);
  // 더 빌린 기록이 여러 개면 낸 돈을 나눠 적는다: 뒤의 것은 원금만, 이자는 첫 기록에
  const total = (ln.paid || 0) + (extraPaid || 0), rest = recs.slice(1).reduce((s, x) => s + x.principal, 0);
  recs.forEach((rec, i) => { rec.repaidAt = Date.now(); rec.paid = i ? rec.principal : Math.max(rec.principal, total - rest); });
  addCredit(u, repayGain(u, ln, ln.late ? 5 : 15), LENDER[k].name + (ln.late ? ' 연체 후 상환' : ' 기한 안에 상환')); u.loanBy[k] = null;
  if (u.dark && !u.loanBan && !activeLoans(u).length) { u.dark = null; u.darkSeen = null; logEv(u, 'admin', '빚을 모두 갚아 심연 캐피탈(4번 창구)이 닫힘', 0);
    setTimeout(() => { for (const cc of userConns(u.sid)) send(cc, { t: 'loanok', msg: '🕳️ 빚을 모두 갚았습니다. 심연 캐피탈(4번 창구)이 문을 닫았습니다. 다시 파산하면 열립니다.' }); }, 1500); }
}
// 자동 상환: 빚이 있으면 딴 돈(순이익)의 일부가 대출소로 빠져나간다. 연체된 곳, 이자가 높은 곳부터.
function garnish(u, profit) {
  const pct = settings().garnish; if (!(pct > 0) || !(profit > 0)) return null;
  let left = Math.floor(profit * pct / 100), took = 0; const names = [], closed = [];
  const order = activeLoans(u).sort((a, b) => (!!b.late - !!a.late) || b.rate - a.rate);
  for (const a of order) { if (left < 1) break; const ln = u.loanBy[a.k], d = debtOne(ln); const t = Math.min(left, d); if (t < 1) continue;
    ln.paid = (ln.paid || 0) + t; left -= t; took += t; names.push(LENDER[a.k].name); if (debtOne(ln) <= 0) { closeLoan(u, a.k, 0); closed.push(LENDER[a.k].name); } }
  if (!took) return null;
  u.bal -= took; logEv(u, 'repay', '자동 상환 (딴 돈의 ' + pct + '%) → ' + names.join(', '), -took);
  return { amount: took, pct, names, closed };
}
// per-lender state the student's loan tab draws from
function lenderState(u) {
  return LENDERS.filter(L => !L.hidden || darkOpen(u) || (u.loanBy || {})[L.k]).map(L => { const a = (u.loanBy || {})[L.k]; const cnt = loanCount(u, L.k);
    return { k: L.k, name: L.name, fixed: !!L.cap, ban: !!u.loanBan, banFee: banFee(L), banPaid: !!(u.banPaid || {})[L.k], banN: LENDERS.filter(x => (u.banPaid || {})[x.k]).length, banTot: LENDERS.length, rates: L.rates, count: cnt, nextAt: nextLoanAt(u, L.k), min: L.min, minGrade: gradeOf(L.min), locked: !!u.loanBan || creditOf(u) < L.min, mult: L.mult || 1, cap: capOf(u, L), avail: Math.max(0, capOf(u, L) - (a ? a.principal : 0)), rate: L.rates[Math.min(cnt, L.rates.length - 1)], active: a ? Object.assign({}, a, { debt: debtOne(a), expired: Date.now() - a.at > LOAN_TERM }) : null }; });
}
// one summary for screens that only need totals
function loanSummary(u) {
  const act = activeLoans(u); if (!act.length) return null;
  return { principal: act.reduce((s, l) => s + l.principal, 0), debt: act.reduce((s, l) => s + debtOne(l), 0), expired: act.some(l => Date.now() - l.at > LOAN_TERM), count: act.length,
    list: act.map(l => ({ k: l.k, name: LENDER[l.k].name, n: l.n, principal: l.principal, rate: l.rate, debt: debtOne(l), expired: Date.now() - l.at > LOAN_TERM })) };
}
const settings = () => Object.assign({ lottoPrice: 500000, lottoMax: 3, lottoTax: 40, lottoP4: 50000000, lottoP3: 5000000, lottoP2: 1000000, lottoOn: true, startBal: START, inviteReward: 1000, garnish: 30, inviteCredit: 5, ticker: true, daily: 1000, cashback: 10, dun: true, ads: true }, DB.meta.settings || {});
const userStart = u => u.start || START;
function debtOf(u, now) { return activeLoans(u).reduce((s, l) => s + debtOne(l, now), 0); }
const loanExpired = u => activeLoans(u).some(l => Date.now() - l.at > LOAN_TERM);
const worth = u => u.bal - debtOf(u);
const rate = u => (worth(u) - userStart(u)) / Math.max(1, userStart(u)) * 100;

// 말·달팽이 공용 전적: 이기면 다음 판 승률이 내려가고, 지면 올라간다
const HORSES = ['번개발굽', '흑진주', '바람돌이', '적토마', '은하수', '꼬마별'];
const SNAILS = ['느림보', '끈적이', '총알', '껍데기왕'];
function freshStable() {
  const w = HORSES.map(() => Math.pow(0.35 + Math.random(), 2.2)); const sum = w.reduce((a, b) => a + b, 0);
  const horse = HORSES.map((name, i) => ({ name, p: w[i] / sum, runs: 0, wins: 0 }));
  normalize(horse, 0.04, 0.6);
  return { horse, snail: SNAILS.map(name => ({ name, p: 0.25, runs: 0, wins: 0 })) };
}
function normalize(list, lo, hi) {
  for (let k = 0; k < 4; k++) {
    for (const h of list) h.p = Math.min(hi, Math.max(lo, h.p));
    const t = list.reduce((a, h) => a + h.p, 0); for (const h of list) h.p /= t;
  }
}
function updateStable(kind, winner) {
  const list = DB.meta.stable && DB.meta.stable[kind]; if (!list || !(winner >= 0 && winner < list.length)) return;
  const w = list[winner]; const freed = w.p * 0.2; w.p -= freed;
  for (let i = 0; i < list.length; i++) { list[i].runs++; if (i !== winner) list[i].p += freed / (list.length - 1); }
  w.wins++;
  normalize(list, kind === 'horse' ? 0.04 : 0.08, 0.6);
  store.saveMeta('stable', DB.meta.stable);
  const out = JSON.stringify({ t: 'stable', stable: DB.meta.stable }); for (const c of conns) if (c.ws.readyState === 1) c.ws.send(out);
}

// 관리자 1:1 메시지
// 삭제된 학생의 대화는 빈 값(null)으로 남을 수 있다. 메시지 목록이 있는 것만 대화로 본다.
const chatOf = sid => { const ch = DB.meta['chat:' + sid]; return ch && Array.isArray(ch.msgs) ? ch : null; };
function saveChat(sid, ch) { DB.meta['chat:' + sid] = ch; store.saveMeta('chat:' + sid, ch); }
function chatsForAdmin() {
  const out = {};
  for (const k of Object.keys(DB.meta)) if (k.startsWith('chat:')) { const sid = k.slice(5); const u = DB.users[sid], ch = chatOf(sid); if (u && ch) out[sid] = Object.assign({ name: u.name, cls: u.cls, num: u.num, grade: u.grade }, ch); }
  return out;
}
function pushChat(sid) {
  const ch = chatOf(sid);
  for (const c of userConns(sid)) send(c, { t: 'chat', chat: ch ? { open: ch.open, msgs: ch.msgs } : null });
  const m = { t: 'chats', chats: chatsForAdmin() }; for (const c of admins()) send(c, m);
}

/* ---------------- sockets ---------------- */
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
const conns = new Set();
let seq = 0;
const send = (c, m) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };
const userConns = sid => [...conns].filter(c => c.sid === sid);
const admins = () => [...conns].filter(c => c.admin);
// manager 권한: master 가 manager 계정마다 켜고 끈다 (DB.meta.mgrPerm)
const PERM_GROUPS = {
  rig: { label: '게임 확률 조작', ops: [], def: true },
  approve: { label: '가입 승인', ops: ['approve', 'approveall'], def: true },
  chat: { label: '1:1 메시지 · 건의함 (답글 · 상태)', ops: ['chat', 'chatclose', 'chatseen', 'mailread', 'mailreadall', 'maildel', 'mailreply', 'mailst'], def: true },
  roomwin: { label: '함께 경주 승자 지정', ops: ['roomwin'], def: true },
  money: { label: '포인트 지급 · 회수', ops: ['add', 'sub', 'set', 'giveall'], def: false },
  loan: { label: '대출 탕감 · 초기화 · 파산 처리', ops: ['forgive', 'loanreset', 'bkok', 'bkno'], def: false },
  notice: { label: '공지 보내기 (전체 · 개인)', ops: ['notice', 'noticedel'], def: false },
  settings: { label: '운영 설정 (포인트 · 배너 · 독촉 등)', ops: ['settings', 'stablereset'], def: false },
  accounts: { label: '계정 관리 (이름 · 비밀번호 · 삭제)', ops: ['rename', 'pw', 'del', 'delall'], def: false },
};
const ALWAYS_OK = ['userlog', 'userlogclose', 'pushsub', 'pushunsub', 'pushtest', 'adminpw'];
function permsOf(aid) { if (adminRole(aid) === 'master') { const p = {}; for (const k in PERM_GROUPS) p[k] = true; return p; } const saved = (DB.meta.mgrPerm || {})[aid] || {}; const p = {}; for (const k in PERM_GROUPS) p[k] = k in saved ? !!saved[k] : PERM_GROUPS[k].def; return p; }
function permFor(op) { for (const k in PERM_GROUPS) if (PERM_GROUPS[k].ops.includes(op)) return k; return null; }
const permList = () => Object.entries(PERM_GROUPS).map(([k, g]) => ({ k, label: g.label }));
// manager 자리(manager1·manager2)에 등록된 사람 (학번 · 실명)
const mgrInfo = () => DB.meta.mgrInfo || {};
const mgrNames = () => { const o = {}; for (const aid of mgrList()) { const x = mgrInfo()[aid]; o[aid] = x ? { sid: x.sid, name: x.name, at: x.at } : null; } return o; };
const mgrReqs = () => DB.meta.mgrReqs || [];
const mgrReqsPub = () => mgrReqs().slice(-20).reverse().map(r => ({ id: r.id, sid: r.sid, name: r.name, at: r.at, st: r.st, slot: r.slot, dt: r.dt, stu: !!DB.users[r.sid] }));
// manager 자리에 사람을 넣는다: 비밀번호(신청자가 정한 것)·이름 저장, 예전 사람 내보내기
function assignSlot(slot, r, keepConn) {
  DB.meta.adminPws = Object.assign({}, DB.meta.adminPws || {}, { [slot]: { salt: r.salt, hash: r.hash, at: Date.now() } }); store.saveMeta('adminPws', DB.meta.adminPws);
  DB.meta.adminSessions = (DB.meta.adminSessions || []).filter(x => x.split(':')[1] !== slot); store.saveMeta('adminSessions', DB.meta.adminSessions);
  DB.meta.mgrInfo = Object.assign({}, mgrInfo(), { [slot]: { sid: r.sid, name: r.name, at: Date.now() } }); store.saveMeta('mgrInfo', DB.meta.mgrInfo);
  for (const x of mgrReqs()) if (x !== r && x.st === 'ok' && x.slot === slot) x.st = 'gone';
  store.saveMeta('mgrReqs', DB.meta.mgrReqs);
  for (const o of admins()) if (o.aid === slot && o !== keepConn) { send(o, { t: 'admack', ok: false, msg: slot + ' 자리에 새 사람이 등록되어 로그아웃됩니다.' }); setTimeout(() => { try { o.ws.close(4001); } catch (e) {} }, 200); }
}
// manager 임명 링크: master 가 만들고, 한 번만 쓰이며 24시간 뒤 끝난다
const MLINK_MS = 24 * 3600 * 1000;
const mgrLinks = () => (DB.meta.mgrLinks || []).filter(l => !l.used && l.exp > Date.now());
const findLink = tok => { const h = sha(String(tok || '')); return mgrLinks().find(l => l.h === h); };
const mgrLinksPub = () => mgrLinks().map(l => ({ id: l.id, slot: l.slot, at: l.at, exp: l.exp }));
// 송금 기록
const xferLog = () => DB.meta.xferLog || [];
function pwAtAll() { const o = {}; for (const aid of mgrList()) { const a = (DB.meta.adminPws || {})[aid]; o[aid] = a && a.at ? a.at : 0; } return o; }
function pushPerms() { const all = {}; for (const aid of mgrList()) all[aid] = permsOf(aid);
  for (const c of admins()) { send(c, { t: 'whoami', aid: c.aid, role: c.role, perms: permsOf(c.aid || 'master'), groups: permList(), all: c.role === 'master' ? all : undefined, pwAt: c.role === 'master' ? pwAtAll() : undefined, names: mgrNames(), mreqs: c.role === 'master' ? mgrReqsPub() : undefined, mlinks: c.role === 'master' ? mgrLinksPub() : undefined }); } }
function adminsOnline() { const by = {}; for (const c of admins()) { const k = c.aid || 'master'; if (!by[k]) by[k] = { aid: k, role: adminRole(k), name: (mgrInfo()[k] || {}).name || '', n: 0, since: c.since || Date.now() }; by[k].n++; by[k].since = Math.min(by[k].since, c.since || Date.now()); } return Object.values(by).sort((a, b) => (a.role === 'master' ? -1 : 1) - (b.role === 'master' ? -1 : 1) || a.aid.localeCompare(b.aid)); }
function pushAdminsOnline() { const m = { t: 'admins', list: adminsOnline() }; for (const c of admins()) send(c, m); }
// manager 가 무언가 바꾸면 master 에게 알린다 (콘솔 기록 + 알리미 푸시). manager 화면에는 아무 표시도 하지 않는다.
const admLog = () => (DB.meta.admLog = Array.isArray(DB.meta.admLog) ? DB.meta.admLog : []);
const reportQ = {};
function reportToMaster(c, text) {
  if (!c || !c.admin || c.role === 'master') return;
  const e = { at: Date.now(), aid: c.aid, text: String(text).slice(0, 300) };
  DB.meta.admLog = admLog().concat([e]).slice(-200); store.saveMeta('admLog', DB.meta.admLog);
  for (const o of admins()) if (o.role === 'master') send(o, { t: 'admlog', e });
  const q = reportQ[c.aid] || (reportQ[c.aid] = { items: [], timer: null });
  if (!q.items.includes(e.text)) q.items.push(e.text);
  if (!q.timer) q.timer = setTimeout(() => { const items = q.items.splice(0); q.timer = null; notifyMaster(c.aid + ' 계정이 설정을 바꿨습니다', items.slice(0, 6).join(' · ') + (items.length > 6 ? ' 외 ' + (items.length - 6) + '건' : '')); }, 15000);
}
const RIG_LABEL = { global: '전체 확률', games: '게임별 확률', players: '학생별 확률', lure: '처음 몇 판 따게 하기(미끼)', nearMiss: '아깝게 지기', reveal: '조작 표시', balr: '보유 포인트 조건 규칙', sched: '예약 조작', paused: '게임 멈춤', odds: '게임 확률표', crashCap: '그래프 최대 배수', rel: '확률 기준' };
const GAME_KO = { coin: '동전', rps: '가위바위보', horse: '경마', snail: '달팽이', oddeven: '홀짝', baccarat: '바카라', slot: '슬롯', crash: '그래프', blackjack: '블랙잭', roulette: '룰렛' };
function rigDiff(a, b) {
  a = a || {}; b = b || {}; const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'v' || JSON.stringify(a[k]) === JSON.stringify(b[k])) continue;
    let t = RIG_LABEL[k] || k;
    if ((k === 'games' || k === 'players') && a[k] && b[k] && typeof a[k] === 'object') {
      const sub = [...new Set([...Object.keys(a[k]), ...Object.keys(b[k] || {})])].filter(x => JSON.stringify(a[k][x]) !== JSON.stringify((b[k] || {})[x]));
      const names = sub.map(x => k === 'games' ? (GAME_KO[x] || x) : (DB.users[x] ? DB.users[x].name : x));
      if (names.length) t += '(' + names.slice(0, 4).join(', ') + (names.length > 4 ? ' 외' : '') + ')';
    }
    out.push(t);
  }
  return out;
}
// 확률 조정 기록: master 를 포함해 누가 언제 무엇을 얼마에서 얼마로 바꿨는지 남긴다 (master 콘솔에서만 보임)
const rigLog = () => (DB.meta.rigLog = Array.isArray(DB.meta.rigLog) ? DB.meta.rigLog : []);
const RIG_ODDS_KO = { coin: '동전 적중', rpsWin: '가위바위보 승', rpsDraw: '가위바위보 무', oddeven: '홀짝 적중' };
const rPct = v => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
const rProb = v => typeof v === 'number' ? Math.round(v * 1000) / 10 + '%' : '기본';
const rOn = v => v ? '켜짐' : '꺼짐';
const rGame = g => g === 'all' ? '모든 게임' : (GAME_KO[g] || g);
const rWho = sid => DB.users[sid] ? DB.users[sid].name + '(' + sid + ')' : sid;
function rigFlat(cfg) {
  cfg = cfg || {}; const o = {};
  const put = (k, label, v) => { o[k] = { label, v }; };
  put('global', '게임 전체 승률', rPct(+cfg.global || 0));
  for (const g of GAMES) put('games.' + g, '게임별 승률 · ' + GAME_KO[g], rPct(+((cfg.games || {})[g]) || 0));
  for (const sid of Object.keys(cfg.players || {})) put('players.' + sid, '학생별 승률 · ' + rWho(sid), rPct(+((cfg.players[sid] || {}).bias) || 0));
  for (const k of Object.keys(RIG_ODDS_KO)) put('odds.' + k, '기본 확률 · ' + RIG_ODDS_KO[k], rProb((cfg.odds || {})[k]));
  for (const k of Object.keys(cfg.roul || {})) put('roul.' + k, '룰렛 확률 · ' + k, rProb(cfg.roul[k]));
  const nmv = g => cfg.nearMiss && typeof cfg.nearMiss === 'object' ? !!cfg.nearMiss[g] : (g === 'slot' && !!cfg.nearMiss);
  for (const g of GAMES) put('nm.' + g, '아깝게 지기 · ' + GAME_KO[g], rOn(nmv(g)));
  put('nmP', '아깝게 지기 확률', cfg.nmP != null && cfg.nmP !== '' && isFinite(+cfg.nmP) ? +cfg.nmP + '%' : '기본');
  put('crashCap', '그래프 최대 배수', +cfg.crashCap >= 1.01 ? cfg.crashCap + 'x' : '제한 없음');
  put('crashMin', '그래프 최소 캐시아웃', +cfg.crashMin >= 1 ? cfg.crashMin + 'x' : '기본');
  const lure = cfg.lure || {}; put('lure', '처음 몇 판 따게 하기', lure.on ? '처음 ' + (+lure.rounds || 0) + '판 ' + rPct(+lure.boost || 0) : '꺼짐');
  put('sched', '판수 따라 바뀌는 확률', (cfg.sched || []).length ? cfg.sched.map(r => rGame(r.g) + ' 처음 ' + r.n + '판 ' + r.a + '% → 이후 ' + r.b + '%').join(', ') : '없음');
  put('balr', '포인트 따라 바뀌는 확률', (cfg.balr || []).length ? cfg.balr.map(r => rGame(r.g) + ' ' + r.x + (r.op === 'lt' ? '점 미만 ' : '점 이상 ') + r.v + '%').join(', ') : '없음');
  const pz = cfg.paused || {}; put('paused', '게임 멈춤', pz.all ? '전체 멈춤' : (Object.keys(pz.games || {}).filter(g => pz.games[g]).map(g => GAME_KO[g] || g).join(', ') || '없음'));
  for (const k of Object.keys(cfg.bj || {})) put('bj.' + k, '블랙잭·바카라 · ' + k, String(cfg.bj[k]));
  put('reveal', '조작 표시', rOn(cfg.reveal));
  put('rel', '확률 기준', cfg.rel === false ? '절대값' : '기본값에 더하기');
  return o;
}
function rigChanges(a, b) {
  const A = rigFlat(a), B = rigFlat(b), out = [];
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const f = A[k] ? A[k].v : '-', t = B[k] ? B[k].v : '-';
    if (f !== t) out.push({ k, label: (B[k] || A[k]).label, f, t });
  }
  return out;
}
// 예전에 남은 master 조작 기록 지우기 (조작 기록의 master 줄, 로또 추첨의 조작 표시)
function purgeMasterTraces() {
  const L = rigLog(), keep = L.filter(e => (e.aid || 'master') !== 'master');
  if (keep.length !== L.length) { DB.meta.rigLog = keep; store.saveMeta('rigLog', keep); console.log('[purge] rigLog master', L.length - keep.length); }
  const D = lottoDraws(); let n = 0; for (const k of Object.keys(D)) if (D[k].rigged) { delete D[k].rigged; n++; }
  if (n) { store.saveMeta('lottoDraws', D); console.log('[purge] lotto rigged', n); }
  // 예전 판 기록의 '조작됨' 표시: 누가 했는지 알 수 없어 한 번 모두 지운다
  if (!DB.meta.manipPurged) { let n3 = 0; for (const u of Object.values(DB.users)) { let ch = false; for (const h of (u.hist || [])) if (h.m) { delete h.m; delete h.d; ch = true; n3++; } if (u.stats && (u.stats.manip || u.stats.md)) { u.stats.manip = 0; u.stats.md = 0; ch = true; } if (ch) store.saveUser(u); } DB.meta.manipPurged = Date.now(); store.saveMeta('manipPurged', DB.meta.manipPurged); console.log('[purge] manip rounds', n3); }
  // 같은 회차를 여러 번 뽑던 버그로 쌓인 '로또 추첨' 알림은 회차마다 처음 것만 남긴다
  { const seen = new Set(), N0 = notifLog(), N1 = N0.filter(e => { if (e.title !== '로또 추첨') return true; const id = (e.body || '').split(' ')[0]; if (seen.has(id)) return false; seen.add(id); return true; }); if (N1.length !== N0.length) { DB.meta.notifLog = N1; store.saveMeta('notifLog', N1); console.log('[purge] dup lotto notif', N0.length - N1.length); } }
  const N = notifLog(); let k2 = 0; for (const e of N) if (/ \[조작: [^\]]*\]/.test(e.body || '')) { e.body = e.body.replace(/ \[조작: [^\]]*\]/g, ''); k2++; }
  if (k2) { store.saveMeta('notifLog', N); console.log('[purge] notif', k2); }
}
function pushRigLog() { const m = { t: 'riglog', list: rigLog().slice(-150) }; for (const o of admins()) if (o.role === 'master') send(o, m); }
// 슬라이더를 끄는 동안 여러 번 저장되므로, 같은 사람이 30초 안에 또 바꾸면 한 줄로 합친다 (처음 값 → 마지막 값)
function addRigLog(c, items) {
  if (!items.length) return;
  if (!c || c.role === 'master' || (c.aid || 'master') === 'master') return; // master 가 조작한 것은 기록하지 않는다
  const aid = (c && c.aid) || 'master', L = rigLog(), last = L[L.length - 1], now = Date.now();
  if (last && last.aid === aid && last.kind === 'cfg' && items[0].k && now - last.at < 30000) {
    for (const it of items) { const p = last.items.find(x => x.k === it.k); if (p) p.t = it.t; else last.items.push(it); }
    last.items = last.items.filter(x => x.f !== x.t); last.at = now;
    if (!last.items.length) L.pop();
  } else L.push({ at: now, aid, kind: items[0].k ? 'cfg' : 'cmd', items });
  DB.meta.rigLog = L.slice(-400); store.saveMeta('rigLog', DB.meta.rigLog); pushRigLog();
}
const authed = () => [...conns].filter(c => c.admin || c.sid);

function pushBal(sid, extra) {
  const u = DB.users[sid]; if (!u) return;
  for (const c of userConns(sid)) send(c, Object.assign({ t: 'bal', bal: u.bal, stats: u.stats, bkc: { bk: u.bkCount || 0, bust: u.bustCount || 0 }, loan: loanSummary(u), lenders: lenderState(u), credit: creditInfo(u) }, extra || {}));
}

// 관리자가 한 일(지급·회수·대출 초기화)을 학생에게 알린다. 접속해 있지 않으면 모아 두었다가 다음에 들어올 때 보여 준다.
function adminPush(u, extra) {
  if (userConns(u.sid).length) return pushBal(u.sid, extra);
  u.inbox = (u.inbox || []).concat([extra]).slice(-5);
}
/* ---------- 파산 신청 ---------- */
const bkList = () => (DB.meta.bk = Array.isArray(DB.meta.bk) ? DB.meta.bk : []);
const bkMine = sid => { const l = bkList().filter(b => b.sid === sid); return l.length ? l[l.length - 1] : null; };
function bkView(b) { const u = DB.users[b.sid]; return Object.assign({}, b, { name: u ? u.name : b.name, grade: u ? u.grade : 0, cls: u ? u.cls : 0, num: u ? u.num : 0, nowDebt: u ? debtOf(u) : 0, nowBal: u ? u.bal : 0 }); }
const bkMsg = () => ({ t: 'bk', list: bkList().slice(-60).reverse().map(bkView) });
// 파산 신청 결정 (관리자 또는 5분 뒤 자동)
const BK_AUTO = +process.env.BK_AUTO_MS || 5 * 60 * 1000;
function bkDecide(b, bu, ok, by) {
  b.st = ok ? 'ok' : 'no'; b.doneAt = Date.now(); b.by = by; if (by === 'auto') b.auto = true;
  if (b.st === 'ok') {
    const act = activeLoans(bu), lost = bu.bal, debt = debtOf(bu), hadDark = act.some(a => a.k === 'dark');
    for (const l of bu.loans || []) if (!l.repaidAt && !l.forgivenAt && act.some(a => a.at === l.at)) l.forgivenAt = Date.now();
    bu.loanBy = {}; bu.loan = null; bu.bal = 0; bu.credit = 0; bu.bkCount = (bu.bkCount || 0) + 1;
    b.lost = lost; b.cleared = debt;
    if (hadDark) { bu.loanBan = Date.now(); logEv(bu, 'admin', '심연 캐피탈 빚을 남기고 파산: 모든 대출 영구 금지', 0); notifyAdmins('대출 영구 금지', disp(bu) + ' (' + bu.sid + ') 이(가) 심연 캐피탈 빚을 남기고 파산해서 이제 어떤 대출소도 이용할 수 없습니다.', 'ban-' + bu.sid); }
    const darkNew = !bu.dark && !hadDark; if (darkNew) { bu.dark = Date.now(); logEv(bu, 'admin', '암흑 루트 열림: 심연 캐피탈 이용 가능', 0); notifyAdmins('암흑 루트 열림', disp(bu) + ' (' + bu.sid + ') 이(가) 파산해서 심연 캐피탈(시간당 90%)이 열렸습니다.', 'dark-' + bu.sid); darkCall(bu, 4500); }
    logEv(bu, 'admin', (by === 'auto' ? '파산 자동 수락 (5분 경과): 빚 ' : '파산 결정: 빚 ') + debt.toLocaleString() + 'P 없앰, 보유 포인트 압류, 신용 0점', -lost);
    adminPush(bu, { by: 'admin', loanMsg: (by === 'auto' ? '관리자가 5분 안에 결정하지 않아 파산 신청이 자동으로 받아들여졌습니다. 빚 ' : '파산 신청이 받아들여졌습니다. 빚 ') + debt.toLocaleString() + 'P가 없어졌지만, 남은 ' + lost.toLocaleString() + 'P는 압류되고 신용 점수는 0점이 되었습니다.' + (hadDark ? ' 심연 캐피탈 빚까지 떼먹어서 이제 어떤 대출소도 돈을 빌려주지 않습니다. 친구 초대와 출석 보너스로만 다시 시작할 수 있습니다.' : '') });
  } else {
    logEv(bu, 'admin', '파산 신청 거절', 0);
    adminPush(bu, { by: 'admin', loanMsg: '파산 신청이 거절되었습니다. 빚은 그대로 남아 있습니다.' });
  }
  store.saveMeta('bk', DB.meta.bk); store.saveUser(bu); pushBk(bu.sid); scheduleUsers(); scheduleRank();
}
// 5분 동안 아무 관리자도 결정하지 않으면 자동으로 받아들인다 (게임 중이면 판이 끝날 때까지 기다림)
setInterval(() => { for (const b of bkList()) if (b.st === 'wait' && Date.now() - b.at >= BK_AUTO) { const bu = DB.users[b.sid]; if (!bu) { b.st = 'no'; b.doneAt = Date.now(); store.saveMeta('bk', DB.meta.bk); pushBk(); continue; } if (bu.pending) continue; bkDecide(b, bu, true, 'auto'); notifyAdmins('파산 자동 수락', disp(bu) + ' (' + bu.sid + ') 의 파산 신청을 5분 동안 아무도 결정하지 않아 자동으로 받아들였습니다.', 'bk-' + b.id); } }, 5000);
function pushBk(sid) { const m = bkMsg(); for (const c of admins()) send(c, m); if (sid) { const mine = bkMine(sid); for (const c of userConns(sid)) send(c, { t: 'bkme', mine }); } }

/* ---------- 관리자 알리미: 웹 푸시 ---------- */
let webpush = null; try { webpush = require('web-push'); } catch (e) { console.error('[push] web-push 없음'); }
function vapid() {
  if (!webpush) return null;
  if (!DB.meta.vapid) { DB.meta.vapid = webpush.generateVAPIDKeys(); store.saveMeta('vapid', DB.meta.vapid); }
  return DB.meta.vapid;
}
function notifyMaster(title, body) { notifyAdmins(title, body, 'admchg', x => !x.aid || x.aid === 'master'); }
// 알림 기록: 알리미에 보이는 모든 알림을 남긴다 (master 전용 알림은 master 에게만 보인다)
const NKIND = t => { const p = String(t || '').split('-')[0]; return { req: 'req', bk: 'bk', late: 'late', admchg: 'admchg', dbexp: 'sys', test: 'sys', mail: 'mail', chat: 'mail', loan: 'loan' }[p] || 'sys'; };
const notifLog = () => DB.meta.notifLog || [];
const canSeeN = (c, e) => !e.mo || c.role === 'master';
function logNotif(title, body, tag, masterOnly) {
  const e = { id: 'e' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), at: Date.now(), k: NKIND(tag), title: String(title).slice(0, 80), body: String(body || '').slice(0, 400), mo: masterOnly ? 1 : undefined };
  DB.meta.notifLog = notifLog().concat([e]).slice(-300); store.saveMeta('notifLog', DB.meta.notifLog);
  for (const c of admins()) if (canSeeN(c, e)) send(c, { t: 'nlog', e });
}
function notifyAdmins(title, body, tag, only) {
  logNotif(title, body, tag, tag === 'admchg');
  const v = vapid(); const subs = (DB.meta.pushSubs || []).filter(x => !only || only(x)); if (!v || !subs.length) return;
  webpush.setVapidDetails('https://house-edge-casino.onrender.com', v.publicKey, v.privateKey);
  const data = JSON.stringify({ title, body, tag: tag || 'he', url: '/notify' });
  for (const sub of subs.slice()) webpush.sendNotification(sub, data, { TTL: 3600 }).catch(e => {
    if (e.statusCode === 404 || e.statusCode === 410) { DB.meta.pushSubs = (DB.meta.pushSubs || []).filter(x => x.endpoint !== sub.endpoint); store.saveMeta('pushSubs', DB.meta.pushSubs); }
    else console.error('[push]', e.statusCode || '', e.message);
  });
}

/* ---------- DB 백업 · 복원 · 만료 알림 ---------- */
// 백업에 넣지 않는 것: 관리자 로그인 기록·비밀번호, 알림 키·기기. 복원해도 지금 서버의 값을 그대로 둔다.
const KEEP_META = ['adminSessions', 'adminPw', 'adminPws', 'vapid', 'pushSubs', 'lastBackup', 'expWarned', 'notifLog', 'mgrReqs', 'mgrLinks', 'beta'];
const DB_EXPIRES = process.env.DB_EXPIRES || '2027-01-15';
function daysLeft() { const t = Date.parse(DB_EXPIRES + 'T00:00:00+09:00'); return isNaN(t) ? null : Math.ceil((t - Date.now()) / 86400000); }
function dbInfo() { return { t: 'dbinfo', kind: store.kind, expires: store.kind === 'postgres' ? DB_EXPIRES : '', left: store.kind === 'postgres' ? daysLeft() : null, lastBackup: DB.meta.lastBackup || 0, users: Object.keys(DB.users).length }; }
function pushDbInfo() { const m = dbInfo(); for (const c of admins()) send(c, m); }
function makeBackup() {
  const meta = {}; for (const [k, v] of Object.entries(DB.meta)) if (!KEEP_META.includes(k) && v != null) meta[k] = v;
  return { app: 'house-edge', v: 1, at: Date.now(), users: DB.users, mail: DB.mail, meta };
}
function restoreBackup(b) {
  if (!b || b.app !== 'house-edge' || typeof b.users !== 'object' || typeof b.mail !== 'object' || typeof b.meta !== 'object' || !b.users || !b.mail || !b.meta) throw new Error('하우스 엣지 백업 파일이 아닙니다.');
  for (const u of Object.values(b.users)) if (!u || typeof u.sid !== 'string') throw new Error('백업 파일의 학생 정보가 망가져 있습니다.');
  for (const sid of Object.keys(DB.users)) if (!b.users[sid]) store.deleteUser(sid);
  for (const id of Object.keys(DB.mail)) if (!b.mail[id]) store.deleteMail(id);
  for (const k of Object.keys(DB.meta)) if (!KEEP_META.includes(k) && !(k in b.meta)) store.saveMeta(k, null);
  const keep = {}; for (const k of KEEP_META) if (DB.meta[k] != null) keep[k] = DB.meta[k];
  DB.users = {}; for (const u of Object.values(b.users)) DB.users[u.sid] = u;
  DB.mail = Object.assign({}, b.mail);
  DB.meta = {}; for (const [k, v] of Object.entries(b.meta)) if (!KEEP_META.includes(k) && v != null) DB.meta[k] = v;
  Object.assign(DB.meta, keep);
  normalizeDB();
  for (const u of Object.values(DB.users)) store.saveUser(u);
  for (const mm of Object.values(DB.mail)) store.saveMail(mm);
  for (const [k, v] of Object.entries(DB.meta)) if (!KEEP_META.includes(k)) store.saveMeta(k, v);
  for (const [h, p] of tokens) if (p.sid) tokens.delete(h);
  for (const o of conns) if (o.sid) { send(o, { t: 'kicked' }); o.sid = null; }
  for (const o of conns) send(o, { t: 'stable', stable: DB.meta.stable });
  for (const c of admins()) { send(c, usersMsg()); send(c, { t: 'mail', list: mailList() }); send(c, { t: 'chats', chats: chatsForAdmin() }); send(c, { t: 'settings', settings: settings() }); send(c, noticesMsg()); send(c, bkMsg()); }
  scheduleUsers(); scheduleRank(); pushDbInfo();
  return Object.keys(DB.users).length;
}
function backupRoute(req, res, url) {
  const out = (code, obj, extra) => { res.writeHead(code, Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }, extra || {})); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
  if (req.method !== 'POST') return out(405, { ok: false, msg: 'POST 만 됩니다.' });
  const p = resolveToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!p || !p.admin) return out(403, { ok: false, msg: '관리자만 쓸 수 있습니다.' });
  if (adminRole(p.aid) !== 'master') return out(403, { ok: false, msg: 'master 계정만 백업·복원할 수 있습니다.' });
  if (url === '/api/backup') {
    const body = JSON.stringify(makeBackup());
    DB.meta.lastBackup = Date.now(); store.saveMeta('lastBackup', DB.meta.lastBackup); pushDbInfo();
    const d = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
    return out(200, body, { 'content-disposition': 'attachment; filename="house-edge-backup-' + d + '.json"' });
  }
  const chunks = []; let size = 0, dead = false;
  req.on('data', ch => { if (dead) return; size += ch.length; if (size > 30 * 1024 * 1024) { dead = true; out(413, { ok: false, msg: '파일이 너무 큽니다 (30MB 이하).' }); req.destroy(); return; } chunks.push(ch); });
  req.on('end', () => {
    if (dead) return;
    let b; try { b = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { return out(400, { ok: false, msg: 'JSON 파일을 읽지 못했습니다.' }); }
    try { const n = restoreBackup(b); console.log('[backup] 복원 완료, 학생', n); out(200, { ok: true, msg: '복원했습니다. 학생 ' + n + '명의 데이터가 돌아왔습니다.' }); }
    catch (e) { out(400, { ok: false, msg: e.message }); }
  });
}
function checkExpiry() {
  if (store.kind !== 'postgres') return;
  const left = daysLeft(); if (left == null || left > 7) return;
  const step = left <= 1 ? 1 : left <= 3 ? 3 : 7, key = DB_EXPIRES + ':' + step;
  const warned = DB.meta.expWarned || []; if (warned.includes(key)) return;
  DB.meta.expWarned = warned.concat([key]).slice(-10); store.saveMeta('expWarned', DB.meta.expWarned);
  notifyAdmins('DB 만료 ' + (left <= 0 ? '오늘' : 'D-' + left), '무료 DB가 ' + DB_EXPIRES + '에 만료됩니다. 관리자 콘솔 → 데이터 백업에서 백업 파일을 받아 두세요.', 'dbexp');
}

/* ---------- 도박 사이트 수법: 가짜 당첨 소식 · 출석 보너스 · 손실 캐시백 · 독촉 ---------- */
const SUR = '김이박최정강조윤장임한오서신권황안송류홍전고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경사부황보'.split('');
const GIV = '민서준우현지수영호진성은하윤재도연유경태희동아주혜승원채규건시나정소';
const pick = a => a[Math.floor(Math.random() * a.length)];
const maskName = n => { n = String(n || '?'); return n.length <= 1 ? n + '*' : n[0] + '*' + (n.length > 2 ? n[n.length - 1] : ''); };
function tickerSend(e) { const m = { t: 'tick', e }; for (const c of conns) if (c.sid) send(c, m); }
function fakeWin() {
  const r = Math.random(), g = pick(['slot', 'slot', 'roulette', 'crash', 'crash', 'baccarat', 'horse', 'blackjack', 'snail']);
  const amt = Math.round((r < 0.6 ? 30000 + Math.random() * 150000 : r < 0.92 ? 200000 + Math.random() * 800000 : 1500000 + Math.random() * 6000000) / 100) * 100;
  return { n: '익명', g, amt, fake: true };
}
(function tickLoop() { setTimeout(() => { try { if (settings().ticker && [...conns].some(c => c.sid)) tickerSend(fakeWin()); } catch (e) {} tickLoop(); }, 7000 + Math.random() * 11000); })();

// 출석 보너스(연속 출석일수만큼 커짐, 7일까지) + 전날 잃은 돈의 일부를 돌려주는 캐시백. 매일 처음 접속할 때 한 번.
const kday = t => new Date(t + 9 * 3600000).toISOString().slice(0, 10);
// 출석 달력: 날짜별 기록 (예전 기록은 활동 로그의 '출석 보너스'에서 되살림)
function attList(u) {
  if (!Array.isArray(u.att)) { const m = new Map();
    for (const e of u.events || []) if (/^출석 보너스/.test(e.x || '')) m.set(kday(e.t), { d: kday(e.t), b: e.d || 0 });
    if (u.lastDaily && !m.has(u.lastDaily)) m.set(u.lastDaily, { d: u.lastDaily, b: 0 });
    u.att = [...m.values()].sort((a, b) => a.d < b.d ? -1 : 1).slice(-400); }
  return u.att;
}
function attInfo(u) { const st = settings(); return { list: attList(u), streak: u.streak || 0, last: u.lastDaily || null, days: u.days || 0, base: st.daily, today: kday(Date.now()), tot: u.bonusTot || 0 }; }
function dailyCheck(u) {
  if (!u || u.practice || !isApproved(u)) return;
  const st = settings(), today = kday(Date.now()); if (u.lastDaily === today) return;
  const yest = kday(Date.now() - 86400000), streak = u.lastDaily === yest ? Math.min(30, (u.streak || 0) + 1) : 1;
  attList(u); const prev = u.lastDaily; u.lastDaily = today; u.streak = streak; u.days = (u.days || 0) + 1;
  const bonus = st.daily > 0 ? Math.round(st.daily * (1 + 0.5 * (Math.min(streak, 7) - 1))) : 0;
  // 캐시백: 마지막 출석한 날 이후 어제까지 게임에서 잃은 돈
  let loss = 0, cash = 0;
  if (st.cashback > 0 && prev) { const from = Date.parse(prev + 'T00:00:00+09:00'), to = Date.parse(today + 'T00:00:00+09:00');
    const net = (u.hist || []).filter(h => h.t >= from && h.t < to).reduce((s, h) => s + h.p - h.b, 0); loss = Math.max(0, -net); cash = Math.floor(loss * st.cashback / 100); }
  if (bonus) { u.bal += bonus; u.bonusTot = (u.bonusTot || 0) + bonus; logEv(u, 'give', '출석 보너스 (' + streak + '일 연속)', bonus); }
  if (cash) { u.bal += cash; u.cashTot = (u.cashTot || 0) + cash; logEv(u, 'give', '손실 캐시백 ' + st.cashback + '%', cash); }
  u.att = u.att.filter(a => a.d !== today).concat([{ d: today, b: bonus, c: cash }]).slice(-400);
  store.saveUser(u);
  for (const c of userConns(u.sid)) send(c, { t: 'att', att: attInfo(u) });
  if (bonus || cash) { for (const c of userConns(u.sid)) send(c, { t: 'daily', streak, bonus, cash, loss, pct: st.cashback, base: st.daily }); pushBal(u.sid, {}); scheduleUsers(); scheduleRank(); }
}

// 독촉: 빚이 있으면 대출소에서 메시지가 온다. 오래될수록 자주, 세게 온다. 게임 화면을 가린다.
const DUN = {
  gold: [['{name} 고객님, 대출금 {debt} 상환일이 다가옵니다. 편하실 때 확인 부탁드립니다.', '{name} 고객님, 이자가 계속 붙고 있습니다. 지금 갚으시면 {debt}입니다.'],
         ['[골드브릿지] 상환 기한까지 {left} 남았습니다. 현재 빚 {debt}. 기한을 넘기면 신용 점수가 크게 깎입니다.', '[골드브릿지] {name}님, 게임보다 상환이 먼저입니다. 빚 {debt}.'],
         ['[골드브릿지] 상환 기한이 {left}밖에 남지 않았습니다. 지금 {debt}을 갚지 않으면 연체로 기록됩니다.', '[골드브릿지 채권관리팀] {name}님, 마감 {left} 전입니다. 빚 {debt}. 즉시 상환하십시오.'],
         ['[골드브릿지 채권관리팀] 상환 기한이 지났습니다. 즉시 {debt}을 갚으십시오. 연체 기록이 남습니다.']],
  moon: [['[블랙문] {name}님~ 빌린 거 잊으신 거 아니죠? 지금 {debt}입니다 ^^', '[블랙문] 이자는 쉬지 않습니다. 현재 {debt}.'],
         ['[블랙문] {name}님 연락 좀 받으세요. {left} 안에 {debt} 입금 안 되면 다음 단계로 넘어갑니다.', '[블랙문] 게임할 돈은 있으시고 갚을 돈은 없으세요? {debt}.'],
         ['[블랙문] {name}님 {left} 남았어요. {debt} 못 갚으면 저희도 어쩔 수 없습니다.', '[블랙문 추심] 마감 {left} 전. {debt}. 지금 게임하실 때가 아닙니다.'],
         ['[블랙문 추심] {name}님, 기한 지났습니다. 지금 당장 {debt} 갚으세요. 계속 피하시면 주변 분들께 연락드립니다.']],
  dark: [['[심연] …{name}. 우리는 기다린다. {debt}.', '[심연] 시간당 90%. 숫자는 거짓말을 안 한다. {debt}.'],
         ['[심연] {left}. 그 뒤엔 우리가 간다. {debt}.', '[심연] 더 떨어질 곳이 없다고 생각하나? {debt}.'],
         ['[심연] {name}. {left} 남았다. 어둠은 이자를 잊지 않는다. {debt}.', '[심연 회수반] 마지막 {left}. {debt}. 지금 갚아라.'],
         ['[심연 회수반] 기한은 끝났다, {name}. {debt}. 이제 너는 우리 것이다.', '[심연] 도망칠 곳은 없다. {debt}. 지금 당장.']],
  red: [['[레드라인] {name}. {debt}. 잊지 마.', '[레드라인] 이자 붙는 중. {debt}.'],
        ['[레드라인] {name}, {left} 남았다. {debt} 준비해. 전화 피하지 마라.', '[레드라인] 지금 게임할 때야? {debt} 갚아.', '[레드라인] 우리 기다리는 거 별로 안 좋아해. {debt}.'],
        ['[레드라인] {name}. {left} 남았다. {debt}. 그 안에 안 들어오면 각오해.', '[레드라인 추심팀] 마감 {left} 전이다. {debt}. 지금 당장 갚아.'],
        ['[레드라인 추심팀] {name}. 기한 지났다. {debt}. 오늘 안에 해결 안 되면 직접 찾아간다.', '[레드라인] 마지막 경고. {debt}. 연락 안 받으면 가족한테 연락한다.']],
};
const DUN_GAP = [45000, 30000, 20000, 20000]; // 단계별로 메시지 간격 (닫기 잠금 3·6·10·15초보다 길게)
const dunAt = new Map();
function dunTick() {
  if (!settings().dun) return;
  const seen = new Set();
  for (const c of conns) {
    if (!c.sid || seen.has(c.sid)) continue; seen.add(c.sid);
    const u = DB.users[c.sid]; if (!u || u.practice) continue;
    const act = activeLoans(u); if (!act.length) { dunAt.delete(u.sid); continue; }
    // 가장 급한 빚 하나를 고른다
    const L = act.map(l => ({ l, age: Date.now() - l.at })).sort((a, b) => b.age - a.age)[0];
    const lv = L.l.late || L.age > LOAN_TERM ? 3 : L.age > LOAN_TERM * 0.75 ? 2 : L.age > LOAN_TERM / 3 ? 1 : 0;
    const k = (L.l.k in DUN) ? L.l.k : 'gold';
    const last = dunAt.get(u.sid) || 0; if (Date.now() - last < DUN_GAP[lv]) continue;
    if (!last && L.age < 60000) { dunAt.set(u.sid, Date.now()); continue; } // 막 빌린 직후에는 잠깐 쉰다
    dunAt.set(u.sid, Date.now());
    const leftMs = Math.max(0, LOAN_TERM - L.age), left = leftMs >= 3600000 ? Math.floor(leftMs / 3600000) + '시간' : Math.max(1, Math.floor(leftMs / 60000)) + '분';
    const debt = debtOf(u).toLocaleString() + 'P';
    const text = pick(DUN[k][lv]).replace(/\{name\}/g, u.name).replace(/\{debt\}/g, debt).replace(/\{left\}/g, left);
    const m = { t: 'dun', lv: Math.min(lv, 2), late: lv === 3, k, from: LENDER[k].name, text, debt: debtOf(u) };
    for (const o of userConns(u.sid)) send(o, m);
    u.dunCount = (u.dunCount || 0) + 1;
  }
}
setInterval(dunTick, 5000);
setInterval(() => { for (const c of conns) if (c.sid && DB.users[c.sid]) dailyCheck(DB.users[c.sid]); }, 60000);

// 결과 내보내기: 학생별 결과를 엑셀에서 열 수 있는 CSV로
function reportRoute(req, res) {
  if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
  const p = resolveToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!p || !p.admin || adminRole(p.aid) !== 'master') { res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ ok: false, msg: 'master 계정만 쓸 수 있습니다.' })); return; }
  const GN = { coin: '동전', rps: '가위바위보', horse: '경마', snail: '달팽이', oddeven: '홀짝', baccarat: '바카라', slot: '슬롯', crash: '크래시', blackjack: '블랙잭', roulette: '룰렛' };
  const head = ['학번', '이름', '닉네임', '학년', '반', '번호', '시작 포인트', '보유 포인트', '남은 빚', '순자산', '수익률(%)', '판 수', '이긴 판', '승률(%)', '총 베팅', '게임 손익', '조작된 판', '조작으로 달라진 금액', '대출 횟수', '빌린 원금 합계', '연체 횟수', '파산 (받아들여진 횟수)', '포인트를 모두 잃은 횟수', '신용 점수', '출석 일수', '출석 보너스 합계', '캐시백 합계', '받은 독촉 메시지']
    .concat(GAMES.map(g => (GN[g] || g) + ' 손익'));
  const rows = approvedUsers().filter(u => !u.practice).sort((a, b) => (a.grade - b.grade) || (a.cls - b.cls) || (a.num - b.num)).map(u => {
    const st = u.stats || newStats(), loans = u.loans || [];
    return [u.sid, u.name, u.nick || '', u.grade, u.cls, u.num, userStart(u), u.bal, debtOf(u), worth(u), Math.round(rate(u) * 10) / 10, st.rounds, st.wins, st.rounds ? Math.round(st.wins / st.rounds * 1000) / 10 : 0, st.wag, st.net, st.manip, st.md,
      loans.length, loans.reduce((s, l) => s + (l.principal || 0), 0), u.lateCount || 0, u.bkCount || 0, u.bustCount || 0, creditOf(u), u.days || 0, u.bonusTot || 0, u.cashTot || 0, u.dunCount || 0]
      .concat(GAMES.map(g => (st.games && st.games[g] ? st.games[g].net : 0)));
  });
  const cell = v => { const x = String(v == null ? '' : v); return /^[=+\-@]/.test(x) && isNaN(+x) ? "'" + x : /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  const csv = '\ufeff' + [head].concat(rows).map(r => r.map(cell).join(',')).join('\r\n');
  const d = kday(Date.now()).replace(/-/g, '');
  res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'attachment; filename="house-edge-results-' + d + '.csv"' }); res.end(csv);
}

// ranking: 반별 학생 순위 + 반 평균 수익률 순위
function rankData(forAdmin) {
  const byClass = {};
  for (let k = 1; k <= 7; k++) byClass[k] = [];
  for (const u of approvedUsers()) byClass[u.cls] && byClass[u.cls].push({ sid: u.sid, name: disp(u), real: forAdmin && u.nick ? u.name : undefined, grade: u.grade, cls: u.cls, num: u.num, bal: worth(u), debt: debtOf(u), rate: Math.round(rate(u) * 10) / 10, rounds: u.stats.rounds, bk: u.bkCount || 0, bust: u.bustCount || 0 });
  const classes = [];
  for (let k = 1; k <= 7; k++) {
    const l = byClass[k].sort((a, b) => b.rate - a.rate || b.bal - a.bal || a.num - b.num);
    const avg = l.length ? Math.round(l.reduce((s, x) => s + x.rate, 0) / l.length * 10) / 10 : null;
    classes.push({ cls: k, n: l.length, avg, total: l.reduce((s, x) => s + x.bal, 0), top: l[0] ? { name: l[0].name, num: l[0].num, rate: l[0].rate } : null });
  }
  classes.sort((a, b) => (b.avg == null ? -1e9 : b.avg) - (a.avg == null ? -1e9 : a.avg) || a.cls - b.cls);
  // 전체 순위: 모든 반 학생을 수익률 순으로
  const all = [].concat(...Object.values(byClass)).sort((a, b) => b.rate - a.rate || b.bal - a.bal || a.cls - b.cls || a.num - b.num);
  return { t: 'rank', classes, byClass, all, at: Date.now() };
}
let rankTimer = null;
function scheduleRank() {
  if (rankTimer) return;
  rankTimer = setTimeout(() => { rankTimer = null; const m = JSON.stringify(rankData()), ma = JSON.stringify(rankData(true)); for (const c of authed()) if (c.ws.readyState === 1) c.ws.send(c.admin ? ma : m); }, 1500);
}

/* ---------- 학생 명단 (master 가 콘솔에 붙여 넣는다. 코드에는 넣지 않는다) ---------- */
const roster = () => DB.meta.roster || {};
const normName = s => String(s || '').replace(/\s/g, '');
// 'off' 명단 없음 · 'ok' 일치 · 'mismatch' 이름 다름 · 'unknown' 명단에 없는 학번
function rosterCheck(sid, name) { const r = roster(); if (!Object.keys(r).length) return 'off'; if (!r[sid]) return 'unknown'; return normName(r[sid]) === normName(name) ? 'ok' : 'mismatch'; }
function rosterMsg() {
  const r = roster(), online = new Set([...conns].filter(c => c.sid).map(c => c.sid));
  const list = Object.keys(r).sort().map(sid => { const u = DB.users[sid]; let st = 'none'; if (u) st = !isApproved(u) ? 'wait' : normName(u.name) === normName(r[sid]) ? 'ok' : 'diff';
    return { sid, name: r[sid], st, uname: u ? u.name : '', on: online.has(sid) }; });
  const extra = Object.values(DB.users).filter(u => !u.practice && !r[u.sid]).sort((a, b) => a.sid.localeCompare(b.sid)).map(u => ({ sid: u.sid, name: u.name, st: isApproved(u) ? 'ok' : 'wait', on: online.has(u.sid) }));
  return { t: 'roster', list, extra };
}
function pushRoster() { const m = rosterMsg(); for (const c of admins()) if (c.role === 'master') send(c, m); }

/* ---------- 로또 4/12: 1시간마다 (한국 시각 매시 정각) 추첨 ----------
   등수마다 정해진 상금을 그 등수 당첨 장수로 나눠 갖고, 세금을 뗀다. 결과는 LIVE 방송이 끝난 뒤에 정산한다. */
const KST = 9 * 3600e3, LOTTO_LIVE_MS = 27000, LOTTO_N = 12, LOTTO_EVERY_H = 1, LOTTO_CLAIM_MS = LOTTO_EVERY_H * 3600e3; // 1시간마다 추첨, 다음 추첨 전까지 받아야 함
const lcfg = () => { const st = settings(); return { price: st.lottoPrice, max: st.lottoMax, tax: st.lottoTax, pools: { 4: st.lottoP4, 3: st.lottoP3, 2: st.lottoP2 }, on: st.lottoOn !== false }; };
const kstDay = t => new Date(t + KST).toISOString().slice(0, 10);
// 회차 번호: 'YYYY-MM-DD-HH' (한국 시각, HH = 00·06·12·18). 예전 하루 한 번 회차('YYYY-MM-DD')는 오후 1시.
const drawTime = id => id.length > 10 ? Date.parse(id.slice(0, 10) + 'T' + id.slice(11, 13) + ':00:00+09:00') : Date.parse(id + 'T13:00:00+09:00');
const slotId = t => { const k = new Date(t + KST), h = Math.floor(k.getUTCHours() / LOTTO_EVERY_H) * LOTTO_EVERY_H; return kstDay(t) + '-' + String(h).padStart(2, '0'); };
const prevDrawId = (now = Date.now()) => slotId(now); // 지금 시각이 속한 회차(이미 추첨 시각이 지난 것)
const curDrawId = (now = Date.now()) => slotId(now + LOTTO_EVERY_H * 3600e3); // 다음 추첨 회차
const lottoDraws = () => (DB.meta.lottoDraws = DB.meta.lottoDraws || {});
const lastDraw = () => { const ks = Object.keys(lottoDraws()).filter(k => lottoDraws()[k].done).sort(); return ks.length ? Object.assign({ id: ks[ks.length - 1] }, lottoDraws()[ks[ks.length - 1]]) : null; };
const pubTk = t => ({ id: t.id, d: t.d, n: t.n, p: t.p, at: t.at, m: t.m, pay: t.pay, gross: t.gross, paid: t.paid, bonus: t.bonus });
const COMBOS = (() => { const r = []; for (let a = 1; a <= LOTTO_N; a++) for (let b = a + 1; b <= LOTTO_N; b++) for (let c = b + 1; c <= LOTTO_N; c++) for (let d = c + 1; d <= LOTTO_N; d++) r.push([a, b, c, d]); return r; })();
const drawTickets = id => { const out = []; for (const u of Object.values(DB.users)) for (const t of (u.lotto || [])) if (t.d === id) out.push({ u, t }); return out; };
function lottoState(u) {
  const id = curDrawId(), ld = lastDraw(), tk = (u && u.lotto) || [], cf = lcfg();
  const hist = Object.keys(lottoDraws()).filter(k => lottoDraws()[k].done).sort().slice(-7).reverse().map(k => ({ id: k, nums: lottoDraws()[k].nums }));
  return { t: 'lotto', n: LOTTO_N, on: cf.on, price: cf.price, max: cf.max, tax: cf.tax, pools: cf.pools, drawId: id, next: drawTime(id), now: Date.now(),
    claimMs: LOTTO_CLAIM_MS, mine: tk.filter(t => t.d === id).map(pubTk), last: ld ? { id: ld.id, nums: ld.nums, at: ld.at, liveEnd: ld.at + LOTTO_LIVE_MS, deadline: ld.at + LOTTO_CLAIM_MS, expired: !!ld.expired, cnt: ld.cnt, mine: tk.filter(t => t.d === ld.id).map(pubTk) } : null, hist };
}
const lottoRig = () => DB.meta.lottoRig || { mode: 'random' };
function lottoAdm() {
  const id = curDrawId(), tks = drawTickets(id), ld = lastDraw(), buyers = new Set(tks.map(x => x.u.sid));
  const list = tks.sort((a, b) => a.t.at - b.t.at).map(({ u, t }) => ({ sid: u.sid, name: disp(u), n: t.n, p: t.p, at: t.at }));
  const lastList = ld ? drawTickets(ld.id).map(({ u, t }) => ({ sid: u.sid, name: disp(u), n: t.n, p: t.p, m: t.m, pay: t.pay, paid: t.paid, bonus: t.bonus || 0 })).sort((a, b) => (b.m || 0) - (a.m || 0)) : [];
  return { t: 'lottoadm', drawId: id, next: drawTime(id), sold: tks.length, buyers: buyers.size, list, rig: lottoRig(),
    last: ld ? { id: ld.id, nums: ld.nums, sold: ld.sold, take: ld.take, payout: ld.payout, tax: ld.tax, cnt: ld.cnt, rigged: ld.rigged || '', claimed: ld.claimed || 0, lost: ld.lost || 0, moved: ld.moved || 0, house: ld.house || 0, expired: !!ld.expired, deadline: ld.at + LOTTO_CLAIM_MS, list: lastList } : null };
}
function pushLottoAdm() { const m = lottoAdm(); for (const c of admins()) send(c, m); }
// 조작: random 무작위 · fixed 정한 번호 · nojack 1등 없게 · min 당첨금이 가장 적게 · max 당첨금이 가장 많게
function pickLottoNums(id) {
  const rig = lottoRig(), shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  if (rig.mode === 'fixed' && Array.isArray(rig.nums) && rig.nums.length === 4) return { nums: shuf(rig.nums), rigged: 'fixed' };
  if (rig.mode === 'nojack' || rig.mode === 'min' || rig.mode === 'max') {
    const tks = drawTickets(id).map(x => x.t.n), pools = lcfg().pools;
    const cost = c => { const has = { 4: 0, 3: 0, 2: 0 }; for (const n of tks) { const m = n.filter(x => c.includes(x)).length; if (has[m] != null) has[m]++; } return { j: has[4], pay: (has[4] ? pools[4] : 0) + (has[3] ? pools[3] : 0) + (has[2] ? pools[2] : 0), w: has[4] + has[3] + has[2] }; };
    let cand = COMBOS.map(c => Object.assign({ c }, cost(c)));
    if (rig.mode === 'nojack') { const ok = cand.filter(x => !x.j); if (ok.length) cand = ok; }
    else if (rig.mode === 'min') { const lo = Math.min(...cand.map(x => x.pay * 1000 + x.w)); cand = cand.filter(x => x.pay * 1000 + x.w === lo); }
    else { const hi = Math.max(...cand.map(x => x.pay)); cand = cand.filter(x => x.pay === hi); }
    return { nums: shuf(cand[crypto.randomInt(cand.length)].c), rigged: rig.mode };
  }
  return { nums: shuf(Array.from({ length: LOTTO_N }, (_, i) => i + 1)).slice(0, 4), rigged: '' };
}
function runLottoDraw(id) {
  // 로또 조작은 master 만 하므로 추첨 기록에 조작 표시를 남기지 않는다
  const { nums } = pickLottoNums(id), rigged = '', cf = lcfg(), tks = drawTickets(id).filter(x => x.t.m == null);
  const cnt = { 4: 0, 3: 0, 2: 0 }; for (const { t } of tks) { t.m = t.n.filter(x => nums.includes(x)).length; if (cnt[t.m] != null) cnt[t.m]++; }
  let take = 0, payout = 0, tax = 0; const winners = [];
  for (const { u, t } of tks) { take += t.p; const pool = cf.pools[t.m] || 0; t.gross = pool && cnt[t.m] ? Math.floor(pool / cnt[t.m]) : 0; t.pay = Math.floor(t.gross * (100 - cf.tax) / 100); tax += t.gross - t.pay; payout += t.pay; t.paid = false; if (t.pay) winners.push({ sid: u.sid, name: disp(u), m: t.m, pay: t.pay }); store.saveUser(u); }
  lottoDraws()[id] = { nums, at: Date.now(), done: 1, sold: tks.length, take, payout, tax, cnt, taxRate: cf.tax, rigged, winners: winners.slice(0, 60), settled: false };
  const keep = Object.keys(lottoDraws()).sort().slice(-30).concat([id]); for (const k of Object.keys(lottoDraws())) if (!keep.includes(k)) delete lottoDraws()[k];
  store.saveMeta('lottoDraws', DB.meta.lottoDraws);
  if (lottoRig().mode !== 'random') { DB.meta.lottoRig = { mode: 'random' }; store.saveMeta('lottoRig', DB.meta.lottoRig); }
  for (const c of conns) if (c.sid && DB.users[c.sid]) { const u = DB.users[c.sid]; send(c, { t: 'lottodraw', id, nums, at: Date.now(), liveEnd: Date.now() + LOTTO_LIVE_MS, deadline: Date.now() + LOTTO_CLAIM_MS, mine: (u.lotto || []).filter(t => t.d === id).map(pubTk), state: lottoState(u) }); }
  logNotif('로또 추첨', id + ' 당첨 번호 ' + nums.join(' · ') + (rigged ? ' [조작: ' + rigged + ']' : '') + ' — ' + tks.length + '장 판매, 1등 ' + cnt[4] + '장 · 2등 ' + cnt[3] + '장 · 3등 ' + cnt[2] + '장, 지급 ' + payout.toLocaleString() + 'P (세금 ' + tax.toLocaleString() + 'P)', 'sys-lotto');
  pushLottoAdm();
}
// 당첨금은 자동으로 넣지 않는다. 학생이 다음 추첨 전까지(1시간) [받기]를 눌러야 들어온다 (claimLotto).
const LT_RANK = { 4: '1등', 3: '2등', 2: '3등' };
function claimLotto(u, id) {
  const d = lottoDraws()[id], now = Date.now();
  if (!d || !d.done) return { ok: false, msg: '아직 추첨하지 않았습니다.' };
  if (now < d.at + 15000) return { ok: false, msg: 'LIVE 추첨 결과가 나온 뒤에 받을 수 있습니다.' };
  if (d.expired || now > d.at + LOTTO_CLAIM_MS) return { ok: false, msg: '⏰ 다음 로또가 시작되기 전까지 받지 않아 당첨금이 무효 처리되었습니다.' };
  let pay = 0, m = 0;
  for (const t of (u.lotto || [])) if (t.d === id && t.paid === false && t.pay) { t.paid = true; pay += t.pay; m = Math.max(m, t.m);
    logEv(u, 'give', '로또 ' + id + ' ' + LT_RANK[t.m] + ' 당첨금 받음 (' + d.nums.join('·') + ') +' + t.pay.toLocaleString() + 'P (세금 ' + (t.gross - t.pay).toLocaleString() + 'P 뗌)', t.pay); }
  if (!pay) return { ok: false, msg: '받을 당첨금이 없습니다.' };
  for (const t of (u.lotto || [])) if (t.d === id && t.paid === false) t.paid = true; // 꽝 표도 정리
  u.bal += pay; d.claimed = (d.claimed || 0) + pay; store.saveUser(u); store.saveMeta('lottoDraws', DB.meta.lottoDraws);
  pushBal(u.sid, {}); scheduleUsers(); scheduleRank(); pushLottoAdm();
  return { ok: true, pay, m };
}
// 다음 추첨 시각이 되면 끝: 받지 않은 당첨금은 무효 (하우스로)
function expireLotto(id) {
  const d = lottoDraws()[id]; if (!d || d.expired) return;
  const tks = drawTickets(id), lost = { 4: 0, 3: 0, 2: 0 }, takers = { 4: [], 3: [], 2: [] };
  for (const { u, t } of tks) {
    if (!t.pay || lost[t.m] == null) { if (t.paid === false) t.paid = true; continue; }
    if (t.paid === false) { lost[t.m] += t.pay; t.paid = 'lost'; logEv(u, 'take', '로또 ' + id + ' ' + LT_RANK[t.m] + ' 당첨금 ' + t.pay.toLocaleString() + 'P를 다음 로또 전까지 받지 않아 무효 처리되었습니다', 0); }
    else if (t.paid === true) takers[t.m].push({ u, t });
  }
  let moved = 0, house = 0; const got = {}, notes = [];
  for (const m of [4, 3, 2]) {
    if (!lost[m]) continue;
    if (true) { house += lost[m]; /* 무효: 다른 사람에게 넘기지 않는다 */ notes.push(LT_RANK[m] + ' ' + lost[m].toLocaleString() + 'P 무효'); continue; }
    const each = Math.floor(lost[m] / takers[m].length);
    for (const { u, t } of takers[m]) { t.bonus = (t.bonus || 0) + each; u.bal += each; got[u.sid] = (got[u.sid] || 0) + each;
      logEv(u, 'give', '로또 ' + id + ' ' + LT_RANK[m] + ' 미수령 당첨금 몫 +' + each.toLocaleString() + 'P (같은 등수가 받지 않음)', each); }
    moved += each * takers[m].length; notes.push(LT_RANK[m] + ' ' + lost[m].toLocaleString() + 'P → 받은 ' + takers[m].length + '장이 나눔');
  }
  for (const { u } of tks) store.saveUser(u);
  d.expired = true; d.lost = lost[4] + lost[3] + lost[2]; d.moved = moved; d.house = house;
  store.saveMeta('lottoDraws', DB.meta.lottoDraws);
  for (const sid of Object.keys(got)) { pushBal(sid, {}); for (const c of userConns(sid)) send(c, { t: 'lottobonus', id, pay: got[sid] }); }
  if (d.lost) logNotif('로또 미수령', id + ' 회차 미수령 ' + d.lost.toLocaleString() + 'P — ' + notes.join(', '), 'sys-lotto');
  for (const c of conns) if (c.sid && DB.users[c.sid]) send(c, lottoState(DB.users[c.sid]));
  scheduleUsers(); scheduleRank(); pushLottoAdm();
}
function lottoTick() {
  const now = Date.now(), pv = prevDrawId(now), due = new Set(now - drawTime(pv) < 10 * 60e3 ? [pv] : []); // 표 없는 지난 회차는 추첨 시각 10분 안에만
  for (const u of Object.values(DB.users)) for (const t of (u.lotto || [])) if (t.d && t.m == null) due.add(t.d); // 아직 추첨 안 한 표만 (이미 추첨한 표의 회차를 다시 뽑지 않게)
  for (const d of [...due].sort()) if (now >= drawTime(d) && !(lottoDraws()[d] && lottoDraws()[d].done)) runLottoDraw(d);
  for (const k of Object.keys(lottoDraws())) { const x = lottoDraws()[k]; if (x.done && !x.expired && now > x.at + LOTTO_CLAIM_MS) expireLotto(k); }
}
setInterval(lottoTick, 5000);

// admin: 모든 가입자(접속 여부와 진행 중인 판 포함)
function usersMsg() {
  const online = {};
  for (const c of conns) if (c.sid) { const o = online[c.sid] || (online[c.sid] = { n: 0, presence: {} }); o.n++; if (c.presence && (c.presence.st === 'play' || !o.presence.game)) o.presence = c.presence; }
  // 누구 초대로 가입했는지 / 내가 초대한 친구 (관리자만 봄)
  const refName = sid => { const iv = sid && DB.users[sid]; return sid ? (iv ? iv.name + ' (' + iv.sid + ')' : sid + ' (탈퇴)') : ''; };
  const kids = {}; for (const x of Object.values(DB.users)) if (x.ref) (kids[x.ref] = kids[x.ref] || []).push(x.name);
  const users = approvedUsers().map(u => ({
    sid: u.sid, name: u.name, practice: !!u.practice, nick: u.nick || '', invites: u.invites || 0, refBy: refName(u.ref), refKids: kids[u.sid] || [], bk: u.bkCount || 0, bust: u.bustCount || 0, credit: creditInfo(u), grade: u.grade, cls: u.cls, num: u.num, bal: u.bal, start: userStart(u), loan: loanSummary(u), loanCount: loanCount(u), chatOpen: !!(chatOf(u.sid) && chatOf(u.sid).open), stats: { rounds: u.stats.rounds, wins: u.stats.wins, net: u.stats.net, wag: u.stats.wag, manip: u.stats.manip, md: u.stats.md },
    pending: u.pending ? { g: u.pending.g, bet: u.pending.bet } : null, online: online[u.sid] ? online[u.sid].n : 0, presence: online[u.sid] ? online[u.sid].presence : null,
    last: u.hist.length ? u.hist[u.hist.length - 1] : null, created: u.created,
    loanStats: (u.loansArchived || []).concat(u.loans || []).reduce((a, l) => { a.n++; a.lent += l.principal; if (l.repaidAt) { a.repaid += l.principal; a.interest += (l.paid || l.principal) - l.principal; } if (l.forgivenAt) a.forgiven += l.principal; return a; }, { n: 0, lent: 0, repaid: 0, interest: 0, forgiven: 0 }),
  })).sort((a, b) => b.online - a.online || a.cls - b.cls || a.num - b.num);
  const reqs = Object.values(DB.users).filter(u => !isApproved(u)).sort((a, b) => a.created - b.created)
    .map(u => { const iv = u.ref && DB.users[u.ref]; return { sid: u.sid, name: u.name, practice: !!u.practice, nick: u.nick || '', grade: u.grade, cls: u.cls, num: u.num, created: u.created, ref: iv ? iv.name + ' (' + iv.sid + ')' : '', ros: rosterCheck(u.sid, u.name) }; });
  return { t: 'users', users, reqs };
}
let usersTimer = null;
function scheduleUsers() {
  if (usersTimer) return;
  usersTimer = setTimeout(() => { usersTimer = null; const m = JSON.stringify(usersMsg()); for (const c of admins()) if (c.ws.readyState === 1) c.ws.send(m); pushRoster(); }, 250);
}
// 전체 공지: 학생은 [확인했습니다]를 누를 때까지 화면을 가리는 창으로 본다. 누가 읽었는지 학생별로 기록한다.
const notices = () => DB.meta.notices || [];
const allNotices = u => notices().filter(n => !u || forU(n, u)).slice().reverse().map(n => ({ id: n.id, text: n.text, at: n.at, to: n.to ? 1 : 0 }));
const forU = (n, u) => !n.to || n.to === u.sid;
const unreadNotices = u => notices().filter(n => forU(n, u) && !(u.nack || []).includes(n.id)).map(n => ({ id: n.id, text: n.text, at: n.at, to: n.to ? 1 : 0 }));
function noticesMsg() {
  const us = approvedUsers();
  return { t: 'notices', list: notices().slice().reverse().map(n => { const tg = us.filter(u => forU(n, u)); const un = tg.filter(u => !(u.nack || []).includes(n.id)); const tu = n.to && DB.users[n.to]; return { id: n.id, text: n.text, at: n.at, to: n.to || '', toName: tu ? tu.name + ' (' + tu.sid + ')' : '', total: tg.length, read: tg.length - un.length, unread: un.slice(0, 80).map(u => u.name + ' (' + u.sid + ')') }; }) };
}
let noticeTimer = null;
function scheduleNotices() { if (noticeTimer) return; noticeTimer = setTimeout(() => { noticeTimer = null; const m = noticesMsg(); for (const c of admins()) send(c, m); }, 300); }
function pushNotices() { for (const o of conns) if (o.sid && DB.users[o.sid]) send(o, { t: 'notice', list: unreadNotices(DB.users[o.sid]), all: allNotices(DB.users[o.sid]) }); scheduleNotices(); }
const mailList = () => Object.values(DB.mail).sort((a, b) => b.t - a.t);
function pushMail() { const m = { t: 'mail', list: mailList() }; for (const c of admins()) send(c, m); }
const myMail = sid => mailList().filter(m => m.sid === sid).slice(0, 30).map(m => ({ id: m.id, body: m.body, t: m.t, read: !!m.read, st: m.st || '', reply: m.reply || '', replyAt: m.replyAt || 0 }));

function feedEvent(u, h) { const m = { t: 'feed', e: { t: h.t, sid: u.sid, name: u.name, cls: u.cls, num: u.num, g: h.g, b: h.b, p: h.p, m: h.m || 0 } }; for (const c of admins()) send(c, m); }

// 학생별 사건 기록 (관리자 지급·회수, 대출, 상환, 초기화, 비밀번호 변경 등). 게임 결과는 u.hist 에 따로 있다.
function logEv(u, kind, text, delta) {
  u.events = (u.events || []).concat([{ t: Date.now(), k: kind, x: text, d: delta || 0, b: u.bal }]);
  if (u.events.length > 300) u.events = u.events.slice(-300);
  pushLog(u.sid);
}
function userLogMsg(u) { return { t: 'userlog', sid: u.sid, hist: u.hist, events: u.events || [], stats: u.stats, bal: u.bal }; }
function pushLog(sid) { const u = DB.users[sid]; if (!u) return; const m = userLogMsg(u); for (const c of admins()) if (c.watch === sid) send(c, m); }
function record(u, g, bet, pay, manip, d) {
  // 누가 조작했는지: 이 학생에게 건 강제 명령 → 전체 강제 명령 → 마지막으로 확률을 바꾼 사람. master 가 한 조작이면 평범한 판으로 남긴다.
  if (manip) { const fb = DB.meta.forceBy || {}, by = fb[u.sid] || fb.all || DB.meta.cfgBy || 'master'; if (fb[u.sid]) { delete fb[u.sid]; store.saveMeta('forceBy', fb); } if (by === 'master') { manip = false; d = 0; } }
  const h = { g, b: bet, p: pay, t: Date.now() }; if (manip) { h.m = 1; h.d = Math.round(d || 0); }
  const st = u.stats, gs = st.games[g] || (st.games[g] = { n: 0, w: 0, net: 0, wag: 0 });
  st.rounds++; st.wag += bet; st.net += pay - bet; if (pay > bet) st.wins++;
  gs.n++; gs.wag += bet; gs.net += pay - bet; if (pay > bet) gs.w++;
  if (manip) { st.manip++; st.md += h.d || 0; }
  u.hist.push(h); if (u.hist.length > 300) u.hist = u.hist.slice(-300);
  return h;
}

// 가입 승인. 초대 링크로 들어온 학생이면 링크 주인에게 보상을 한 번 준다.
// 베타테스트 참여자: 처음 이 기능이 켜질 때 가입해 있던 학생들 (이름은 DB에만 둔다)
const BETA_BONUS = 1000000;
function betaSnapshot() {
  if (Array.isArray(DB.meta.beta)) return;
  DB.meta.beta = Object.values(DB.users).filter(u => !u.practice && isApproved(u)).map(u => ({ sid: u.sid, name: u.name, paid: 0 }));
  store.saveMeta('beta', DB.meta.beta);
}
function betaGrant(u) {
  if (!u || u.practice || !Array.isArray(DB.meta.beta)) return false;
  const e = DB.meta.beta.find(x => !x.paid && normName(x.name) === normName(u.name)); if (!e) return false;
  e.paid = Date.now(); e.to = u.sid; store.saveMeta('beta', DB.meta.beta);
  u.bal += BETA_BONUS; logEv(u, 'give', '베타테스트 참여자 감사금', BETA_BONUS);
  DB.meta.notices = notices().concat([{ id: 'n' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), text: '🎁 베타테스트에 참여해 주셔서 고맙습니다! 감사금 ' + BETA_BONUS.toLocaleString() + 'P를 드렸습니다.', at: Date.now(), to: u.sid }]).slice(-60); store.saveMeta('notices', DB.meta.notices);
  notifyMaster('베타 감사금 지급', u.name + ' (' + u.sid + ') 에게 베타테스트 감사금 ' + BETA_BONUS.toLocaleString() + 'P를 줬습니다.');
  return true;
}
function approve(nu) {
  nu.approved = true; const sb = settings().startBal; nu.bal = sb; nu.start = sb;
  const beta = betaGrant(nu);
  const iv = nu.ref && DB.users[nu.ref];
  if (iv && isApproved(iv) && !nu.refPaid) {
    nu.refPaid = true; const r = settings().inviteReward; iv.invites = (iv.invites || 0) + 1;
    if (r > 0) { iv.bal += r; logEv(iv, 'give', '친구 초대 보상 (' + nu.name + ')', r); }
    const ic = settings().inviteCredit; if (ic > 0) addCredit(iv, ic, '친구 초대');
    adminPush(iv, { by: 'invite', delta: r, invites: iv.invites, friend: disp(nu), creditUp: ic > 0 ? ic : 0 }); store.saveUser(iv);
  }
  store.saveUser(nu);
  for (const o of conns) if (o.waitSid === nu.sid) { o.waitSid = null; send(o, { t: 'approved', sid: nu.sid }); }
  if (beta) scheduleNotices();
}

function finishRound(u, pay, manip, d, winner) {
  const { g, bet } = u.pending;
  u.bal += pay; u.pending = null;
  if (!u.practice && u.bal < 1) u.bustCount = (u.bustCount || 0) + 1; // 포인트를 모두 잃은 횟수
  const h = record(u, g, bet, pay, manip, d);
  if (!u.practice && (g === 'horse' || g === 'snail') && Number.isInteger(winner)) updateStable(g, winner); // 연습 계정 경주는 전적(배당)에 반영하지 않는다
  checkLate(u); const garn = garnish(u, pay - bet);
  // 진짜 학생이 따도 이름은 밝히지 않고 익명. fake 표시가 없어서 🔥 가 멈추는 것으로 master 만 알아본다
  if (!u.practice && pay - bet >= 10000) tickerSend({ n: '익명', g, amt: pay - bet });
  store.saveUser(u); pushBal(u.sid, garn ? { h, garn } : { h }); feedEvent(u, h); pushLog(u.sid); scheduleUsers(); scheduleRank();
}
function abandonRound(u) {
  const p = u.pending;
  if (p.commit) return finishRound(u, p.commit.pay, p.commit.manip, p.commit.d, p.commit.winner);
  // 직접 하는 블랙잭은 패가 나쁠 때 나가서 베팅을 돌려받지 못하도록, 도중에 나가면 진 것으로 처리한다
  if (p.g === 'blackjack') return finishRound(u, 0, false, 0);
  u.bal += p.bet; u.pending = null; logEv(u, 'admin', '판 도중에 나감: 베팅 ' + p.bet.toLocaleString() + 'P 돌려줌', p.bet);
  store.saveUser(u); pushBal(u.sid, {}); pushLog(u.sid); scheduleUsers(); scheduleRank();
}

/* ---------------- 함께 경주: 학생끼리 판돈을 걸고, 이긴 한 명이 모두 가진다 (하우스 몫 없음) ---------------- */
const ROOMS = new Map(); let roomSeq = 0;
const ROOM_CAP = { horse: 6, snail: 4 }, ROOM_WAIT = 60000, VOTE_TIME = 20000, RACE_MS = 12000, ROOM_MIN = 100;
const roomOf = sid => [...ROOMS.values()].find(r => r.players.some(p => p.sid === sid)) || null;
function roomView(r) {
  const pot = r.players.reduce((s, p) => s + p.bet, 0);
  return { id: r.id, g: r.g, host: r.host, min: r.min, cap: ROOM_CAP[r.g], state: r.state, pot, waitUntil: r.waitUntil, note: r.note || '',
    players: r.players.map((p, i) => { const u = DB.users[p.sid]; return { sid: p.sid, name: u ? disp(u) : '?', lane: i, bet: p.bet, pct: Math.round(1000 / r.players.length) / 10 }; }),
    vote: r.vote ? { until: r.vote.until, by: r.vote.by, yes: r.vote.yes, no: r.vote.no } : null,
    race: r.race ? { winner: r.race.winner, startAt: r.race.startAt, dur: RACE_MS } : null };
}
// 관리자에게만: 관리자가 정해 둔 승자(fix)를 함께 보낸다. 학생에게는 보내지 않는다.
const roomsMsg = adm => ({ t: 'rooms', now: Date.now(), list: [...ROOMS.values()].map(r => adm ? Object.assign(roomView(r), { fix: r.fix || '', fixed: !!r.fixed }) : roomView(r)) });
let roomsTimer = null;
function pushRooms() { if (roomsTimer) return; roomsTimer = setTimeout(() => { roomsTimer = null; const m = JSON.stringify(roomsMsg()), ma = JSON.stringify(roomsMsg(true)); for (const c of authed()) if (c.ws.readyState === 1) c.ws.send(c.admin ? ma : m); }, 60); }
function roomArm(r) { clearTimeout(r.timer); const until = r.state === 'vote' ? r.vote.until : r.waitUntil; r.timer = setTimeout(() => roomTick(r), Math.max(50, until - Date.now())); }
// 1분이 지났는데 다 모이지 않았으면 지금 인원으로 시작할지 묻는다. 혼자면 계속 기다린다.
function roomTick(r) {
  if (!ROOMS.has(r.id)) return;
  if (r.state === 'vote') return voteEnd(r, r.vote.yes.length > r.players.length / 2);
  if (r.state !== 'wait') return;
  if (r.players.length >= 2) return voteStart(r, 'time');
  r.waitUntil = Date.now() + ROOM_WAIT; roomArm(r); pushRooms();
}
function voteStart(r, by) { r.state = 'vote'; r.note = ''; r.vote = { until: Date.now() + VOTE_TIME, by, yes: by === 'host' ? [r.host] : [], no: [] }; roomArm(r); pushRooms(); voteCheck(r); }
// 과반수(절반 초과)가 동의하면 바로 시작, 과반수가 될 수 없게 되면 바로 부결
function voteCheck(r) { const n = r.players.length, v = r.vote; if (v.yes.length > n / 2) return voteEnd(r, true); if (n - v.no.length <= n / 2) return voteEnd(r, false); }
function voteEnd(r, ok) {
  if (ok && r.players.length >= 2) return raceStart(r);
  r.state = 'wait'; r.vote = null; r.note = '과반수가 동의하지 않아 더 기다립니다.'; r.waitUntil = Date.now() + ROOM_WAIT; roomArm(r); pushRooms();
}
function roomLeave(u) {
  const r = roomOf(u.sid); if (!r || r.state === 'race') return false;
  const p = r.players.find(x => x.sid === u.sid); r.players = r.players.filter(x => x.sid !== u.sid);
  u.bal += p.bet; u.roomStake = 0; store.saveUser(u); pushBal(u.sid, {});
  if (!r.players.length) { clearTimeout(r.timer); ROOMS.delete(r.id); }
  else { if (r.host === u.sid) r.host = r.players[0].sid;
    if (r.state === 'vote') { r.state = 'wait'; r.vote = null; r.note = '참가자가 나가서 투표를 취소했습니다.'; r.waitUntil = Date.now() + ROOM_WAIT; roomArm(r); } }
  pushRooms(); scheduleUsers(); scheduleRank(); return true;
}
// 이길 확률은 모두 같다(건 돈과 상관없음). 결과는 출발할 때 정해지고, 돈도 그때 정산한다(화면에는 경주가 끝난 뒤 알린다).
function raceStart(r) {
  clearTimeout(r.timer); r.state = 'race'; r.vote = null; r.note = '';
  r.players = r.players.filter(p => DB.users[p.sid]);
  const pot = r.players.reduce((s, p) => s + p.bet, 0); let w = Math.floor(Math.random() * r.players.length);
  // 관리자가 승자를 정해 두었으면 그 학생이 이긴다 (조작된 판으로 기록)
  const fi = r.fix ? r.players.findIndex(p => p.sid === r.fix) : -1; if (fi >= 0) { w = fi; r.fixed = !r.fixM; } // master 가 정한 승자는 조작 판으로 남기지 않는다
  r.race = { winner: w, startAt: Date.now() + 2500 };
  const done = [];
  r.players.forEach((p, i) => { const u = DB.users[p.sid]; const pay = i === w ? pot : 0; u.roomStake = 0; u.bal += pay;
    const h = record(u, r.g, p.bet, pay, !!r.fixed, 0); checkLate(u); const garn = pay ? garnish(u, pay - p.bet) : null; store.saveUser(u); done.push({ u, h, garn }); });
  pushRooms();
  setTimeout(() => { for (const d of done) { pushBal(d.u.sid, d.garn ? { h: d.h, garn: d.garn } : { h: d.h }); feedEvent(d.u, d.h); pushLog(d.u.sid); }
    ROOMS.delete(r.id); pushRooms(); scheduleUsers(); scheduleRank(); }, RACE_MS + 2500);
}

// 연습 계정: 아이디 practice. 관리자가 게임을 멈춰도 플레이할 수 있고, 랭킹에는 나오지 않는다. 없으면 만든다.
function ensurePractice() {
  if (DB.users.practice) { DB.users.practice.practice = true; return; }
  const salt = crypto.randomBytes(16).toString('hex'), sb = settings().startBal;
  const u = { sid: 'practice', name: '연습', grade: 0, cls: 0, num: 0, salt, hash: hashPw('1111', salt), bal: sb, start: sb, stats: newStats(), hist: [], sessions: [], created: Date.now(), approved: true, practice: true };
  DB.users.practice = u; store.saveUser(u);
}

function login(c, payload) {
  c.admin = !!payload.admin; c.sid = payload.sid || null;
  if (c.admin) { c.aid = payload.aid || 'master'; c.role = adminRole(c.aid); c.since = Date.now(); setTimeout(pushPerms, 30); send(c, { t: 'nlog', list: notifLog().filter(e => canSeeN(c, e)).slice(-200) }); send(c, { t: 'xferlog', list: xferLog().slice(-200), total: DB.meta.xferFee || 0 }); send(c, lottoAdm()); if (c.role === 'master') setTimeout(() => send(c, rosterMsg()), 60); if (c.role === 'master') send(c, { t: 'admlog', list: admLog().slice(-60) }); if (c.role === 'master') send(c, { t: 'riglog', list: rigLog().slice(-150) }); setTimeout(pushAdminsOnline, 50); }
  if (c.admin) { send(c, usersMsg()); send(c, { t: 'mail', list: mailList() }); send(c, { t: 'chats', chats: chatsForAdmin() }); send(c, { t: 'settings', settings: settings() }); send(c, noticesMsg()); send(c, bkMsg()); const v = vapid(); if (v) send(c, { t: 'vapid', key: v.publicKey }); send(c, dbInfo()); }
  else if (c.sid && DB.users[c.sid]) {
    const lu = DB.users[c.sid]; send(c, { t: 'notice', list: unreadNotices(lu), all: allNotices(lu) }); send(c, { t: 'bkme', mine: bkMine(lu.sid) });
    setTimeout(() => { if (c.sid === lu.sid) dailyCheck(lu); }, 1500);
    if (lu.dark && !lu.darkSeen) setTimeout(() => darkCall(lu, 0), 2500 + (lu.inbox || []).length * 3800);
    if (lu.inbox && lu.inbox.length) { const l = lu.inbox; lu.inbox = []; store.saveUser(lu); l.forEach((x, i) => setTimeout(() => pushBal(lu.sid, x), 900 + i * 3800)); }
  }
  send(c, rankData(c.admin)); send(c, roomsMsg(c.admin));
  scheduleUsers();
}

wss.on('connection', ws => {
  const c = { ws, id: 'c' + (++seq), sid: null, admin: false, presence: null, alive: true, fails: 0, last: 0 };
  conns.add(c);
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    const u = c.sid ? DB.users[c.sid] : null;
    switch (m.t) {
      case 'hello': {
        const p = m.token ? resolveToken(m.token) : null;
        const ok = p && (p.admin || DB.users[p.sid]);
        send(c, { t: 'welcome', ver: (page(), VERSION), cfg: DB.meta.cfg || null, stable: DB.meta.stable, admin: !!(ok && p.admin), me: ok && p.sid ? publicUser(DB.users[p.sid]) : null, mymail: ok && p.sid ? myMail(p.sid) : [] });
        if (ok) login(c, p);
        break;
      }
      case 'signup': {
        const sid = String(m.sid || '').trim(), name = String(m.name || '').trim(), pw = String(m.pw || ''), nick = String(m.nick || '').trim();
        const info = parseSid(sid);
        if (!info) return send(c, { t: 'autherr', where: 'signup', msg: '학번을 확인하세요. 5자리(예: 20319)이고 학년은 1~3학년, 반은 1~7반, 번호는 1~19번이어야 합니다.' });
        if (DB.users[sid] && !isApproved(DB.users[sid])) return send(c, { t: 'autherr', where: 'signup', msg: '이미 가입을 요청한 학번입니다. 관리자가 승인하면 로그인할 수 있습니다.' });
        if (nick) { const ne = nickError(nick, sid); if (ne) return send(c, { t: 'autherr', where: 'signup', msg: ne }); }
        if ((c.signups = (c.signups || 0) + 1) > 5) return send(c, { t: 'autherr', where: 'signup', msg: '가입 요청을 너무 많이 보냈습니다. 잠시 후 다시 시도하세요.' });
        if (!/^[가-힣A-Za-z ]{2,12}$/.test(name)) return send(c, { t: 'autherr', where: 'signup', msg: '이름은 한글 또는 영문 2~12자로 입력하세요.' });
        // 2학년만, 그리고 관리자가 올린 학생 명단에 학번과 이름이 맞는 사람만 받는다 (명단이 비어 있으면 학년만 본다)
        if (info.grade !== 2) return send(c, { t: 'autherr', where: 'signup', msg: '⛔ 양정고등학교 2학년 학생이 아닙니다. 2학년만 가입할 수 있습니다.' });
        const rc = rosterCheck(sid, name);
        if (rc === 'mismatch') return send(c, { t: 'autherr', where: 'signup', msg: '⚠️ 학번과 이름이 학생 명단과 맞지 않습니다. 학번과 실명을 다시 확인하세요.' });
        if (rc === 'unknown') return send(c, { t: 'autherr', where: 'signup', msg: '⛔ 양정고등학교 2학년 학생이 아닙니다. 학생 명단에 없는 학번이라 가입할 수 없습니다. 학번을 다시 확인하세요.' });
        if (pw.length < 4 || pw.length > 64) return send(c, { t: 'autherr', where: 'signup', msg: '비밀번호는 4자 이상이어야 합니다.' });
        if (DB.users[sid]) return send(c, { t: 'autherr', where: 'signup', msg: '이미 가입된 학번입니다. 로그인하세요.' });
        const salt = crypto.randomBytes(16).toString('hex');
        const sb = settings().startBal;
        const nu = { sid, name, grade: info.grade, cls: info.cls, num: info.num, salt, hash: hashPw(pw, salt), bal: sb, start: sb, stats: newStats(), hist: [], sessions: [], created: Date.now(), approved: false };
        if (nick) nu.nick = nick;
        const inviter = typeof m.ref === 'string' && m.ref.length <= 20 ? byInv(m.ref) : null; if (inviter) nu.ref = inviter.sid;
        DB.users[sid] = nu; store.saveUser(nu); c.waitSid = sid;
        send(c, { t: 'signupwait', msg: '가입 요청을 보냈습니다. 관리자가 승인하면 로그인할 수 있습니다.' });
        const note = { t: 'reqnew', name: nu.name, sid }; for (const o of admins()) send(o, note); notifyAdmins('가입 신청', nu.name + ' (' + sid + ') 학생이 가입을 신청했습니다.', 'req-' + sid);
        scheduleUsers();
        break;
      }
      case 'rostchk': {
        if ((c.rcs = (c.rcs || 0) + 1) > 80) return;
        const sid = String(m.sid || '').trim(), name = String(m.name || '').trim();
        return send(c, { t: 'rostchk', sid, name, st: !parseSid(sid) || name.length < 2 ? 'off' : parseSid(sid).grade !== 2 ? 'grade' : rosterCheck(sid, name) });
      }
      case 'lotto': { if (!u) return; return send(c, lottoState(u)); }
      case 'lottoclaim': { if (!u) return; const r = claimLotto(u, String(m.id || '')); send(c, Object.assign({ t: 'lottoclaimed', id: m.id }, r)); if (r.ok) send(c, lottoState(u)); return; }
      case 'lottobuy': {
        if (!u) return; const err = msg => send(c, { t: 'lottoerr', msg });
        if (u.practice) return err('연습 계정은 로또를 살 수 없습니다.');
        const cf = lcfg(); if (!cf.on) return err('지금은 로또를 팔지 않습니다.');
        const n = Array.isArray(m.nums) ? [...new Set(m.nums.map(x => Math.floor(+x)))].filter(x => x >= 1 && x <= LOTTO_N) : [];
        if (n.length !== 4) return err('1~' + LOTTO_N + ' 중 서로 다른 숫자 4개를 고르세요.');
        if (u.pending) return err('판이 끝난 뒤에 살 수 있습니다.');
        const id = curDrawId(), price = cf.price;
        if (drawTime(id) - Date.now() < 15000) return err('추첨 직전이라 지금은 살 수 없습니다. 추첨이 끝나면 다음 회차를 사세요.');
        if ((u.lotto || []).filter(t => t.d === id).length >= cf.max) return err('한 회차에 ' + cf.max + '장까지만 살 수 있습니다.');
        if (u.bal < price) return err('포인트가 모자랍니다. (한 장 ' + price.toLocaleString() + 'P)');
        u.bal -= price; const t = { id: 'L' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), d: id, n: n.sort((a, b) => a - b), p: price, at: Date.now() };
        u.lotto = (u.lotto || []).concat([t]).slice(-30);
        logEv(u, 'take', '로또 ' + id + ' 구매 (' + t.n.join('·') + ') −' + price.toLocaleString() + 'P', -price);
        store.saveUser(u); pushBal(u.sid, {}); send(c, Object.assign(lottoState(u), { bought: pubTk(t) }));
        scheduleUsers(); scheduleRank(); pushLottoAdm();
        break;
      }
      case 'lottoedit': { // 추첨 전이면 산 로또의 번호를 바꿀 수 있다 (돈은 그대로)
        if (!u) return; const err = msg => send(c, { t: 'lottoerr', msg });
        const t = (u.lotto || []).find(x => x.id === String(m.id || ''));
        if (!t) return err('그 로또를 찾을 수 없습니다.');
        const id = curDrawId();
        if (t.d !== id || (lottoDraws()[t.d] && lottoDraws()[t.d].done)) return err('이미 추첨한 회차의 로또는 바꿀 수 없습니다.');
        if (drawTime(id) - Date.now() < 15000) return err('추첨 직전이라 지금은 번호를 바꿀 수 없습니다.');
        const n = Array.isArray(m.nums) ? [...new Set(m.nums.map(x => Math.floor(+x)))].filter(x => x >= 1 && x <= LOTTO_N) : [];
        if (n.length !== 4) return err('1~' + LOTTO_N + ' 중 서로 다른 숫자 4개를 고르세요.');
        const old = t.n.join('·'); t.n = n.sort((a, b) => a - b); t.ed = (t.ed || 0) + 1;
        logEv(u, 'info', '로또 ' + id + ' 번호 수정 (' + old + ' → ' + t.n.join('·') + ')', 0);
        store.saveUser(u); send(c, Object.assign(lottoState(u), { edited: pubTk(t) })); pushLottoAdm();
        break;
      }
      case 'mgrlinkchk': {
        const l = findLink(m.tok);
        return send(c, { t: 'mgrlinkchk', ok: !!l, slot: l ? nextMgrId() : '', exp: l ? l.exp : 0, replaces: '' });
      }
      case 'mgrapply': {
        const sid = String(m.sid || '').trim(), name = String(m.name || '').replace(/\s/g, ''), pw = String(m.pw || '');
        const err = msg => send(c, { t: 'mgrapplyres', ok: false, msg });
        if ((c.mgrTries = (c.mgrTries || 0) + 1) > 8) return err('너무 많이 시도했습니다. 페이지를 새로 고친 뒤 다시 하세요.');
        if (!parseSid(sid)) return err('학번을 확인하세요. 5자리(예: 20319)입니다.');
        if (!/^[가-힣]{2,5}$/.test(name)) return err('이름은 본명(한글 2~5자)으로 적어 주세요. 닉네임은 안 됩니다.');
        if (DB.users[sid] && DB.users[sid].name.replace(/\s/g, '') !== name) return err('이 학번으로 가입한 학생의 실명과 다릅니다. 본명을 정확히 적어 주세요.');
        if (m.tok) {
          const l = findLink(m.tok); if (!l) return err('이 임명 링크는 이미 쓰였거나, 기간이 끝났거나, 취소되었습니다. master 에게 새 링크를 받으세요.');
          if (pw.length < 4 || pw.length > 64) return err('비밀번호는 4자 이상으로 정하세요.');
          const salt = crypto.randomBytes(16).toString('hex'), r = { id: 'mr' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), sid, name, salt, hash: hashPw(pw, salt), at: Date.now(), st: 'wait', via: 'link' };
          l.used = Date.now(); store.saveMeta('mgrLinks', DB.meta.mgrLinks); l.slot = addMgr();
          DB.meta.mgrReqs = mgrReqs().concat([r]).slice(-40);
          assignSlot(l.slot, r, null); r.st = 'ok'; r.slot = l.slot; r.dt = Date.now(); delete r.salt; delete r.hash; store.saveMeta('mgrReqs', DB.meta.mgrReqs);
          notifyMaster('manager 임명', name + ' (' + sid + ') 이(가) 임명 링크로 ' + l.slot + ' 권한을 받았습니다.');
          const token = issueToken({ admin: true, aid: l.slot });
          send(c, { t: 'mgrapplyres', ok: true, done: true, slot: l.slot, msg: l.slot + ' 권한을 받았습니다! 다음부터 아이디 [' + l.slot + '] 와 방금 정한 비밀번호로 로그인하세요.' });
          send(c, { t: 'authok', token, admin: true, aid: l.slot, role: adminRole(l.slot), me: null });
          login(c, { admin: true, aid: l.slot }); pushPerms(); pushAdminsOnline(); return;
        }
        const old = mgrReqs().filter(r => r.sid === sid).pop();
        if (old && old.st === 'ok' && old.slot && mgrInfo()[old.slot] && mgrInfo()[old.slot].sid === sid) {
          if (adminPwOk(old.slot, pw)) return send(c, { t: 'mgrapplyres', ok: true, done: true, slot: old.slot, msg: '승인되었습니다! 아이디 [' + old.slot + '] 와 신청할 때 정한 비밀번호로 로그인하세요.' });
          return err('이미 ' + old.slot + ' 자리로 승인된 학번입니다. 아이디 [' + old.slot + '] 로 로그인하세요. 비밀번호를 잊었으면 master 에게 바꿔 달라고 하세요.');
        }
        if (old && old.st === 'wait') return send(c, { t: 'mgrapplyres', ok: true, msg: '이미 신청했습니다. master 가 승인할 때까지 기다리세요. 승인된 뒤 같은 학번·이름·비밀번호로 다시 신청하면 로그인 아이디를 알려 줍니다.' });
        if (pw.length < 4 || pw.length > 64) return err('비밀번호는 4자 이상으로 정하세요.');
        const salt = crypto.randomBytes(16).toString('hex');
        const r = { id: 'mr' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), sid, name, salt, hash: hashPw(pw, salt), at: Date.now(), st: 'wait' };
        DB.meta.mgrReqs = mgrReqs().filter(x => !(x.sid === sid && x.st !== 'ok')).concat([r]).slice(-40); store.saveMeta('mgrReqs', DB.meta.mgrReqs);
        notifyMaster('manager 등록 신청', name + ' (' + sid + ') 이(가) manager 등록을 신청했습니다.');
        pushPerms();
        return send(c, { t: 'mgrapplyres', ok: true, msg: '신청했습니다. master 가 승인하면 들어갈 수 있습니다. 승인된 뒤 이 창에서 같은 학번·이름·비밀번호로 다시 신청하면 로그인 아이디를 알려 줍니다.' });
      }
      case 'login': {
        if (c.fails >= 10) return send(c, { t: 'autherr', where: 'login', msg: '시도 횟수를 넘었습니다. 페이지를 새로 고친 뒤 다시 시도하세요.' });
        const id = String(m.id || '').trim(), pw = String(m.pw || '');
        if (isAdminId(id) && adminPwOk(id, pw)) {
          const token = issueToken({ admin: true, aid: id });
          send(c, { t: 'authok', token, admin: true, aid: id, role: adminRole(id), me: null });
          login(c, { admin: true, aid: id }); return;
        }
        const tu = DB.users[id];
        if (!tu || !eqHex(hashPw(pw, tu.salt), tu.hash)) { c.fails++; return send(c, { t: 'autherr', where: 'login', msg: '학번 또는 비밀번호가 맞지 않습니다.' }); }
        if (!isApproved(tu)) { c.waitSid = tu.sid; return send(c, { t: 'autherr', where: 'login', msg: '아직 관리자가 가입을 승인하지 않았습니다. 승인되면 로그인할 수 있습니다.' }); }
        const token = issueToken({ sid: id });
        send(c, { t: 'authok', token, admin: false, me: publicUser(tu), mymail: myMail(id) });
        login(c, { sid: id });
        break;
      }
      case 'typing': {
        if (!u) break; const ch = chatOf(u.sid); if (!ch || !ch.open) break;
        if (Date.now() - (c.typedAt || 0) < 800) break; c.typedAt = Date.now();
        for (const o of admins()) send(o, { t: 'typing', sid: u.sid });
        break;
      }
      case 'noticeack': {
        if (!u) break; const id = String(m.id || '');
        if (notices().some(n => n.id === id) && !(u.nack || []).includes(id)) { u.nack = (u.nack || []).filter(x => notices().some(n => n.id === x)).concat([id]); store.saveUser(u); scheduleNotices(); }
        break;
      }
      case 'logout': {
        if (typeof m.token === 'string') {
          const h = sha(m.token); tokens.delete(h);
          if (u) { u.sessions = (u.sessions || []).filter(x => x !== h); store.saveUser(u); }
          if (c.admin) { DB.meta.adminSessions = (DB.meta.adminSessions || []).filter(x => x.split(':')[0] !== h); store.saveMeta('adminSessions', DB.meta.adminSessions); }
        }
        const wasAdmin = c.admin; c.sid = null; c.admin = false; c.aid = null; c.role = null; c.presence = null; scheduleUsers(); if (wasAdmin) pushAdminsOnline();
        break;
      }
      case 'presence': {
        if (!u || !m.p || typeof m.p !== 'object' || JSON.stringify(m.p).length > 2048) return;
        c.presence = m.p; scheduleUsers();
        break;
      }
      case 'bet': {
        if (!u) return;
        const bet = Math.floor(+m.bet), g = String(m.g);
        if (!GAMES.includes(g) || !(bet >= 1)) return send(c, { t: 'betno', msg: '베팅 금액을 확인하세요.' });
        // 끝나지 않은 판이 남아 있으면 새로 거는 창이 이긴다: 남은 판은 정리하고(미리 정해진 결과가 있으면 그대로, 없으면 베팅 반환)
        // 그 판을 연 다른 창에는 판이 취소됐다고 알린다. (다른 탭 · 백그라운드 앱에서 멈춘 판 때문에 막히지 않게)
        if (u.pending) { const old = u.pending.conn; abandonRound(u); if (old !== c.id) for (const o of conns) if (o.id === old) send(o, { t: 'roundvoid' }); }
        if (chatOf(u.sid) && chatOf(u.sid).open) return send(c, { t: 'betno', msg: '관리자와 대화 중에는 게임을 할 수 없습니다.' });
        const pz = (DB.meta.cfg && DB.meta.cfg.paused) || {};
        if (!u.practice && (pz.all || (pz.games && pz.games[g]))) return send(c, { t: 'betno', msg: pz.all ? '지금은 관리자가 모든 게임을 멈춰 두었습니다.' : '지금은 관리자가 이 게임을 멈춰 두었습니다.' });
        if (loanExpired(u)) return send(c, { t: 'betno', msg: '대출 사용 기간(6시간)이 끝났습니다. 대출 탭에서 갚아야 게임을 할 수 있습니다.', loan: true });
        if (bet > u.bal) return send(c, { t: 'betno', msg: '보유 포인트가 부족합니다.', bal: u.bal });
        const rid = crypto.randomBytes(5).toString('hex');
        u.bal -= bet; u.pending = { g, bet, conn: c.id, t: Date.now(), rid };
        store.saveUser(u); send(c, { t: 'betok', bal: u.bal, rid }); for (const o of userConns(u.sid)) if (o !== c) send(o, { t: 'bal', bal: u.bal, stats: u.stats });
        scheduleUsers();
        break;
      }
      case 'betadd': {
        if (!u || !u.pending || u.pending.g !== 'blackjack' || u.pending.added) return send(c, { t: 'betaddno', msg: '추가 베팅을 할 수 없습니다.' });
        const amt = Math.floor(+m.amount);
        if (!(amt >= 1) || amt > u.pending.bet || amt > u.bal) return send(c, { t: 'betaddno', msg: '더블을 하려면 같은 금액이 더 있어야 합니다.' });
        u.bal -= amt; u.pending.bet += amt; u.pending.added = true; store.saveUser(u);
        send(c, { t: 'betaddok', bal: u.bal, bet: u.pending.bet }); scheduleUsers();
        break;
      }
      case 'betcancel': {
        if (u && u.pending && u.pending.conn === c.id && !u.pending.commit && (!m.rid || m.rid === u.pending.rid)) abandonRound(u);
        break;
      }
      case 'settle': {
        if (!u || !u.pending) return;
        if (m.rid && u.pending.rid && m.rid !== u.pending.rid) return; // 이미 정리된 예전 판의 결과는 무시
        const { g, bet } = u.pending;
        let pay = Math.max(0, Math.floor(+m.pay || 0));
        pay = Math.min(pay, Math.floor(bet * MAX_MULT[g]));
        finishRound(u, pay, !!m.manip, +m.d || 0, m.winner);
        break;
      }
      // 결과가 시작할 때 정해지는 게임은 결과를 미리 맡겨 둔다. 판 도중에 나가면 이 결과대로 정산한다.
      case 'commit': {
        if (!u || !u.pending || u.pending.conn !== c.id || (m.rid && m.rid !== u.pending.rid)) return;
        const { g, bet } = u.pending;
        u.pending.commit = { pay: Math.min(Math.max(0, Math.floor(+m.pay || 0)), Math.floor(bet * MAX_MULT[g])), manip: !!m.manip, d: +m.d || 0, winner: Number.isInteger(m.winner) ? m.winner : undefined };
        break;
      }
      case 'mail': {
        if (!u) return;
        const body = String(m.body || '').trim().slice(0, 1000);
        if (!body) return;
        if (Date.now() - c.last < 3000) return send(c, { t: 'mailerr', msg: '잠시 후 다시 보내 주세요.' });
        c.last = Date.now();
        const mm = { id: crypto.randomBytes(8).toString('hex'), sid: u.sid, name: u.name, cls: u.cls, num: u.num, grade: u.grade, body, t: Date.now(), read: false };
        DB.mail[mm.id] = mm; store.saveMail(mm);
        send(c, { t: 'mailok', mymail: myMail(u.sid) }); pushMail();
        notifyAdmins('새 건의', disp(u) + ' (' + u.sid + '): ' + body.slice(0, 120), 'mail-' + mm.id);
        break;
      }
      case 'rank': send(c, rankData(c.admin)); break;
      case 'room': {
        if (!u) break; const op = String(m.op || ''); const err = msg => send(c, { t: 'roomerr', msg });
        const guard = g => {
          if (chatOf(u.sid) && chatOf(u.sid).open) return '관리자와 대화 중에는 참가할 수 없습니다.';
          const pz = (DB.meta.cfg && DB.meta.cfg.paused) || {}; if (!u.practice && (pz.all || (pz.games && pz.games[g]))) return '지금은 관리자가 이 게임을 멈춰 두었습니다.';
          if (loanExpired(u)) return '대출 사용 기간(6시간)이 끝났습니다. 대출 탭에서 갚아야 게임을 할 수 있습니다.';
          if (roomOf(u.sid)) return '이미 참가 중인 방이 있습니다.';
          return '';
        };
        if (op === 'create') {
          const g = m.g === 'snail' ? 'snail' : 'horse', min = Math.floor(+m.min), bet = Math.floor(+m.bet); const e = guard(g); if (e) return err(e);
          if (!(min >= ROOM_MIN)) return err('최소 베팅금은 ' + ROOM_MIN + 'P 이상이어야 합니다.');
          if (min > u.bal) return err('최소 베팅금은 내 보유 포인트(' + u.bal.toLocaleString() + 'P)까지만 정할 수 있습니다.');
          if (!(bet >= min)) return err('내 베팅금은 최소 베팅금 이상이어야 합니다.');
          if (bet > u.bal) return err('보유 포인트가 부족합니다.');
          u.bal -= bet; u.roomStake = bet; store.saveUser(u);
          const r = { id: 'r' + (++roomSeq) + Date.now().toString(36), g, host: u.sid, min, players: [{ sid: u.sid, bet }], state: 'wait', waitUntil: Date.now() + ROOM_WAIT };
          ROOMS.set(r.id, r); roomArm(r); pushBal(u.sid, {}); pushRooms(); scheduleUsers(); break;
        }
        if (op === 'join') {
          const r = ROOMS.get(String(m.id)); if (!r || r.state !== 'wait') return err('이미 시작했거나 없어진 방입니다.');
          const e = guard(r.g); if (e) return err(e);
          if (r.players.length >= ROOM_CAP[r.g]) return err('방이 가득 찼습니다.');
          const bet = Math.floor(+m.bet); if (!(bet >= r.min)) return err('이 방의 최소 베팅금은 ' + r.min.toLocaleString() + 'P입니다.');
          if (bet > u.bal) return err('보유 포인트가 부족합니다.');
          u.bal -= bet; u.roomStake = bet; store.saveUser(u); r.players.push({ sid: u.sid, bet }); r.note = ''; pushBal(u.sid, {});
          if (r.players.length >= ROOM_CAP[r.g]) raceStart(r); else pushRooms(); scheduleUsers(); break;
        }
        const r = roomOf(u.sid); if (!r) return err('참가 중인 방이 없습니다.');
        if (op === 'leave') { if (r.state === 'race') return err('경주가 시작되어 나갈 수 없습니다.'); roomLeave(u); break; }
        if (op === 'start') { if (r.host !== u.sid) return err('방장만 시작을 요청할 수 있습니다.'); if (r.state !== 'wait') break; if (r.players.length < 2) return err('두 명 이상 모여야 시작할 수 있습니다.'); voteStart(r, 'host'); break; }
        if (op === 'vote') { if (r.state !== 'vote') break; const v = r.vote; v.yes = v.yes.filter(x => x !== u.sid); v.no = v.no.filter(x => x !== u.sid); (m.yes ? v.yes : v.no).push(u.sid); pushRooms(); voteCheck(r); break; }
        break;
      }
      // 학생끼리 송금: 보낸 돈의 90% 는 수수료로 사라지고, 받는 사람은 10% 만 받는다
      case 'xferchk': {
        if (!u) return; const to = String(m.to || '').trim(), tu = DB.users[to];
        const ok = tu && isApproved(tu) && !tu.practice && to !== u.sid;
        return send(c, { t: 'xferchk', to, ok: !!ok, who: ok ? tu.grade + '학년 ' + tu.cls + '반 ' + tu.num + '번 ' + disp(tu) : '', msg: to === u.sid ? '나에게는 보낼 수 없습니다.' : ok ? '' : '그 학번의 학생을 찾을 수 없습니다.' });
      }
      case 'xferhist': { if (!u) return; return send(c, { t: 'xferhist', list: xferLog().filter(e => e.f === u.sid || e.to === u.sid).slice(-50) }); }
      case 'unban': {
        if (!u) return; const err = msg => send(c, { t: 'loanerr', msg });
        const L = LENDER[String(m.k || '')]; if (!L) return;
        if (!u.loanBan) return err('대출 금지 상태가 아닙니다.');
        if (u.pending) return err('판이 끝난 뒤에 낼 수 있습니다.');
        u.banPaid = u.banPaid || {}; if (u.banPaid[L.k]) return err(L.name + '에는 이미 냈습니다.');
        const fee = banFee(L); if (u.bal < fee) return err(L.name + '에 낼 ' + fee.toLocaleString() + 'P가 모자랍니다. (보유 ' + u.bal.toLocaleString() + 'P)');
        u.bal -= fee; u.banPaid[L.k] = Date.now();
        logEv(u, 'take', L.name + '에 거래 재개 비용 ' + fee.toLocaleString() + 'P 냄', -fee);
        const left = LENDERS.filter(x => !u.banPaid[x.k]);
        let msg = '💸 ' + L.name + '에 ' + fee.toLocaleString() + 'P를 냈습니다. 남은 창구 ' + left.length + '곳';
        if (!left.length) { u.loanBan = null; u.banPaid = null; msg = '🔓 모든 창구에 냈습니다. 대출 금지가 풀려 다시 빌릴 수 있습니다!'; logEv(u, 'admin', '모든 대출소에 거래 재개 비용을 내서 대출 금지가 풀림', 0); notifyAdmins('대출 금지 해제', disp(u) + ' (' + u.sid + ') 이(가) 모든 대출소에 비용을 내고 대출 금지를 풀었습니다', 'loan'); }
        store.saveUser(u); pushBal(u.sid, {}); scheduleUsers();
        return send(c, { t: 'loanok', msg });
      }
      case 'xfer': {
        if (!u) return; const err = msg => send(c, { t: 'xfererr', msg });
        if (u.practice) return err('연습 계정은 송금할 수 없습니다.');
        const to = String(m.to || '').trim(), tu = DB.users[to], amt = Math.floor(+m.amount);
        if (to === u.sid) return err('나에게는 보낼 수 없습니다.');
        if (!tu || !isApproved(tu) || tu.practice) return err('그 학번의 학생을 찾을 수 없습니다.');
        if (!(amt >= XFER_MIN)) return err('최소 ' + XFER_MIN.toLocaleString() + 'P부터 보낼 수 있습니다.');
        if (u.pending) return err('판이 끝난 뒤에 보낼 수 있습니다.');
        if (amt > u.bal) return err('보유 포인트가 모자랍니다. (보유 ' + u.bal.toLocaleString() + 'P)');
        if ((c.xfers = (c.xfers || []).filter(t => Date.now() - t < 60000)).length >= 10) return err('너무 자주 보냈습니다. 잠시 후 다시 시도하세요.');
        c.xfers.push(Date.now());
        const rs = Array.isArray(m.reasons) ? [...new Set(m.reasons.map(String))].filter(x => XFER_REASONS.includes(x)) : [];
        if (!rs.length) return err('송금 사유를 하나 이상 고르세요.');
        const etc = String(m.etc || '').trim().replace(/\s+/g, ' ').slice(0, 100);
        if (rs.includes('기타 사유') && etc.length < 2) return err('기타 사유를 골랐으면 무슨 일인지 2자 이상 적어 주세요.');
        const reason = rs.filter(x => x !== '기타 사유').concat(rs.includes('기타 사유') ? ['기타: ' + etc] : []).join(', ');
        const got = Math.floor(amt * (100 - XFER_FEE) / 100), fee = amt - got;
        u.bal -= amt; tu.bal += got;
        logEv(u, 'xferout', disp(tu) + ' (' + tu.sid + ') 에게 송금 ' + amt.toLocaleString() + 'P · 수수료 ' + fee.toLocaleString() + 'P · 사유: ' + reason, -amt);
        logEv(tu, 'xferin', disp(u) + ' (' + u.sid + ') 이(가) 송금 · 수수료 떼고 ' + got.toLocaleString() + 'P 받음 · 사유: ' + reason, got);
        store.saveUser(u); store.saveUser(tu);
        DB.meta.xferFee = (DB.meta.xferFee || 0) + fee; store.saveMeta('xferFee', DB.meta.xferFee);
        const xe = { id: 'x' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), at: Date.now(), f: u.sid, fn: disp(u), to: tu.sid, tn: disp(tu), amt, got, fee, r: reason };
        DB.meta.xferLog = xferLog().concat([xe]).slice(-500); store.saveMeta('xferLog', DB.meta.xferLog);
        for (const a of admins()) send(a, { t: 'xferlog', e: xe, total: DB.meta.xferFee });
        for (const o of userConns(u.sid).concat(userConns(tu.sid))) send(o, { t: 'xfermine', e: xe });
        // 보낸 사람 신용 점수: 10만P마다 +1 (100만P → +10, 1000만P → +100), 최대 100점
        const cUp = Math.min(Math.floor(amt / 100000), 100 - creditOf(u)); if (cUp > 0) addCredit(u, cUp, '송금 ' + amt.toLocaleString() + 'P'); if (cUp > 0) store.saveUser(u);
        pushBal(u.sid, {}); pushBal(tu.sid, {});
        send(c, { t: 'xferok', to: tu.sid, who: disp(tu), amt, got, fee, cUp: Math.max(0, cUp) });
        for (const o of userConns(tu.sid)) send(o, { t: 'xferin', from: disp(u), amt, got, fee, reason });
        scheduleUsers(); scheduleRank();
        break;
      }
      case 'nick': {
        if (!u) return;
        const nick = String(m.nick || '').trim();
        if (nick === (u.nick || '')) return send(c, { t: 'nickerr', msg: nick ? '지금 쓰는 닉네임과 같습니다.' : '지금 닉네임이 없습니다.' });
        if (nick) { const ne = nickError(nick, u.sid); if (ne) return send(c, { t: 'nickerr', msg: ne }); }
        if (nick && u.pending) return send(c, { t: 'nickerr', msg: '판이 끝난 뒤에 바꿀 수 있습니다.' });
        if (nick && u.bal < NICK_COST) return send(c, { t: 'nickerr', msg: '닉네임을 바꾸려면 ' + NICK_COST.toLocaleString() + 'P가 필요합니다. (보유 ' + u.bal.toLocaleString() + 'P)' });
        const old = disp(u), cost = nick ? NICK_COST : 0; if (nick) { u.nick = nick; u.bal -= cost; } else delete u.nick;
        logEv(u, 'admin', '닉네임 변경: ' + old + ' → ' + disp(u), -cost); store.saveUser(u);
        for (const o of userConns(u.sid)) send(o, { t: 'nickok', nick: u.nick || '', cost });
        if (cost) pushBal(u.sid, {});
        scheduleUsers(); scheduleRank();
        break;
      }
      case 'loan': {
        if (!u) return;
        const L = LENDER[String(m.k || 'gold')]; if (!L) return;
        if (L.hidden && !darkOpen(u)) return send(c, { t: 'loanerr', msg: '그런 대출소는 없습니다.' });
        if (u.loanBan) return send(c, { t: 'loanerr', msg: '심연 캐피탈 빚을 남기고 파산한 기록이 있어 어떤 대출소도 돈을 빌려주지 않습니다. 친구 초대 보상과 출석 보너스로만 다시 시작할 수 있습니다.' });
        u.loanBy = u.loanBy || {};
        const cur = u.loanBy[L.k];
        checkLate(u);
        if (cur && Date.now() - cur.at > LOAN_TERM) return send(c, { t: 'loanerr', msg: L.name + '의 대출은 만기가 지났습니다. 먼저 갚아야 더 빌릴 수 있습니다.' });
        if (creditOf(u) < L.min && L.min < 25) return send(c, { t: 'loanerr', msg: L.name + '은(는) 신용 점수 ' + L.min + '점 이상에게만 빌려줍니다. 지금 ' + creditOf(u) + '점입니다. (친구 초대나 빚을 제때 갚으면 점수가 오릅니다)' });
        if (creditOf(u) < L.min) return send(c, { t: 'loanerr', msg: L.name + '은(는) 신용 등급 ' + gradeOf(L.min) + ' 이상에게만 빌려줍니다. (지금 ' + gradeOf(creditOf(u)) + '등급, ' + creditOf(u) + '점)' });
        if (u.pending) return send(c, { t: 'loanerr', msg: '판이 끝난 뒤에 빌릴 수 있습니다.' });
        if (Date.now() < nextLoanAt(u, L.k)) { const d = new Date(nextLoanAt(u, L.k)); return send(c, { t: 'loanerr', msg: L.name + '은(는) 하루에 한 번만 빌려줍니다. ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' 이후에 다시 빌릴 수 있습니다.' }); }
        const ti = Math.min(loanCount(u, L.k), L.rates.length - 1), rate = L.rates[ti], amount = Math.floor(+m.amount), avail = capOf(u, L) - (cur ? cur.principal : 0);
        if (!(amount >= LOAN_MIN)) return send(c, { t: 'loanerr', msg: '빌릴 금액을 ' + LOAN_MIN.toLocaleString() + 'P 이상으로 적으세요.' });
        if (amount > avail && L.cap) return send(c, { t: 'loanerr', msg: L.name + '은(는) 최대 ' + L.cap.toLocaleString() + 'P까지만 빌려줍니다. 지금 더 빌릴 수 있는 돈은 ' + Math.max(0, avail).toLocaleString() + 'P입니다.' });
        if (amount > avail) return send(c, { t: 'loanerr', msg: '한도를 넘었습니다. ' + gradeOf(creditOf(u)) + '등급이 ' + L.name + '에서 빌릴 수 있는 한도는 ' + capOf(u, L).toLocaleString() + 'P이고, 지금 더 빌릴 수 있는 돈은 ' + Math.max(0, avail).toLocaleString() + 'P입니다.' });
        const n = loanCount(u, L.k) + 1, at = Date.now();
        if (activeLoans(u).length) addCredit(u, -5, '빚이 있는데 또 대출');
        if (cur) {
          // 더 빌리기: 기한은 처음 빌린 때부터 그대로, 이자율은 새 단계로 전체 빚에 적용. 지금 이 순간의 빚은 (기존 빚 + 새로 빌린 돈)이 되도록 맞춘다.
          const old = debtOne(cur, at); cur.principal += amount; cur.rate = rate; cur.n = n; cur.adj = 0; cur.adj = Math.max(0, debtOne(cur, at) - (old + amount));
        } else u.loanBy[L.k] = { principal: amount, rate, at, n, lim: limitOf(u) };
        u.bal += amount;
        u.loans = (u.loans || []).concat([{ lender: L.k, principal: amount, rate, at }]);
        logEv(u, 'loan', L.name + ' ' + n + '번째 대출' + (cur ? ' · 더 빌림' : '') + ' (시간당 ' + Math.round(rate * 100) + '%)', amount);
        logNotif('대출 실행', disp(u) + ' (' + u.sid + ') · ' + L.name + ' ' + amount.toLocaleString() + 'P (' + n + '번째, 시간당 ' + Math.round(rate * 100) + '%)', 'loan-' + u.sid);
        store.saveUser(u); pushBal(u.sid, { loanMsg: cur ? L.name + '에서 ' + amount.toLocaleString() + 'P를 더 빌렸습니다. 이곳 빚 전체의 이자가 시간당 ' + Math.round(rate * 100) + '%가 되었고, 기한은 그대로입니다.' : L.name + '에서 ' + amount.toLocaleString() + 'P를 빌렸습니다. 6시간 안에 쓸 수 있고, 이자는 시간당 ' + Math.round(rate * 100) + '%입니다.' }); scheduleUsers(); scheduleRank();
        break;
      }
      case 'bkcancel': {
        if (!u) return;
        const b = bkMine(u.sid);
        if (!b || b.st !== 'wait') return send(c, { t: 'loanerr', msg: '취소할 파산 신청이 없습니다. 이미 관리자가 결정했을 수 있습니다.' });
        b.st = 'cancel'; b.doneAt = Date.now(); store.saveMeta('bk', DB.meta.bk);
        logEv(u, 'admin', '파산 신청 취소', 0); store.saveUser(u);
        pushBk(u.sid); send(c, { t: 'loanok', msg: '파산 신청을 취소했습니다. 빚은 그대로 남아 있습니다.' });
        notifyAdmins('파산 신청 취소', disp(u) + ' (' + u.sid + ') 이(가) 파산 신청을 스스로 취소했습니다.', 'bk-' + b.id);
        break;
      }
      case 'bankrupt': {
        if (!u) return; // 연습 계정도 암흑 루트까지 시험해 볼 수 있게 파산 신청을 받는다
        const mine = bkMine(u.sid);
        if (mine && mine.st === 'wait') return send(c, { t: 'loanerr', msg: '이미 파산을 신청했습니다. 관리자가 결정할 때까지 기다리세요.' });
        // 빚이 없어도 신용 점수 때문에 1~3번 창구 어디서도 못 빌리면 파산을 신청할 수 있다 (받아들여지면 4번 창구가 열린다)
        if (!activeLoans(u).length && !credStuck(u)) return send(c, { t: 'loanerr', msg: '갚을 빚이 없으면 파산을 신청할 수 없습니다. (신용 점수 때문에 어디서도 빌릴 수 없을 때는 빚이 없어도 신청할 수 있습니다)' });
        if (u.pending) return send(c, { t: 'loanerr', msg: '판이 끝난 뒤에 신청할 수 있습니다.' });
        const reason = String(m.reason || '').trim().slice(0, 700);
        const b = { id: crypto.randomBytes(5).toString('hex'), sid: u.sid, name: u.name, at: Date.now(), autoAt: Date.now() + BK_AUTO, reason, debt: debtOf(u), bal: u.bal, st: 'wait' };
        bkList().push(b); DB.meta.bk = bkList().slice(-200); store.saveMeta('bk', DB.meta.bk);
        logEv(u, 'admin', '파산 신청 (빚 ' + b.debt.toLocaleString() + 'P)', 0); store.saveUser(u);
        pushBk(u.sid); send(c, { t: 'loanok', msg: '파산을 신청했습니다. 5분 안에 관리자가 결정하지 않으면 자동으로 받아들여집니다. 받아들여지면 빚이 없어지는 대신 남은 돈과 신용 점수를 모두 잃습니다.' });
        notifyAdmins('파산 신청 (5분 뒤 자동 수락)', disp(u) + ' (' + u.sid + ') · 빚 ' + b.debt.toLocaleString() + 'P, 보유 ' + b.bal.toLocaleString() + 'P' + (reason ? '\n사유: ' + reason : '') + '\n5분 안에 아무도 결정하지 않으면 자동으로 받아들여집니다.', 'bk-' + b.id);
        break;
      }
      case 'repay': {
        const L = LENDER[String(m.k || 'gold')]; if (!u || !L || !(u.loanBy || {})[L.k]) return;
        if (u.pending) return send(c, { t: 'loanerr', msg: '판이 끝난 뒤에 갚을 수 있습니다.' });
        const ln = u.loanBy[L.k], d = debtOne(ln);
        if (u.bal < d) return send(c, { t: 'loanerr', msg: L.name + '에 갚을 돈이 부족합니다. 필요한 금액 ' + d.toLocaleString() + 'P, 보유 ' + u.bal.toLocaleString() + 'P' });
        checkLate(u); u.bal -= d; closeLoan(u, L.k, d); logEv(u, 'repay', L.name + ' 상환 (원금 ' + ln.principal.toLocaleString() + 'P + 이자)', -d); store.saveUser(u); pushBal(u.sid, { loanMsg: L.name + '에 대출금과 이자 ' + d.toLocaleString() + 'P를 갚았습니다.' }); scheduleUsers(); scheduleRank();
        break;
      }
      case 'chat': {
        if (!u) return; const ch = chatOf(u.sid); if (!ch || !ch.open) return;
        const body = String(m.body || '').trim().slice(0, 500); if (!body) return;
        ch.msgs.push({ from: 'user', body, t: Date.now() }); if (ch.msgs.length > 200) ch.msgs = ch.msgs.slice(-200);
        ch.unread = (ch.unread || 0) + 1; saveChat(u.sid, ch); pushChat(u.sid);
        notifyAdmins('1:1 메시지 답장', disp(u) + ' (' + u.sid + '): ' + body.slice(0, 120), 'chat-' + u.sid);
        break;
      }
      // ---- admin only ----
      case 'emit': {
        if (!c.admin || (m.topic !== 'rig' && m.topic !== 'cmd')) return;
        if (JSON.stringify(m.data || null).length > 16384) return;
        if (c.role !== 'master' && !permsOf(c.aid).rig) return send(c, { t: 'admack', ok: false, msg: c.aid + ' 계정에는 확률 조작 권한이 없습니다.' });
        if (m.topic === 'rig') { DB.meta.cfgBy = c.role === 'master' ? 'master' : (c.aid || 'master'); store.saveMeta('cfgBy', DB.meta.cfgBy); addRigLog(c, rigChanges(DB.meta.cfg, m.data)); if (c.role !== 'master') { const d = rigDiff(DB.meta.cfg, m.data); if (d.length) reportToMaster(c, '확률 조작 변경: ' + d.join(', ')); } DB.meta.cfg = m.data; store.saveMeta('cfg', m.data); const out = { t: 'msg', topic: 'rig', data: m.data }; for (const o of conns) send(o, out); }
        else { const to = m.data && m.data.to; if (m.data && to && (m.data.type === 'force' || m.data.type === 'live' || m.data.type === 'clearforce')) { const fb = DB.meta.forceBy = DB.meta.forceBy || {}; if (m.data.type === 'clearforce') { if (to === 'all') DB.meta.forceBy = {}; else delete fb[to]; } else fb[to] = c.role === 'master' ? 'master' : (c.aid || 'master'); store.saveMeta('forceBy', DB.meta.forceBy); }
          if (m.data && (m.data.type === 'force' || m.data.type === 'live' || m.data.type === 'clearforce')) addRigLog(c, [{ label: (to === 'all' ? '전체 학생' : rWho(to)) + ' · ' + (m.data.type === 'force' ? '다음 판' : m.data.type === 'live' ? '진행 중인 판' : '강제 명령'), f: '', t: m.data.type === 'clearforce' ? '강제 명령 취소' : m.data.want === 'win' ? '무조건 이기게' : m.data.want === 'lose' ? '무조건 지게' : String(m.data.want || '') }]); if (c.role !== 'master' && m.data) { const who = to === 'all' ? '전체 학생' : (DB.users[to] ? DB.users[to].name : to); const ty = m.data.type === 'force' ? '다음 판' : m.data.type === 'live' ? '진행 중인 판' : (m.data.type || ''); reportToMaster(c, who + ' ' + ty + ' ' + (m.data.want === 'win' ? '이기게' : m.data.want === 'lose' ? '지게' : '') + ' 명령'); } const out = { t: 'msg', topic: 'cmd', data: m.data }; for (const o of conns) if (o.sid && (to === 'all' || o.sid === to)) send(o, out); }
        break;
      }
      case 'adm': {
        if (!c.admin) return;
        const tu = DB.users[String(m.sid || '')];
        const ack = (ok, msg) => send(c, { t: 'admack', ok, msg });
        // manager 가 할 수 있는 것: 보기, 건의·1:1 메시지, 가입 승인, 함께 경주 승자 지정, 알림 등록, 자기 비밀번호. 나머지는 master 만.
        if (m.op === 'mgrperm') {
          if (c.role !== 'master') return ack(false, 'master 계정만 권한을 바꿀 수 있습니다.');
          const aid = String(m.aid || ''); if (!isAdminId(aid) || adminRole(aid) === 'master') return ack(false, '바꿀 수 없는 계정입니다.');
          const k = String(m.k || ''); if (!PERM_GROUPS[k]) return ack(false, '알 수 없는 권한입니다.');
          const all = Object.assign({}, DB.meta.mgrPerm || {}); all[aid] = Object.assign({}, all[aid] || {}, { [k]: !!m.on }); DB.meta.mgrPerm = all; store.saveMeta('mgrPerm', all);
          pushPerms(); return ack(true, aid + ' · ' + PERM_GROUPS[k].label + ' 권한을 ' + (m.on ? '켰습니다.' : '껐습니다.'));
        }
        if (m.op === 'mgrok' || m.op === 'mgrno' || m.op === 'mgrclear' || m.op === 'mgrdel') {
          if (c.role !== 'master') return ack(false, 'master 계정만 manager 를 등록할 수 있습니다.');
          if (m.op === 'mgrdel') {
            const aid = String(m.aid || ''); if (aid === 'master' || !mgrList().includes(aid)) return ack(false, '지울 수 없는 계정입니다.');
            const who = (mgrInfo()[aid] || {}).name;
            DB.meta.mgrList = mgrList().filter(x => x !== aid); store.saveMeta('mgrList', DB.meta.mgrList);
            const pws = Object.assign({}, DB.meta.adminPws || {}); delete pws[aid]; DB.meta.adminPws = pws; store.saveMeta('adminPws', pws);
            const mi = Object.assign({}, mgrInfo()); delete mi[aid]; DB.meta.mgrInfo = mi; store.saveMeta('mgrInfo', mi);
            const mp = Object.assign({}, DB.meta.mgrPerm || {}); delete mp[aid]; DB.meta.mgrPerm = mp; store.saveMeta('mgrPerm', mp);
            DB.meta.adminSessions = (DB.meta.adminSessions || []).filter(x => x.split(':')[1] !== aid); store.saveMeta('adminSessions', DB.meta.adminSessions);
            for (const [k, p] of tokens) if (p && p.aid === aid) tokens.delete(k);
            DB.meta.pushSubs = (DB.meta.pushSubs || []).filter(x => x.aid !== aid); store.saveMeta('pushSubs', DB.meta.pushSubs);
            for (const x of mgrReqs()) if (x.st === 'ok' && x.slot === aid) x.st = 'gone'; store.saveMeta('mgrReqs', DB.meta.mgrReqs);
            for (const o of admins()) if (o.aid === aid) { send(o, { t: 'admack', ok: false, msg: aid + ' 계정이 삭제되어 로그아웃됩니다.' }); setTimeout(() => { try { o.ws.close(4001); } catch (e) {} }, 200); }
            pushPerms(); pushAdminsOnline(); return ack(true, aid + (who ? ' (' + who + ')' : '') + ' 계정을 삭제했습니다. 다음에 임명하는 사람은 비어 있는 가장 작은 번호를 받습니다.');
          }
          if (m.op === 'mgrclear') {
            const slot = String(m.slot || ''); if (!mgrInfo()[slot]) return ack(false, '등록된 사람이 없습니다.');
            const who = mgrInfo()[slot].name; const mi = Object.assign({}, mgrInfo()); delete mi[slot]; DB.meta.mgrInfo = mi; store.saveMeta('mgrInfo', mi);
            pushPerms(); pushAdminsOnline(); return ack(true, slot + ' 자리에서 ' + who + ' 등록을 풀었습니다. 비밀번호도 바꿔 두세요.');
          }
          const r = mgrReqs().find(x => x.id === String(m.id || '')); if (!r || r.st !== 'wait') return ack(false, '이미 처리했거나 없는 신청입니다.');
          if (m.op === 'mgrno') { r.st = 'no'; r.dt = Date.now(); delete r.salt; delete r.hash; store.saveMeta('mgrReqs', DB.meta.mgrReqs); pushPerms(); return ack(true, r.name + ' 의 manager 신청을 거절했습니다.'); }
          const slot = addMgr();
          assignSlot(slot, r, c); r.st = 'ok'; r.slot = slot; r.dt = Date.now(); delete r.salt; delete r.hash; store.saveMeta('mgrReqs', DB.meta.mgrReqs);
          pushPerms(); pushAdminsOnline(); return ack(true, r.name + ' (' + r.sid + ') 을(를) ' + slot + ' 로 임명했습니다. 아이디 [' + slot + '] 와 본인이 정한 비밀번호로 들어옵니다.');
        }
        if (m.op === 'lottotest' && process.env.LOTTO_TEST) { runLottoDraw(curDrawId()); return ack(true, 'test draw'); }
        if (m.op === 'lottoexpire' && process.env.LOTTO_TEST) { const ld = lastDraw(); if (ld) { lottoDraws()[ld.id].at -= LOTTO_CLAIM_MS + 1000; expireLotto(ld.id); } return ack(true, 'expired'); }
        if (m.op === 'lottorig') {
          if (c.role !== 'master') return ack(false, 'master 계정만 로또를 조작할 수 있습니다.');
          const mode = ['random', 'fixed', 'nojack', 'min', 'max'].includes(m.mode) ? m.mode : 'random'; const r = { mode };
          if (mode === 'fixed') { const n = Array.isArray(m.nums) ? [...new Set(m.nums.map(x => Math.floor(+x)))].filter(x => x >= 1 && x <= LOTTO_N) : []; if (n.length !== 4) return ack(false, '1~' + LOTTO_N + ' 중 서로 다른 숫자 4개를 고르세요.'); r.nums = n.sort((a, b) => a - b); }
          DB.meta.lottoRig = r; store.saveMeta('lottoRig', r); pushLottoAdm();
          const lab = { random: '조작 없음 (무작위)', fixed: '당첨 번호를 ' + (r.nums || []).join(' · ') + '(으)로 정함', nojack: '1등이 나오지 않게', min: '당첨금이 가장 적게 나가게', max: '당첨금이 가장 많이 나가게' };
          addRigLog(c, [{ label: '다음 로또 추첨', f: '', t: lab[mode] }]);
          if (mode === 'random') return ack(true, '로또 조작을 취소했습니다. 다음 추첨은 무작위로 뽑습니다.');
          return ack(true, '다음 로또 추첨: ' + lab[mode] + '. 추첨이 끝나면 자동으로 무작위로 돌아갑니다. 되돌리려면 [조작 취소]를 누르세요.');
        }
        if (m.op === 'roster') {
          if (c.role !== 'master') return ack(false, 'master 계정만 명단을 바꿀 수 있습니다.');
          const r = {}; for (const line of String(m.text || '').slice(0, 20000).split(/\r?\n/)) { const x = /(\d{5})\s*([가-힣]{2,5})/.exec(line.replace(/[\uFF10-\uFF19]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))); if (x && parseSid(x[1])) r[x[1]] = x[2]; }
          DB.meta.roster = r; store.saveMeta('roster', r); pushRoster(); scheduleUsers();
          return ack(true, '학생 명단을 저장했습니다: ' + Object.keys(r).length + '명. 이제 회원가입 때 학번과 이름을 이 명단과 비교합니다.');
        }
        if (m.op === 'mgrlink' || m.op === 'mgrlinkdel') {
          if (c.role !== 'master') return ack(false, 'master 계정만 임명 링크를 만들 수 있습니다.');
          if (m.op === 'mgrlinkdel') { DB.meta.mgrLinks = (DB.meta.mgrLinks || []).filter(l => l.id !== String(m.id || '')); store.saveMeta('mgrLinks', DB.meta.mgrLinks); pushPerms(); return ack(true, '임명 링크를 취소했습니다. 그 링크는 이제 쓸 수 없습니다.'); }
          const slot = '';
          const tok = crypto.randomBytes(12).toString('hex');
          const l = { id: 'ml' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), h: sha(tok), slot, at: Date.now(), exp: Date.now() + MLINK_MS };
          DB.meta.mgrLinks = (DB.meta.mgrLinks || []).filter(x => !x.used && x.exp > Date.now()).concat([l]).slice(-10); store.saveMeta('mgrLinks', DB.meta.mgrLinks);
          send(c, { t: 'mgrlinkok', id: l.id, slot, exp: l.exp, tok });
          pushPerms(); return ack(true, 'manager 임명 링크를 만들었습니다. 쓰는 사람은 다음 번호의 manager 가 됩니다. 24시간 동안 한 번만 쓸 수 있습니다.');
        }
        if (m.op === 'mgrpw') {
          if (c.role !== 'master') return ack(false, 'master 계정만 manager 비밀번호를 바꿀 수 있습니다.');
          const aid = String(m.aid || ''); if (!isAdminId(aid) || adminRole(aid) === 'master') return ack(false, '바꿀 수 없는 계정입니다.');
          const np = String(m.pw || ''); if (np.length < 4 || np.length > 64) return ack(false, '새 비밀번호는 4자 이상이어야 합니다.');
          const salt = crypto.randomBytes(16).toString('hex'); DB.meta.adminPws = Object.assign({}, DB.meta.adminPws || {}, { [aid]: { salt, hash: hashPw(np, salt), at: Date.now() } }); store.saveMeta('adminPws', DB.meta.adminPws);
          // 그 manager 의 자동 로그인을 끊는다: 다음에 들어올 때 새 비밀번호를 써야 한다
          DB.meta.adminSessions = (DB.meta.adminSessions || []).filter(x => x.split(':')[1] !== aid); store.saveMeta('adminSessions', DB.meta.adminSessions);
          pushPerms(); return ack(true, aid + ' 비밀번호를 바꿨습니다. 그 계정은 다음 로그인부터 새 비밀번호를 써야 합니다.');
        }
        if (c.role !== 'master' && !ALWAYS_OK.includes(m.op)) { const pk = permFor(m.op); if (!pk || !permsOf(c.aid)[pk]) return ack(false, c.aid + ' 계정에는 이 권한이 없습니다. master 계정에 요청하세요.'); }
        if (c.role !== 'master') {
          if (m.op === 'roomwin') { const r = ROOMS.get(String(m.id)); const w = DB.users[String(m.sid || '')]; if (r) reportToMaster(c, '함께 경주 승자 지정: ' + (w ? w.name : '지정 풀기')); }
          if (m.op === 'approve' && tu) reportToMaster(c, tu.name + ' 가입 승인');
          if (m.op === 'approveall') reportToMaster(c, '가입 신청 모두 승인');
          if (m.op === 'adminpw') reportToMaster(c, '자기 비밀번호 변경');
          const pk = permFor(m.op); if (pk && !['approve', 'chat', 'roomwin'].includes(pk)) reportToMaster(c, PERM_GROUPS[pk].label + ': ' + m.op + (tu ? ' · ' + tu.name : '') + (m.amount ? ' · ' + m.amount + 'P' : ''));
        }
        if (m.op === 'userlog') { const lu = DB.users[String(m.sid || '')]; c.watch = lu ? lu.sid : null; if (lu) send(c, userLogMsg(lu)); return; }
        if (m.op === 'userlogclose') { c.watch = null; return; }
        if (m.op === 'mailreadall') {
          const touched = new Set();
          for (const mm of Object.values(DB.mail)) if (!mm.read) { mm.read = true; store.saveMail(mm); touched.add(mm.sid); }
          pushMail(); for (const sid of touched) for (const o of userConns(sid)) send(o, { t: 'mymail', mymail: myMail(sid) });
          return ack(true, touched.size ? '모든 건의를 읽음으로 표시했습니다.' : '안 읽은 건의가 없습니다.');
        }
        if (m.op === 'mailreply' || m.op === 'mailst') {
          const mm = DB.mail[String(m.id || '')]; if (!mm) return ack(false, '없는 건의입니다.');
          if (m.op === 'mailreply') { const t = String(m.text || '').trim().slice(0, 1000); mm.reply = t; mm.replyAt = t ? Date.now() : 0; mm.replyBy = c.aid; mm.read = true; }
          else { const st = String(m.st || ''); mm.st = ['fixing', 'done'].includes(st) ? st : ''; mm.read = true; }
          store.saveMail(mm); pushMail(); for (const o of userConns(mm.sid)) send(o, { t: 'mymail', mymail: myMail(mm.sid), news: m.op === 'mailreply' && mm.reply ? 'reply' : '' });
          return ack(true, m.op === 'mailreply' ? (mm.reply ? '답글을 달았습니다.' : '답글을 지웠습니다.') : '상태를 바꿨습니다.');
        }
        if (m.op === 'mailread' || m.op === 'maildel') {
          const mm = DB.mail[String(m.id || '')]; if (!mm) return ack(false, '없는 건의입니다.');
          if (m.op === 'mailread') { mm.read = !mm.read; store.saveMail(mm); } else { delete DB.mail[mm.id]; store.deleteMail(mm.id); }
          pushMail(); for (const o of userConns(mm.sid)) send(o, { t: 'mymail', mymail: myMail(mm.sid) });
          return;
        }
        if (m.op === 'settings') {
          const set = {}; let msg = '';
          if ('startBal' in m) { const sb = Math.floor(+m.startBal); if (!(sb >= 0 && sb <= 1e9)) return ack(false, '가입 지급 포인트를 확인하세요.'); set.startBal = sb; msg = '이제 새로 가입하는 학생은 ' + sb.toLocaleString() + 'P로 시작합니다.'; }
          if ('inviteReward' in m) { const ir = Math.floor(+m.inviteReward); if (!(ir >= 0 && ir <= 1e9)) return ack(false, '초대 보상을 확인하세요.'); set.inviteReward = ir; msg = '친구 초대 보상은 이제 ' + ir.toLocaleString() + 'P입니다.'; for (const o of authed()) if (o.sid) send(o, { t: 'invinfo', inviteReward: ir }); }
          if ('garnish' in m) { const gp = Math.floor(+m.garnish); if (!(gp >= 0 && gp <= 100)) return ack(false, '자동 상환 비율은 0~100%입니다.'); set.garnish = gp; msg = gp ? '빚이 있는 학생은 이제 딴 돈의 ' + gp + '%가 자동으로 상환됩니다.' : '자동 상환을 껐습니다.'; }
          if ('inviteCredit' in m) { const ic = Math.floor(+m.inviteCredit); if (!(ic >= 0 && ic <= 50)) return ack(false, '초대 신용 점수는 0~50점입니다.'); set.inviteCredit = ic; msg = ic ? '친구를 초대하면 이제 신용 점수가 ' + ic + '점 오릅니다.' : '친구 초대로는 신용 점수가 오르지 않습니다.'; }
          if ('ticker' in m) { set.ticker = !!m.ticker; msg = set.ticker ? '가짜 당첨 소식을 학생 화면에 띄웁니다.' : '가짜 당첨 소식을 껐습니다. 진짜 큰 당첨만 나옵니다.'; }
          if ('daily' in m) { const dv = Math.floor(+m.daily); if (!(dv >= 0 && dv <= 1e7)) return ack(false, '출석 보너스를 확인하세요.'); set.daily = dv; msg = dv ? '출석 보너스는 이제 ' + dv.toLocaleString() + 'P부터 시작합니다 (연속 출석하면 더 커짐).' : '출석 보너스를 껐습니다.'; }
          if ('cashback' in m) { const cb = Math.floor(+m.cashback); if (!(cb >= 0 && cb <= 100)) return ack(false, '캐시백은 0~100%입니다.'); set.cashback = cb; msg = cb ? '전날 잃은 포인트의 ' + cb + '%를 다음 날 출석할 때 돌려줍니다.' : '손실 캐시백을 껐습니다.'; }
          if ('ads' in m) { set.ads = !!m.ads; msg = set.ads ? '학생 게임 화면 양옆에 도박·대출 광고 배너를 띄웁니다.' : '광고 배너를 껐습니다.'; }
          if ('lottoPrice' in m) { const lp = Math.floor(+m.lottoPrice); if (!(lp >= 100 && lp <= 1e9)) return ack(false, '로또 가격은 100P 이상으로 정하세요.'); set.lottoPrice = lp; msg = '로또 한 장 가격을 ' + lp.toLocaleString() + 'P로 바꿨습니다.'; }
          if ('lottoMax' in m) { const lm = Math.floor(+m.lottoMax); if (!(lm >= 1 && lm <= 100)) return ack(false, '장수 제한은 1~100장입니다.'); set.lottoMax = lm; msg = '이제 한 사람이 한 회차에 ' + lm + '장까지 살 수 있습니다.'; }
          if ('lottoTax' in m) { const lt = Math.floor(+m.lottoTax); if (!(lt >= 0 && lt <= 100)) return ack(false, '세금은 0~100%입니다.'); set.lottoTax = lt; msg = '로또 당첨금 세금을 ' + lt + '%로 바꿨습니다.'; }
          for (const k of ['lottoP4', 'lottoP3', 'lottoP2']) if (k in m) { const v = Math.floor(+m[k]); if (!(v >= 0 && v <= 1e12)) return ack(false, '상금을 확인하세요.'); set[k] = v; msg = '로또 상금을 바꿨습니다.'; }
          if ('lottoOn' in m) { set.lottoOn = !!m.lottoOn; msg = set.lottoOn ? '로또 판매를 켰습니다.' : '로또 판매를 멈췄습니다. 이미 산 로또는 그대로 추첨합니다.'; }
          if ('dun' in m) { set.dun = !!m.dun; msg = set.dun ? '빚이 있는 학생에게 독촉 메시지를 보냅니다.' : '독촉 메시지를 껐습니다.'; }
          DB.meta.settings = Object.assign({}, DB.meta.settings || {}, set); store.saveMeta('settings', DB.meta.settings);
          if ('ads' in set) for (const c of conns) if (c.sid) send(c, { t: 'ads', on: set.ads });
          for (const o of admins()) send(o, { t: 'settings', settings: settings() });
          if (Object.keys(set).some(k => k.startsWith('lotto'))) for (const o of conns) if (o.sid && DB.users[o.sid]) send(o, lottoState(DB.users[o.sid]));
          return ack(true, msg || '저장했습니다.');
        }
        if (m.op === 'giveall') {
          const amt = Math.floor(+m.amount); const cls = +m.cls || 0; const take = !!m.take;
          if (!(amt > 0) || amt > 1e9) return ack(false, '금액을 확인하세요.');
          let n = 0;
          for (const x of approvedUsers()) { if (cls && x.cls !== cls) continue; const b0 = x.bal; x.bal = take ? Math.max(0, x.bal - amt) : x.bal + amt; n++; logEv(x, take ? 'take' : 'give', (cls ? cls + '반' : '전체') + ' ' + (take ? '회수' : '지급'), x.bal - b0); store.saveUser(x); adminPush(x, { by: 'admin', delta: x.bal - b0 }); store.saveUser(x); }
          scheduleUsers(); scheduleRank();
          return ack(true, (cls ? cls + '반' : '전체') + ' ' + n + '명 ' + (take ? '회수' : '지급') + ': ' + amt.toLocaleString() + 'P씩');
        }
        if (m.op === 'stablereset') { DB.meta.stable = freshStable(); store.saveMeta('stable', DB.meta.stable); const out = { t: 'stable', stable: DB.meta.stable }; for (const o of conns) send(o, out); return ack(true, '말·달팽이 전적을 초기화했습니다.'); }
        if (m.op === 'chatseen') { const ch = chatOf(String(m.sid || '')); if (ch && ch.unread) { ch.unread = 0; saveChat(String(m.sid), ch); const out = { t: 'chats', chats: chatsForAdmin() }; for (const o of admins()) send(o, out); } return; }
        if (m.op === 'delall') {
          if (String(m.confirm || '') !== '모두 삭제') return ack(false, '확인 문구가 맞지 않아 삭제하지 않았습니다.');
          const sids = Object.keys(DB.users);
          for (const sid of sids) { delete DB.users[sid]; store.deleteUser(sid); if (DB.meta['chat:' + sid]) { delete DB.meta['chat:' + sid]; store.saveMeta('chat:' + sid, null); } }
          for (const mm of Object.values(DB.mail)) { delete DB.mail[mm.id]; store.deleteMail(mm.id); }
          for (const [h, p] of tokens) if (p.sid) tokens.delete(h);
          for (const o of conns) if (o.sid) { send(o, { t: 'kicked' }); o.sid = null; }
          DB.meta.stable = freshStable(); store.saveMeta('stable', DB.meta.stable);
          pushMail(); for (const o of admins()) send(o, { t: 'chats', chats: chatsForAdmin() });
          ensurePractice(); scheduleUsers(); scheduleRank(); return ack(true, '학생 ' + sids.length + '명의 계정과 기록을 모두 삭제했습니다.');
        }
        if (m.op === 'roomwin') {
          const r = ROOMS.get(String(m.id)); if (!r) return ack(false, '없어진 방입니다.');
          if (r.state === 'race') return ack(false, '이미 출발해서 바꿀 수 없습니다.');
          const sid = String(m.sid || ''); if (sid && !r.players.some(p => p.sid === sid)) return ack(false, '이 방에 없는 학생입니다.');
          r.fix = r.fix === sid ? '' : sid; r.fixM = c.role === 'master'; pushRooms();
          return ack(true, r.fix ? (DB.users[r.fix] ? DB.users[r.fix].name : r.fix) + ' 학생이 이기도록 정했습니다.' : '승자 지정을 풀었습니다. 모두 같은 확률로 정해집니다.');
        }
        if (m.op === 'adminpw') {
          const np = String(m.pw || '');
          if (!adminPwOk(c.aid, String(m.cur || ''))) return ack(false, '지금 비밀번호가 맞지 않습니다.');
          if (np.length < 4 || np.length > 64) return ack(false, '새 비밀번호는 4자 이상이어야 합니다.');
          const salt = crypto.randomBytes(16).toString('hex'); DB.meta.adminPws = Object.assign({}, DB.meta.adminPws || {}, { [c.aid]: { salt, hash: hashPw(np, salt), at: Date.now() } }); store.saveMeta('adminPws', DB.meta.adminPws);
          return ack(true, c.aid + ' 계정 비밀번호를 바꿨습니다. 다음 로그인부터 새 비밀번호를 씁니다.');
        }
        if (m.op === 'notice') {
          const text = String(m.text || '').trim().slice(0, 500); if (text.length < 2) return ack(false, '공지 내용을 적으세요.');
          const to = m.to ? String(m.to) : ''; if (to && !DB.users[to]) return ack(false, '그 학생을 찾을 수 없습니다.');
          DB.meta.notices = notices().concat([{ id: 'n' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), text, at: Date.now(), to: to || undefined }]).slice(-60); store.saveMeta('notices', DB.meta.notices);
          pushNotices(); return ack(true, (to ? DB.users[to].name + ' 학생에게 개인 공지를' : '전체 공지를') + ' 보냈습니다. 접속하지 않았으면 다음에 들어올 때 봅니다.');
        }
        if (m.op === 'noticedel') {
          DB.meta.notices = notices().filter(n => n.id !== m.id); store.saveMeta('notices', DB.meta.notices);
          pushNotices(); return ack(true, '공지를 지웠습니다.');
        }
        if (m.op === 'approveall') { const list = Object.values(DB.users).filter(x => !isApproved(x)); for (const x of list) approve(x); scheduleUsers(); scheduleRank(); return ack(true, list.length ? list.length + '명의 가입을 승인했습니다.' : '기다리는 가입 요청이 없습니다.'); }
        if (m.op === 'pushsub') { const sub = m.sub; if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys) return ack(false, '알림 등록 정보가 올바르지 않습니다.');
          DB.meta.pushSubs = (DB.meta.pushSubs || []).filter(x => x.endpoint !== sub.endpoint).concat([{ endpoint: sub.endpoint, aid: c.aid || 'master', keys: { p256dh: String(sub.keys.p256dh || ''), auth: String(sub.keys.auth || '') } }]).slice(-30);
          store.saveMeta('pushSubs', DB.meta.pushSubs); return ack(true, '이 기기에서 알림을 받습니다.'); }
        if (m.op === 'pushunsub') { DB.meta.pushSubs = (DB.meta.pushSubs || []).filter(x => x.endpoint !== m.endpoint); store.saveMeta('pushSubs', DB.meta.pushSubs); return ack(true, '이 기기의 알림을 껐습니다.'); }
        if (m.op === 'pushtest') { notifyAdmins('알림 시험', '하우스 엣지 알리미가 잘 연결되었습니다.', 'test'); return ack(true, '시험 알림을 보냈습니다.'); }
        if (m.op === 'bkok' || m.op === 'bkno') {
          const b = bkList().find(x => x.id === m.id); if (!b) return ack(false, '없는 신청입니다.'); if (b.st !== 'wait') return ack(false, '이미 처리한 신청입니다.');
          const bu = DB.users[b.sid]; if (!bu) { b.st = 'no'; b.doneAt = Date.now(); store.saveMeta('bk', DB.meta.bk); pushBk(); return ack(false, '탈퇴한 학생입니다.'); }
          if (m.op === 'bkok' && bu.pending) return ack(false, '이 학생이 지금 게임 중입니다. 판이 끝난 뒤에 받아들이세요.');
          bkDecide(b, bu, m.op === 'bkok', c.aid || 'master');
          return ack(true, bu.name + ' 학생의 파산 신청을 ' + (b.st === 'ok' ? '받아들였습니다.' : '거절했습니다.'));
        }
        if (!tu) return ack(false, '없는 학생입니다.');
        if (m.op === 'approve') { if (isApproved(tu)) return ack(false, '이미 승인된 학생입니다.'); approve(tu); scheduleUsers(); scheduleRank(); return ack(true, tu.name + ' 학생의 가입을 승인했습니다.'); }
        if (m.op === 'chat') {
          const body = String(m.body || '').trim().slice(0, 500); if (!body) return;
          const ch = chatOf(tu.sid) || { open: false, msgs: [], unread: 0 };
          ch.open = true; ch.msgs.push({ from: 'admin', body, t: Date.now() }); if (ch.msgs.length > 200) ch.msgs = ch.msgs.slice(-200);
          saveChat(tu.sid, ch); pushChat(tu.sid); scheduleUsers(); return;
        }
        if (m.op === 'chatclose') {
          const ch = chatOf(tu.sid); if (!ch) return; ch.open = false; ch.unread = 0;
          ch.msgs.push({ from: 'system', body: '관리자가 대화를 끝냈습니다.', t: Date.now() });
          saveChat(tu.sid, ch); pushChat(tu.sid); scheduleUsers(); return ack(true, tu.name + ' 학생과의 대화를 끝냈습니다.');
        }
        // 대출 초기화: 지금 대출을 없애고, 단계(1차부터)를 처음으로 돌린다. 기록은 관리자 통계용으로 따로 보관.
        if (m.op === 'loanreset') {
          const cur = tu.loans || [];
          for (const l of cur) if (!l.repaidAt && !l.forgivenAt && activeLoans(tu).some(a => a.at === l.at)) l.forgivenAt = Date.now();
          tu.loansArchived = (tu.loansArchived || []).concat(cur).slice(-200); tu.loans = []; tu.loanBy = {}; tu.loan = null; tu.credit = 50; tu.loanBan = null; logEv(tu, 'admin', '관리자가 대출 초기화 (신용 점수 50)', 0);
          adminPush(tu, { by: 'admin', loanMsg: '관리자가 대출을 초기화했습니다' }); store.saveUser(tu); scheduleUsers(); scheduleRank();
          return ack(true, tu.name + ' 학생의 대출을 초기화했습니다. (빚 없음, 다음 대출 1차부터)');
        }
        if (m.op === 'forgive') { const act = activeLoans(tu); if (!act.length) return ack(false, '대출이 없습니다.'); for (const l of tu.loans || []) if (!l.repaidAt && act.some(a => a.at === l.at)) l.forgivenAt = Date.now(); tu.loanBy = {}; tu.loan = null; logEv(tu, 'admin', '관리자가 대출 없앰', 0); adminPush(tu, { by: 'admin', loanMsg: '관리자가 대출을 없앴습니다' }); store.saveUser(tu); scheduleUsers(); scheduleRank(); return ack(true, tu.name + ' 학생의 대출을 없앴습니다.'); }
        const amt = Math.floor(+m.amount);
        if (m.op === 'add' || m.op === 'sub' || m.op === 'set') {
          if (!(amt >= 0) || amt > 1e12) return ack(false, '금액을 확인하세요.');
          const before = tu.bal;
          tu.bal = m.op === 'add' ? tu.bal + amt : m.op === 'sub' ? Math.max(0, tu.bal - amt) : amt;
          logEv(tu, m.op === 'add' ? 'give' : m.op === 'sub' ? 'take' : 'admin', m.op === 'add' ? '관리자 지급' : m.op === 'sub' ? '관리자 회수' : '관리자가 포인트 설정', tu.bal - before);
          adminPush(tu, { by: 'admin', delta: tu.bal - before }); store.saveUser(tu); scheduleUsers(); scheduleRank();
          return ack(true, `${tu.name}: ${before.toLocaleString()}P → ${tu.bal.toLocaleString()}P`);
        }
        if (m.op === 'rename') {
          const nn = String(m.name || '').trim().replace(/\s+/g, ' ');
          if (!/^[가-힣A-Za-z ]{2,12}$/.test(nn)) return ack(false, '이름은 한글 또는 영문 2~12자로 입력하세요.');
          if (nn === tu.name) return ack(false, '지금 이름과 같습니다.');
          const old = tu.name; tu.name = nn; logEv(tu, 'admin', '관리자가 이름 변경: ' + old + ' → ' + nn, 0); store.saveUser(tu);
          for (const o of userConns(tu.sid)) send(o, { t: 'rename', name: nn });
          scheduleUsers(); scheduleRank(); return ack(true, old + ' → ' + nn + ' 으로 이름을 바꿨습니다.');
        }
        if (m.op === 'pw') {
          const pw = String(m.pw || ''); if (pw.length < 4) return ack(false, '새 비밀번호는 4자 이상이어야 합니다.');
          tu.salt = crypto.randomBytes(16).toString('hex'); tu.hash = hashPw(pw, tu.salt); tu.sessions = []; logEv(tu, 'admin', '관리자가 비밀번호 변경', 0);
          for (const [h, p] of tokens) if (p.sid === tu.sid) tokens.delete(h);
          store.saveUser(tu); return ack(true, `${tu.name} 비밀번호를 바꿨습니다.`);
        }
        if (m.op === 'del') {
          delete DB.users[tu.sid]; store.deleteUser(tu.sid); if (DB.meta['chat:' + tu.sid]) { delete DB.meta['chat:' + tu.sid]; store.saveMeta('chat:' + tu.sid, null); }
          for (const [h, p] of tokens) if (p.sid === tu.sid) tokens.delete(h);
          for (const o of userConns(tu.sid)) { send(o, { t: 'kicked' }); o.sid = null; }
          scheduleUsers(); scheduleRank(); return ack(true, isApproved(tu) ? `${tu.name} 계정을 삭제했습니다.` : `${tu.name} 학생의 가입 신청을 거절했습니다.`);
        }
        break;
      }
    }
  });
  ws.on('close', () => {
    conns.delete(c); if (c.admin) pushAdminsOnline();
    // 진행 중이던 판의 창을 닫으면: 결과가 이미 정해진 판은 그 결과대로, 아니면 베팅을 돌려준다
    const u = c.sid && DB.users[c.sid];
    if (u && u.pending && u.pending.conn === c.id) abandonRound(u);
    // 모든 창을 닫고 나가면 기다리던 방에서 빠지고 건 돈을 돌려받는다 (경주가 시작된 뒤에는 그대로 진행)
    if (u && !userConns(u.sid).length) roomLeave(u);
    scheduleUsers();
  });
});

setInterval(() => { let any = false; for (const u of Object.values(DB.users)) if (activeLoans(u).length) { any = true; if (checkLate(u)) pushBal(u.sid, {}); } if (any) { scheduleUsers(); scheduleRank(); } }, 60000);
setInterval(() => {
  for (const c of conns) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; try { c.ws.ping(); } catch (e) {} }
}, 25000);

(async () => {
  DB = await store.load();
  normalizeDB();
  purgeMasterTraces();
  server.listen(PORT, () => console.log(`house-edge listening on :${PORT} (storage: ${store.kind}, users: ${Object.keys(DB.users).length})`));
  setTimeout(checkExpiry, 30000); setInterval(checkExpiry, 3600000);
})().catch(e => { console.error(e); process.exit(1); });

function normalizeDB() {
  DB.users = DB.users || {}; DB.mail = DB.mail || {}; DB.meta = DB.meta || {};
  { const cfg = DB.meta.cfg; if (cfg && !cfg.rel) { const base = { coin: 50, oddeven: 50, rps: 33 };
      const conv = (g, v) => g === 'roulette' ? 0 : g in base ? Math.round((+v || 0) - base[g]) : v;
      for (const r of cfg.sched || []) { r.a = conv(r.g, r.a); r.b = conv(r.g, r.b); } for (const r of cfg.balr || []) r.v = conv(r.g, r.v);
      cfg.rel = true; cfg.v = Date.now(); store.saveMeta('cfg', cfg); } }
  if (DB.meta.cfg && DB.meta.cfg.reveal) { DB.meta.cfg.reveal = false; DB.meta.cfg.v = Date.now(); store.saveMeta('cfg', DB.meta.cfg); }
  if (!DB.meta.stable || !DB.meta.stable.horse) { DB.meta.stable = freshStable(); store.saveMeta('stable', DB.meta.stable); }
  for (const u of Object.values(DB.users)) { if (u.loan) { u.loanBy = Object.assign({}, u.loanBy, { gold: u.loan }); u.loan = null; }
    for (const l of Object.values(u.loanBy || {})) if (l) { if (!l.rate) l.rate = 0.2; if (!l.n) l.n = 1; }
    u.stats = Object.assign(newStats(), u.stats || {}); u.hist = u.hist || []; if (u.pending) abandonRound(u);
    if (u.roomStake > 0) { u.bal += u.roomStake; u.roomStake = 0; store.saveUser(u); } }
  ensurePractice();
  betaSnapshot();
}

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { try { await store.close(); } catch (e) {} process.exit(0); });
