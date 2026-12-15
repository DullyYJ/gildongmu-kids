// s543 시험: 이상한 본문(null)도 400 · 한 명 끊기 형식 오류는 모두 끊기로 바뀌지 않음 · 연결된 가족구성원의 동의 기록은 오래돼도 남김 · 30일 정리 때 쓰는 부모에게 알림
// 실행: node --no-warnings test/s543.test.mjs
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
const file = new URL('../engine/kids-worker.js', import.meta.url).pathname;
let ok = 0, bad = 0;
const chk = (c, msg) => { if (c) { ok++; console.log('  ok  ', msg); } else { bad++; console.log('  FAIL', msg); } };
const db = new DatabaseSync(':memory:');
const stmt = (sql, params) => ({
  bind: (...a) => stmt(sql, a),
  run: async () => { const r = db.prepare(sql).run(...params); return { meta: { changes: Number(r.changes) } }; },
  first: async () => db.prepare(sql).get(...params) || null,
  all: async () => ({ results: db.prepare(sql).all(...params) }),
});
const DB = { prepare: (sql) => stmt(sql, []), batch: async (arr) => { db.exec('BEGIN'); try { const out = []; for (const s of arr) out.push(await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
let pend = [];
const ctx = { waitUntil: (p) => { pend.push(p); } };
const flush = async () => { await Promise.all(pend); pend = []; };
const pushes = [];
globalThis.fetch = async (u, o) => { u = String(u); if (u.startsWith('https://fcm.googleapis.com/')) { pushes.push(JSON.parse(o.body).message); return new Response('{}'); } if (/oauth2|token/.test(u)) return new Response(JSON.stringify({ access_token: 'x', expires_in: 3600 })); return new Response('{}', { status: 404 }); };
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { DB, FCM_SA: JSON.stringify({ client_email: 'x@y.iam', project_id: 'p1', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }) };
let M = (await import(file + '?s543')).default;
const raw = async (method, path, id, b) => { const h = { 'content-type': 'application/json' }; if (id) { h['x-id'] = id; h['x-sec'] = sec[id]; } const r = await M.fetch(new Request('https://k.test' + path, { method, headers: h, body: b }), env, ctx); await r.text(); await flush(); return r.status; };
const C = 'child0000001', C2 = 'child0000002', P1 = 'parent000001', P2 = 'parent000002';
const sec = { [C]: 'c'.repeat(20), [C2]: 'd'.repeat(20), [P1]: 'p'.repeat(20), [P2]: 'q'.repeat(20) };
const req = async (method, path, id, body) => { const h = { 'content-type': 'application/json' }; if (id) { h['x-id'] = id; h['x-sec'] = sec[id]; } const r = await M.fetch(new Request('https://k.test' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env, ctx); const t = await r.text(); await flush(); return JSON.parse(t); };
for (const [id, role] of [[C, 'c'], [C2, 'c'], [P1, 'p'], [P2, 'p']]) await req('POST', '/reg', null, { id, sec: sec[id], role });
for (const c of [C, C2]) await req('POST', '/c/consent', c, { v: 2 });
db.exec("UPDATE devices SET ft='tok-'||id");
const n = (sql, ...a) => Number(db.prepare(sql).get(...a).n);
const join = async (pid, nm, cid) => { const k = (await req('POST', '/c/pair', cid, {})).code; return req('POST', '/p/act', pid, { v: 'kl.join', f: { klc: k, kln: '하늘', kpn: nm } }); };
await join(P1, '엄마', C); await join(P2, '아빠', C); await join(P1, '엄마', C2);
for (const b of ['null', '[]', '"x"', '7']) chk(await raw('POST', '/c/loc', C, b) === 400, '본문이 ' + b + ' 이어도 서버 오류(500)가 아니라 400');
chk(await raw('POST', '/c/unlink', C, '{"p":5}') === 400 && n('SELECT COUNT(*) n FROM links WHERE cid=?', C) === 2, '한 명 끊기 키 형식이 틀리면 거절 — 모두 끊기로 바뀌지 않는다');
chk(await raw('POST', '/c/unlink', C, '{"p":""}') === 400 && n('SELECT COUNT(*) n FROM links WHERE cid=?', C) === 2, '빈 키도 거절 — 모두 끊기로 바뀌지 않는다');
chk(await raw('POST', '/c/unlink', C, '{"p":null}') === 400 && n('SELECT COUNT(*) n FROM links WHERE cid=?', C) === 2, 'p:null 도 거절');
// 옛 /p/chat 으로 보내도 보낸 부모는 읽음 — 가족구성원이 읽으면 '1' 이 사라진다
await req('POST', '/p/chat?cid=' + C, P1, { x: '숙제했니', cid: C });
await req('GET', '/c/screen?tab=chat', C);
const sc = JSON.stringify(await req('GET', '/c/screen?tab=chat', C));
const msg = JSON.parse(sc).screen ? JSON.stringify(JSON.parse(sc).screen) : sc;
const mm = msg.match(/\{[^{}]*숙제했니[^{}]*\}/);
chk(mm && /"un":"1"/.test(mm[0]), '보낸 부모 자신은 안 읽은 사람으로 세지 않는다(부모 둘 중 안 본 아빠 1명만) ' + (mm ? mm[0].slice(0, 120) : 'none'));
// 알림을 못 받는 까닭(npw): 부모 폰 알림 꺼짐(ft) · 확인 전(gd)
{
  db.exec("UPDATE devices SET ft='' WHERE role='p'");
  let cr = await req('POST', '/c/call', C, { k: 'arr' });
  chk(cr.ok && cr.np === 0 && cr.npw === 'ft', '부모 폰 알림이 모두 꺼져 있으면 까닭 ft ' + JSON.stringify(cr));
  db.exec("UPDATE devices SET ft='tok-'||id WHERE role='p'"); db.exec('DELETE FROM gd'); db.exec('DELETE FROM calls');
  cr = await req('POST', '/c/call', C, { k: 'arr' });
  chk(cr.ok && cr.np === 0 && cr.npw === 'gd', '알림은 켜져 있는데 확인 전이면 까닭 gd ' + JSON.stringify(cr));
  await req('POST', '/p/act', P1, { v: 'kg.ok', cid: C }); db.exec('DELETE FROM calls');
  cr = await req('POST', '/c/call', C, { k: 'arr' });
  chk(cr.ok && cr.np === 1 && cr.npw === '', '받을 수 있으면 까닭 없음');
}
const now = Date.now(), D = 86400000;
db.prepare('UPDATE cons SET t=?').run(now - 500 * D);
db.prepare('UPDATE devices SET ls=?').run(now);
db.prepare('UPDATE devices SET ls=? WHERE id=?').run(now - 31 * D, C2);
pushes.length = 0;
await M.scheduled({}, env, ctx); await flush();
chk(n('SELECT COUNT(*) n FROM cons WHERE cid=?', C) === 1, '아직 연결된 가족구성원의 동의 기록은 오래돼도 지우지 않는다');
chk(n('SELECT COUNT(*) n FROM links WHERE cid=?', C2) === 0 && n('SELECT COUNT(*) n FROM links WHERE cid=?', C) === 2, '30일 넘게 안 쓴 가족구성원 폰의 연결만 정리');
chk(pushes.length === 1 && pushes[0].token === 'tok-' + P1 && pushes[0].data.k === 'unlink' && /30일/.test(pushes[0].data.body), '정리된 연결의 쓰고 있는 부모에게 "30일 넘게 쓰이지 않아" 알림');
M = (await import(file + '?s543b')).default;
db.prepare('UPDATE cons SET t=?').run(now - 500 * D); db.prepare('DELETE FROM links WHERE cid=?').run(C);
await M.scheduled({}, env, ctx); await flush();
chk(n('SELECT COUNT(*) n FROM cons WHERE cid=?', C) === 0, '연결이 없는 가족구성원의 오래된 동의 기록은 지운다');
// 앱 쪽(소스): 비밀번호 잠금 · 위치 없을 때 까닭 · 알림 못 받는 까닭 글
{
  const fs = await import('node:fs');
  const A = (f) => fs.readFileSync(new URL('../app/src/main/java/com/dullyyj/kids/' + f, import.meta.url), 'utf8');
  const E = A('Engine.java'), K = A('Calls.java'), MP = A('MapPane.java');
  chk(/fails % 5 == 0/.test(E) && /store\.put\("mgl"/.test(E) && /until > nowMs/.test(E), '관리 비밀번호 5번 틀리면 잠시 잠금(잠긴 동안엔 맞는 번호도 기다림)');
  chk(/store\.put\("mgf", "0"\);\s*store\.put\("mgl", "0"\);\s*kidUnlink\(\)/.test(E), '동의 철회로 처음으로 가면 잠금 기록도 지움');
  chk(/String noFixWhy\(\)/.test(E) && /내 위치를 찾고 있어요/.test(E) && !/"설정에서 위치 공유를 켜 주세요", "", ""/.test(E) && /noFixWhy\(\)/.test(MP), '위치 공유가 켜져 있으면 "켜 주세요" 대신 "찾고 있어요"');
  chk(/optString\("npw"/.test(E) && /"ft"\.equals\(npWhy\)/.test(K) && !/: NO_PUSH :/.test(K), '알림을 못 받는 까닭이 알림 꺼짐이면 그 글을 보인다');
}
console.log(`\ns543: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
