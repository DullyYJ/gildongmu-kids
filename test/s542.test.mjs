// s542 시험: 연결을 끊으면 가족 기록을 모두 지운다 · 한 명만 끊기 · 끊긴 부모에게 알림 · 보관 기간 정리 · 오래 안 쓴 기기 연결 정리 · 앱 안 연결의 위치 요청 · QR 쪽 아이폰
// 실행: node --no-warnings test/s542.test.mjs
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
let M = (await import(file + '?s542a')).default;
const C = 'child0000001', P1 = 'parent000001', P2 = 'parent000002', P3 = 'parent000003';
const sec = { [C]: 'c'.repeat(20), [P1]: 'p'.repeat(20), [P2]: 'q'.repeat(20), [P3]: 'r'.repeat(20) };
const req = async (method, path, id, body, hdr) => {
  const h = Object.assign({ 'content-type': 'application/json' }, hdr || {});
  if (id) { h['x-id'] = id; h['x-sec'] = sec[id]; }
  const r = await M.fetch(new Request('https://k.test' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env, ctx);
  const t = await r.text(); await flush(); try { return JSON.parse(t); } catch (e) { return { html: t, st: r.status }; }
};
for (const [id, role] of [[C, 'c'], [P1, 'p'], [P2, 'p'], [P3, 'p']]) await req('POST', '/reg', null, { id, sec: sec[id], role });
await req('POST', '/c/consent', C, { v: 2 });
const join = async (pid, nm) => { const k = (await req('POST', '/c/pair', C, {})).code; return req('POST', '/p/act', pid, { v: 'kl.join', f: { klc: k, kln: '하늘', kpn: nm } }); };
const n = (sql, ...a) => Number(db.prepare(sql).get(...a).n);
db.exec("UPDATE devices SET ft='tok-'||id");          // 알림을 받을 수 있는 기기로
await join(P1, '엄마'); await join(P2, '아빠');
chk(n('SELECT COUNT(*) n FROM links WHERE cid=?', C) === 2, '부모 두 명 연결');
chk(pushes.some((m) => m.data && m.data.k === 'locreq'), '앱 안 연결(kl.join)도 연결 직후 위치를 한 번 요청한다');
// 기록 만들기
await req('POST', '/c/loc', C, { la: 37.5665, lo: 126.978, acc: 10 });
await req('POST', '/p/act', P1, { v: 'kg.ok' }); await req('POST', '/p/act', P2, { v: 'kg.ok' });
await req('POST', '/c/act', C, { v: 'chat.send', arg: '엄마 안녕', tab: 'chat' });
await req('POST', '/p/act', P1, { v: 'kc.send', f: { kct: '숙제했니' } });
await req('POST', '/p/act', P1, { v: 'kq.send', f: { kqx: '방 정리' } });
chk(n('SELECT COUNT(*) n FROM chat WHERE cid=?', C) >= 2 && n('SELECT COUNT(*) n FROM quests WHERE cid=?', C) >= 1, '대화 · 미션 기록이 있다');
// 한 명만 끊기
const st = await req('GET', '/c/state', C);
chk(Array.isArray(st.fam) && st.fam.length === 2 && st.fam.every((f) => /^[0-9a-f]{12}$/.test(f.k)) && st.fam.some((f) => f.nm === '엄마'), '가족구성원 상태에 가족 목록(표시 키 · 이름) — 기기 아이디는 없다');
chk(!JSON.stringify(st.fam).includes(P1), '부모 기기 아이디를 내보내지 않는다');
pushes.length = 0;
const dad = st.fam.find((f) => f.nm === '아빠');
let r = await req('POST', '/c/unlink', C, { p: dad.k });
chk(r.ok && r.linked === 1 && n('SELECT COUNT(*) n FROM links WHERE cid=? AND pid=?', C, P2) === 0 && n('SELECT COUNT(*) n FROM links WHERE cid=? AND pid=?', C, P1) === 1, '아빠만 끊고 엄마는 남는다');
chk(n('SELECT COUNT(*) n FROM chat WHERE cid=?', C) >= 2, '가족이 남아 있으면 대화는 지우지 않는다');
chk(pushes.length === 1 && pushes[0].token === 'tok-' + P2 && pushes[0].data.k === 'unlink', '끊긴 아빠에게만 "연결을 끊었어요" 알림');
r = await req('POST', '/c/unlink', C, { p: 'ffffffffffff' });
chk(r.ok && n('SELECT COUNT(*) n FROM links WHERE cid=?', C) === 1, '모르는 키면 아무것도 끊지 않는다');
// 모두 끊기 → 기록 모두 지움 → 새 부모는 옛 대화를 못 본다
pushes.length = 0;
r = await req('POST', '/c/unlink', C, {});
chk(r.ok && r.linked === 0, '모두 끊기');
const left = ['chat', 'quests', 'loc', 'locs', 'places', 'calls', 'evs', 'cheers'].filter((t) => n('SELECT COUNT(*) n FROM ' + t + ' WHERE cid=?', C) > 0);
chk(left.length === 0, '연결이 없어지면 가족 기록을 모두 지운다 ' + left.join(','));
chk(pushes.some((m) => m.token === 'tok-' + P1 && m.data.k === 'unlink'), '모두 끊기도 남아 있던 부모에게 알린다');
await join(P3, '할머니'); await req('POST', '/p/act', P3, { v: 'kg.ok' });
const chat3 = JSON.stringify(await req('GET', '/p/screen?v=chat', P3));
chk(!chat3.includes('엄마 안녕') && !chat3.includes('숙제했니'), '새로 연결한 가족은 예전 대화를 보지 않는다');
// 부모가 끊어 마지막 연결이 없어질 때도 지운다
await req('POST', '/c/act', C, { v: 'chat.send', arg: '할머니 안녕', tab: 'chat' });
const cid3 = (await req('GET', '/p/children', P3)).children[0].cid;
await req('POST', '/p/act', P3, { v: 'kl.unlink', id: cid3 });
chk(n('SELECT COUNT(*) n FROM chat WHERE cid=?', C) === 0, '마지막 부모가 끊어도 대화까지 지운다');
// 보관 기간 정리 · 오래 안 쓴 기기
await join(P1, '엄마'); await req('POST', '/p/act', P1, { v: 'kg.ok' });
const now = Date.now(), D = 86400000;
db.prepare('INSERT INTO chat(cid,f,x,t) VALUES(?,?,?,?)').run(C, 'c', '오래된 글', now - 8 * D);
db.prepare('INSERT INTO chat(cid,f,x,t) VALUES(?,?,?,?)').run(C, 'c', '새 글', now - D);
db.prepare('INSERT INTO locs(cid,la,lo,t) VALUES(?,?,?,?)').run(C, 1, 1, now - 4 * D);
db.prepare('INSERT INTO evs(cid,k,x,t) VALUES(?,?,?,?)').run(C, 'x', 'y', now - 4 * D);
db.prepare("INSERT INTO devices(id,role,sh,t,ls) VALUES('oldparent001','p','x',?,?)").run(now - 60 * D, now - 40 * D);
db.prepare('INSERT INTO links(cid,pid,t) VALUES(?,?,?)').run(C, 'oldparent001', now - 60 * D);
chk(n('SELECT COUNT(*) n FROM devices WHERE id=? AND ls>?', P1, now - 60000) === 1, '쓰는 기기는 마지막 접속 시각(ls)이 적힌다');
await M.scheduled({}, env, ctx); await flush();
chk(n("SELECT COUNT(*) n FROM chat WHERE cid=? AND x='오래된 글'", C) === 0 && n("SELECT COUNT(*) n FROM chat WHERE cid=? AND x='새 글'", C) === 1, '7일 지난 대화는 정기 정리에서 지운다(앱을 안 써도)');
chk(n('SELECT COUNT(*) n FROM locs WHERE t<?', now - 3 * D) === 0 && n('SELECT COUNT(*) n FROM evs WHERE t<?', now - 3 * D) === 0, '3일 지난 위치 기록 · 활동은 지운다');
chk(n("SELECT COUNT(*) n FROM links WHERE pid='oldparent001'") === 0 && n('SELECT COUNT(*) n FROM links WHERE cid=? AND pid=?', C, P1) === 1, '30일 넘게 안 온 기기의 연결만 정리한다');
// 오래 안 쓴 가족구성원 → 기록까지
M = (await import(file + '?s542b')).default;
db.prepare('UPDATE devices SET ls=? WHERE id=?').run(now - 31 * D, C);
await M.scheduled({}, env, ctx); await flush();
chk(n('SELECT COUNT(*) n FROM links WHERE cid=?', C) === 0 && n('SELECT COUNT(*) n FROM chat WHERE cid=?', C) === 0, '30일 넘게 안 온 가족구성원은 연결 · 기록이 모두 정리된다');
// QR 쪽
const qi = await req('GET', '/q?k=ABCDE-FGHJK', null, null, { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
const qa = await req('GET', '/q?k=ABCDE-FGHJK', null, null, { 'user-agent': 'Mozilla/5.0 (Linux; Android 15)' });
chk(qi.html.includes('아이폰에서는') && !qi.html.includes('intent://') && qi.html.includes('키 복사'), '아이폰: 안내 + 키 복사(안드로이드 링크 없음)');
chk(qa.html.includes('intent://pair?k=ABCDE-FGHJK') && qa.html.includes('키 복사'), '안드로이드: 길동무로 열기 + 키 복사');
// 알림 못 받는 부모 안내
db.prepare("UPDATE devices SET ft='',t=? WHERE id=?").run(now - 3600000, P1);
await join(P1, '엄마'); 
const hub = JSON.stringify(await req('GET', '/p/screen?v=hub', P1));
chk(hub.includes('알림을 받을 수 없어요'), '알림 토큰이 없는 부모 허브에 안내');
console.log(`\ns542: ${ok} ok, ${bad} fail`);
process.exit(bad ? 1 : 0);
