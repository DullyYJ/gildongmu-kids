// s589: 경로 추적 · 길동무 ↔ 패밀리 연동에서 찾은 결함들 — 앱(Track 을 그대로 컴파일해 걷게 한 결과) → 서버 → 부모 화면 · 알림까지.
// 실행: node --no-warnings test/s589.test.mjs
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { DatabaseSync } from 'node:sqlite';

const root = new URL('..', import.meta.url).pathname, W = root + 'engine/kids-worker.js';
let ok = 0, bad = 0;
const chk = (c, msg) => { if (c) { ok++; console.log('  ok  ', msg); } else { bad++; console.log('  FAIL', msg); } };
const MIN = 60000, DAY = 86400000, M = 1 / 111320, C = Math.cos(37.5 * Math.PI / 180);
let NOW = Date.UTC(2026, 10, 3, 0, 0, 0);          // 2026-11-03 09:00 KST
Date.now = () => NOW;
const pushes = [];
globalThis.fetch = async (u, i) => { u = String(u); if (u.includes('oauth2')) return new Response(JSON.stringify({ access_token: 'a', expires_in: 3000 })); if (u.includes('fcm')) { const b = JSON.parse(i.body).message; pushes.push({ to: b.token.slice(0, 3), t: NOW, ...b.data }); return new Response('{}'); } return new Response('', { status: 404 }); };
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const out = fs.mkdtempSync(os.tmpdir() + '/s589-');
execFileSync('javac', ['-encoding', 'UTF-8', '-d', out, root + 'app/src/main/java/com/dullyyj/kids/Track.java', root + 'app/src/main/java/com/dullyyj/kids/SosRetry.java', root + 'test/jvm/AppSim.java'], { stdio: ['ignore', 'ignore', 'pipe'] });
const app = (script, T, seed) => { const L = execFileSync('java', ['-cp', out, 'com.dullyyj.kids.AppSim', String(T), script, String(seed || 5)], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e9 }).toString().split('\n'); const o = L.filter((l) => l.startsWith('P ')).map((l) => { const [, t, la, lo, acc, tn, mr, j] = l.split(' '); return { t: +t, la: +la, lo: +lo, acc: +acc, tn: +tn, mr: +mr, tr: JSON.parse(j) }; }); o.moving = +L.find((l) => l.startsWith('S ')).split(' ')[1]; return o; };

let nw = 0;
/** 새 가족 하나(서버 코드는 DB 준비를 한 번만 하므로 가족마다 따로 불러온다) */
async function world(old) {
  const db = new DatabaseSync(':memory:');
  const st = (sql, p) => ({ bind: (...a) => st(sql, a), run: async () => { const r = db.prepare(sql).run(...p); return { meta: { changes: Number(r.changes) } }; }, first: async () => db.prepare(sql).get(...p) || null, all: async () => ({ results: db.prepare(sql).all(...p) }) });
  const DB = { prepare: (s) => st(s, []), batch: async (arr) => { const o = []; db.exec('BEGIN'); try { for (const s of arr) o.push(await s.run()); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } return o; } };
  const mod = (await import(W + '?w=' + (++nw))).default, env = { DB, LOC_KEY: 'test-key-only', FCM_SA: JSON.stringify({ client_email: 'x@y', project_id: 'p', private_key: pem }) }, pend = [], ctx = { waitUntil: (p) => pend.push(p) };
  const flush = async () => { while (pend.length) await Promise.all(pend.splice(0)); };
  const CID = 'child' + String(nw).padStart(6, '0'), P = (n) => 'parent' + n + String(nw).padStart(5, '0');
  const req = async (m, p, w, b, ui = '2') => { const h = { 'content-type': 'application/json' }; if (ui) h['x-ui'] = ui; if (w) { h['x-id'] = w === 'c' ? CID : P(w); h['x-sec'] = (w === 'c' ? 'c' : 'p').repeat(20); } const r = await mod.fetch(new Request('https://k.test' + p, { method: m, headers: h, body: b ? JSON.stringify(b) : undefined }), env, ctx); const j = await r.json(); await flush(); return j; };
  const join = async (n) => { await req('POST', '/reg', null, { id: P(n), sec: 'p'.repeat(20), role: 'p' }); const pr = await req('POST', '/c/pair', 'c', {}); await req('POST', '/p/join', n, { code: pr.code, nm: '민지' }); await req('POST', '/p/act', n, { v: 'kg.ok', cid: CID }); await req('POST', '/p/ft', n, { tk: 'p' + n + '-token-1234567890abcdef' }); };
  await req('POST', '/reg', null, { id: CID, sec: 'c'.repeat(20), role: 'c' }); await join(1); await req('POST', '/c/ft', 'c', { tk: 'ch-token-1234567890abcdef' });
  const post = (p) => req('POST', '/c/loc', 'c', { la: p.la, lo: p.lo, acc: p.acc, tv: 1, tn: p.tn, ...(old ? {} : { mr: p.mr }), ...(p.tr.length ? { tr: p.tr } : {}) });
  const w = { CID, req, join, post, cron: async () => { await mod.scheduled({}, env, ctx); await flush(); }, rows: (s, ...a) => db.prepare(s).all(...a), run: (s, ...a) => db.prepare(s).run(...a), P,
    place: (id, name, x, y, hh, mm) => db.prepare('INSERT INTO places(id,cid,name,la,lo,hh,mm,days,t) VALUES(?,?,?,?,?,?,?,127,?)').run(id, CID, name, 37.5 + y * M, 127 + x * M / C, hh, mm, NOW),
    /** 각본대로 살게 하며 1분마다 크론을 돌린다 */
    live: async (script, T, mins, seed) => { const ps = app(script, T, seed); let i = 0; for (let m = 0; m <= mins; m++) { const u = T + m * MIN; while (i < ps.length && ps[i].t <= u) { NOW = Math.max(NOW, ps[i].t); await w.post(ps[i]); i++; } NOW = Math.max(NOW, u); await w.cron(); } return ps; } };
  return w;
}
const mapOf = (r) => r.screen.head.find((n) => n.t === 'tmap'), segsOf = (m) => m.segs || (m.line ? [m.line] : []);
const len = (sg) => { let m = 0; for (const s of sg) for (let i = 1; i < s.length; i++) m += Math.hypot((s[i][0] - s[i - 1][0]) / M, (s[i][1] - s[i - 1][1]) * C / M); return Math.round(m); };
const hm = (t) => new Date(t + 9 * 3600000).toISOString().slice(11, 16);
const parent = (from, k) => pushes.slice(from).filter((p) => p.to.startsWith('p1') && (!k || p.k === k));

// ── 1. 오늘 일정이 두 줄로 생기지 않는다(D1 은 숫자를 실수로 받아 크론이 '…:20261103.0' 을 하나 더 만들었다) ──
{
  const T = NOW - 40 * MIN; NOW = T - MIN; const w = await world(); w.place('s1', '학교', 0, 900, 8, 50); const a = pushes.length;
  await w.post({ la: 37.5, lo: 127, acc: 8, tn: NOW, mr: 0, tr: [] }); NOW = T + 5 * MIN; await w.cron();
  const s = await w.req('GET', '/c/state', 'c'); chk(s.prompt && s.prompt.id === 's1:20261103', '일정 번호에 소수점이 없다(' + (s.prompt || {}).id + ')');
  await w.req('POST', '/c/act', 'c', { v: 'trip.go:' + s.prompt.id, tab: 'home' });
  for (let m = 6; m < 45; m++) { NOW = T + m * MIN; if (m % 5 === 0) await w.post({ la: 37.5 + 200 * M, lo: 127, acc: 8, tn: NOW, mr: 0, tr: [] }); await w.cron(); }
  chk(w.rows('SELECT id FROM trips').length === 1, '크론과 위치 보고가 함께 만들어도 하루 한 줄');
  chk(pushes.slice(a).filter((p) => p.k === 'due').length === 1, '출발한 뒤 "가야해요" 가 또 가지 않는다');
  chk(parent(a, 'miss').length === 1 && /가고 있어요/.test(parent(a, 'miss')[0].body), '약속 시각 알림은 하나뿐 — "가고 있어요" 와 "도착하지 않았어요" 가 함께 가지 않는다');
}
// ── 2. 인터넷이 끊긴 폰: 도착을 모른다고 말하고, 나중에 정확한 시각으로 바로잡는다 + 그 길이 지난 경로에 남는다 ──
for (const old of [false, true]) {
  NOW += DAY - (NOW % DAY); const T = NOW - 40 * MIN; NOW = T - MIN; const w = await world(old); w.place('h1', '집', 0, 0, 0, 0); w.place('s1', '학교', 300, 900, 8, 50); w.run("UPDATE places SET days=0 WHERE id='h1'"); const a = pushes.length;
  await w.live('stay 300 off go 0 400 1.3 go 300 400 1.3 go 300 900 1.3 stay 7200 go 300 400 1.3 go 0 400 1.3 go 0 0 1.3 on stay 3000', T, 215);
  const p = parent(a).filter((x) => x.k !== 'stale'), n = old ? '(옛 앱) ' : '';
  chk(p.filter((x) => x.k === 'miss').length === 1 && /확인할 수 없어요/.test(p.find((x) => x.k === 'miss').body) && !p.some((x) => /도착하지 않았어요/.test(x.body)), n + '끊긴 동안은 "도착했는지 확인할 수 없어요": ' + (p.find((x) => x.k === 'miss') || {}).body);
  const z = p.filter((x) => x.k === 'zone' && x.t > T + 60 * MIN); chk(z.length === 2 && /10:5\d.*집에 도착했어요/.test(z[1].body) && /08:(39|4\d)에 학교에 도착했어요/.test(z[0].body) && /인터넷이 끊겨/.test(z[0].body), n + '연결되면 실제 도착한 시각으로 바로잡는다: ' + z.map((x) => x.body).join(' / '));
  const rt = w.rows('SELECT * FROM routes ORDER BY t0'); chk(rt.length === 2 && rt[0].sn === '집' && rt[0].en === '학교' && rt[1].sn === '학교' && rt[1].en === '집', n + '집 → 학교 · 학교 → 집 두 길로 나뉘어 저장된다: ' + rt.map((r) => hm(r.t0) + '~' + hm(r.t1) + ' ' + r.m + 'm').join(' · '));
  chk(w.rows("SELECT k,x,t FROM evs WHERE k IN ('in','lv') ORDER BY t").map((e) => hm(e.t).slice(0, 2) + e.k + e.x).join() === '08in학교,10lv학교' || w.rows("SELECT 1 FROM evs WHERE k='lv' AND x='학교'").length === 1, n + '활동에도 도착 · 떠남이 그때 시각으로 남는다');
}
// ── 3. 끊긴 채 멀리 갔다가 다른 곳에서 연결: 길이 반쪽만 저장되지 않는다 ──
{
  NOW += 3 * 3600000; const T = NOW + 5 * MIN; const w = await world();
  await w.live('stay 1200 off go 0 3000 7 go 4000 3000 7 go 4000 9000 7 go 7000 9000 5 go 7000 11000 1.3 go 8000 11000 1.3 go 8000 12500 1.3 on stay 2400', T, 165);
  const rt = w.rows('SELECT * FROM routes'); chk(rt.length === 1 && rt[0].m > 19500, '90분 끊긴 길 20km 가 통째로 저장된다(' + rt.map((r) => r.m) + 'm)');
}
// ── 4. 실내에서 위치가 튀어도 가짜 길 · 가짜 알림이 없다 ──
{
  NOW += 3 * 3600000; let mv = 0, drawn = 0; const sd = [1, 2, 3, 4, 5, 6];
  for (const k of sd) { const ps = app('jump 10 stay 18000', NOW, k); mv += ps.moving; drawn += ps.reduce((n, p) => n + p.tr.length, 0); }
  chk(drawn === 0 && mv / sd.length < 40 * 60, '집에 5시간(위치가 열에 하나꼴로 65m 튐): 보낸 길 ' + drawn + '점 · GPS 를 촘촘히 켠 시간 평균 ' + Math.round(mv / sd.length / 60) + '분(고치기 전 84분)');
  const T = NOW + 5 * MIN, w = await world(); w.place('h1', '집', 0, 0, 0, 0); w.run("UPDATE places SET days=0 WHERE id='h1'"); const a = pushes.length;
  await w.live('jump 15 stay 14400', T, 240, 3);
  chk(w.rows('SELECT * FROM routes').length === 0, '지난 경로에 낙서가 남지 않는다'); chk(!parent(a).some((x) => /멀어졌/.test(x.body)), '집에 있는데 "집에서 멀어졌어요" 가 가지 않는다');
  // 옛 앱이 보낸 낙서도 서버가 거른다
  const sc = []; let t = NOW + 60000; for (let i = 0; i < 60; i++) { sc.push([+(37.5 + (i % 2 ? 60 : 0) * M).toFixed(5), 127, t, 0]); t += 5000; } sc[0][3] = 1; NOW = t; await w.req('POST', '/c/loc', 'c', { la: 37.5, lo: 127, acc: 10, tv: 1, tn: NOW, tr: sc }); await w.req('POST', '/c/loc', 'c', { la: 37.5006, lo: 127, acc: 10, tv: 1, tn: NOW }); for (let i = 0; i < 5; i++) { NOW += 5 * MIN; await w.req('POST', '/c/loc', 'c', { la: 37.5006, lo: 127, acc: 10, tv: 1, tn: NOW }); }
  chk(w.rows('SELECT * FROM routes').length === 0, '옛 앱이 보낸 낙서(60m 를 60번 오감 · 3.6km)도 저장하지 않는다');
  const segs = (ps) => { const o = []; for (const q of ps.flatMap((p) => p.tr)) { if (!o.length || q[3]) o.push([]); o.at(-1).push(q); } return o; };
  for (const [n, s, m] of [['아주 느린 걸음(초속 0.6m)', 'stay 1500 go 0 300 0.6 go 300 300 0.6 stay 900', 600], ['200m 앞 가게', 'stay 1500 go 0 200 1.3 stay 300 go 0 0 1.3 stay 900', 400], ['자전거', 'stay 1500 go 0 2000 5 go 2000 2000 5 stay 900', 4000], ['차', 'stay 1500 go 0 4000 14 go 5000 4000 14 stay 900', 9000]]) { const l = [1, 2, 3].map((k) => len(segs(app(s, NOW, k)))); chk(l.every((x) => x > m * 0.93 && x < m * 1.15), '진짜 이동은 그대로 남는다 — ' + n + ' ' + m + 'm → ' + l.join(' · ') + 'm'); }
}
// ── 5. 같은 기록이 동시에 두 번 와도 가로지르는 선이 없다 ──
{
  NOW += 3 * 3600000; const w = await world(), at = (d) => (d <= 300 ? [37.5 + d * M, 127] : d <= 600 ? [37.5 + 300 * M, 127 + (d - 300) * M / C] : [37.5 + (d - 300) * M, 127 + 300 * M / C]).map((x) => +x.toFixed(5));
  await w.post({ la: 37.5, lo: 127, acc: 8, tn: NOW, mr: 0, tr: [] }); NOW += 5 * MIN; await w.post({ la: 37.5, lo: 127, acc: 8, tn: NOW, mr: 0, tr: [] });
  const P = []; let t = NOW + MIN; for (let d = 0; d <= 900; d += 12) { P.push([...at(d), t, 0]); t += 4000; } P[0][3] = 1;
  const A = P.slice(0, 15), B = P.slice(15); NOW = A.at(-1)[2] + 500; await w.post({ la: A.at(-1)[0], lo: A.at(-1)[1], acc: 8, tn: NOW, mr: 0, tr: A }); NOW = B.at(-1)[2] + 500; const b = { la: B.at(-1)[0], lo: B.at(-1)[1], acc: 8, tn: NOW, mr: 0, tr: B };
  await Promise.all([w.post(b), w.post(b)]);
  const l = len(segsOf(mapOf(await w.req('GET', '/p/screen?v=hub&cid=' + w.CID, 1)))); chk(l > 860 && l < 940, '900m 길이 900m 로 그려진다(' + l + 'm · 고치기 전 2,136m)');
  const E = fs.readFileSync(root + 'app/src/main/java/com/dullyyj/kids/Engine.java', 'utf8'); chk(/if \(locRun && System\.currentTimeMillis\(\) - locRunT < 90000L\)/.test(E) && /if \(!ensureReg\(\)\) \{\s*trackSave\(\);/.test(E), '앱은 위치 보고를 한 줄로 보내고, 인터넷 없이 다시 켜져도 길을 적어 둔다');
}
// ── 6. 폰 시계가 바뀌어도 길이 이어진다 ──
{
  const o = app('clock 2400 stay 1500 go 0 300 1.3 clock -2400 go 0 1200 1.3 stay 900', NOW).flatMap((p) => p.tr), top = Math.max(...o.map((q) => (q[0] - 37.5) / M)); let mono = true; for (let i = 1; i < o.length; i++) if (o[i][2] <= o[i - 1][2]) mono = mono && o[i - 1][2] - o[i][2] > 2000000;
  chk(top > 1180 && mono && o.length > 5, '걷는 중에 시계가 40분 뒤로 맞춰져도 끝까지 남는다(' + Math.round(top) + 'm)');
}
// ── 7. 부모 폰의 알림이 꺼져 있으면 가족구성원에게 그렇다고 알린다 · 한 분이 확인하면 다른 폰도 멈춘다 ──
{
  NOW += 3 * 3600000; const w = await world(); await w.join(2);
  await w.req('POST', '/p/ft', 1, { tk: 'p1-token-1234567890abcdef', en: 0 }); let r = await w.req('POST', '/c/call', 'c', { k: 'sos' }); chk(r.np === 1, '알림이 켜진 가족만 센다(두 분 중 한 분)');
  let h = JSON.stringify((await w.req('GET', '/p/screen?v=hub&cid=' + w.CID, 1)).screen); chk(/이 폰은 알림을 받을 수 없어요/.test(h), '알림을 꺼 둔 부모 화면에 알려 준다');
  const id = w.rows('SELECT id FROM calls')[0].id, a = pushes.length; await w.req('POST', '/p/act', 2, { v: 'kx.ack', cid: w.CID, t: id }); const x = pushes.slice(a).filter((p) => p.k === 'callx'); chk(x.length === 1 && x[0].to.startsWith('p1') && x[0].tag === 'sos' && /다른 가족이 확인/.test(x[0].body), '한 분이 확인하면 다른 가족 폰의 긴급 알람이 멈춘다');
  await w.req('POST', '/p/ft', 2, { tk: 'p2-token-1234567890abcdef', en: 0 }); NOW += 10 * MIN; r = await w.req('POST', '/c/call', 'c', { k: 'pick' }); chk(r.np === 0 && r.npw === 'ft', '모두 꺼져 있으면 "가지 않아요" 라고 안내할 수 있다');
  let cs = await w.req('GET', '/c/state', 'c'); chk(cs.call && !/알렸어요/.test(cs.call.text) && /받을 수 있는 가족이 없어요/.test(cs.call.text), '아무도 못 받으면 가족구성원 화면도 "알렸어요" 라고 하지 않는다');
  await w.req('POST', '/p/ft', 1, { tk: 'p1-token-1234567890abcdef', en: 1 }); NOW += 6 * MIN; r = await w.req('POST', '/c/call', 'c', { k: 'pick' }); chk(r.np === 1, '다시 켜면 다시 센다'); await w.req('POST', '/p/ft', 2, { tk: 'p2-token-1234567890abcdef' }); NOW += 6 * MIN; r = await w.req('POST', '/c/call', 'c', { k: 'pick' }); chk(r.np === 2, '알려 주지 않는 옛 길동무는 켜진 것으로 본다');
}
// ── 8. 지난 경로: 7일 · 날짜별 · 하루 모두 보기 · 지나간 시각 ──
{
  NOW += DAY - (NOW % DAY); const w = await world(); w.place('h1', '집', 0, 0, 0, 0); w.place('s1', '학교', 0, 900, 0, 0); w.run('UPDATE places SET days=0');
  for (let d = 0; d < 4; d++) { const T = NOW + 5 * MIN; await w.live('stay 900 go 0 900 1.3 stay 1500 go 0 0 1.3 stay 1500 go 0 900 1.3 stay 1500 go 0 0 1.3 stay 1800', T, 175, d + 1); NOW = T + DAY - 5 * MIN; }
  NOW -= 18 * 3600000; const rt = w.rows('SELECT * FROM routes ORDER BY id'); chk(rt.length === 16, '나흘 동안의 길 16개가 모두 남는다(고치기 전 10개)');
  const sh = (await w.req('POST', '/p/act', 1, { v: 'kr.open', cid: w.CID })).screen, js = JSON.stringify(sh); chk(/오늘 · 4개/.test(js) && /어제 · 4개/.test(js) && (js.match(/하루 동안 다닌 길 모두 보기/g) || []).length === 4, '날짜별로 묶인다');
  const v = await w.req('POST', '/p/act', 1, { v: 'kr.' + rt[0].id, cid: w.CID }), m = mapOf(v), mk = m.pts.filter((p) => p.k === 't'); chk(mk.length >= 1 && mk.every((p) => /^\d\d:\d\d$/.test(p.n)) && m.pts.some((p) => p.k === 'a' && p.n === hm(rt[0].t0) + ' 출') && m.pts.some((p) => p.k === 'b' && p.n === hm(rt[0].t1) + ' 도'), '지난 경로 지도에 시각이 찍힌다: ' + m.pts.map((p) => p.n).join(' · '));
  { const t = mk[0], q = ((t.la - 37.5) / M), at = rt[0].t0 + q / 1.3 * 1000, [H, I] = t.n.split(':').map(Number), kst = new Date(rt[0].t0 + 9 * 3600000), want = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate(), H, I) - 9 * 3600000; chk(Math.abs(at - want) < 60000, '찍힌 자리는 그 시각에 있던 자리다(오차 ' + Math.round(Math.abs(at - want) / 1000) + '초)'); }
  const day = (js.match(/kr\.d20\d{6}/g) || [])[1], dv = await w.req('POST', '/p/act', 1, { v: day, cid: w.CID }), dm = mapOf(dv); chk(dv.close && segsOf(dm).length === 4 && segsOf(dm).flat().length <= 400 && dm.pts.length === 5 && /하루 · 경로 4개/.test(JSON.stringify(dv.screen.body)), '하루 모두 보기: 네 길이 한 지도에(길 사이는 잇지 않는다)');
  chk(dm.pts.every((p) => p.n.length <= 8) && dm.line.length > 1, '핀 글 8자 이하 · 한 줄도 함께');
  { const o = mapOf(await w.req('POST', '/p/act', 1, { v: 'kr.' + rt[0].id, cid: w.CID }, '')), od = mapOf(await w.req('POST', '/p/act', 1, { v: day, cid: w.CID }, '')), oh = mapOf(await w.req('GET', '/p/screen?v=hub&cid=' + w.CID, 1, null, ''));
    chk(o.pts.map((p) => p.k + p.n).join() === 's출,s도' && od.pts.every((p) => p.k === 's' && p.n.length <= 2) && od.pts.length === 5 && oh.pts.every((p) => !/^[tab]$/.test(p.k)), '옛 길동무(x-ui 없음)에는 전과 같은 출 · 도 핀만 — 네 글자에서 잘린 "09:2" 가 보이지 않는다'); }
  chk(/그날의 경로는 이미/.test(JSON.stringify((await w.req('POST', '/p/act', 1, { v: 'kr.d20200101', cid: w.CID })).screen)), '없는 날은 안내 글');
  NOW += 8 * DAY; await w.cron(); chk(w.rows('SELECT 1 FROM routes').length === 0, '7일이 지나면 지운다');
}
console.log(`\n${ok} 통과, ${bad} 실패`); process.exit(bad ? 1 : 0);
