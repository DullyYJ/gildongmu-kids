// s587 "실제 다닌 길로만 · 출발점과 도착점을 대각선으로 잇지 마라": 가족구성원 앱(Track.java 를 그대로 컴파일해 돌린 결과)이 보낸 길 → 서버 → 부모 지도까지.
// 실행: node --no-warnings test/s587_path.test.mjs
import fs from 'fs';
import os from 'os';
import { execFileSync } from 'child_process';
import { DatabaseSync } from 'node:sqlite';

const file = new URL('../engine/kids-worker.js', import.meta.url).pathname, root = new URL('..', import.meta.url).pathname;
let ok = 0, bad = 0;
const chk = (c, msg) => { if (c) { ok++; console.log('  ok  ', msg); } else { bad++; console.log('  FAIL', msg); } };
const MIN = 60000;
// ── 가짜 D1(node:sqlite) 위에서 워커 그대로 ──
function mkD1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, params) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...params); return { meta: { changes: Number(r.changes) } }; },
    first: async () => db.prepare(sql).get(...params) || null,
    all: async () => ({ results: db.prepare(sql).all(...params) }),
    _x: () => db.prepare(sql).run(...params),
  });
  return { prepare: (sql) => stmt(sql, []), batch: async (arr) => { db.exec('BEGIN'); try { for (const s of arr) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } return []; }, _db: db };
}
const DB = mkD1();
const env = { DB, LOC_KEY: 'test-key-only' };
const mod = (await import(file)).default;
let NOW = Date.UTC(2026, 10, 3, 0, 0, 0);          // 2026-11-03 09:00 KST
Date.now = () => NOW;
const ctx = { waitUntil: () => {} };
const CID = 'child000001', PID = 'parent00001', CS = 'c'.repeat(20), PS = 'p'.repeat(20);
const req = async (method, path, who, body) => {
  const h = { 'content-type': 'application/json' };
  if (who === 'c') { h['x-id'] = CID; h['x-sec'] = CS; } else if (who === 'p') { h['x-id'] = PID; h['x-sec'] = PS; }
  const r = await mod.fetch(new Request('https://k.test' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env, ctx);
  return r.json();
};
await req('POST', '/reg', null, { id: CID, sec: CS, role: 'c' });
await req('POST', '/reg', null, { id: PID, sec: PS, role: 'p' });
const pr = await req('POST', '/c/pair', 'c', {});
const jr = await req('POST', '/p/join', 'p', { code: pr.code, nm: '엄마' });
await req('POST', '/p/act', 'p', { v: 'kg.ok', cid: CID });
chk(jr.ok && jr.cid === CID, '연결(가족구성원 ↔ 부모)');


const rows = (sql, ...a) => DB._db.prepare(sql).all(...a);
// 앱 쪽: Track.java 를 컴파일해 실제 길을 걷게 하고 보낸 묶음을 받는다
const out = fs.mkdtempSync(os.tmpdir() + '/s587-'), T0 = NOW + 10 * MIN;
execFileSync('javac', ['-encoding', 'UTF-8', '-d', out, root + 'app/src/main/java/com/dullyyj/kids/Track.java', root + 'test/jvm/TrackSim.java'], { stdio: ['ignore', 'ignore', 'pipe'] });
const sim = execFileSync('java', ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', out, 'com.dullyyj.kids.TrackSim', String(T0)], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
chk(/ 통과, 0 실패/.test(sim), '앱의 길 기록(Track) 시험 모두 통과: ' + (sim.match(/\d+ 통과, \d+ 실패/) || [])[0]);
const batches = (k) => sim.split('\n').filter((l) => l.startsWith('BATCH ' + k + ' ')).map((l) => { const [, , t, j] = l.split(' '); return { t: +t, tr: JSON.parse(j) }; });

const M = 1 / 111320, C = Math.cos(37.5 * Math.PI / 180);
const WAY = [[0, 0], [0, 400], [300, 400], [300, 900], [-200, 900]];
const off = (x, y, w) => { let b = 1e9; for (let i = 1; i < w.length; i++) { const dx = w[i][0] - w[i - 1][0], dy = w[i][1] - w[i - 1][1], u = Math.max(0, Math.min(1, ((x - w[i - 1][0]) * dx + (y - w[i - 1][1]) * dy) / (dx * dx + dy * dy))); b = Math.min(b, Math.hypot(x - w[i - 1][0] - u * dx, y - w[i - 1][1] - u * dy)); } return b; };
/** 화면에 그려질 선 위 모든 자리가 실제 길에서 벗어난 최대 거리 */
const worst = (segs, w) => { let m = 0; for (const s of segs) for (let i = 1; i < s.length; i++) for (let k = 0; k <= 40; k++) { const la = s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / 40, lo = s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / 40; m = Math.max(m, off((lo - 127) * C / M, (la - 37.5) / M, w)); } return Math.round(m); };
const mapOf = (r) => r.screen.head.find((n) => n.t === 'tmap'), segsOf = (tm) => tm.segs || (tm.line ? [tm.line] : []);
const hubMap = async () => mapOf(await req('GET', '/p/screen?v=hub&cid=' + CID, 'p'));
const post = (la, lo, tr, x) => req('POST', '/c/loc', 'c', { la, lo, acc: 8, tv: 1, tn: NOW, ...(tr ? { tr } : {}), ...(x || {}) });

// 집에 머물다 → 1.7km 를 ㄱ자로 걸어 → 학교에 머문다
await post(37.5, 127); for (let i = 0; i < 3; i++) { NOW += 5 * MIN; await post(37.5, 127); }
const wk = batches('walk');
NOW = T0 + 5 * MIN; await post(37.5, 127);
let mid = null;
for (const [i, b] of wk.entries()) { NOW = b.t + 500; const l = b.tr[b.tr.length - 1]; const r = await post(l[0], l[1], b.tr); if (i === 0) chk(r.ok, '길 묶음을 받는다'); if (i === 10) mid = await hubMap(); }
chk(mid && segsOf(mid).length === 1 && worst(segsOf(mid), WAY) < 15, '걷는 중 지도: 한 줄로 이어지고 실제 길에서 최대 ' + worst(segsOf(mid), WAY) + 'm');
chk(rows('SELECT COUNT(*) n FROM locs')[0].n === 0 && rows('SELECT COUNT(*) n FROM trk')[0].n === wk.length, '1분치 한 줄씩 담는다(' + wk.length + '줄) — 점마다 쓰지 않는다');
chk(rows('SELECT pts FROM trk').every((r) => r.pts.startsWith('e1:')), '길 좌표는 암호화해 둔다');
{ const n0 = rows('SELECT COUNT(*) n FROM trk')[0].n, b = wk[wk.length - 1]; await post(b.tr[0][0], b.tr[0][1], b.tr); chk(rows('SELECT COUNT(*) n FROM trk')[0].n === n0, '같은 묶음을 다시 보내도 두 번 담지 않는다'); }
const E = wk[wk.length - 1].tr.slice(-1)[0];
for (let i = 0; i < 4; i++) { NOW += 5 * MIN; await post(E[0], E[1]); }
const rt = rows('SELECT * FROM routes');
chk(rt.length === 1 && rt[0].m > 1550 && rt[0].m < 1900, '머물면 지난 경로로 저장된다(' + (rt[0] || {}).m + 'm ≈ 1.7km)');
const seen = mapOf(await req('POST', '/p/act', 'p', { v: 'kr.' + rt[0].id, cid: CID }));
chk(seen.line && !seen.segs && worst([seen.line], WAY) < 15, '지난 경로: 실제 길에서 최대 ' + worst([seen.line], WAY) + 'm(출발 → 도착 직선이면 ' + worst([[seen.line[0], seen.line[seen.line.length - 1]]], WAY) + 'm)');
await req('POST', '/p/act', 'p', { v: 'kr.live', cid: CID });

// 지하철: 가운데가 비어도 두 역을 곧은 선으로 잇지 않는다
const sb = batches('sub'), shift = NOW + 5 * MIN - T0;
for (const b of sb) { const tr = b.tr.map((q) => [q[0], q[1], q[2] + shift, q[3]]); NOW = Math.max(NOW + 1000, tr[tr.length - 1][2] + 500); await post(tr[tr.length - 1][0], tr[tr.length - 1][1], tr); }
const sm = await hubMap();
let longest = 0; for (const s of segsOf(sm)) for (let i = 1; i < s.length; i++) longest = Math.max(longest, Math.hypot((s[i][0] - s[i - 1][0]) / M, (s[i][1] - s[i - 1][1]) * C / M));
chk(sm.segs && sm.segs.filter((s) => s.length > 1).length === 2 && longest < 320, '지하 구간은 토막 두 개로 나뉜다(이은 선 가장 긴 것 ' + Math.round(longest) + 'm · 두 토막 사이 약 5km)');
chk(sm.line && JSON.stringify(sm.line) === JSON.stringify(sm.segs[sm.segs.length - 1]), '옛 길동무 앱에는 이어진 마지막 토막만 준다(가로지르는 선 없음)');
for (let i = 0; i < 4; i++) { NOW += 5 * MIN; await post(sm.line[sm.line.length - 1][0], sm.line[sm.line.length - 1][1]); }
const r2 = rows('SELECT id FROM routes ORDER BY id DESC')[0], v2 = mapOf(await req('POST', '/p/act', 'p', { v: 'kr.' + r2.id, cid: CID }));
chk(v2.segs && v2.segs.length >= 2 && /끊긴 곳/.test(v2.hint) && v2.hint.length <= 60, '저장한 뒤 다시 봐도 끊긴 곳이 그대로이고 까닭을 알려 준다');

// 통신이 끊겼다가 한꺼번에 · 폰 시계가 2시간 틀림 · 이상한 값
{
  const q = (i) => [37.6 + i * 50 * M, 127, 0, 0];
  NOW += 30 * MIN; const dev = NOW + 120 * MIN, tr = Array.from({ length: 20 }, (_, i) => { const p = q(i); p[2] = dev - (20 - i) * 30000; return p; }); tr[0][3] = 1;
  const n0 = rows('SELECT COUNT(*) n FROM trk')[0].n;
  await post(q(19)[0], 127, tr, { tn: dev });
  const x = rows('SELECT t0,t1 FROM trk ORDER BY id DESC')[0];
  chk(rows('SELECT COUNT(*) n FROM trk')[0].n === n0 + 1 && x.t1 <= NOW && x.t0 > NOW - 15 * MIN, '폰 시계가 틀려도 서버 시각으로 맞춘다');
  const r = await post(q(19)[0], 127, [['a'], null, [0, 0, NOW, 0], [99, 1, NOW, 0], [37.6, 127, NOW + 999999, 0], [37.6, 127, NOW - 3 * 86400000, 0]]);
  chk(r.ok && rows('SELECT COUNT(*) n FROM trk')[0].n === n0 + 1, '이상한 점은 버리고 위치 보고는 받는다');
  const r3 = await req('POST', '/c/loc', 'c', { la: 37.61, lo: 127, acc: 8, tv: 1, tr: 'x' }); chk(r3.ok, '길 모양이 틀려도 위치 보고는 받는다');
}
NOW += 4 * 24 * 60 * MIN; await mod.scheduled({}, env, ctx); await new Promise((r) => setTimeout(r, 50));
chk(rows('SELECT COUNT(*) n FROM trk')[0].n === 0, '3일 지난 길 기록은 지운다');
await post(37.5, 127, [[37.5, 127, NOW - 1000, 1], [37.501, 127, NOW, 0]]);
await req('POST', '/c/unlink', 'c', {});
chk(rows('SELECT COUNT(*) n FROM trk')[0].n === 0, '연결을 끊으면 길 기록도 지운다');

// 앱 소스: 끊기지 않게 하는 장치들
{
  const A = (f) => fs.readFileSync(root + 'app/src/main/' + f, 'utf8'), L = A('java/com/dullyyj/kids/LocationService.java'), P = A('java/com/dullyyj/kids/Push.java'), MA = A('AndroidManifest.xml');
  chk(/RECEIVE_BOOT_COMPLETED/.test(MA) && /MY_PACKAGE_REPLACED/.test(MA) && /\.BootStart/.test(MA), '재부팅 · 앱 업데이트 뒤 위치 공유를 이어 켠다');
  chk((L.match(/tellStop\(this\)/g) || []).length === 3 && /getLocations\(\)/.test(L) && /TYPE_SIGNIFICANT_MOTION/.test(L), '위치 공유가 멈추면 알리고, 모아 받은 점을 모두 쓰고, 출발을 센서로 알아챈다');
  chk(/addOnFailureListener/.test(P) && /putExtra\("go", go\)/.test(P) && /goFromPush\(\)/.test(A('java/com/dullyyj/kids/MainActivity.java')), '푸시 토큰 재시도 · 대화 알림은 대화 탭으로');
}
if (process.env.DUMP_DIR) { fs.mkdirSync(process.env.DUMP_DIR, { recursive: true }); fs.writeFileSync(process.env.DUMP_DIR + '/s587.json', JSON.stringify({ walk: seen, sub: v2 })); }
console.log(`${ok} 통과, ${bad} 실패`); process.exit(bad ? 1 : 0);
