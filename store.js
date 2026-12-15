// 저장소: DATABASE_URL 이 있으면 Postgres, 없으면 data/db.json 파일.
// 서버 시작 시 전부 메모리로 읽고, 바뀐 항목만 조금 늦춰서 기록한다.
const fs = require('fs');
const path = require('path');

function fileStore() {
  const dir = path.join(__dirname, 'data');
  const file = path.join(dir, 'db.json');
  let db = { users: {}, mail: {}, meta: {} };
  let timer = null;
  const flush = () => {
    timer = null;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(db));
    fs.renameSync(file + '.tmp', file);
  };
  const later = () => { if (!timer) timer = setTimeout(flush, 500); };
  return {
    kind: 'file',
    async load() { try { db = Object.assign(db, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) {} return db; },
    saveUser(u) { db.users[u.sid] = u; later(); },
    deleteUser(sid) { delete db.users[sid]; later(); },
    saveMail(m) { db.mail[m.id] = m; later(); },
    deleteMail(id) { delete db.mail[id]; later(); },
    saveMeta(k, v) { db.meta[k] = v; later(); },
    async close() { if (timer) { clearTimeout(timer); flush(); } },
  };
}

function pgStore(url) {
  const { Pool } = require('pg');
  // Render 내부 주소(호스트에 점 없음)와 localhost 는 SSL 없이, 외부 주소는 SSL 로 연결
  const host = new URL(url).hostname;
  const plain = !host.includes('.') || host === '127.0.0.1' || host === 'localhost';
  const pool = new Pool({ connectionString: url, ssl: plain ? false : { rejectUnauthorized: false }, max: 4, connectionTimeoutMillis: 10000 });
  pool.on('error', e => console.error('[db pool]', e.message));
  const pending = new Map(); // key -> fn
  let timer = null;
  const flush = async () => {
    timer = null;
    const jobs = [...pending.values()]; pending.clear();
    for (const j of jobs) { try { await j(); } catch (e) { console.error('[db]', e.message); } }
  };
  const later = (key, fn) => { pending.set(key, fn); if (!timer) timer = setTimeout(flush, 400); };
  return {
    kind: 'postgres',
    async load() {
      await pool.query('create table if not exists users (sid text primary key, data jsonb not null)');
      await pool.query('create table if not exists mail (id text primary key, data jsonb not null)');
      await pool.query('create table if not exists meta (k text primary key, v jsonb)');
      const db = { users: {}, mail: {}, meta: {} };
      for (const r of (await pool.query('select sid, data from users')).rows) db.users[r.sid] = r.data;
      for (const r of (await pool.query('select id, data from mail')).rows) db.mail[r.id] = r.data;
      for (const r of (await pool.query('select k, v from meta')).rows) db.meta[r.k] = r.v;
      return db;
    },
    saveUser(u) { const d = JSON.stringify(u); later('u:' + u.sid, () => pool.query('insert into users (sid, data) values ($1, $2) on conflict (sid) do update set data = excluded.data', [u.sid, d])); },
    deleteUser(sid) { later('u:' + sid, () => pool.query('delete from users where sid = $1', [sid])); },
    saveMail(m) { const d = JSON.stringify(m); later('m:' + m.id, () => pool.query('insert into mail (id, data) values ($1, $2) on conflict (id) do update set data = excluded.data', [m.id, d])); },
    deleteMail(id) { later('m:' + id, () => pool.query('delete from mail where id = $1', [id])); },
    saveMeta(k, v) { const d = JSON.stringify(v); later('k:' + k, () => pool.query('insert into meta (k, v) values ($1, $2) on conflict (k) do update set v = excluded.v', [k, d])); },
    async close() { if (timer) { clearTimeout(timer); await flush(); } await pool.end(); },
  };
}

// DB에 연결이 안 되면(예: 무료 DB 만료) 파일 저장소로 대신 켠다. 사이트가 멈추는 것보다 낫다.
function resilient() {
  let cur = process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : fileStore();
  const api = { get kind() { return cur.kind; } };
  api.load = async () => {
    if (cur.kind !== 'postgres') return cur.load();
    try {
      return await Promise.race([cur.load(), new Promise((_, rej) => setTimeout(() => rej(new Error('DB 연결 시간 초과')), 15000))]);
    } catch (e) {
      console.error('[db] Postgres 연결 실패, 파일 저장소로 전환:', e.message);
      const bad = cur; cur = fileStore(); cur.kind = 'file (DB 연결 실패)'; bad.close().catch(() => {});
      return cur.load();
    }
  };
  for (const k of ['saveUser', 'deleteUser', 'saveMail', 'deleteMail', 'saveMeta', 'close']) api[k] = (...a) => cur[k](...a);
  return api;
}
module.exports = resilient();
